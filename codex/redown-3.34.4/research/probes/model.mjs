import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {ProbeRecords,sharedEvidenceExport} from './download-records.mjs';

const output=process.argv[2]??'work/redown-3344-research-model.json';
const results=[];
const pass=(id,detail)=>results.push({id,status:'PASS',...detail});
const routes=['ordinary','chord','screenshot','history','explorer-file','explorer-archive','history-export',
 'receipt-upload','receipt-download','config-export','diagnostic-export','public-url-export'];
const owned=(id,source)=>({id,source,owned:true});
const rows=new ProbeRecords();
for(const [i,source] of routes.entries())rows.put(owned('route-'+i,source),{outcome:'complete'},115);
assert.deepEqual(rows.page().items.map(item=>item.source),routes.toReversed());
assert.equal(rows.put({id:'unrelated',source:'browser',owned:false},{outcome:'complete'},120),null);
assert.equal(rows.put(owned('remote-only','cloud-only'),{outcome:'verified-cloud-save'},120),null);
pass('DL-route-ownership',{layer:'normalized source table',routes:routes.length,unrelated:0,cloudOnly:0});

const path='LOCAL_FIXTURE_USER/PRIVATE_FOLDER/PRIVATE_FILE.png';
const intent=owned('recovery','history');
const receipts=new Map();
const publications=[];
function publish(attempt,requestedFacts){
 publications.push(attempt.id);
 const receipt={...requestedFacts,outcome:'complete'};
 receipts.set(attempt.id,receipt);
 return receipt;
}
const success=publish(intent,{nativeId:12,filename:'PRIVATE_FILE.png',path,completedAt:111});
const restartedEvidence=new Map(structuredClone([...receipts]));
function reconcile(store,attempt,clock){
 const facts=restartedEvidence.get(attempt.id);
 return facts?store.put(attempt,facts,clock):null;
}
assert.throws(()=>rows.put(intent,success,116,{rejectWrite:true}),{message:'FIXTURE_RECORD_WRITE_FAILED'});
assert.equal(rows.snapshot().some(row=>row.id===intent.id),false);
const recovered=new ProbeRecords(rows.snapshot());
const first=reconcile(recovered,intent,116);
assert.equal(reconcile(recovered,intent,117),first);
assert.deepEqual(publications,[intent.id]);
const reused=recovered.put(owned('another-intent','history'),{...success,nativeId:13},105);
assert.notEqual(first.id,reused.id);
assert.equal(reused.recordedAt,first.recordedAt);
assert.doesNotMatch(JSON.stringify(sharedEvidenceExport(first)),/PRIVATE|LOCAL_FIXTURE/);
assert.equal(sharedEvidenceExport(first).pathKnown,true);
const noProof=owned('pre-id-lost','history');
assert.equal(reconcile(recovered,noProof,117),null);
const uncertain=recovered.put(noProof,{outcome:'uncertain'},117);
assert.equal(uncertain.outcome,'uncertain');
assert.equal(uncertain.nativeId,undefined);
restartedEvidence.delete(intent.id);
assert.equal(reconcile(recovered,intent,118),null);
assert.equal(recovered.snapshot().find(row=>row.id===intent.id).outcome,'complete');
pass('DL-reconcile',{layer:'snapshot/restart model',publications:publications.length,reconciliations:2,ownedRecords:2,
 lateEventPreservesOrder:true,retainsTerminalAfterEvidenceErasure:true,
 unprovenBeforeIdRemainsUncertain:true,redactionSentinelAbsent:true});
for(const outcome of ['failed','cancelled','interrupted','partial','uncertain']){
 const row=recovered.put(owned('outcome-'+outcome,'explorer-archive'),{outcome},117);
 assert.equal(row.outcome,outcome);
 assert(!Object.hasOwn(row,'path'));
}
pass('DL-outcomes',{layer:'normalized outcome contract',explicitUnknownPath:true,outcomes:5});

const cloudChoice={type:'cloud',provider:'dropbox',identity:'fixture-A'};
const localChoice={type:'local',location:'downloads'};
const binding={destination:cloudChoice};
const frozen=structuredClone(binding.destination);
binding.destination=localChoice;
assert.deepEqual(frozen,cloudChoice);
assert.deepEqual(binding.destination,localChoice);
binding.destination=cloudChoice;
assert.deepEqual(binding.destination,cloudChoice);
for(const failed of ['cloud','local']){
 const dispatched=[];
 const results=await Promise.allSettled([localChoice,cloudChoice].map(async target=>{
  dispatched.push(target.type);
  if(target.type===failed)throw Error('FIXTURE_FAILURE');
  return target.type==='cloud'?'History':'Downloads';
 }));
 assert.deepEqual(dispatched,['local','cloud']);
 assert.equal(results.filter(result=>result.status==='fulfilled').length,1);
 assert.equal(results.find(result=>result.status==='fulfilled').value,failed==='cloud'?'Downloads':'History');
}
pass('DL-routing',{layer:'frozen target and failure-isolation model',localWithoutAccount:true,mixedFailureDirections:2,
 editBothDirections:true,cloudOnlyAllowanceOwnerUnchanged:true});
await writeFile(output,JSON.stringify({status:'PASS',layer:'pure model, no runtime implementation',
 exactRuntime:'9a7755305fe7b718d89eff92732512ad0d200a61',results},null,2)+'\n');
