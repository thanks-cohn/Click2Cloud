const e = process.env;
const project = 'gkgckwnnecaeyugpyrnt';
if (e.SUPABASE_PROJECT_ID !== project || !['test', 'sandbox'].includes(e.LICENSING_ENVIRONMENT))
  throw Error('scope');
async function call(path, form, stripe = false) {
  const r = await fetch(
    (stripe ? 'https://api.stripe.com/v1' : 'https://api.supabase.com/v1/projects/' + project) + path,
    {
      method: form ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + (stripe ? e.STRIPE_SECRET_KEY : e.SUPABASE_ACCESS_TOKEN),
        ...(stripe
          ? { 'Stripe-Version': '2025-04-30.basil' }
          : form
            ? { 'Content-Type': 'application/json' }
            : {}),
      },
      body: form ? (stripe ? new URLSearchParams(form) : JSON.stringify(form)) : undefined,
      redirect: 'error',
    },
  );
  if (!r.ok) throw Error('HTTP ' + r.status);
  return r.json();
}
const sql = (query) => call('/database/query/read-only', { query });
const pay = (path, body) => call(path, body, true);
const projectInfo = await call('');
if (projectInfo.name !== 'tinker-licensing-dev' || projectInfo.status !== 'ACTIVE_HEALTHY')
  throw Error('project');
console.log(
  'identity',
  await sql(
    "select current_user,current_setting('transaction_read_only') ro,rolcreaterole,has_database_privilege(current_database(),'create') ddl,to_regnamespace('licensing') is not null as collision,to_regrole('redown_runtime') is not null as role_exists,to_regclass('cron.job') is not null as cron,to_regnamespace('net') is not null as net,has_function_privilege('vault.create_secret(text,text,text,uuid)','execute') as vault from pg_roles where rolname=current_user",
  ),
);
console.log(
  await sql(
    'select count(*) as total,count(distinct recovery_hash) as hashes,count(recovery_hash)-count(distinct recovery_hash) duplicate_hashes,count(distinct key_thumbprint) as fps from licensing_dev.guest_lab_installations',
  ),
);
for (const t of ['activations', 'leases', 'checkout_attempts', 'purchases', 'licenses'])
  console.log(
    t,
    await sql('select state,count(*),count(distinct id) ids from licensing_dev.' + t + ' group by state'),
  );
console.log(
  await sql(
    'select count(*) filter(where g.attempt_id is null) unmapped,count(*) filter(where g.attempt_id is not null) mapped from licensing_dev.licenses l join licensing_dev.purchases p on p.id=l.purchase_id left join licensing_dev.guest_lab_installations g on g.attempt_id=p.checkout_attempt_id',
  ),
);
console.log(await sql("select count(*) as v2_vault from vault.secrets where name like 'redown_v2%'"));
console.log(
  await sql(
    "select count(*) as constraints from pg_constraint where connamespace='licensing_dev'::regnamespace",
  ),
);
console.log(
  await sql(
    "select count(*) as v2_migrations from supabase_migrations.schema_migrations where name like '%redown_v2%'",
  ),
);
console.log(
  'deployed',
  (await call('/functions')).some((f) => f.slug === 'redown-v2'),
);
try {
  console.log(
    'v2 secrets count',
    (await call('/secrets')).filter((s) => s.name.startsWith('REDOWN_V2_')).length,
  );
} catch (err) {
  console.log('secret listing', err.message);
}
if (process.argv[2] === '--permission-session') {
  const price = 'price_1UnGhNCddXlFSjNGJACh9nj0';
  if ((await pay('/balance')).livemode !== false || (await pay('/account')).id !== 'acct_1NDbyyCddXlFSjNG')
    throw Error('mode');
  const v = await pay('/prices/' + price);
  if (
    v.id !== price ||
    !v.active ||
    v.type !== 'one_time' ||
    v.product !== 'prod_VouWQuaL2WfMks' ||
    v.currency !== 'usd' ||
    v.unit_amount !== 699 ||
    v.livemode !== false
  )
    throw Error('catalog');
  const s = await pay('/checkout/sessions', {
    mode: 'payment',
    'line_items[0][price]': price,
    'line_items[0][quantity]': 1,
    'metadata[purpose]': 'redown_permission_only',
    expires_at: Math.floor(Date.now() / 1000) + 1900,
    success_url: 'https://redown.online/how-to-activate.html',
  });
  if (!/^cs_test_[a-zA-Z0-9]+$/.test(s.id) || s.livemode !== false) throw Error('session');
  const url = '/checkout/sessions/' + s.id;
  console.log('unshared sandbox permission probe created, read match', (await pay(url)).id === s.id);
  console.log('expired unpaid', (await pay(url + '/expire', {})).status === 'expired');
}
