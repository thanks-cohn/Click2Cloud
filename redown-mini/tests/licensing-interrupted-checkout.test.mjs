// Offline interrupted-checkout orchestration. No real payment or customer data.
import {test} from 'node:test';
import {createDirectCheckout,directKey} from '../src/licensing-direct-checkout.mjs';
import {stateKey} from '../src/licensing-lab-gate.mjs';
const cases=async (createDirectCheckout,stateKey,directKey)=>{
 const pending=stateKey+'.checkoutPending',mailPending=stateKey+'.mailPending';
 const lease={licenseId:'L',activationId:'A',lease:'valid'},paid={code:'SIGNED_LEASE_ISSUED',...lease};
 const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(m+': '+JSON.stringify(a)+' != '+JSON.stringify(b))};const results=[];
 async function test(n,work){await work();results.push(n)}
 function fixture(initial={}){
  const data={...initial},tabs=[],alarms=new Set(),startup=[],log=[];let time=1000;
  const event=(list=[])=>({addListener:f=>list.push(f)});
  const api={storage:{local:{get:async ks=>Object.fromEntries([].concat(ks).filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]])),set:async o=>Object.assign(data,o),remove:async ks=>{for(const k of [].concat(ks))delete data[k]}}},alarms:{get:async k=>alarms.has(k),create:async k=>alarms.add(k),clear:async k=>alarms.delete(k),onAlarm:event()},runtime:{onStartup:event(startup),onInstalled:event()},tabs:{create:async o=>tabs.push(o)}};
  const gate=({storage})=>async()=>({allow:(await storage.get(stateKey))[stateKey]?.lease==='valid'});
  const make=request=>createDirectCheckout(api,{getKeys:async()=>({}),request:async a=>{log.push(a);return request(a)},validate:r=>r.checkoutUrl,mail:async()=>({accepted:true}),gate,lock:async work=>work(),now:()=>time,timer:()=>0,clear:()=>{}});
  return {data,tabs,startup,log,make,setTime:t=>time=t};
 }
 async function flush(){for(let i=0;i<100;i++)await Promise.resolve()}
 await test('Lost checkout response preserves intent; restart can claim paid result',async()=>{const f=fixture();const c=f.make(async a=>{if(a==='checkout')throw Error('LAB_NETWORK_OR_RESPONSE_FAILED');return paid});eq((await c.launch()).code,'LAB_NETWORK_OR_RESPONSE_FAILED','response');eq(f.data[pending],true,'intent');eq(f.tabs.length,0,'no purchase tab');f.startup[0]();await flush();await c.tick();eq(f.data[stateKey],lease,'recovered');eq(f.log.filter(x=>x==='checkout').length,1,'no duplicate checkout')});
 await test('Old pending intent without marker is recovered on startup, without launching checkout',async()=>{const f=fixture({[pending]:true});const c=f.make(async a=>{eq(a,'claim','claim only');return paid});await flush();f.startup[0]();await flush();await c.tick();eq(f.data[stateKey],lease,'recovered');eq(f.tabs.length,0,'no tabs')});
 await test('Expired polling marker is renewed only for pending claim on restart',async()=>{const f=fixture({[pending]:true,[directKey]:{until:999}});const c=f.make(async a=>{eq(a,'claim','claim only');return paid});await flush();f.startup[0]();await flush();await c.tick();eq(f.data[stateKey],lease,'recovered')});
 await test('Pending checkout cannot replace already stored expired authorization',async()=>{const f=fixture({[pending]:true,[directKey]:{until:99999},[stateKey]:{...lease,lease:'expired'}});const c=f.make(async()=>{throw Error('unexpected network')});await flush();await c.tick();eq(f.log.length,0,'no claim');eq(f.data[stateKey].lease,'expired','preserved')});
 return results;
};
test('interrupted checkout',async t=>{for(const name of await cases(createDirectCheckout,stateKey,directKey))t.diagnostic(name)});
