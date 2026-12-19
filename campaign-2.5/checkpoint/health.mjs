// Trigger one authenticated health request without exporting Vault material.
import assert from 'node:assert/strict';
const project = 'gkgckwnnecaeyugpyrnt';
const env = process.env;
assert.ok(
  env.SUPABASE_PROJECT_ID === project &&
    env.SUPABASE_ACCESS_TOKEN &&
    ['test', 'sandbox'].includes(env.LICENSING_ENVIRONMENT),
);
async function sql(query) {
  const r = await fetch(
    'https://api.supabase.com/v1/projects/' + project + '/database/query',
    {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + env.SUPABASE_ACCESS_TOKEN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
      redirect: 'error',
    },
  );
  if (!r.ok) throw Error('database HTTP ' + r.status);
  return r.json();
}
const [request] = await sql(
  `select net.http_post(url:='https://gkgckwnnecaeyugpyrnt.supabase.co/functions/v1/redown-v2/health',headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='redown_v2_worker')),body:='{}'::jsonb,timeout_milliseconds:=40000) as id`,
);
assert.ok(Number.isSafeInteger(Number(request.id)));
let result;
for (let i = 0; i < 20 && !result; i++) {
  await new Promise((r) => setTimeout(r, 2400));
  [result] = await sql(
    'select status_code,content from net._http_response where id=' +
      Number(request.id),
  );
}
assert.equal(result?.status_code, 200);
const { mode, privatePurchases, sequence } = JSON.parse(result.content);
assert.ok(
  mode === 'sandbox' &&
    Number.isInteger(sequence) &&
    typeof privatePurchases === 'boolean',
);
console.log(new Date().toISOString(), 'HTTP 200', {
  mode,
  privatePurchases,
  sequence,
});
assert.equal(privatePurchases, process.argv[2] === '--expect-private-open');
