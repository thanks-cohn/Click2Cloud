// Sandbox only. No checkout controller tab: Stripe is the first and only purchase tab.
import {createLabGate,stateKey} from './licensing-lab-gate.mjs';
import {keys,call,checkoutUrl,sendMail} from './licensing-checkout-client.mjs';
const pendingKey=stateKey+'.checkoutPending',mailPendingKey=stateKey+'.mailPending';
export const directKey=stateKey+'.backgroundCheckout',alarmName='redown-lab-checkout';
const safe=e=>typeof e?.message==='string'&&/^[A-Z0-9_]{1,80}$/.test(e.message)?e.message:'LAB_CHECKOUT_UNAVAILABLE';
export function createDirectCheckout(api,{getKeys=keys,request=call,validate=checkoutUrl,mail=sendMail,gate=createLabGate,renew=async()=>({code:'LAB_RENEWAL_UNAVAILABLE'}),lock=work=>navigator.locks.request('redown-lab-lease-write',work),now=Date.now,timer=setTimeout,clear=clearTimeout}={}){
 const storage=api.storage.local;let opening=null,running=false,timeout,lastLaunch=0,launched=false;
 async function marker(){return (await storage.get(directKey))[directKey]}
 async function setMarker(value){await storage.set({[directKey]:value})}
 async function arm(){
  if(api.alarms&&!await api.alarms.get(alarmName))await api.alarms.create(alarmName,{periodInMinutes:1});
 }
 function fast(){clear(timeout);timeout=timer(()=>{void tick()},6000)}
 async function finish(){clear(timeout);await storage.remove(directKey);await api.alarms?.clear(alarmName)}
 async function currentLicense(){return (await storage.get(stateKey))[stateKey]}
 async function unchanged(prior){if(JSON.stringify(await currentLicense())!==JSON.stringify(prior))throw Error('LAB_STATE_CHANGED')}
 async function remember(response,k,prior){
  if(response.code!=='SIGNED_LEASE_ISSUED'||typeof response.lease!=='string'||typeof response.licenseId!=='string'||typeof response.activationId!=='string')throw Error('LAB_RESPONSE_INVALID');
  const candidate={licenseId:response.licenseId,activationId:response.activationId,lease:response.lease};
  await lock(async()=>{
   await unchanged(prior);
   const verified=await gate({storage:{get:async()=>({[stateKey]:candidate})}})({provider:'google'});
   if(!verified.allow)throw Error(verified.code);
   await storage.set({[stateKey]:candidate,[mailPendingKey]:true,[directKey]:{until:now()+30*60*1000,mailAttempts:0,nextMail:0}});
   await storage.remove(pendingKey);
  });
 }
 async function deliver(k,m){
  if((m.nextMail||0)>now())return;
  if((m.mailAttempts||0)>=3){await finish();return}
  await setMarker({...m,mailAttempts:(m.mailAttempts||0)+1,nextMail:now()+90000});
  try{const result=await mail(k);if(result.accepted){await storage.remove(mailPendingKey);await finish()}}catch{/* Retain pending evidence for bounded retry. */}
 }
 async function step(){
  const m=await marker();if(!m){await api.alarms?.clear(alarmName);return}
  if(m.until<=now()){await finish();return}
  const state=await storage.get([pendingKey,mailPendingKey,stateKey]);
  const v=await gate({storage})({provider:'google'});
  if(v.allow){
   await storage.remove(pendingKey);
   if(state[mailPendingKey])await deliver(await getKeys(),m);else await finish();
   return;
  }
  if(!state[pendingKey]||state[stateKey]?.lease){await finish();return}
  const k=await getKeys(),r=await request('claim',k);
  if(r.code==='SIGNED_LEASE_ISSUED'){await remember(r,k,state[stateKey]);await deliver(k,await marker());return}
  if(!['PAYMENT_PENDING','PAYMENT_PROCESSING','NO_CHECKOUT'].includes(r.code))throw Error('LAB_RESPONSE_INVALID');
 }
 async function tick(){
  if(running||opening)return;
  running=true;
  try{await step()}catch{/* Keep pending state; a later poll or explicit retry can recover. */}
  finally{running=false;try{if(await marker()){await arm();fast()}}catch{}}
 }
 async function launchOnce(){
  // A repeated click while opening shares one promise. Never create a second controller or auto-purchase on restart.
  if(launched&&now()-lastLaunch<3000)return {code:'CHECKOUT_OPENED'};
  const prior=await currentLicense();
  const v=await gate({storage})({provider:'google'});if(v.allow)return {code:'ALREADY_PREMIUM'};
  // An expired or revoked existing license is revalidated, never charged again implicitly.
  if(prior?.lease){const r=await renew();return {code:r.allow?'PREMIUM_ACTIVATED':r.code==='LAB_LICENSE_DENIED'?'LAB_LICENSE_DENIED':'LAB_RENEWAL_UNAVAILABLE'}}
  const k=await getKeys();
  // Record intent before the network request; a lost response may conceal a paid checkout.
  await lock(async()=>{await unchanged(prior);await storage.set({[pendingKey]:true,[directKey]:{until:now()+30*60*1000,mailAttempts:0,nextMail:0}})});
  await arm();
  let r;
  try{r=await request('checkout',k)}catch(e){fast();throw e}
  if(r.code==='CHECKOUT_OPEN'){
   const url=validate(r);
   await lock(async()=>{
    await unchanged(prior);
    await storage.set({[pendingKey]:true,[directKey]:{until:now()+30*60*1000,mailAttempts:0,nextMail:0}});
    await arm();
    await api.tabs.create({url,active:true});
   });
   lastLaunch=now();launched=true;fast();return {code:'CHECKOUT_OPENED'};
  }
  if(r.code==='SIGNED_LEASE_ISSUED'){await remember(r,k,prior);await arm();fast();return {code:'PREMIUM_ACTIVATED'}}
  if(['PAYMENT_PENDING','PAYMENT_PROCESSING'].includes(r.code)){
   await lock(async()=>{await unchanged(prior);await storage.set({[pendingKey]:true,[directKey]:{until:now()+30*60*1000,mailAttempts:0,nextMail:0}})});
   await arm();fast();return {code:'PAYMENT_PROCESSING'};
  }
  throw Error('LAB_RESPONSE_INVALID');
 }
 function launch(){
  if(opening)return opening;
  if(running)return Promise.resolve({code:'PAYMENT_PROCESSING'});
  opening=launchOnce().catch(e=>({code:safe(e)})).finally(()=>{opening=null});
  return opening;
 }
 function resume(){void (async()=>{if(await marker()){await arm();await tick()}})().catch(()=>{})}
 api.alarms?.onAlarm.addListener(a=>{if(a.name===alarmName)void tick()});
 // Restart a bounded claim-only window for an interrupted purchase. Never open Stripe on startup.
 function restart(){void (async()=>{
  const flags=await storage.get([pendingKey,stateKey]);
  const m=await marker();
  if(flags[pendingKey]&&!flags[stateKey]?.lease&&(!m||m.until<=now()))await setMarker({until:now()+30*60*1000,mailAttempts:0,nextMail:0});
  if(await marker()){await arm();await tick()}
 })().catch(()=>{})}
 api.runtime.onStartup.addListener(restart);
 api.runtime.onInstalled.addListener(restart);
 resume();
 return {launch,tick};
}
