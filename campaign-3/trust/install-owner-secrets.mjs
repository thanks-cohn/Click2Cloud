// Owner-local only. Reads private signing key from encrypted local storage and sends it
// directly to the approved production Supabase Management API. Never prints secret values.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createHash, createPrivateKey, createPublicKey, randomBytes, pbkdf2Sync, createHmac } from 'node:crypto';
import { profile, leaf, now } from '../../redown-mini/src/premium-contract.mjs';

const ref = 'dclyjjweytusnipwmpwe';
const dir = join(homedir(), 'biz-homebase');
const binding = 'REDOWN_V2_';
const role = 'redown_prod_login';
const hash = x => createHash('sha256').update(x).digest('hex');
const demand = (ok, message) => { if (!ok) throw Error(message); };
const read = f => JSON.parse(readFileSync(f, 'utf8'));
const p = profile('live', ref, read(join(dir, 'root.json')));
const cert = read(join(dir, 'certificate.json'));
const req = read(join(dir, 'leaf.json'));
const signer = readFileSync(join(dir, 'production-leaf', 'leaf.env'), 'utf8').split(/\r?\n/).find(x => x.startsWith(binding+'LEASE_SIGNER='))?.split('=')[1];
demand(signer && /^[A-Za-z0-9_-]+$/.test(signer), 'leaf signer missing');
demand(hash(JSON.stringify(p.root)) === '41382da20476abdfb6966ce83b55bab93c67f92759c9ffad57dd76f79893f489', 'root mismatch');
const validated = await leaf(p, cert, 1);
const publicKey = createPublicKey(createPrivateKey({key:Buffer.from(signer,'base64url'),format:'der',type:'pkcs8'})).export({format:'jwk'});
demand(validated.seq===1 && req.seq===1 && validated.end> now()+259200 &&
  ['kty','crv','x','y'].every(k => publicKey[k]===validated.jwk[k] && publicKey[k]===req.jwk[k]), 'leaf mismatch');
console.log('PASS owner-local leaf and certificate');
if (process.argv.includes('--check')) process.exit(0);
demand(process.argv.includes('--apply'), 'Specify --check or --apply');

const token=readFileSync(0,'utf8').trim();
demand(token.length>20,'Management token required on stdin');
const api=async (path,method='GET',body) => {
  const response=await fetch('https://api.supabase.com/v1/projects/'+ref+path,{
    method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    ...(body!==undefined?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!response.ok) throw Error(method+' '+path+' returned HTTP '+response.status+'; stop and review.');
  const raw=await response.text();
  return raw ? JSON.parse(raw) : null;
};
const query=(sql,readOnly=false)=>api('/database/query','POST',{query:sql,read_only:readOnly});
const project=await api('');
demand((project.id===ref || project.ref===ref) && project.name==='tinker-licensing-prod','Wrong project');
const db=await query("select exists(select 1 from licensing.origin where singleton and mode='live' and issuer='https://dclyjjweytusnipwmpwe.supabase.co/functions/v1/redown-v2' and account='acct_1M8EzDEmcnQuiVpS' and product='prod_VpmyGpbp62Boit') as origin_ok, exists(select 1 from pg_roles where rolname='redown_prod_login') as login_exists, (select count(*)::integer from licensing.admission) as admissions, (select count(*)::integer from licensing.orders) as orders",true);
demand(Array.isArray(db) && db[0]?.origin_ok===true && db[0]?.login_exists===false && Number(db[0]?.admissions)===0 && Number(db[0]?.orders)===0,'Unexpected database state: no writes');
const existing=await api('/secrets');
demand(Array.isArray(existing) && !existing.some(s=>s.name?.startsWith(binding)),'Existing ReDown secrets: stop instead of overwriting');
const poolers=await api('/config/database/pooler');
let pooler;
for(const entry of Array.isArray(poolers)?poolers:[]){
  if(entry.database_type!=='PRIMARY')continue;
  try {
    const url=new URL(entry.connection_string??entry.connectionString);
    if(url.protocol==='postgresql:' || url.protocol==='postgres:'){
      if(url.hostname.endsWith('.pooler.supabase.com') && decodeURIComponent(url.username)==='postgres.'+ref){
        pooler=url.hostname; break;
      }
    }
  }catch{}
}
demand(pooler,'No verified shared pooler hostname; stop instead of guessing.');
const backup=join(dir,'production-leaf','runtime-secrets.json');
demand(!existsSync(backup),'Local runtime secret backup exists: stop for reconciliation.');
const password=randomBytes(32).toString('base64url');
const worker=randomBytes(32).toString('base64url');
const kek=randomBytes(32).toString('base64url');
const salt=randomBytes(16),iterations=4096;
const salted=pbkdf2Sync(password,salt,iterations,32,'sha256');
const hmac=(key,input)=>createHmac('sha256',key).update(input).digest();
const client=createHash('sha256').update(hmac(salted,'Client Key')).digest('base64');
const server=hmac(salted,'Server Key').toString('base64');
const verifier='SCRAM-SHA-256$'+iterations+':'+salt.toString('base64')+'$'+client+':'+server;
const values={
  LICENSING_ENVIRONMENT:'live',STRIPE_ACCOUNT_ID:'acct_1M8EzDEmcnQuiVpS',STRIPE_PRODUCT_ID:'prod_VpmyGpbp62Boit',STRIPE_PRICE_ID:'price_1Uo7OXEmcnQuiVpSSPyDMcJc',
  AMOUNT_MINOR:'150',PURCHASE_ENABLED:'false',LEASE_SIGNER:signer,LEAF_CERTIFICATE:JSON.stringify(cert),
  LICENSING_DB_URL:'postgresql://'+role+'.'+ref+':'+password+'@'+pooler+':5432/postgres',
  MAIL_WORKER_TOKEN:worker,RECOVERY_KEK:JSON.stringify({v1:kek}),KEK_VERSION:'v1'
};
const {LEASE_SIGNER, ...backupValues}=values;
writeFileSync(backup,JSON.stringify(backupValues,null,2)+'\n',{flag:'wx',mode:0o600});
console.log('Created private runtime recovery file. Keep it offline and do not share it.');
await query("begin; create role "+role+" login inherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls password '"+verifier+"'; grant redown_runtime to "+role+"; commit;");
await api('/secrets','POST',Object.entries(values).map(([key,value])=>({name:binding+key,value})));
const installed=await api('/secrets');
const names=new Set(installed.map(s=>s.name));
demand(Object.keys(values).every(k=>names.has(binding+k)),'Secret name readback incomplete. Stop for reconciliation.');
console.log('PASS production restricted login created; '+Object.keys(values).length+' Edge bindings present. Purchases paused. Stripe, Resend and webhook credentials still required.');
