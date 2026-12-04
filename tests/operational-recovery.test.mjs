import assert from 'node:assert/strict';
import test from 'node:test';
import {IDBFactory} from 'fake-indexeddb';
import {createCurrentStore} from '../src/persistence/current-store.mjs';
import {createOperationalRecovery} from '../src/persistence/operational-recovery.mjs';
import {createEngineApi} from '../src/api/service.mjs';
import {createPermissions} from '../src/api/permissions.mjs';
import {createAgentGateway} from '../src/api/gateway.mjs';
import {createBreadcrumbs} from '../src/glaciaring/breadcrumbs.mjs';
import {recoveryManifest} from '../src/persistence/recovery-manifest.mjs';
import {createScreenshotRules,parseScreenshotManifest} from '../src/screenshot/rules.mjs';

const methods=['getEngineHealth','recoverOperations'];
const request=(method,params={})=>({version:'3+1.1',method,params});
const deferred=()=>Promise.withResolvers();
const failure=code=>Object.assign(Error(code),{code});
async function fixture({reconcile,services={},deadline,blockRead=false,blockRecorder=false}={}){
 const indexedDB=new IDBFactory();
 let unavailable=blockRead,stored;
 const current=createCurrentStore({indexedDB,readEstablishment:async()=>{
  if(unavailable)throw failure('STORAGE_UNAVAILABLE');
  return {established:true,nativeGeneration:583,nativeRevision:22};
 }});
 const permissions=createPermissions();
 const recorder=createBreadcrumbs({read:async()=>stored,write:value=>{
  if(blockRecorder)throw failure('STORAGE_UNAVAILABLE');
  stored=value;
 }});
 const recovery=createOperationalRecovery({current,services,deadline,recorder,
  reconcile:reconcile??(async({signal})=>{
   const {generation}=await current.read({signal});
   await current.acknowledgeGeneration(generation.desired,{signal});
   return {state:'completed',appliedGeneration:generation.desired};
  })
 });
 let providerCalls=0;
 const unexpected=()=>{providerCalls++;throw Error('Unexpected provider dependency');};
 const api=createEngineApi({current,engine:{},operationalRecovery:recovery,getInventory:unexpected,
  oauth:new Proxy({},{get:unexpected}),readState:unexpected,
  authorize:input=>input.actor==='gui'||permissions.authorize(input),confirm:input=>input.actor==='gui'||permissions.confirm(input)});
 const gateway=createAgentGateway({api});
 const grant={actor:'test-owner',methods,allConfiguration:true,accounts:['authorized-test-account'],expiresAt:Date.now()+60000};
 const handle=gateway.grant(grant);
 permissions.issue(grant);
 const gui=(method,params)=>api.invoke(request(method,params),'gui');
 const agent=(method,params)=>gateway.request(handle,request(method,params),grant.actor);
 const inspect=async()=> (await gui('getEngineHealth',{view:'recovery'})).data;
 const parameters=async()=>({previewToken:(await inspect()).previewToken,idempotencyKey:crypto.randomUUID(),replace:true});
 return {indexedDB,current,recorder,inspect,parameters,gui,agent,api,allow:params=>permissions.approve(grant.actor,'recoverOperations',params),
  unblock:()=>{unavailable=false;},providerCalls:()=>providerCalls};
}

test('trusted recovery inspects established missing storage read only and requires scoped authority and one-operation confirmation',async()=>{
 const f=await fixture();
 const preview=await f.inspect();
 assert.equal(preview.eligibility,'confirmation-required');
 assert.deepEqual(await f.indexedDB.databases(),[]);
 const params=await f.parameters();
 assert.equal((await f.api.invoke(request('recoverOperations',params),'unknown')).code,'PERMISSION_DENIED');
 assert.equal((await f.agent('recoverOperations',params)).code,'CONFIRMATION_REQUIRED');
 assert.deepEqual(await f.indexedDB.databases(),[]);
 assert.equal((await f.gui('recoverOperations',{...params,replace:undefined})).code,'INVALID_REQUEST');
 f.allow(params);
 const outcome=await f.agent('recoverOperations',params);
 assert.equal(outcome.state,'completed',JSON.stringify(outcome));
 assert.equal(outcome.data.providerCalls,0);
 assert.equal(f.providerCalls(),0);
 assert.equal(outcome.data.receiptEvidence,'recorder');
 assert.equal((await f.recorder.recoveryReceipts()).at(-1).operationId,outcome.data.operationId);
 const saved=await f.current.read();
 assert.equal(saved.configurationOrigin,'PACKAGED_LOCAL_RECOVERY');
 assert.equal(saved.product.localRouting,true);
 assert.equal(saved.product.revision,23);
 assert.deepEqual(saved.generation,{desired:584,applied:584});
 assert.equal((await f.agent('recoverOperations',params)).data.replayed,true);
 await f.current.close();
});

test('committed recovery retains a partial outcome and retries without replacing CURRENT or replaying a transfer',async()=>{
 let nativeFail=true,attempts=0;
 const f=await fixture({reconcile:async({signal})=>{
  attempts++;
  if(nativeFail)return {state:'partial',code:'CHROME_ACK_TIMEOUT'};
  const {generation}=await f.current.read({signal});
  await f.current.acknowledgeGeneration(generation.desired,{signal});
  return {state:'completed',appliedGeneration:generation.desired};
 }});
 const first=await f.gui('recoverOperations',await f.parameters());
 assert.equal(first.state,'partial',JSON.stringify(first));
 assert.equal(first.data.configurationCommit,'confirmed');
 assert.equal(first.data.components.native.state,'blocked');
 assert.equal(first.data.saveVerification,'not-run');
 const saved=await f.current.read();
 assert.equal(saved.operationalRecoveryPending,true);
 const preview=await f.inspect();
 assert.equal(preview.retryPending,true);
 assert.equal(preview.eligibility,'ready');
 nativeFail=false;
 const second=await f.gui('recoverOperations',{previewToken:preview.previewToken,idempotencyKey:'finish-ack'});
 assert.equal(second.state,'completed',JSON.stringify(second));
 assert.equal(attempts,2);
 assert.equal((await f.current.read()).product.revision,saved.product.revision);
 assert.equal((await f.current.read()).operationalRecoveryPending,undefined);
 assert.equal(f.providerCalls(),0);
 await f.current.close();
});

test('read failure is blocked, later recovery succeeds on the same owners even if the recorder cannot persist',async()=>{
 const f=await fixture({blockRead:true,blockRecorder:true});
 assert.equal((await f.inspect()).eligibility,'blocked');
 const result=await f.gui('recoverOperations',{previewToken:'unavailable',idempotencyKey:'blocked'});
 assert.equal(result.state,'blocked');
 assert.equal(result.code,'RECOVERY_STORAGE_UNAVAILABLE');
 assert.deepEqual(await f.indexedDB.databases(),[]);
 f.unblock();
 const ready=await f.gui('recoverOperations',await f.parameters());
 assert.equal(ready.state,'completed',JSON.stringify(ready));
 assert.equal(ready.data.receiptEvidence,'response-only');
 assert.equal((await f.inspect()).receipt.operationId,ready.data.operationId);
 await f.current.close();
});

test('GUI and trusted API share one gate and an expired component cannot write after a retry',async()=>{
 const started=deferred(),release=deferred(),late=deferred();
 let executions=0,writes=0;
 const f=await fixture({deadline:{storage:100,native:100,receipt:100},services:{screenshot:async({signal})=>{
  executions++;
  if(executions===1){
   started.resolve();
   await release.promise;
   late.resolve(signal.aborted);
  }
  signal.throwIfAborted();
  writes++;
 }}});
 const params=await f.parameters();
 const pending=f.gui('recoverOperations',params);
 await started.promise;
 const concurrent=await f.agent('recoverOperations',{...params,idempotencyKey:'concurrent'});
 assert.equal(concurrent.code,'RECOVERY_IN_PROGRESS');
 const interrupted=await pending;
 assert.equal(interrupted.state,'partial');
 assert.equal(interrupted.data.components.screenshot.code,'RECOVERY_STORAGE_UNAVAILABLE');
 assert.equal((await f.gui('recoverOperations',await f.parameters())).state,'completed');
 release.resolve();
 assert.equal(await late.promise,true);
 assert.equal(writes,1);
 await f.current.close();
});

test('packaged screenshot default validates, replaces old remote rules and fences late provider onboarding',async()=>{
 const data={};
 let providerCalls=0;
 const rules=createScreenshotRules({storage:{get:async()=>data,set:async patch=>Object.assign(data,patch)},
  authorizeTarget:()=>{providerCalls++;throw Error('Unexpected provider dependency');}});
 const target={provider:'google',accountId:'fixture',location:'redown-folder'};
 await rules.change('reserve-default',{target});
 const signal=new AbortController().signal;
 const repaired=await rules.restoreLocalManifest(recoveryManifest.screenshot,signal);
 assert.equal(repaired.defaultRuleId,repaired.rules[0].ruleId);
 assert.deepEqual(repaired.rules[0].destinations,[{provider:'local'}]);
 assert.equal(repaired.pendingDefault,undefined);
 assert.deepEqual(await rules.change('prove-default',{target,current:()=>true}),repaired);
 assert.deepEqual(await rules.restoreLocalManifest(recoveryManifest.screenshot,signal),repaired);
 assert.equal(providerCalls,0);
 assert.equal(parseScreenshotManifest(recoveryManifest.screenshot).defaultHandled,true);
});

async function loseMode(f,completeJournal){
 const prior=createCurrentStore({indexedDB:f.indexedDB});
 const virgin=await prior.read();
 await prior.commitProduct({...virgin,product:{...virgin.product,theme:'light',view:'details',autoOpenAttention:false},
  expectedRevision:0,idempotencyKey:'saved-settings',fingerprint:'fixture-settings'});
 await prior.setDesiredGeneration(27,{expectedGeneration:0});
 const state=await prior.read();
 await prior.close();
 const open=f.indexedDB.open('click2cloud-current-v1');
 const db=await new Promise((resolve,reject)=>{
  open.onsuccess=()=>resolve(open.result);
  open.onerror=()=>reject(open.error);
 });
 const tx=db.transaction(['state','journal'],'readwrite');
 tx.objectStore('state').delete('mode:nested');
 if(!completeJournal){
  tx.objectStore('journal').clear();
  tx.objectStore('state').delete('journalMeta');
 }
 await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
 db.close();
 return state;
}

test('partial loss keeps verified settings and invalidates configuration writes based on the lost revision',async()=>{
 const f=await fixture();
 const prior=await loseMode(f,false);
 const preview=await f.inspect();
 assert.equal(preview.eligibility,'confirmation-required');
 const reset=await f.gui('recoverOperations',await f.parameters());
 assert.equal(reset.state,'completed',JSON.stringify(reset));
 const current=await f.current.read();
 assert.equal(current.product.theme,'dark');
 assert.equal(current.product.view,'details');
 assert.equal(current.product.autoOpenAttention,false);
 await assert.rejects(f.current.commitProduct({...prior,expectedRevision:prior.product.revision,
  idempotencyKey:'delayed-save',fingerprint:'stale'}),{code:'REVISION_CONFLICT'});
 assert.deepEqual(await f.current.read(),current);
 await f.current.close();
});

test('matching complete local journal restores the original preferences through normal validation',async()=>{
 const f=await fixture();
 const before=await loseMode(f,true);
 const preview=await f.inspect();
 assert.equal(preview.mode,'VERIFIED_RECOVERY');
 assert.equal(preview.eligibility,'ready');
 const result=await f.gui('recoverOperations',{previewToken:preview.previewToken,idempotencyKey:'verified-recovery'});
 assert.equal(result.state,'completed',JSON.stringify(result));
 const after=await f.current.read();
 assert.deepEqual({...after.product,revision:before.product.revision},before.product);
 assert(after.product.revision>before.product.revision);
 for(const [mode,config] of Object.entries(before.configs)){
  assert.deepEqual({...after.configs[mode],revision:config.revision},config);
  assert(after.configs[mode].revision>config.revision);
 }
 assert.equal(after.configurationOrigin,'VERIFIED_RECOVERY');
 assert(after.generation.applied>before.generation.desired);
 await f.current.close();
});
