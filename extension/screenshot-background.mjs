import {redownFolder} from '../src/basic/lib/destinations.js';
import {createScreenshotRules,screenshotTarget,screenshotCommands,screenshotError,captureUuid,virginScreenshotDefaults} from '../src/screenshot/rules.mjs';
import {createScreenshotCapture,screenshotAggregate} from '../src/screenshot/capture.mjs';
import {screenshotStorageFailures} from '../src/screenshot/storage-notices.mjs';
import {createScreenshotRetryCache} from '../src/screenshot/retry-cache.mjs';
import {captureHistoryContext,safeHistoryURL} from '../src/history/model.mjs';
import {createDirectScreenshotUpload} from '../src/cloudflare/screenshot-direct-upload.mjs';
import {screenshotProviderLabel} from '../src/screenshot/connections.mjs';
import {retainedScreenshotOutput,matchScreenshotObject} from '../src/history/screenshot-output.mjs';

export function createScreenshotBackground({chrome,oauth,current,fileApi,screenshotConnections,basic,localSaves,historyUrls,onVerified,onConfirmed,onStorageFull,onReconnect,observeResult,retryCache=createScreenshotRetryCache()}){
 const storage=chrome.storage.local;
 const r2=createDirectScreenshotUpload(oauth);
 function send(message){
  try{void Promise.resolve(chrome.runtime.sendMessage(message)).catch(()=>{});}catch{}
 }
 async function authorizeTarget(input){
  const target=screenshotTarget(input);
  if(target.provider==='local')return target;
  if(target.provider!=='cloudflare'){
   if(target.location){
    const [binding]=screenshotConnections.bind({outputs:[{target}]},await screenshotConnections.connected());
    if(!binding)throw screenshotError('SCREENSHOT_DESTINATION_UNAVAILABLE');
    return screenshotTarget({...target,rootId:binding.target.rootId});
   }
   const grant=await basic.authorize(target);
   return target.provider==='dropbox'&&!target.rootId?screenshotTarget({...target,rootId:grant.identity[1]}):target;
  }
  const auth=await oauth.authority();
  if(!auth.accounts.some(account=>account.id===target.accountId))throw screenshotError('SCOPE_UNAUTHORIZED');
  await r2.checkBucket(target,auth.sessionId);
  return target;
 }
 const uploader={
  connections:screenshotConnections.connected,
  bind:screenshotConnections.bind,
  async deliver(input){
   const {output,binding,retry,trace,image,bytes}=input;
   const {target,outputId}=output;
   if(target.provider==='local'){
    try{
     const saved=await localSaves.screenshot({id:outputId,operationId:input.operationId,bytes,filename:output.key,origin:input.origin});
     const state={complete:'confirmed',failed:'failed',interrupted:'failed',canceled:'failed',unconfirmed:'unknown'}[saved.state]??'pending';
     return {outputId,state,code:saved.error,recoverable:false};
    }catch{return {outputId,state:'unknown',code:'LOCAL_SAVE_DOWNLOADS_UNAVAILABLE',recoverable:false};}
   }
   if(target.provider!=='cloudflare'){
    if(!retry&&!binding){
     const code='SCREENSHOT_DESTINATION_UNAVAILABLE';
     trace('AUTHORIZATION','blocked',{code});
     return {outputId,state:'blocked',code,failureStage:'authorization',recoverable:true,safeRetry:true};
    }
    return basic.deliver(input);
   }
   const began=performance.now();
   let auth;
   try{
    if(!retry&&!binding)throw screenshotError('AUTH_REQUIRED');
    auth=await r2.authority();
    if(!auth.accounts.some(account=>account.id===target.accountId))
     throw screenshotError('SCOPE_UNAUTHORIZED');
    if(binding&&auth.sessionId!==binding.sessionId)throw screenshotError('AUTH_SESSION_CHANGED');
    trace('AUTHORIZATION','ok',{elapsedMs:performance.now()-began});
   }catch(error){
    const code=error?.code??'AUTH_REQUIRED';
    trace('AUTHORIZATION','blocked',{code,elapsedMs:performance.now()-began});
    return {outputId,state:'blocked',code,failureStage:'authorization',recoverable:!!image};
   }
   let acknowledged=null,transferStarted;
   const result=await r2.deliver({...input,sessionId:auth.sessionId,trace(stage,outcome,details){
    if(stage==='R2_PUT_SENT')transferStarted=performance.now();
    if(stage==='R2_RESPONSE'&&outcome==='ok')acknowledged=true;
    trace(stage,outcome,{...details,...(transferStarted===undefined?{}:{elapsedMs:performance.now()-transferStarted})});
   }});
   return {...result,providerAcknowledged:acknowledged,
    ...(result.state==='confirmed'?{destination:target}:{}),
    ...(result.state!=='confirmed'?{failureStage:result.comparison?'verification':'r2-upload'}:{})};
  },
 };
 const rules=createScreenshotRules({storage,authorizeTarget});
 const runner=createScreenshotCapture({chrome,rules,uploader,retryCache,
  async record(job){
   if(job.localOnly)return;
   const keep=job.plan.outputs.map(output=>output.target.provider!=='local');
   if(keep.includes(false)){
    const outputs=job.outputs.filter((_,index)=>keep[index]);
    job={...job,state:screenshotAggregate(outputs),outputs,
     plan:{...job.plan,outputs:job.plan.outputs.filter((_,index)=>keep[index])},
     attempts:job.attempts.map(attempt=>({...attempt,outputIds:attempt.outputIds.filter(id=>outputs.some(output=>output.outputId===id))})),
     trace:job.trace.filter(event=>!event.outputId||outputs.some(output=>output.outputId===event.outputId))};
   }
   const saved=await current.recordRemoteResult({
   operationId:job.plan.operationId,kind:'screenshot-to-cloud',state:job.state,code:job.code,
   attemptedFilename:'Screenshot',bytes:job.captured?.bytes,historyContext:captureHistoryContext({pageUrl:job.plan.context?.url}),
   screenshot:{...job,plan:{...job.plan,context:job.plan.context?
    {...job.plan.context,url:safeHistoryURL(job.plan.context.url)}:null}}
   },{onVerified});
   try{void Promise.resolve(observeResult?.(saved)).catch(()=>{});}catch{}
   void send({channel:'screenshot-history-changed',operationId:job.plan.operationId});
  },
  read:async id=>{const row=await current.readRemoteResult(id);return row?.kind==='screenshot-to-cloud'?row.screenshot:null;},
  transient:outcome=>send({channel:'screenshot-result',transient:true,...outcome}),
  progress:job=>send({channel:'screenshot-result',operationId:job.plan.operationId,state:'uploading',windowId:job.plan.context?.windowId,total:job.outputs.length,local:job.localOnly}),
  outputSettled({target,key},result,job){
   // Local success is owned by the durable Chrome download completion callback,
   // including downloads that finish after this runner returns pending.
   if(target.provider==='local')return;
   try{void Promise.resolve(onConfirmed?.(target.provider,result.outputId,job.plan.context)).catch(()=>{});}catch{}
   if(target.provider==='cloudflare'){
    try{void Promise.resolve(fileApi.noteRemoteWrite({state:'verified',operationId:result.outputId,
     destination:{...target,provider:'cloudflare-r2',prefix:target.prefix.slice(0,-1)},receipt:{key}})).catch(()=>{});}
    catch{}
   }
   if(job.outputs.some(output=>output.state==='pending')){
    const destination=target.provider==='cloudflare'?target.bucketName+'/'+target.prefix:target.accountId;
    void send({channel:'screenshot-output-confirmed',operationId:job.plan.operationId,outputId:result.outputId,
     windowId:job.plan.context?.windowId,provider:screenshotProviderLabel(target.provider),destination});
   }
  },
  reportResult(job,{recorded,readOnly}){
   const full=screenshotStorageFailures(job);
   const storageFullDestinations=[...new Set(full.map(item=>screenshotProviderLabel(item.provider)))];
   const confirmed=job.outputs.filter(output=>output.state==='confirmed').length;
   const total=job.outputs.filter(output=>output.state!=='coalesced').length;
   const retryable=job.outputs.filter(output=>job.cachedAt&&!job.originalUnavailable&&output.state!=='confirmed'&&output.recoverable).length;
   const code=job.code??(confirmed?undefined:job.outputs.find(output=>output.code)?.code);
   const destinations=job.plan.outputs.map(({target})=>screenshotProviderLabel(target.provider));
   const reconnectNotice=!readOnly&&code==='SCREENSHOT_DESTINATION_UNAVAILABLE'&&!job.captured&&destinations.length===1&&!job.localOnly;
   send({channel:'screenshot-result',operationId:job.plan.operationId,windowId:job.plan.context?.windowId,
    confirmed,total,state:job.state,code,recorded,retryable,destinations,reconnectNotice,storageFullDestinations,local:job.localOnly,hasLocal:job.localOnly||destinations.includes('Local')});
   if(reconnectNotice&&onReconnect){
    const {target}=job.plan.outputs[0];
    try{void Promise.resolve(onReconnect(target,job.plan.operationId,job.plan.context)).catch(()=>{});}catch{}
   }
   if(!readOnly&&full.length&&onStorageFull){
    const attempted=new Set(job.attempts.at(-1)?.outputIds??[]);
    for(const {provider,outputId} of full){
     if(!attempted.has(outputId))continue;
     try{void Promise.resolve(onStorageFull(provider,outputId,job.plan.context)).catch(()=>{});}catch{}
    }
   }
  }
 });
 async function historyOutput(params){
  if(!captureUuid(params.operationId)||typeof params.outputId!=='string')throw screenshotError('SCREENSHOT_REQUEST_INVALID');
  const output=retainedScreenshotOutput(await current.readRemoteResult(params.operationId),params);
  if(output.target.provider!=='cloudflare'){
   await basic.authorize(output.target);
   return output.confirmed?{...output,object:{id:output.objectId,key:output.key,size:output.bytes}}:
    {...output,object:null,code:'SCREENSHOT_OBJECT_UNCONFIRMED'};
  }
  const auth=await oauth.authority();
  if(!auth.accounts.some(account=>account.id===output.target.accountId))throw screenshotError('SCOPE_UNAUTHORIZED');
  await r2.checkBucket(output.target,auth.sessionId);
  if(!output.confirmed)return {...output,object:null,code:'SCREENSHOT_OBJECT_UNCONFIRMED'};
  const result=await fileApi.run('stat',{source:output.target,key:output.key});
  if(result.state!=='completed')throw screenshotError(result.code??'RESULT_LOOKUP_FAILED');
  const object=result.data?.object;
  if(!object)return {...output,object:null,code:'RESULT_NOT_FOUND'};
  if(!matchScreenshotObject(output,object))return {...output,object:null,code:'RESULT_CHANGED'};
  return {...output,object:{key:output.key,size:Number(object.size),etag:object.etag}};
 }
 async function request(method,params={}){
  if(method==='read')return rules.read();
  if(method==='destinations')return screenshotConnections.choices?await screenshotConnections.choices():
   (await screenshotConnections.connected()).map(({target,label,connected})=>({target,label,connected}));
  if(['save','toggle','delete','dedup','select-default','diagnostics','set-card-limit'].includes(method))return rules.change(method,params);
  if(['retry','reconcile'].includes(method)&&captureUuid(params.operationId))
   return runner.retry(params.operationId,{readOnly:method==='reconcile'});
  if(method==='history-output')return historyOutput(params);
  if(['history-public-urls','history-enable-public-urls','history-connect-domain'].includes(method)){
   const output=await historyOutput(params);
   if(output.target.provider!=='cloudflare')throw screenshotError('SCREENSHOT_PUBLIC_URLS_UNSUPPORTED');
   if(!output.object)throw screenshotError(output.code);
   return historyUrls(method,output,params);
  }
  throw screenshotError('SCREENSHOT_REQUEST_INVALID');
 }
 // Proof runs outside the settings queue. Only acceptance is serialized,
 // so a held bucket check cannot reserve the default or delay a user edit.
 const cloudflareProofs=new Map();
 async function completeDefault(accountId,expectedSession){
  if(!virginScreenshotDefaults(await rules.read()))return;
  const entries=await screenshotConnections.connected();
  async function prove(entry){
   if(entry.connected===false||!Number.isFinite(entry.connectedAt))return;
   const cloudflare=entry.target.provider==='cloudflare';
   const target=cloudflare?entry.target:screenshotTarget({...entry.target,location:redownFolder});
   const binding=async()=>screenshotConnections.bind({outputs:[{target}]},await screenshotConnections.connected())[0];
   if(!cloudflare){
    const {readiness}=entry;
    if(readiness?.state!=='ready'||!readiness.folder?.id||entry.isCurrent?.()===false)return;
    await rules.change('prove-default',{target,current:async()=>{
     const current=await binding();
     if(current?.readiness?.state!=='ready'||current.readiness.folder?.id!==readiness.folder.id||
        current.readiness.checkedAt!==readiness.checkedAt)return false;
     return ()=>entry.isCurrent?.()!==false&&current.isCurrent?.()!==false;
    }});
    return;
   }
   if(accountId?target.accountId!==accountId||entry.sessionId!==expectedSession:!entry.selectedForSetup)return;
   const key=JSON.stringify([entry.sessionId,target.accountId]);
   if(cloudflareProofs.has(key))return cloudflareProofs.get(key);
   const fence=oauth.sessionFence?.();
   if(fence?.()===false)return;
   const proof=(async()=>{
    const auth=await oauth.authority();
    if(auth.sessionId!==entry.sessionId||!auth.accounts.some(account=>account.id===target.accountId))return;
    if(auth.scopeEvidence==='provider-returned'&&!['workers-r2-bucket-item.read','workers-r2-bucket-item.write'].every(scope=>auth.scopes?.includes(scope)))return;
    await r2.checkBucket(target,auth.sessionId);
    await rules.change('prove-default',{target, current:async()=>{
     const current=await binding();
     if(current?.sessionId!==entry.sessionId||!accountId&&!current.selectedForSetup)return false;
     return ()=>fence?.()!==false;
    }});
   })();
   cloudflareProofs.set(key,proof);
   try{await proof;}finally{cloudflareProofs.delete(key);}
  }
  // Basic ready records already carry a folder proof. Consider those first
  // within this observation, before issuing any new R2 verification request.
  await Promise.allSettled(entries.filter(entry=>entry.target.provider!=='cloudflare').map(prove));
  if(virginScreenshotDefaults(await rules.read()))
   await Promise.allSettled(entries.filter(entry=>entry.target.provider==='cloudflare').map(prove));
 }
 return {
  request,settings:rules,completeDefault,
  onCommand(command,tab){if(screenshotCommands.includes(command))void runner.start(command,tab).catch(()=>{});},
  prune:()=>retryCache.prune().catch(()=>{})
 };
}
