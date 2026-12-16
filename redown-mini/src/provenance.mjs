// Only called inside the recorder's guarded envelope, never used for routing.
const sensitive = /token|signature|credential|secret|password|authorization|api[-_]?key|session|email|user|account|private|signed|passwd|bearer|oauth|security|cookie|nonce|hash|id$|^x-(?:amz|goog)-|^(?:auth|sig|key|code|sid|jwt|s|se|sp|policy|access|expires)$/i;
const opaque = /[\w~-]{32,}|@|(?:^|\D)\d{12,}|[?&](?:token|sig|key)=/i;

export function safeURL(value) {
  const missing = {status:'unavailable'};
  if (typeof value !== 'string' || !value) return missing;
  // Non-authoritative correlation for redacted/truncated strings.
  let id = 2166136261;
  for (let i=0; i<Math.min(value.length,16384); i++)
    id = Math.imul(id ^ value.charCodeAt(i),16777619);
  const correlation = (id >>> 0).toString(16);
  try {
    if (value.length > 16384) return {status:'observed',redacted:true,correlation};
    const u = new URL(value);
    if (!/^https?:$/.test(u.protocol)) return {...missing, correlation};
    let redacted = Boolean(u.username || u.password || u.hash);
    u.username = u.password = u.hash = '';
    if (/^(?:localhost|.*\.(?:local|lan|internal)|127\..*|10\..*|192\.168\..*|172\.(?:1[6-9]|2\d|3[01])\..*|\[.*\])$/i.test(u.hostname))
      return {status:'observed',redacted:true,correlation};
    const parts = u.pathname.split('/');
    for (let i=1; i<parts.length; i++) {
      const segment = decodeURIComponent(parts[i]);
      if (opaque.test(segment) || /^(?:token|sig|secret|key|password|private|auth|signed)(?:[=.~-]|$)/i.test(segment) || /^(?:users?|private|accounts?|auth|share|token)$/i.test(parts[i-1])) {
        parts.splice(i,parts.length,'REDACTED');
        u.pathname = parts.join('/');
        redacted = true;
        break;
      }
    }
    for (const [key,v] of [...u.searchParams]) {
      if (sensitive.test(key) || opaque.test(key) || opaque.test(v) || /:\/\/|%[a-f0-9]{2}/i.test(v)) {
        u.searchParams.delete(key);
        redacted = true;
      }
    }
    if (u.href.length > 1024) { u.search=''; u.pathname='/'; redacted=true; }
    return {status:'observed', url:u.href, redacted, correlation};
  } catch { return {...missing, correlation}; }
}

export function provenance(data) {
  const result = {version:1};
  for (const key of ['sourceUrl','hostUrl','topUrl','frameUrl','finalUrl'])
    result[key] = safeURL(data[key]);
  result.redirects = (data.redirects ?? []).slice(0,5).map(safeURL);
  return result;
}
