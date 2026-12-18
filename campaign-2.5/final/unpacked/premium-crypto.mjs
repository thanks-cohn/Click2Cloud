// ES256 lease and raw Stripe webhook primitives adapted from the pinned licensing donor.
const enc = new TextEncoder(),
  dec = new TextDecoder('utf-8', { fatal: true });
export const utf8 = (s) => enc.encode(s);
export const b64 = (a) =>
  btoa(String.fromCharCode(...new Uint8Array(a)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
export const unb64 = (s) => {
  if (typeof s !== 'string' || !s.length || !/^[A-Za-z0-9_-]+$/.test(s) || s.length % 4 === 1)
    throw Error('BASE64');
  const a = Uint8Array.from(
    atob(
      s
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(s.length / 4) * 4, '='),
    ),
    (c) => c.charCodeAt(0),
  );
  if (b64(a) !== s) throw Error('BASE64');
  return a;
};
export const sha = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
export const hex = (a) => Array.from(new Uint8Array(a), (v) => v.toString(16).padStart(2, '0')).join('');
const eq = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
};
const uuid = (s) =>
  typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const integer = (n) => Number.isSafeInteger(n) && n >= 0;
export function publicJwk(j) {
  if (
    !j ||
    j.kty !== 'EC' ||
    j.crv !== 'P-256' ||
    'd' in j ||
    unb64(j.x).length !== 32 ||
    unb64(j.y).length !== 32
  )
    throw Error('KEY_INVALID');
  return { crv: 'P-256', kty: 'EC', x: j.x, y: j.y };
}
export async function thumb(j) {
  const k = publicJwk(j);
  await crypto.subtle.importKey('jwk', k, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return b64(await sha(utf8(JSON.stringify(k))));
}
export async function pair() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
    'verify',
  ]);
  return {
    privateKey: k.privateKey,
    publicKey: k.publicKey,
    jwk: publicJwk(await crypto.subtle.exportKey('jwk', k.publicKey)),
  };
}
export function proofBytes(c) {
  if (
    !uuid(c.owner) ||
    !uuid(c.license) ||
    !uuid(c.challenge) ||
    c.sku !== 'redown-unlimited' ||
    !['activate', 'refresh'].includes(c.operation) ||
    !integer(c.exp) ||
    unb64(c.nonce).length !== 32 ||
    unb64(c.thumbprint).length !== 32 ||
    (c.operation === 'activate' ? c.activation !== null : !uuid(c.activation))
  )
    throw Error('CHALLENGE_INVALID');
  return utf8(
    JSON.stringify([
      'redown/licensing-proof/v1',
      c.owner,
      c.license,
      c.sku,
      c.operation,
      c.challenge,
      c.activation,
      c.thumbprint,
      c.nonce,
      c.exp,
    ]),
  );
}
export async function signBytes(k, b) {
  return b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, b));
}
export async function verifyProof(c, j, sig, now) {
  try {
    if (!integer(now) || c.exp <= now || c.exp - now > 300 || (await thumb(j)) !== c.thumbprint) return false;
    const k = await crypto.subtle.importKey(
      'jwk',
      publicJwk(j),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const s = unb64(sig);
    return (
      s.length === 64 && (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, s, proofBytes(c)))
    );
  } catch {
    return false;
  }
}
export async function issueLease(claims, k, kid) {
  if (claims.kid !== kid || !['sandbox', 'live'].includes(claims.env)) throw Error('SIGNER_SCOPE');
  const input =
    b64(utf8(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid }))) + '.' + b64(utf8(JSON.stringify(claims)));
  return input + '.' + (await signBytes(k, utf8(input)));
}
export async function verifyLease(jws, trust, expected, now, installationPrivateKey, installationJwk) {
  try {
    if (typeof jws !== 'string' || jws.length > 8192 || !integer(now)) return false;
    const parts = jws.split('.');
    if (parts.length !== 3) return false;
    const h = JSON.parse(dec.decode(unb64(parts[0]))),
      c = JSON.parse(dec.decode(unb64(parts[1])));
    if (
      h.alg !== 'ES256' ||
      h.typ !== 'JWT' ||
      Object.keys(h).sort().join(',') !== 'alg,kid,typ' ||
      !Object.hasOwn(trust, h.kid) ||
      h.kid !== c.kid
    )
      return false;
    const key = await crypto.subtle.importKey(
      'jwk',
      publicJwk(trust[h.kid]),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const sig = unb64(parts[2]);
    if (
      sig.length !== 64 ||
      !(await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        key,
        sig,
        utf8(parts[0] + '.' + parts[1]),
      ))
    )
      return false;
    if (
      c.v !== 1 ||
      c.iss !== expected.iss ||
      c.aud !== expected.aud ||
      c.env !== expected.env ||
      c.license !== expected.license ||
      c.activation !== expected.activation ||
      c.cnf !== expected.cnf ||
      !uuid(c.jti) ||
      !uuid(c.license) ||
      !uuid(c.activation) ||
      !integer(c.generation) ||
      c.generation < 1 ||
      !integer(c.policy_version) ||
      c.policy_version < 1 ||
      !integer(c.iat) ||
      !integer(c.refresh_after) ||
      !integer(c.exp) ||
      c.iat > now ||
      c.exp <= now ||
      c.refresh_after <= c.iat ||
      c.refresh_after >= c.exp ||
      c.exp - c.iat > 72 * 3600
    )
      return false;
    if ((await thumb(installationJwk)) !== c.cnf) return false;
    const pub = await crypto.subtle.importKey(
      'jwk',
      publicJwk(installationJwk),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const nonce = crypto.getRandomValues(new Uint8Array(32));
    const local = unb64(await signBytes(installationPrivateKey, nonce));
    if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, local, nonce))) return false;
    return c;
  } catch {
    return false;
  }
}
export async function verifyWebhookSignature(raw, header, secret, now, tolerance = 300) {
  try {
    if (
      !(raw instanceof Uint8Array) ||
      raw.length > 1048576 ||
      typeof header !== 'string' ||
      header.length > 8192 ||
      typeof secret !== 'string' ||
      !secret.startsWith('whsec_') ||
      !integer(now) ||
      !integer(tolerance) ||
      tolerance > 300
    )
      return false;
    const entries = header.split(',').map((x) => x.split('=')),
      ts = entries.filter((x) => x[0] === 't'),
      signatures = entries.filter((x) => x[0] === 'v1').map((x) => x[1]);
    if (ts.length !== 1 || !/^\d+$/.test(ts[0][1]) || !signatures.length || signatures.length > 8)
      return false;
    const n = Number(ts[0][1]);
    if (!integer(n) || Math.abs(now - n) > tolerance) return false;
    const prefix = utf8(ts[0][1] + '.');
    const message = new Uint8Array(prefix.length + raw.length);
    message.set(prefix);
    message.set(raw, prefix.length);
    const k = await crypto.subtle.importKey('raw', utf8(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
      'sign',
    ]);
    const expected = new Uint8Array(await crypto.subtle.sign('HMAC', k, message));
    let valid = false;
    for (const s of signatures) {
      if (/^[0-9a-f]{64}$/.test(s)) {
        const a = Uint8Array.from(s.match(/../g), (x) => parseInt(x, 16));
        valid = eq(expected, a) || valid;
      }
    }
    return valid;
  } catch {
    return false;
  }
}
