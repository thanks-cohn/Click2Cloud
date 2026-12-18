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
const [scope] = await sql(`select now() checked_at,
 (select count(*)::int from licensing.admission where until_at>now()) admissions,
 (select count(*)::int from licensing.orders where not legacy) orders
 from licensing.origin where mode='sandbox' and account='${account}'
 and issuer='https://${project}.supabase.co/functions/v1/redown-v2'`);
assert.ok(scope);
console.log(scope);
if (scope.orders !== 1) {
  console.log('BLOCKED expected one new order');
  process.exitCode = 2;
} else {
  const [row] = await sql(`select o.id,o.session,o.payment,
   o.state='paid' and o.license is not null and o.amount=699 and o.price='price_1UnGhNCddXlFSjNGJACh9nj0' settled,
   (select count(*)::int from licensing.events e where e.session=o.session and e.done) completed,
   m.ready,m.sent,m.tries,
   (select count(*)::int from licensing.slots s where s.license=o.license and s.active) slots,
   exists(select from licensing.slots s where s.license=o.license and s.active and s.fp=o.fp) buyer
   from licensing.orders o left join licensing.mail m on o.id=m.id where not o.legacy`);
  const { id, session, payment, ...summary } = row;
  console.log(summary);
  assert.ok(/^cs_test_[a-zA-Z0-9]+$/.test(session));
  assert.ok(
    (await read('balance')).livemode === false &&
      (await read('account')).id === account,
  );
  const s = await read('checkout/sessions/' + session);
  assert.ok(
    s.id === session &&
      s.client_reference_id === id &&
      s.livemode === false &&
      s.status === 'complete' &&
      s.payment_status === 'paid' &&
      s.payment_intent === payment &&
      s.mode === 'payment' &&
      s.currency === 'usd' &&
      s.amount_total === 699 &&
      s.metadata?.purpose === 'redown-sandbox',
  );
  console.log('PASS paid Stripe test session linked to order');
  assert.ok(
    summary.settled &&
      summary.completed === 1 &&
      summary.ready &&
      summary.sent &&
      summary.buyer &&
      summary.slots === 2,
  );
  console.log(
    'PASS settlement, provider acceptance and two active slots. Verify inbox and installed UI separately.',
  );
}
