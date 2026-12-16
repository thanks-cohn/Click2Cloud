// Sandbox-only owner test UI. No real customer passwords; no persisted access tokens.
import {pair,b64,unb64,proofBytes,signBytes,thumb} from './lab-crypto.mjs';
import {issuer,sku,stateKey,keyStore,createLabGate} from './licensing-lab-gate.mjs';
const $=id=>document.getElementById(id), out=$('result');
const base=new URL(issuer).origin,storage=chrome.storage.local;
const show=(code,detail={})=>out.textContent=JSON.stringify({code,...detail},null,2);
async function json(url,options){const r=await fetch(url,{...options,redirect:'error',credentials:'omit',signal:AbortSignal.timeout(18000)});const j=await r.json();if(!r.ok)throw Error(typeof j.code==='string'?j.code:'LAB_HTTP_'+r.status);return j}
$('status').onclick=async()=>show('GATE_STATUS',await createLabGate({storage})({provider:'google'}));
$('forget').onclick=async()=>{await storage.remove(stateKey);show('LOCAL_LEASE_REMOVED_SERVER_SLOT_UNCHANGED')};
$('activate').onclick=async()=>{
 const btn=$('activate');btn.disabled=true;let db,token,publicKey=$('public').value.trim();
 try{
  if(!publicKey.startsWith('sb_publishable_')&&!publicKey.startsWith('eyJ'))throw Error('PUBLIC_KEY_REQUIRED');
  if(publicKey.startsWith('eyJ')){const claims=JSON.parse(new TextDecoder().decode(unb64(publicKey.split('.')[1])));if(claims.role!=='anon')throw Error('PUBLIC_KEY_REQUIRED')}
  const email=$('email').value.trim(),password=$('password').value;$('password').value='';
  if(!email.endsWith('@example.com')||!password)throw Error('SYNTHETIC_FIXTURE_REQUIRED');
  const session=await json(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:publicKey,'content-type':'application/json'},body:JSON.stringify({email,password})});token=session.access_token;
  const call=(operation,fields)=>json(issuer,{method:'POST',headers:{apikey:publicKey,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({version:1,requestId:crypto.randomUUID(),operation,...fields})});
  const status=await call('status',{sku});if(status.entitlement?.state!=='active'||status.entitlement?.purchaseState!=='paid')throw Error('LICENSE_UNAVAILABLE');
  db=await keyStore();let keys=await db.read();if(!keys){keys=await pair();await db.write(keys);keys=await db.read()}
  const cnf=await thumb(keys.jwk),saved=(await storage.get(stateKey))[stateKey],refresh=saved?.licenseId===status.entitlement.licenseId&&status.installations?.some(x=>x.id===saved.activationId&&x.state==='active');
  const purpose=refresh?'refresh':'activate';
  const challenge=await call('challenge.create',{sku,licenseId:status.entitlement.licenseId,purpose,publicJwk:keys.jwk,...(refresh?{activationId:saved.activationId}:{})});
  const p=challenge.proof;if(p.owner!==session.user.id||p.license!==status.entitlement.licenseId||p.sku!==sku||p.operation!==purpose||p.challenge!==challenge.challengeId||p.thumbprint!==cnf||p.nonce!==challenge.nonce||p.activation!==(refresh?saved.activationId:null)||p.exp<=Math.floor(Date.now()/1000))throw Error('CHALLENGE_MISMATCH');
  const bytes=proofBytes(p);if(b64(bytes)!==challenge.signingBytes)throw Error('CHALLENGE_BYTES_MISMATCH');
  const response=await call(refresh?'activation.refresh':'activation.complete',{challengeId:challenge.challengeId,nonce:challenge.nonce,signature:await signBytes(keys.privateKey,bytes),publicJwk:keys.jwk,...(refresh?{activationId:saved.activationId}:{})});
  await storage.set({[stateKey]:{licenseId:status.entitlement.licenseId,activationId:response.activationId,lease:response.lease}});
  const verified=await createLabGate({storage})({provider:'google'});if(!verified.allow){await storage.remove(stateKey);throw Error(verified.code)}
  show('SIGNED_SANDBOX_LEASE_VERIFIED',{activationId:response.activationId,refreshAfter:response.refreshAfter,expiresAt:response.expiresAt});
 }catch(e){show('LAB_ACTIVATION_FAILED',{reason:/^[A-Z0-9_]+$/.test(e.message)?e.message:'LAB_REQUEST_FAILED'})}finally{
  if(token)await fetch(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:publicKey,authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)}).catch(()=>{});
  db?.close();btn.disabled=false;
 }
};
