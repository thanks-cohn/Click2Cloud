// Sandbox licensing lifecycle. Reuse recovery proof and the existing alarms permission.
import {createLabGate,stateKey,keyStore} from './licensing-lab-gate.mjs';
import {recoverLease} from './licensing-checkout-client.mjs';
export const renewalAlarm='redown-lab-renewal';
const definitive=new Set(['PAYMENT_NOT_VERIFIED','LICENSE_UNAVAILABLE','INSTALLATION_RETIRED','RECOVERY_CODE_INVALID']);
const equivalent=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function existingKeys(){const db=await keyStore();try{return await db.read()}finally{db.close()}}
export function createRenewal(api,{gate=createLabGate,readKeys=existingKeys,recover=recoverLease,lock=work=>navigator.locks.request('redown-lab-lease-write',work)}={}){
 const storage=api.storage.local;let inFlight;
 const current=async()=>(await storage.get(stateKey))[stateKey];
 async function arm(){if(api.alarms&&!await api.alarms.get(renewalAlarm))await api.alarms.create(renewalAlarm,{periodInMinutes:15})}
 async function run(){
  const prior=await current();
  if(!prior?.lease||!prior.licenseId||!prior.activationId){await api.alarms?.clear(renewalAlarm);return {code:'LAB_PREMIUM_REQUIRED'}}
  await arm();
  const v=await gate({storage})({provider:'google'});
  if(v.code==='LAB_PREMIUM_VERIFIED')return v;
  try{
   const k=await readKeys();
   if(!k?.privateKey||k.privateKey.extractable!==false||!/^RDN-[A-Za-z0-9_-]{43}$/.test(k.recoveryCode||''))return {code:'LAB_KEY_REQUIRED',allow:false};
   const r=await recover(k);
   if(r.code!=='SIGNED_LEASE_ISSUED'||r.licenseId!==prior.licenseId||r.activationId!==prior.activationId||typeof r.lease!=='string')throw Error('LAB_RESPONSE_INVALID');
   const next={licenseId:r.licenseId,activationId:r.activationId,lease:r.lease};
   return await lock(async()=>{
    if(!equivalent(await current(),prior))return {code:'LAB_STATE_CHANGED',allow:false};
    const verified=await gate({storage:{get:async()=>({[stateKey]:next})}})({provider:'google'});
    if(!verified.allow)throw Error(verified.code);
    await storage.set({[stateKey]:next});return {code:'LAB_RENEWED',allow:true};
   });
  }catch(e){
   if(definitive.has(e?.message)){
    return await lock(async()=>{if(!equivalent(await current(),prior))return {code:'LAB_STATE_CHANGED',allow:false};if(prior.denied!==true)await storage.set({[stateKey]:{...prior,denied:true}});return {code:'LAB_LICENSE_DENIED',allow:false}});
   }
   // Offline/timeout/rate limit: retain last signed lease, never extend its expiration.
   // A request may straddle hard expiry or an explicit license replacement.
   const latest=await gate({storage})({provider:'google'});
   return {code:'LAB_RENEWAL_UNAVAILABLE',allow:latest.allow===true};
  }
 }
 function tick(){if(!inFlight)inFlight=run().catch(()=>({code:'LAB_RENEWAL_UNAVAILABLE',allow:false})).finally(()=>{inFlight=undefined});return inFlight}
 const resume=()=>{void tick()};
 api.alarms?.onAlarm.addListener(a=>{if(a.name===renewalAlarm)resume()});
 api.runtime.onStartup.addListener(resume);api.runtime.onInstalled.addListener(resume);
 api.storage.onChanged?.addListener((changes,area)=>{
  if(area!=='local'||!Object.hasOwn(changes,stateKey))return;
  const {oldValue:old,newValue:next}=changes[stateKey];
  // New activation/removal wakes the worker; lease refresh itself must not loop.
  if(!next?.lease||!old?.lease||old.licenseId!==next.licenseId||old.activationId!==next.activationId)resume();
  if(next?.lease)void arm().catch(()=>{});
 });
 resume();return {tick};
}
