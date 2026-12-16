// Base v4 fd22de6f src/basic/lib/source.js. Mini retains no previews.
import { byteLimit as MAX_SOURCE_BYTES, issue, ordinaryPage } from './contract.mjs';
import { publicAddress } from './public-address.mjs';
import { dispositionFilename } from './filename.mjs';
function fail(code, message, nextAction) {
  return Object.assign(issue(code), {message, nextAction});
}
const redirectStatus = new Set([301, 302, 303, 307, 308]);

export function publicSource(value) {
  const url = ordinaryPage(value);
  if (!url) throw fail("SOURCE_URL_UNSUPPORTED", "Select an HTTP(S) file without embedded credentials.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const literal = host.includes(":") || /^\d+(?:\.\d+)*$/.test(host);
  if (literal ? !publicAddress(host) : (
    !host.includes(".") || host.endsWith(".") || /(?:^|\.)(localhost|local|internal|lan|onion|home\.arpa)$/.test(host)
  )) throw fail("SOURCE_PRIVATE_ADDRESS", "Private or local addresses cannot be used for provider saves.");
  url.hash = "";
  return url;
}

export function browserSourceAccess(permissions) {
  return async url => {
    try {
      return await permissions.contains({origins: [url.protocol + "//" + url.hostname + "/*"]});
    } catch {
      throw fail("SOURCE_ACCESS_CHECK_FAILED", "Chrome could not check web source access.",
        "Review REDOWN's site access in Chrome and try the save again.");
    }
  };
}

async function readSource(url, fetch, hasAccess, signal, trace) {
  const permissionRequired = () => fail("SOURCE_PERMISSION_REQUIRED",
    "Chrome has withheld access to the file's website.",
    "Allow REDOWN web source access in Chrome.");
  const redirectError = () => fail("SOURCE_REDIRECT_UNAVAILABLE",
    "The browser could not verify this file redirect.",
    "Select the direct file at its final address.");
  for (let hop = 0; hop <= 5; hop++) {
    signal.throwIfAborted();
    trace.http = undefined;
    trace.stage = "permission";
    if (!await hasAccess(url)) throw permissionRequired();
    trace.stage = "fetch";
    signal.throwIfAborted();
    let response;
    try {
      response = await fetch(url.href, {
        credentials: "omit", redirect: "manual", signal,
        referrerPolicy: "no-referrer", cache: "no-store",
      });
    } catch (error) {
      signal.throwIfAborted();
      if (!await hasAccess(url)) { trace.stage = "permission"; throw permissionRequired(); }
      throw error;
    }
    trace.http = response.status;
    trace.stage = "redirect";
    if (response.type === "opaqueredirect" || response.redirected) {
      void response.body?.cancel().catch(() => {});
      throw redirectError();
    }
    if (!redirectStatus.has(response.status)) return {response, url};
    const location = response.headers.get("Location");
    void response.body?.cancel().catch(() => {});
    let next;
    try { if (location) next = new URL(location, url); } catch {}
    if (!next || hop === 5 || (url.protocol === "https:" && next.protocol === "http:"))
      throw redirectError();
    url = publicSource(next.href);
    (trace.redirects ??= []).push(url.href);
  }
}
export async function acquireSource(
  input,
  {
    fetch = globalThis.fetch,
    maxBytes = MAX_SOURCE_BYTES,
    timeoutMs = 45000,
    hasAccess = async () => true,
    trace = {},
    signal,
  } = {},
) {
  trace.stage = "address";
  const initial = publicSource(input.sourceUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const readSignal=signal?AbortSignal.any([signal,controller.signal]):controller.signal;
  try {
    const {response, url} = await readSource(initial, fetch, hasAccess, readSignal, trace);
    trace.finalUrl = url.href;
    trace.stage = "headers";
    if (!response.ok)
      throw Object.assign(fail(
        "SOURCE_HTTP_ERROR",
        `The source returned HTTP ${response.status}.`,
        "Open the original resource and check access before retrying.",
      ), {httpStatus: response.status});
    if (response.status === 206 || response.headers.has("content-range"))
      throw fail(
        "SOURCE_PARTIAL_REJECTED",
        "The resource returned a partial file.",
        "Use a direct full-file download link.",
      );
    const mime = (
      response.headers.get("content-type") || "application/octet-stream"
    )
      .split(";")[0]
      .toLowerCase()
      .trim();
    if (/html|xhtml/.test(mime))
      throw fail(
        "SOURCE_HTML_REJECTED",
        "The resource is a web page or sign-in page, not a downloadable file.",
        "Choose the direct file or image URL.",
      );
    const headerLength = response.headers.get("content-length");
    const declared = headerLength === null ? null : Number(headerLength);
    if (declared !== null && (!Number.isSafeInteger(declared) || declared < 0))
      throw fail("SOURCE_LENGTH_MISMATCH", "The resource declared an invalid length.");
    if (declared !== null && declared > maxBytes)
      throw fail(
        "SOURCE_TOO_LARGE",
        "This resource exceeds the 32 MiB in-memory transfer limit.",
        "Download this resource using the provider website instead.",
      );
    if (!response.body)
      throw fail("SOURCE_EMPTY", "The resource contains no readable bytes.");
    // Allocate the source once. A growable backing store avoids retaining
    // chunk arrays and a second full copy when a length is unknown.
    const length = !response.headers.get("content-encoding") ? declared : null;
    const grow = length === null && typeof ArrayBuffer.prototype.resize === "function" &&
      typeof ArrayBuffer.prototype.transferToFixedLength === "function";
    const buffer = grow ? new ArrayBuffer(0, {maxByteLength: maxBytes}) : new ArrayBuffer(length ?? maxBytes);
    trace.stage = "body";
    const reader = response.body.getReader();
    let size = 0;
    try {
      while (true) {
        readSignal.throwIfAborted();
        const { done, value } = await reader.read();
        if (done) break;
        const end = size + value.byteLength;
        if (end > maxBytes)
          throw fail(
            "SOURCE_TOO_LARGE",
            "This resource exceeds the 32 MiB in-memory transfer limit.",
          );
        if (length !== null && end > length)
          throw fail("SOURCE_LENGTH_MISMATCH", "The resource length did not match its response.");
        if (grow && end > buffer.byteLength)
          buffer.resize(Math.min(maxBytes, Math.max(end, buffer.byteLength * 2)));
        new Uint8Array(buffer).set(value, size);
        size = end;
      }
    } catch (error) {
      if (!readSignal.aborted && length !== null && size < length && !error?.code)
        throw fail("SOURCE_LENGTH_MISMATCH", "The source stream ended before the declared length.");
      throw error;
    } finally {
      void reader.cancel().catch(() => {});
    }
    if (!size) throw fail("SOURCE_EMPTY", "The resource is empty.");
    // Chrome's Web IDL rejects resizable backing buffers in TextDecoder,
    // Web Crypto and request bodies. Transfer detaches the growable buffer.
    const bytes = new Uint8Array(grow ? buffer.transferToFixedLength(size) : buffer, 0, size);
    trace.stage = "validation";
    const encoding=bytes[0]===0xff&&bytes[1]===0xfe?'utf-16le':bytes[0]===0xfe&&bytes[1]===0xff?'utf-16be':'utf-8';
    const prefix = new TextDecoder(encoding)
      .decode(bytes.subarray(0, 4096))
      .replace(/^\uFEFF/, "")
      .trimStart();
    if (
      /^(?:<!doctype\s+html|<(?:html|head|body|form|meta|title|script)\b|(?:<!--[^]*?-->|<\?xml[^]*?\?>)\s*<(?:html|head|body|form|meta)\b)/i.test(
        prefix,
      )
    )
      throw fail(
        "SOURCE_HTML_REJECTED",
        "The resource contains HTML, possibly a login or error page.",
        "Choose a direct downloadable file.",
      );
    // With transparent HTTP compression Content-Length describes encoded bytes, not decoded bytes.
    if (
      length !== null && length !== size
    )
      throw fail(
        "SOURCE_LENGTH_MISMATCH",
        "The resource length did not match its response.",
        "Retry from the original file link.",
      );
    let pathName;
    try {
      pathName = decodeURIComponent(
        url.pathname.split("/").pop(),
      );
    } catch {
      pathName = "download";
    }
    trace.stage = "acquired";
    const name = dispositionFilename(response.headers.get("content-disposition")) || pathName;
    return { bytes, name, mime: /^[a-z0-9.+-]+\/[a-z0-9.+-]{1,127}$/u.test(mime) && mime.length <= 160
      ? mime : "application/octet-stream", claims: [[]] };
  } catch (e) {
    signal?.throwIfAborted();
    if (/^SOURCE_[A-Z_]+$/.test(e?.code)) throw e;
    throw fail(
      controller.signal.aborted ? "SOURCE_TIMEOUT" : "SOURCE_UNAVAILABLE",
      controller.signal.aborted
        ? "The resource timed out."
        : "The browser could not read the resource.",
      "Check connectivity and use a direct file address that Chrome can read.",
    );
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

// Fetch exposes a filtered opaqueredirect in Chrome, even with host grants.
// Observe Location only for the current extension GET. Never auto-follow.
// Serialize identical URLs through headers to avoid sharing a one-time redirect.
const reading = new Map();
export function manualFetch(api, fetcher = globalThis.fetch) {
  return async (href, init) => {
    const event = api.webRequest?.onHeadersReceived;
    if (!event) return fetcher(href, init);
    const url = new URL(href);
    let release;
    const prior = reading.get(href);
    const done = new Promise(resolve => { release = resolve; });
    reading.set(href, done);
    let redirect;
    let request;
    function headers(d) {
      if (d.initiator !== 'chrome-extension://' + api.runtime.id || d.url !== href ||
          d.tabId !== -1 || d.method !== 'GET') return;
      request ??= d.requestId;
      if (request !== d.requestId) { redirect = null; request = false; return; }
      if (!redirectStatus.has(d.statusCode)) return;
      const locations = d.responseHeaders?.filter(h => h.name.toLowerCase() === 'location');
      if (locations?.length === 1 && locations[0].value)
        redirect = {status:d.statusCode, headers:new Headers({location:locations[0].value})};
    }
    let registered = false;
    try {
      if (prior) await Promise.race([prior, new Promise((_, reject) =>
        init.signal.addEventListener('abort', () => reject(init.signal.reason), {once:true}))]);
      init.signal.throwIfAborted();
      try {
        event.addListener(headers, {urls:[url.protocol + '//' + url.hostname + '/*'],
          types:['xmlhttprequest'], tabId:-1}, ['responseHeaders']);
        registered = true;
      } catch { /* Direct reads remain available without an observer. */ }
      const response = await fetcher(href, init);
      if (response.type === 'opaqueredirect') {
        // Allow delivery of an already queued WebRequest observation.
        if (!redirect) await new Promise(resolve => setTimeout(resolve, 50));
        if (redirect) return redirect;
      }
      return response;
    } finally {
      release(prior);
      void done.then(() => { if (reading.get(href) === done) reading.delete(href); });
      if (registered) event.removeListener(headers);
    }
  };
}
