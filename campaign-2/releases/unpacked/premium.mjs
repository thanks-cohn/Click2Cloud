import { thumb, pair, b64, verifyLease } from './premium-crypto.mjs';
import { sandbox, live } from './premium-registry.mjs';
import { need, now, seal, response, authorized, checkout, audience } from './premium-contract.mjs';
export function keyStore(p) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(
      p.mode === 'sandbox' ? 'redown-mini-licensing-lab' : 'redown-mini-production',
      1,
    );
    req.onupgradeneeded = () => req.result.createObjectStore('keys');
    req.onerror = () => reject(Error('LAB_KEY_STORE_UNAVAILABLE'));
    req.onsuccess = () => {
      const db = req.result;
      resolve({
        read: () =>
          new Promise((ok, no) => {
            const t = db.transaction('keys', 'readonly');
            const r = t.objectStore('keys').get('installation');
            r.onsuccess = () => ok(r.result);
            r.onerror = () => no(r.error);
          }),
        write: (value) =>
          new Promise((ok, no) => {
            const t = db.transaction('keys', 'readwrite');
            t.objectStore('keys').put(value, 'installation');
            t.oncomplete = () => ok();
            t.onerror = () => no(t.error);
            t.onabort = () => no(t.error);
          }),
        close: () => db.close(),
      });
    };
  });
}
export async function rpc(p, k, action, code, offer, transport = fetch) {
  const request = crypto.randomUUID();
  const body = { kind: 'installation', iss: p.issuer, env: p.mode, jwk: k.jwk, time: now(), request, action };
  if (code) body.code = code;
  if (offer) body.offer = offer;
  const packet = await seal(body, k.privateKey);
  const r = await transport(p.issuer, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(packet),
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  });
  const data = await r.json();
  if (!r.ok)
    throw Error(
      ['DENIED', 'SLOTS', 'PENDING', 'REVOKED', 'CLOSED', 'REVIEW', 'REQUOTE'].includes(data.code)
        ? data.code
        : 'UNAVAILABLE',
    );
  const out = await response(p, data, request, k, k.seq || 1);
  k.seq = out.seq;
  if (action === 'enroll' || action === 'claim') k.admission = data;
  return { ...out, certificate: data.certificate };
}
async function run(p, action, arg) {
  const db = await keyStore(p);
  try {
    const k = (await db.read()) || (await pair());
    need(k.privateKey.extractable === false);
    if (!k.recoveryCode) k.recoveryCode = 'RDN-' + b64(crypto.getRandomValues(new Uint8Array(32)));
    await db.write(k);
    if (action === 'id') return thumb(k.jwk);
    if (p.mode === 'sandbox' && action !== 'enroll') {
      try {
        const proof = await response(p, k.admission, k.admission.reply.body.request, k, k.seq || 1);
        k.assignment = proof.until;
      } catch {
        const fresh = await rpc(p, k, 'enroll');
        k.assignment = fresh.until;
        await db.write(k);
      }
    }
    // Only re-use the original installation's valid sandbox proof in admitted QA.
    if (p.mode === 'sandbox' && !k.saved && k.assignment > now()) {
      const name = 'redown-mini.licensing-lab.v1';
      const saved = (await chrome.storage.local.get(name))[name];
      if (saved && !saved.denied) {
        const v = await verifyLease(
          saved.lease,
          { 'sandbox-es256-v1': p.root },
          {
            iss: p.issuer.replace('redown-v2', 'licensing-guest-lab-v1'),
            aud: audience,
            env: 'sandbox',
            license: saved.licenseId,
            activation: saved.activationId,
            cnf: await thumb(k.jwk),
          },
          now(),
          k.privateKey,
          k.jwk,
        );
        if (v && v.policy_version === 1 && v.refresh_after - v.iat === 86400 && v.exp - v.iat === 259200) {
          k.pending = true;
          await db.write(k);
          if (action === 'status' && v.refresh_after > now()) return 'Legacy Premium verified';
        }
      }
    }
    if (action === 'enroll') {
      const proof = await rpc(p, k, 'enroll');
      k.assignment = proof.until;
      await db.write(k);
      return;
    }
    let claims;
    if (k.saved)
      try {
        claims = await authorized(p, k.saved, k);
      } catch {}
    if (action === 'status' || action === 'tick') {
      if (!k.pending && !k.saved) {
        return 'No verified license';
      }
      if (claims && claims.refresh_after > now() && (p.mode === 'live' || k.assignment > now()))
        return 'Premium verified';
      if (action === 'tick' && k.next > now()) return;
    }
    if (action === 'buy') {
      need(arg?.issuer === p.issuer, 'REQUOTE');
      need(!k.saved, 'REVIEW');
      k.pending = true;
      await db.write(k);
      const result = await rpc(p, k, 'buy', k.recoveryCode, arg);
      await db.write(k);
      await chrome.tabs.create({ url: checkout(result.url, p.mode) });
      return 'Waiting for payment verification';
    }
    if (action === 'quote') {
      const v = await rpc(p, k, 'quote');
      need(v.currency === 'usd' && Number.isSafeInteger(v.amount) && v.amount > 0);
      await db.write(k);
      return { issuer: p.issuer, amount: v.amount, price: v.price, currency: v.currency };
    }
    const code = action === 'redeem' ? arg : k.recoveryCode;
    need(/^RDN-[A-Za-z0-9_-]{43}$/.test(code), 'INVALID');
    try {
      const result = await rpc(p, k, 'claim', code);
      await authorized(p, result, k);
      if (k.saved) need(k.saved.license === result.license && k.saved.activation === result.activation);
      k.saved = result;
      k.assignment = result.until;
      k.pending = false;
      k.recoveryCode = code;
      k.next = 0;
      await db.write(k);
      return 'Premium verified';
    } catch (e) {
      if (action !== 'redeem') {
        k.next = now() + (k.pending ? 60 : 900);
        if (['DENIED', 'REVOKED', 'SLOTS'].includes(e.message)) {
          delete k.saved;
          k.assignment = 0;
        }
        await db.write(k);
        if (k.saved && claims && p.mode === 'live')
          return 'Premium verified offline until ' + new Date(claims.exp * 1000).toLocaleString();
      }
      throw e;
    }
  } finally {
    db.close();
  }
}
export function selectProfile(qa, registry) {
  const p = qa === true ? registry.sandbox : registry.live;
  need(p, 'ENROLL');
  need(p.mode === (qa === true ? 'sandbox' : 'live'));
  return p;
}
export function premium(action, arg) {
  return navigator.locks.request('redown-premium', async () => {
    const storage = chrome.storage.local;
    if (action === 'ids')
      return 'QA ' + (await run(sandbox, 'id')) + (live ? ' · Production ' + (await run(live, 'id')) : '');
    if (action === 'enroll') {
      await run(sandbox, 'enroll');
      await storage.set({ privateContext: true });
      action = 'status';
    }
    const qa = (await storage.get('privateContext')).privateContext === true;
    const p = selectProfile(qa, { sandbox, live });
    let result;
    try {
      result = await run(p, action, arg);
    } catch (e) {
      if (qa && e.message === 'DENIED') await storage.remove('privateContext');
      throw e;
    }
    return typeof result === 'string' ? (qa ? 'Sandbox · ' : 'Production · ') + result : result;
  });
}
