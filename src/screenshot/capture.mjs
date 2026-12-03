import {openVisibleTabSource} from '../chrome/visible-tab-screenshot.mjs';
import {directScreenshotMethod} from '../cloudflare/screenshot-direct-upload.mjs';
import {SCREENSHOT_BYTES,screenshotDigest} from '../cloudflare/screenshot-wire.mjs';
import {capturePlan,fallbackLocalScreenshotPlan,permitsAutomaticDefault,screenshotError,screenshotIds,screenshotTarget} from './rules.mjs';
import {screenshotRetryLifetime} from './retry-cache.mjs';
import {bindBasicScreenshotPlan,resolveAutomaticScreenshotDefault} from './connections.mjs';

const observedCode=(error,fallback)=>/^[A-Z][A-Z0-9_]{1,79}$/.test(error?.code??'')?error.code:fallback;
const now=()=>new Date().toISOString();
const maxActiveScreenshots=2;
const maxTraceEvents=256;
export function screenshotAggregate(outputs){
 outputs=outputs.filter(item=>!item.coalescedInto);
 if(!outputs.length)return 'failed';
 const confirmed=outputs.filter(item=>item.state==='confirmed').length;
 if(confirmed)return confirmed===outputs.length?'confirmed':'partial';
 if(outputs.some(item=>['pending','unknown'].includes(item.state)))return 'unknown';
 return outputs.every(item=>item.state==='blocked')?'blocked':'failed';
}

export function createScreenshotCapture({chrome,rules,uploader,retryCache,record,read,notify=()=>{},progress=()=>{},outputSettled=()=>{},transient=()=>{}}){
 const active=new Set();
 let lastFeedbackCode,lastFeedbackAt=0;
 function trace(job,stage,outcome,details={}){
  if(job.diagnosticsEnabled===false)return;
  try{
   job.trace.push({captureId:job.plan.captureId,stage,outcome,at:now(),...details});
   if(job.trace.length>maxTraceEvents){job.trace.shift();job.traceTruncated=true;}
  }catch{job.traceTruncated=true;}
 }
 const checkpoints=new WeakMap();
 function checkpoint(job){
  const snapshot=structuredClone(job);
  const next=(checkpoints.get(job)??Promise.resolve()).then(async()=>{
   try{await record(snapshot);return true;}
   catch{
    if(!snapshot.trace.length)return false;
    try{await record({...snapshot,trace:[],traceTruncated:true});return true;}catch{return false;}
   }
  });
  checkpoints.set(job,next);
  return next;
 }
 async function finish(job){
  job.finishedAt=now();
  const recorded=await checkpoint(job);
  try{await notify(job,{recorded});}catch{}
  return job;
 }
 async function deliver(job,image,{retry=false,bindings,readOnly=false}={}){
  const {plan,captured}=job;
  job.method=job.localOnly?'local-download':plan.outputs.every(output=>['cloudflare','local'].includes(output.target.provider))
   ?directScreenshotMethod:'provider-screenshot';
  const indexes=plan.outputs.flatMap((_,index)=>{
   const output=job.outputs[index];
   return ['confirmed','coalesced'].includes(output.state)||!readOnly&&output.recoverable===false?[]:[index];
  });
  if(!indexes.length)return;
  const local=indexes.filter(index=>plan.outputs[index].target.provider==='local');
  const basic=indexes.filter(index=>!['cloudflare','local'].includes(plan.outputs[index].target.provider));
  const cloudflare=indexes.filter(index=>plan.outputs[index].target.provider==='cloudflare');
  const attempt={startedAt:now(),requestedBytes:image?.size??0,method:job.method,
   outputIds:indexes.map(index=>plan.outputs[index].outputId),state:'started'};
  job.attempts.push(attempt);
  const attemptNumber=job.attempts.length;
  await checkpoint(job);
  const bytes=image&&plan.outputs.some(output=>output.target.provider!=='cloudflare')?
   new Uint8Array(await image.arrayBuffer()):undefined;
  async function upload(index){
    const output=plan.outputs[index];
    const prior=job.outputs[index];
    const originalIdentity=prior.verifiedIdentity;
    const destination=originalIdentity&&output.target.provider==='dropbox'?{
     ...output,target:screenshotTarget({...output.target,rootId:originalIdentity[1]})
    }:output;
    const observe=(stage,outcome,details)=>{
     trace(job,stage,outcome,{outputId:output.outputId,attempt:attemptNumber,...details});
    };
    let result;
    try{
     result=prior.coalescedInto?{...prior,state:'coalesced'}:await uploader.deliver({output:destination,captureId:plan.captureId,operationId:plan.operationId,origin:plan.context,image:readOnly?undefined:image,bytes,byteLength:captured.bytes,
       imageDigest:captured.sha256,retry,readOnly,binding:bindings?.[index],prior,trace:observe,
       async persist(fields){
        job.outputs[index]={...job.outputs[index],...fields};
        if(!await checkpoint(job))throw screenshotError('SCREENSHOT_RECEIPT_STORAGE_UNAVAILABLE');
       }});
    }catch(error){
     const code=observedCode(error,'SCREENSHOT_UPLOAD_FAILED'),{httpStatus,providerCodes}=error?.diagnostic??{};
     result={...job.outputs[index],outputId:output.outputId,state:'pending',code,httpStatus,providerCodes,
       recoverable:!!image&&output.target.provider==='cloudflare'};
    }
    // A failed read-only check cannot erase a previous durable commit fence.
    if(!readOnly||result.state==='confirmed'){
     const recovery=result.state==='unknown'?{
      commitStarted:prior.commitStarted,verifiedIdentity:prior.verifiedIdentity,acknowledgement:prior.acknowledgement,
      providerAcknowledged:prior.providerAcknowledged,dropboxContentHash:prior.dropboxContentHash
     }:{};
     job.outputs[index]={comparison:'not_checked',...recovery,...result,at:now()};
    }else job.code??=result.code;
    const stage=result.state==='confirmed'?'VERIFIED':(['pending','unknown','coalesced'].includes(result.state)?'PENDING':'FAILED');
    observe(stage,result.state,{code:result.code,httpStatus:result.httpStatus,recoverable:result.recoverable});
    const previous=job.state;
    job.state=screenshotAggregate(job.outputs);
    if(['confirmed','coalesced'].includes(result.state)||previous!==job.state){
     const recorded=await checkpoint(job);
     if(recorded&&result.state==='confirmed'){
      try{void Promise.resolve(outputSettled(output,result,job)).catch(()=>{});}catch{}
     }
    }
  }
  function workers(queue,count){
   let next=0;
   return Array.from({length:Math.min(count,queue.length)},async()=>{
    while(next<queue.length)await upload(queue[next++]);
   });
  }
  // Resolve siblings that can converge before sending their root write.
  // Other providers have their own lanes and never wait for this decision.
  const lanes=new Map();
  for(const index of basic){
   const provider=plan.outputs[index].target.provider;
   if(!lanes.has(provider))lanes.set(provider,[]);
   lanes.get(provider).push(index);
  }
  async function basicLane(queue){
   const folderFirst=queue.filter(index=>plan.outputs[index].fallbackOutputId);
   for(const index of folderFirst)await upload(index);
   const coalesced=new Set(job.outputs.map(output=>output.coalescedInto).filter(Boolean));
   for(const index of queue){
    if(folderFirst.includes(index))continue;
    const output=plan.outputs[index];
    const actual=output.effectiveDestination;
    const rootSibling=actual?.location==='general-cloud'&&plan.outputs.find(other=>
     coalesced.has(other.outputId)&&other.outputId!==output.outputId&&other.effectiveDestination?.location==='general-cloud'&&
     other.effectiveDestination.provider===actual.provider&&other.effectiveDestination.accountId===actual.accountId&&
     other.effectiveDestination.rootId===actual.rootId);
    if(rootSibling){
     job.outputs[index]={outputId:output.outputId,state:'coalesced',coalescedInto:rootSibling.outputId,at:now()};
     job.state=screenshotAggregate(job.outputs);
     trace(job,'PENDING','coalesced',{outputId:output.outputId,attempt:attemptNumber});
     await checkpoint(job);
    }else await upload(index);
   }
  }
  await Promise.all([...workers(local,1),...(lanes.size?
   [...Array.from(lanes.values(),basicLane),...workers(cloudflare,1)]:workers(cloudflare,3))]);
  attempt.state=image?(job.localOnly?'local-download-requested':job.method===directScreenshotMethod?'direct-r2-completed':'provider-deliveries-completed'):'readback-only';
  attempt.finishedAt=now();
  if(job.state==='confirmed'&&!job.localOnly)await retryCache.remove(plan.operationId).catch(()=>{});
 }
 function admissionFailure(code,windowId){
  const outcome={state:'blocked',code};
  const at=Date.now();
  if(code!==lastFeedbackCode||at-lastFeedbackAt>=500){
   lastFeedbackCode=code;lastFeedbackAt=at;
   try{void Promise.resolve(transient({...outcome,windowId})).catch(()=>{});}catch{}
  }
  return outcome;
 }
 async function start(commandId,tab,{oneOff,expectedContext}={}){
  if(active.size>=maxActiveScreenshots)return admissionFailure('SCREENSHOT_BUSY',tab?.windowId);
  const ids=screenshotIds(commandId),startedAt=now();
  const job={schemaVersion:2,method:directScreenshotMethod,plan:{...ids,startedAt,context:null,outputs:[],matchedRuleIds:[]},
   outputs:[],attempts:[],trace:[],state:'pending'};
  const observe=(stage,outcome,details)=>trace(job,stage,outcome,details);
  observe('COMMAND_RECEIVED','ok',{commandId});
  active.add(ids.operationId);
  const configRead=Promise.resolve().then(()=>oneOff?{dedup:true,rules:[]}:rules.read());
  void configRead.catch(()=>{});
  let source;
  try{
   // Observe the gesture's tab before reading preferences or connection metadata.
   let tabError;
   try{source=await openVisibleTabSource(chrome,tab,{trace:observe});}
   catch(error){tabError=error;}
   let config;
   try{
    config=await configRead;
   }catch(error){return admissionFailure(observedCode(error,'SCREENSHOT_RULES_UNAVAILABLE'),source?.context.windowId??tab?.windowId);}
   job.diagnosticsEnabled=config.diagnosticsEnabled!==false;
   job.localOnly=oneOff?.provider==='local'||config.defaultTarget?.provider==='local'&&
    !config.rules.some(rule=>rule.active&&rule.destinations.some(target=>target.provider!=='local'));
   if(!job.diagnosticsEnabled)job.trace=[];
   try{
    if(!source)throw tabError;
    job.plan.context=source.context;
    if(expectedContext&&['tabId','windowId','url','documentId'].some(key=>source.context[key]!==expectedContext[key]))
     throw Object.assign(screenshotError('SCREENSHOT_PAGE_CHANGED'),{stage:'tab-observation'});
    const params={ids,config,context:source.context,oneOff:oneOff?screenshotTarget(oneOff):null,
     defaultTarget:config.defaultTarget,startedAt};
    let plan=capturePlan(config.defaultTarget?{...params,automaticRuleTarget:config.defaultTarget}:params),destinations=[],discoveryError;
    const generated=!config.defaultTarget&&!!config.automaticRuleId&&plan?.matchedRuleIds.includes(config.automaticRuleId);
    const automatic=!plan&&!oneOff&&permitsAutomaticDefault(config,ids,source.context);
    if(automatic||generated||plan?.outputs.some(output=>output.target.provider!=='local')){
     try{destinations=await uploader.connections();}
     catch(error){
      if(!plan?.outputs.some(output=>output.target.provider==='local'))throw error;
      discoveryError=error;
     }
    }
    if(!discoveryError&&(automatic||generated)){
     const resolve=uploader.resolveAutomaticDefault??resolveAutomaticScreenshotDefault;
     try{
      const {target}=await resolve(destinations);
      plan=capturePlan(generated?{...params,defaultTarget:null,automaticRuleTarget:target}:
       {...params,defaultTarget:target,automaticDefault:true});
     }catch(error){
      if(!generated)throw error;
      discoveryError=error;
      plan=capturePlan({...params,defaultTarget:null,automaticRuleTarget:null});
      if(!plan)throw error;
     }
    }
    observe('RULES_MATCHED',plan?'ok':'no-match',{count:plan?.matchedRuleIds.length??0});
    if(!plan)throw Object.assign(screenshotError('SCREENSHOT_NO_MATCHING_RULES'),{stage:'rule-matching'});
    let bindings=plan.outputs.every(output=>output.target.provider==='local')?
     plan.outputs.map(({target})=>({target})):uploader.bind(plan,destinations);
    const adopted=['accepted','accepted-retired'].includes(config.defaultOrigin)&&plan.outputs.length===1&&
     config.defaultTarget&&plan.outputs[0].target.provider===config.defaultTarget.provider&&
     plan.outputs[0].target.accountId===config.defaultTarget.accountId&&
     (plan.matchedRuleIds.length===0||plan.matchedRuleIds.every(id=>id===config.automaticRuleId));
    if(!oneOff&&!discoveryError&&bindings.every(binding=>!binding)&&
       (!adopted||await uploader.deliberatelyDisconnected?.(config.defaultTarget))){
     plan=fallbackLocalScreenshotPlan(plan);
     bindings=[{target:plan.outputs[0].target}];
    }
    const bound=bindBasicScreenshotPlan(plan,bindings);
    job.plan=bound.plan;
    job.localOnly=job.plan.outputs.every(output=>output.target.provider==='local');
    job.outputs=job.plan.outputs.map(({outputId,effectiveDestination})=>({outputId,state:'pending',comparison:'not_checked',
     ...(effectiveDestination?{effectiveDestination,safeRetry:true}:{})}));
    await checkpoint(job);
    if(bindings.every(binding=>!binding))throw discoveryError??
     Object.assign(screenshotError('SCREENSHOT_DESTINATION_UNAVAILABLE'),{stage:'authorization'});
    const captureStarted=performance.now();
    const image=await source.capture();
    source.close();
    if(image.size<8||image.size>SCREENSHOT_BYTES)
     throw Object.assign(screenshotError('SCREENSHOT_IMAGE_SIZE_UNSUPPORTED'),{stage:'png-validation'});
    job.captured={at:now(),bytes:image.size,mime:'image/png',sha256:await screenshotDigest(await image.arrayBuffer())};
    observe('PNG_CAPTURED','ok',{bytes:image.size,elapsedMs:performance.now()-captureStarted});
    try{void Promise.resolve(progress(job)).catch(()=>{});}catch{}
    if(!job.localOnly)try{
     await retryCache.store(ids.operationId,image);
     job.cachedAt=now();job.retryExpiresAt=new Date(Date.now()+screenshotRetryLifetime).toISOString();
    }catch{job.originalUnavailable=true;}
    await deliver(job,image,{bindings:bound.bindings});
    }catch(error){
    job.code=observedCode(error,'SCREENSHOT_CAPTURE_FAILED');
    job.state=job.captured?'unknown':'failed';
    job.failureStage=error?.stage??(job.captured?'upload':'capture-preparation');
    observe('FAILED',job.state,{code:job.code,failureStage:job.failureStage,browserError:error?.browserError});
    job.outputs=job.outputs.map(output=>output.state==='confirmed'?output:{...output,state:job.state,code:job.code,failureStage:job.failureStage,at:now()});
   }
   return await finish(job);
  }finally{source?.close();active.delete(ids.operationId);}
 }
 async function retry(operationId,{readOnly=false}={}){
  if(active.has(operationId))throw screenshotError('SCREENSHOT_IN_PROGRESS');
  if(active.size>=maxActiveScreenshots)throw screenshotError('SCREENSHOT_BUSY');
  active.add(operationId);
  try{
   const job=await read(operationId);
   if(!job?.captured||job.state==='confirmed'||job.outputs.every(output=>['confirmed','coalesced'].includes(output.state)||!readOnly&&output.recoverable===false))
    throw screenshotError('SCREENSHOT_RETRY_UNAVAILABLE');
   job.trace??=[];
   job.schemaVersion=2;
   delete job.code;
   delete job.failureStage;
   let image;
   if(!readOnly||job.plan.outputs.some(output=>output.target.provider!=='cloudflare'))
    try{image=await retryCache.read(operationId);}catch{}
   if(image&&(image.size!==job.captured.bytes||await screenshotDigest(await image.arrayBuffer())!==job.captured.sha256))image=null;
   if(!image&&!readOnly)job.originalUnavailable=true;
   if(rules.read)job.diagnosticsEnabled=(await rules.read().catch(()=>({}))).diagnosticsEnabled??job.diagnosticsEnabled;
   await deliver(job,image,{retry:true,readOnly});
   if(job.state==='confirmed')delete job.code;
   return await finish(job);
  }finally{active.delete(operationId);}
 }
 return {start,retry};
}
