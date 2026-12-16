// Disposable sandbox UI; no persisted credentials or payment details.
import {pair,b64,proofBytes,signBytes,thumb} from './lab-crypto.mjs';
import {issuer,sku,stateKey,keyStore,createLabGate} from './licensing-lab-gate.mjs';
const $=id=>document.getElementById(id),base=new URL(issuer).origin,storage=chrome.storage.local;
const publicKey="sb_publishable_P8nxS8EQZmzi0lCoduSaxQ_ncSBzhqc";
const trace=[],safe=x=>typeof x==='string'&&/^[A-Z0-9_]{1,80}$/.test(x)?x:'LAB_REQUEST_FAILED';
const record=(stage,detail={})=>{trace.push({time:new Date().toISOString(),stage,...detail});if(trace.length>200)trace.shift();$('trace').textContent=JSON.stringify(trace,null,2)};
const show=(code,detail={})=>{$('result').textContent=JSON.stringify({code,...detail},null,2);record(code,detail)};
async function json(url,options,stage,requestId){
 const started=performance.now();let r,j;
 try{r=await fetch(url,{...options,redirect:'error',credentials:'omit',signal:AbortSignal.timeout(20000)});j=await r.json()}
 catch{record(stage,{requestId,latencyMs:Math.round(performance.now()-started),code:'LAB_NETWORK_OR_RESPONSE_FAILED'});throw Error('LAB_NETWORK_OR_RESPONSE_FAILED')}
 const code=typeof j?.code==='string'?safe(j.code):r.ok?'HTTP_OK':'LAB_HTTP_'+r.status;
 record(stage,{requestId,http:r.status,code,latencyMs:Math.round(performance.now()-started)});
 if(!r.ok)throw Error(code);return j
}
function credentials(){const email=$('email').value.trim(),password=$('password').value;$('password').value='';if(!email.includes('@')||password.length<8)throw Error('TEST_EMAIL_AND_PASSWORD_REQUIRED');return {email,password}}
let busy=false;
async function exclusive(work){if(busy)return;busy=true;for(const id of ['signup','checkout','activate','forget'])$(id).disabled=true;try{await work()}catch(e){show('LAB_ACTION_FAILED',{reason:safe(e.message)})}finally{busy=false;for(const id of ['signup','checkout','activate','forget'])$(id).disabled=false}}
$('signup').onclick=()=>exclusive(async()=>{
 const user=await json(base+'/auth/v1/signup',{method:'POST',headers:{apikey:publicKey,'content-type':'application/json'},body:JSON.stringify(credentials())},'auth.signup');
 if(user.access_token){await fetch(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:publicKey,authorization:'Bearer '+user.access_token},signal:AbortSignal.timeout(5000)}).catch(()=>{});}
 show('SIGNUP_REQUEST_ACCEPTED',{next:'Confirm email if required, then enter password again. Sandbox admission must be approved before purchasing.'});
});
$('status').onclick=async()=>show('GATE_STATUS',await createLabGate({storage})({provider:'google'}));
$('forget').onclick=()=>exclusive(async()=>{await storage.remove(stateKey);show('LOCAL_LEASE_REMOVED_SERVER_SLOT_UNCHANGED')});
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:chrome.runtime.getManifest().version,environment:'sandbox',events:trace},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='redown-licensing-lab-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
async function journey(action){
 let db,token;
 try{
  const session=await json(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:publicKey,'content-type':'application/json'},body:JSON.stringify(credentials())},'auth.signin');token=session.access_token;
  const call=(operation,fields)=>{const requestId=crypto.randomUUID();return json(issuer,{method:'POST',headers:{apikey:publicKey,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({version:1,requestId,operation,...fields})},operation,requestId)};
  const status=await call('status',{sku});
  if(status.entitlement?.state!=='active'||status.entitlement?.purchaseState!=='paid'){
   if(action!=='checkout'){show('PAYMENT_NOT_YET_VERIFIED');return}
   const checkout=await call('checkout.create',{sku});const u=new URL(checkout.checkoutUrl);
   if(u.origin!=='https://checkout.stripe.com'||!u.pathname.includes('cs_test_'))throw Error('CHECKOUT_URL_INVALID');
   await chrome.tabs.create({url:u.href});show('CHECKOUT_OPENED',{next:'Complete test payment, then return and use Check payment & activate.'});return
  }
  db=await keyStore();let keys=await db.read();if(!keys){keys=await pair();await db.write(keys);keys=await db.read()}
  const cnf=await thumb(keys.jwk),saved=(await storage.get(stateKey))[stateKey],refresh=saved?.licenseId===status.entitlement.licenseId&&status.installations?.some(x=>x.id===saved.activationId&&x.state==='active');
  const purpose=refresh?'refresh':'activate';
  const challenge=await call('challenge.create',{sku,licenseId:status.entitlement.licenseId,purpose,publicJwk:keys.jwk,...(refresh?{activationId:saved.activationId}:{})});
  const p=challenge.proof;if(p.owner!==session.user.id||p.license!==status.entitlement.licenseId||p.sku!==sku||p.operation!==purpose||p.challenge!==challenge.challengeId||p.thumbprint!==cnf||p.nonce!==challenge.nonce||p.activation!==(refresh?saved.activationId:null)||p.exp<=Math.floor(Date.now()/1000))throw Error('CHALLENGE_MISMATCH');
  const bytes=proofBytes(p);if(b64(bytes)!==challenge.signingBytes)throw Error('CHALLENGE_BYTES_MISMATCH');
  const response=await call(refresh?'activation.refresh':'activation.complete',{challengeId:challenge.challengeId,nonce:challenge.nonce,signature:await signBytes(keys.privateKey,bytes),publicJwk:keys.jwk,...(refresh?{activationId:saved.activationId}:{})});
  await storage.set({[stateKey]:{licenseId:status.entitlement.licenseId,activationId:response.activationId,lease:response.lease}});
  const verified=await createLabGate({storage})({provider:'google'});if(!verified.allow){await storage.remove(stateKey);throw Error(verified.code)}
  show('SIGNED_SANDBOX_LEASE_VERIFIED',{refreshAfter:response.refreshAfter,expiresAt:response.expiresAt});
 }finally{if(token)await fetch(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:publicKey,authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)}).catch(()=>{});db?.close()}
}
$('checkout').onclick=()=>exclusive(()=>journey('checkout'));
$('activate').onclick=()=>exclusive(()=>journey('activate'));
