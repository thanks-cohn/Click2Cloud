// Shared proof-bound sandbox checkout transport for the shelf worker and manual licensing page.
import {pair,b64,utf8,sha,hex,signBytes,thumb} from './lab-crypto.mjs';
import {issuer,keyStore} from './licensing-lab-gate.mjs';
const publicKey="sb_publishable_P8nxS8EQZmzi0lCoduSaxQ_ncSBzhqc";
const safe=x=>typeof x==='string'&&/^[A-Z0-9_]{1,80}$/.test(x)?x:'LAB_REQUEST_FAILED';
export async function keys(){
 return navigator.locks.request('redown-guest-lab-installation',async()=>{
  const db=await keyStore();try{
   let k=await db.read();if(!k)k=await pair();
   if(!k.privateKey||k.privateKey.extractable!==false)throw Error('LAB_KEY_REQUIRED');
   if(!k.recoveryCode){k.recoveryCode='RDN-'+b64(crypto.getRandomValues(new Uint8Array(32)));await db.write(k);k=await db.read()}
   return k;
  }finally{db.close()}
 });
}
export async function call(action,k,record=()=>{}){
 const fp=await thumb(k.jwk),recoveryHash=hex(await sha(utf8(k.recoveryCode))),requestId=crypto.randomUUID(),iat=Math.floor(Date.now()/1000);
 const bytes=utf8(JSON.stringify(['redown/guest-lab/v1',action,requestId,iat,fp,recoveryHash]));
 const signature=await signBytes(k.privateKey,bytes),started=performance.now();let r,j;
 try{r=await fetch(issuer,{method:'POST',headers:{apikey:publicKey,'content-type':'application/json'},body:JSON.stringify({version:1,action,requestId,iat,publicJwk:k.jwk,recoveryHash,signature}),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(30000)});j=await r.json()}
 catch{record(action,{requestId,code:'LAB_NETWORK_OR_RESPONSE_FAILED',latencyMs:Math.round(performance.now()-started)});throw Error('LAB_NETWORK_OR_RESPONSE_FAILED')}
 const code=safe(j?.code);record(action,{requestId,http:r.status,code,latencyMs:Math.round(performance.now()-started)});
 if(j?.requestId!==requestId||j?.version!==1)throw Error('LAB_RESPONSE_MISMATCH');
 if(!r.ok)throw Error(code);return j;
}

export function checkoutUrl(response){
 const u=new URL(response.checkoutUrl);
 if(u.origin!=='https://checkout.stripe.com'||!u.pathname.includes('cs_test_')||u.username||u.password||response.amountMinor!==699||response.currency!=='usd')throw Error('CHECKOUT_URL_INVALID');
 return u.href;
}
export async function sendMail(k){
 if(!/^RDN-[A-Za-z0-9_-]{43}$/.test(k.recoveryCode))throw Error('RECOVERY_CODE_INVALID');
 const fp=await thumb(k.jwk),hash=hex(await sha(utf8(k.recoveryCode))),requestId=crypto.randomUUID(),iat=Math.floor(Date.now()/1000);
 const signature=await signBytes(k.privateKey,utf8(JSON.stringify(['redown/guest-license-mail/v1','license-mail',requestId,iat,fp,hash])));
 const r=await fetch(issuer.replace('licensing-guest-lab-v1','licensing-license-mail-lab-v1'),{method:'POST',headers:{apikey:publicKey,'content-type':'application/json'},body:JSON.stringify({version:1,action:'license-mail',requestId,iat,publicJwk:k.jwk,recoveryCode:k.recoveryCode,signature}),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000)});
 const j=await r.json();if(j?.requestId!==requestId||j?.version!==1)throw Error('LAB_RESPONSE_MISMATCH');
 return {accepted:r.ok&&['LICENSE_MAIL_ACCEPTED','LICENSE_MAIL_ALREADY_ACCEPTED'].includes(j.code),code:safe(j.code)};
}

export async function recoverLease(k){
 if(!/^RDN-[A-Za-z0-9_-]{43}$/.test(k.recoveryCode||''))throw Error('LAB_KEY_REQUIRED');
 const fp=await thumb(k.jwk),hash=hex(await sha(utf8(k.recoveryCode))),requestId=crypto.randomUUID(),iat=Math.floor(Date.now()/1000);
 const signature=await signBytes(k.privateKey,utf8(JSON.stringify(['redown/guest-recovery-lab/v1','recover',requestId,iat,fp,hash])));
 let r,j;
 try{r=await fetch(issuer.replace('licensing-guest-lab-v1','licensing-recovery-lab-v1'),{method:'POST',headers:{apikey:publicKey,'content-type':'application/json'},body:JSON.stringify({version:1,action:'recover',requestId,iat,publicJwk:k.jwk,recoveryCode:k.recoveryCode,signature}),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(25000)});j=await r.json()}catch{throw Error('LAB_NETWORK_OR_RESPONSE_FAILED')}
 if(j?.requestId!==requestId||j?.version!==1)throw Error('LAB_RESPONSE_MISMATCH');
 if(!r.ok)throw Error(safe(j.code));
 return j;
}
