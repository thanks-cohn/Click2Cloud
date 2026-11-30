import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {createCurrentStore} from '../src/persistence/current-store.mjs';
import {createCloudflareOnboarding} from '../src/cloudflare/onboarding.mjs';
import {createCloudflareSaveContinuity} from '../src/chrome/cloudflare-save-continuity.mjs';
import {createRemoteTransport} from '../src/cloudflare/transport.mjs';
import {applyConfigChanges} from '../src/api/config.mjs';
import {PROTOCOL,remoteDestination} from '../src/cloudflare/wire.mjs';

const accountId='continuity-fixture';
const target={provider:'cloudflare',accountId,connectionId:'cloudflare:'+accountId,bucketName:'redown',prefix:''};
const sessionId='controlled-oauth-session';
const authority=async()=>({sessionId,accounts:[{id:accountId}]});
const deferred=()=>{
 let resolve;
 const promise=new Promise(done=>{resolve=done;});
 return {resolve,promise};
};
const newStore=options=>createCurrentStore({dbName:'cloudflare-continuity-'+crypto.randomUUID(),...options});

test('the exact authorized setup survives loss of the wake between admission and scheduling',async t=>{
 const current=newStore();
 t.after(()=>current.close());
 const woken=[];
 const onboarding=createCloudflareOnboarding({current,oauth:{authority},onInitializationPending:async(...args)=>{
  woken.push(args);
  if(woken.length===1)throw Error('fixture: wake interrupted');
 }});
 await assert.rejects(onboarding.admitInitialization(),{code:'INITIALIZATION_WAKE_UNAVAILABLE'});
 const pending=await onboarding.pendingInitialization(accountId);
 assert.equal(pending.stage,'approved');
 assert.equal(pending.sessionId,sessionId);
 assert.deepEqual(pending.target,target);
 assert.deepEqual(await current.readSetupOperation('approval:'+accountId),{accountId,approved:true});
 assert.equal((await current.read()).product.defaultTarget,null);
 const recovered=await onboarding.admitInitialization({reuseApprovalOnly:true});
 assert.equal(recovered.operationId,pending.idempotencyKey);
 assert.deepEqual(woken,[woken[0],woken[0]]);
 assert.equal((await onboarding.initialize({accountId,expectedSetupId:'superseded',pendingOnly:true})).code,'NO_PENDING_SETUP');
 assert.equal((await onboarding.initialize({accountId,expectedSession:'revoked',pendingOnly:true})).code,'AUTHORIZATION_REVOKED');
});

test('approved candidate-era marker recovers in place, preserving unrelated choices and refusing a removed default',async t=>{
 const current=newStore();
 t.after(()=>current.close());
 const commit=async (changes,amend=()=>{})=>{
  const before=await current.read();
  const next=applyConfigChanges(before,changes);
  amend(next.product);
  await current.commitProduct({...next,expectedRevision:before.product.revision,idempotencyKey:crypto.randomUUID(),fingerprint:'fixture'});
 };
 await commit([{type:'createDestination',mode:'simple',target},{type:'makeDefault',target}],product=>{
  product.cloudflare.pending=[accountId];
  product.providerVisibility.dropbox=false;
 });
 await current.writeSetupOperation('approval:'+accountId,{accountId,approved:true});
 const before=await current.read();
 const onboarding=createCloudflareOnboarding({current,oauth:{authority}});
 const admitted=await onboarding.admitInitialization({reuseApprovalOnly:true});
 assert.equal(admitted.state,'pending');
 assert.deepEqual(await current.read(),before);
 const row=before.configs.simple.destinations[0];
 await commit([{type:'deleteDestinationConfig',mode:'simple',id:row.id}]);
 const removed=await current.read();
 assert.deepEqual(removed.product.cloudflare.removed,[accountId]);
 assert.equal((await onboarding.admitInitialization({reuseApprovalOnly:true})).code,'SAVED_DESTINATIONS_RETAINED');
 assert.equal(await onboarding.pendingInitialization(accountId),null);
 assert.deepEqual(await current.read(),removed);
});

function operation(){
 return {operationId:crypto.randomUUID(),target,authorize:async()=>true,
  source:{url:'https://public.example.org/file.txt',filename:'file.txt'},
  provenance:{schema:1,mode:'depth',entryId:'fixture-route',location:{provider:'cloudflare',bucket:'redown',directories:[]},menuPath:['Cloudflare','Save here']}};
}
function fixture(current,options={}){
 const publications=[],wakes=[];
 let now=Date.now();
 const transport={
  async save(input){
   const readiness=await input.prepare(target,{authorize:input.authorize,signal:input.signal});
   if(input.signal.aborted)return {state:'cancelled',code:'SAVE_CANCELLED'};
   if(readiness.state!=='completed')return readiness;
   await input.beforeDispatch({sessionId,url:'https://fixture.example.workers.dev'});
   publications.push(input.operationId);
   return {state:'verified',code:'R2_HEAD_VERSION_SIZE',operationId:input.operationId};
  },
  cancel:async()=>({state:'cancelling'}),
  ...options.transport
 };
 const start=prepare=>createCloudflareSaveContinuity({current,oauth:{authority},transport,prepare,
  authorizeRoute:async()=>true,armWake:async()=>wakes.push(now),record:value=>current.recordRemoteResult(value),
  readPlan:async()=>({url:'https://fixture.example.workers.dev'}),clock:()=>now});
 return {start,publications,wakes,advance:ms=>{now+=ms;}};
}

test('transient readiness preserves the original source and operation across a new background instance',async t=>{
 const current=newStore();
 t.after(()=>current.close());
 const f=fixture(current);
 const input=operation();
 let readinessCalls=0;
 const pending=await f.start(async()=>{readinessCalls++;return {state:'blocked',code:'TRANSPORT_UNAVAILABLE'};}).save(input);
 assert.equal(pending.state,'pending');
 assert.equal(readinessCalls,4);
 const admitted=(await current.readCloudflareSaves())[0];
 assert.equal(admitted.operationId,input.operationId);
 assert.deepEqual(admitted.source,input.source);
 assert.equal(admitted.attempt,1);
 assert.deepEqual(f.publications,[]);
 f.advance(31_000);
 const resumed=f.start(async()=>({state:'completed',code:'CLOUDFLARE_READY'}));
 await Promise.all([resumed.resume(),resumed.resume()]);
 assert.deepEqual(f.publications,[input.operationId]);
 assert.equal((await current.readRemoteResult(input.operationId)).state,'verified');
 assert.deepEqual(await current.readCloudflareSaves(),[]);
});

test('cancel before dispatch prevents one publication without stopping another save sharing preparation',async t=>{
 const current=newStore();
 t.after(()=>current.close());
 const f=fixture(current),held=deferred(),bothWaiting=deferred();
 let prepareCalls=0;
 const continuity=f.start(async()=>{if(++prepareCalls===2)bothWaiting.resolve();await held.promise;return {state:'completed'};});
 const a=operation(),b=operation();
 const first=continuity.save(a),second=continuity.save(b);
 try{
  await bothWaiting.promise;
  await continuity.cancel({target,operationId:a.operationId});
  assert.equal((await current.readRemoteResult(a.operationId)).state,'cancelled');
 }finally{held.resolve();}
 assert.equal((await first).state,'cancelled');
 assert.equal((await second).state,'verified');
 assert.deepEqual(f.publications,[b.operationId]);
});

test('ownership of an uncertain publication survives restart and uses inspection only',async t=>{
 const current=newStore();
 t.after(()=>current.close());
 const input=operation();
 let dispatched=0,inspections=0;
 const f=fixture(current,{transport:{
  async save(options){
   await options.beforeDispatch({sessionId,url:'https://fixture.example.workers.dev'});
   dispatched++;
   return {state:'uncertain',code:'RECONCILE_READ_ONLY',operationId:input.operationId};
  },
  async inspectOperation(actual,id,{expectedSession}){
   inspections++;
   assert.deepEqual(actual,target);
   assert.equal(id,input.operationId);
   assert.equal(expectedSession,sessionId);
   return {state:'verified',code:'R2_HEAD_VERSION_SIZE',operationId:id};
  }
 }});
 assert.equal((await f.start(async()=>({state:'completed'})).save(input)).state,'uncertain');
 assert.equal((await current.readCloudflareSaves())[0].source,null);
 f.advance(31_000);
 await f.start(async()=>assert.fail('read-only recovery asked for preparation')).resume();
 assert.equal(dispatched,1);
 assert.equal(inspections,1);
 assert.equal((await current.readRemoteResult(input.operationId)).state,'verified');
 assert.deepEqual(await current.readCloudflareSaves(),[]);
});

test('native save qualification accepts the proven Worker digest and gates unknown pre-integrity Workers',async()=>{
 const known='ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI';
 let codeDigest=known;
 const buildFeatures=()=>({state:'completed',protocol:PROTOCOL,codeDigest,destination:remoteDestination(target),
  storageBound:true,durableClaims:true,conditionalCreate:true});
 const transport=createRemoteTransport({oauth:{authority},requireCompleteSource:true,
  lookup:async()=>({state:'ready',accountId,bucketName:target.bucketName,protocol:PROTOCOL,
   url:'https://fixture.example.workers.dev',secret:'f'.repeat(64),codeDigest,verifiedTargets:{'':{codeDigest}}}),
  fetch:async()=>Response.json(buildFeatures())});
 assert.equal((await transport.status(target,{remoteSave:true})).state,'READY');
 codeDigest='unqualified-historical-worker';
 assert.equal((await transport.status(target,{remoteSave:true})).code,'WORKER_SOURCE_INTEGRITY_UPGRADE_REQUIRED');
 assert.equal((await transport.status(target)).state,'READY');
});

test('an exhausted preparation expires only that operation and a later authorized save can finish',async t=>{
 const current=newStore();
 t.after(()=>current.close());
 const f=fixture(current);
 const first=operation(),next=operation();
 const held=deferred(),entered=deferred();
 const original=f.start(async()=>{entered.resolve();await held.promise;return {state:'blocked',code:'TRANSPORT_UNAVAILABLE'};});
 const pending=original.save(first);
 await entered.promise;
 await current.advanceCloudflareSave(first.operationId,['preparing'],{attempt:5,lastCode:'TRANSPORT_UNAVAILABLE'});
 f.advance(31_000);
 const background=f.start(async()=>({state:'completed',code:'CLOUDFLARE_READY'}));
 await background.resume();
 assert.equal((await current.readRemoteResult(first.operationId)).code,'CLOUDFLARE_PREPARATION_EXHAUSTED');
 assert.equal((await background.save(next)).state,'verified');
 assert.deepEqual(f.publications,[next.operationId]);
 held.resolve();
 await pending;
});
