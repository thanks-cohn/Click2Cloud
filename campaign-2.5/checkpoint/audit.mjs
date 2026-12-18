// Read-only. No secret values, customer identifiers or checkout links in receipts.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const ref = 'gkgckwnnecaeyugpyrnt',
  env = process.env;
assert.ok(
  env.SUPABASE_PROJECT_ID === ref &&
    env.SUPABASE_ACCESS_TOKEN &&
    env.STRIPE_SECRET_KEY &&
    ['test', 'sandbox'].includes(env.LICENSING_ENVIRONMENT),
);
const issuer = 'https://' + ref + '.supabase.co/functions/v1/redown-v2';
async function get(path, query, stripe = false) {
  const multipart = path.endsWith('/body');
  const r = await fetch(
    (stripe
      ? 'https://api.stripe.com/v1'
      : 'https://api.supabase.com/v1/projects/' + ref) + path,
    {
      redirect: 'error',
      method: query ? 'POST' : 'GET',
      headers: {
        Authorization:
          'Bearer ' +
          (stripe ? env.STRIPE_SECRET_KEY : env.SUPABASE_ACCESS_TOKEN),
        accept: multipart ? 'multipart/form-data' : 'application/json',
        ...(query ? { 'content-type': 'application/json' } : {}),
      },
      body: query ? JSON.stringify({ query }) : undefined,
    },
  );
  if (!r.ok) throw Error('provider HTTP ' + r.status);
  return multipart ? r.formData() : r.json();
}
const sql = (q) => get('/database/query/read-only', q);
const stripe = (p) => get(p, null, true);
console.log('Sandbox audit', new Date().toISOString());
assert.equal((await get('')).name, 'tinker-licensing-dev');
assert.equal((await stripe('/balance')).livemode, false);
assert.equal((await stripe('/account')).id, 'acct_1NDbyyCddXlFSjNG');
const v = await stripe('/prices/price_1UnGhNCddXlFSjNGJACh9nj0');
assert.ok(
  v.livemode === false &&
    v.product === 'prod_VouWQuaL2WfMks' &&
    v.currency === 'usd' &&
    v.unit_amount === 699 &&
    v.active &&
    v.type === 'one_time',
);
console.log('PASS test mode, account and USD 6.99 one-time product/price');
const endpoints = await stripe('/webhook_endpoints?limit=100');
assert.equal(endpoints.has_more, false);
const functions = await get('/functions');
for (const name of ['stripe-licensing-webhook-v1', 'redown-v2']) {
  const legacy = name !== 'redown-v2';
  const matches = endpoints.data.filter(
    (w) =>
      w.url ===
      (legacy ? issuer.replace('redown-v2', name) : issuer + '/stripe'),
  );
  assert.equal(matches.length, 1);
  const w = matches[0];
  assert.ok(
    w.status === 'enabled' &&
      w.livemode === false &&
      (legacy || w.api_version === '2025-04-30.basil'),
  );
  assert.deepEqual(w.enabled_events, ['checkout.session.completed']);
  const f = functions.find((f) => f.slug === name);
  assert.ok(f.status === 'ACTIVE' && f.verify_jwt === false);
  const dir = 'supabase/functions/' + name;
  const files = [
    ...(await get('/functions/' + name + '/body')).values(),
  ].filter((x) => typeof x !== 'string');
  assert.equal(files.length, readdirSync(dir).length);
  for (const file of files)
    assert.ok(
      readFileSync(dir + '/' + file.name.split('/').pop()).equals(
        Buffer.from(await file.arrayBuffer()),
      ),
    );
  console.log(
    'PASS',
    name,
    'version',
    f.version,
    'gateway, exact source and enabled endpoint',
  );
}
assert.ok(
  !functions.some((f) =>
    ['redown-provision', 'redown-certify'].includes(f.slug),
  ),
);
assert.ok(
  !(await get('/secrets')).some((x) => x.name === 'REDOWN_V2_CERTIFY_TOKEN'),
);
console.log('PASS temporary functions and certifier binding absent');
for (const table of [
  'licenses',
  'activations',
  'checkout_attempts',
  'guest_lab_installations',
  'purchases',
  'leases',
  'price_bindings',
]) {
  const [summary] = await sql(
    'select (select count(*) from redown_pre25.' +
      table +
      ') original, (select count(*) from (table redown_pre25.' +
      table +
      ' except table licensing_dev.' +
      table +
      ') changes) missing_or_changed',
  );
  console.log(table, summary);
  assert.equal(Number(summary.missing_or_changed), 0);
}
console.log(
  await sql(
    'select (select count(*) from licensing.orders where legacy) historical,(select count(*) from licensing.orders where not legacy) new_orders,(select count(*) from licensing.slots) slots,(select count(*) from licensing.admission where until_at>now()) admissions,(select count(*) from licensing.events) events,(select count(*) from licensing.mail) outbox',
  ),
);
console.log(
  await sql(
    "select jobname,status,count(*) from cron.job_run_details join cron.job using(jobid) where jobname like 'redown-v2-%' group by 1,2",
  ),
);
console.log(
  'pg_net status aggregate',
  await sql('select status_code,count(*) from net._http_response group by 1'),
);
