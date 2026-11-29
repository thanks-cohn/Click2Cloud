import test from 'node:test';
import assert from 'node:assert/strict';
import {createEngine} from '../src/core/engine.mjs';
import {createChromeRegistrar} from '../src/chrome/registrar.mjs';
import {createDiagnostics} from '../src/glaciaring/index.mjs';
import {callbackChrome,target} from '../scripts/glaciaring-fixtures.mjs';
import {productState} from '../src/api/config.mjs';
const t={...target('Pictures/'),provider:'fixture-browser'};
async function fixture({sinkMode='normal',authFailure=false,completionFailure=false,uploadFailure=false,acknowledgementLoss=false}={}) {
  const diagnostics=createDiagnostics(), outcomes=[],calls=[];
  let auth={sessionId:'fixture-session',authorizedTargets:[t]},state={configs:{simple:{destinations:[{id:'pictures',target:t}]},nested:{destinations:[]},depth:{scopes:[]}},generation:{desired:0,applied:null}};
  let acknowledgements=0;
  const current={read:async()=>structuredClone(state),setDesiredGeneration:async g=>{state.generation.desired=g;},acknowledgeGeneration:async g=>{
    acknowledgements++;
    if(acknowledgementLoss&&acknowledgements===1)throw Object.assign(Error('Synthetic acknowledgement storage failure'),{code:'STORAGE_UNAVAILABLE'});
    state.generation.applied=g;
  }};
  const sink=sinkMode==='throwing'?()=>{throw Error('bad diagnostic sink');}:sinkMode==='off'?undefined:diagnostics.emit;
  const registrar=createChromeRegistrar({...callbackChrome(),sink});
  const engine=createEngine({current,registrar,diagnostics:sinkMode==='normal'?diagnostics:sink,
    providers:{'fixture-browser':{upload:async p=>{calls.push(p);if(uploadFailure)throw Object.assign(Error('private-source-url'),{uncertain:true});return {confirmed:true,id:'fixture-receipt'};},verifyReceipt:async()=>({verified:true,independent:true,byteLength:3,destinationMatches:true,evidenceClass:'provider-readback'})}},
    getAuthorization:async()=>authFailure?null:auth,authorizeSource:()=>true,
    onVerifiedCompletion:async()=>{if(completionFailure)throw Error('private-filename');},onSaveOutcome:o=>outcomes.push(o)});
  const spec=await engine.compile({mode:'simple',inventory:{revision:1,scopes:[{...target(),provider:'fixture-browser',authorized:true,workerReady:true,complete:true,folders:['Pictures/']}]}});
  const application=await engine.apply(spec);
  return {engine,spec,application,acknowledgements,registrar,diagnostics,outcomes,calls,revoke(){auth={sessionId:'different-session',authorizedTargets:[]};}};
}
test('shared engine composes native ACK, exact canonical route, local capture and independently verified completion',async()=>{
  for(const sinkMode of ['normal','off','throwing']) {
    const h=await fixture({sinkMode});const row=h.spec.rows.find(r=>r.role==='save');
    const result=await h.engine.save({itemId:row.id,generation:1,source:{filename:'a.png',bytes:Uint8Array.of(1,2,3)}});
    assert.equal(result.state,'completed');assert.equal(h.calls.length,1);
    assert.equal(h.calls[0].destination.accountId,t.accountId);assert.equal(h.calls[0].destination.connectionId,t.connectionId);
    assert.equal(h.calls[0].destination.path,'Pictures');assert.equal(h.outcomes.length,1);
    if(sinkMode==='normal') {
      const trace=h.diagnostics.snapshot({operationId:result.operationId});
      assert.equal(trace.stats.dropped,0);assert(trace.events.some(e=>e.stage==='capture.acquire'&&e.code==='CAPTURE_COMPLETE'));
      assert(trace.events.some(e=>e.stage==='transfer.verify'&&e.code==='RECEIPT_VERIFIED'));
    }
    h.registrar.close();
  }
});
test('stale/revoked selections never capture or upload; source errors still notify with debug off',async()=>{
  const h=await fixture({sinkMode:'off'}),row=h.spec.rows.find(r=>r.role==='save');
  assert.equal((await h.engine.save({itemId:row.id,generation:0})).state,'blocked');
  h.revoke();assert.equal((await h.engine.save({itemId:row.id,generation:1})).state,'blocked');
  assert.equal(h.calls.length,0);assert.equal(h.outcomes.length,2);h.registrar.close();
});
test('uncertain write and failed verified completion do not replay or falsely count',async()=>{
  for(const options of [{uploadFailure:true},{completionFailure:true}]) {
    const h=await fixture(options),row=h.spec.rows.find(r=>r.role==='save');
    const result=await h.engine.save({itemId:row.id,generation:1,source:{filename:'a.png',bytes:Uint8Array.of(1,2,3)}});
    assert.equal(result.state,options.uploadFailure?'uncertain':'partial');
    assert.equal(h.calls.length,1);assert(!JSON.stringify(result).includes('private-'));
    h.registrar.close();
  }
});


test('transient CURRENT acknowledgement failure retries the same generation and preserves the first save',async()=>{
 const h=await fixture({acknowledgementLoss:true});
 try{
  assert.equal(h.application.state,'completed');
  assert.equal(h.acknowledgements,2);
  const row=h.spec.rows.find(row=>row.role==='save');
  const result=await h.engine.save({itemId:row.id,generation:h.spec.generation,
   source:{filename:'a.png',bytes:Uint8Array.of(1,2,3)}});
  assert.equal(result.state,'completed');
  assert.equal(h.calls.length,1);
 }finally{h.registrar.close();}
});

test('an unrelated disconnected provider callback cannot block an acknowledged Cloudflare route',async()=>{
 const destination={provider:'cloudflare',connectionId:'cloudflare:a',accountId:'a',bucketName:'archive',prefix:'Pictures/'};
 const state={product:productState(),configs:{simple:{destinations:[{id:'pictures',target:destination}]},
  nested:{destinations:[]},depth:{scopes:[]}},generation:{desired:0,applied:null}};
 const current={read:async()=>structuredClone(state),setDesiredGeneration:async g=>{state.generation.desired=g;},
  acknowledgeGeneration:async g=>{state.generation.applied=g;}};
 const calls=[],f=callbackChrome();
 const originalCreate=f.chrome.contextMenus.create;
 f.chrome.contextMenus.create=(properties,callback)=>{
  if(properties.title==='Dropbox')throw Error('independent provider mutation failed');
  return originalCreate(properties,callback);
 };
 f.chrome.contextMenus.remove=(id,callback)=>queueMicrotask(callback);
 let engine;
 const getAuthorization=async()=>({sessionId:'established',authorizedTargets:[destination]});
 const registrar=createChromeRegistrar({...f,persist:async()=>{},getAuthorization,dispatchOwnsAuthorization:true,
  isIndependentProvider:provider=>['google-drive','dropbox','onedrive'].includes(provider),
  dispatch:(action,{info,generation})=>engine.save({itemId:info.menuItemId,generation,context:'link',
   source:{filename:'fixture.txt',url:info.linkUrl}})});
 engine=createEngine({current,registrar,getAuthorization,providerSetupActions:true,remoteSave:async input=>{
  assert(await input.authorize());calls.push({target:input.target,operationId:input.operationId,source:input.source.url});
  return {state:'verified',operationId:input.operationId};
 }});
 const compile=()=>engine.compile({mode:'composite',inventory:{scopes:[{target:{...destination,prefix:''},
  authorized:true,workerReady:true,complete:true,folders:['Pictures/']}]},product:state.product});
 try{
  const multi=await compile(),row=multi.rows.find(row=>row.role==='save');
  assert.deepEqual(multi.rows.filter(row=>row.role==='provider-action').map(row=>row.providerAction),['google-drive','dropbox','onedrive']);
  const partial=await engine.apply(multi);
  assert.equal(partial.code,'NATIVE_APPLY_INCOMPLETE');
  assert.equal(registrar.inspect().acknowledgedGeneration,null);
  assert.equal(state.generation.applied,null);
  const click={menuItemId:row.id,linkUrl:'https://fixture.example/first.txt'};
  const before=await registrar.handleClick(click);
  const expectedBaseline=process.env.REDOWN_VISIBILITY_BASELINE==='1';
  assert.equal(before.code??before.completion,expectedBaseline?'NATIVE_GENERATION_UNACKNOWLEDGED':'verified');
  assert.equal(calls.length,expectedBaseline?0:1);
  assert.equal(registrar.inspect().acknowledgedGeneration,null);
  for(const provider of ['google-drive','dropbox','onedrive'])state.product.providerVisibility[provider]=false;
  state.product.revision++;
  const cloudOnly=await compile(),retained=cloudOnly.rows.find(row=>row.role==='save');
  assert.equal(retained.id,row.id);assert.equal(retained.actionId,row.actionId);assert.deepEqual(retained.target,row.target);
  assert.equal((await engine.apply(cloudOnly)).state,'completed');
  const after=await registrar.handleClick({...click,linkUrl:'https://fixture.example/second.txt'});
  assert.equal(after.completion,'verified');
  for(const call of calls)assert.deepEqual(call.target,destination);
  if(expectedBaseline)assert.equal(calls.length,1);
  else assert.equal(new Set(calls.map(call=>call.operationId)).size,2);
  if(process.env.REDOWN_VISIBILITY_EVIDENCE==='1')console.log(JSON.stringify({case:'independent-provider-ack',
   before:{generation:multi.generation,fullAcknowledgement:false,nativeCode:partial.code,save:before.code??before.completion},
   after:{generation:cloudOnly.generation,acknowledgedGeneration:registrar.inspect().acknowledgedGeneration,save:after.completion},
   sameCloudflareItem:retained.id===row.id,sameCloudflareAction:retained.actionId===row.actionId,transfers:calls.length}));
 }finally{registrar.close();}
});
