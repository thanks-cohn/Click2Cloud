import { unb64, utf8, publicJwk, signBytes, thumb, verifyLease } from './premium-crypto.mjs';
export const now = () => Math.floor(Date.now() / 1000);
export function need(ok, reason = 'INVALID') {
  if (!ok) throw Error(reason);
}
export const audience = 'redown-unlimited';
export function profile(mode, project, root) {
  need(['sandbox', 'live'].includes(mode) && /^[a-z]{20}$/.test(project));
  return {
    mode,
    issuer: 'https://' + project + '.supabase.co/functions/v1/redown-v2',
    root: publicJwk(root),
  };
}
export async function seal(body, key) {
  return { body, sig: await signBytes(key, utf8(JSON.stringify(body))) };
}
export async function open(envelope, jwk) {
  const key = await crypto.subtle.importKey(
    'jwk',
    publicJwk(jwk),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );
  need(
    await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      unb64(envelope.sig),
      utf8(JSON.stringify(envelope.body)),
    ),
  );
  return envelope.body;
}
export async function leaf(p, certificate, min = 0, t = now()) {
  const c = await open(certificate, p.root);
  need(
    c.kind === 'leaf' &&
      c.iss === p.issuer &&
      c.env === p.mode &&
      c.aud === audience &&
      Number.isSafeInteger(c.seq) &&
      c.seq >= min &&
      Number.isSafeInteger(c.start) &&
      Number.isSafeInteger(c.end) &&
      c.start <= t &&
      t < c.end &&
      c.kid === p.mode + '-es256-v' + c.seq,
  );
  return c;
}
export async function response(p, r, request, keys, min) {
  const c = await leaf(p, r.certificate, min);
  const b = await open(r.reply, c.jwk);
  need(
    b.kind === 'reply' &&
      b.request === request &&
      b.fp === (await thumb(keys.jwk)) &&
      b.iss === p.issuer &&
      b.env === p.mode &&
      Number.isSafeInteger(b.until) &&
      b.until > now() && b.until <= now() + 420,
  );
  return { ...b, seq: c.seq };
}
export async function authorized(p, s, keys) {
  const c = await leaf(p, s.certificate);
  const v = await verifyLease(
    s.lease,
    { [c.kid]: c.jwk },
    {
      iss: p.issuer,
      env: p.mode,
      aud: audience,
      license: s.license,
      activation: s.activation,
      cnf: await thumb(keys.jwk),
    },
    now(),
    keys.privateKey,
    keys.jwk,
  );
  need(
    v &&
      v.policy_version === 1 &&
      v.iat >= c.start &&
      v.exp <= c.end &&
      v.refresh_after - v.iat === 86400 &&
      v.exp - v.iat === 259200,
  );
  return v;
}
export function checkout(url, mode) {
  const u = new URL(url);
  need(
    u.origin === 'https://checkout.stripe.com' &&
      !u.username &&
      !u.password &&
      (mode === 'sandbox'
        ? /^\/[cg]\/pay\/cs_test_[a-zA-Z0-9]+$/
        : /^\/[cg]\/pay\/cs_live_[a-zA-Z0-9]+$/).test(u.pathname),
  );
  return u.href;
}
