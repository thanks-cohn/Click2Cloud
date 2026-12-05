import {digest} from '../cloudflare/wire.mjs';
import {operationIdentity} from '../core/boundary-observation.mjs';
import {recoveryManifest} from './recovery-manifest.mjs';

const storageCodes=new Set(['STORAGE_UNAVAILABLE','RECOVERY_DEADLINE','QuotaExceededError','UnknownError','InvalidStateError']);
const publicFailure=(error,fallback)=>storageCodes.has(error?.code??error?.name)?'RECOVERY_STORAGE_UNAVAILABLE':
 ['RECOVERY_EVIDENCE_CHANGED','CONFIRMATION_REQUIRED','PERMISSION_DENIED','RECOVERY_MANIFEST_INVALID'].includes(error?.code)?error.code:fallback;
const failure=code=>Object.assign(Error(code),{code});

// Native and IndexedDB owners receive the same cancellation signal before
// committing. Chrome Storage writes already submitted remain serialized by
// their owner, so a new attempt cannot overtake an outstanding write.
async function within(ms,work){
 const controller=new AbortController();
 let timer;
 try{
  return await Promise.race([
   Promise.resolve().then(()=>work(controller.signal)),
   new Promise((_,reject)=>{timer=setTimeout(()=>{
    const error=failure('RECOVERY_DEADLINE');
    controller.abort(error);
    reject(error);
   },ms);})
  ]);
 }finally{clearTimeout(timer);}
}

export function createOperationalRecovery({current,services,reconcile,recorder,deadline={storage:4000,native:9000,receipt:300}}){
 let activeOperationId=null,latest=null;
 const completed=new Map();
 const inspect=async signal=>{
  const snapshot=await current.inspectOperational(signal);
  const condition=snapshot.condition;
  const verified=snapshot.configuration||condition==='FRESH_VERIFIED'?null:current.verifiedOperationalCandidate(snapshot.evidence);
  const kind=snapshot.marker?.kind??(snapshot.configuration||condition==='FRESH_VERIFIED'?'RESUME_INTACT':
   verified?'VERIFIED_RECOVERY':'PACKAGED_LOCAL_RECOVERY');
  const requiresReplacement=!snapshot.configuration&&condition!=='FRESH_VERIFIED'&&kind==='PACKAGED_LOCAL_RECOVERY';
  const token=await digest({kind,condition,evidence:snapshot.evidence});
  return {...snapshot,kind,verified,requiresReplacement,token};
 };

 async function status(receiptId){
  let local,receipts;
  await Promise.allSettled([
   within(deadline.storage,async signal=>{local=await inspect(signal);signal.throwIfAborted();}),
   within(deadline.receipt,async()=>{receipts=await recorder?.recoveryReceipts?.();})
  ]);
  return {
   eligibility:activeOperationId?'busy':!local?'blocked':local.requiresReplacement?'confirmation-required':'ready',
   condition:local?.condition??'RECOVERY_STORAGE_UNAVAILABLE',
   previewToken:local?.token??null,retryPending:!!local?.marker,
   mode:local?.kind??null,manifestVersion:local?.kind==='PACKAGED_LOCAL_RECOVERY'?recoveryManifest.version:null,
   activeOperationId,
   receipt:receiptId?(latest?.operationId===receiptId?latest:receipts?.find(row=>row.operationId===receiptId)??null):
    latest??receipts?.at(-1)??null
  };
 }

 async function execute({previewToken,idempotencyKey,replace}, {actor,confirm,authorize}){
  if(activeOperationId)return {state:'blocked',code:'RECOVERY_IN_PROGRESS',retryable:true};
  const key=JSON.stringify([actor,idempotencyKey]),intent=JSON.stringify([previewToken,replace]);
  const replay=completed.get(key);
  if(replay)return replay.intent===intent?{...replay.result,replayed:true}:
   {state:'blocked',code:'IDEMPOTENCY_CONFLICT',retryable:false};
  const started=performance.now(),operationId=crypto.randomUUID(),traceId=operationIdentity();
  activeOperationId=operationId;
  const result={operationId,traceId,trigger:actor==='gui'?'gui':'trusted-local',state:'failed',
   code:'RECOVERY_FAILED',retryable:true,components:{},configurationCommit:'not-attempted',
   nativeAcknowledgement:null,providerCalls:0,saveVerification:'not-run',receiptEvidence:'response-only'};
  let marker,local;
  try{
   await within(deadline.storage,async signal=>{
    local=await inspect(signal);
    result.condition=local.condition;
    result.mode=local.kind;
    result.manifestVersion=local.kind==='PACKAGED_LOCAL_RECOVERY'?recoveryManifest.version:null;
    marker=local.marker;
    if(previewToken!==local.token)throw failure('RECOVERY_EVIDENCE_CHANGED');
    if(local.requiresReplacement&&!replace||!await confirm())throw failure('CONFIRMATION_REQUIRED');
    // Apply the existing full-configuration grant and affected-account fence
    // even when the only new route is Local. A resume never changes routes.
    if(!await authorize(local.requiresReplacement?local.evidence:local.verified))throw failure('PERMISSION_DENIED');
    signal.throwIfAborted();
    if(!local.configuration&&local.condition!=='FRESH_VERIFIED'){
     const candidate=local.verified??recoveryManifest.configuration();
     result.configurationCommit='unconfirmed';
     await current.commitOperational({candidate,evidence:local.evidence,kind:local.kind,operationId,
      manifestVersion:result.manifestVersion,signal,traceContext:{operationId:traceId}});
     marker={operationId,kind:local.kind};
     result.configurationCommit='confirmed';
    }else result.configurationCommit=marker?'confirmed':'intact';
    const readback=await current.read({signal,operationId:traceId});
    result.revision=readback.product.revision;
    result.components.current={state:'ready'};
   });

   await Promise.all(Object.entries(services).map(async([name,probe])=>{
    try{
     await within(deadline.storage,signal=>probe({signal,mode:local.kind}));
     result.components[name]={state:'ready'};
    }catch(error){
     result.components[name]={state:'blocked',code:publicFailure(error,'RECOVERY_COMPONENT_UNAVAILABLE')};
    }
   }));

   try{
    const native=await within(deadline.native,signal=>reconcile({signal,operationId:traceId}));
    result.nativeAcknowledgement=native.appliedGeneration??null;
    result.components.native=native.state==='completed'?{state:'ready'}:
     {state:'blocked',code:'RECOVERY_NATIVE_UNCONFIRMED'};
   }catch{result.components.native={state:'blocked',code:'RECOVERY_NATIVE_UNCONFIRMED'};}

   const incomplete=Object.values(result.components).some(component=>component.state!=='ready');
   result.state=incomplete?'partial':'completed';
   result.code=incomplete?'RECOVERY_PARTIAL':'RECOVERY_COMPLETED';
   if(!incomplete&&marker){
    try{await within(deadline.storage,signal=>current.finishOperational(marker.operationId,signal));}
    catch{result.state='partial';result.code='RECOVERY_PARTIAL';
     result.components.finalize={state:'blocked',code:'RECOVERY_STORAGE_UNAVAILABLE'};}
   }
   result.retryable=result.state!=='completed';
  }catch(error){
   const code=publicFailure(error,local?'RECOVERY_CURRENT_UNCONFIRMED':'RECOVERY_STORAGE_UNAVAILABLE');
   result.code=code;
   result.state=result.configurationCommit==='confirmed'||result.configurationCommit==='unconfirmed'?'partial':'blocked';
  }finally{
   result.durationMs=Math.round(performance.now()-started);
   const candidate={...result,receiptEvidence:'recorder'};
   try{
    if(await within(deadline.receipt,()=>recorder?.recordRecovery?.(candidate)))result.receiptEvidence='recorder';
   }catch{}
   latest=structuredClone(result);
   if(result.state==='completed'){
    completed.set(key,{intent,result:latest});
    if(completed.size>32)completed.delete(completed.keys().next().value);
   }
   activeOperationId=null;
  }
  return result;
 }
 return Object.freeze({status,execute});
}
