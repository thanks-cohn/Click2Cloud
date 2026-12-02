import {canonicalSource,validateIntent} from '../../right2cloud-module/src/common.mjs';
import {sourceURL} from '../cloudflare/public-address.mjs';
import {remoteDestination} from '../cloudflare/wire.mjs';
import {targetKey} from '../core/menu-identity.mjs';

const preflightDelays=[250,750,2000];
const maxAttempts=5;
const wakeMs=30_000;
const retentionMs=5*60_000;
const temporary=new Set([
 'CLOUDFLARE_PREPARING','RESOURCE_BUSY','SERVICE_UNAVAILABLE','TRANSIENT_API_FAILURE','TRANSPORT_UNAVAILABLE',
 'RESPONSE_INVALID','CLOUDFLARE_RESPONSE_INVALID','WORKER_UNAVAILABLE','WORKER_ENDPOINT_MISSING','BUCKET_CREATE_UNCONFIRMED',
 'READINESS_UNVERIFIED','READINESS_WRITE_UNVERIFIED','READINESS_RECONCILE_REQUIRED','SETUP_PROBE_REQUIRES_INSPECTION',
 'SETUP_COMPLETION_PENDING','SETUP_IN_PROGRESS','NATIVE_APPLY_INCOMPLETE','WORKER_NOT_READY'
]);
const typedCode=(error,fallback)=>/^[A-Z][A-Z0-9_]{1,79}$/.test(error?.code??'')?error.code:fallback;

function pause(ms,signal){
 return new Promise(resolve=>{
  const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};
  const timer=setTimeout(finish,ms);
  if(signal.aborted)finish();else signal.addEventListener('abort',finish,{once:true});
 });
}

// The existing transport owns save, claim and verification. CURRENT retains
// a bounded private continuation only while the original operation can benefit.
export function createCloudflareSaveContinuity({current,oauth,transport,prepare,authorizeRoute,armWake,record,readPlan,clock=Date.now}){
 const running=new Map();
 async function finish(job,result){
  await record({...result,destination:remoteDestination(job.target),operationId:job.operationId,
   historyContext:job.historyContext,attemptedFilename:job.filename,saveMode:job.saveMode});
  await current.advanceCloudflareSave(job.operationId,['preparing','submitted','cancelled']);
  return result;
 }
 async function attempt(job,input,cancellation){
  const {operationId,target}=job;
  const signal=input?.signal?AbortSignal.any([input.signal,cancellation]):cancellation;
  const outcome=(state,code,details)=>({state,code,operationId,destination:remoteDestination(target),...details});
  const auth=await oauth.authority().catch(error=>({error}));
  if(job.stage==='cancelled')return finish(job,outcome('cancelled','SAVE_CANCELLED'));
  if(auth.error){
   if(temporary.has(auth.error.code)&&job.at+retentionMs>clock())return outcome('pending','CLOUDFLARE_PREPARING');
   return finish(job,outcome(job.stage==='submitted'?'uncertain':'blocked',typedCode(auth.error,'AUTH_REQUIRED'),
    job.stage==='submitted'?{remotePending:true}:{}));
  }
  if(auth.sessionId!==job.sessionId||!auth.accounts.some(account=>account.id===target.accountId))
   return finish(job,outcome(job.stage==='submitted'?'uncertain':'blocked','AUTHORIZATION_REVOKED',
    job.stage==='submitted'?{remotePending:true}:{}));
  const authorize=async()=>!signal.aborted&&(await oauth.authority()).sessionId===job.sessionId&&
   (input?await input.authorize():await authorizeRoute(job));
  if(job.stage==='submitted'){
   // The request may have reached the Worker. Use the same deployment and
   // read-only claims/HEAD reconciliation. Never send another publication.
   if((await readPlan(target))?.url!==job.worker)
    return finish(job,outcome('uncertain','REMOTE_WORKER_CHANGED',{remotePending:true}));
   let result;
   try{result=await transport.inspectOperation(target,operationId,{expectedSession:job.sessionId});}
   catch(error){result=outcome('uncertain',typedCode(error,'TRANSPORT_UNAVAILABLE'));}
   if(result.operationId===operationId&&['verified','failed','cancelled','blocked'].includes(result.state))return finish(job,result);
   if(job.at+retentionMs<=clock())return finish(job,{...result,state:'uncertain',remotePending:true});
   return outcome('pending','REMOTE_RECONCILIATION_PENDING');
  }
  if(job.at+retentionMs<=clock()||job.attempt>=maxAttempts)
   return finish(job,outcome('failed','CLOUDFLARE_PREPARATION_EXHAUSTED',{cause:job.lastCode,stage:'worker-readiness'}));
  if(signal.aborted)return finish(job,outcome('cancelled','SAVE_CANCELLED'));
  // On activation the menu is reconciled before a saved intent is replayed.
  // A temporarily unavailable ACK must never authorize a different route.
  try {
   if(!await authorize())return finish(job,outcome('blocked','AUTHORIZATION_REVOKED'));
  }catch(error){
   const code=typedCode(error,'AUTHORIZATION_REVOKED');
   if(!temporary.has(code))return finish(job,outcome('blocked',code));
   await current.advanceCloudflareSave(operationId,['preparing'],{attempt:job.attempt+1,nextAt:clock()+wakeMs,lastCode:code});
   return outcome('pending','CLOUDFLARE_PREPARING');
  }
  const active=await current.advanceCloudflareSave(operationId,['preparing'],{attempt:job.attempt+1,nextAt:clock()+wakeMs});
  if(!active)return outcome('cancelled','SAVE_CANCELLED');
  let transientCode,submissionMarked=false;
  const result=await transport.save({
   ...input,operationId,target,saveMode:job.saveMode,source:{...job.source,historyContext:job.historyContext},provenance:job.provenance,signal,authorize,
   prepare:async(exact,options)=>{
    for(let count=0;;count++){
     if(signal.aborted||!await authorize())return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
     let readiness;
     try{readiness=await prepare(exact,{...options,expectedSession:job.sessionId},job);}
     catch(error){readiness={state:'blocked',code:typedCode(error,'WORKER_RECOVERY_FAILED')};}
     if(readiness.state==='completed'||!temporary.has(readiness.code))return readiness;
     transientCode=readiness.code;
     if(count===preflightDelays.length)return {state:'pending',code:'CLOUDFLARE_PREPARING'};
     await pause(preflightDelays[count],signal);
    }
   },
   beforeDispatch:async capability=>{
    if(capability.sessionId!==job.sessionId||!await authorize())throw Object.assign(Error(),{code:'AUTHORIZATION_REVOKED'});
    // Drop the signed source URL as soon as a remote request could exist.
    const marked=await current.advanceCloudflareSave(operationId,['preparing'],{stage:'submitted',source:null,worker:capability.url});
    if(!marked)throw Object.assign(Error(),{code:'SAVE_CANCELLED'});
    submissionMarked=true;
   }
  });
  if(signal.aborted&&!result.remotePending&&result.state!=='verified')
   return finish(job,outcome('cancelled','SAVE_CANCELLED'));
  if(result.state==='pending'||result.code==='RESOURCE_BUSY'&&!submissionMarked){
   await current.advanceCloudflareSave(operationId,['preparing'],{lastCode:transientCode??result.code});
   await armWake().catch(()=>{});
   return result;
  }
  if(result.remotePending||result.code==='RECONCILE_READ_ONLY'||result.code==='COMPLETION_PENDING'){
   await armWake().catch(()=>{});
   return result;
  }
  // A pre-dispatch failure can already have a receipt. Recording is idempotent
  // and the regular transport remains the success authority.
  const durable=await current.readRemoteResult(operationId);
  if(!durable||durable.state==='pending')return finish(job,result);
  await current.advanceCloudflareSave(operationId,['preparing','submitted','cancelled']);
  return result;
 }
 function run(job,input){
  const prior=running.get(job.operationId);
  if(prior)return prior.task;
  const controller=new AbortController();
  const task=attempt(job,input,controller.signal).finally(()=>running.delete(job.operationId));
  running.set(job.operationId,{controller,task});
  return task;
 }
 return Object.freeze({
  async save(input){
   const {target,operationId,provenance,source:original,keyClick}=input;
   const fail=code=>({state:'blocked',code,operationId,destination:remoteDestination(target)});
   try{
    const source=canonicalSource({...original,url:sourceURL(original?.url).href});
    validateIntent({source,destination:remoteDestination(target),operationId,provenance});
    if(!(provenance?.entryId||keyClick?.bindingId&&keyClick?.sessionId)||new TextEncoder().encode(JSON.stringify({operationId,source,destination:remoteDestination(target),provenance})).length>16_384)
     return fail('SOURCE_INVALID');
    const auth=await oauth.authority();
    if(!auth.sessionId||keyClick&&auth.sessionId!==keyClick.sessionId||!await input.authorize())return fail('AUTHORIZATION_REVOKED');
    await armWake();
    const job={operationId,target,source,provenance,sessionId:auth.sessionId,
     ...(original.historyContext?{historyContext:original.historyContext}:{}),
     filename:source.filename,...(keyClick?{keyClick,saveMode:'key-click'}:{
      saveMode:provenance.presentation?.placement==='quick'?'quick':provenance.mode})};
    await current.admitCloudflareSave(job);
    return await run({...job,stage:'preparing',attempt:0,at:clock()},input);
   }catch(error){return fail(typedCode(error,'CLOUDFLARE_SAVE_ADMISSION_FAILED'));}
  },
  async resume(){
   const jobs=await current.readCloudflareSaves();
   if(jobs.length)await armWake();
   await Promise.allSettled(jobs.filter(job=>!job.nextAt||job.nextAt<=clock()).map(job=>run(job)));
  },
  cancel,
  async cancelWaiting(){
   const jobs=await current.readCloudflareSaves();
   return Promise.all(jobs.filter(job=>job.stage==='preparing').map(cancel));
  }
 });
 async function cancel({target,operationId}){
  const jobs=await current.readCloudflareSaves().catch(()=>[]);
  const job=jobs.find(job=>job.operationId===operationId);
  if(!job||targetKey(job.target)!==targetKey(target))return transport.cancel(target,operationId);
  const cancelled=await current.advanceCloudflareSave(operationId,['preparing'],{stage:'cancelled',source:null,nextAt:0});
  if(!cancelled)return transport.cancel(target,operationId);
  running.get(operationId)?.controller.abort();
  await finish(cancelled,{state:'cancelled',code:'SAVE_CANCELLED',operationId});
  return {state:'cancelling',operationId};
 }
}
