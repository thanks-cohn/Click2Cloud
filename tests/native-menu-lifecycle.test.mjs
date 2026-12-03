import assert from 'node:assert/strict';
import test from 'node:test';
import {setTimeout as pause} from 'node:timers/promises';
import {createEngineApi} from '../src/api/service.mjs';
import {productState} from '../src/api/config.mjs';
import {createChromeRegistrar} from '../src/chrome/registrar.mjs';
import {createRemoteTransport} from '../src/cloudflare/transport.mjs';
import {createEngine} from '../src/core/engine.mjs';
import {stableId} from '../src/core/menu-identity.mjs';
import {basicMenuProvider} from '../src/basic/host.mjs';
import {compileMenuSpec} from '../src/core/menu-spec.mjs';

const request = {version:'3+1.1', method:'loginBegin', params:{}};
const target = {provider:'cloudflare', connectionId:'cloudflare:test', accountId:'test', bucketName:'saved', prefix:'chosen/'};
const provider = (id, label, siblingIndex = 0) => ({id,label,siblingIndex,parentId:null,type:'normal',role:'provider-action',providerAction:'cloudflare',contexts:['page','link','image'],visible:true,enabled:true});
const spec = (generation, ...rows) => ({schemaVersion:1,generation,rows});

function chromeFixture() {
 const rows = new Map(), calls = [], listeners = new Set();
 const controls = {fault:()=>null};
 const chrome = {runtime:{},contextMenus:{
  create(props, cb) { reply('create', props.id, cb, rows.has(props.id)?`Cannot create item with duplicate id ${props.id}`:null,()=>rows.set(props.id,props)); return props.id; },
  update(id, props, cb) { reply('update',id,cb,rows.has(id)?null:`Cannot find menu item with id ${id}`,()=>rows.set(id,{...rows.get(id),...props})); },
  remove(id, cb) { reply('remove',id,cb,rows.has(id)?null:`Cannot find menu item with id ${id}`,()=>rows.delete(id)); },
  removeAll(cb) { calls.push(['removeAll']); rows.clear(); cb(); },
  onClicked:{addListener:fn=>listeners.add(fn), removeListener:fn=>listeners.delete(fn)}
 }};
 function reply(method,id,callback,missing,mutation) {
  calls.push([method,id]);
  const fault=controls.fault(method,id);
  const error=fault==='reject'?'injected rejection':missing;
  if(!error)mutation();
  if(fault==='lose-callback')return;
  if(error)chrome.runtime.lastError={message:error};
  callback();
  delete chrome.runtime.lastError;
 }
 return {chrome,rows,calls,listeners,controls};
}

test('P0 lost create and rejected update preserve healthy rows and do not change dispatch authority',async()=>{
 const f=chromeFixture();
 const registrar=createChromeRegistrar({chrome:f.chrome,timeoutMs:15});
 assert.equal((await registrar.apply(spec(1,provider('cloud','Cloudflare')))).state,'completed');
 f.controls.fault=(method,id)=>method==='update'&&id==='cloud'?'reject':method==='create'&&id==='another'?'lose-callback':null;
 const next=spec(2,provider('cloud','Cloudflare renamed'),provider('another','Another',1));
 assert.equal((await registrar.apply(next)).state,'partial');
 assert.equal(f.rows.get('cloud').title,'Cloudflare');
 assert(f.rows.has('another'),'create took effect before its lost callback');
 assert.equal(registrar.resolveClick({generation:2,itemId:'cloud'}).code,'NATIVE_GENERATION_UNACKNOWLEDGED');
 f.controls.fault=()=>null;
 assert.equal((await registrar.apply(next)).state,'completed');
 assert.equal(f.rows.get('cloud').title,'Cloudflare renamed');
 assert.equal(f.calls.filter(([method,id])=>method==='create'&&id==='another').length,1);
 assert(!f.calls.some(([method])=>method==='removeAll'));
});

test('P0 twenty cold activations reuse existing IDs; stale cache and lost native rows recover without reset',async()=>{
 const f=chromeFixture();
 const model=spec(1,provider('cloud','Cloudflare'),provider('drive','Google Drive',1));
 let receipt,writes=0;
 const owner=()=>createChromeRegistrar({chrome:f.chrome,readRegistration:async()=>receipt,persist:async value=>{writes++;receipt=structuredClone(value);}});
 let registrar=owner();
 await registrar.apply(model);
 assert.equal(writes,2);
 for(let i=0;i<20;i++){
  registrar.close();registrar=owner();
  assert.equal(f.listeners.size,1);
  assert.equal(registrar.inspect().acknowledgedGeneration,null);
  assert.equal((await registrar.apply(structuredClone(model))).state,'completed');
 }
 assert.equal(writes,2);
 assert.equal(f.calls.filter(([method])=>method==='create').length,2);
 registrar.close();registrar=owner();
 receipt=undefined;
 f.rows.delete('drive');
 assert.equal((await registrar.apply(model)).state,'completed');
 assert.deepEqual([...f.rows.keys()],['cloud','drive']);
 assert.equal(f.calls.filter(([method])=>method==='create').length,3);
 assert(!f.calls.some(([method])=>method==='removeAll'));
});

test('P0 concurrent apply, interrupted journal, stale removals and CURRENT failure',async()=>{
 const f=chromeFixture();
 let valid=true,receipt;
 const original=spec(1,provider('cloud','Cloudflare'),provider('obsolete','Old',1));
 const replacement=spec(2,provider('cloud','Cloudflare'),provider('fresh','Fresh',1));
 const owner=()=>createChromeRegistrar({chrome:f.chrome,readRegistration:async()=>receipt,persist:async value=>{receipt=structuredClone(value);},beforeApply:async()=>{if(!valid)throw Object.assign(Error(),{code:'CONFIGURATION_CORRUPT'});}});
 let registrar=owner();await registrar.apply(original);
 f.controls.fault=(method,id)=>method==='remove'&&id==='obsolete'?'reject':null;
 const first=registrar.apply(replacement),joined=registrar.apply(replacement);
 assert.equal(first,joined);
 assert.equal((await first).state,'partial');
 assert.equal(receipt.nativeRows.length,3);
 assert.deepEqual([...f.rows.keys()],['cloud','obsolete','fresh']);
 registrar.close();registrar=owner();
 valid=false;
 const priorCalls=f.calls.length;
 assert.equal((await registrar.apply(replacement)).code,'CONFIGURATION_CORRUPT');
 assert.equal(f.calls.length,priorCalls);
 valid=true;f.controls.fault=()=>null;
 assert.equal((await registrar.apply(replacement)).state,'completed');
 assert.deepEqual([...f.rows.keys()],['cloud','fresh']);
 assert(!f.calls.some(([method])=>method==='removeAll'));
});

test('P0 first login and reconnect schedule the canonical menu even when setup fails without destinations',async()=>{
 const f=chromeFixture();
 let state={product:productState(),configs:{simple:{destinations:[]},nested:{destinations:[]},depth:{scopes:[]}},generation:{desired:0,applied:null}};
 const current={read:async()=>structuredClone(state),setDesiredGeneration:async g=>{state.generation.desired=g;},acknowledgeGeneration:async g=>{state.generation.applied=g;}};
 const registrar=createChromeRegistrar({chrome:f.chrome});
 const engine=createEngine({current,registrar,providerSetupActions:true,getAuthorization:async()=>null});
 let menuAttempt,scheduled=0;
 const api=createEngineApi({engine,current,getInventory:async()=>assert.fail('Empty local bootstrap must not load cloud inventory'),authorize:async()=>true,confirm:async()=>true,
  oauth:{connect:async()=>({state:'CONNECTED',accounts:[{id:'test'}]})},
  scheduleNative(reason){assert.equal(reason,'NATIVE_LOGIN');scheduled++;menuAttempt=api.reconcile({lifecycle:true,refreshDepthReadiness:false});},
  cloudflare:{async prepareInitialization(){return {state:'blocked',code:'INITIALIZATION_WAKE_UNAVAILABLE'};}}
 });
 assert.equal((await api.reconcile({lifecycle:true,refreshDepthReadiness:false})).state,'completed');
 const before=[...f.rows.keys()];assert.equal(before.length,6);
 for(let i=0;i<2;i++){
  const login=await api.invoke(request,'gui');
  assert.equal(login.data.state,'CONNECTED');assert.equal(login.data.initialization.code,'INITIALIZATION_WAKE_UNAVAILABLE');
  assert.equal((await menuAttempt).state,'completed');
  assert.deepEqual([...f.rows.keys()],before);
 }
 assert.equal(scheduled,2);
 assert.deepEqual(state.generation,{desired:1,applied:1});
 assert.deepEqual(state.configs,{simple:{destinations:[]},nested:{destinations:[]},depth:{scopes:[]}});
});

test('native Local tail reorders only its own rows when providers append and survives a lost remove ACK',async()=>{
 const f=chromeFixture(),local=stableId('provider-entry','local'),divider=stableId('provider-entry','local-divider');
 const first=compileMenuSpec({mode:'composite',generation:1});
 const next=compileMenuSpec({mode:'composite',generation:2,basicDestinations:[{provider:'google',accountId:'drive-fixture'}]});
 const drive=next.rows.find(row=>row.basicTarget).id;
 const order=()=>[...f.rows.keys()];
 let receipt;
 const owner=()=>createChromeRegistrar({chrome:f.chrome,timeoutMs:15,readRegistration:async()=>receipt,
  persist:async value=>{receipt=structuredClone(value);}});
 let registrar=owner();
 await registrar.apply(first);
 assert.deepEqual(order().slice(-2),[divider,local]);
 const firstRemotes=first.rows.filter(row=>row.origin.provider!=='local').map(row=>row.id);
 const fresh=f.calls.length;
 f.controls.fault=(method,id)=>method==='remove'&&id===local?'lose-callback':null;
 assert.equal((await registrar.apply(next)).state,'partial');
 assert.equal(receipt.state,'partial');
 assert(f.rows.has(drive));
 f.controls.fault=()=>null;
 registrar.close();registrar=owner();
 assert.equal((await registrar.apply(next)).state,'completed');
 assert.deepEqual(order(),[...firstRemotes.slice(1),drive,divider,local]);
 assert(f.calls.slice(fresh).filter(([method])=>method==='remove')
  .every(([,id])=>[local,divider,firstRemotes[0]].includes(id)));
 assert.equal(f.calls.filter(([method,id])=>method==='create'&&id===drive).length,1);
 const changed=f.calls.length;
 await registrar.apply(next);
 assert.equal(f.calls.length,changed);
 registrar.close();registrar=owner();
 assert.equal((await registrar.apply(next)).state,'completed');
 assert(f.calls.slice(changed).every(([method])=>method==='update'));
 assert.deepEqual(order().slice(-3),[drive,divider,local]);
 registrar.close();
});

test('configured Cloudflare cannot gate independent native leaves on startup, live refresh, or Chrome row failure',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const f=chromeFixture(), product=productState(), clicked=[];
 const state={product,configs:{simple:{destinations:[{id:'saved',target,label:'Saved'}]},nested:{destinations:[]},depth:{scopes:[]}},generation:{desired:0,applied:null}};
 let valid=true, phase='reject', liveSignal, localSignal, receipt;
 let readLive,readLocal;
 const current={read:async()=>{
  if(!valid)throw Object.assign(Error(),{code:'CONFIGURATION_CORRUPT'});
  return structuredClone(state);
 },setDesiredGeneration:async g=>{state.generation.desired=g;},acknowledgeGeneration:async g=>{state.generation.applied=g;}};
 const registrar=createChromeRegistrar({chrome:f.chrome,isIndependentProvider:basicMenuProvider,dispatchOwnsAuthorization:true,
  beforeClick:current.read,readRegistration:async()=>receipt,persist:async value=>{receipt=structuredClone(value);},
  dispatch:async action=>{clicked.push(action.providerAction);return {state:'failed',code:'AUTH_REQUIRED'};}
 });
 const engine=createEngine({current,registrar,providerSetupActions:true,getAuthorization:async()=>assert.fail('Basic must not check Cloudflare authority')});
 const api=createEngineApi({engine,current,authorize:async()=>true,getInventory:async({localOnly,signal})=>{
  if(phase==='reject')throw Error('offline cache');
  if(phase==='hang-local'&&localOnly){localSignal=signal;readLocal();return new Promise(()=>{});}
  if(phase==='hang-live'&&!localOnly){liveSignal=signal;readLive();return new Promise(()=>{});}
  if(phase==='hang-live')return {scopes:[]};
  return {scopes:[{target,authorized:phase==='connected',workerReady:phase==='connected',folders:['chosen/']}]};
 }});
 const basic=['google-drive','onedrive','dropbox'];
 const nativeId=id=>stableId('provider-entry',id);
 const click=provider=>registrar.handleClick({menuItemId:nativeId(provider),linkUrl:'https://example.org/file'});
 const assertBasic=async expected=>{
  for(const id of expected){
   assert(f.rows.has(nativeId(id)),id);
   assert.equal((await click(id)).code,'AUTH_REQUIRED');
  }
  assert.deepEqual(clicked.splice(0),expected);
 };

 assert.equal((await api.reconcile({lifecycle:true})).cloudflareInventory.code,'CLOUDFLARE_INVENTORY_UNAVAILABLE');
 await assertBasic(basic);
 phase='hang-local';
 const readingLocal=new Promise(resolve=>{readLocal=resolve;});
 const restart=api.reconcile({lifecycle:true});
 await readingLocal;
 t.mock.timers.tick(1500);
 assert.equal((await restart).cloudflareInventory.code,'CLOUDFLARE_INVENTORY_TIMEOUT');
 assert(localSignal.aborted);

 phase='hang-live';
 const readingLive=new Promise(resolve=>{readLive=resolve;});
 const refreshing=api.reconcile();
 await readingLive;
 await assertBasic(basic);
 const localWhileHeld=await api.reconcile({lifecycle:true});
 assert.equal(localWhileHeld.state,'completed');
 assert(!liveSignal.aborted);
 t.mock.timers.tick(25000);
 assert.equal((await refreshing).code,'CLOUDFLARE_INVENTORY_TIMEOUT');
 assert(liveSignal.aborted);

 // Simulate an installed row needing a Chrome update on reconnect. Its peers
 // may continue to dispatch after their own ACKs while the tree stays partial.
 phase='connected';
 const cloud=nativeId('cloudflare');
 f.controls.fault=(_method,id)=>id===cloud?'reject':null;
 assert.equal((await api.reconcile({lifecycle:true})).code,'NATIVE_APPLY_INCOMPLETE');
 assert.equal(registrar.inspect().acknowledgedGeneration,null);
 await assertBasic(basic);
 assert.equal((await click('cloudflare')).state,'blocked');
 assert(!f.calls.some(([method])=>method==='removeAll'));
 f.controls.fault=()=>null;
 assert.equal((await api.reconcile({lifecycle:true})).state,'completed');
 assert.deepEqual(registrar.inspect().desired.rows.find(row=>row.id===cloud).target,target);

 valid=false;
 const mutations=f.calls.length;
 assert.equal((await api.reconcile({lifecycle:true})).code,'CONFIGURATION_CORRUPT');
 assert.equal((await click('dropbox')).code,'CURRENT_AUTHORIZATION_REQUIRED');
 assert.equal(f.calls.length,mutations);
 assert.deepEqual(clicked,[]);
});

test('P0 100, 500 and 1000 native clicks keep exact targets, unique operations and an unchanged registration',async(t)=>{
 const f=chromeFixture();
 const state={product:productState(),configs:{simple:{destinations:[{id:'saved',target,label:'Saved'}]},nested:{destinations:[]},depth:{scopes:[]}},generation:{desired:0,applied:null}};
 const current={read:async()=>structuredClone(state),setDesiredGeneration:async g=>{state.generation.desired=g;},acknowledgeGeneration:async g=>{state.generation.applied=g;}};
 let engine,received=new Set();
 const authorize=async()=>({sessionId:'session',authorizedTargets:[target]});
 const registrar=createChromeRegistrar({chrome:f.chrome,dispatchOwnsAuthorization:true,dispatch:(_route,{generation,info})=>engine.save({itemId:info.menuItemId,generation,context:'link',source:{url:info.linkUrl,filename:'payload'}})});
 engine=createEngine({current,registrar,providerSetupActions:true,getAuthorization:authorize,remoteSave:async input=>{
  assert.deepEqual(input.target,target);assert(await input.authorize());assert(!received.has(input.operationId));received.add(input.operationId);
  return {state:'verified',operationId:input.operationId};
 }});
 const compiled=await engine.compile({mode:'composite',inventory:{scopes:[{target,folders:['chosen/'],authorized:true,workerReady:true}]}});
 assert.equal((await engine.apply(compiled)).state,'completed');
 const id=compiled.rows.find(row=>row.role==='save').id,mutationCount=f.calls.length;
 for(const count of [100,500,1000]){
  received=new Set();
  const before=process.memoryUsage().rss,latency=[];
  let peak=before;
  const outcomes=await Promise.all(Array.from({length:count},async(_,i)=>{
   const started=performance.now();
   const outcome=await registrar.handleClick({menuItemId:id,linkUrl:`https://example.org/${i}`});
   latency.push(performance.now()-started);
   if(i%10===0)peak=Math.max(peak,process.memoryUsage().rss);
   return outcome;
  }));
  assert(outcomes.every(outcome=>outcome.completion==='verified'));
  assert.equal(received.size,count);assert.equal(f.calls.length,mutationCount);assert.equal(f.listeners.size,1);
  latency.sort((a,b)=>a-b);
  const percentile=p=>Number(latency[Math.ceil(count*p)-1].toFixed(2));
  peak=Math.max(peak,process.memoryUsage().rss);
  await pause(25);globalThis.gc?.();
  t.diagnostic(JSON.stringify({clicks:count,p50Ms:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99),processRssBefore:before,processRssSampledPeak:peak,processRssAfterIdle:process.memoryUsage().rss}));
 }
});

test('B01 remote transport admits at most 32 independent saves and returns capacity feedback without queueing',async()=>{
 let entered,release,active=0,peak=0,network=0;
 const admitted=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
 const recorded=[];
 const transport=createRemoteTransport({oauth:{},lookup:async()=>null,fetch:async()=>{network++;assert.fail('Denied fixture authority cannot reach a Worker');},record:async row=>recorded.push(row)});
 const input={target,source:{url:'https://example.org/object',filename:'object'},async authorize(){
  active++;peak=Math.max(peak,active);if(active===32)entered();await gate;active--;return false;
 }};
 const operations=Array.from({length:1000},()=>transport.save(input));
 const rejected=await Promise.all(operations.slice(32));
 assert(rejected.every(outcome=>outcome.code==='RESOURCE_BUSY'));
 await admitted;release();
 const accepted=await Promise.all(operations.slice(0,32));
 assert(accepted.every(outcome=>outcome.state==='blocked'&&outcome.code!=='RESOURCE_BUSY'));
 assert.equal(peak,32);assert.equal(active,0);assert.equal(network,0);
 const known=new Set(recorded.map(row=>row.operationId));assert.equal(known.size,32);
 assert(accepted.every(row=>known.has(row.operationId)));
 assert(rejected.every(row=>!known.has(row.operationId)));
 assert.notEqual((await transport.save({...input,authorize:async()=>false})).code,'RESOURCE_BUSY');
});
