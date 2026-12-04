import {sameJSON} from '../core/json-value.mjs';
import {REASON_CODES,CRITICAL_BOUNDARIES} from './catalog.mjs';
const stages=new Set(CRITICAL_BOUNDARIES.map(r=>r.stage)),codes=new Set(REASON_CODES),outcomes=new Set(['failed','blocked','uncertain','partial','interrupted']);
const n=x=>Number.isSafeInteger(x)&&x>=0?x:0;
// Severity-triggered, bounded, asynchronous. No config, account or route copies.
export function createBreadcrumbs({read,write,clock=Date.now,epoch=1,build,capacity=32,retentionMs=604800000,delayMs=250}={}){
 if(!Number.isInteger(capacity)||capacity<1||capacity>128||!Number.isFinite(retentionMs)||retentionMs<1||retentionMs>604800000)throw TypeError('Invalid breadcrumb budget');
 let pending=[],pendingRecovery=null,timer,flushing=null,dropped=0,writeFailures=0,coalesced=0;const seen=new Set();
 const safe=e=>e&&stages.has(e.stage)&&codes.has(e.code)&&(outcomes.has(e.outcome)||e.stage==='lifecycle'&&e.outcome==='ok')?{stage:e.stage,code:e.code,outcome:e.outcome,operationId:n(e.operationId),generation:n(e.generation),revision:n(e.revision),epoch:n(e.epoch??epoch),build:/^[a-f0-9]{7,40}$/.test(e.build??build??'')?(e.build??build):null,schemaVersion:1,at:n(e.at??clock())}:null;
 async function inspect(){try{const raw=await read();if(raw!==undefined&&(!raw||raw.version!==1||Object.keys(raw).some(k=>!['version','events','dropped','recoveryReceipts'].includes(k))))return {events:[],coverage:'UNOBSERVED',dropped,writeFailures,code:'BREADCRUMB_STORAGE_UNAVAILABLE',reason:'UNSUPPORTED_DIAGNOSTIC_SCHEMA_PRESERVED'};const rows=Array.isArray(raw?.events)?raw.events:[],events=rows.slice(-capacity).map(safe).filter(Boolean).filter(e=>clock()-e.at>=0&&clock()-e.at<=retentionMs).slice(-capacity);return {events,recoveryReceipts:Array.isArray(raw?.recoveryReceipts)?raw.recoveryReceipts.slice(-8).map(safeRecovery).filter(Boolean):[],coverage:events.length?'PARTIAL':'UNOBSERVED',coalesced,pending:pending.length,flushing:!!flushing,storedDropped:n(raw?.dropped),dropped:dropped+n(raw?.dropped),expiredOrOmitted:rows.length-events.length,writeFailures,originalCause:'UNKNOWN',retentionMs,capacity};}catch{return {events:[],coverage:'UNOBSERVED',dropped,writeFailures,code:'BREADCRUMB_STORAGE_UNAVAILABLE'};}}
 async function flush(){clearTimeout(timer);timer=null;if(flushing)return flushing;if(!pending.length&&!pendingRecovery)return false;const batch=pending,localDropped=dropped,recovery=pendingRecovery;pending=[];pendingRecovery=null;dropped=0;flushing=(async()=>{try{const old=await inspect();if(old.code)throw Error('BREADCRUMB_READBACK_UNCONFIRMED');const events=[...old.events,...batch];const recoveryReceipts=[...old.recoveryReceipts,...(recovery?[recovery]:[])].slice(-8);const payload={version:1,events:events.slice(-capacity),dropped:n(old.storedDropped)+localDropped+Math.max(0,events.length-capacity),...(recoveryReceipts.length?{recoveryReceipts}:{})};await write(payload);const confirmed=await read();if(!sameJSON(confirmed,payload))throw Error('BREADCRUMB_READBACK_UNCONFIRMED');return true;}catch{writeFailures++;dropped+=localDropped+batch.length;return false;}})();try{return await flushing;}finally{flushing=null;if(pending.length||pendingRecovery)timer=setTimeout(()=>void flush(),delayMs);}}
 function enqueue(event){try{const e=safe(event);if(!e)return;const key=e.stage+':'+e.code+':'+e.generation;if(seen.has(key)){coalesced++;return;}if(seen.size>=128){dropped++;return;}seen.add(key);if(pending.length>=capacity){pending.shift();dropped++;}pending.push(e);if(!timer&&!flushing)timer=setTimeout(()=>void flush(),delayMs);}catch{dropped++;}}
 function safeRecovery(receipt){
  if(!/^[a-f0-9-]{36}$/.test(receipt?.operationId??'')||!codes.has(receipt.code)||
   !['gui','trusted-local'].includes(receipt.trigger)||!['completed','partial','blocked','failed'].includes(receipt.state))return null;
  const components={};
  for(const key of ['current','screenshot','appearance','history','queue','downloads','native','finalize']){
   const part=receipt.components?.[key];
   if(['ready','blocked'].includes(part?.state))components[key]={state:part.state,...(codes.has(part.code)?{code:part.code}:{})};
  }
  return {operationId:receipt.operationId,traceId:n(receipt.traceId),trigger:receipt.trigger,code:receipt.code,
   state:receipt.state,retryable:receipt.retryable===true,components,
   configurationCommit:['unconfirmed','confirmed','intact'].includes(receipt.configurationCommit)?receipt.configurationCommit:'not-attempted',
   nativeAcknowledgement:n(receipt.nativeAcknowledgement)||null,providerCalls:0,saveVerification:'not-run',receiptEvidence:'recorder',
   ...(codes.has(receipt.condition)?{condition:receipt.condition}:{}),...(codes.has(receipt.mode)?{mode:receipt.mode}:{}),
   ...(receipt.manifestVersion!==undefined?{manifestVersion:n(receipt.manifestVersion)||null}:{}),
   ...(receipt.revision!==undefined?{revision:n(receipt.revision)}:{}),durationMs:n(receipt.durationMs)};
 }
 async function recordRecovery(receipt){
  const safeReceipt=safeRecovery(receipt);
  if(!safeReceipt)return false;
  pendingRecovery=safeReceipt;
  if(flushing)await flushing;
  const saved=await flush();
  return saved===true;
 }
 return Object.freeze({enqueue,inspect,flush,recordRecovery,recoveryReceipts:async()=>(await inspect()).recoveryReceipts??[]});
}
