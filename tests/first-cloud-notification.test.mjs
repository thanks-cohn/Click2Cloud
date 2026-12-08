import test from 'node:test';
import assert from 'node:assert/strict';
import {firstCloudKey,createFirstCloudTracker,pendingFirstCloud,returningAuthentication} from '../extension/first-cloud-state.mjs';
const entry=(provider,connected=true)=>({target:{provider},connected});
function fixture(initial){
 let state=initial,entries=[],reads=0,writes=0;
 const storage={get:async()=>({[firstCloudKey]:state}),set:async value=>{writes++;state=value[firstCloudKey];}};
 const tracker=createFirstCloudTracker({storage,connections:async()=>{reads++;return entries;}});
 return {tracker,storage,entries:value=>entries=value,state:()=>state,reads:()=>reads,writes:()=>writes};
}
test('upgraded unknown profiles never infer a first connection from existing or restored credentials',async()=>{
 const f=fixture();f.entries([entry('google')]);await f.tracker.observe();
 assert.equal(f.state(),undefined);assert.equal(f.reads(),0);assert.equal(f.writes(),0);
});
test('fresh installation is armed until verified first cloud; Local, failed or unknown connections do not count',async()=>{
 const f=fixture();await f.tracker.arm();
 assert.deepEqual(f.state(),{state:'armed'});
 f.entries([entry('local'),entry('dropbox',false),entry('invalid')]);await f.tracker.observe();
 assert.deepEqual(f.state(),{state:'armed'});
 f.entries([entry('onedrive'),entry('google')]);await Promise.all([f.tracker.observe(),f.tracker.observe()]);
 assert.deepEqual(f.state(),{state:'pending',provider:'onedrive'});assert.equal(f.writes(),2);
 f.entries([entry('google')]);await f.tracker.observe();assert.equal(pendingFirstCloud(f.state()),'onedrive');
 await f.storage.set({[firstCloudKey]:{state:'dismissed'}});
 await f.tracker.observe();await f.tracker.arm();assert.deepEqual(f.state(),{state:'dismissed'});
});
test('each Basic-first tutorial survives worker restart and a later R2 connection',async()=>{
 for(const provider of ['google','dropbox','onedrive']){
  const f=fixture({state:'armed'});f.entries([entry(provider)]);await f.tracker.observe();
  const next=fixture(f.state());next.entries([entry('cloudflare'),entry(provider)]);await next.tracker.observe();
  assert.equal(pendingFirstCloud(next.state()),provider);assert.equal(next.writes(),0);
 }
 assert.equal(pendingFirstCloud({state:'pending',provider:'local'}),null);
});
test('failure to persist pending does not fabricate a completed tutorial state',async()=>{
 let state={state:'armed'},fail=true;
 const storage={get:async()=>({[firstCloudKey]:state}),set:async value=>{if(fail)throw Error('unavailable');state=value[firstCloudKey];}};
 const tracker=createFirstCloudTracker({storage,connections:async()=>[entry('google')]});
 await assert.rejects(tracker.observe());assert.deepEqual(state,{state:'armed'});
 fail=false;await tracker.observe();assert.equal(pendingFirstCloud(state),'google');
});

test('R2 first waits for True Remote, then offers the tutorial once across observations and restart',async()=>{
 const f=fixture();await f.tracker.arm();
 f.entries([entry('cloudflare',false)]);await f.tracker.observe();
 assert.deepEqual(f.state(),{state:'armed'});
 f.entries([entry('cloudflare'),entry('dropbox')]);
 await Promise.all([f.tracker.observe(),f.tracker.observe()]);
 assert.deepEqual(f.state(),{state:'awaiting-true-remote',provider:'cloudflare'});assert.equal(f.writes(),2);
 const next=fixture(f.state());next.entries([entry('google')]);
 await next.tracker.observe();await next.tracker.arm();
 assert.equal(pendingFirstCloud(next.state()),null);assert.equal(next.writes(),0);
 await Promise.all([next.tracker.afterTrueRemote(),next.tracker.afterTrueRemote()]);
 assert.equal(pendingFirstCloud(next.state()),'cloudflare');assert.equal(next.writes(),1);
});
test('legacy pending R2 is ineligible before hydration and retired without inferring current connections',async()=>{
 const pending={state:'pending',provider:'cloudflare'};
 assert.equal(pendingFirstCloud(pending),null);
 const f=fixture(pending);f.entries([entry('onedrive')]);
 await Promise.all([f.tracker.observe(),f.tracker.observe()]);
 assert.deepEqual(f.state(),{state:'dismissed'});assert.equal(f.reads(),0);assert.equal(f.writes(),1);
});
test('unavailable R2 migration storage never makes the legacy tutorial eligible',async()=>{
 const saved={state:'pending',provider:'cloudflare'};
 const storage={get:async()=>({[firstCloudKey]:saved}),set:async()=>{throw Error('unavailable');}};
 const tracker=createFirstCloudTracker({storage,connections:async()=>assert.fail('no connection inference')});
 await assert.rejects(tracker.observe(),/unavailable/);
 assert.equal(pendingFirstCloud(saved),null);
});
test('a late first-connection snapshot cannot produce a returning greeting',()=>{
 const startedAt=120;
 for(const state of ['pending','awaiting-true-remote','dismissed']){
  assert.equal(returningAuthentication({state},[{connectedAt:startedAt}],startedAt),false);
  assert.equal(returningAuthentication({state},[],startedAt),true);
 }
 assert.equal(returningAuthentication({state:'armed'},[],startedAt),false);
 assert.equal(returningAuthentication(undefined,[{connectedAt:null}],startedAt),true);
 assert.equal(returningAuthentication({state:'pending'},[{connectedAt:100},{connectedAt:125}],startedAt),true);
});
