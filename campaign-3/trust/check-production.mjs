// Owner-local read-only check. Never prints or uploads the recovery file.
// Run --bindings with the management token on stdin, or --health after deployment.
import {readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
const ref='dclyjjweytusnipwmpwe';
const endpoint='https://'+ref+'.supabase.co/functions/v1/redown-v2';
const requireOK=(ok,msg)=>{if(!ok)throw Error(msg);};
const mode=process.argv[2];
if(mode==='--bindings'){
  const token=readFileSync(0,'utf8').trim();
  requireOK(token.startsWith('sbp_')&&token.length>24,'Management token required on stdin');
  const base='https://api.supabase.com/v1/projects/'+ref;
  async function get(path){
    const res=await fetch(base+path,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)});
    requireOK(res.ok,'Management read returned HTTP '+res.status);
    return res.json();
  }
  const project=await get('');
  requireOK((project.id===ref||project.ref===ref)&&project.name==='tinker-licensing-prod','Wrong project');
  const required=['LICENSING_ENVIRONMENT','STRIPE_ACCOUNT_ID','STRIPE_PRODUCT_ID','STRIPE_PRICE_ID','AMOUNT_MINOR','PURCHASE_ENABLED','LEASE_SIGNER','LEAF_CERTIFICATE','LICENSING_DB_URL','MAIL_WORKER_TOKEN','RECOVERY_KEK','KEK_VERSION','STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','RESEND_API_KEY','MAIL_FROM'];
  const names=new Set((await get('/secrets')).map(s=>s.name));
  const missing=required.filter(n=>!names.has('REDOWN_V2_'+n));
  requireOK(!missing.length,'Missing bindings: '+missing.join(', '));
  console.log('PASS production identity; all 16 required binding names present (values not verified).');
}else if(mode==='--health'){
  const runtime=JSON.parse(readFileSync(join(homedir(),'biz-homebase','production-leaf','runtime-secrets.json'),'utf8'));
  const worker=runtime.MAIL_WORKER_TOKEN;
  requireOK(runtime.LICENSING_ENVIRONMENT==='live'&&runtime.STRIPE_PRICE_ID==='price_1Uo7OXEmcnQuiVpSSPyDMcJc'&&typeof worker==='string'&&worker.length>=32,'Invalid local runtime metadata');
  const r=await fetch(endpoint+'/health',{method:'POST',headers:{Authorization:'Bearer '+worker},redirect:'error',signal:AbortSignal.timeout(30000)});
  requireOK(r.ok,'Production health HTTP '+r.status);
  const h=await r.json();
  requireOK(h.mode==='live'&&h.privatePurchases===false&&h.sequence===1,'Unexpected production readiness state');
  console.log('PASS live provider identity/catalog, restricted DB, leaf signing; purchases paused.');
}else throw Error('Specify --bindings or --health');
