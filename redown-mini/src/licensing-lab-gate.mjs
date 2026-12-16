// DISPOSABLE SANDBOX EXPERIMENT. Do not transplant into release.
import {verifyLease,thumb,publicJwk} from './lab-crypto.mjs';
export const issuer='https://gkgckwnnecaeyugpyrnt.supabase.co/functions/v1/licensing-guest-lab-v1';
export const sku='redown-unlimited';
export const trust={'sandbox-es256-v1':{kty:'EC',crv:'P-256',x:'owBlhFQKH-ns9bI0XTQ2GjM7CDhQKfUUohUZ6QjtGLo',y:'4uYje7pJy9GTr9gZcAdeNkwqJqr6WCBmLmwzKU3__8E'}};
export const stateKey='redown-mini.licensing-lab.v1';
export function keyStore(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('redown-mini-licensing-lab',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('keys');
  req.onerror=()=>reject(Error('LAB_KEY_STORE_UNAVAILABLE'));
  req.onsuccess=()=>{const db=req.result;resolve({
   read:()=>new Promise((ok,no)=>{const t=db.transaction('keys','readonly');const r=t.objectStore('keys').get('installation');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),
   write:value=>new Promise((ok,no)=>{const t=db.transaction('keys','readwrite');t.objectStore('keys').put(value,'installation');t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)}),
   close:()=>db.close()
  })};
 });
}
export function createLabGate({storage,openKeys=keyStore,clock=()=>Math.floor(Date.now()/1000),keyring=trust,verify=verifyLease}){
 return async ({provider})=>{
  if(provider==='local')return {allow:true,code:'LAB_LOCAL_EXEMPT'};
  if(!['google','dropbox','onedrive'].includes(provider))return {allow:false,code:'LAB_DESTINATION_UNKNOWN'};
  let db;
  try{
   const saved=(await storage.get(stateKey))[stateKey];
   if(!saved||typeof saved.lease!=='string'||!saved.licenseId||!saved.activationId)return {allow:false,code:'LAB_PREMIUM_REQUIRED'};
   if(saved.denied===true)return {allow:false,code:'LAB_LICENSE_DENIED'};
   db=await openKeys();const keys=await db.read();
   if(!keys?.privateKey||keys.privateKey.extractable!==false)return {allow:false,code:'LAB_KEY_REQUIRED'};
   const jwk=publicJwk(keys.jwk),cnf=await thumb(jwk);
   const now=clock();
   const claims=await verify(saved.lease,keyring,{iss:issuer,aud:sku,env:'sandbox',license:saved.licenseId,activation:saved.activationId,cnf},now,keys.privateKey,jwk);
   if(!claims||claims.policy_version!==1||claims.refresh_after-claims.iat!==86400||claims.exp-claims.iat!==259200)return {allow:false,code:'LAB_LEASE_INVALID'};
   return {allow:true,code:now>=claims.refresh_after?'LAB_REFRESH_DUE':'LAB_PREMIUM_VERIFIED'};
  }catch{return {allow:false,code:'LAB_AUTHORITY_UNAVAILABLE'}}finally{db?.close()}
 };
}
