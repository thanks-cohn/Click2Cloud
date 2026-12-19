import test from 'node:test';
import assert from 'node:assert/strict';
import {controller,merge,admit,applyProof} from '../src/rdata/controller.mjs';
import {createEnrollment,available,POOLS} from '../src/rdata/accounting.mjs';
import {createStoryRegistry} from '../src/rdata/story-codec.mjs';
import {createOperations} from '../src/operations.mjs';
import {driveReplica,graphReplica} from '../src/rdata/replicas.mjs';

function fixture(providers=[],access=async()=>'free') {
  let state, tail=Promise.resolve();
  const journal={};
  const storage={get:async()=>structuredClone(journal),set:async v=>Object.assign(journal,structuredClone(v))};
  function commit(fn) {
    const next=tail.then(()=>{
      const result=fn(structuredClone(state));
      state=structuredClone(result.state);
      return result;
    });
    tail=next.catch(()=>{});
    return next;
  }
  const allowance=controller({storage,commit,access,providers,notify(){}});
  return {storage,allowance,state:()=>state};
}
const output = (id,provider='dropbox')=>({id,provider});
const data='data:image/png;base64,iVBORw0KGgo=';
const target=provider=>({provider,id:provider+'-root',authority:{accountId:'example'}});
const pool='dropbox:screenshot';
test('serial admission and independent provider groups, failed release, uncertain, late verified proof',async()=>{
  const {allowance:a,state}=fixture();
  const results=await Promise.all(Array.from({length:25},(_,i)=>a.reservePlan([output('o'+i)],'screenshot')));
  assert.equal(results.filter(x=>Object.values(x)[0]==='RESERVED').length,10);
  await a.finish({id:'o0',state:'failed'});
  await a.finish({id:'o1',state:'uncertain'});
  assert.deepEqual(await a.reservePlan([output('x'),output('y'),output('z','google')],'screenshot'),
    {x:'GROUP_QUOTA_EXHAUSTED',y:'GROUP_QUOTA_EXHAUSTED',z:'RESERVED'});
  await a.finish({id:'o1',state:'complete'});
  await a.finish({id:'o1',state:'complete'});
  assert.equal(state().record.pools[pool].confirmed.length,1);
  assert.equal(available(state().record,pool),1);
});
test('dispatch before publication, verify success, hold lost acknowledgement and bypass paid',async()=>{
  let paid=false;
  const f=fixture([],async()=>paid?'paid':'free');
  let calls=0;
  const adapter={async publish(o,bytes,checkpoint){
    calls++;
    if (!paid) assert.ok(f.state().record.pools[o.provider+':screenshot'].pending.includes(o.id));
    await checkpoint({providerStage:'submitted'});
    if (o.provider==='google') throw Error('ack lost');
    return {objectId:'verified'};
  }};
  const ops=createOperations(f.storage,{}, {extensionId:'test',allowance:f.allowance,google:adapter,dropbox:adapter});
  const run=()=>ops.run('screenshot',1,async()=>({data,name:'file.png',claims:[[],[]],targets:['google','dropbox'].map(target)}));
  const row=await run();
  assert.deepEqual(row.outputs.map(o=>o.state),['uncertain','complete']);
  await f.allowance.schedule();
  assert.equal(f.state().record.pools[pool].remaining,9);
  assert.equal(f.state().record.pools['google:screenshot'].pending.length,1);
  paid=true;
  const prior=f.state();
  await run();
  assert.equal(calls,4);
  assert.deepEqual(prior,f.state());
});
test('paid bypass never touches broken accounting or providers',async()=>{
  const fail=()=>assert.fail('unexpected Free activity');
  let calls=0;
  const a=controller({providers:[{status:fail}],storage:{get:fail},access:async()=>'paid',commit:()=>{calls++;fail()}});
  assert.equal(await a.reservePlan([output('paid')],'native'),null);
  await a.schedule();
  assert.equal(calls,0);
});
test('recover Dropbox usage via either authorized replica after provisional work and interrupted sync',async()=>{
  for (const key of ['google','onedrive']) {
    let bytes,offline=true,attempts=0;
    const provider={status:()=>({state:'connected'}),async replica(){
      if (offline) throw Error('offline');
      return {key,id:'item',time:new Date(Date.now()+1000).toISOString(),bytes,write:async value=>{
        if (!attempts++) throw Error('lost');
        bytes=value;return 'item';
      }};
    }};
    const f=fixture([provider]);
    await f.allowance.reservePlan([output('first')],'screenshot');
    await f.allowance.finish({id:'first',state:'complete'});
    assert.equal(f.state().provisional,true);
    offline=false;
    for(let i=0;i<4;i++) await f.allowance.schedule();
    assert.equal(createStoryRegistry().decode(bytes).record.pools[pool].remaining,9);
    offline=true;
    const second=fixture([provider]);
    await second.allowance.reservePlan([output('other')],'screenshot');
    await second.allowance.finish({id:'other',state:'complete'});
    offline=false;
    for(let i=0;i<3;i++) await second.allowance.schedule();
    assert.equal(second.state().record.pools[pool].remaining,8);
    assert.equal(second.state().provisional,false);
  }
});
test('old zero cannot override renewal, late proof settles only old period',()=>{
  const time='2026-01-31T13:00:00.000Z';
  const s={record:createEnrollment('local',time),history:[]};
  admit(s,[output('last')],'screenshot',time);
  const old=createEnrollment('remote',time);
  old.pools[pool].remaining=0;
  merge(s,old,'2026-02-28T13:00:00.000Z');
  applyProof(s,{id:'last',state:'complete'});
  assert.equal(s.history.length,0);
  for (const k of POOLS) assert.equal(available(s.record,k),10);
});
test('unrelated names and duplicate Drive candidates never receive writes or downloads',async()=>{
  const headers={date:new Date().toUTCString()};
  for(const files of [[{id:'other'}],[{},{}]]) {
    let calls=0;
    await assert.rejects(driveReplica('g','parent',async()=>{calls++;return Response.json({files},{headers})}));
    assert.equal(calls,1);
  }
  await assert.rejects(graphReplica('o','parent','d','app',async()=>Response.json({name:'rdata.json',file:{}},{headers})),/UNVERIFIED/);
});

test('IndexedDB admissions survive reopen and serialize across separate callers',async()=>{
  const {IDBFactory}=await import('fake-indexeddb');
  globalThis.indexedDB = new IDBFactory();
  const opts={access:async()=>'free',storage:{get:async()=>({})},providers:[],notify(){}};
  const a=controller(opts), b=controller(opts);
  const decisions=await Promise.all(Array.from({length:16},(_,i)=>
    (i%2?a:b).reservePlan([output('id'+i)],'screenshot')));
  assert.equal(decisions.filter(d=>Object.values(d)[0]==='RESERVED').length,10);
  assert.deepEqual((await controller(opts).snapshot()).pools[pool],{available:0,pending:10});
});

test('paid activation interrupts sync before a write and preserves pending evidence',async()=>{
  let paid=false, release, entered;
  const inside=new Promise(ok=>{entered=ok});
  const wait=new Promise(ok=>{release=ok});
  let writes=0;
  const f=fixture([{status:()=>({state:'connected'}),async replica(){
    entered();
    await wait;
    return {key:'google',time:new Date().toISOString(),write:async()=>{writes++}};
  }}],async()=>paid?'paid':'free');
  await f.allowance.reservePlan([output('inflight')],'screenshot');
  await inside;
  paid=true;
  assert.equal(await f.allowance.reservePlan([output('paid')],'screenshot'),null);
  release();
  await f.allowance.schedule();
  assert.equal(writes,0);
  assert.deepEqual(f.state().record.pools[pool].pending,['inflight']);
  paid=false;
  await f.allowance.finish({id:'inflight',state:'complete'});
  assert.equal(f.state().record.pools[pool].remaining,9);
});

test('terminal transition zeros the known period once without changing the renewal anchor',async()=>{
  const {applyTransition}=await import('../src/rdata/controller.mjs');
  const time='2026-01-31T00:00:00.000Z';
  const state={record:createEnrollment('known',time),history:[]};
  const proof={kind:'zero',checkedAt:Date.parse(time)/1000+5};
  applyTransition(state,proof);
  applyTransition(state,proof);
  assert.equal(state.record.revision,1);
  assert.ok(POOLS.every(k=>available(state.record,k)===0));
  merge(state,structuredClone(state.record),state.record.nextReset);
  applyTransition(state,proof);
  assert.ok(POOLS.every(k=>available(state.record,k)===10));
});

test('recovery after verified removal preserves the internal ledger and does not recreate the file',async()=>{
  let removed=false,writes=0;
  const now=new Date().toISOString();
  const r=createEnrollment('known',now);
  r.pools[pool].remaining=3;
  const f=fixture([{status:()=>({state:'connected'}),replica:async()=>({
    key:'google',id:'file',bytes:removed?undefined:createStoryRegistry().encode(r),time:now,
    write:async()=>{writes++;return 'file'}
  })}]);
  await f.allowance.schedule();
  const prior=writes;
  removed=true;
  await f.allowance.schedule();
  assert.equal(f.state().record.pools[pool].remaining,3);
  assert.equal(prior,writes);
});

test('Free completion after activation survives journal eviction and restart exactly once',async()=>{
  let paid=false, state;
  const values={};
  const storage={
    async get(key){return structuredClone({[key]:values[key]})},
    async set(rows){Object.assign(values,structuredClone(rows))}
  };
  const options={providers:[],storage,access:async()=>paid?'paid':'free',notify(){},
    async commit(fn){
      assert.equal(paid,false);
      const result=fn(structuredClone(state));
      state=structuredClone(result.state);
      return result;
    }};
  const allowance=controller(options);
  const dropbox={async publish(o,bytes,checkpoint){
    await checkpoint({providerStage:'submitted'});
    await allowance.schedule();
    paid=true;
    return {objectId:'verified'};
  }};
  const ops=createOperations(storage,{}, {extensionId:'test',allowance,dropbox});
  const run=()=>ops.run('screenshot',1,async()=>({data,name:'file.png',claims:[[]],targets:[target('dropbox')]}));
  const first=(await run()).outputs[0];
  assert.equal(first.state,'complete');
  assert.deepEqual(state.record.pools[pool].pending,[first.id]);
  for(let i=0;i<105;i++) assert.equal((await run()).outputs[0].state,'complete');
  assert.deepEqual(values['redown-mini.outstanding-free.v1'],{[first.id]:'complete'});
  assert.equal(values['redown-mini.operations.v1'].length,100);
  assert.ok(!JSON.stringify(values['redown-mini.operations.v1']).includes(first.id));
  paid=false;
  await controller(options).schedule();
  await controller(options).schedule();
  assert.deepEqual(values['redown-mini.outstanding-free.v1'],{});
  assert.deepEqual(state.record.pools[pool].confirmed,[first.id]);
  assert.equal(state.record.pools[pool].remaining,9);
  assert.deepEqual(state.record.pools[pool].pending,[]);
});

test('alternate story and plain clients, interrupt migration and preserve invalid records',async()=>{
  const old=createStoryRegistry();
  const anchor=new Date(Date.now()-10000).toISOString();
  const state={record:createEnrollment('mixed',anchor)};
  admit(state,[output('done'),output('held')],'screenshot',anchor);
  state.history=[];
  applyProof(state,{id:'done',state:'complete'});
  let bytes=old.encode(state.record),writes=0;
  const provider={status:()=>({state:'connected'}),async replica(){
    return {key:'google',id:'file',bytes,time:new Date().toISOString(),async write(next){
      if (++writes===1) throw Error('interrupted');
      bytes=next;
      return 'file';
    }};
  }};
  const f=fixture([provider]);
  await f.allowance.schedule();
  assert.equal(writes,1);
  for(let i=0;i<3;i++){
    await f.allowance.schedule();
    assert.equal(JSON.parse(new TextDecoder().decode(bytes)).format,'redown-rdata');
    const record=old.decode(bytes).record;
    assert.deepEqual(record.pools[pool],state.record.pools[pool]);
    assert.equal(record.anchor,anchor);
    assert.equal(record.enrollment,'mixed');
    const before=writes;
    await f.allowance.schedule();
    assert.equal(writes,before);
    bytes=old.encode(record);
  }
  for(const bad of ['{}','{"format":"redown-rdata","schema_version":42}','{']){
    bytes=new TextEncoder().encode(bad);
    const before=writes;
    await f.allowance.schedule();
    assert.equal(writes,before);
  }
});

test('activation during an already submitted migration fences readback until Free returns',async()=>{
  const codec=createStoryRegistry();
  const anchor=new Date(Date.now()-10000).toISOString();
  const state={record:createEnrollment('upgrade',anchor),history:[]};
  admit(state,[output('before')],'screenshot',anchor);
  applyProof(state,{id:'before',state:'complete'});
  let bytes=codec.encode(state.record),paid=false,reads=0,writes=0;
  const started=Promise.withResolvers(), resume=Promise.withResolvers();
  const provider={status:()=>({state:'connected'}),async replica(){
    assert.equal(paid,false);
    reads++;
    return {id:'item',key:'google',time:new Date().toISOString(),bytes,async write(next){
      assert.equal(paid,false);
      writes++;
      started.resolve();
      await resume.promise;
      bytes=next;
      return 'item';
    }};
  }};
  const f=fixture([provider],async()=>paid?'paid':'free');
  const sync=f.allowance.schedule();
  await started.promise;
  paid=true;
  assert.equal(await f.allowance.reservePlan([output('after')],'screenshot'),null);
  resume.resolve();
  await sync;
  await f.allowance.schedule();
  assert.deepEqual([reads,writes],[1,1]);
  paid=false;
  await f.allowance.schedule();
  assert.deepEqual([reads,writes],[2,1]);
  assert.deepEqual(codec.decode(bytes).record.pools[pool],state.record.pools[pool]);
});
