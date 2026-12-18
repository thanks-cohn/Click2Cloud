import { thumb, pair, b64, verifyLease, hex, sha, utf8 } from './premium-crypto.mjs';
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
  const prior = k.saved?.license ?? k.transition?.license;
  if (action === 'claim' && prior) body.transition = prior;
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
  if (action === 'claim' && out.transition) {
    need(prior && out.license === prior && ['zero','disputed'].includes(out.transition) &&
      Number.isSafeInteger(out.checkedAt) && out.checkedAt <= now()+120);
    throw Object.assign(Error('REVOKED'), {transition:out.transition, checkedAt:out.checkedAt});
  }
  k.seq = out.seq;
  if (action === 'enroll' || action === 'claim') k.admission = data;
  return { ...out, certificate: data.certificate };
}
const changed = () => chrome.storage.local.set({ premiumRevision: crypto.randomUUID() });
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
          if (action === 'key') throw Error('NO_KEY');
          if (action === 'status' && v.refresh_after > now())
            return { verified: true, legacy: true, expires: v.exp };
          if (['quote', 'buy'].includes(action)) throw Error('REVIEW');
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
    if (action === 'key') {
      need(
        claims &&
          claims.recovery_hash === hex(await sha(utf8(k.recoveryCode))) &&
          /^RDN-[A-Za-z0-9_-]{43}$/.test(k.recoveryCode),
        'NO_KEY',
      );
      return k.recoveryCode;
    }
    if (action === 'quote' || action === 'buy') {
      // A stale second shelf must not silently turn a new buy into a retry.
      need(!!k.pending === !!arg?.resume, 'PENDING');
      need(!k.saved, 'REVIEW');
    }
    if (action === 'status' || action === 'tick') {
      if (!k.pending && !k.saved && k.transition?.kind !== 'disputed') {
        return { verified: false };
      }
      if (claims && claims.refresh_after > now() && (p.mode === 'live' || k.assignment > now()))
        return { verified: true, expires: claims.exp };
      if (k.next > now())
        return claims
          ? { verified: true, expires: claims.exp, offline: true }
          : { verified: false, pending: !!k.pending, unavailable: !!k.saved };
    }
    if (action === 'buy') {
      need(arg?.issuer === p.issuer, 'REQUOTE');
      need(!k.saved, 'REVIEW');
      k.pending = true;
      await db.write(k);
      await changed();
      let result;
      try {
        result = await rpc(p, k, 'buy', k.recoveryCode, arg);
      } catch (e) {
        if (!arg.resume && ['REQUOTE', 'DENIED', 'CLOSED'].includes(e.message)) {
          k.pending = false;
          await db.write(k);
          await changed();
        }
        throw e;
      }
      await db.write(k);
      await chrome.tabs.create({ url: checkout(result.url, p.mode) });
      return { verified: false, pending: true };
    }
    if (action === 'quote') {
      const v = await rpc(p, k, 'quote', k.pending ? k.recoveryCode : undefined);
      need(v.currency === 'usd' && Number.isSafeInteger(v.amount) && v.amount > 0);
      await db.write(k);
      return { resume: !!k.pending, issuer: p.issuer, amount: v.amount, price: v.price, currency: v.currency };
    }
    const code = action === 'redeem' ? arg : k.recoveryCode;
    if (action === 'redeem' && k.saved) need(code === k.recoveryCode, 'REVIEW');
    need(/^RDN-[A-Za-z0-9_-]{43}$/.test(code), 'INVALID');
    try {
      const result = await rpc(p, k, 'claim', code);
      // Only a signed, installation-bound terminal expiry can release an abandoned attempt.
      if (result.expired && k.pending && !k.saved && action !== 'redeem') {
        k.pending = false;
        k.next = 0;
        delete k.recoveryCode;
        await db.write(k);
        await changed();
        return { verified: false, error: 'Unpaid checkout expired. Unlock Premium to start again.' };
      }
      const issued = await authorized(p, result, k);
      need(issued.recovery_hash === hex(await sha(utf8(code))));
      if (k.saved) need(k.saved.license === result.license && k.saved.activation === result.activation);
      delete k.transition;
      k.saved = result;
      k.assignment = result.until;
      k.pending = false;
      k.recoveryCode = code;
      k.next = 0;
      await db.write(k);
      await changed();
      return { verified: true, expires: issued.exp };
    } catch (e) {
      if (action !== 'redeem' || (k.saved && ['REVIEW','REVOKED','SLOTS','DENIED'].includes(e.message))) {
        k.next = now() + (k.pending ? 10 : 900);
        if (['DENIED', 'REVOKED', 'SLOTS', 'REVIEW'].includes(e.message)) {
          if (e.transition) k.transition = {
            kind:e.transition, checkedAt:e.checkedAt,
            ...(e.transition==='disputed' && {license:k.saved?.license ?? k.transition?.license})
          };
          delete k.saved;
          k.assignment = 0;
        }
        await db.write(k);
        if (e.transition) await changed().catch(()=>{});
        if (k.saved && claims && (p.mode === 'live' || k.assignment > now()))
          return { verified: true, expires: claims.exp, offline: true };
        if (k.pending && e.message === 'PENDING') return { verified: false, pending: true };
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
      await changed();
      action = 'status';
    }
    if (action === 'leaveQA') {
      need(live, 'ENROLL');
      await storage.set({ privateContext: false });
      await changed();
      action = 'status';
    }
    let qa = (await storage.get('privateContext')).privateContext === true;
    // Only this sandbox-only build may enroll on an explicit customer action.
    if (!qa && !live && (action === 'quote' || action === 'redeem')) {
      await run(sandbox, 'enroll');
      await storage.set({ privateContext: true });
      qa = true;
    }
    // Background maintenance never submits a buy or transfers a QA code to live.
    if (action === 'tick' && qa && live) await run(live, 'tick').catch(() => {});
    const p = selectProfile(qa, { sandbox, live });
    // Stay in this context on denial. Never retry an expired QA action as live.
    const result = await run(p, action, arg);
    return typeof result === 'object' ? { ...result, mode: p.mode } : result;
  });
}

// Read the existing installation proof without acquiring the purchase lock,
// refreshing credentials or waiting for a network request on the delivery path.
export async function cachedAccess() {
  const qa = (await chrome.storage.local.get('privateContext')).privateContext === true;
  const p = selectProfile(qa, { sandbox, live });
  const db = await keyStore(p);
  try {
    const k = await db.read();
    if (!k?.saved) {
      if (k?.transition?.kind === 'zero') return k.transition;
      if (k?.transition?.kind === 'disputed') return 'unknown';
      if (qa && (await chrome.storage.local.get('redown-mini.licensing-lab.v1'))['redown-mini.licensing-lab.v1'])
        return (await premium('status')).verified ? 'paid' : 'unknown';
      return 'free';
    }
    const claims = await authorized(p, k.saved, k);
    return claims && (!qa || k.assignment > now()) ? 'paid' : 'unknown';
  } catch { return 'unknown'; }
  finally { db.close(); }
}
