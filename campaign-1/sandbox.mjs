// Pinned legacy sandbox only. Never read a profile file or follow a redirect.
import {createHash} from 'node:crypto'
const env = process.env
const project = 'gkgckwnnecaeyugpyrnt'
const base = 'https://' + project + '.supabase.co'
const account = 'acct_1NDbyyCddXlFSjNG'
const product = 'prod_VouWQuaL2WfMks'
const price = 'price_1UnGhNCddXlFSjNGJACh9nj0'
const webhook = 'stripe-licensing-webhook-v1'
const guest = 'licensing-guest-lab-v1'
const hashes = {
  [guest]: '9ee9f5b882fafc6b8bd0d158b556540f77664a7e',
  'licensing-recovery-lab-v1': '12e67c6b9f66dd94366e0fbb1c42264919cfd1bc',
  'licensing-license-mail-lab-v1': '3fc059215f4c4de17504ef6baaa496381b787fed',
  [webhook]: 'a67749f001e640c1d27990e8508246ca9c34b101',
  'licensing-v1': '6c7af98c3325ba4d7a4b262bba7c3063cb53fd34'
}
function check(name, ok) {
  console.log(ok ? 'PASS' : 'FAIL',name)
  if (!ok) process.exitCode = 1
  return ok
}
if (process.argv.slice(2).join(' ') !== '--read-sandbox' ||
    !['sandbox','test'].includes(env.LICENSING_ENVIRONMENT) ||
    env.SUPABASE_PROJECT_ID !== project || env.SUPABASE_URL !== base ||
    env.STRIPE_ACCOUNT_ID !== account || env.STRIPE_PRODUCT_ID !== product ||
    env.STRIPE_PRICE_ID !== price || /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY)) {
  console.error('BLOCKED require --read-sandbox and matching donor sandbox environment')
  process.exit(2)
}
console.log(new Date().toISOString(), 'sandbox configuration only')
async function request(path, supa=false, query) {
  const token = supa ? env.SUPABASE_ACCESS_TOKEN : env.STRIPE_SECRET_KEY
  if (!token) throw Error()
  const url = supa ? 'https://api.supabase.com/v1/projects/'+project : 'https://api.stripe.com/v1'
  const files = path.endsWith('/body')
  const headers = {authorization:'Bearer '+token, accept:files?'multipart/form-data':'application/json'}
  if (!supa) headers['Stripe-Version']='2025-04-30.basil'
  if (query) headers['content-type']='application/json'
  const r = await fetch(url+path,{headers, redirect:'error', signal:AbortSignal.timeout(15000),
    method:query?'POST':'GET',body:query?JSON.stringify({query}):undefined})
  if (!r.ok) throw r.status
  if(path==='/webhook_endpoints?limit=100') check('webhook list API pinned by request',r.headers.get('stripe-version')==='2025-04-30.basil')
  return files ? r.formData() : r.json()
}
async function inspect(name,fn) {
  try { await fn() } catch(e) {
    console.log('BLOCKED',name,Number.isInteger(e)?e:'access/network/format')
    process.exitCode=1
  }
}
await inspect('Stripe mode/account',async()=>{
  if (!check('test balance',(await request('/balance')).livemode===false)) return
  if (!check('account',(await request('/account')).id===account)) return
  await inspect('catalog',async()=>{
    const p=await request('/products/'+product)
    check('active sandbox product',p.id===product && p.active===true && p.livemode===false)
    const v=await request('/prices/'+price)
    check('active sandbox one-time USD 699 price/product',v.id===price && v.active===true &&
      v.livemode===false && v.product===product && v.currency==='usd' && v.unit_amount===699 &&
      v.type==='one_time' && v.billing_scheme==='per_unit' && !v.custom_unit_amount && !v.transform_quantity)
  })
  await inspect('webhook',async()=>{
    const list=await request('/webhook_endpoints?limit=100')
    const matches=list.data.filter(w=>w.url===base+'/functions/v1/'+webhook)
    if(!check('single exact endpoint, complete list',list.has_more===false && matches.length===1)) return
    const w=matches[0]
    console.log('inherits account API',w.api_version===null)
    check('enabled sandbox endpoint',w.status==='enabled' && w.livemode===false)
    check('legacy completed only',w.enabled_events.length===1 && w.enabled_events[0]==='checkout.session.completed')
    console.log('endpoint API',/^20\d\d-\d\d-\d\d(\.[a-z]+)?$/.test(w.api_version)?w.api_version:'default/unknown')
  })
})
await inspect('function metadata',async()=>{
  const rows=await request('/functions',true)
  for(const [slug,expected] of Object.entries(hashes)){
    const f=rows.find(x=>x.slug===slug)
    check(slug+' v'+Number(f?.version)+' active, gateway JWT off',f?.status==='ACTIVE' && f.verify_jwt===false)
    await inspect(slug,async()=>{
      const form=await request('/functions/'+slug+'/body',true)
      const files=[...form.values()].filter(x=>typeof x!=='string')
      for(const [name,hash] of [['index.ts',expected],['crypto-reference.mjs','25572dc8b8fef05a5317b7ae6b79db2b876f9466']]){
        const file=files.find(x=>x.name.split('/').pop()===name)
        const blob=createHash('sha1').update('blob '+file.size+'\0').update(new Uint8Array(await file.arrayBuffer())).digest('hex')
        check(slug+' '+name+' legacy Git blob',blob===hash)
      }
      check(slug+' two source files',files.length===2)
    })
  }
})
await inspect('SQL configuration',async()=>{
  const query=`select
    (select bool_and(rowsecurity) from pg_catalog.pg_tables where schemaname='licensing_dev') as rls,
    (select count(*)=1 from licensing_dev.price_bindings b join licensing_dev.products p using(sku)
    join licensing_dev.premium_policies k on k.sku=p.sku and k.version=p.current_policy_version
    where p.sku='redown-unlimited' and p.environment='test' and not b.livemode and not p.purchase_enabled
    and not b.enabled and b.stripe_account_id='${account}' and b.stripe_product_id='${product}'
    and b.stripe_price_id='${price}' and b.currency='usd' and b.amount_minor=699
    and b.policy_version=k.version and k.version=1 and k.installation_limit=3 and k.refresh_hours=24
    and k.lease_hours=72) as binding,
    exists(select 1 from vault.secrets where name='redown_lab_es256_signer_v1') as signer,
    exists(select 1 from vault.secrets where name='redown_lab_stripe_webhook_v1') as hook`
  const [row]=await request('/database/query/read-only',true,query)
  for(const k of ['rls','binding','signer','hook']) check('legacy SQL '+k+' (Vault presence only)',row[k]===true)
})
