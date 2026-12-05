import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,t} from './cloudflare-onboarding.test.mjs';
import {cf_default,redownRoot} from '../src/cloudflare/default.mjs';
for(const mode of ['simple','nested','depth'])test('provider setup retains a hidden or inactive route in another account '+mode,async()=>{
 const f=fixture(),other={...t,connectionId:'cloudflare:b',accountId:'b'};
 const config=mode==='depth'?{scopes:[{target:other,maxDepth:10}]}:{destinations:[{id:'saved-other',target:other,label:'Never replace',hidden:true,quick:true}]};f.state.configs[mode]=config;
 await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true,privateRedown:true});
 assert.equal((await f.c.initialize()).code,'CLOUDFLARE_READY');
 const original=validateModeConfig(mode,config);
 const retained=f.state.configs[mode];
 if(mode==='simple')assert.deepEqual(retained.destinations.slice(0,1),original.destinations);
 else assert.deepEqual(retained,original);
 assert(f.state.configs.simple.destinations.some(row=>row.target.accountId==='a'));
 assert.deepEqual(cf_default(f.state.product,'a'),redownRoot('a'));
 assert.equal(cf_default(f.state.product,'b'),null);
 assert.equal(f.state.product.defaultTarget,null);
 assert(!f.calls.includes('POST'));
});
test('retained approval is visible in empty-state read-only status and next login reuses it',async()=>{const f=fixture();await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true});assert.equal((await f.c.check('a')).state,'SETUP_RESUME_REQUIRED');assert.equal(f.calls.filter(x=>x?.prepare).length,0);assert.equal((await f.c.initialize()).code,'CLOUDFLARE_READY');assert.equal((await f.current.readSetupOperation('approval:a')).approved,true);const before=structuredClone(f.state),writes=f.calls.filter(x=>x==='POST'||x?.prepare||x?.probe).length;for(let n=0;n<3;n++)assert.equal((await f.c.initialize()).code,'CLOUDFLARE_READY');assert.deepEqual(f.state,before);assert.equal(f.calls.filter(x=>x==='POST'||x?.prepare||x?.probe).length,writes);});
test('provider-default Worker upgrade requires approval and preserves exact routing configuration',async()=>{
 const f=fixture({chosen:t});await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true,privateRedown:true});
 f.state.configs.simple.destinations=[{id:'custom',target:t,label:'Mine',quick:true}];
 f.transport.status=async()=>({state:'REPAIR_REQUIRED',code:'WORKER_UPGRADE_APPROVAL_REQUIRED'});
 const routes=structuredClone(f.state.configs),r=await f.c.initialize();
 assert.equal(r.code,'WORKER_UPGRADE_APPROVAL_REQUIRED');assert.deepEqual(r.target,redownRoot('a'));
 assert.deepEqual(f.state.configs.simple.destinations.slice(0,1),validateModeConfig('simple',{destinations:routes.simple.destinations.map(row=>({...row,quick:false}))}).destinations);assert.deepEqual(f.state.product.defaultTarget,t);
 assert(!f.calls.some(c=>c?.prepare||c?.probe||c==='POST'));
});
test('a new other-account route written during setup survives without redirecting preparation',async()=>{
 const f=fixture();await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true,privateRedown:true});
 const request=f.oauth.request;f.oauth.request=async(...args)=>{
  const r=await request(...args);f.state.configs.depth.scopes=[{target:{...t,connectionId:'cloudflare:b',accountId:'b'},maxDepth:10}];return r;
 };
 assert.equal((await f.c.initialize()).code,'CLOUDFLARE_READY');
 assert.deepEqual(f.calls.filter(x=>x?.prepare).map(x=>x.prepare),[redownRoot('a')]);
 assert.equal(f.state.configs.depth.scopes.length,1);
});

import {createEngineApi} from '../src/api/service.mjs';import {productState} from '../src/api/config.mjs';import {validateModeConfig} from '../src/persistence/schema.mjs';
test('canonical Explorer entry restores durable preference, then Default, actual redown; ambiguous accounts never guessed',async()=>{
 const preferred={...t,prefix:'last/'},defaultTarget={...t,bucketName:'archive',prefix:'chosen/'};let auth={state:'CONNECTED',accounts:[{id:'a'},{id:'b'}]},last=preferred,s={product:productState({defaultTarget}),configs:{}};const navigated=[],remembered=[],calls=[];let buckets=['photos','archive','redown'];
 const api=createEngineApi({engine:{},current:{read:async()=>s,readExplorerLocation:async()=>last,writeExplorerLocation:async t=>remembered.push(t)},oauth:{status:async()=>auth},authorize:async()=>true,navigate:async t=>navigated.push(t),fileApi:{run:async(op,input)=>{calls.push(op);return {state:'completed',data:op==='accounts'?{accounts:auth.accounts}:{buckets:buckets.map(name=>({name}))}};}}});const call=method=>api.invoke({version:'3+1.1',method,params:method==='navigateExplorer'?{target:preferred}:{}},'gui');
 assert.deepEqual((await call('enterExplorer')).data.target,preferred);assert.equal(remembered.length,0);buckets=['archive','redown'];assert.deepEqual((await call('enterExplorer')).data.target,defaultTarget);assert.deepEqual(last,preferred);
 last=null;s.product=productState();assert.equal((await call('enterExplorer')).data.state,'CHOOSE_ACCOUNT');assert.equal(navigated.length,2);auth.accounts=[{id:'a'}];assert.equal((await call('enterExplorer')).data.target.bucketName,'redown');assert.equal((await call('navigateExplorer')).state,'completed');assert.deepEqual(remembered,[preferred]);auth.state='DISCONNECTED';const before=calls.length;assert.equal((await call('enterExplorer')).data.state,'RECONNECT_REQUIRED');assert.equal(calls.length,before);
});
test('storage read failure blocks state-dependent initialization and writes; auth-only login remains independent',async()=>{let connected=false,writes=0;const api=createEngineApi({engine:{},current:{read:async()=>{throw Object.assign(Error(),{code:'CONFIGURATION_RECORD_MISSING'});},commitProduct:async()=>writes++},oauth:{connect:async()=>{connected=true;return {state:'CONNECTED'};}},authorize:async()=>true,confirm:async()=>true});for(const method of ['getConfiguration','initializeCloudflare']){const r=await api.invoke({version:'3+1.1',method,params:{}},'gui');assert.equal(r.code,'CONFIGURATION_RECORD_MISSING');assert.equal(r.state,'failed');}assert.equal(writes,0);const login=await api.invoke({version:'3+1.1',method:'loginBegin',params:{}},'gui');assert.equal(login.data.state,'CONNECTED');assert.equal(connected,true);assert.equal(writes,0);});

test('missing retained approval is recovery, never a new consent prompt or fabricated approval',async()=>{for(const chosen of [null,t]){const f=fixture({chosen,initialized:true});const before=structuredClone(f.state);assert.equal((await f.c.check('a')).state,'SETUP_APPROVAL_RECORD_MISSING');assert.equal((await f.c.initialize()).code,'SETUP_APPROVAL_RECORD_MISSING');assert.equal(await f.current.readSetupOperation('approval:a'),undefined);assert(!f.calls.some(c=>c==='POST'||c?.prepare||c?.probe));if(!chosen)assert.deepEqual(f.state,before);}});

test('unrelated saved assignments grant no implicit Cloudflare consent',async()=>{const f=fixture();f.state.configs.simple.destinations=[{id:'foreign-provider',target:{...t,provider:'dropbox',connectionId:'dropbox:b',accountId:'b'},hidden:true,quick:true}];const before=structuredClone(f.state);assert.equal((await f.c.initialize()).code,'SETUP_APPROVAL_REQUIRED');assert.deepEqual(f.state,before);assert(!f.calls.some(c=>c==='POST'||c?.prepare||c?.probe));});

test('missing last bucket in account A falls through to verified saved Default in account B',async()=>{const preferred={...t,bucketName:'removed'},chosen={...t,connectionId:'cloudflare:b',accountId:'b',bucketName:'chosen',prefix:'exact/'};let s={product:productState({defaultTarget:chosen}),configs:{}},writes=0;const calls=[];const api=createEngineApi({current:{read:async()=>s,readExplorerLocation:async()=>preferred,writeExplorerLocation:async()=>writes++},engine:{},oauth:{status:async()=>({state:'CONNECTED',accounts:[{id:'a'},{id:'b'}]})},authorize:async()=>true,navigate:async x=>calls.push(x),fileApi:{run:async(op,p)=>({state:'completed',data:op==='accounts'?{accounts:[{id:'a'},{id:'b'}]}:{buckets:[{name:p.accountId==='a'?'redown':'chosen'}]}})}});const r=await api.invoke({version:'3+1.1',method:'enterExplorer',params:{}},'gui');assert.equal(r.state,'completed');assert.deepEqual(r.data.target,chosen);assert.deepEqual(calls,[chosen]);assert.equal(writes,0);});
