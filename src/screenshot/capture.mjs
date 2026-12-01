import {openVisibleTabSource} from '../chrome/visible-tab-screenshot.mjs';
import {directScreenshotMethod} from '../cloudflare/screenshot-direct-upload.mjs';
import {SCREENSHOT_BYTES,screenshotDigest} from '../cloudflare/screenshot-wire.mjs';
import {capturePlan,permitsAutomaticDefault,screenshotError,screenshotIds,screenshotTarget} from './rules.mjs';
import {screenshotRetryLifetime} from './retry-cache.mjs';

const observedCode=(error,fallback)=>/^[A-Z][A-Z0-9_]{1,79}$/.test(error?.code??'')?error.code:fallback;
const now=()=>new Date().toISOString();
const maxActiveScreenshots=2;
const maxTraceEvents=256;
export function screenshotAggregate(outputs){
 if(!outputs.length)return 'failed';
 const confirmed=outputs.filter(item=>item.state==='confirmed').length;
 if(confirmed)return confirmed===outputs.length?'confirmed':'partial';
 if(outputs.some(item=>['pending','unknown'].includes(item.state)))return 'unknown';
 return outputs.every(item=>item.state==='blocked')?'blocked':'failed';
}

export function createScreenshotCapture({chrome,rules,uploader,retryCache,record,read,notify=()=>{},progress=()=>{},transient=()=>{}}){
 const active=new Set();
 let lastFeedbackCode,lastFeedbackAt=0;
 function trace(job,stage,outcome,details={}){
  if(job.diagnosticsEnabled===false)return;
  try{
   job.trace.push({captureId:job.plan.captureId,stage,outcome,at:now(),...details});
   if(job.trace.length>maxTraceEvents){job.trace.shift();job.traceTruncated=true;}
  }catch{job.traceTruncated=true;}
 }
 async function checkpoint(job){
  try{await record(structuredClone(job));return true;}
  catch{
   if(!job.trace.length)return false;
   try{await record(structuredClone({...job,trace:[],traceTruncated:true}));return true;}catch{return false;}
  }
 }
 async function finish(job){
  job.finishedAt=now();
  const recorded=await checkpoint(job);
  try{await notify(job,{recorded});}catch{}
  return job;
 }
 async function deliver(job,image,{retry=false,bindings,readOnly=false}={}){
  const {plan,captured}=job;
  job.method=plan.outputs.every(output=>output.target.provider==='cloudflare')?directScreenshotMethod:'provider-screenshot';
  const indexes=plan.outputs.flatMap((_,index)=>{
   const output=job.outputs[index];
   return output.state==='confirmed'||!readOnly&&output.recoverable===false?[]:[index];
  });
  if(!indexes.length)return;
  indexes.sort((a,b)=>Number(plan.outputs[a].target.provider==='cloudflare')-Number(plan.outputs[b].target.provider==='cloudflare'));
  const attempt={startedAt:now(),requestedBytes:image?.size??0,method:job.method,
   outputIds:indexes.map(index=>plan.outputs[index].outputId),state:'started'};
  job.attempts.push(attempt);
  const attemptNumber=job.attempts.length;
  await checkpoint(job);
  const bytes=image&&plan.outputs.some(output=>output.target.provider!=='cloudflare')?
   new Uint8Array(await image.arrayBuffer()):undefined;
  let next=0;
  async function uploadNext(){
   while(next<indexes.length){
    const index=indexes[next++],output=plan.outputs[index];
    const observe=(stage,outcome,details)=>{
     trace(job,stage,outcome,{outputId:output.outputId,attempt:attemptNumber,...details});
    };
    let result;
    try{
     result=await uploader.deliver({output,captureId:plan.captureId,image,bytes,byteLength:captured.bytes,
       imageDigest:captured.sha256,retry,readOnly,binding:bindings?.[index],prior:job.outputs[index],trace:observe});
    }catch(error){
     const code=observedCode(error,'SCREENSHOT_UPLOAD_FAILED'),{httpStatus,providerCodes}=error?.diagnostic??{};
     result={outputId:output.outputId,state:'pending',code,httpStatus,providerCodes,
       recoverable:!!image&&output.target.provider==='cloudflare'};
    }
    if(!readOnly||result.state==='confirmed')job.outputs[index]={comparison:'not_checked',...result,at:now()};
    const stage=result.state==='confirmed'?'VERIFIED':(['pending','unknown'].includes(result.state)?'PENDING':'FAILED');
    observe(stage,result.state,{code:result.code,httpStatus:result.httpStatus,recoverable:result.recoverable});
    // Preserve confirmed and terminal transitions while avoiding one full
    // checkpoint for every intermediate, per-destination transport event.
    const previous=job.state;
    job.state=screenshotAggregate(job.outputs);
    if(previous!==job.state)await checkpoint(job);
   }
  }
  await Promise.all(Array.from({length:Math.min(3,indexes.length)},uploadNext));
  attempt.state=image?(job.method===directScreenshotMethod?'direct-r2-completed':'provider-deliveries-completed'):'readback-only';
  attempt.finishedAt=now();
  if(job.state==='confirmed')await retryCache.remove(plan.operationId).catch(()=>{});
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
  let source;
  try{
   // Observe the gesture's tab before reading preferences or connection metadata.
   let tabError;
   try{source=await openVisibleTabSource(chrome,tab,{trace:observe});}
   catch(error){tabError=error;}
   let destinations,config;
   try{
    destinations=await uploader.connections();
    if(!destinations.length)return admissionFailure('AUTH_REQUIRED',source?.context.windowId??tab?.windowId);
    config=oneOff?{dedup:true,rules:[]}:await rules.read();
   }catch(error){return admissionFailure(observedCode(error,'SCREENSHOT_RULES_UNAVAILABLE'),source?.context.windowId??tab?.windowId);}
   job.diagnosticsEnabled=config.diagnosticsEnabled!==false;
   if(!job.diagnosticsEnabled)job.trace=[];
   await checkpoint(job);
   try{
    if(!source)throw tabError;
    job.plan.context=source.context;
    if(expectedContext&&['tabId','windowId','url','documentId'].some(key=>source.context[key]!==expectedContext[key]))
     throw Object.assign(screenshotError('SCREENSHOT_PAGE_CHANGED'),{stage:'tab-observation'});
    const params={ids,config,context:source.context,oneOff:oneOff?screenshotTarget(oneOff):null,startedAt};
    let plan=capturePlan(params);
    if(!plan){
     const target=config.defaultTarget??(permitsAutomaticDefault(config,ids,source.context)?destinations[0]?.target:null);
     if(target)plan=capturePlan({...params,defaultTarget:target});
    }
    observe('RULES_MATCHED',plan?'ok':'no-match',{count:plan?.matchedRuleIds.length??0});
    if(!plan)throw Object.assign(screenshotError('SCREENSHOT_NO_MATCHING_RULES'),{stage:'rule-matching'});
    job.plan=plan;
    const bindings=uploader.bind(plan,destinations);
    job.outputs=plan.outputs.map(({outputId})=>({outputId,state:'pending',comparison:'not_checked'}));
    if(bindings.every(binding=>!binding))throw Object.assign(screenshotError('AUTH_REQUIRED'),{stage:'authorization'});
    const captureStarted=performance.now();
    const image=await source.capture();
    source.close();
    if(image.size<8||image.size>SCREENSHOT_BYTES)
     throw Object.assign(screenshotError('SCREENSHOT_IMAGE_SIZE_UNSUPPORTED'),{stage:'png-validation'});
    job.captured={at:now(),bytes:image.size,mime:'image/png',sha256:await screenshotDigest(await image.arrayBuffer())};
    observe('PNG_CAPTURED','ok',{bytes:image.size,elapsedMs:performance.now()-captureStarted});
    try{await progress(job);}catch{}
    try{
     await retryCache.store(ids.operationId,image);
     job.cachedAt=now();job.retryExpiresAt=new Date(Date.now()+screenshotRetryLifetime).toISOString();
    }catch{job.originalUnavailable=true;}
    await deliver(job,image,{bindings});
    }catch(error){
    job.code=observedCode(error,'SCREENSHOT_CAPTURE_FAILED');
    job.state=job.captured?'unknown':'failed';
    job.failureStage=error?.stage??(job.captured?'upload':'capture-preparation');
    observe('FAILED',job.state,{code:job.code,failureStage:job.failureStage,browserError:error?.browserError});
    job.outputs=job.outputs.map(output=>output.state==='confirmed'?output:{...output,state:job.state,code:job.code});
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
   if(!job?.captured||job.state==='confirmed'||job.outputs.every(output=>output.state==='confirmed'||!readOnly&&output.recoverable===false))
    throw screenshotError('SCREENSHOT_RETRY_UNAVAILABLE');
   job.trace??=[];
   job.schemaVersion=2;
   delete job.code;
   delete job.failureStage;
   let image;
   if(!readOnly)try{image=await retryCache.read(operationId);}catch{}
   if(image&&(image.size!==job.captured.bytes||await screenshotDigest(await image.arrayBuffer())!==job.captured.sha256))image=null;
   if(!image&&!readOnly)job.originalUnavailable=true;
   await deliver(job,image,{retry:true,readOnly});
   return await finish(job);
  }finally{active.delete(operationId);}
 }
 return {start,retry};
}
