import test from 'node:test';
import assert from 'node:assert/strict';
import {firstCloudKey,createFirstCloudTracker,pendingFirstCloud} from '../extension/first-cloud-state.mjs';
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
test('pending persists through worker restart and all four providers are supported',async()=>{
 for(const provider of ['google','dropbox','onedrive','cloudflare']){
  const f=fixture({state:'armed'});f.entries([entry(provider)]);await f.tracker.observe();
  const next=fixture(f.state());await next.tracker.observe();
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
