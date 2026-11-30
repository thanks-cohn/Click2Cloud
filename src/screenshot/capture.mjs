import {openVisibleTabSource} from '../chrome/visible-tab-screenshot.mjs';
import {directScreenshotMethod} from '../cloudflare/screenshot-direct-upload.mjs';
import {SCREENSHOT_BYTES,screenshotDigest} from '../cloudflare/screenshot-wire.mjs';
import {capturePlan,screenshotError,screenshotIds,screenshotTarget} from './rules.mjs';
import {screenshotRetryLifetime} from './retry-cache.mjs';

const observedCode=(error,fallback)=>/^[A-Z][A-Z0-9_]{1,79}$/.test(error?.code??'')?error.code:fallback;
const now=()=>new Date().toISOString();
const maxActiveScreenshots=2;
export function screenshotAggregate(outputs){
 if(!outputs.length)return 'failed';
 const confirmed=outputs.filter(item=>item.state==='confirmed').length;
 if(confirmed)return confirmed===outputs.length?'confirmed':'partial';
 if(outputs.some(item=>['pending','unknown'].includes(item.state)))return 'unknown';
 return outputs.every(item=>item.state==='blocked')?'blocked':'failed';
}

export function createScreenshotCapture({chrome,rules,uploader,basic,retryCache,record,read,notify=()=>{},progress=()=>{},transient=()=>{}}){
 const active=new Set();
 let lastFeedbackCode,lastFeedbackAt=0;
 function trace(job,stage,outcome,details={}){
  job.trace.push({captureId:job.plan.captureId,stage,outcome,at:now(),...details});
 }
 async function checkpoint(job){
  try{await record(structuredClone(job));return true;}
  catch{return false;}
 }
 async function finish(job){
  job.finishedAt=now();
  const recorded=await checkpoint(job);
  try{await notify(job,{recorded});}catch{}
  return job;
 }
 async function deliver(job,image,{retry=false,sessionId,readOnly=false}={}){
  const {plan,captured}=job;
  const hasBasic=plan.outputs.some(output=>output.target.provider!=='cloudflare');
  job.method=hasBasic?'provider-screenshot-publication':directScreenshotMethod;
  const indexes=plan.outputs.flatMap((_,index)=>{
   const output=job.outputs[index];
   return output.state==='confirmed'||!readOnly&&output.recoverable===false?[]:[index];
  });
  if(!indexes.length)return;
  const attempt={startedAt:now(),requestedBytes:image?.size??0,method:job.method,
   outputIds:indexes.map(index=>plan.outputs[index].outputId),state:'started'};
  job.attempts.push(attempt);
  const attemptNumber=job.attempts.length;
  await checkpoint(job);
  const cloudflare=indexes.filter(index=>plan.outputs[index].target.provider==='cloudflare');
  const basicIndexes=indexes.filter(index=>plan.outputs[index].target.provider!=='cloudflare');
  const authority=cloudflare.length?Promise.resolve().then(()=>uploader.authority()).then(latest=>
   latest?.sessionId&&(!sessionId||latest.sessionId===sessionId)?{sessionId:latest.sessionId}:{code:'AUTH_SESSION_CHANGED'},
  error=>({code:observedCode(error,'AUTH_REQUIRED')})):null;
  const fallbackIndexes=new Set();
  async function uploadNext(queue,lateFallback=false){
   while(queue.length){
    const index=queue.shift(),output=job.plan.outputs[index],isBasic=output.target.provider!=='cloudflare';
    const observe=(stage,outcome,details)=>{
     trace(job,stage,outcome,{outputId:output.outputId,attempt:attemptNumber,...details});
    };
    let result;
    try{
     if(isBasic){
      const retained=await basic.readCapturedAttempt(output);
      const row=image&&(!retained||retained.captureNoPublication===true)&&!readOnly?
       await basic.publishCapture({output,image,digest:captured.sha256,hostUrl:plan.context.url,retry:retry||lateFallback}):retained;
      if(image&&row?.captureFolderUnavailable&&output.resolved?.folder&&!readOnly)fallbackIndexes.add(index);
      result=row?.state==='SAVED'&&row.confirmed===true?
       {outputId:output.outputId,state:'confirmed',objectId:row.objectId,key:row.filename,
        destination:row.destination,bytes:row.bytes,checksum:captured.sha256,verification:'basic-provider-content-confirmed'}:
       {outputId:output.outputId,state:row?.state==='FAILED'?'failed':'unknown',
        code:row?.code??(image?'BASIC_PUBLICATION_UNCONFIRMED':'SCREENSHOT_ORIGINAL_UNAVAILABLE'),
        recoverable:!!image&&(!row||row.captureNoPublication===true)};
     }else{
      const credentials=await authority;
      result=credentials.code?
       {outputId:output.outputId,state:'blocked',code:credentials.code,recoverable:!!image,method:directScreenshotMethod}:
       await uploader.deliver({output,captureId:plan.captureId,image,byteLength:captured.bytes,
        imageDigest:captured.sha256,retry,sessionId:credentials.sessionId,trace:observe});
     }
    }catch(error){
     const code=observedCode(error,isBasic?'SCREENSHOT_BASIC_UPLOAD_FAILED':'SCREENSHOT_R2_UPLOAD_FAILED'),{httpStatus,providerCodes}=error?.diagnostic??{};
     result={outputId:output.outputId,state:'pending',code,httpStatus,providerCodes,recoverable:!!image,method:directScreenshotMethod};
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
  await Promise.all([...Array.from({length:Math.min(2,basicIndexes.length)},()=>uploadNext(basicIndexes)),
   ...Array.from({length:Math.min(3,cloudflare.length)},()=>uploadNext(cloudflare))]);
  if(fallbackIndexes.size){
   job.plan={...job.plan,outputs:[...job.plan.outputs]};
   for(const index of [...fallbackIndexes].sort((left,right)=>right-left)){
    const outputs=job.plan.outputs,output=outputs[index];
    const sameRoot=plan.dedup?outputs.findIndex((other,position)=>position!==index&&other.target.provider===output.target.provider&&
     other.target.accountId===output.target.accountId&&other.target.rootId===output.target.rootId&&!other.resolved?.folder):-1;
    if(sameRoot>=0){
     outputs[sameRoot]={...outputs[sameRoot],ruleIds:[...new Set([...outputs[sameRoot].ruleIds,...output.ruleIds])]};
     outputs.splice(index,1);
     job.outputs.splice(index,1);
     (job.coalescedOutputs??=[]).push(output.outputId);
    }else{
     outputs[index]={...output,resolved:{...output.resolved,folder:null,fallback:true}};
     await checkpoint(job);
     await uploadNext([index],true);
    }
   }
   job.state=screenshotAggregate(job.outputs);
  }
  attempt.state=image?(hasBasic?'delivery-completed':'direct-r2-completed'):'readback-only';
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
   let sessionId;
   const authorizeR2=async()=>{
    try{({sessionId}=await uploader.authority());}
    catch(error){return observedCode(error,'AUTH_REQUIRED');}
    return sessionId?null:'AUTH_REQUIRED';
   };
   if(!basic){
    const denied=await authorizeR2();
    if(denied)return admissionFailure(denied,tab?.windowId);
   }
   try{
    source=await openVisibleTabSource(chrome,tab,{trace:observe});
    job.plan.context=source.context;
    if(expectedContext&&['tabId','windowId','url','documentId'].some(key=>source.context[key]!==expectedContext[key]))
     throw Object.assign(screenshotError('SCREENSHOT_PAGE_CHANGED'),{stage:'tab-observation'});
    const config=oneOff?{dedup:true}:await rules.change('initialize-default');
    const plan=capturePlan({ids,config,context:source.context,oneOff:oneOff?screenshotTarget(oneOff):null,startedAt,
     resolveBasic:basic?.resolveCaptureTarget});
    observe('RULES_MATCHED',plan?'ok':'no-match',{count:plan?.matchedRuleIds.length??0});
    if(!sessionId&&(!plan?config.rules.length===0:plan.outputs.every(output=>output.target.provider==='cloudflare'))){
     const denied=await authorizeR2();
     if(denied)return admissionFailure(denied,source.context.windowId);
    }
    if(!plan)throw Object.assign(screenshotError('SCREENSHOT_NO_MATCHING_RULES'),{stage:'rule-matching'});
    job.plan=plan;
    job.outputs=plan.outputs.map(({outputId})=>({outputId,state:'pending',comparison:'not_checked'}));
    await checkpoint(job);
    const image=await source.capture();
    source.close();
    if(image.size<8||image.size>SCREENSHOT_BYTES)
     throw Object.assign(screenshotError('SCREENSHOT_IMAGE_SIZE_UNSUPPORTED'),{stage:'png-validation'});
    job.captured={at:now(),bytes:image.size,mime:'image/png',sha256:await screenshotDigest(await image.arrayBuffer())};
    observe('PNG_CAPTURED','ok',{bytes:image.size});
    try{await progress(job);}catch{}
    try{
     await retryCache.store(ids.operationId,image);
     job.cachedAt=now();job.retryExpiresAt=new Date(Date.now()+screenshotRetryLifetime).toISOString();
    }catch{job.originalUnavailable=true;}
    await deliver(job,image,{sessionId});
    }catch(error){
    job.code=observedCode(error,'SCREENSHOT_CAPTURE_FAILED');
    job.state=job.captured?'unknown':'failed';
    job.failureStage=error?.stage??(job.captured?'r2-upload':'capture-preparation');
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
