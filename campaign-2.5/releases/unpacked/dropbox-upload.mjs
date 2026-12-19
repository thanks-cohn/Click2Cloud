// Extracted from base-v4 src/basic/providers/index.js. Mini owns the journal.
// Byte-only provider adapters. URLs of the source/page never enter this layer.
const folderRejected = error => Object.assign(error,{folderRejected:true,definitive:true,uncertain:false});
const DROPBOX_CHUNK = 4 * 1024 * 1024;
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
const providerRejection=(status,uncertain=false)=>fail(
        status === 401
          ? "PROVIDER_AUTH_REVOKED"
          : status === 403
            ? "PROVIDER_PERMISSION"
            : status === 429
              ? "PROVIDER_RATE_LIMIT"
              : "PROVIDER_HTTP",
        `Provider rejected the request (HTTP ${status}).`,
        uncertain || status >= 500,
        status,
      );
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
  const rawError = fail("DROPBOX_UPLOAD_CONFLICT", `Dropbox ${stage} returned HTTP 409 · ${category}${reference}.`, uncertain, 409);

  rawError.definitive = true;
  rawError.uncertain = false;
  rawError.code = tags.includes('insufficient_space') ? 'DROPBOX_STORAGE_FULL'
    : tags.includes('too_many_write_operations') ? 'PROVIDER_RATE_LIMIT'
    : tags.includes('no_write_permission') ? 'PROVIDER_PERMISSION'
    : tags.includes('not_found') ? 'DROPBOX_PATH_MISSING' : rawError.code;
  rawError.category = category;
  return stage === 'files/upload_session/finish' && ['path/no_write_permission','path/not_found'].includes(category)
    ? Object.assign(rawError,{folderRejectionEvidence:true}) : rawError;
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
          signal: AbortSignal.timeout(25000),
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
    if (!r.ok) throw providerRejection(r.status, uncertain && ![400,401,403,429].includes(r.status));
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
  const folderPath = '/redown';
  const folderUnverified = () => fail('REDOWN_FOLDER_UNVERIFIED','The standard folder could not be verified.');
  const postJson = (token, signal, body, extra) => ({
    method:'POST', signal, headers:{...headers(token),'Content-Type':'application/json',...extra},
    body:JSON.stringify(body)
  });
  async function createFolder(url, options) {
    const response = await request(url, options, true);
    if (!response.ok) {
      const rejected = [400,401,403].includes(response.status);
      throw Object.assign(fail(rejected?'REDOWN_FOLDER_CREATION_REJECTED':'REDOWN_FOLDER_CREATION_UNCERTAIN',
        'The provider did not confirm folder creation.',!rejected,response.status),{folderCreateRejected:rejected});
    }
    return response.json();
  }
  const dropboxHome = {'Dropbox-API-Path-Root':'{".tag":"home"}'};
  const dropboxApi = 'https://api.dropboxapi.com/2/files/';
  function dropboxFolder(object) {
    if (object?.['.tag'] !== 'folder' || object.path_lower !== folderPath || object.sharing_info?.read_only === true ||
        !/^id:[A-Za-z0-9_-]+$/.test(object.id ?? '')) throw folderUnverified();
    return {id:object.id,path:folderPath};
  }
  async function findDropboxFolder({token,signal}) {
    const response = await request(dropboxApi+'get_metadata',
      postJson(token,signal,{path:folderPath},dropboxHome),false,true);
    if (response.ok) return dropboxFolder(await response.json());
    if (response.status === 409) {
      const {error} = await response.json();
      if (error?.['.tag'] === 'path' && error.path?.['.tag'] === 'not_found') return null;
    }
    throw providerRejection(response.status);
  }
  async function createDropboxFolder({token,signal}) {
    const {metadata} = await createFolder(dropboxApi+'create_folder_v2',
      postJson(token,signal,{path:folderPath,autorename:false},dropboxHome));
    return dropboxFolder({'.tag':'folder',...metadata});
  }
  function dropboxCall(token,signal,home){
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
          ...(home||path==='files/upload_session/start'?{signal}:{}),
          headers: {
            ...headers(token),
            ...(home ? dropboxHome : {}),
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
  async function dropbox({ bytes, filename, token, onConfirming, onCommitting, beforeCommit, onAcknowledged, signal, evidence, destination }) {
    const call = dropboxCall(token,signal,!!destination?.location);
    const parentId = destination?.folderId;
    if (parentId) {
      // Recheck the canonical path before dispatch, then write relative to the
      // verified ID so a replacement at /redown cannot receive these bytes.
      const folder = await findDropboxFolder({token,signal});
      if (folder?.id !== parentId) throw folderRejected(folderUnverified());
    }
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
          path: (parentId ?? "") + "/" + filename,
          mode: "add",
          autorename: true,
          mute: true,
          strict_conflict: true,
        },
      },
      true,
    ).catch(error => {
      throw parentId && error.folderRejectionEvidence ? folderRejected(error) : error;
    });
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
    return proveDropbox({receipt,bytes,filename,token,signal,evidence,requireReceiptHash:true,destination});
  }
  async function proveDropbox({receipt,bytes,filename,token,signal,object:observed,evidence,requireReceiptHash=false,destination}){

    const object = observed ?? await dropboxCall(token,signal,!!destination?.location)(
      "files/get_metadata",
      { path: destination?.folderId ? destination.folderId+'/'+receipt.name : receipt.id },
      false,
      null,
      true,
      true,
    );
    const hash = evidence?.dropboxContentHash??await dropboxHash(bytes);
    if (
      object[".tag"] !== "file" ||
      !/^id:[A-Za-z0-9_-]+$/.test(object.id) || !object.rev ||
      object.path_lower !== ((destination.folderId ? '/redown/' : '/') + object.name).toLowerCase() ||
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
      confirmed: true, rev: object.rev, contentHash: hash,
      requestedName: filename,
      byteVerification: "provider-checksum",
      ...(typeof object.path_display === "string" && object.path_display.startsWith("/") &&
        object.path_display.length <= 4096 ? {path: object.path_display} : {}),
    };
  }
  async function reconcileDropbox({bytes,filename,token,acknowledgement,signal,evidence,destination}){
    const parentId = destination?.folderId;
    const path = parentId ? parentId+'/'+(acknowledgement?.name??filename) : acknowledgement?.id??'/'+filename;
    const object = await dropboxCall(token,signal,!!destination?.location)(
      "files/get_metadata",{path},false,null,true,true);
    if(!object.id||!object.rev||!renamed(object.name,filename)||
       !parentId&&!acknowledgement&&object.path_display&&object.path_display.toLowerCase()!==('/'+filename).toLowerCase())
      throw fail("DROPBOX_PROOF_UNCERTAIN","Dropbox did not identify the original object.",true);
    return proveDropbox({receipt:acknowledgement??object,bytes,filename,token,object,signal,evidence,destination});
  }

  return {findDropboxFolder, createDropboxFolder, dropbox, reconcileDropbox};
}
