import postgres from 'npm:postgres@3.4.7';
import { service } from './service.mjs';
import { need } from '../redown-mini/src/premium-contract.mjs';
import { sandbox, live } from '../redown-mini/src/premium-registry.mjs';
import { unb64 } from '../redown-mini/src/premium-crypto.mjs';

function get(name: string) {
  const value = Deno.env.get(name === 'SUPABASE_URL' ? name : 'REDOWN_V2_' + name);
  need(value);
  return value!;
}
const mode = get('LICENSING_ENVIRONMENT');
const p = mode === 'sandbox' ? sandbox : live;
need(p && p.mode === mode && p.issuer === get('SUPABASE_URL') + '/functions/v1/redown-v2');
const sql = postgres(get('LICENSING_DB_URL'), {
  max: 2,
  prepare: false,
  ssl: 'verify-full',
  idle_timeout: 10,
  connect_timeout: 5,
});
// Reuse existing project-local test credentials only on the pinned sandbox.
function providerKey(name: string) {
  return (p === sandbox && !Deno.env.has('REDOWN_V2_' + name) && Deno.env.get(name)) || get(name);
}
const token = providerKey('STRIPE_SECRET_KEY');
need(new RegExp('^(sk|rk)_' + (mode === 'sandbox' ? 'test' : 'live') + '_').test(token));
const from = get('MAIL_FROM');
const sender = /^(?:ReDown <([a-z0-9+_-]+@tinker\.services)>|([a-z0-9+_-]+@tinker\.services))$/.exec(from);
need(sender);
const senderAddress = sender![1] || sender![2];
const mailKey = providerKey('RESEND_API_KEY');
const worker = get('MAIL_WORKER_TOKEN');
need(worker.length >= 32);
const key = await crypto.subtle.importKey(
  'pkcs8',
  unb64(get('LEASE_SIGNER')),
  { name: 'ECDSA', namedCurve: 'P-256' },
  false,
  ['sign'],
);
const conf = {
  p,
  key,
  certificate: JSON.parse(get('LEAF_CERTIFICATE')),
  account: get('STRIPE_ACCOUNT_ID'),
  product: get('STRIPE_PRODUCT_ID'),
  price: get('STRIPE_PRICE_ID'),
  amount: Number(get('AMOUNT_MINOR')),
  enabled: get('PURCHASE_ENABLED') === 'true' && Deno.env.get('REDOWN_V2_RETENTION_APPROVED') === '30d',
  publicAdmission: mode === 'live' && Deno.env.get('REDOWN_V2_PUBLIC_ADMISSION') === 'true',
  hooks: [get('STRIPE_WEBHOOK_SECRET'), Deno.env.get('REDOWN_V2_PREVIOUS_WEBHOOK_SECRET')].filter(Boolean),
  keks: JSON.parse(get('RECOVERY_KEK')),
  version: get('KEK_VERSION'),
};
need(conf.hooks.every((value) => value && /^whsec_[A-Za-z0-9]+$/.test(value)));
need(/^v[1-9][0-9]*$/.test(conf.version) && unb64(conf.keks[conf.version]).length === 32);
need(mode !== 'sandbox' || conf.account === 'acct_1NDbyyCddXlFSjNG');
async function stripe(path: string, form?: Record<string, string>, idem?: string) {
  const headers = new Headers({ 'Stripe-Version': '2025-04-30.basil', Authorization: 'Bearer ' + token });
  if (idem) headers.set('Idempotency-Key', idem);
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    headers,
    method: form ? 'POST' : 'GET',
    body: form ? new URLSearchParams(form) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  need(r.ok);
  return r.json();
}
async function send(to: string, code: string, id: string) {
  const subject = (mode === 'sandbox' ? '[Sandbox] ' : '') + 'Your ReDown Premium license';
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: 'Bearer ' + mailKey,
      'Content-Type': 'application/json',
      'Idempotency-Key': id,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text:
        subject +
        '\n\n' +
        code +
        '\n\nOpen the ReDown shelf → Enter License Key to activate. Choose Manage License once activated. Keep this key private. https://redown.online/how-to-activate.html',
    }),
  });
  need(r.ok && (await r.json()).id);
}
async function mailCheck() {
  const r = await fetch('https://api.resend.com/emails', {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(10000),
    headers:{Authorization:'Bearer '+mailKey,'Content-Type':'application/json',
      'Idempotency-Key':'redown-production-mail-check-v1'},
    body:JSON.stringify({from,to:[senderAddress],subject:'ReDown production delivery check',
      text:'ReDown production email configuration check. No purchase or license was created.'}),
  });
  need(r.ok && (await r.json()).id);
}
const app = service(conf, (s: string, args: string[]) => sql.unsafe(s, args), stripe, send);
Deno.serve(async (req) => {
  const path = new URL(req.url).pathname.split('/').pop();
  try {
    need(req.method === 'POST');
    if (path === 'mail-check') {
      need(mode === 'live' && req.headers.get('authorization') === 'Bearer ' + worker);
      await app.health();
      await mailCheck();
      return Response.json({ok:true});
    }
    if (path === 'health') {
      need(req.headers.get('authorization') === 'Bearer ' + worker);
      return Response.json(await app.health());
    }
    const stream = req.body!.getReader(),
      buf = new Uint8Array(path === 'stripe' ? 1048576 : 8192);
    let n = 0;
    for (;;) {
      const { value, done } = await stream.read();
      if (done) break;
      buf.set(value, n);
      n += value.length;
    }
    const bytes = buf.subarray(0, n);
    if (path === 'stripe') await app.webhook(bytes, req.headers.get('stripe-signature'));
    else if (path === 'mail') {
      need(req.headers.get('authorization') === 'Bearer ' + worker);
      await app.drain();
    } else {
      need(path === 'redown-v2');
      return Response.json(await app.call(JSON.parse(new TextDecoder().decode(bytes))), {
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    const code = ['REVIEW', 'REVOKED', 'SLOTS', 'DENIED', 'PENDING', 'CLOSED', 'REQUOTE'].includes(msg)
      ? msg
      : 'UNAVAILABLE';
    return Response.json({ code }, { status: code === 'UNAVAILABLE' ? 503 : 409 });
  }
});
