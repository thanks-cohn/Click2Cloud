// Read-only receipt for the first private paid run since bd6ae09d.
// Never print raw provider responses, customer fields, fingerprints or IDs.
import assert from 'node:assert/strict';
const env = process.env;
const project = 'gkgckwnnecaeyugpyrnt';
const account = 'acct_1NDbyyCddXlFSjNG';
assert.ok(
  env.SUPABASE_PROJECT_ID === project &&
    env.SUPABASE_ACCESS_TOKEN &&
    env.STRIPE_SECRET_KEY &&
    ['test', 'sandbox'].includes(env.LICENSING_ENVIRONMENT),
);
async function read(path, query) {
  const url = query
    ? 'https://api.supabase.com/v1/projects/' +
      project +
      '/database/query/read-only'
    : 'https://api.stripe.com/v1/' + path;
  const r = await fetch(url, {
    method: query ? 'POST' : 'GET',
    redirect: 'error',
    headers: {
      Authorization:
        'Bearer ' + (query ? env.SUPABASE_ACCESS_TOKEN : env.STRIPE_SECRET_KEY),
      ...(query
        ? { 'Content-Type': 'application/json' }
        : { 'Stripe-Version': '2025-04-30.basil' }),
    },
    body: query ? JSON.stringify({ query }) : undefined,
  });
  if (!r.ok) throw Error('provider HTTP ' + r.status);
  return r.json();
}
const sql = (query) => read(null, query);
// Aggregate the entire first v2 test window without exporting customer data.
assert.ok(
  (await read('account')).id === account &&
    (await read('balance')).livemode === false,
);
const rows =
  await sql(`select o.id,o.payment,o.session,o.created, e.id event_id,
 (select count(*) from licensing.orders where not legacy) orders,
 (select count(distinct license) from licensing.orders where not legacy) licenses,
 (select count(*) from licensing_dev.purchases) old_purchases,
 (select count(*) from licensing_dev.licenses) old_licenses,
 (select count(*) from licensing_dev.licenses where id=o.license) copied_license,
 (select count(*) from licensing_dev.purchases where stripe_payment_id=o.payment) copied_payment,
 (select count(distinct fp) from licensing.slots where active and license=o.license) devices,
 (select count(distinct activation) from licensing.slots where active and license=o.license) activations,
 (select count(*) from licensing.mail where id=o.id and sent) accepted_mail
 from licensing.orders o join licensing.events e on o.session=e.session and e.done
 where not legacy and o.state='paid' and o.amount=699 and o.price='price_1UnGhNCddXlFSjNGJACh9nj0'
 and o.issuer='https://gkgckwnnecaeyugpyrnt.supabase.co/functions/v1/redown-v2'`);
assert.equal(rows.length, 1);
const { id, payment, session, created, event_id, ...counts } = rows[0];
console.log(new Date().toISOString(), counts);
assert.ok(
  +counts.orders === 1 &&
    +counts.licenses === 1 &&
    +counts.devices === 2 &&
    +counts.activations === 2 &&
    +counts.old_purchases === 10 &&
    +counts.old_licenses === 10 &&
    +counts.copied_license === 0 &&
    +counts.copied_payment === 0 &&
    +counts.accepted_mail === 1,
);
const since = Math.floor(Date.parse(created) / 1000) - 60;
const list = await read(
  'checkout/sessions?limit=100&created%5Bgte%5D=' + since,
);
assert.ok(!list.has_more);
const sessions = list.data.filter(
  (s) =>
    s.client_reference_id === id || s.metadata?.purpose === 'redown-sandbox',
);
assert.equal(sessions.length, 1);
const s = sessions[0];
assert.ok(
  s.id === session &&
    s.client_reference_id === id &&
    !s.livemode &&
    s.payment_intent === payment &&
    s.payment_status === 'paid' &&
    s.status === 'complete' &&
    s.amount_total === 699 &&
    s.currency === 'usd',
);
const charges = await read(
  'charges?limit=100&payment_intent=' + encodeURIComponent(payment),
);
assert.ok(!charges.has_more);
const success = charges.data.filter((c) => c.paid && c.status === 'succeeded');
assert.equal(success.length, 1);
const c = success[0];
assert.ok(
  !c.livemode &&
    c.payment_intent === payment &&
    c.amount_captured === 699 &&
    c.currency === 'usd' &&
    c.amount_refunded === 0 &&
    !c.disputed,
);
console.log(
  'PASS one matching Checkout Session, one captured USD 6.99 test charge, no refund or dispute',
);
const event = await read('events/' + encodeURIComponent(event_id));
assert.ok(
  !event.livemode &&
    event.type === 'checkout.session.completed' &&
    event.data.object.id === session,
);
console.log('Stripe pending webhook deliveries', event.pending_webhooks);
assert.equal(event.pending_webhooks, 0);
console.log('PASS matched completed Stripe event and no pending deliveries');
