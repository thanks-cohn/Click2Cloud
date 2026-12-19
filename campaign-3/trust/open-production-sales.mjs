// Owner-local final sales switch. Run only after actual diagnostic inbox receipt
// and the live Stripe webhook has been independently confirmed enabled.
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {live} from '../../redown-mini/src/premium-registry.mjs';
import {pair,b64} from '../../redown-mini/src/premium-crypto.mjs';
import {rpc} from '../../redown-mini/src/premium.mjs';
const ref='dclyjjweytusnipwmpwe',base='https://api.supabase.com/v1/projects/'+ref;
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
need(process.argv.includes('--confirm-mail-received-and-webhook-enabled'),'Confirm actual diagnostic inbox receipt and enabled live webhook first');
const token=readFileSync(0,'utf8').trim();
need(token.startsWith('sbp_')&&token.length>24,'Management token required on stdin');
const runtime=JSON.parse(readFileSync(join(homedir(),'biz-homebase','production-leaf','runtime-secrets.json'),'utf8'));
const worker=runtime.MAIL_WORKER_TOKEN;
need(runtime.LICENSING_ENVIRONMENT==='live'&&runtime.STRIPE_PRICE_ID==='price_1Uo7OXEmcnQuiVpSSPyDMcJc'&&/^[A-Za-z0-9_-]{43}$/.test(worker),'Unexpected local metadata');
async function api(path,body){
 const res=await fetch(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(30000)});
 need(res.ok,'Management '+path+' HTTP '+res.status);const raw=await res.text();return raw?JSON.parse(raw):null;
}
async function health(){
 const r=await fetch(live.issuer+'/health',{method:'POST',headers:{Authorization:'Bearer '+worker},redirect:'error',signal:AbortSignal.timeout(30000)});
 need(r.ok,'Health HTTP '+r.status);return r.json();
}
const project=await api('');
need((project.id===ref||project.ref===ref)&&project.name==='tinker-licensing-prod','Wrong project');
const checks=await api('/database/query',{query:"select (select count(*) from cron.job where active and jobname in ('redown_v2_mail','redown_v2_retention'))::int as jobs, exists(select 1 from vault.secrets where name='redown_v2_worker') as worker, (select count(*) from licensing.orders)::int as orders",read_only:true});
need(checks[0]?.jobs===2&&checks[0]?.worker===true&&checks[0]?.orders===0,'Expected both scheduled jobs, vault binding and no orders');
let h=await health();
need(h.mode==='live'&&h.sequence===1&&h.publicAdmission===true&&h.privatePurchases===false,'Public enrollment must be healthy with sales paused');
const client=await pair();
await rpc(live,client,'enroll');
const flag=(value)=>api('/secrets',[{name:'REDOWN_V2_PURCHASE_ENABLED',value}]);
try{
 await flag('true');
 let ready=false;
 for(let i=0;i<12;i++){try{h=await health();if(h.publicAdmission===true&&h.privatePurchases===true){ready=true;break;}}catch{} await new Promise(r=>setTimeout(r,5000));}
 need(ready,'Sales flag not reflected in health');
 const q=await rpc(live,client,'quote');
 need(q.price===runtime.STRIPE_PRICE_ID&&q.amount===150&&q.currency==='usd','Unexpected live price');
 console.log('PASS publicly available live quote USD 1.50. No checkout or charge created.');
}catch(e){
 await flag('false');
 throw Error('Sale verification failed; requested rollback to paused. Verify health. '+e.message);
}
