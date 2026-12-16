// Offline lifecycle regression with mocked Chrome storage and verified-server responses.
// Run: node --test redown-mini/tests/licensing-lifecycle.test.mjs
import {test} from 'node:test';
import {createRenewal,renewalAlarm} from '../src/licensing-renewal.mjs';
import {createDirectCheckout,directKey} from '../src/licensing-direct-checkout.mjs';
import {stateKey} from '../src/licensing-lab-gate.mjs';
async function runCases(createRenewal,createDirectCheckout,stateKey,renewalAlarm,directKey){
 const results=[];
 const eq=(a,b,msg)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(msg+': '+JSON.stringify(a)+' != '+JSON.stringify(b))};
 const test=async(name,work)=>{await work();results.push(name)};
 const prior={licenseId:'L',activationId:'A',lease:'old'},next={...prior,lease:'new'},reply={...next,code:'SIGNED_LEASE_ISSUED'};
 const event=()=>({addListener(){}});
 function fake(initial){
  const data=initial===undefined?{}:{[stateKey]:initial},alarms=new Set(),tabs=[];
  const api={storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]])),set:async patch=>Object.assign(data,patch),remove:async keys=>{for(const k of [].concat(keys))delete data[k]}},onChanged:event()},alarms:{get:async k=>alarms.has(k),create:async k=>{alarms.add(k)},clear:async k=>alarms.delete(k),onAlarm:event()},runtime:{onStartup:event(),onInstalled:event()},tabs:{create:async o=>{tabs.push(o)}}};
  return {data,api,alarms,tabs};
 }
 const lock=async work=>work(),readKeys=async()=>({privateKey:{extractable:false},recoveryCode:'RDN-'+'a'.repeat(43)});
 const makeGate=mode=>({storage})=>async()=>{const s=(await storage.get(stateKey))[stateKey];if(!s?.lease)return {allow:false,code:'LAB_PREMIUM_REQUIRED'};if(s.denied)return {allow:false,code:'LAB_LICENSE_DENIED'};if(s.lease==='new')return {allow:true,code:'LAB_PREMIUM_VERIFIED'};if(s.lease==='invalid')return {allow:false,code:'LAB_LEASE_INVALID'};return mode==='fresh'?{allow:true,code:'LAB_PREMIUM_VERIFIED'}:mode==='due'?{allow:true,code:'LAB_REFRESH_DUE'}:{allow:false,code:'LAB_LEASE_INVALID'}};
 function renew(f,mode,recover){return createRenewal(f.api,{gate:makeGate(mode),readKeys,recover,lock})}
 await test('Fresh authorization does not call Stripe/recovery',async()=>{const f=fake(prior);let n=0;const r=await renew(f,'fresh',async()=>{n++;return reply}).tick();eq(r.allow,true,'allow');eq(n,0,'requests');eq(f.alarms.has(renewalAlarm),true,'alarm')});
 await test('24-hour due lease refreshes same installation once',async()=>{const f=fake(prior);let n=0;const r=renew(f,'due',async()=>{n++;return reply});const a=r.tick(),b=r.tick();eq(a===b,true,'single flight');eq((await a).code,'LAB_RENEWED','result');eq(n,1,'requests');eq(f.data[stateKey],next,'new lease')});
 await test('Offline while still valid preserves existing authorization',async()=>{const f=fake(prior);const r=await renew(f,'due',async()=>{throw Error('LAB_NETWORK_OR_RESPONSE_FAILED')}).tick();eq(r.allow,true,'allow');eq(f.data[stateKey],prior,'unchanged')});
 await test('Offline after hard expiry never extends authorization',async()=>{const f=fake(prior);const r=await renew(f,'expired',async()=>{throw Error('LAB_NETWORK_OR_RESPONSE_FAILED')}).tick();eq(r.allow,false,'allow');eq(f.data[stateKey],prior,'unchanged')});
 await test('Network failure crossing expiry rechecks current gate',async()=>{const f=fake(prior);let mode='due';const gate=({storage})=>async()=>makeGate(mode)({storage})();const r=createRenewal(f.api,{gate,readKeys,lock,recover:async()=>{mode='expired';throw Error('LAB_NETWORK_OR_RESPONSE_FAILED')}});eq((await r.tick()).allow,false,'hard expiry')});
 for(const code of ['PAYMENT_NOT_VERIFIED','LICENSE_UNAVAILABLE','INSTALLATION_RETIRED','RECOVERY_CODE_INVALID'])await test('Definitive denial '+code,async()=>{const f=fake(prior);const r=await renew(f,'due',async()=>{throw Error(code)}).tick();eq(r.code,'LAB_LICENSE_DENIED','code');eq(f.data[stateKey].denied,true,'denied');eq(r.allow,false,'allow')});
 await test('Returning after expiry restores verified paid authorization',async()=>{const f=fake(prior);eq((await renew(f,'expired',async()=>reply).tick()).allow,true,'renewed');eq(f.data[stateKey],next,'new lease')});
 await test('Wrong installation and invalid candidate cannot replace lease',async()=>{for(const candidate of [{...reply,activationId:'OTHER'},{...reply,lease:'invalid'}]){const f=fake(prior);eq((await renew(f,'expired',async()=>candidate).tick()).allow,false,'allow');eq(f.data[stateKey],prior,'unchanged')}});
 await test('Late renewal cannot overwrite explicit activation',async()=>{const f=fake(prior),replacement={licenseId:'OTHER',activationId:'B',lease:'new'};const r=await renew(f,'due',async()=>{f.data[stateKey]=replacement;return reply}).tick();eq(r.code,'LAB_STATE_CHANGED','code');eq(f.data[stateKey],replacement,'preserved')});
 await test('Late denial cannot revoke replacement activation',async()=>{const f=fake(prior),replacement={licenseId:'OTHER',activationId:'B',lease:'new'};const r=await renew(f,'due',async()=>{f.data[stateKey]=replacement;throw Error('PAYMENT_NOT_VERIFIED')}).tick();eq(r.code,'LAB_STATE_CHANGED','code');eq(f.data[stateKey],replacement,'preserved')});
 await test('No license means no renewal network traffic',async()=>{const f=fake();let n=0;await renew(f,'due',async()=>{n++;return reply}).tick();eq(n,0,'requests');eq(f.alarms.has(renewalAlarm),false,'alarm')});
 function checkout(f,request,extra={}){return createDirectCheckout(f.api,{getKeys:readKeys,request,validate:r=>r.checkoutUrl,mail:async()=>({accepted:true}),gate:makeGate('expired'),lock,timer:()=>0,clear:()=>{},...extra})}
 await test('Cancelled/unpaid checkout never activates; paid retry can resume',async()=>{const f=fake();let paid=false;const req=async action=>action==='checkout'?{code:'CHECKOUT_OPEN',checkoutUrl:'https://checkout.stripe.com/c/pay/cs_test_fixture'}:paid?reply:{code:'PAYMENT_PENDING'};const c=checkout(f,req);eq((await c.launch()).code,'CHECKOUT_OPENED','open');eq(f.tabs.length,1,'tabs');await c.tick();eq(f.data[stateKey],undefined,'unpaid');paid=true;const resumed=checkout(f,req);await resumed.tick();if(!f.data[stateKey]){await Promise.resolve();await resumed.tick()}eq(f.data[stateKey],next,'paid recovered')});
 await test('Invalid signed candidate cannot activate checkout',async()=>{const f=fake();const c=checkout(f,async()=>({...reply,lease:'invalid'}));eq((await c.launch()).code,'LAB_LEASE_INVALID','invalid');eq(f.data[stateKey],undefined,'no activation')});
 await test('Existing expired/revoked license never creates new checkout',async()=>{const f=fake({...prior,denied:true});let n=0;const c=checkout(f,async()=>{n++;return reply},{renew:async()=>({code:'LAB_LICENSE_DENIED',allow:false})});eq((await c.launch()).code,'LAB_LICENSE_DENIED','denied');eq(n,0,'no purchase');eq(f.tabs.length,0,'no tab')});
 await test('Late checkout cannot overwrite explicit activation',async()=>{const f=fake(),replacement={licenseId:'OTHER',activationId:'B',lease:'new'};const c=checkout(f,async()=>{f.data[stateKey]=replacement;return reply});eq((await c.launch()).code,'LAB_STATE_CHANGED','code');eq(f.data[stateKey],replacement,'preserved')});
 return results;
}
test('licensing lifecycle',async t=>{for(const name of await runCases(createRenewal,createDirectCheckout,stateKey,renewalAlarm,directKey))t.diagnostic(name)});
