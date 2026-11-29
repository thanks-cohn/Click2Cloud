import {safeWorkerDiagnostic} from './deployment.mjs';
import {applyConfigChanges} from '../api/config.mjs';
const setupLocks=new WeakMap();
// initializeCloudflare/loginBegin: emptiness is durable, global and independent of OAuth/inventory.
const hasAssignments=s=>Object.values(s.configs).some(c=>(c.destinations??c.scopes??[]).length>0);
const hasSaved=s=>!!s.product.defaultTarget||hasAssignments(s);
const initialTarget=accountId=>({provider:'cloudflare',connectionId:'cloudflare:'+accountId,accountId,bucketName:'redown',prefix:''});
const savedTargets=s=>[...new Map([s.product.defaultTarget,...Object.values(s.configs).flatMap(c=>(c.destinations??c.scopes??[]).map(d=>d.target))].filter(t=>t?.provider==='cloudflare').map(t=>[targetKey(t),t])).values()];
import {diagnoseCloudflare,hasWorkerWriteScope,hasWorkerCreateScope} from '../auth/cloudflare-oauth.mjs';
import {readBuckets} from './inventory.mjs';
import {fail,digest,remoteDestination} from './wire.mjs';
import {targetKey,scopeKey,normalizeTarget,ancestors} from '../core/menu-identity.mjs';
import {levelHidden} from '../modes/nested/index.mjs';
import {passiveObservation} from '../core/boundary-observation.mjs';

const transientWorkerCodes=new Set(['TRANSPORT_UNAVAILABLE','RESPONSE_INVALID','WORKER_UNAVAILABLE','TRANSIENT_API_FAILURE','SERVICE_UNAVAILABLE','RESOURCE_BUSY']);
const propagatingWorkerCodes=new Set([...transientWorkerCodes,'WORKER_ENDPOINT_MISSING','WORKER_BUILD_MISMATCH']);
const probeRejectedBeforeWrite=new Set(['AUTHORIZATION_DENIED','AUTHORIZATION_REVOKED','CAPABILITY_DENIED','BINDING_MISMATCH','OPERATION_INVALID','ROUTE_DENIED']);
export const readinessProbeRejected=result=>result?.state==='blocked'&&(result.preDispatch===true||probeRejectedBeforeWrite.has(result.code));

export function withCloudflareSetupLock(current,scope,run){
 const key='click2cloud-cloudflare-setup:'+scope;
 if(globalThis.navigator?.locks?.request)return navigator.locks.request(key,run);
 let locks=setupLocks.get(current);
 if(!locks)setupLocks.set(current,locks=new Map());
 const preceding=locks.get(key)??Promise.resolve(),task=preceding.then(run,run);
 locks.set(key,task);
 return task.finally(()=>{if(locks.get(key)===task)locks.delete(key);});
}

// All readiness owners reconcile the same operation through the authenticated
// read path. A missing object can still have a write in flight.
export async function reconcileReadinessProbe(transport,target,operationId,revalidate,{initial,observe}={}){
 const verified=result=>result?.state==='verified'&&result.operationId===operationId;
 await revalidate();
 if(verified(initial))return initial;
 if(readinessProbeRejected(initial))return null;
 for(let attempt=0;attempt<3;attempt++){
  let result;
  try{result=await transport.probeStatus(target,operationId,{signal:AbortSignal.timeout(2500)});}
  catch(error){if(!transientWorkerCodes.has(error.code))throw error;result={state:'uncertain',code:error.code,operationId};}
  passiveObservation(observe,result);
  await revalidate();
  if(verified(result))return result;
  if(attempt===2||!transientWorkerCodes.has(result.code)&&!['READINESS_UNVERIFIED','SERVICE_UNAVAILABLE'].includes(result.code))return null;
  await new Promise(resolve=>setTimeout(resolve,150*2**attempt));
  await revalidate();
 }
}

export async function readWorkerStatus(transport,target,revalidate,{afterDeploy=false,onObservation,sourceBucket,maxAttempts=afterDeploy?8:3}={}){
 const baseDelay=afterDeploy?250:150,retryCodes=afterDeploy?propagatingWorkerCodes:transientWorkerCodes;
 const attempts=[];
 for(let attempt=1;;attempt++){
  const started=performance.now();
  let request;
  const status=await transport.status(target,{sourceBucket,onObservation:event=>{
   request=event;
   passiveObservation(onObservation,{...event,attempt});
  }});
  const durationMs=Math.round(performance.now()-started);
  if(status.state==='READY'||afterDeploy&&status.state==='PREPARED')return status;
  attempts.push({attempt,durationMs,httpStatus:request?.httpStatus??null,
   requestClass:request?.code??'WORKER_CAPABILITY_NOT_SENT'});
  passiveObservation(onObservation,{
   stage:'worker.health',outcome:status.state==='PREPARED'?'pending':'blocked',code:status.code??'WRITE_PROOF_REQUIRED',
   attempt,durationMs});
  if(attempt===maxAttempts||!retryCodes.has(status.code)){
   const exhausted=attempt===maxAttempts&&retryCodes.has(status.code);
   if(afterDeploy&&exhausted)passiveObservation(onObservation,{outcome:'blocked',code:'WORKER_CAPABILITY_RETRY_EXHAUSTED',attempt});
   return {...status,diagnostic:{attempts:attempt,exhausted,firstAttempt:attempts[0],lastAttempt:attempts.at(-1)}};
  }
  await new Promise(resolve=>setTimeout(resolve,Math.min(2000,baseDelay*2**(attempt-1))));
  await revalidate();
 }
}
export function createCloudflareOnboarding({current,oauth,provisioner,transport,inspectBucket,inspectInitialBucketPrivacy,joinInitialPreparation,openShelf=async()=>{},readRequestedTarget=async()=>null,record=async()=>{},history=async()=>[]}){
 const withSetupLock=(scope,run)=>withCloudflareSetupLock(current,scope,run);
 const setupApproved=async accountId=>{const a=await current.readSetupOperation?.('approval:'+accountId);return a?.accountId===accountId&&a.approved===true;};
 // recoverCloudflareDestination: a clicked Depth child is owned by its saved
 // scope, not by the current Default. Other modes retain exact target matching.
 function configuredScope(s,target){
  const depth=(s.configs.depth?.scopes??[]).map(x=>x.target).filter(t=>scopeKey(t)===scopeKey(target)&&target.prefix.startsWith(t.prefix)).sort((a,b)=>a.prefix.length-b.prefix.length)[0];
  const narrow=s.product.show?.nested&&s.product.providerVisibility?.cloudflare
   ?s.configs.nested.destinations.find(row=>!row.hidden&&scopeKey(row.target)===scopeKey(target)&&
     ['',...ancestors(row.target.prefix)].includes(target.prefix)&&!levelHidden(row,target.prefix))?.target:null;
  return depth??savedTargets(s).find(t=>targetKey(t)===targetKey(target))??narrow??null;
 }
 async function destinationApproved(target){
  if(await setupApproved(target.accountId))return true;
  const a=await current.readSetupOperation?.('approval:destination:'+await digest([target.accountId,target.bucketName]));
  return a?.approved===true&&a.accountId===target.accountId&&a.bucketName===target.bucketName;
 }
 async function commit(mutator,key=crypto.randomUUID()){
  const s=await current.read(),next=structuredClone(s);mutator(next.product);
  await current.commitProduct({...next,expectedRevision:s.product.revision,idempotencyKey:'cloudflare:'+key,fingerprint:JSON.stringify(next.product)});
 }
 async function account(accountId){const a=await oauth.authority();if(!a.accounts.some(x=>x.id===accountId))fail('WRONG_ACCOUNT');return a;}
 async function r2(accountId){
  try{const a=await account(accountId),missing=['workers-r2.read'].filter(scope=>!a.scopes?.includes(scope));
   if(Array.isArray(a.scopes)&&missing.length)return {state:'INSUFFICIENT_PERMISSION',code:'INSUFFICIENT_SCOPE',accountId,diagnostic:{code:'INSUFFICIENT_SCOPE',evidence:'verified-grants',missingScopes:missing}};
   const result=await readBuckets(oauth,accountId,{expectedSession:a.sessionId,requiredScopes:['workers-r2.read']});
   if(result.buckets)return {state:'ACTIVE',accountId,buckets:result.buckets};
   const diagnostic=diagnoseCloudflare(result.response,result.body,{context:'r2',scopes:a.scopes,requiredScopes:['workers-r2.read']}),code=diagnostic.code;
   return {state:code==='R2_CONFIRMED_INACTIVE'?'NOT_ACTIVATED':code==='INSUFFICIENT_SCOPE'?'INSUFFICIENT_PERMISSION':['TOKEN_EXPIRED','REAUTH_REQUIRED'].includes(code)?'RECONNECT_REQUIRED':code==='WRONG_ACCOUNT'?'ACCOUNT_AMBIGUOUS':code==='TRANSIENT_API_FAILURE'?'NETWORK_UNAVAILABLE':'UNKNOWN',code,accountId,diagnostic};
  }catch(e){const code=e.code??'TRANSIENT_API_FAILURE';return {state:['AUTH_REQUIRED','REAUTH_REQUIRED','TOKEN_EXPIRED','AUTH_SESSION_CHANGED'].includes(code)?'RECONNECT_REQUIRED':code==='WRONG_ACCOUNT'?'ACCOUNT_AMBIGUOUS':code==='INSUFFICIENT_SCOPE'?'INSUFFICIENT_PERMISSION':code==='TRANSIENT_API_FAILURE'?'NETWORK_UNAVAILABLE':'UNKNOWN',code,accountId,...(e.diagnostic?{diagnostic:e.diagnostic}:{})};}
 }
 const readyCache=new Map();
 async function check(accountId,selectedTarget,{force=true}={}){
  const statusStarted=performance.now(),s=await current.read();accountId??=selectedTarget?.accountId??s.product.defaultTarget?.accountId??s.product.cloudflare.selectedAccountId;let a;try{a=await oauth.authority();}catch(e){const code=e.code??'TRANSIENT_API_FAILURE';return {state:['AUTH_REQUIRED','REAUTH_REQUIRED','TOKEN_EXPIRED'].includes(code)?'RECONNECT_REQUIRED':code==='INSUFFICIENT_SCOPE'?'INSUFFICIENT_PERMISSION':code==='TRANSIENT_API_FAILURE'?'NETWORK_UNAVAILABLE':'UNKNOWN',code,...(e.diagnostic?{diagnostic:e.diagnostic}:{})};}if(!accountId&&!selectedTarget&&a.accounts.length===1)accountId=a.accounts[0].id;const key=JSON.stringify([a.sessionId,accountId,selectedTarget??s.product.defaultTarget]),cached=readyCache.get(key);if(!force&&cached&&Date.now()-cached.checkedAt<10000)return {...cached,fromCache:true,statusCheckMs:Math.round(performance.now()-statusStarted)};const result=await checkFresh(accountId,selectedTarget);if(result.state==='READY'){readyCache.set(key,{...result,checkedAt:Date.now()});if(readyCache.size>16)readyCache.delete(readyCache.keys().next().value);}return {...result,fromCache:false,statusCheckMs:Math.round(performance.now()-statusStarted)};
 }
 async function checkFresh(accountId,selectedTarget){
  const a=await oauth.status(),s=await current.read();accountId??=selectedTarget?.accountId??s.product.defaultTarget?.accountId??s.product.cloudflare.selectedAccountId;
  if(a.state!=='CONNECTED')return {state:'RECONNECT_REQUIRED'};
  if(!accountId||!a.accounts.some(x=>x.id===accountId))return {state:'ACCOUNT_AMBIGUOUS',...(accountId?{code:'WRONG_ACCOUNT'}:{}),accounts:a.accounts};
  const readiness=await r2(accountId);if(readiness.state!=='ACTIVE')return readiness;
  const choices=savedTargets(s).filter(t=>t.accountId===accountId),target=selectedTarget??s.product.defaultTarget??(choices.length===1?choices[0]:null);
  if(target){if(target.provider!=='cloudflare'||target.accountId!==accountId)return {state:'CHOOSE_DESTINATION',accountId};
   if(!readiness.buckets.some(b=>b.name===target.bucketName))return {state:'DESTINATION_UNAVAILABLE',accountId,target,code:'SELECTED_BUCKET_MISSING'};
   const worker=await transport.status(target);if(worker.state!=='READY'&&s.product.cloudflare.initialized.includes(accountId)&&!await setupApproved(accountId))return {state:'SETUP_APPROVAL_RECORD_MISSING',code:'SETUP_APPROVAL_RECORD_MISSING',accountId,target,worker};return {state:worker.state==='READY'?'READY':'REPAIR_REQUIRED',accountId,target,worker};
  }
  const state=hasSaved(s)?'CHOOSE_DESTINATION':await setupApproved(accountId)?'SETUP_RESUME_REQUIRED':s.product.cloudflare.initialized.includes(accountId)?'SETUP_APPROVAL_RECORD_MISSING':'SETUP_APPROVAL_REQUIRED';return {state,...(state==='SETUP_APPROVAL_RECORD_MISSING'?{code:state}:{}),accountId};
 }
 // GUI Connect and its persisted recovery use the same scoped setup operation.
 async function initialize(options={}){
  const auth=await oauth.authority(),s=await current.read();
  if(options.expectedSession&&options.expectedSession!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
  const configured=savedTargets(s),preferred=s.product.defaultTarget?.accountId??s.product.cloudflare.selectedAccountId;
  const accountId=preferred??(new Set(configured.map(t=>t.accountId)).size===1?configured[0]?.accountId:null)??(auth.accounts.length===1?auth.accounts[0].id:null);
  if(!accountId)return {state:'blocked',code:'ACCOUNT_AMBIGUOUS'};
  if(options.expectedAccountId&&options.expectedAccountId!==accountId)return {state:'blocked',code:'DESTINATIONS_CHANGED_DURING_SETUP'};
  if(!auth.accounts.some(a=>a.id===accountId))return {state:'blocked',code:'WRONG_ACCOUNT'};
  return withSetupLock(accountId,()=>initializeAccount(accountId,{...options,expectedSession:auth.sessionId}));
 }
 async function initializeAccount(accountId,{resume=false,authorizeSetup=false,expectedSession,expectedTarget,previousOutcome,onObservation}={}){
  const auth=await account(accountId);const s=await current.read(),configured=savedTargets(s);
  if(auth.sessionId!==expectedSession)fail('AUTHORIZATION_REVOKED');
  passiveObservation(onObservation,{outcome:'ok',code:'CLOUDFLARE_ACCOUNT_VERIFIED'});
  if(s.product.defaultTarget&&(s.product.defaultTarget.provider!=='cloudflare'||s.product.defaultTarget.accountId!==accountId))return {state:'blocked',code:'DEFAULT_ACCOUNT_MISMATCH'};
  const targets=configured.filter(t=>t.accountId===accountId);
  // Link a legacy default-only target locally, without requiring cloud mutations.
  if(s.product.defaultTarget&&!hasAssignments(s)){const next=applyConfigChanges(s,[{type:'createDestination',mode:'simple',target:s.product.defaultTarget}]);await current.commitProduct({...next,expectedRevision:s.product.revision,idempotencyKey:'link-default:'+s.product.revision,fingerprint:targetKey(s.product.defaultTarget)});}
  const target=s.product.defaultTarget??(targets.length===1?targets[0]:null);
  const intended=target??initialTarget(accountId);
  if(expectedTarget&&targetKey(intended)!==targetKey(expectedTarget))return {state:'blocked',code:'DESTINATIONS_CHANGED_DURING_SETUP'};
  if(!target&&hasSaved(s))return {state:'blocked',code:'CHOOSE_DESTINATION',accountId};
  let readiness=await check(accountId,target);
  for(let retry=0;retry<2&&['TRANSIENT_API_FAILURE','PROVIDER_RESPONSE_INVALID','R2_STATUS_UNKNOWN'].includes(readiness.code);retry++){
   if(!authorizeSetup&&!resume)break;
   passiveObservation(onObservation,{outcome:'blocked',code:readiness.code,httpStatus:readiness.diagnostic?.httpStatus});
   await new Promise(resolve=>setTimeout(resolve,150*2**retry));
   if((await account(accountId)).sessionId!==expectedSession)fail('AUTHORIZATION_REVOKED');
   readiness=await check(accountId,target);
  }
  if(readiness.state==='READY')return {state:'completed',code:'CLOUDFLARE_READY',target:readiness.target};
  if(!['SETUP_APPROVAL_REQUIRED','SETUP_RESUME_REQUIRED','SETUP_APPROVAL_RECORD_MISSING','REPAIR_REQUIRED','CHOOSE_DESTINATION'].includes(readiness.state)){
   passiveObservation(onObservation,{outcome:'blocked',code:readiness.code??readiness.state,httpStatus:readiness.diagnostic?.httpStatus});
   return {state:'blocked',code:readiness.code??readiness.state,stage:readiness.worker?'worker-readiness':'r2-readiness',accountId,...(readiness.diagnostic?{diagnostic:readiness.diagnostic}:{})};
  }
  if(readiness.worker?.code==='WORKER_UPGRADE_APPROVAL_REQUIRED')return {state:'blocked',code:readiness.worker.code,accountId,target,worker:readiness.worker};
  // Called only after the canonical Login's human consent and provisioning
  // authorization. Passive status/boot/refresh can never establish approval.
  if(authorizeSetup&&(target||!s.product.cloudflare.initialized.includes(accountId))&&!await setupApproved(accountId)){
   await current.writeSetupOperation('approval:'+accountId,{accountId,approved:true});
   passiveObservation(onObservation,{outcome:'ok',code:'CLOUDFLARE_SETUP_AUTHORIZED'});
  }
  if(!await setupApproved(accountId))return {state:'blocked',code:s.product.cloudflare.initialized.includes(accountId)?'SETUP_APPROVAL_RECORD_MISSING':'SETUP_APPROVAL_REQUIRED',accountId,target};
  const chosen=intended;
  const pointer=await current.readSetupOperation?.('initialization:'+accountId),pending=pointer&&await current.readSetupOperation?.(accountId+':'+pointer.idempotencyKey);
  const failure=safeWorkerDiagnostic(pending?.failure);resume=resume||!!(failure&&auth.scopeEvidence==='provider-returned'&&auth.scopes?.includes('workers-scripts.admin')&&failure.sessionScopes.length>0&&!failure.sessionScopes.includes('workers-scripts.admin'));if(failure&&!resume)return {state:'blocked',code:failure.code,accountId,diagnostic:failure};
  const idempotencyKey=pending&&!pending.result&&targetKey(pending.target)===targetKey(chosen)?pointer.idempotencyKey:'v1:'+crypto.randomUUID();
  await current.writeSetupOperation?.('initialization:'+accountId,{idempotencyKey});
  return setupLocked({accountId,target,repair:!!target,automatic:true,resume,expectedSession,bootstrapSubdomain:authorizeSetup,onObservation,previousOutcome,expectedRevision:(await current.read()).product.revision,idempotencyKey});
 }
 function setup(params){return withSetupLock(params.accountId,()=>setupLocked(params));}
 async function setupLocked({accountId,expectedRevision,idempotencyKey,repair=false,target:repairTarget,automatic=false,resume=false,expectedSession,bootstrapSubdomain=false,onObservation,previousOutcome}){
  const started=performance.now(),auth=await account(accountId);let s=await current.read();
  if(expectedSession&&auth.sessionId!==expectedSession)fail('AUTHORIZATION_REVOKED');
  const setupId=accountId+':'+idempotencyKey,prior=await current.readSetupOperation?.(setupId);
  if(prior?.result){if(prior.accountId!==accountId||repairTarget&&targetKey(prior.target)!==targetKey(repairTarget))fail('IDEMPOTENCY_CONFLICT');if(!savedTargets(s).some(t=>targetKey(t)===targetKey(prior.target)))return {state:'blocked',code:'SETUP_RESULT_STALE'};return prior.result;}
  if(s.product.revision!==expectedRevision)fail('REVISION_CONFLICT');
  if(s.product.cloudflare.initialized.includes(accountId)&&!await setupApproved(accountId))return {state:'blocked',code:'SETUP_APPROVAL_RECORD_MISSING',accountId};
  const selected=s.product.defaultTarget,configured=savedTargets(s).filter(t=>t.accountId===accountId);
  if(selected&&(selected.provider!=='cloudflare'||selected.accountId!==accountId))fail('WRONG_ACCOUNT');
  if(repairTarget&&(!repair||!configured.some(t=>targetKey(t)===targetKey(repairTarget))))fail('TARGET_NOT_CONFIGURED');
  const original=repairTarget??selected??(configured.length===1?configured[0]:null);
  if(!original&&hasSaved(s))return {state:'blocked',code:'CHOOSE_DESTINATION',accountId};
  const target=original??initialTarget(accountId),initial=!original;
  if(prior&&targetKey(prior.target)!==targetKey(target))fail('IDEMPOTENCY_CONFLICT');
  return withSetupLock(scopeKey(target),async()=>{
  if((await oauth.authority()).sessionId!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
  if((await current.read()).product.revision!==expectedRevision)fail('REVISION_CONFLICT');
  const status=await r2(accountId);if(status.state!=='ACTIVE')return {state:'blocked',code:status.code??status.state,diagnostic:status.diagnostic};
  const observe=(outcome,code,httpStatus)=>passiveObservation(onObservation,{outcome,code,httpStatus});
  observe('ok',status.buckets.length?'CLOUDFLARE_R2_ACTIVE':'CLOUDFLARE_R2_EMPTY');
  if(!automatic&&!await setupApproved(accountId)){if(typeof current.writeSetupOperation!=='function')fail('SETUP_LEDGER_UNAVAILABLE');await current.writeSetupOperation('approval:'+accountId,{accountId,approved:true});}
  const missing=['workers-r2.write'].filter(scope=>!auth.scopes?.includes(scope));if(!hasWorkerWriteScope(auth.scopes))missing.push('workers-scripts.write');
  if(initial&&!status.buckets.some(b=>b.name===target.bucketName)&&!hasWorkerCreateScope(auth.scopes)){const diagnostic=safeWorkerDiagnostic({operation:'script-upload',workerIntent:'create',code:'WORKER_CREATE_PERMISSION_REQUIRED',classification:'OAUTH_SCOPE_MISSING',missingScopes:['workers-scripts.admin'],grantedScopes:auth.scopes,scopeEvidence:auth.scopeEvidence,selectedAccountVerified:true});return {state:'blocked',code:diagnostic.code,accountId,target,diagnostic};}
  if(!Array.isArray(auth.scopes)||missing.length)return {state:'blocked',code:'INSUFFICIENT_SCOPE',diagnostic:{code:'INSUFFICIENT_SCOPE',missingScopes:missing}};
  if(automatic&&!await setupApproved(accountId))return {state:'blocked',code:'SETUP_APPROVAL_REQUIRED',accountId};
  const exists=status.buckets.some(b=>b.name===target.bucketName);
  if(exists)observe('ok','CLOUDFLARE_BUCKET_DISCOVERED');
  if(!exists&&!initial)return {state:'blocked',code:'DESTINATION_UNAVAILABLE'};
  if(!exists&&prior&&prior.stage!=='approved')return {state:'uncertain',code:'BUCKET_CREATE_UNCONFIRMED'};
  const active=await current.readSetupOperation?.('initialization:'+accountId),activeRecord=active&&await current.readSetupOperation?.(accountId+':'+active.idempotencyKey);
  if(!prior&&activeRecord&&!activeRecord.result&&targetKey(activeRecord.target)===targetKey(target)&&active.idempotencyKey!==idempotencyKey)return {state:'blocked',code:'SETUP_IN_PROGRESS',operationId:activeRecord.operationId};
  await current.writeSetupOperation?.('initialization:'+accountId,{idempotencyKey});
  let progressRecord=prior??{};
  const progress=async(stage,extra={})=>{progressRecord={...progressRecord,accountId,target,stage,...extra};await current.writeSetupOperation?.(setupId,progressRecord);};
  const rememberFailure=(stage,code,diagnostic)=>{
   const failure={stage,code,observedAt:Date.now(),...(diagnostic?{diagnostic}:{})};
   return progress(stage,{firstFailure:progressRecord.firstFailure??failure,lastFailure:failure});
  };
  if(prior?.stage==='worker-prepared'&&!prior.firstFailure&&previousOutcome?.code==='TRANSPORT_UNAVAILABLE')
   await progress(prior.stage,{firstFailure:{stage:prior.stage,code:previousOutcome.code,observedAt:null}});
  const stillSelected=async()=>{if((await oauth.authority()).sessionId!==auth.sessionId||!await setupApproved(accountId))fail('AUTHORIZATION_REVOKED');const now=await current.read();if(initial){if(hasSaved(now))fail('DESTINATIONS_CHANGED_DURING_SETUP');}else if(!savedTargets(now).some(t=>targetKey(t)===targetKey(target))||targetKey(now.product.defaultTarget??{})!==targetKey(selected??{}))fail('DESTINATIONS_CHANGED_DURING_SETUP');return now;};
  // This ledger is written by confirmed setup or the disclosed, verified Connect
  // flow. Status checks and native clicks cannot grant themselves setup authority.
  if(typeof current.writeSetupOperation!=='function'||typeof current.readSetupOperation!=='function')fail('SETUP_LEDGER_UNAVAILABLE');
  if(!automatic&&!await setupApproved(accountId))await current.writeSetupOperation('approval:'+accountId,{accountId,approved:true});
  const resumingProbe=prior?.stage==='probe-dispatched';
  const recovered=resumingProbe?await reconcileReadinessProbe(transport,target,prior.operationId,stillSelected):null;
  if(resumingProbe&&!recovered)return {state:'uncertain',code:'SETUP_PROBE_REQUIRES_INSPECTION',operationId:prior.operationId};
  if(!prior)await progress('approved');
  await stillSelected();
  if(initial&&exists&&inspectInitialBucketPrivacy&&(!prior||['approved','bucket-create-dispatched'].includes(prior.stage))){
   try{
    if(!await inspectInitialBucketPrivacy(target,auth.sessionId))
     return {state:'blocked',code:'INITIAL_BUCKET_PUBLIC',stage:'destination-selection',accountId,target};
   }catch(error){
    return {state:'blocked',code:error.code??'PUBLIC_DOMAIN_CHECK_INCOMPLETE',stage:'destination-selection',accountId,target};
   }
  }
  if(!exists){
   await progress('bucket-create-dispatched');
   observe('started','CLOUDFLARE_BUCKET_CREATE_STARTED');
   let accepted=false,diagnostic;
   try{
    const r=await oauth.request('/accounts/'+encodeURIComponent(accountId)+'/r2/buckets',{
     method:'POST',expectedSession:auth.sessionId,requiredScopes:['workers-r2.write'],
     headers:{'content-type':'application/json'},body:JSON.stringify({name:target.bucketName})
    });
    const creation=await r.json().catch(()=>null);
    accepted=r.ok&&creation?.success===true;
    if([400,403,422].includes(r.status))diagnostic=diagnoseCloudflare(r,creation,{context:'r2'});
   }catch(error){
    if(['REAUTH_REQUIRED','TOKEN_EXPIRED','INSUFFICIENT_SCOPE','AUTH_SESSION_CHANGED','WRONG_ACCOUNT'].includes(error.code))
     diagnostic={...error.diagnostic,code:error.code};
   }
   if(diagnostic){
    observe('blocked',diagnostic.code,diagnostic.httpStatus);
    await progress('approved');
    return {state:'blocked',code:diagnostic.code,stage:'bucket-creation',accountId,diagnostic};
   }
   for(let attempt=0;!accepted&&attempt<3;attempt++){
    if(attempt)await new Promise(resolve=>setTimeout(resolve,150*2**(attempt-1)));
    await stillSelected();
    const again=await r2(accountId);
    accepted=again.state==='ACTIVE'&&again.buckets.some(b=>b.name===target.bucketName);
   }
   if(!accepted){
    await rememberFailure('bucket-create-dispatched','BUCKET_CREATE_UNCONFIRMED');
    return {state:'uncertain',code:'BUCKET_CREATE_UNCONFIRMED',accountId,target};
   }
  }
  observe('ok','CLOUDFLARE_BUCKET_VERIFIED');
  if(!recovered&&!['worker-prepared','worker-preparation-blocked'].includes(prior?.stage))await progress('bucket-confirmed');
  await stillSelected();const provisioningStarted=performance.now();
  if(!recovered){
   for(let attempt=0;;attempt++){
    try{
     await provisioner.prepare(target,{approved:true,rebuild:repair&&!automatic,
      retryDenied:resume||repair&&!automatic||attempt>0,bootstrapSubdomain:initial&&bootstrapSubdomain,
      expectedSession:auth.sessionId,onObservation});
     break;
    }catch(error){
     const diagnostic=safeWorkerDiagnostic(error.diagnostic);
     if(!diagnostic)throw error;
     observe('blocked',diagnostic.code,diagnostic.httpStatus);
     if(attempt<2&&['TRANSIENT_API_FAILURE','CLOUDFLARE_RESPONSE_INVALID','TOKEN_EXPIRED'].includes(diagnostic.code)){
      await new Promise(resolve=>setTimeout(resolve,200*2**attempt));
      await stillSelected();
      continue;
     }
     await rememberFailure('worker-preparation-blocked',diagnostic.code,{httpStatus:diagnostic.httpStatus});
     await progress('worker-preparation-blocked',{failure:diagnostic});
     return {state:'blocked',code:diagnostic.code,accountId,target,diagnostic};
    }
   }
  }
  const provisionMs=Math.round(performance.now()-provisioningStarted);
  if(!recovered){
   delete progressRecord.failure;await progress('worker-prepared');
   observe('ok','CLOUDFLARE_WORKER_PREPARED');
   // workers.dev route propagation can briefly return non-JSON after a successful
   // upload. Retry only read-only capabilities, never a write/probe dispatch.
   await stillSelected();
   const capability=await readWorkerStatus(transport,target,stillSelected,{afterDeploy:true,onObservation});
   if(!['READY','PREPARED'].includes(capability.state)){
    const code=capability.code??'WORKER_NOT_READY';
    await rememberFailure('worker-prepared',code,capability.diagnostic);
    return {state:'blocked',code,stage:'worker-capability',accountId,target};
   }
   observe('ok','CLOUDFLARE_WORKER_CAPABILITY_VERIFIED');
  }
  await stillSelected();
  const operationId=prior?.operationId??crypto.randomUUID();
  try{
   let probe=recovered;
   if(!probe){
    await progress('probe-dispatched',{operationId,probeOutcome:'uncertain'});
    const initialProbe=await transport.probe({target,operationId,authorize:async()=>{try{await stillSelected();return true;}catch{return false;}}});
    if(readinessProbeRejected(initialProbe)){
     await progress('worker-prepared',{operationId,probeOutcome:'not-written'});
     return {state:'blocked',code:initialProbe.code,operationId};
    }
    probe=await reconcileReadinessProbe(transport,target,operationId,stillSelected,{initial:initialProbe});
    if(!probe){
     passiveObservation(record,{...initialProbe,kind:'readiness',timings:{...initialProbe.timings,provisionMs}});
     const code=initialProbe.code??'READINESS_WRITE_UNVERIFIED';
     await rememberFailure('probe-dispatched',code);
     return {state:'uncertain',code,operationId,accountId,target};
    }
   }
   passiveObservation(record,{...probe,kind:'readiness',timings:{...probe.timings,provisionMs}});
   observe('ok','CLOUDFLARE_PROBE_VERIFIED');
   await stillSelected();await provisioner.markVerified(target,auth.sessionId);
   const latest=await stillSelected(),changes=[];
   if(initial){changes.push({type:'createDestination',mode:'simple',target,label:'redown'},{type:'makeDefault',target});}
   else if(selected&&!hasAssignments(latest))changes.push({type:'createDestination',mode:'simple',target:selected});
   const next=changes.length?applyConfigChanges(latest,changes):structuredClone(latest);
   if(initial)next.product.cloudflare.selectedAccountId=accountId;next.product.cloudflare.initialized=[...new Set([...next.product.cloudflare.initialized,accountId])];next.product.cloudflare.pending=next.product.cloudflare.pending.filter(x=>x!==accountId);
   await current.commitProduct({...next,expectedRevision:latest.product.revision,idempotencyKey:'setup-complete:'+setupId,fingerprint:JSON.stringify({target,changes})});
   readyCache.clear();const result={state:'completed',code:'CLOUDFLARE_READY',accountId,target,provisionMs,probe:probe.receipt,durationMs:Math.round(performance.now()-started)};await progress('complete',{operationId,probeOutcome:'verified',result});return result;
  }catch(e){return {state:'uncertain',code:'SETUP_COMPLETION_PENDING',cause:/^[A-Z_]+$/.test(e.code??'')?e.code:'LOCAL_COMPLETION_UNCONFIRMED',operationId};}
  });
 }
 async function rememberDestinationApproval(target){
  await account(target.accountId);
  if(!configuredScope(await current.read(),target))fail('TARGET_NOT_CONFIGURED');
  if(!await destinationApproved(target)){
   const bucketKey=await digest([target.accountId,target.bucketName]);
   await current.writeSetupOperation('approval:destination:'+bucketKey,{accountId:target.accountId,bucketName:target.bucketName,approved:true});
  }
 }
 const saveReadiness=new Map(),saveFlights=new Map();
 async function ensureSaveReady(target,{authorize=async()=>true,signal,onObservation}={}){
  const auth=await account(target.accountId),key=JSON.stringify([auth.sessionId,targetKey(target)]);
  const report=(outcome,code)=>passiveObservation(onObservation,{stage:'worker.readiness',outcome,code});
  const cached=saveReadiness.get(key);
  if(cached&&(await transport.authorizeReady?.(target,cached))?.authorizedTargets?.length){
   report('ok','WORKER_READY_REUSED');
   return {state:'completed',code:'WORKER_READY_REUSED'};
  }
  saveReadiness.delete(key);
  signal?.throwIfAborted();
  if(!await authorize())return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
  let flight=saveFlights.get(key);
  const joined=!!flight;
  report('started',joined?'WORKER_PREPARATION_JOINED':'WORKER_READINESS_CHECK');
  if(!flight){
   flight=(async()=>{
    const options={target,expectedSession:auth.sessionId,preserveReadyScope:true,onObservation};
    let result=await recoverDestination(options);
    for(let retry=0;retry<2&&result.state==='blocked'&&
     (['TRANSIENT_API_FAILURE','CLOUDFLARE_RESPONSE_INVALID','TOKEN_EXPIRED'].includes(result.code)||
      result.stage==='worker-capability'&&transientWorkerCodes.has(result.code));retry++){
     report('started','WORKER_PREPARATION_RECONCILING');
     await new Promise(resolve=>setTimeout(resolve,200*2**retry));
     result=await recoverDestination(options);
    }
    return result;
   })().finally(()=>saveFlights.delete(key));
   saveFlights.set(key,flight);
  }
  const result=await flight;
  signal?.throwIfAborted();
  report(result.state==='completed'?'ok':result.state,result.code);
  if((await account(target.accountId)).sessionId!==auth.sessionId)return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
  if(result.state==='completed'&&result.readiness?.state==='READY'){
   if(saveReadiness.size>=32)saveReadiness.delete(saveReadiness.keys().next().value);
   saveReadiness.set(key,result.readiness);
  }
  return result;
 }
 async function primeConfigured(accountIds,{resumeOnly=false}={}){
  const state=await current.read();
  if(!state.product.providerVisibility?.cloudflare)return;
  const visible=['simple','nested','depth'].flatMap(mode=>state.product.show[mode]
   ?(state.configs[mode].destinations??state.configs[mode].scopes).filter(row=>!row.hidden).map(row=>row.target):[]);
  const targets=new Map();
  for(const target of [state.product.defaultTarget,...visible]){
   if(target?.provider!=='cloudflare'||!accountIds.includes(target.accountId))continue;
   const key=scopeKey(target);
   if(!targets.has(key))targets.set(key,target);
  }
  // On-demand saves can start immediately for any other bucket.
  for(const target of [...targets.values()].slice(0,8))try{
   if(resumeOnly){
    const plan=await provisioner.lookup(target);
    if(!plan)continue;
    const pointer=await current.readSetupOperation('destination-recovery:'+await digest([target.accountId,target.bucketName]));
    const progress=pointer&&await current.readSetupOperation(target.accountId+':'+pointer.idempotencyKey);
    if(!progress||progress.result||!['pending','ready'].includes(plan.state))continue;
   }
   await ensureSaveReady(target);
  }catch{/* An independently requested save can retry. */}
 }
 // Owning API: recoverCloudflareDestination. This is the existing per-bucket
 // provisioner/probe transition, with an immutable selected target and its own
 // crash ledger. It never initializes redown, edits Default, or retains a URL.
 // A verified probe is resumed by operation ID; an uncertain probe is never
 // replayed. A completed ledger is not current readiness evidence.
 function recoverDestination(options){const target=normalizeTarget(options.target);remoteDestination(target);return withSetupLock(scopeKey(target),()=>recoverDestinationLocked({...options,target}));}
 async function recoverDestinationLocked({target,expectedRevision,idempotencyKey,authorizeSetup=false,screenshotUpgrade=false,preserveReadyScope=false,expectedSession,onObservation}){
  const accountId=target.accountId,auth=await account(accountId),s=await current.read();
  const blocked=(code,extra={})=>({state:'blocked',code,accountId,target,
   ...(['AUTH_REQUIRED','REAUTH_REQUIRED','TOKEN_EXPIRED','AUTHORIZATION_REVOKED','AUTH_SESSION_CHANGED'].includes(code)?{requiredAction:'RECONNECT_CLOUDFLARE'}:{}),
   ...(code==='INSUFFICIENT_SCOPE'?{requiredAction:'VERIFY_CLOUDFLARE_PERMISSIONS'}:{}),...extra});
  if(expectedSession&&auth.sessionId!==expectedSession)return blocked('AUTHORIZATION_REVOKED');
  if(expectedRevision!==undefined&&s.product.revision!==expectedRevision)return blocked('REVISION_CONFLICT');
  if(!screenshotUpgrade&&!configuredScope(s,target))return blocked('TARGET_NOT_CONFIGURED');
  const plan=await provisioner.lookup?.(target);
  const screenshotScope=screenshotUpgrade&&plan?.accountId===accountId&&plan.bucketName===target.bucketName&&
    (!plan.prefixScope||target.prefix.startsWith(plan.prefixScope+'/'))?target:null;
  const selectedScope=state=>screenshotScope??configuredScope(state,target);
  const scope=selectedScope(s);
  if(!scope)return blocked('TARGET_NOT_CONFIGURED');
  if(screenshotUpgrade&&(!authorizeSetup||!screenshotScope))return blocked('SCREENSHOT_WORKER_UPDATE_REQUIRED');
  const bucketKey=await digest([accountId,target.bucketName]),approvalKey='approval:destination:'+bucketKey;
  const retainApproval=()=>current.writeSetupOperation?.(approvalKey,{accountId,bucketName:target.bucketName,approved:true});
  const observed=await readWorkerStatus(transport,target,async()=>{
   if((await oauth.authority()).sessionId!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
  },{onObservation});
  if((await oauth.authority()).sessionId!==auth.sessionId)return blocked('AUTHORIZATION_REVOKED');
  const expandScope=authorizeSetup&&!screenshotUpgrade&&!!plan?.prefixScope&&!preserveReadyScope;
  const update=screenshotUpgrade&&observed.screenshotTransfer!=='signed-png-fan-out-v1'&&!transport.screenshotWorkerCurrent(plan);
  const initialStatus=expandScope?{state:'blocked',code:'WORKER_DESTINATION_SCOPE_REQUIRED'}:
   update?{state:'blocked',code:'WORKER_UPGRADE_APPROVAL_REQUIRED'}:observed;
  if(initialStatus.state==='READY'){
   if(authorizeSetup&&!await destinationApproved(target))await retainApproval();
   return {state:'completed',code:'CLOUDFLARE_READY',accountId,target,readiness:initialStatus,reused:true};
  }
  if(initialStatus.code==='WORKER_DESTINATION_SCOPE_REQUIRED'&&!expandScope)return blocked(initialStatus.code,{requiredAction:'CONFIRM_SCOPE_CHANGE'});
  const incompatible=initialStatus.code==='WORKER_PROTOCOL_INCOMPATIBLE',missingEndpoint=initialStatus.code==='WORKER_ENDPOINT_MISSING';
  const requiresUpgrade=incompatible||['WORKER_UPGRADE_APPROVAL_REQUIRED','WORKER_BUILD_MISMATCH'].includes(initialStatus.code);
  if(requiresUpgrade&&!authorizeSetup&&!incompatible)return blocked(initialStatus.code,{requiredAction:'AUTHORIZE_WORKER_UPGRADE'});
  const requiresSigningRepair=['CAPABILITY_DENIED','WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'].includes(observed.code);
  if(requiresSigningRepair&&!authorizeSetup)return blocked(initialStatus.code,{requiredAction:'AUTHORIZE_WORKER_REPAIR'});
  // Temporary inability to inspect a known Worker is not evidence it needs
  // redeployment. An exact readiness check is enough for the routine path.
  if(initialStatus.code&&!expandScope&&!requiresUpgrade&&!requiresSigningRepair&&!missingEndpoint&&!['WORKER_SETUP_REQUIRED','WRITE_PROOF_REQUIRED','WORKER_NOT_READY'].includes(initialStatus.code))
   return blocked(initialStatus.code,{stage:'worker-capability'});
  // PREPARED comes from a signed, compatible Worker at this exact destination.
  // Refreshing its write proof neither manages infrastructure nor widens scope.
  const proofOnly=!authorizeSetup&&!screenshotUpgrade&&initialStatus.state==='PREPARED'&&plan?.state==='ready';
  const canContinue=async candidate=>{
   if(!proofOnly)return destinationApproved(candidate);
   const retained=await provisioner.lookup(candidate);
   return retained?.state==='ready'&&retained.name===plan.name&&retained.url===plan.url&&
    retained.secret===plan.secret&&retained.codeDigest===plan.codeDigest&&retained.protocol===plan.protocol&&
    retained.prefixScope===plan.prefixScope&&retained.accountId===plan.accountId&&retained.bucketName===plan.bucketName;
  };
  if(inspectBucket){
   if(await inspectBucket(target,auth)!==true)return blocked('AUTHORIZATION_DENIED');
  }else{
   const status=await r2(accountId);
   if(status.state!=='ACTIVE')return blocked(status.code??status.state,{diagnostic:status.diagnostic});
   if(!status.buckets.some(b=>b.name===target.bucketName))return blocked('SELECTED_BUCKET_MISSING');
  }
  if(typeof current.writeSetupOperation!=='function'||typeof current.readSetupOperation!=='function')return blocked('SETUP_LEDGER_UNAVAILABLE');
  if(!proofOnly&&!await destinationApproved(target)){
   if(!authorizeSetup)return blocked('SETUP_APPROVAL_REQUIRED',{requiredAction:'AUTHORIZE_EXACT_DESTINATION_SETUP'});
   await retainApproval();
  }
  const missing=['workers-r2.write'].filter(x=>!auth.scopes?.includes(x));
  if(!proofOnly&&!hasWorkerWriteScope(auth.scopes))missing.push('workers-scripts.write');
  if(!Array.isArray(auth.scopes)||missing.length)return blocked('INSUFFICIENT_SCOPE',{diagnostic:{code:'INSUFFICIENT_SCOPE',missingScopes:missing}});
  const pointerKey='destination-recovery:'+bucketKey;let pointer=await current.readSetupOperation(pointerKey);
  let existing=pointer&&await current.readSetupOperation(accountId+':'+pointer.idempotencyKey);
  async function reconcileOtherPrefixProbe(pending,pendingPointer){
   const probeTarget=normalizeTarget(pending.target),probeScope=configuredScope(s,probeTarget),operationId=pending.operationId;
   if(!probeScope||typeof operationId!=='string'||!operationId)return blocked('PROVISION_RECONCILE_REQUIRED',{setupTarget:probeTarget});
   if(pending.scopeTarget&&targetKey(pending.scopeTarget)!==targetKey(probeScope))return blocked('DESTINATIONS_CHANGED_DURING_SETUP',{setupTarget:probeTarget});
   const stillAuthorized=async()=>{
    if((await oauth.authority()).sessionId!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
    const now=await current.read(),clickedScope=selectedScope(now),originalScope=configuredScope(now,probeTarget);
    if(!clickedScope||targetKey(clickedScope)!==targetKey(scope)||!originalScope||targetKey(originalScope)!==targetKey(probeScope)||!await canContinue(target)||!await canContinue(probeTarget))fail('DESTINATIONS_CHANGED_DURING_SETUP');
   };
   try{
    const probe=await reconcileReadinessProbe(transport,probeTarget,operationId,stillAuthorized);
    if(!probe)return {state:'uncertain',code:'SETUP_PROBE_REQUIRES_INSPECTION',accountId,target,probeTarget,operationId};
    await provisioner.markVerified(probeTarget,auth.sessionId);await stillAuthorized();
    const originalReadiness=await readWorkerStatus(transport,probeTarget,stillAuthorized,{onObservation});await stillAuthorized();
    const readiness=await readWorkerStatus(transport,target,stillAuthorized,{onObservation});await stillAuthorized();
    if(originalReadiness.state!=='READY'||readiness.state!=='READY')return blocked(readiness.code??originalReadiness.code??'WORKER_NOT_READY',{stage:'post-probe-readiness',probeTarget,operationId});
    const result={state:'completed',code:'CLOUDFLARE_READY',accountId,target,probeTarget,readiness,probe:probe.receipt,operationId,resumed:true};
    await current.writeSetupOperation(accountId+':'+pendingPointer.idempotencyKey,{...pending,stage:'complete',probeOutcome:'verified',result:{...result,target:probeTarget,readiness:originalReadiness}});
    readyCache.clear();return result;
   }catch(error){return {state:'uncertain',code:'SETUP_COMPLETION_PENDING',cause:/^[A-Z_]+$/.test(error.code??'')?error.code:'PROBE_RECONCILIATION_UNCONFIRMED',accountId,target,probeTarget,operationId};}
  }
  async function resumeOtherPrefixSetup(pending,pendingPointer){
   const setupTarget=normalizeTarget(pending.target),setupScope=configuredScope(s,setupTarget);
   if(!setupScope||pending.scopeTarget&&targetKey(pending.scopeTarget)!==targetKey(setupScope))return blocked('DESTINATIONS_CHANGED_DURING_SETUP',{setupTarget});
   const resumed=await recoverDestinationLocked({target:setupTarget,expectedRevision:s.product.revision,idempotencyKey:pendingPointer.idempotencyKey});
   if(resumed.state!=='completed')return {...resumed,target,setupTarget};
   const stillAuthorized=async()=>{
    const now=await current.read(),clickedScope=selectedScope(now);
    if((await oauth.authority()).sessionId!==auth.sessionId||!clickedScope||targetKey(clickedScope)!==targetKey(scope)||!await canContinue(target))fail('DESTINATIONS_CHANGED_DURING_SETUP');
   };
   let readiness;
   try{
    await stillAuthorized();readiness=await readWorkerStatus(transport,target,stillAuthorized,{onObservation});await stillAuthorized();
   }catch(error){
    if(error.code==='DESTINATIONS_CHANGED_DURING_SETUP')return blocked(error.code,{setupTarget});
    throw error;
   }
   if(readiness.state!=='READY')return blocked(readiness.code??'WORKER_NOT_READY',{stage:'post-probe-readiness',setupTarget});
   return {...resumed,target,probeTarget:setupTarget,readiness,resumed:true};
  }
  if(!pointer){
   const legacyPointer=await current.readSetupOperation('initialization:'+accountId),legacy=legacyPointer&&await current.readSetupOperation(accountId+':'+legacyPointer.idempotencyKey);
   if(legacy?.accountId===accountId&&legacy.target&&scopeKey(legacy.target)===scopeKey(target)){
    if(!plan&&['worker-prepared','probe-dispatched','complete'].includes(legacy.stage))
     return blocked('WORKER_PLAN_RECORD_MISSING',{requiredAction:'RESTORE_OWNED_WORKER_RECORD'});
    if(!legacy.result){
     if(targetKey(legacy.target)===targetKey(target)){pointer=legacyPointer;existing=legacy;}
     else return legacy.stage==='probe-dispatched'?reconcileOtherPrefixProbe(legacy,legacyPointer):resumeOtherPrefixSetup(legacy,legacyPointer);
    }
   }
  }
  if(existing&&(existing.accountId!==accountId||!existing.target||scopeKey(existing.target)!==scopeKey(target)))return blocked('PROVISION_RECONCILE_REQUIRED');
  if(!plan&&existing&&['worker-prepared','probe-dispatched','complete'].includes(existing.stage))
   return blocked('WORKER_PLAN_RECORD_MISSING',{requiredAction:'RESTORE_OWNED_WORKER_RECORD'});
  // A sibling in this bucket may resume the same physical Worker, but a pending
  // probe remains bound to the original exact prefix until it is reconciled.
  const resumable=existing&&!existing.result;
  if(resumable&&targetKey(existing.target)!==targetKey(target))return existing.stage==='probe-dispatched'?reconcileOtherPrefixProbe(existing,pointer):resumeOtherPrefixSetup(existing,pointer);
  const key=resumable?pointer.idempotencyKey:idempotencyKey??'destination:'+crypto.randomUUID(),setupId=accountId+':'+key;
  let prior=await current.readSetupOperation(setupId);
  if(prior&&(prior.accountId!==accountId||!prior.target||targetKey(prior.target)!==targetKey(target)))return blocked('IDEMPOTENCY_CONFLICT');
  if(resumable&&pointer.idempotencyKey!==key)return blocked('SETUP_IN_PROGRESS',{operationId:existing.operationId});
  await current.writeSetupOperation(pointerKey,{idempotencyKey:key,accountId,bucketName:target.bucketName});
  let progressRecord=prior??{accountId,target,scopeTarget:scope};
  const progress=async(stage,extra={})=>{progressRecord={...progressRecord,stage,...extra};await current.writeSetupOperation(setupId,progressRecord);};
  const stillSelected=async()=>{
   if((await oauth.authority()).sessionId!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
   const now=await current.read(),currentScope=selectedScope(now);if(!currentScope||targetKey(currentScope)!==targetKey(scope)||!await canContinue(target))fail('DESTINATIONS_CHANGED_DURING_SETUP');return true;
  };
  try{
   await stillSelected();
   let probe;
   if(prior?.stage==='probe-dispatched'){
    probe=await reconcileReadinessProbe(transport,target,prior.operationId,stillSelected);
    if(!probe)return {state:'uncertain',code:'SETUP_PROBE_REQUIRES_INSPECTION',accountId,target,operationId:prior.operationId};
   }else{
    if(!proofOnly){
     if(!prior)await progress('approved');
     // Preserve a retained scope. A missing plan uses its configured scope.
     const currentPlan=await provisioner.lookup?.(target);
     const prepareOptions={approved:true,prefixScope:expandScope?'':currentPlan?.prefixScope??'',...(expandScope?{expandScope:true}:{}),
       inspect:true,rebuild:(authorizeSetup||incompatible)&&requiresUpgrade,renewSigning:!screenshotUpgrade&&authorizeSetup&&requiresSigningRepair,
       retryDenied:true,expectedSession:auth.sessionId,...(missingEndpoint?{recoverMissing:true}:{}),...(screenshotUpgrade?{updateOnly:true}:{})};
     try{await provisioner.prepare(target,prepareOptions);}catch(error){
      // Only informed approval covers an upgrade discovered during inspection.
      if(!authorizeSetup||screenshotUpgrade&&error.code==='WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'||!['WORKER_UPGRADE_APPROVAL_REQUIRED','WORKER_BUILD_MISMATCH','WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'].includes(error.code))throw error;
      await provisioner.prepare(target,{...prepareOptions,rebuild:true,renewSigning:!screenshotUpgrade&&error.code==='WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'});
     }
    }
    await progress('worker-prepared');
    await stillSelected();
    const capability=await readWorkerStatus(transport,expandScope?{...target,prefix:''}:target,stillSelected,{afterDeploy:true,onObservation});
    if(!['READY','PREPARED'].includes(capability.state))return blocked(capability.code??'WORKER_NOT_READY',{stage:'worker-capability'});
    const operationId=prior?.operationId??crypto.randomUUID();await stillSelected();await progress('probe-dispatched',{operationId,probeOutcome:'uncertain'});
    probe=await transport.probe({target,operationId,authorize:async()=>{try{return await stillSelected();}catch{return false;}}});
    try{void Promise.resolve(record({...probe,kind:'readiness'})).catch(()=>{});}catch{}
    if(readinessProbeRejected(probe)){
     await progress('worker-prepared',{operationId,probeOutcome:'not-written'});
     return blocked(probe.code,{operationId});
    }
    if(probe.state!=='verified'||probe.operationId!==operationId){
     const code=probe.code??'READINESS_WRITE_UNVERIFIED';
     probe=await reconcileReadinessProbe(transport,target,operationId,stillSelected,{initial:probe});
     if(!probe)return {state:'uncertain',code,accountId,target,operationId};
     try{void Promise.resolve(record({...probe,kind:'readiness'})).catch(()=>{});}catch{}
    }
   }
   await stillSelected();await provisioner.markVerified(target,auth.sessionId);
   const readiness=await readWorkerStatus(transport,target,stillSelected,{onObservation});await stillSelected();
   if(readiness.state!=='READY')return blocked(readiness.code??'WORKER_NOT_READY',{stage:'post-probe-readiness'});
   readyCache.clear();
   const result={state:'completed',code:'CLOUDFLARE_READY',accountId,target,readiness,probe:probe.receipt,operationId:progressRecord.operationId};
   await progress('complete',{result,probeOutcome:'verified'});return result;
  }catch(error){
   const diagnostic=safeWorkerDiagnostic(error.diagnostic),code=diagnostic?.code??(/^[A-Z_]+$/.test(error.code??'')?error.code:'WORKER_RECOVERY_FAILED');
   if(progressRecord.stage==='probe-dispatched')return {state:'uncertain',code:'SETUP_COMPLETION_PENDING',cause:code,accountId,target,operationId:progressRecord.operationId};
   await progress('worker-preparation-blocked',{...(diagnostic?{failure:diagnostic}:{failureCode:code})});
   return blocked(code,{...(diagnostic?{diagnostic}:{}),...(code==='WORKER_DESTINATION_SCOPE_REQUIRED'?{requiredAction:'CONFIRM_SCOPE_CHANGE'}:['CAPABILITY_DENIED','WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'].includes(code)?{requiredAction:'AUTHORIZE_WORKER_REPAIR'}:['WORKER_UPGRADE_APPROVAL_REQUIRED','WORKER_BUILD_MISMATCH'].includes(code)?{requiredAction:'AUTHORIZE_WORKER_UPGRADE'}:{})});
  }
 }
 // Explorer owns explicit file gestures. It neither reads the configured
 // Default nor needs a native menu. The source bucket is an additional binding
 // only for a transfer between buckets in the same OAuth account.
 async function ensureFileWorker(target,{sourceBucket,authorizeSetup=false,requireWriteProof=false,useSavedApproval=false}={}){
  return withSetupLock(sourceBucket&&sourceBucket!==target.bucketName?JSON.stringify([scopeKey(target),sourceBucket]):scopeKey(target),async()=>{
   const auth=await account(target.accountId),plan=await provisioner.lookup(target,sourceBucket);
   const id=requireWriteProof?'explorer-default:'+await digest(remoteDestination(target)):null;
   let pending=id?await current.readSetupOperation?.(id):null;
   const resumingProbe=pending&&(!pending.probeOutcome||pending.probeOutcome==='uncertain');
   const revalidate=async()=>{
    if((await account(target.accountId)).sessionId!==auth.sessionId||
     !authorizeSetup&&!(useSavedApproval&&await destinationApproved(target)))fail('AUTHORIZATION_REVOKED');
   };
   const broad=plan?.state==='ready'&&!plan.prefixScope;
   if(!resumingProbe&&broad&&(!requireWriteProof||!sourceBucket)){
    if(!requireWriteProof&&transport.filePlanCurrent(plan))return;
    if(requireWriteProof&&(await readWorkerStatus(transport,target,async()=>{
     if((await account(target.accountId)).sessionId!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
    })).state==='READY')return;
   }
   if(!authorizeSetup&&!(useSavedApproval&&await destinationApproved(target)))fail('FILE_SETUP_APPROVAL_REQUIRED');
   if(inspectBucket&&await inspectBucket(target,auth)!==true)fail('AUTHORIZATION_DENIED');
   if(sourceBucket&&inspectBucket&&await inspectBucket({...target,bucketName:sourceBucket},auth)!==true)fail('AUTHORIZATION_DENIED');
   if(!hasWorkerWriteScope(auth.scopes))fail('INSUFFICIENT_SCOPE');
   if(!resumingProbe&&(!broad||!transport.filePlanCurrent(plan))){
    await provisioner.prepare(target,{sourceBucket,approved:true,expandScope:true,inspect:true,retryDenied:true,
     rebuild:!!plan&&!transport.filePlanCurrent(plan),renewSigning:!!plan&&!plan.secret});
   }
   let initial;
   if(!resumingProbe){
    await revalidate();
    const readiness=await readWorkerStatus(transport,{...target,prefix:''},revalidate,{sourceBucket,afterDeploy:true,maxAttempts:5});
    if(!['PREPARED','READY'].includes(readiness.state))fail(readiness.code??'WORKER_NOT_READY');
    if(!requireWriteProof||readiness.state==='READY')return;
    pending={operationId:pending?.probeOutcome==='not-written'?pending.operationId:crypto.randomUUID(),probeOutcome:'uncertain'};
    await current.writeSetupOperation(id,pending);
    initial=await transport.probe({target,operationId:pending.operationId,authorize:async()=>{await revalidate();return true;}});
    if(readinessProbeRejected(initial))await current.writeSetupOperation(id,{...pending,probeOutcome:'not-written'});
   }
   if(!await reconcileReadinessProbe(transport,target,pending.operationId,revalidate,{initial}))
    fail(initial?.code??'READINESS_RECONCILE_REQUIRED');
   await revalidate();
   await provisioner.markVerified(target,auth.sessionId);
   const verified=await readWorkerStatus(transport,target,revalidate);await revalidate();
   if(verified.state!=='READY')fail(verified.code??'WORKER_NOT_READY');
   await current.writeSetupOperation(id,{...pending,probeOutcome:'verified'});
  });
 }
 async function invoke({provider,source,signal,authorize=async()=>true,requestedTarget,setupOnly=false,emptyAssignment=false,dispatchPreparationMs,attentionContext,onAccepted,dispatchPrepared}){
  if(provider!=='cloudflare'){await openShelf(provider,undefined,{code:'PROVIDER_NOT_IMPLEMENTED',context:attentionContext});return {state:'blocked',code:'PROVIDER_NOT_IMPLEMENTED',provider};}
  const status=await oauth.status();
  if(status.state==='DISCONNECTED'){await openShelf('cloudflare',requestedTarget,{code:'LOGIN_REQUIRED',context:attentionContext});return {state:'blocked',code:'LOGIN_REQUIRED'};}
  if(status.state==='CONNECTING'){await openShelf('cloudflare',requestedTarget,{code:'LOGIN_IN_PROGRESS',context:attentionContext});return {state:'blocked',code:'LOGIN_IN_PROGRESS'};}
  if(emptyAssignment){
   const s=await current.read(),known=hasSaved(s)||s.product.cloudflare.initialized.length||s.product.cloudflare.removed?.length;
   if(known){await openShelf('manage-destinations',undefined,{code:'CHOOSE_DESTINATION',context:attentionContext});return {state:'blocked',code:'CHOOSE_DESTINATION'};}
   // Only the actual gesture carries a source and the native dispatch callback.
   // A click can join the disclosed Connect for this exact account and root.
   if(joinInitialPreparation&&dispatchPrepared&&source?.url&&!source.bytes){
    const accountId=s.product.cloudflare.selectedAccountId??(status.accounts.length===1?status.accounts[0].id:null);
    if(accountId&&status.accounts.some(a=>a.id===accountId)&&await authorize()){
     const target=initialTarget(accountId),auth=await account(accountId);
     const prepared=await joinInitialPreparation(auth.sessionId,signal);
     signal?.throwIfAborted();
     if(!prepared||prepared.state==='completed'){
      if((await oauth.authority()).sessionId!==auth.sessionId)return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
      const active=await current.read();
      if(targetKey(active.product.defaultTarget??{})===targetKey(target)&&
         (!prepared||prepared.target&&targetKey(prepared.target)===targetKey(target)))
       return dispatchPrepared({target,sessionId:auth.sessionId});
      if(hasSaved(active))return {state:'blocked',code:'DESTINATIONS_CHANGED_DURING_SETUP'};
     }
     if(prepared&&prepared.state!=='completed'){
      if(!['SETUP_IN_PROGRESS','CANCELLED','RESOURCE_BUSY','AUTHORIZATION_REVOKED'].includes(prepared.code))
       await openShelf('cloudflare',undefined,{code:prepared.code,context:attentionContext});
      return {state:'blocked',code:prepared.code,requiredAction:prepared.code,accountId};
     }
    }
   }
  }
  const readiness=await check(requestedTarget?.accountId,requestedTarget,{force:false});
  if(readiness.state!=='READY'){if(readiness.state==='CHOOSE_DESTINATION')await openShelf('manage-destinations',undefined,{code:'CHOOSE_DESTINATION',context:attentionContext});else if(['SETUP_APPROVAL_REQUIRED','SETUP_RESUME_REQUIRED','SETUP_APPROVAL_RECORD_MISSING','REPAIR_REQUIRED','DESTINATION_UNAVAILABLE','ACCOUNT_AMBIGUOUS','NOT_ACTIVATED','RECONNECT_REQUIRED','INSUFFICIENT_PERMISSION','UNKNOWN','NETWORK_UNAVAILABLE'].includes(readiness.state))await openShelf('cloudflare',requestedTarget,{code:readiness.code??readiness.worker?.code??readiness.state,context:attentionContext});return {state:'blocked',code:readiness.code??readiness.worker?.code??readiness.state,requiredAction:readiness.state,accountId:readiness.accountId,target:requestedTarget};}
  if(setupOnly)return {state:'blocked',code:'AUTHORIZATION_DENIED',target:requestedTarget};
  if(!source?.url||source.bytes)return {state:'blocked',code:'REMOTE_SOURCE_REQUIRED'};
  const target=readiness.target,out=await transport.save({target,source,signal,...(onAccepted?{onAccepted}:{}),dispatchPreparationMs,readinessMs:readiness.statusCheckMs,authorize:async()=>await authorize()&&savedTargets(await current.read()).some(t=>targetKey(t)===targetKey(target))});
  try{await record(out);}catch{return {...out,state:out.state==='verified'?'partial':out.state,code:'COMPLETION_PENDING'};}return out.state==='verified'?{...out,state:'completed',completion:'verified'}:out;
 }
 return Object.freeze({check,inventory:r2,setup,initialize,recoverDestination,rememberDestinationApproval,primeConfigured,ensureSaveReady,ensureFileWorker,invoke,history,async manage(){await openShelf('manage-destinations');return {state:'completed'};},cancel:({target,operationId})=>transport.cancel(target,operationId),setupStatus:({accountId,idempotencyKey})=>current.readSetupOperation?.(accountId+':'+idempotencyKey),
  async select(accountId){await account(accountId);if((await current.read()).product.cloudflare.selectedAccountId===accountId)return check(accountId);await commit(p=>{p.cloudflare.selectedAccountId=accountId;});return check(accountId);},
  async activation(accountId){
   const result=await r2(accountId);
   return {state:['ACTIVE','NOT_ACTIVATED'].includes(result.state)?'completed':'blocked',code:result.state==='ACTIVE'?'R2_ALREADY_ACTIVE':'R2_MANUAL_ACTION_REQUIRED',readiness:result,
    ...(result.state==='NOT_ACTIVATED'?{accountId,url:'https://dash.cloudflare.com/'+encodeURIComponent(accountId)+'/r2/overview'}:{})};
  },
  async inspect({suggestPrivateDestination=false}={}){
   const s=await current.read(),candidate=await readRequestedTarget(),valid=candidate&&configuredScope(s,candidate)?candidate:null;
   const status=candidate&&!valid?{state:'REPAIR_REQUIRED',code:'TARGET_NOT_CONFIGURED',accountId:candidate.accountId,target:candidate}:await check(valid?.accountId,valid);
   const accountId=status.accountId;
   const readCheckpoint=async key=>{
    const pointer=await current.readSetupOperation?.(key);
    return pointer&&await current.readSetupOperation?.(accountId+':'+pointer.idempotencyKey);
   };
   const pending=accountId&&await readCheckpoint('initialization:'+accountId);
   const requested=valid&&await readCheckpoint('destination-recovery:'+await digest([valid.accountId,valid.bucketName]));
   const contextual=valid?requested:pending,failure=!contextual?.result&&safeWorkerDiagnostic(contextual?.failure);
   const checkpoint=pending&&{stage:pending.stage,probeOutcome:pending.probeOutcome??null,
    firstFailure:pending.firstFailure??null,lastFailure:pending.lastFailure??null};
   let privateDestinations;
   if(suggestPrivateDestination&&inspectInitialBucketPrivacy&&accountId&&!hasSaved(s)){
    const inventory=await r2(accountId),names=inventory.buckets?.map(bucket=>bucket.name).filter(name=>name!=='redown')??[];
    if(names.length<=8&&inventory.state==='ACTIVE'){
     const auth=await account(accountId);
     const checked=await Promise.allSettled(names.map(async bucketName=>{
      const target={...initialTarget(accountId),bucketName};
      return await inspectInitialBucketPrivacy(target,auth.sessionId)?target:null;
     }));
     if(checked.every(result=>result.status==='fulfilled'))privateDestinations=checked.map(result=>result.value).filter(Boolean);
    }
   }
   return {onboarding:{...s.product.cloudflare,setupAuthorized:valid?await destinationApproved(valid):accountId?await setupApproved(accountId):false,
    checkpoint:checkpoint??null,...(privateDestinations?{privateDestinations}:{})},
    status:failure?{...status,state:'PROVISIONING_BLOCKED',code:failure.code,diagnostic:failure}:status,
    limits:{totalFilePolicy:null,buffering:'bounded spool; final R2 conditional PUT service limits apply'},
    sourcePolicy:{kind:'public-https-native-fetch',privateNetworks:false,browserCredentials:false,networkGuarantee:'Public-address DNS preflight and per-hop HTTPS validation; native fetch re-resolves, so DNS rebinding is not fully pinned'}};
  },
  async receipt({operationId,target:explicitTarget}){
   const saved=await current.readRemoteResult?.(operationId)??(await history()).find(x=>x.operationId===operationId);const d=saved?.destination;
   const target=explicitTarget??(d?{provider:'cloudflare',connectionId:d.connectionId,accountId:d.accountId,bucketName:d.bucketName,prefix:d.prefix?d.prefix+'/':''}:null);
   if(!target)return {state:'blocked',code:'OPERATION_UNKNOWN'};
   const reconciliation=saved?.kind==='readiness'?await transport.inspect(target,saved.receipt):await transport.inspectOperation(target,operationId);
   const terminalCodes=['OPERATION_INTERRUPTED','WRITE_UNCONFIRMED','VERIFICATION_MISMATCH','AUTHORIZATION_REVOKED',
    'REMOTE_STAGE_FAILED','SOURCE_CANCELLED','INTERRUPTED','CONFLICT'];
   const resolvedFailure=(saved?.state==='pending'||saved?.remotePending)&&
    (['failed','cancelled'].includes(reconciliation.state)||terminalCodes.includes(reconciliation.code));
   if(reconciliation.state==='verified'&&saved?.state!=='verified'||resolvedFailure){const resolved={...saved,...reconciliation,remotePending:false,operationId,destination:reconciliation.receipt?.destination??d};await record(resolved);return {...resolved,reconciliation};}
   return {...saved,reconciliation};
  }

 });
}
