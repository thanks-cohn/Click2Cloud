import {encodePreview, livePreviewLimit, previewError, validatePreviewImage} from '../lib/preview.mjs';

// Byte-only provider adapters. URLs of the source/page never enter this layer.
const GOOGLE = "https://www.googleapis.com/drive/v3/";
const GRAPH = "https://graph.microsoft.com/v1.0/";
const DROPBOX_CHUNK = 4 * 1024 * 1024;
const ONEDRIVE_CHUNK = 16 * 320 * 1024; // Graph: non-final fragments must be 320 KiB multiples.
const MAX = 32 * 1024 * 1024;
const fail = (code, message, uncertain = false, httpStatus) =>
  Object.assign(new Error(message), {
    code,
    uncertain,
    definitive: !uncertain,
    ...(httpStatus ? { httpStatus } : {}),
    nextAction: uncertain
      ? "Check the provider for this file before starting another save; this operation is not automatically replayed."
      : "Check permissions, quota and connectivity, then retry as a new save.",
  });
const hex = (bytes) =>
  [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
export const sha256 = async (bytes) =>
  hex(await crypto.subtle.digest("SHA-256", bytes));
export async function dropboxHash(bytes) {
  const hashes = [];
  for (let i = 0; i < bytes.length; i += DROPBOX_CHUNK)
    hashes.push(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          bytes.subarray(i, i + DROPBOX_CHUNK),
        ),
      ),
    );
  const joined = new Uint8Array(hashes.length * 32);
  hashes.forEach((h, i) => joined.set(h, i * 32));
  return sha256(joined);
}
export function microsoftUploadURL(value) {
  let u;
  try {
    u = new URL(value);
  } catch {
    throw fail(
      "UPLOAD_ENDPOINT_INVALID",
      "Microsoft returned an invalid upload endpoint.",
    );
  }
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    (u.port && u.port !== "443") ||
    ![
      "1drv.com",
      "sharepoint.com",
      "onedrive.com",
      "sharepoint-df.com",
      "my.microsoftpersonalcontent.com",
    ].some((host) => u.hostname === host || u.hostname.endsWith("." + host))
  )
    throw fail(
      "UPLOAD_ENDPOINT_INVALID",
      "Microsoft returned an unrecognized upload host.",
    );
  return u.href;
}
function renamed(name, requested) {
  if (name === requested) return true;
  const at = requested.lastIndexOf("."),
    base = at > 0 ? requested.slice(0, at) : requested,
    ext = at > 0 ? requested.slice(at) : "";
  return (
    typeof name === "string" &&
    name.startsWith(base + " (") &&
    name.endsWith(")" + ext) &&
    /^\d+$/.test(name.slice(base.length + 2, name.length - ext.length - 1))
  );
}
// Graph's conflict rename spelling varies across account types. Trust the final
// receipt's name only after independent object ID, parent and byte proof agree;
// still require the original basename and extension to survive the rename.
function onedriveName(name, requested) {
  if (name === requested) return true;
  const at = requested.lastIndexOf("."),
    base = at > 0 ? requested.slice(0, at) : requested,
    ext = at > 0 ? requested.slice(at) : "";
  return (
    typeof name === "string" &&
    name.startsWith(base) &&
    name.length > requested.length &&
    /[ _(-]/.test(name[base.length]) &&
    (!ext || name.endsWith(ext))
  );
}
const dropboxUploadStages = new Set([
  "files/upload_session/start", "files/upload_session/append_v2", "files/upload_session/finish",
]);
const dropboxConflictTags = new Set([
  "lookup_failed", "path", "not_found", "incorrect_offset", "closed", "not_closed",
  "too_large", "concurrent_session_invalid_offset", "concurrent_session_invalid_data_size",
  "disallowed_name", "insufficient_space", "no_write_permission", "malformed_path",
  "conflict", "file", "folder", "file_ancestor", "too_many_write_operations",
  "operation_suppressed", "restricted_content", "other",
]);
async function dropboxConflict(response, stage, uncertain) {
  const reader = response.body?.getReader();
  const decoder = new TextDecoder();
  let bytes = 0, raw = "", tags = [];
  try {
    while (reader) {
      const {value, done} = await reader.read();
      if (done) {
        let node = JSON.parse(raw + decoder.decode())?.error;
        while (tags.length < 4 && dropboxConflictTags.has(node?.[".tag"])) {
          const tag = node[".tag"];
          tags.push(tag);
          node = node[tag];
        }
        break;
      }
      bytes += value.byteLength;
      if (bytes > 8192) break;
      raw += decoder.decode(value, {stream:true});
    }
  } catch { /* Only the status and allowlisted details are evidence. */ }
  finally { void reader?.cancel().catch(() => {}); }
  const requestId = response.headers.get("x-dropbox-request-id");
  const category = tags.length ? tags.join("/") : "unclassified";
  const reference = /^[a-f0-9]{32}$/i.test(requestId ?? "") ? " · request " + requestId : "";
  return fail("DROPBOX_UPLOAD_CONFLICT", `Dropbox ${stage} returned HTTP 409 · ${category}${reference}.`, uncertain, 409);
}

export function createAdapters({ fetch = globalThis.fetch } = {}) {
  async function request(
    url,
    options = {},
    uncertain = false,
    readOnly = false,
  ) {
    for (let attempt = 0; attempt < (readOnly ? 3 : 1); attempt++) {
      let r;
      try {
        r = await fetch(url, {
          ...options,
          credentials: "omit",
          redirect: options.redirect || "error",
          referrerPolicy: "no-referrer",
          signal: options.signal ? AbortSignal.any([options.signal,AbortSignal.timeout(90000)]) : AbortSignal.timeout(90000),
        });
      } catch {
        options.signal?.throwIfAborted();
        throw fail(
          "PROVIDER_NETWORK",
          "Provider request was interrupted.",
          uncertain,
        );
      }
      if (readOnly && attempt < 2 && (r.status === 429 || r.status >= 500)) {
        const delay = Number(r.headers.get("Retry-After") || 0);
        // Do not ignore a long throttling window or busy-loop an overloaded API.
        if (!Number.isFinite(delay) || delay < 0 || delay > 2)
          throw fail(
            "PROVIDER_RATE_LIMIT",
            "Provider asked us to retry later.",
            uncertain,
            r.status,
          );
        if (delay)
          await new Promise((resolve) => setTimeout(resolve, delay * 1000));
        continue;
      }
      return r;
    }
  }
  async function json(url, options = {}, uncertain = false, readOnly = false, dropboxStage) {
    const r = await request(url, options, uncertain, readOnly);
    if (r.status === 409 && dropboxUploadStages.has(dropboxStage))
      throw await dropboxConflict(r, dropboxStage, uncertain);
    if (!r.ok)
      throw fail(
        r.status === 401
          ? "PROVIDER_AUTH_REVOKED"
          : r.status === 403
            ? "PROVIDER_PERMISSION"
            : r.status === 429
              ? "PROVIDER_RATE_LIMIT"
              : "PROVIDER_HTTP",
        `Provider rejected the request (HTTP ${r.status}).`,
        uncertain || r.status >= 500,
        r.status,
      );
    let data;
    try {
      data = await r.json();
    } catch {
      throw fail(
        "PROVIDER_RESPONSE_INVALID",
        "Provider returned an invalid response.",
        uncertain,
      );
    }
    return data;
  }
  const headers = (token) => ({ Authorization: `Bearer ${token}` });
  async function readImage(provider, {id, size, mime, token, signal, checksum}) {
    if (!Number.isSafeInteger(size) || size < 1) throw previewError('PREVIEW_SIZE_UNKNOWN');
    if (size > livePreviewLimit) throw previewError('PREVIEW_SIZE_LIMIT');
    const item = encodeURIComponent(id);
    const urls = {
      google: GOOGLE+`files/${item}?alt=media`,
      onedrive: GRAPH+`me/drive/items/${item}/content`,
      dropbox: 'https://content.dropboxapi.com/2/files/download'
    };
    const options = {headers:headers(token),signal,redirect:'follow'};
    if (provider === 'dropbox') {
      options.method = 'POST';
      options.redirect = 'error';
      options.headers['Dropbox-API-Arg'] = JSON.stringify({path:id});
    }
    const response = await request(urls[provider],options);
    if (!response.ok || !response.body) {
      await response.body?.cancel().catch(()=>{});
      throw previewError(({401:'PROVIDER_AUTH_REVOKED',403:'PROVIDER_PERMISSION',404:'RESULT_NOT_FOUND',
        ...(provider === 'dropbox' ? {409:'RESULT_NOT_FOUND'} : {})})[response.status] ?? 'PREVIEW_PROVIDER_UNAVAILABLE');
    }
    const reader = response.body.getReader();
    try {
      if (provider === 'dropbox') {
        let metadata;
        try { metadata = JSON.parse(response.headers.get('Dropbox-API-Result')); } catch {}
        if (metadata?.id !== id || metadata?.size !== size) throw previewError('RESULT_CHANGED');
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (;;) {
        signal.throwIfAborted();
        const {value,done} = await reader.read();
        if (done) break;
        if (offset + value.length > size) throw previewError('RESULT_CHANGED');
        bytes.set(value,offset);
        offset += value.length;
      }
      if (offset !== size || checksum && await sha256(bytes) !== checksum) throw previewError('RESULT_CHANGED');
      signal.throwIfAborted();
      validatePreviewImage(bytes,mime);
      return encodePreview(bytes,mime);
    } finally {
      await reader.cancel().catch(()=>{});
      reader.releaseLock();
    }
  }
  async function proveContent(url, token, bytes, signal, evidence) {
    const r = await request(
      url,
      { headers: headers(token), redirect: "follow", signal },
      true,
      true,
    );
    if (!r.ok || !r.body)
      throw fail(
        "PROVIDER_PROOF_UNCERTAIN",
        "Saved file bytes could not be independently read back.",
        true,
      );
    const reader = r.body.getReader();
    let offset = 0;
    const size=bytes?.length??evidence.byteLength;
    const readback=bytes?null:new Uint8Array(size);
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (
          offset + value.length > size ||
          bytes&&!value.every((byte, i) => byte === bytes[offset + i])
        )
          throw fail(
            "PROVIDER_BYTES_MISMATCH",
            "Saved bytes did not match the source.",
            true,
          );
        readback?.set(value,offset);
        offset += value.length;
      }
      if (offset !== size || readback&&await sha256(readback)!==evidence.imageDigest)
        throw fail(
          "PROVIDER_BYTES_MISMATCH",
          "Saved bytes were truncated.",
          true,
        );
    } catch (e) {
      if (e.code) throw e;
      throw fail(
        "PROVIDER_PROOF_UNCERTAIN",
        "Saved byte read-back was interrupted.",
        true,
      );
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  }
  async function google({ bytes, filename, mime, token, onConfirming, onCommitting, beforeCommit, onAcknowledged, signal }) {
    const begin = await request(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id",
      {
        method: "POST",
        signal,
        headers: {
          ...headers(token),
          "Content-Type": "application/json",
          "X-Upload-Content-Type": mime,
          "X-Upload-Content-Length": String(bytes.length),
        },
        body: JSON.stringify({
          name: filename,
          mimeType: mime,
          parents: ["root"],
        }),
      },
      true,
    );
    if (!begin.ok)
      throw fail(
        "GOOGLE_SESSION_REJECTED",
        `Google could not start the upload (HTTP ${begin.status}).`,
        begin.status >= 500,
        begin.status,
      );
    let endpoint;
    try {
      endpoint = new URL(begin.headers.get("location"));
    } catch {
      throw fail(
        "UPLOAD_ENDPOINT_INVALID",
        "Google returned no usable upload session.",
      );
    }
    if (
      endpoint.origin !== "https://www.googleapis.com" ||
      !endpoint.pathname.startsWith("/upload/drive/")
    )
      throw fail(
        "UPLOAD_ENDPOINT_INVALID",
        "Google returned an untrusted upload session.",
      );
    if(beforeCommit)await beforeCommit();
    onCommitting?.();
    const receipt = await json(
      endpoint.href,
      {
        method: "PUT",
        headers: {
          ...headers(token),
          "Content-Type": mime,
          "Content-Range": `bytes 0-${bytes.length - 1}/${bytes.length}`,
        },
        body: bytes,
        ...(beforeCommit?{signal}:{}),
      },
      true,
    );
    if (typeof receipt.id !== "string" || !receipt.id)
      throw fail(
        "GOOGLE_RECEIPT_UNCERTAIN",
        "Google did not confirm a file ID.",
        true,
      );
    await onConfirming?.();
    if(onAcknowledged)await onAcknowledged({id:receipt.id});
    return proveGoogle({receipt,bytes,filename,token,signal:beforeCommit?signal:undefined});
  }
  async function proveGoogle({receipt,bytes,filename,token,object:observed,signal,evidence}){

    const object = observed ?? await json(
      `${GOOGLE}files/${encodeURIComponent(receipt.id)}?fields=id,name,size,trashed,sha256Checksum`,
      { headers: headers(token), signal },
      true,
      true,
    );
    if (
      object.id !== receipt.id ||
      object.name !== filename ||
      Number(object.size) !== (bytes?.length??evidence.byteLength) ||
      object.trashed !== false
    )
      throw fail(
        "GOOGLE_PROOF_UNCERTAIN",
        "Google metadata did not confirm the intended file.",
        true,
      );
    if (object.sha256Checksum) {
      if (
        typeof object.sha256Checksum !== "string" ||
        object.sha256Checksum.toLowerCase() !== (evidence?.imageDigest??await sha256(bytes))
      )
        throw fail(
          "GOOGLE_BYTES_MISMATCH",
          "Google checksum did not match the source.",
          true,
        );
    } else
      await proveContent(
        `${GOOGLE}files/${encodeURIComponent(receipt.id)}?alt=media`,
        token,
        bytes,signal,evidence,
      );
    return {
      provider: "google",
      id: object.id,
      name: object.name,
      size: Number(object.size),
      confirmed: true,
      requestedName: filename,
      byteVerification: object.sha256Checksum ? "provider-checksum" : "content-readback",
    };
  }
  function dropboxCall(token,signal){
    return (
      path,
      body,
      binary = false,
      arg,
      uncertain = false,
      readOnly = false,
    ) =>
      json(
        `https://${binary ? "content" : "api"}.dropboxapi.com/2/${path}`,
        {
          method: "POST",
          ...(path==='files/upload_session/start'?{signal}:{}),
          headers: {
            ...headers(token),
            "Content-Type": binary
              ? "application/octet-stream"
              : "application/json",
            ...(arg
              ? {
                  "Dropbox-API-Arg": JSON.stringify(arg).replace(
                    /[\u007f-\uffff]/g,
                    (c) =>
                      `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
                  ),
                }
              : {}),
          },
          body: binary ? body : JSON.stringify(body),
        },
        uncertain,
        readOnly,
        path,
      );
  }
  async function dropbox({ bytes, filename, token, onConfirming, onCommitting, beforeCommit, onAcknowledged, signal, evidence }) {
    const call = dropboxCall(token,signal);
    const start = await call(
      "files/upload_session/start",
      new Uint8Array(),
      true,
      { close: false },
    );
    if (typeof start.session_id !== "string" || !start.session_id)
      throw fail(
        "DROPBOX_SESSION_INVALID",
        "Dropbox did not create an upload session.",
      );
    let offset = 0;
    // Keep the last chunk for finish: only its receipt can prove a commit.
    while (offset + DROPBOX_CHUNK < bytes.length) {
      const append = await request(
        "https://content.dropboxapi.com/2/files/upload_session/append_v2",
        {
          method: "POST",
          headers: {
            ...headers(token),
            "Content-Type": "application/octet-stream",
            "Dropbox-API-Arg": JSON.stringify({
              cursor: { session_id: start.session_id, offset },
              close: false,
            }),
          },
          body: bytes.subarray(offset, offset + DROPBOX_CHUNK),
          signal,
        },
      );
      if (append.status === 409)
        throw await dropboxConflict(append, "files/upload_session/append_v2", false);
      if (!append.ok)
        throw fail(
          "DROPBOX_APPEND_FAILED",
          `Dropbox rejected an upload chunk (HTTP ${append.status}).`,
          false,
          append.status,
        );
      offset += DROPBOX_CHUNK;
    }
    if(beforeCommit)await beforeCommit();
    onCommitting?.();
    const receipt = await call(
      "files/upload_session/finish",
      bytes.subarray(offset),
      true,
      {
        cursor: { session_id: start.session_id, offset },
        commit: {
          path: "/" + filename,
          mode: "add",
          autorename: true,
          mute: true,
          strict_conflict: true,
        },
      },
      true,
    );
    if (
      typeof receipt.id !== "string" ||
      !receipt.id ||
      !receipt.rev ||
      receipt.size !== bytes.length ||
      !renamed(receipt.name, filename)
    )
      throw fail(
        "DROPBOX_RECEIPT_UNCERTAIN",
        "Dropbox did not confirm the intended committed file.",
        true,
      );
    await onConfirming?.();
    if(onAcknowledged)await onAcknowledged({id:receipt.id,name:receipt.name,rev:receipt.rev});
    return proveDropbox({receipt,bytes,filename,token,signal,evidence,requireReceiptHash:true});
  }
  async function proveDropbox({receipt,bytes,filename,token,signal,object:observed,evidence,requireReceiptHash=false}){

    const object = observed ?? await dropboxCall(token,signal)(
      "files/get_metadata",
      { path: receipt.id },
      false,
      null,
      true,
      true,
    );
    const hash = evidence?.dropboxContentHash??await dropboxHash(bytes);
    if (
      object[".tag"] !== "file" ||
      object.id !== receipt.id ||
      object.rev !== receipt.rev ||
      object.name !== receipt.name ||
      !renamed(object.name, filename) ||
      object.size !== (bytes?.length??evidence.byteLength) ||
      object.content_hash !== hash ||
      (requireReceiptHash && receipt.content_hash !== hash)
    )
      throw fail(
        "DROPBOX_PROOF_UNCERTAIN",
        "Dropbox metadata/checksum did not confirm the saved bytes.",
        true,
      );
    return {
      provider: "dropbox",
      id: object.id,
      name: object.name,
      size: object.size,
      confirmed: true,
      requestedName: filename,
      byteVerification: "provider-checksum",
      ...(typeof object.path_display === "string" && object.path_display.startsWith("/") &&
        object.path_display.length <= 4096 ? {path: object.path_display} : {}),
    };
  }
  async function onedrive({ bytes, filename, token, expectedRoot, onConfirming, onCommitting, beforeCommit, onAcknowledged, signal }) {
    const root = await json(
      GRAPH + "me/drive/root?$select=id",
      { headers: headers(token), signal },
      false,
      true,
    );
    if (!root.id)
      throw fail(
        "ONEDRIVE_ROOT_INVALID",
        "OneDrive did not identify the upload root.",
      );
    if (expectedRoot && root.id !== expectedRoot)
      throw fail("AUTH_ACCOUNT_CHANGED", "The verified OneDrive upload root changed.");
    const session = await json(
      GRAPH +
        `me/drive/items/${encodeURIComponent(root.id)}:/${encodeURIComponent(filename)}:/createUploadSession`,
      {
        method: "POST",
        signal,
        headers: { ...headers(token), "Content-Type": "application/json" },
        body: JSON.stringify({
          item: {
            "@microsoft.graph.conflictBehavior": "rename",
            name: filename,
          },
        }),
      },
    );
    const endpoint = microsoftUploadURL(session.uploadUrl);
    let offset = 0,
      receipt;
    try {
      while (offset < bytes.length) {
        const end = Math.min(offset + ONEDRIVE_CHUNK, bytes.length),
          last = end === bytes.length;
        if(last){
          if(beforeCommit)await beforeCommit();
          onCommitting?.();
        }
        // Opaque session URL is already authorized: NEVER send the access token.
        const response = await request(
          endpoint,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/octet-stream",
              "Content-Range": `bytes ${offset}-${end - 1}/${bytes.length}`,
            },
            body: bytes.subarray(offset, end),
            ...(!last||beforeCommit?{signal}:{}),
          },
          last,
        );
        if (last) {
          if (![200, 201].includes(response.status))
            throw fail(
              "ONEDRIVE_COMMIT_UNCERTAIN",
              `OneDrive did not confirm finalization (HTTP ${response.status}).`,
              true,
              response.status,
            );
          try {
            receipt = await response.json();
          } catch {
            throw fail(
              "ONEDRIVE_RECEIPT_UNCERTAIN",
              "OneDrive finalization response was invalid.",
              true,
            );
          }
        } else {
          if (response.status !== 202)
            throw fail(
              "ONEDRIVE_RANGE_UNCERTAIN",
              `OneDrive did not confirm the uploaded range (HTTP ${response.status}).`,
              true,
              response.status,
            );
          let progress;
          try {
            progress = await response.json();
          } catch {
            throw fail(
              "ONEDRIVE_RANGE_UNCERTAIN",
              "OneDrive progress response was invalid.",
              true,
            );
          }
          if (
            progress.nextExpectedRanges?.length !== 1 ||
            !String(progress.nextExpectedRanges[0]).startsWith(`${end}-`)
          )
            throw fail(
              "ONEDRIVE_RANGE_UNCERTAIN",
              "OneDrive reported an unexpected upload offset.",
              true,
            );
        }
        offset = end;
      }
    }catch(error){
      if(signal?.aborted)void request(endpoint,{method:'DELETE',signal:AbortSignal.timeout(5000)})
        .then(response=>response.body?.cancel()).catch(()=>{});
      throw error;
    }
    if (!receipt?.id)
      throw fail(
        "ONEDRIVE_RECEIPT_UNCERTAIN",
        "OneDrive did not confirm the saved object ID.",
        true,
      );
    await onConfirming?.();
    if(onAcknowledged)await onAcknowledged({id:receipt.id,name:receipt.name});
    return proveOneDrive({receipt,bytes,filename,token,rootId:root.id,signal:beforeCommit?signal:undefined});
  }
  async function proveOneDrive({receipt,bytes,filename,token,rootId,signal,object:observed,evidence}){

    const object = observed ?? await json(
      GRAPH +
        `me/drive/items/${encodeURIComponent(receipt.id)}?$select=id,name,size,parentReference,file`,
      { headers: headers(token), signal },
      true,
      true,
    );
    if (
      object.id !== receipt.id ||
      object.name !== receipt.name ||
      object.size !== (bytes?.length??evidence.byteLength) ||
      !onedriveName(object.name, filename) ||
      object.parentReference?.id !== rootId ||
      !object.file
    )
      throw fail(
        "ONEDRIVE_PROOF_UNCERTAIN",
        "OneDrive metadata did not confirm the intended saved file.",
        true,
      );
    if (object.file.hashes?.sha256Hash) {
      if (
        typeof object.file.hashes.sha256Hash !== "string" ||
        object.file.hashes.sha256Hash.toLowerCase() !== (evidence?.imageDigest??await sha256(bytes))
      )
        throw fail(
          "ONEDRIVE_BYTES_MISMATCH",
          "OneDrive checksum did not match the source.",
          true,
        );
    } else
      await proveContent(
        GRAPH + `me/drive/items/${encodeURIComponent(receipt.id)}/content`,
        token,
        bytes,signal,evidence,
      );
    return {
      provider: "onedrive",
      id: object.id,
      name: object.name,
      size: object.size,
      confirmed: true,
      requestedName: filename,
      byteVerification: object.file.hashes?.sha256Hash ? "provider-checksum" : "content-readback",
    };
  }
  async function reconcileGoogle({bytes,filename,token,acknowledgement,signal,evidence}){
    // Drive's unique capture name and root scope identify candidates even if
    // the resumable final response was lost. Ambiguous matches stay uncertain.
    const query = new URLSearchParams({
      q: `'root' in parents and trashed = false and name = '${filename}'`,
      fields:'nextPageToken,files(id,name,size,trashed,sha256Checksum)',pageSize:'2',
    });
    const result = await json(GOOGLE+'files?'+query,{headers:headers(token),signal},true,true);
    const object = result.files?.[0];
    if(result.nextPageToken||result.files?.length!==1||!object?.id||
      acknowledgement&&object.id!==acknowledgement.id)throw fail("SCREENSHOT_EVIDENCE_UNAVAILABLE","No unique Drive object was proven.",true);
    return proveGoogle({receipt:{id:object.id},bytes,filename,token,object,signal,evidence});
  }
  async function reconcileDropbox({bytes,filename,token,acknowledgement,signal,evidence}){
    const object = await dropboxCall(token,signal)(
      "files/get_metadata",{path:acknowledgement?.id??"/"+filename},false,null,true,true);
    if(!object.id||!object.rev||!renamed(object.name,filename)||
       !acknowledgement&&object.path_display&&object.path_display.toLowerCase()!==("/"+filename).toLowerCase())
      throw fail("DROPBOX_PROOF_UNCERTAIN","Dropbox did not identify the original object.",true);
    return proveDropbox({receipt:acknowledgement??object,bytes,filename,token,object,signal,evidence});
  }
  async function reconcileOneDrive({bytes,filename,token,expectedRoot,acknowledgement,signal,evidence}){
    const item = acknowledgement?.id ? encodeURIComponent(acknowledgement.id)
      : encodeURIComponent(expectedRoot)+":/"+encodeURIComponent(filename)+":";
    const object = await json(GRAPH+"me/drive/items/"+item+"?$select=id,name,size,parentReference,file",
      {headers:headers(token),signal},true,true);
    if(!object.id)throw fail("ONEDRIVE_PROOF_UNCERTAIN","OneDrive did not identify the original object.",true);
    return proveOneDrive({receipt:acknowledgement??object,bytes,filename,token,rootId:expectedRoot,object,signal,evidence});
  }
  const recovery = {google:reconcileGoogle,dropbox:reconcileDropbox,onedrive:reconcileOneDrive};
  const adapters = { google, dropbox, onedrive };
  return Object.fromEntries(
    Object.entries(adapters).map(([id, upload]) => [
      id,
      {
        readImage: input => readImage(id,input),
        reconcileScreenshot: recovery[id],
        async upload(input) {
          if (
            !(input.bytes instanceof Uint8Array) ||
            input.bytes.length <= 0 ||
            input.bytes.length > MAX ||
            typeof input.filename !== "string" ||
            !input.filename ||
            typeof input.token !== "string" ||
            !input.token ||
            typeof input.mime !== "string"
          )
            throw fail(
              "UPLOAD_INPUT_INVALID",
              "Upload requires validated nonempty bytes, filename, MIME type and authorization.",
            );
          return upload(input);
        },
      },
    ]),
  );
}
