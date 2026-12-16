// Disposable recovery experiment. Do not transmit the code to logs or retain it in diagnostics.
import {pair,thumb,sha,hex,utf8,signBytes} from './lab-crypto.mjs';
import {issuer,keyStore,stateKey,createLabGate} from './licensing-lab-gate.mjs';
const $=id=>document.getElementById(id),storage=chrome.storage.local;
const url=issuer.replace('licensing-guest-lab-v1','licensing-recovery-lab-v1');
const apiKey="sb_publishable_P8nxS8EQZmzi0lCoduSaxQ_ncSBzhqc";
const messages={LAB_ADMISSION_REQUIRED:'This test installation needs approval. Share the public fingerprint below, then try again.',RECOVERY_CODE_INVALID:'That license key is not valid. Check the key and try again.',INSTALLATION_LIMIT:'All three installation slots are occupied. No additional installation was activated.',INSTALLATION_RETIRED:'This installation was retired.',RATE_LIMITED:'Too many attempts. Try again later.',LICENSE_UNAVAILABLE:'This license is not currently active.',PAYMENT_NOT_VERIFIED:'The payment is no longer verified.',AUTHORITY_UNAVAILABLE:'Licensing service unavailable. Try again.',LAB_NETWORK_FAILED:'Could not reach licensing service. Try again.',LAB_LEASE_INVALID:'The signed authorization could not be verified.',INVALID_REQUEST:'Check the license key format.'};
function show(code){$('status').textContent=messages[code]||'Activation could not be completed ('+(/^[A-Z0-9_]{1,80}$/.test(code)?code:'LAB_REQUEST_FAILED')+').'}
async function installation(){
 return navigator.locks.request('redown-guest-lab-installation',async()=>{
  const db=await keyStore();try{let k=await db.read();if(!k){k=await pair();await db.write(k);k=await db.read()}if(!k.privateKey||k.privateKey.extractable!==false)throw Error('LAB_KEY_REQUIRED');return k}finally{db.close()}
 });
}
let busy=false;
$('form').addEventListener('submit',async event=>{
 event.preventDefault();if(busy)return;busy=true;$('activate').disabled=true;$('admission').hidden=true;
 let code=$('code').value.trim();$('code').value='';
 try{
  if(!/^RDN-[A-Za-z0-9_-]{43}$/.test(code))throw Error('INVALID_REQUEST');
  $('status').textContent='Verifying license…';
  const k=await installation(),fp=await thumb(k.jwk),hash=hex(await sha(utf8(code))),requestId=crypto.randomUUID(),iat=Math.floor(Date.now()/1000);
  const signature=await signBytes(k.privateKey,utf8(JSON.stringify(['redown/guest-recovery-lab/v1','recover',requestId,iat,fp,hash])));
  let r,j;try{r=await fetch(url,{method:'POST',headers:{apikey:apiKey,'content-type':'application/json'},body:JSON.stringify({version:1,action:'recover',requestId,iat,publicJwk:k.jwk,recoveryCode:code,signature}),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(30000)});j=await r.json()}catch{throw Error('LAB_NETWORK_FAILED')}
  if(j?.requestId!==requestId||j?.version!==1)throw Error('LAB_RESPONSE_MISMATCH');
  if(!r.ok){if(j.code==='LAB_ADMISSION_REQUIRED'){$('fingerprint').textContent=fp;$('admission').hidden=false}throw Error(j.code)}
  if(j.code!=='SIGNED_LEASE_ISSUED'||typeof j.lease!=='string'||typeof j.licenseId!=='string'||typeof j.activationId!=='string')throw Error('LAB_RESPONSE_MISMATCH');
  // Preserve any previous authorization on failed verification; no effect on delivery.
  const candidate={licenseId:j.licenseId,activationId:j.activationId,lease:j.lease};
  const verified=await createLabGate({storage:{get:async()=>({[stateKey]:candidate})}})({provider:'google'});
  if(!verified.allow)throw Error(verified.code);
  await storage.set({[stateKey]:candidate});
  const db=await keyStore();try{const current=await db.read();if(await thumb(current.jwk)===fp){current.recoveryCode=code;await db.write(current)}}finally{db.close()}
  $('status').textContent='✓ Premium activated! You can close this window.';$('form').hidden=true;
  const close=document.createElement('button');close.textContent='Done';close.onclick=()=>window.close();$('status').after(close);
 }catch(e){show(typeof e?.message==='string'?e.message:'LAB_REQUEST_FAILED')}finally{code='';busy=false;$('activate').disabled=false}
});
$('close').onclick=()=>window.close();
$('copy').onclick=()=>navigator.clipboard.writeText($('fingerprint').textContent).catch(()=>{$('status').textContent='Select and copy the public fingerprint manually.'});
