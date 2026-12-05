import {safeWorkerDiagnostic} from './deployment.mjs';
import {applyConfigChanges} from '../api/config.mjs';
import {cf_default,needsCloudflareDefaultRoute,redownRoot,rememberCloudflareDefault,wasLegacyRoutingClear} from './default.mjs';
const setupLocks=new WeakMap();
const hasAssignments=s=>Object.values(s.configs).some(c=>(c.destinations??c.scopes??[]).length>0);
const routingTargets=s=>[...new Map([s.product.defaultTarget,...Object.values(s.configs).flatMap(c=>(c.destinations??c.scopes??[]).map(d=>d.target))].filter(t=>t?.provider==='cloudflare').map(t=>[targetKey(t),t])).values()];
const savedTargets=s=>[...routingTargets(s),...(s.product.cloudflare.defaultAccounts??[]).map(redownRoot)];
import {diagnoseCloudflare,hasWorkerWriteScope,hasWorkerCreateScope} from '../auth/cloudflare-oauth.mjs';
import {readBuckets} from './inventory.mjs';
import {fail,digest,remoteDestination} from './wire.mjs';
import {targetKey,scopeKey,normalizeTarget,ancestors} from '../core/menu-identity.mjs';
import {levelHidden} from '../modes/nested/index.mjs';
import {passiveObservation} from '../core/boundary-observation.mjs';

const transientWorkerCodes=new Set(['TRANSPORT_UNAVAILABLE','RESPONSE_INVALID','WORKER_UNAVAILABLE','TRANSIENT_API_FAILURE']);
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

export async function readWorkerStatus(transport,target,revalidate,{afterDeploy=false,onObservation,sourceBucket,remoteSave=false,maxAttempts=afterDeploy?8:3}={}){
 const baseDelay=afterDeploy?250:150,retryCodes=afterDeploy?propagatingWorkerCodes:transientWorkerCodes;
 for(let attempt=1;;attempt++){
  const status=await transport.status(target,{sourceBucket,onObservation,remoteSave});
  if(status.state==='READY'||afterDeploy&&status.state==='PREPARED')return status;
  passiveObservation(onObservation,{
   stage:'worker.health',outcome:status.state==='PREPARED'?'pending':'blocked',code:status.code??'WRITE_PROOF_REQUIRED'});
  if(attempt===maxAttempts||!retryCodes.has(status.code))return status;
  await new Promise(resolve=>setTimeout(resolve,Math.min(2000,baseDelay*2**(attempt-1))));
  await revalidate();
 }
}
export function createCloudflareOnboarding({current,oauth,provisioner,transport,inspectBucket,onDefaultSave,onInitializationPending=()=>{},onInitialDestination=()=>{},onPreparingWorker=()=>{},openShelf=async()=>{},readRequestedTarget=async()=>null,record=async()=>{},history=async()=>[]}){
 const showPreparation=scope=>{
  let close;
  try{close=onPreparingWorker(scope);}catch{}
  return ()=>{try{close?.();}catch{}};
 };
 const withSetupLock=(scope,run)=>withCloudflareSetupLock(current,scope,run);
 const setupApproval=async accountId=>{
  const record=await current.readSetupOperation?.('approval:'+accountId);
  return record?.accountId===accountId&&record.approved===true?record:null;
 };
 const setupApproved=async accountId=>!!await setupApproval(accountId);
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
   const result=await readBuckets(oauth,accountId);if(result.buckets)return {state:'ACTIVE',accountId,buckets:result.buckets};
   const diagnostic=diagnoseCloudflare(result.response,result.body,{context:'r2',scopes:a.scopes,requiredScopes:['workers-r2.read']}),code=diagnostic.code;
   return {state:code==='R2_CONFIRMED_INACTIVE'?'NOT_ACTIVATED':code==='INSUFFICIENT_SCOPE'?'INSUFFICIENT_PERMISSION':['TOKEN_EXPIRED','REAUTH_REQUIRED'].includes(code)?'RECONNECT_REQUIRED':code==='TRANSIENT_API_FAILURE'?'NETWORK_UNAVAILABLE':'UNKNOWN',code,accountId,diagnostic};
  }catch(e){const code=e.code??'TRANSIENT_API_FAILURE';return {state:['AUTH_REQUIRED','REAUTH_REQUIRED','TOKEN_EXPIRED','AUTH_SESSION_CHANGED'].includes(code)?'RECONNECT_REQUIRED':code==='WRONG_ACCOUNT'?'ACCOUNT_AMBIGUOUS':code==='INSUFFICIENT_SCOPE'?'INSUFFICIENT_PERMISSION':code==='TRANSIENT_API_FAILURE'?'NETWORK_UNAVAILABLE':'UNKNOWN',code,accountId,...(e.diagnostic?{diagnostic:e.diagnostic}:{})};}
 }
 const readyCache=new Map();
 async function check(accountId,selectedTarget,{force=true}={}){
  const statusStarted=performance.now(),s=await current.read();
  let a;
  try{a=await oauth.authority();}catch(e){const code=e.code??'TRANSIENT_API_FAILURE';return {state:['AUTH_REQUIRED','REAUTH_REQUIRED','TOKEN_EXPIRED'].includes(code)?'RECONNECT_REQUIRED':code==='INSUFFICIENT_SCOPE'?'INSUFFICIENT_PERMISSION':code==='TRANSIENT_API_FAILURE'?'NETWORK_UNAVAILABLE':'UNKNOWN',code,...(e.diagnostic?{diagnostic:e.diagnostic}:{})};}
  accountId=selectedAccount(a,s,selectedTarget?.accountId??accountId);
  const target=selectedTarget??cf_default(s.product,accountId);
  const key=JSON.stringify([a.sessionId,accountId,target]),cached=readyCache.get(key);
  if(!force&&cached&&Date.now()-cached.checkedAt<10000)return {...cached,fromCache:true,statusCheckMs:Math.round(performance.now()-statusStarted)};
  const result=await checkFresh(a,s,accountId,target,{explicit:!!selectedTarget});
  if(result.state==='READY'){
   readyCache.set(key,{...result,checkedAt:Date.now()});if(readyCache.size>16)readyCache.delete(readyCache.keys().next().value);
  }
  return {...result,fromCache:false,statusCheckMs:Math.round(performance.now()-statusStarted)};
 }
 async function checkFresh(a,s,accountId,target,{explicit}){
  if(!accountId||!a.accounts.some(x=>x.id===accountId))return {state:'ACCOUNT_AMBIGUOUS',...(accountId?{code:'WRONG_ACCOUNT'}:{}),accounts:a.accounts};
  const readiness=await r2(accountId);if(readiness.state!=='ACTIVE')return readiness;
  if(target){
   if(target.provider!=='cloudflare'||target.accountId!==accountId)return {state:'CHOOSE_DESTINATION',accountId};
   if(!readiness.buckets.some(b=>b.name===target.bucketName)){
    if(explicit)return {state:'DESTINATION_UNAVAILABLE',accountId,target,code:'SELECTED_BUCKET_MISSING'};
    const state=(await setupApproval(accountId))?.privateRedown?'SETUP_RESUME_REQUIRED':'SETUP_APPROVAL_REQUIRED';
    return {state,code:state,accountId};
   }
   const worker=await transport.status(target,{remoteSave:true});if(worker.state!=='READY'&&s.product.cloudflare.initialized.includes(accountId)&&!await setupApproved(accountId))return {state:'SETUP_APPROVAL_RECORD_MISSING',code:'SETUP_APPROVAL_RECORD_MISSING',accountId,target,worker};
   if(!explicit&&!await setupApproved(accountId)&&worker.state!=='READY')return {state:'SETUP_APPROVAL_REQUIRED',accountId};
   return {state:worker.state==='READY'?'READY':'REPAIR_REQUIRED',accountId,target,worker};
  }
  const approval=await setupApproval(accountId);
  const exists=readiness.buckets.some(bucket=>bucket.name==='redown');
  const state=approval&&(exists||approval.privateRedown||!readiness.buckets.length)?'SETUP_RESUME_REQUIRED':
   !approval&&s.product.cloudflare.initialized.includes(accountId)?'SETUP_APPROVAL_RECORD_MISSING':'SETUP_APPROVAL_REQUIRED';
  return {state,code:state,accountId};
 }
 // Explicit login can establish a new intent. Lifecycle recovery is restricted
 // to the exact durable approved operation already in the initialization ledger.
 const initializations=new Map();
 function selectedAccount(auth,state,accountId){
  const selected=state.product.cloudflare.selectedAccountId;
  const defaults=auth.accounts.filter(account=>cf_default(state.product,account.id));
  return accountId??selected??
   (defaults.length===1?defaults[0].id:null)??
   (auth.accounts.length===1?auth.accounts[0].id:null);
 }
 async function defaultSelection(){
  const status=await oauth.status(),state=await current.read();
  if(status.state!=='CONNECTED')return null;
  const accountId=selectedAccount(status,state);
  if(!status.accounts.some(account=>account.id===accountId))return null;
  return {accountId,target:cf_default(state.product,accountId)};
 }
 async function pendingInitialization(accountId,{expectedSetupId,target}={}){
  const pointer=await current.readSetupOperation?.('initialization:'+accountId);
  if(!pointer||expectedSetupId&&pointer.idempotencyKey!==expectedSetupId)return null;
  const record=await current.readSetupOperation?.(accountId+':'+pointer.idempotencyKey);
  if(!record?.initialDefault||record.result||record.accountId!==accountId||!record.target||
     targetKey(record.target)!==targetKey(redownRoot(accountId))||target&&targetKey(record.target)!==targetKey(target))return null;
  return {...record,idempotencyKey:pointer.idempotencyKey};
 }
 // Login records consent before network setup. Recovery can reuse only an
 // approval already on disk.
 async function admitInitialization({reuseApprovalOnly=false,requestedAccountId,recheck=false,expectedSession,relay=false}={}){
  const auth=await oauth.authority();
  if(expectedSession&&auth.sessionId!==expectedSession)return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
  let state=await current.read();
  const accountId=selectedAccount(auth,state,requestedAccountId);
  if(!accountId)return {state:'blocked',code:'ACCOUNT_AMBIGUOUS'};
  if(!auth.accounts.some(a=>a.id===accountId))return {state:'blocked',code:'WRONG_ACCOUNT'};
  if(state.product.localRouting)return {state:'blocked',code:'CHOOSE_DESTINATION',accountId};
  if(relay&&requestedAccountId&&accountId!==selectedAccount(auth,state))
   return {state:'blocked',code:'WRONG_ACCOUNT',accountId};
  // Preserve the editable row of a legacy routing default-only profile.
  const legacy=state.product.defaultTarget;
  if(legacy?.provider==='cloudflare'&&legacy.accountId===accountId&&!hasAssignments(state)&&
     !state.product.cloudflare.removed?.includes(accountId)){
   const next=applyConfigChanges(state,[{type:'createDestination',mode:'simple',target:legacy}]);
   await current.commitProduct({...next,expectedRevision:state.product.revision,
    idempotencyKey:'link-default:'+state.product.revision,fingerprint:targetKey(legacy)});
   state=await current.read();
  }
  const approved=await setupApproved(accountId);
  if(approved&&await wasLegacyRoutingClear(current,state,accountId)){
   const next=structuredClone(state);
   next.product.cloudflare.removed=next.product.cloudflare.removed.filter(id=>id!==accountId);
   await current.commitProduct({...next,expectedRevision:state.product.revision,
    idempotencyKey:'repair-legacy-routing-clear:'+accountId+':'+state.product.revision,fingerprint:accountId});
   state=await current.read();
  }
  if(relay&&state.product.cloudflare.removed.includes(accountId))
   return {state:'blocked',code:'CHOOSE_DESTINATION',accountId};
  const existing=await pendingInitialization(accountId);
  const target=redownRoot(accountId);
  if(relay&&!existing&&cf_default(state.product,accountId)&&
     state.product.cloudflare.initialized.includes(accountId)&&!state.product.cloudflare.pending.includes(accountId)&&
     !needsCloudflareDefaultRoute(state,target))
   return {state:'completed',code:'CLOUDFLARE_READY',accountId,target};
  // Recovery can materialize the existing approval only from explicit login
  // intent carried by the verified OAuth session, for its selected account.
  const consent=relay&&auth.setupConsent?.prepare===true&&auth.setupConsent.accountId===accountId&&
   accountId===selectedAccount(auth,state);
  const approvalOnly=reuseApprovalOnly&&!consent;
  if(reuseApprovalOnly&&existing?.sessionId&&existing.sessionId!==auth.sessionId)
   return {state:'blocked',code:'AUTHORIZATION_REVOKED',accountId};
  if(!approved&&approvalOnly)return {state:'blocked',
   code:existing||state.product.cloudflare.initialized.includes(accountId)?'SETUP_APPROVAL_RECORD_MISSING':'SETUP_APPROVAL_REQUIRED',accountId};
  if(reuseApprovalOnly&&!recheck&&!existing&&cf_default(state.product,accountId)&&!state.product.cloudflare.pending.includes(accountId)&&!needsCloudflareDefaultRoute(state,target))
   return {state:'completed',code:'SAVED_DESTINATIONS_RETAINED',accountId,target};
  if(typeof current.admitCloudflareInitialization!=='function')fail('SETUP_LEDGER_UNAVAILABLE');
  if((await account(accountId)).sessionId!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
  const committed=relay&&existing?.sessionId===auth.sessionId?existing:
   await current.admitCloudflareInitialization({
    accountId,target,idempotencyKey:existing?.idempotencyKey??'v1:'+crypto.randomUUID(),
    sessionId:auth.sessionId,expectedRevision:state.product.revision,
    expectedSetupId:existing?.idempotencyKey,reuseApprovalOnly:approvalOnly
   });
  try{await onInitializationPending(accountId,committed.idempotencyKey,auth.sessionId);}
  catch{fail('INITIALIZATION_WAKE_UNAVAILABLE');}
  return {state:'pending',code:'CLOUDFLARE_PREPARING',accountId,target,operationId:committed.idempotencyKey};
 }
 function prepareInitialization({accountId,expectedSession,explicitLogin=false}={}){
  return withSetupLock('initialization-admission',()=>admitInitialization({
   requestedAccountId:accountId,expectedSession,reuseApprovalOnly:!explicitLogin,relay:true
  }));
 }
 async function initialize(options={}){
  const auth=await oauth.authority(),s=await current.read(),accountId=selectedAccount(auth,s,options.accountId);
  if(s.product.localRouting)return {state:'blocked',code:'CHOOSE_DESTINATION'};
  if(!accountId)return {state:'blocked',code:'ACCOUNT_AMBIGUOUS'};
  if(!auth.accounts.some(a=>a.id===accountId))return {state:'blocked',code:'WRONG_ACCOUNT'};
  if(options.expectedSession&&options.expectedSession!==auth.sessionId)return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
  const pending=await pendingInitialization(accountId,{state:s,target:options.target,expectedSetupId:options.expectedSetupId});
  if(options.pendingOnly&&!pending&&!options.expectedSetupId)return {state:'blocked',code:'NO_PENDING_SETUP',accountId};
  if(pending?.sessionId&&pending.sessionId!==auth.sessionId)return {state:'blocked',code:'AUTHORIZATION_REVOKED',accountId};
  const key=JSON.stringify([accountId,auth.sessionId,pending?.idempotencyKey??null]);
  let task=initializations.get(key);
  if(!task){
   task=withSetupLock(accountId,()=>initializeAccount(accountId,{...options,expectedSession:auth.sessionId,
    expectedSetupId:pending?.idempotencyKey??options.expectedSetupId})).finally(()=>initializations.delete(key));
   initializations.set(key,task);
  }
  return task;
 }
 async function initializeAccount(accountId,{resume=false,pendingOnly=false,expectedSetupId,expectedSession,target}={}){
  const auth=await account(accountId);
  if(auth.sessionId!==expectedSession)return {state:'blocked',code:'AUTHORIZATION_REVOKED',accountId};
  let pending=await pendingInitialization(accountId,{expectedSetupId,target});
  if(!pending){
   if(expectedSetupId){
    const pointer=await current.readSetupOperation?.('initialization:'+accountId);
    const completed=pointer?.idempotencyKey===expectedSetupId&&await current.readSetupOperation?.(accountId+':'+expectedSetupId);
    if(completed?.result&&completed.sessionId===expectedSession&&(!target||targetKey(target)===targetKey(completed.target))&&
       cf_default((await current.read()).product,accountId))return completed.result;
   }
   if(pendingOnly||expectedSetupId)return {state:'blocked',code:'NO_PENDING_SETUP',accountId};
   let admitted=await admitInitialization({reuseApprovalOnly:true,requestedAccountId:accountId});
   if(admitted.state==='completed'){
    const readiness=await check(accountId);
    if(readiness.state==='READY')return {state:'completed',code:'CLOUDFLARE_READY',accountId,target:readiness.target};
    if(readiness.state!=='SETUP_RESUME_REQUIRED'&&(readiness.state!=='REPAIR_REQUIRED'||!readiness.worker))
     return {...readiness,state:'blocked',code:readiness.code??readiness.state};
    admitted=await admitInitialization({reuseApprovalOnly:true,requestedAccountId:accountId,recheck:true});
   }
   if(admitted.state!=='pending')return admitted;
   pending=await pendingInitialization(accountId,{expectedSetupId:admitted.operationId,target});
  }
  if(!pending||pending.sessionId&&pending.sessionId!==auth.sessionId)
   return {state:'blocked',code:'AUTHORIZATION_REVOKED',accountId};
  if(!await setupApproved(accountId))return {state:'blocked',code:'SETUP_APPROVAL_RECORD_MISSING',accountId};
  const failure=safeWorkerDiagnostic(pending.failure);
  resume=resume||!!(failure&&auth.scopeEvidence==='provider-returned'&&auth.scopes?.includes('workers-scripts.admin')&&
   failure.sessionScopes.length>0&&!failure.sessionScopes.includes('workers-scripts.admin'));
  if(failure&&!resume)return {state:'blocked',code:failure.code,accountId,diagnostic:failure};
  return setupLocked({accountId,providerDefault:true,automatic:true,resume,
   expectedSession:auth.sessionId,expectedRevision:(await current.read()).product.revision,idempotencyKey:pending.idempotencyKey});
 }
 function setup(params){return withSetupLock(params.accountId,()=>setupLocked(params));}
 async function setupLocked({accountId,expectedRevision,idempotencyKey,repair=false,target:repairTarget,automatic=false,resume=false,upgrade=false,providerDefault=!repairTarget,expectedSession}){
  const started=performance.now(),auth=await account(accountId);let s=await current.read();
  if(expectedSession&&expectedSession!==auth.sessionId)return {state:'blocked',code:'AUTHORIZATION_REVOKED',accountId};
  if(providerDefault&&!automatic){
   const pending=await pendingInitialization(accountId);
   if(pending?.stage==='approved')idempotencyKey=pending.idempotencyKey;
  }
  const setupId=accountId+':'+idempotencyKey,prior=await current.readSetupOperation?.(setupId);
  if(prior?.sessionId&&prior.sessionId!==auth.sessionId)
   return {state:'blocked',code:'AUTHORIZATION_REVOKED',accountId};
  if(prior?.result){if(prior.accountId!==accountId||repairTarget&&targetKey(prior.target)!==targetKey(repairTarget))fail('IDEMPOTENCY_CONFLICT');if(!savedTargets(s).some(t=>targetKey(t)===targetKey(prior.target)))return {state:'blocked',code:'SETUP_RESULT_STALE'};return prior.result;}
  if(s.product.revision!==expectedRevision)fail('REVISION_CONFLICT');
  if(!providerDefault&&s.product.cloudflare.initialized.includes(accountId)&&!await setupApproved(accountId))return {state:'blocked',code:'SETUP_APPROVAL_RECORD_MISSING',accountId};
  const selected=s.product.defaultTarget;
  if(repairTarget&&(!repair||repairTarget.accountId!==accountId||
     !savedTargets(s).some(candidate=>targetKey(candidate)===targetKey(repairTarget))))fail('TARGET_NOT_CONFIGURED');
  const target=repairTarget??redownRoot(accountId);
  const initialDefault=providerDefault||prior?.initialDefault===true;
  if(prior&&targetKey(prior.target)!==targetKey(target))fail('IDEMPOTENCY_CONFLICT');
  return withSetupLock(scopeKey(target),async()=>{
  if((await oauth.authority()).sessionId!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
  if((await current.read()).product.revision!==expectedRevision)fail('REVISION_CONFLICT');
  const status=await r2(accountId);if(status.state!=='ACTIVE')return {state:'blocked',code:status.code??status.state,diagnostic:status.diagnostic};
  const exists=status.buckets.some(b=>b.name===target.bucketName);
  let approval=await setupApproval(accountId);
  if(!automatic&&(!approval||providerDefault&&!approval.privateRedown)){
   if(typeof current.writeSetupOperation!=='function')fail('SETUP_LEDGER_UNAVAILABLE');
   approval={accountId,approved:true,...(providerDefault?{privateRedown:true}:{})};
   await current.writeSetupOperation('approval:'+accountId,approval);
  }
  if(providerDefault&&!exists&&!approval?.privateRedown&&status.buckets.length)
   return {state:'blocked',code:'SETUP_APPROVAL_REQUIRED',accountId};
  const missing=['workers-r2.write'].filter(scope=>!auth.scopes?.includes(scope));if(!hasWorkerWriteScope(auth.scopes))missing.push('workers-scripts.write');
  if(providerDefault&&!exists&&!hasWorkerCreateScope(auth.scopes)){const diagnostic=safeWorkerDiagnostic({operation:'script-upload',workerIntent:'create',code:'WORKER_CREATE_PERMISSION_REQUIRED',classification:'OAUTH_SCOPE_MISSING',missingScopes:['workers-scripts.admin'],grantedScopes:auth.scopes,scopeEvidence:auth.scopeEvidence,selectedAccountVerified:true});return {state:'blocked',code:diagnostic.code,accountId,target,diagnostic};}
  if(!Array.isArray(auth.scopes)||missing.length)return {state:'blocked',code:'INSUFFICIENT_SCOPE',diagnostic:{code:'INSUFFICIENT_SCOPE',missingScopes:missing}};
  if(automatic&&!await setupApproved(accountId))return {state:'blocked',code:'SETUP_APPROVAL_REQUIRED',accountId};
  if(!exists&&!providerDefault)return {state:'blocked',code:'DESTINATION_UNAVAILABLE'};
  if(!exists&&prior&&prior.stage!=='approved')return {state:'uncertain',code:'BUCKET_CREATE_UNCONFIRMED'};
  const active=await current.readSetupOperation?.('initialization:'+accountId),activeRecord=active&&await current.readSetupOperation?.(accountId+':'+active.idempotencyKey);
  if(!prior&&activeRecord&&!activeRecord.result&&targetKey(activeRecord.target)===targetKey(target)&&active.idempotencyKey!==idempotencyKey)return {state:'blocked',code:'SETUP_IN_PROGRESS',operationId:activeRecord.operationId};
  await current.writeSetupOperation?.('initialization:'+accountId,{idempotencyKey});
  let progressRecord=prior??{initialDefault,sessionId:auth.sessionId};
  const progress=async(stage,extra={})=>{progressRecord={...progressRecord,accountId,target,stage,...extra};await current.writeSetupOperation?.(setupId,progressRecord);};

  const stillSelected=async()=>{
   if((await oauth.authority()).sessionId!==auth.sessionId||!await setupApproved(accountId))fail('AUTHORIZATION_REVOKED');
   const pointer=await current.readSetupOperation?.('initialization:'+accountId);
   if(pointer?.idempotencyKey!==idempotencyKey)fail('DESTINATIONS_CHANGED_DURING_SETUP');
   const checkpoint=await current.readSetupOperation?.(setupId);
   if(checkpoint?.sessionId&&checkpoint.sessionId!==auth.sessionId)fail('AUTHORIZATION_REVOKED');
   const now=await current.read();
   if(providerDefault&&now.product.localRouting)fail('DESTINATIONS_CHANGED_DURING_SETUP');
   if(!providerDefault&&!savedTargets(now).some(t=>targetKey(t)===targetKey(target)))
    fail('DESTINATIONS_CHANGED_DURING_SETUP');
   return now;
  };
  // Consent is persisted only by this explicitly approved API transition. Login
  // alone cannot add it; automatic callers must already have account approval.
  if(typeof current.writeSetupOperation!=='function'||typeof current.readSetupOperation!=='function')fail('SETUP_LEDGER_UNAVAILABLE');
  if(provisioner.lookup&&['worker-prepared','probe-dispatched'].includes(prior?.stage)&&!await provisioner.lookup(target))
   return {state:'blocked',code:'WORKER_PLAN_RECORD_MISSING',accountId,target,requiredAction:'RESTORE_OWNED_WORKER_RECORD'};
  const resumingProbe=prior?.stage==='probe-dispatched';
  let endPreparation;
  const show=()=>{endPreparation??=showPreparation({accountId,sessionId:auth.sessionId,setupId,target});};
  try{
  if(resumingProbe)show();
  const recovered=resumingProbe?await reconcileReadinessProbe(transport,target,prior.operationId,stillSelected):null;
  if(resumingProbe&&!recovered)return {state:'uncertain',code:'SETUP_PROBE_REQUIRES_INSPECTION',operationId:prior.operationId};
  if(!prior)await progress('approved');
  if(initialDefault&&!prior)try{await onInitializationPending(accountId,idempotencyKey,auth.sessionId);}catch{/* Durable intent survives an alarm failure. */}
  await stillSelected();
  if(!exists){
   show();
   await progress('bucket-create-dispatched',{bucketCreationDispatched:true});
   try{
    await oauth.request('/accounts/'+encodeURIComponent(accountId)+'/r2/buckets',{
     method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:target.bucketName}),expectedSession:auth.sessionId});
   }catch{/* A lost reply still requires independent inventory readback. */}
   const confirmed=await r2(accountId);
   if(confirmed.state!=='ACTIVE'||!confirmed.buckets.some(bucket=>bucket.name===target.bucketName))
    return {state:'uncertain',code:'BUCKET_CREATE_UNCONFIRMED',accountId,target};
  }
  if(!recovered&&!['bucket-confirmed','worker-prepared','worker-preparation-blocked'].includes(prior?.stage))
   await progress('bucket-confirmed');
  if(providerDefault){
   const latest=await stillSelected();
   const newRoute=needsCloudflareDefaultRoute(latest,target);
   if(!cf_default(latest.product,accountId)||newRoute){
    const next=newRoute?applyConfigChanges(latest,[{type:'createDestination',mode:'simple',target,label:'redown'}]):structuredClone(latest);
    rememberCloudflareDefault(next.product,accountId);
    next.product.cloudflare.pending=[...new Set([...next.product.cloudflare.pending,accountId])];
    await current.commitProduct({...next,expectedRevision:latest.product.revision,idempotencyKey:'setup-default:'+setupId+':'+latest.product.revision,
     fingerprint:targetKey(target),cloudflareSetup:{accountId,idempotencyKey,sessionId:auth.sessionId,record:progressRecord}});
    if(newRoute)try{await onInitialDestination(target,auth.sessionId);}catch{/* Native startup reconciliation can recover delivery. */}
   }
  }
  await stillSelected();const provisioningStarted=performance.now();
  const observed=providerDefault&&!recovered&&!resumingProbe&&await transport.status(target,{remoteSave:true});
  if(observed?.code==='WORKER_UPGRADE_APPROVAL_REQUIRED'&&automatic)
   return {state:'blocked',code:observed.code,accountId,target,worker:observed};
  upgrade=upgrade||observed?.code==='WORKER_SOURCE_INTEGRITY_UPGRADE_REQUIRED'||observed?.code==='WORKER_UPGRADE_APPROVAL_REQUIRED';
  const verifiedBeforeSetup=observed?.state==='READY'&&!progressRecord.bucketCreationDispatched&&prior?.stage!=='bucket-create-dispatched';
  await stillSelected();
  if(!recovered&&!verifiedBeforeSetup)show();
  if(!recovered&&!verifiedBeforeSetup)try{await provisioner.prepare(target,{approved:true,rebuild:upgrade||repair&&!automatic&&!initialDefault,
   retryDenied:resume||repair&&!automatic,expectedSession:auth.sessionId,bootstrapSubdomain:initialDefault,...(upgrade?{updateOnly:true}:{})});}catch(error){const diagnostic=safeWorkerDiagnostic(error.diagnostic);if(!diagnostic)throw error;await progress('worker-preparation-blocked',{failure:diagnostic});return {state:'blocked',code:diagnostic.code,accountId,target,diagnostic};}const provisionMs=Math.round(performance.now()-provisioningStarted);
  if(!recovered&&!verifiedBeforeSetup){
   delete progressRecord.failure;await progress('worker-prepared');
   // workers.dev route propagation can briefly return non-JSON after a successful
   // upload. Retry only read-only capabilities, never a write/probe dispatch.
   await stillSelected();
   const capability=await readWorkerStatus(transport,target,stillSelected,{afterDeploy:true,remoteSave:true});
   if(!['READY','PREPARED'].includes(capability.state))return {state:'blocked',code:capability.code??'WORKER_NOT_READY',stage:'worker-capability',accountId,target};
  }
  await stillSelected();
  const operationId=prior?.operationId??crypto.randomUUID();
  try{
   let probe=recovered;
   if(!probe&&!verifiedBeforeSetup){
    await progress('probe-dispatched',{operationId,probeOutcome:'uncertain'});
    const initialProbe=await transport.probe({target,operationId,authorize:async()=>{try{await stillSelected();return true;}catch{return false;}}});
    if(readinessProbeRejected(initialProbe)){
     await progress('worker-prepared',{operationId,probeOutcome:'not-written'});
     return {state:'blocked',code:initialProbe.code,operationId};
    }
    probe=await reconcileReadinessProbe(transport,target,operationId,stillSelected,{initial:initialProbe});
    if(!probe){passiveObservation(record,{...initialProbe,kind:'readiness',timings:{...initialProbe.timings,provisionMs}});return {state:'uncertain',code:initialProbe.code??'READINESS_WRITE_UNVERIFIED',operationId};}
   }
   if(probe){
    passiveObservation(record,{...probe,kind:'readiness',timings:{...probe.timings,provisionMs}});
    await stillSelected();await provisioner.markVerified(target,auth.sessionId);
   }
   const latest=await stillSelected(),changes=[];
   if(!providerDefault&&selected&&targetKey(selected)===targetKey(target)&&
      latest.product.defaultTarget&&targetKey(latest.product.defaultTarget)===targetKey(target)&&!hasAssignments(latest))
    changes.push({type:'createDestination',mode:'simple',target});
   const next=changes.length?applyConfigChanges(latest,changes):structuredClone(latest);
   next.product.cloudflare.initialized=[...new Set([...next.product.cloudflare.initialized,accountId])];next.product.cloudflare.pending=next.product.cloudflare.pending.filter(x=>x!==accountId);
   const result={state:'completed',code:'CLOUDFLARE_READY',accountId,target,provisionMs,probe:probe?.receipt,durationMs:Math.round(performance.now()-started)};
   await current.commitProduct({...next,expectedRevision:latest.product.revision,idempotencyKey:'setup-complete:'+setupId,
    fingerprint:JSON.stringify({target,changes}),cloudflareSetup:{accountId,idempotencyKey,sessionId:auth.sessionId,
     record:{...progressRecord,accountId,target,stage:'complete',operationId,probeOutcome:'verified',result}}});
   readyCache.clear();return result;
  }catch(e){return {state:'uncertain',code:'SETUP_COMPLETION_PENDING',cause:/^[A-Z_]+$/.test(e.code??'')?e.code:'LOCAL_COMPLETION_UNCONFIRMED',operationId};}
  }finally{endPreparation?.();}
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
 async function ensureSaveReady(target,{authorize=async()=>true,signal,onObservation,expectedSession}={}){
  const auth=await account(target.accountId),key=JSON.stringify([auth.sessionId,targetKey(target)]);
  const report=(outcome,code)=>passiveObservation(onObservation,{stage:'worker.readiness',outcome,code});
  signal?.throwIfAborted();
  if(expectedSession&&expectedSession!==auth.sessionId||!await authorize())return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
  const cached=saveReadiness.get(key);
  if(cached&&(await transport.authorizeReady?.(target,cached))?.authorizedTargets?.length){
   report('ok','WORKER_READY_REUSED');
   return {state:'completed',code:'WORKER_READY_REUSED'};
  }
  saveReadiness.delete(key);
  let flight=saveFlights.get(key);
  const joined=!!flight;
  report('started',joined?'WORKER_PREPARATION_JOINED':'WORKER_READINESS_CHECK');
  if(!flight){
   flight=(async()=>{
    const options={target,expectedSession:auth.sessionId,preserveReadyScope:true,remoteSave:true,onObservation};
    let result=await recoverDestination(options);
    for(let retry=0;retry<2&&result.state==='blocked'&&['TRANSIENT_API_FAILURE','CLOUDFLARE_RESPONSE_INVALID','TOKEN_EXPIRED'].includes(result.code);retry++){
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
  if((await account(target.accountId)).sessionId!==auth.sessionId||!await authorize())return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
  if(result.state==='completed'&&result.readiness?.state==='READY'){
   if(saveReadiness.size>=32)saveReadiness.delete(saveReadiness.keys().next().value);
   saveReadiness.set(key,result.readiness);
  }
  return result;
 }
 async function primeConfigured(accountIds,{resumeOnly=false,excludeRedown=false}={}){
  const state=await current.read();
  if(!state.product.providerVisibility?.cloudflare)return;
  const visible=['simple','nested','depth'].flatMap(mode=>state.product.show[mode]
   ?(state.configs[mode].destinations??state.configs[mode].scopes).filter(row=>!row.hidden).map(row=>row.target):[]);
  const targets=new Map();
  for(const target of [state.product.defaultTarget,...visible]){
   if(target?.provider!=='cloudflare'||!accountIds.includes(target.accountId)||excludeRedown&&target.bucketName==='redown')continue;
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
 async function recoverDestinationLocked({target,expectedRevision,idempotencyKey,authorizeSetup=false,screenshotUpgrade=false,preserveReadyScope=false,remoteSave=false,expectedSession,onObservation}){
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
  },{onObservation,remoteSave});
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
  const incompatible=initialStatus.code==='WORKER_PROTOCOL_INCOMPATIBLE',
   integrityUpgrade=initialStatus.code==='WORKER_SOURCE_INTEGRITY_UPGRADE_REQUIRED',missingEndpoint=initialStatus.code==='WORKER_ENDPOINT_MISSING';
  const requiresUpgrade=incompatible||integrityUpgrade||['WORKER_UPGRADE_APPROVAL_REQUIRED','WORKER_BUILD_MISMATCH'].includes(initialStatus.code);
  if(requiresUpgrade&&!authorizeSetup&&!incompatible&&!integrityUpgrade)return blocked(initialStatus.code,{requiredAction:'AUTHORIZE_WORKER_UPGRADE'});
  const requiresSigningRepair=['CAPABILITY_DENIED','WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'].includes(observed.code);
  if(requiresSigningRepair&&!authorizeSetup)return blocked(initialStatus.code,{requiredAction:'AUTHORIZE_WORKER_REPAIR'});
  // Temporary inability to inspect a known Worker is not evidence it needs
  // redeployment. An exact readiness check is enough for the routine path.
  if(initialStatus.code&&!expandScope&&!requiresUpgrade&&!requiresSigningRepair&&!missingEndpoint&&!['WORKER_SETUP_REQUIRED','WRITE_PROOF_REQUIRED','WORKER_NOT_READY'].includes(initialStatus.code))return blocked(initialStatus.code);
  if(inspectBucket){
   if(await inspectBucket(target,auth)!==true)return blocked('AUTHORIZATION_DENIED');
  }else{
   const status=await r2(accountId);
   if(status.state!=='ACTIVE')return blocked(status.code??status.state,{diagnostic:status.diagnostic});
   if(!status.buckets.some(b=>b.name===target.bucketName))return blocked('SELECTED_BUCKET_MISSING');
  }
  if(typeof current.writeSetupOperation!=='function'||typeof current.readSetupOperation!=='function')return blocked('SETUP_LEDGER_UNAVAILABLE');
  if(!await destinationApproved(target)){
   if(!authorizeSetup)return blocked('SETUP_APPROVAL_REQUIRED',{requiredAction:'AUTHORIZE_EXACT_DESTINATION_SETUP'});
   await retainApproval();
  }
  const missing=['workers-r2.write'].filter(x=>!auth.scopes?.includes(x));if(!hasWorkerWriteScope(auth.scopes))missing.push('workers-scripts.write');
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
    if(!clickedScope||targetKey(clickedScope)!==targetKey(scope)||!originalScope||targetKey(originalScope)!==targetKey(probeScope)||!await destinationApproved(target)||!await destinationApproved(probeTarget))fail('DESTINATIONS_CHANGED_DURING_SETUP');
   };
   try{
    const probe=await reconcileReadinessProbe(transport,probeTarget,operationId,stillAuthorized);
    if(!probe)return {state:'uncertain',code:'SETUP_PROBE_REQUIRES_INSPECTION',accountId,target,probeTarget,operationId};
    await provisioner.markVerified(probeTarget,auth.sessionId);await stillAuthorized();
    const originalReadiness=await readWorkerStatus(transport,probeTarget,stillAuthorized,{onObservation,remoteSave});await stillAuthorized();
    const readiness=await readWorkerStatus(transport,target,stillAuthorized,{onObservation,remoteSave});await stillAuthorized();
    if(originalReadiness.state!=='READY'||readiness.state!=='READY')return blocked(readiness.code??originalReadiness.code??'WORKER_NOT_READY',{stage:'post-probe-readiness',probeTarget,operationId});
    const result={state:'completed',code:'CLOUDFLARE_READY',accountId,target,probeTarget,readiness,probe:probe?.receipt,operationId,resumed:true};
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
    if((await oauth.authority()).sessionId!==auth.sessionId||!clickedScope||targetKey(clickedScope)!==targetKey(scope)||!await destinationApproved(target))fail('DESTINATIONS_CHANGED_DURING_SETUP');
   };
   let readiness;
   try{
    await stillAuthorized();readiness=await readWorkerStatus(transport,target,stillAuthorized,{onObservation,remoteSave});await stillAuthorized();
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
   const now=await current.read(),currentScope=selectedScope(now);if(!currentScope||targetKey(currentScope)!==targetKey(scope)||!await destinationApproved(target))fail('DESTINATIONS_CHANGED_DURING_SETUP');return true;
  };
  let endPreparation;
  try{
   await stillSelected();
   endPreparation=showPreparation({accountId,sessionId:auth.sessionId,setupId,target});
   let probe;
   if(prior?.stage==='probe-dispatched'){
    probe=await reconcileReadinessProbe(transport,target,prior.operationId,stillSelected);
    if(!probe)return {state:'uncertain',code:'SETUP_PROBE_REQUIRES_INSPECTION',accountId,target,operationId:prior.operationId};
   }else{
    if(!prior)await progress('approved');
    // Preserve a retained scope. A missing plan uses its configured scope;
    // neither a child click nor the Default can widen an existing plan.
    const currentPlan=await provisioner.lookup?.(target);
    const prepareOptions={approved:true,prefixScope:expandScope?'':currentPlan?.prefixScope??'',...(expandScope?{expandScope:true}:{}),
      inspect:true,rebuild:(authorizeSetup||incompatible||integrityUpgrade)&&requiresUpgrade,renewSigning:!screenshotUpgrade&&authorizeSetup&&requiresSigningRepair,
      retryDenied:true,expectedSession:auth.sessionId,...(missingEndpoint?{recoverMissing:true}:{}),...(screenshotUpgrade||integrityUpgrade?{updateOnly:true}:{})};
    try{await provisioner.prepare(target,prepareOptions);}catch(error){
     // A pending plan can reveal its older build only during owned settings
     // inspection. Explicit repair approval covers that discovered upgrade;
     // an automatic recovery leaves it pending for informed authorization.
     if(!authorizeSetup||screenshotUpgrade&&error.code==='WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'||!['WORKER_UPGRADE_APPROVAL_REQUIRED','WORKER_BUILD_MISMATCH','WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'].includes(error.code))throw error;
     await provisioner.prepare(target,{...prepareOptions,rebuild:true,renewSigning:!screenshotUpgrade&&error.code==='WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'});
    }
    await progress('worker-prepared');
    await stillSelected();
    const capability=await readWorkerStatus(transport,expandScope?{...target,prefix:''}:target,stillSelected,{afterDeploy:true,onObservation,remoteSave});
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
   const readiness=await readWorkerStatus(transport,target,stillSelected,{onObservation,remoteSave});await stillSelected();
   if(readiness.state!=='READY')return blocked(readiness.code??'WORKER_NOT_READY',{stage:'post-probe-readiness'});
   readyCache.clear();
   const result={state:'completed',code:'CLOUDFLARE_READY',accountId,target,readiness,probe:probe?.receipt,operationId:progressRecord.operationId};
   await progress('complete',{result,probeOutcome:'verified'});return result;
  }catch(error){
   const diagnostic=safeWorkerDiagnostic(error.diagnostic),code=diagnostic?.code??(/^[A-Z_]+$/.test(error.code??'')?error.code:'WORKER_RECOVERY_FAILED');
   if(progressRecord.stage==='probe-dispatched')return {state:'uncertain',code:'SETUP_COMPLETION_PENDING',cause:code,accountId,target,operationId:progressRecord.operationId};
   await progress('worker-preparation-blocked',{...(diagnostic?{failure:diagnostic}:{failureCode:code})});
   return blocked(code,{...(diagnostic?{diagnostic}:{}),...(code==='WORKER_DESTINATION_SCOPE_REQUIRED'?{requiredAction:'CONFIRM_SCOPE_CHANGE'}:['CAPABILITY_DENIED','WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED'].includes(code)?{requiredAction:'AUTHORIZE_WORKER_REPAIR'}:['WORKER_UPGRADE_APPROVAL_REQUIRED','WORKER_BUILD_MISMATCH'].includes(code)?{requiredAction:'AUTHORIZE_WORKER_UPGRADE'}:{})});
  }finally{endPreparation?.();}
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
 async function invoke({provider,source,signal,authorize=async()=>true,requestedTarget,setupOnly=false,dispatchPreparationMs,attentionContext,onAccepted,authorizeProviderTarget}){
  if(provider!=='cloudflare'){await openShelf(provider,undefined,{code:'PROVIDER_NOT_IMPLEMENTED',context:attentionContext});return {state:'blocked',code:'PROVIDER_NOT_IMPLEMENTED',provider};}
  const status=await oauth.status();
  if(status.state==='DISCONNECTED'){await openShelf('cloudflare',requestedTarget,{code:'LOGIN_REQUIRED',context:attentionContext});return {state:'blocked',code:'LOGIN_REQUIRED'};}
  if(status.state==='CONNECTING'){await openShelf('cloudflare',requestedTarget,{code:'LOGIN_IN_PROGRESS',context:attentionContext});return {state:'blocked',code:'LOGIN_IN_PROGRESS'};}
  if(!requestedTarget&&!setupOnly&&source?.url&&onDefaultSave){
   if(!await authorize())return {state:'blocked',code:'STALE_GENERATION'};
   const auth=await oauth.authority(),state=await current.read(),accountId=selectedAccount(auth,state);
   if(!accountId)return {state:'blocked',code:'ACCOUNT_AMBIGUOUS'};
   if(!auth.accounts.some(a=>a.id===accountId))return {state:'blocked',code:'WRONG_ACCOUNT'};
   if(authorizeProviderTarget&&!await authorizeProviderTarget(redownRoot(accountId)))return {state:'blocked',code:'AUTHORIZATION_DENIED'};
   if(!state.product.providerVisibility.cloudflare||state.product.cloudflare.removed.includes(accountId))
    return {state:'blocked',code:'TARGET_NOT_CONFIGURED'};
   return onDefaultSave({accountId,sessionId:auth.sessionId,source,signal,onAccepted,dispatchPreparationMs});
  }
  let readiness=await check(requestedTarget?.accountId,requestedTarget,{force:false});
  if(!requestedTarget&&!setupOnly&&source?.url&&readiness.state==='SETUP_RESUME_REQUIRED'&&await authorize()){
   const prepared=await initialize({accountId:readiness.accountId});
   if(prepared.state!=='completed')return prepared;
   readiness=await check(readiness.accountId);
  }
  if(readiness.state!=='READY'){if(readiness.state==='CHOOSE_DESTINATION')await openShelf('manage-destinations',undefined,{code:'CHOOSE_DESTINATION',context:attentionContext});else if(['SETUP_APPROVAL_REQUIRED','SETUP_RESUME_REQUIRED','SETUP_APPROVAL_RECORD_MISSING','REPAIR_REQUIRED','DESTINATION_UNAVAILABLE','ACCOUNT_AMBIGUOUS','NOT_ACTIVATED','RECONNECT_REQUIRED','INSUFFICIENT_PERMISSION','UNKNOWN','NETWORK_UNAVAILABLE'].includes(readiness.state))await openShelf('cloudflare',requestedTarget,{code:readiness.code??readiness.worker?.code??readiness.state,context:attentionContext});return {state:'blocked',code:readiness.code??readiness.worker?.code??readiness.state,requiredAction:readiness.state,accountId:readiness.accountId,target:requestedTarget};}
  if(setupOnly)return {state:'blocked',code:'AUTHORIZATION_DENIED',target:requestedTarget};
  if(!source?.url||source.bytes)return {state:'blocked',code:'REMOTE_SOURCE_REQUIRED'};
  const target=readiness.target,out=await transport.save({target,source,signal,...(onAccepted?{onAccepted}:{}),dispatchPreparationMs,readinessMs:readiness.statusCheckMs,authorize:async()=>await authorize()&&savedTargets(await current.read()).some(t=>targetKey(t)===targetKey(target))});
  try{await record(out);}catch{return {...out,state:out.state==='verified'?'partial':out.state,code:'COMPLETION_PENDING'};}return out.state==='verified'?{...out,state:'completed',completion:'verified'}:out;
 }
 return Object.freeze({check,setup,initialize,defaultSelection,
  async initializationAccount(accounts){return selectedAccount({accounts},await current.read());},recoverDestination,rememberDestinationApproval,admitInitialization,prepareInitialization,pendingInitialization,primeConfigured,ensureSaveReady,ensureFileWorker,invoke,history,async manage(){await openShelf('manage-destinations');return {state:'completed'};},cancel:({target,operationId})=>transport.cancel(target,operationId),setupStatus:({accountId,idempotencyKey})=>current.readSetupOperation?.(accountId+':'+idempotencyKey),
  async select(accountId){
   await account(accountId);
   if((await current.read()).product.cloudflare.selectedAccountId!==accountId)
    await commit(p=>{p.cloudflare.selectedAccountId=accountId;});
   const result=await admitInitialization({reuseApprovalOnly:true,requestedAccountId:accountId});
   return result.state==='pending'?result:check(accountId);
  },
  async activation(accountId){await account(accountId);const result=await r2(accountId);return {state:'blocked',code:result.state==='ACTIVE'?'R2_ALREADY_ACTIVE':'R2_MANUAL_ACTION_REQUIRED',readiness:result};},
  async inspect(){const s=await current.read(),candidate=await readRequestedTarget(),valid=candidate&&configuredScope(s,candidate)?candidate:null;const status=candidate&&!valid?{state:'REPAIR_REQUIRED',code:'TARGET_NOT_CONFIGURED',accountId:candidate.accountId,target:candidate}:await check(valid?.accountId,valid),pointer=status.accountId&&await current.readSetupOperation?.(valid?'destination-recovery:'+await digest([valid.accountId,valid.bucketName]):'initialization:'+status.accountId),pending=pointer&&await current.readSetupOperation?.(status.accountId+':'+pointer.idempotencyKey),failure=!pending?.result&&safeWorkerDiagnostic(pending?.failure);return {onboarding:{...s.product.cloudflare,setupAuthorized:valid?await destinationApproved(valid):status.accountId?await setupApproved(status.accountId):false},status:failure?{...status,state:'PROVISIONING_BLOCKED',code:failure.code,diagnostic:failure}:status,limits:{totalFilePolicy:null,buffering:'bounded spool; final R2 conditional PUT service limits apply'},sourcePolicy:{kind:'public-https-native-fetch',privateNetworks:false,browserCredentials:false,networkGuarantee:'Public-address DNS preflight and per-hop HTTPS validation; native fetch re-resolves, so DNS rebinding is not fully pinned'}};},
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
