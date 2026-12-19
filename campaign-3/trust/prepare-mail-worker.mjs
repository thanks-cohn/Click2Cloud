// Owner-local continuation only. No bootstrap, key rotation, credential logging, or retention deletion.
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
const ref='dclyjjweytusnipwmpwe';
const issuer='https://'+ref+'.supabase.co/functions/v1/redown-v2';
const base='https://api.supabase.com/v1/projects/'+ref;
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const token=readFileSync(0,'utf8').trim();
need(token.startsWith('sbp_')&&token.length>24,'Management token required on stdin');
const runtime=JSON.parse(readFileSync(join(homedir(),'biz-homebase','production-leaf','runtime-secrets.json'),'utf8'));
const worker=runtime.MAIL_WORKER_TOKEN;
need(runtime.LICENSING_ENVIRONMENT==='live'&&runtime.STRIPE_PRICE_ID==='price_1Uo7OXEmcnQuiVpSSPyDMcJc'&&/^[A-Za-z0-9_-]{43}$/.test(worker),'Unexpected runtime metadata');
async function api(path,body){
 const res=await fetch(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(30000)});
 need(res.ok,'Management API '+path+' HTTP '+res.status);
 const raw=await res.text();return raw?JSON.parse(raw):null;
}
async function route(path){
 const res=await fetch(issuer+'/'+path,{method:'POST',headers:{Authorization:'Bearer '+worker,'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.timeout(30000)});
 need(res.ok,'Production '+path+' HTTP '+res.status);
 return res.json();
}
const project=await api('');
need((project.id===ref||project.ref===ref)&&project.name==='tinker-licensing-prod','Wrong project');
const health=await route('health');
need(health.mode==='live'&&health.privatePurchases===false&&health.sequence===1,'Production must be healthy and paused');
console.log('PASS live health (purchases paused)');
const query=(query,read_only=false)=>api('/database/query',{query,read_only});
const fingerprint=await query("select count(*)::int as n,coalesce(bool_and(decrypted_secret='"+worker+"'),true) as matches from vault.decrypted_secrets where name='redown_v2_worker'",true);
need(Array.isArray(fingerprint)&&fingerprint[0]?.matches===true&&Number(fingerprint[0].n)<=1,'Existing vault secret mismatch; stop');
if(Number(fingerprint[0].n)===0)await query("select vault.create_secret('"+worker+"','redown_v2_worker','ReDown production mail worker')");
const cronSQL="select net.http_post(url:='"+issuer+"/mail',headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='redown_v2_worker')),body:='{}'::jsonb);";
const existing=await query("select count(*)::int n,coalesce(bool_and(active and schedule='* * * * *' and command=$job$"+cronSQL+"$job$),true) as matches from cron.job where jobname='redown_v2_mail'",true);
need(existing[0]?.matches===true&&Number(existing[0].n)<=1,'Existing worker job mismatch; stop');
if(Number(existing[0].n)===0)await query("select cron.schedule('redown_v2_mail','* * * * *',$job$"+cronSQL+"$job$)");
need((await route('mail')).ok===true,'Worker invocation failed');
console.log('PASS encrypted Vault worker binding, scheduled mail drain and authenticated empty invocation');
need((await route('mail-check')).ok===true,'Resend delivery check failed');
console.log('PASS Resend accepted diagnostic email to configured sender; confirm it arrives in inbox.');
// Sales remain paused. Enable public proof-of-possession enrollment only after the mail API check.
await api('/secrets',[
 {name:'REDOWN_V2_PUBLIC_ADMISSION',value:'true'},
 {name:'REDOWN_V2_RETENTION_APPROVED',value:'30d'},
]);
const {live}=await import('../../redown-mini/src/premium-registry.mjs');
const {pair,b64}=await import('../../redown-mini/src/premium-crypto.mjs');
const {rpc}=await import('../../redown-mini/src/premium.mjs');
let ready=false;
for(let i=0;i<12;i++){
 try{const h=await route('health'); if(h.mode==='live'&&h.publicAdmission===true&&h.privatePurchases===false){ready=true;break;}}catch{}
 await new Promise(r=>setTimeout(r,5000));
}
need(ready,'Public admission flag not reflected yet; rerun after Edge propagation');
const client=await pair();
await rpc(live,client,'enroll');
try{await rpc(live,client,'quote');throw Error('Unexpected quote');}catch(e){need(e.message==='CLOSED','Expected closed quote: '+e.message);}
try{await rpc(live,client,'claim','RDN-'+b64(crypto.getRandomValues(new Uint8Array(32))));throw Error('Unexpected claim');}catch(e){need(e.message==='PENDING','Expected unpaid claim denial: '+e.message);}
console.log('PASS public enrollment, closed purchase quote, unpaid claim denied. No checkout or charge created.');
