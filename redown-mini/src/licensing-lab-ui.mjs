// Sandbox self-service checkout and recovery. No account or privileged client key.
import {pair,b64,utf8,sha,hex,signBytes,thumb} from './lab-crypto.mjs';
import {issuer,stateKey,keyStore,createLabGate} from './licensing-lab-gate.mjs';
const $=id=>document.getElementById(id),storage=chrome.storage.local,publicKey="sb_publishable_P8nxS8EQZmzi0lCoduSaxQ_ncSBzhqc";
const trace=[],safe=x=>typeof x==='string'&&/^[A-Z0-9_]{1,80}$/.test(x)?x:'LAB_REQUEST_FAILED';
const record=(stage,detail={})=>{trace.push({time:new Date().toISOString(),stage,...detail});if(trace.length>200)trace.shift();$('trace').textContent=JSON.stringify(trace,null,2)};
const show=(code,detail={})=>{$('result').textContent=JSON.stringify({code,...detail},null,2);record(code,detail)};
const pendingKey=stateKey+'.checkoutPending',mailPendingKey=stateKey+'.mailPending';
let busy=false,pollTimer=null,pollUntil=0,lastCheck=0;
const directCheckout=location.hash==='#checkout-auto';
// Consume the one-shot intent so reload, session restore and history navigation do not initiate another checkout.
if(directCheckout)history.replaceState(null,'','#purchase');
async function revealController(){
 try{const tab=await chrome.tabs.getCurrent();if(tab?.id!==undefined){await chrome.tabs.update(tab.id,{active:true});await chrome.windows.update(tab.windowId,{focused:true})}}catch{}
}
async function keys(){
 return navigator.locks.request('redown-guest-lab-installation',async()=>{
  const db=await keyStore();try{
   let k=await db.read();if(!k)k=await pair();
   if(!k.privateKey||k.privateKey.extractable!==false)throw Error('LAB_KEY_REQUIRED');
   if(!k.recoveryCode){k.recoveryCode='RDN-'+b64(crypto.getRandomValues(new Uint8Array(32)));await db.write(k);k=await db.read()}
   return k;
  }finally{db.close()}
 });
}
async function call(action,k){
 const fp=await thumb(k.jwk),recoveryHash=hex(await sha(utf8(k.recoveryCode))),requestId=crypto.randomUUID(),iat=Math.floor(Date.now()/1000);
 const bytes=utf8(JSON.stringify(['redown/guest-lab/v1',action,requestId,iat,fp,recoveryHash]));
 const signature=await signBytes(k.privateKey,bytes),started=performance.now();let r,j;
 try{r=await fetch(issuer,{method:'POST',headers:{apikey:publicKey,'content-type':'application/json'},body:JSON.stringify({version:1,action,requestId,iat,publicJwk:k.jwk,recoveryHash,signature}),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(30000)});j=await r.json()}
 catch{record(action,{requestId,code:'LAB_NETWORK_OR_RESPONSE_FAILED',latencyMs:Math.round(performance.now()-started)});throw Error('LAB_NETWORK_OR_RESPONSE_FAILED')}
 const code=safe(j?.code);record(action,{requestId,http:r.status,code,latencyMs:Math.round(performance.now()-started)});
 if(j?.requestId!==requestId||j?.version!==1)throw Error('LAB_RESPONSE_MISMATCH');
 if(!r.ok)throw Error(code);return j;
}
async function exclusive(work){
 if(busy)return;busy=true;for(const id of ['checkout','activate','status'])$(id).disabled=true;
 try{await work()}catch(e){const code=safe(e.message);show('LAB_ACTION_FAILED',{reason:code})}
 finally{busy=false;for(const id of ['checkout','activate','status'])$(id).disabled=false}
}
function schedule(){clearTimeout(pollTimer);if(Date.now()<pollUntil)pollTimer=setTimeout(async()=>{if(!busy)await exclusive(()=>journey('claim',true));if(pollUntil>Date.now())schedule()},6000)}
function cancelPoll(){pollUntil=0;clearTimeout(pollTimer)}
async function journey(action,automatic=false){
 const k=await keys();lastCheck=Date.now();const response=await call(action,k);
 if(response.code==='CHECKOUT_OPEN'){
  const u=new URL(response.checkoutUrl);
  if(u.origin!=='https://checkout.stripe.com'||!u.pathname.includes('cs_test_')||u.username||u.password||response.amountMinor!==699||response.currency!=='usd')throw Error('CHECKOUT_URL_INVALID');
  await storage.set({[pendingKey]:true});await chrome.tabs.create({url:u.href,active:true});show('CHECKOUT_OPENED',{next:'Use a Stripe test card. Payment verification is automatic while this tab remains open.'});pollUntil=Date.now()+5*60*1000;schedule();return 'CHECKOUT_OPEN'
 }
 if(['PAYMENT_PENDING','PAYMENT_PROCESSING','NO_CHECKOUT'].includes(response.code)){
  if(!automatic)show(response.code,{next:response.code==='NO_CHECKOUT'?'Click Unlock Premium.':'Await verified Stripe webhook. No unlock until payment is verified.'});
  if(response.code==='PAYMENT_PROCESSING'){pollUntil=Date.now()+5*60*1000;schedule()}return response.code
 }
 if(response.code!=='SIGNED_LEASE_ISSUED'||typeof response.lease!=='string'||typeof response.licenseId!=='string'||typeof response.activationId!=='string')throw Error('LAB_RESPONSE_INVALID');
 const candidate={licenseId:response.licenseId,activationId:response.activationId,lease:response.lease};
 const verified=await createLabGate({storage:{get:async()=>({[stateKey]:candidate})}})({provider:'google'});
 if(!verified.allow)throw Error(verified.code);
 await storage.set({[stateKey]:candidate,[mailPendingKey]:true});await storage.remove(pendingKey);
 cancelPoll();$('premium').hidden=false;$('backup').textContent=k.recoveryCode;
 show('SIGNED_SANDBOX_LEASE_VERIFIED',{refreshAfter:response.refreshAfter,expiresAt:response.expiresAt});
 void sendLicenseMail(k);
 return 'SIGNED_LEASE_ISSUED';
}
$('checkout').onclick=()=>exclusive(()=>journey('checkout'));
$('activate').onclick=()=>exclusive(()=>journey('claim'));
$('status').onclick=()=>exclusive(async()=>{const v=await createLabGate({storage})({provider:'google'});show('GATE_STATUS',v);if(v.allow){$('premium').hidden=false;$('backup').textContent=(await keys()).recoveryCode}});
$('copy-backup').onclick=()=>navigator.clipboard.writeText($('backup').textContent).catch(()=>show('COPY_UNAVAILABLE'));
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:chrome.runtime.getManifest().version,environment:'sandbox',events:trace},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='redown-licensing-lab-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&pollUntil>Date.now()&&!busy&&Date.now()-lastCheck>5000)void exclusive(()=>journey('claim',true))});


function renderLabSection(){
 const recovering=location.hash==='#recover';
 $('recovery').hidden=!recovering;
 $('checkout').hidden=recovering;
 $('activate').hidden=recovering;
 $('status').hidden=recovering;
 $('lab-heading').textContent=recovering?'Recover Premium':location.hash==='#manage'?'Manage License':'Unlock Premium';
}
$('back-purchase').onclick=()=>{location.hash='purchase'};
window.addEventListener('hashchange',renderLabSection);
renderLabSection();


$('open-recovery').onclick=()=>{void chrome.windows.create({url:chrome.runtime.getURL('licensing-recovery.html'),type:'popup',width:420,height:365,focused:true}).catch(()=>show('LAB_OPTIONS_UNAVAILABLE'))};

let mailBusy=false;
async function sendLicenseMail(k){
 if(mailBusy)return;mailBusy=true;$('retry-license-mail').disabled=true;
 $('license-mail-state').textContent='Sending your license email…';
 try{
  if(!/^RDN-[A-Za-z0-9_-]{43}$/.test(k.recoveryCode))throw Error('RECOVERY_CODE_INVALID');
  const fp=await thumb(k.jwk),hash=hex(await sha(utf8(k.recoveryCode))),requestId=crypto.randomUUID(),iat=Math.floor(Date.now()/1000);
  const signature=await signBytes(k.privateKey,utf8(JSON.stringify(['redown/guest-license-mail/v1','license-mail',requestId,iat,fp,hash])));
  const r=await fetch(issuer.replace('licensing-guest-lab-v1','licensing-license-mail-lab-v1'),{method:'POST',headers:{apikey:publicKey,'content-type':'application/json'},body:JSON.stringify({version:1,action:'license-mail',requestId,iat,publicJwk:k.jwk,recoveryCode:k.recoveryCode,signature}),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(45000)});
  const j=await r.json();if(j?.requestId!==requestId||j?.version!==1)throw Error('LAB_RESPONSE_MISMATCH');
  const code=safe(j.code);record('license-mail',{requestId,http:r.status,code});
  if(r.ok&&['LICENSE_MAIL_ACCEPTED','LICENSE_MAIL_ALREADY_ACCEPTED'].includes(code)){await storage.remove(mailPendingKey);$('license-mail-state').textContent='License email accepted for delivery. Check your checkout inbox.';return}
  $('license-mail-state').textContent=code==='CHECKOUT_EMAIL_MISSING_OR_INVALID'?'Premium remains active. The Stripe checkout email is missing or invalid.':'Premium remains active. Email not confirmed ('+code+'). Retry if needed.';
 }catch{$('license-mail-state').textContent='Premium remains active. Email delivery could not be confirmed; retry if needed.';record('license-mail',{code:'LICENSE_MAIL_UNCONFIRMED'})}
 finally{mailBusy=false;$('retry-license-mail').disabled=false}
}
$('retry-license-mail').onclick=async()=>{
 const verified=await createLabGate({storage})({provider:'google'});
 if(!verified.allow){$('license-mail-state').textContent='A verified premium installation is required.';return}
 try{await sendLicenseMail(await keys())}catch{$('license-mail-state').textContent='License email unavailable on this installation.'}
};

// Resume the purchaser's workflow without an operator after a page or browser restart.
void exclusive(async()=>{
 const flags=await storage.get([pendingKey,mailPendingKey]);
 const v=await createLabGate({storage})({provider:'google'});
 if(v.allow){
  $('premium').hidden=false;const k=await keys();$('backup').textContent=k.recoveryCode;
  if(location.hash==='#manage'||directCheckout)show('GATE_STATUS',v);
  if(flags[mailPendingKey])void sendLicenseMail(k);
  if(directCheckout)await revealController();
 }else if(directCheckout){
  // Serialize simultaneous launch requests across extension tabs. The server still owns session idempotency.
  await navigator.locks.request('redown-lab-direct-checkout',{ifAvailable:true},async lock=>{
   if(!lock){const tab=await chrome.tabs.getCurrent();if(tab?.id!==undefined)await chrome.tabs.remove(tab.id);return}
   try{
    show('OPENING_CHECKOUT');
    const result=await journey('checkout');
    if(result!=='CHECKOUT_OPEN')await revealController();
   }catch(e){await revealController();throw e}
  });
 }else if(flags[pendingKey]){
  pollUntil=Date.now()+5*60*1000;await journey('claim',true);if(pollUntil>Date.now())schedule();
 }else if(location.hash==='#manage')show('GATE_STATUS',v);
});
