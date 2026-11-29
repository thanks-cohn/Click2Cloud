import {diagnoseCloudflare,hasWorkerWriteScope,hasWorkerCreateScope,CLOUDFLARE_SCOPES} from '../auth/cloudflare-oauth.mjs';
import {PROTOCOL,remoteDestination,fail,digest} from './wire.mjs';
import {passiveObservation} from '../core/boundary-observation.mjs';
export const WORKER_MODULES=['src/cloudflare/worker.mjs','src/cloudflare/files.mjs','src/cloudflare/screenshot-wire.mjs','src/cloudflare/screenshot-worker.mjs','src/cloudflare/wire.mjs','src/cloudflare/resources.mjs','src/cloudflare/writer-registry.mjs','src/cloudflare/public-egress.mjs','src/cloudflare/public-address.mjs',...['cloudflare-worker','cloudflare-r2-writer','source-fetch','verification','common','public-address','provenance'].map(n=>'right2cloud-module/src/'+n+'.mjs')];
// Official endpoint permission alternatives are recorded in the accompanying
// Cloudflare OpenAPI evidence. OAuth scope names are not account-role grants.
const WORKER_OPERATIONS={
 'account-subdomain-read':{method:'GET',endpoint:'/accounts/{account_id}/workers/subdomain',permissions:['Workers Scripts Write','Workers Scripts Read','Workers Admin','Workers Editor','Workers Content Read-Only','Workers Metadata Read-Only']},
 'account-subdomain-create':{method:'PUT',endpoint:'/accounts/{account_id}/workers/subdomain',permissions:['Workers Scripts Write','Workers Admin']},
 'script-settings-read':{method:'GET',endpoint:'/accounts/{account_id}/workers/scripts/{script_name}/settings',permissions:['Workers Scripts Write','Workers Scripts Read','Workers Admin','Workers Editor','Workers Content Read-Only','Workers Metadata Read-Only','Individual Workers Admin','Individual Workers Editor','Individual Workers Content Read-Only','Individual Workers Metadata Read-Only','Workers Tail Read']},
 'script-upload':{method:'PUT',endpoint:'/accounts/{account_id}/workers/scripts/{script_name}',permissions:['Workers Scripts Write','Workers Admin','Workers Editor','Individual Workers Admin','Individual Workers Editor']},
 'script-subdomain-read':{method:'GET',endpoint:'/accounts/{account_id}/workers/scripts/{script_name}/subdomain',permissions:['Workers Scripts Read','Workers Scripts Write','Workers Admin','Workers Editor','Individual Workers Admin','Individual Workers Editor']},
 'script-subdomain-enable':{method:'POST',endpoint:'/accounts/{account_id}/workers/scripts/{script_name}/subdomain',permissions:['Workers Scripts Write','Workers Admin','Workers Editor','Individual Workers Admin','Individual Workers Editor']}
};
const PUBLIC_SCOPES=[...CLOUDFLARE_SCOPES,'workers-scripts.read','workers-scripts.write','offline_access'];
export function safeWorkerDiagnostic(value){
 const op=WORKER_OPERATIONS[value?.operation];if(!op)return null;
 const rawScopes=Array.isArray(value.sessionScopes)?value.sessionScopes:Array.isArray(value.grantedScopes)?value.grantedScopes:[],sessionScopes=rawScopes.filter(s=>PUBLIC_SCOPES.includes(s)),omittedScopeCount=Math.max(rawScopes.length-sessionScopes.length,Number.isSafeInteger(value.omittedScopeCount)&&value.omittedScopeCount>=0?value.omittedScopeCount:0);
 const classification=['OAUTH_SCOPE_MISSING','AUTHENTICATION_REJECTED','AUTHORIZATION_UNRESOLVED','REQUEST_REJECTED','TRANSIENT_API_FAILURE','RESPONSE_INVALID','ACCOUNT_CONFIGURATION_REQUIRED'].includes(value.classification)?value.classification:'AUTHORIZATION_UNRESOLVED';
 const workerIntent=['create','update','inspect','account-settings'].includes(value.workerIntent)?value.workerIntent:'unknown';
 const correctiveAction=workerIntent==='create'&&classification==='AUTHORIZATION_UNRESOLVED'?'Creating a NEW Worker requires Workers Admin at the Workers product scope. Editor can update existing Workers but cannot create one. Verify both the selected account role and this OAuth client’s approved/issued create-capable grant; renewing setup approval does not grant it. Keep the same pending Worker and resume only after correction.':classification==='OAUTH_SCOPE_MISSING'?'Reauthorize Cloudflare with the nine registered permissions, including Workers Admin for new creation. If Admin is not issued or the provider rejects the profile, have the client owner confirm the saved registration. Keep your bucket, destinations and setup approval.':classification==='AUTHENTICATION_REJECTED'?'Reconnect Cloudflare to renew rejected authorization, then explicitly resume the existing setup.':classification==='ACCOUNT_CONFIGURATION_REQUIRED'?'Have the selected account administrator configure its Workers.dev subdomain in Cloudflare, then resume the same setup. Click2Cloud will not create an account subdomain or request billing activation.':classification==='REQUEST_REJECTED'?'The deployment request was rejected. Review this endpoint and Cloudflare error code against the API schema; do not repeat setup approval.':classification==='RESPONSE_INVALID'?'The API response was not valid Cloudflare JSON. Inspect the endpoint, HTTP status and network route before changing permissions; setup approval remains saved.':classification==='TRANSIENT_API_FAILURE'?'Cloudflare is temporarily unavailable. Keep the existing setup and retry its inspection later.':'Cloudflare denied this operation. This client requests the owner-confirmed nine-scope profile, including Workers Admin. Verify the issued OAuth grants and selected-account role and your selected-account membership has one of the listed API permissions for this resource. Setup approval cannot grant Cloudflare permissions. After correction, explicitly resume the existing setup.';
 return {kind:'cloudflare-worker-access',observedAt:/^\d{4}-\d\d-\d\dT[0-9:.]+Z$/.test(value.observedAt??'')?value.observedAt:null,requestId:/^[a-f0-9]{12,24}(?:-[A-Z]{3})?$/.test(value.requestId??'')?value.requestId:null,challenge:['invalid_token','insufficient_scope'].includes(value.challenge)?value.challenge:null,operation:value.operation,workerIntent,requiredCreationRole:workerIntent==='create'?'Workers Admin at Workers product scope':null,creationPermissionEvidence:workerIntent==='create'?'Official Workers roles guidance; current account role not observed':null,method:op.method,endpoint:op.endpoint,code:['WORKER_PERMISSION_DENIED','INSUFFICIENT_SCOPE','REAUTH_REQUIRED','TOKEN_EXPIRED','WORKER_REQUEST_REJECTED','CLOUDFLARE_RESPONSE_INVALID','TRANSIENT_API_FAILURE','WORKERS_SUBDOMAIN_UNAVAILABLE','WORKER_CREATE_PERMISSION_REQUIRED'].includes(value.code)?value.code:'WORKER_PERMISSION_DENIED',httpStatus:Number.isInteger(value.httpStatus)&&value.httpStatus>=100&&value.httpStatus<=599?value.httpStatus:null,providerCodes:(Array.isArray(value.providerCodes)?value.providerCodes:[]).filter(c=>typeof c==='number'&&Number.isSafeInteger(c)||typeof c==='string'&&/^\d{1,16}$/.test(c)).slice(0,16),omittedScopeCount,scopeListComplete:omittedScopeCount===0,missingScopes:(Array.isArray(value.missingScopes)?value.missingScopes:[]).filter(s=>PUBLIC_SCOPES.includes(s)),grantedScopes:value.scopeEvidence==='provider-returned'?sessionScopes:null,sessionScopes,scopeEvidence:['provider-returned','oauth-default-requested','legacy','unavailable'].includes(value.scopeEvidence)?value.scopeEvidence:'unavailable',selectedAccountVerified:value.selectedAccountVerified===true,requestedWorkerScopes:CLOUDFLARE_SCOPES.filter(s=>s.startsWith('workers-scripts.')),referenceWorkerScopes:['workers-scripts.read','workers-scripts.write'],requiredPermissionAnyOf:[...op.permissions],classification,correctiveAction};
}
const workerError=diagnostic=>Object.assign(Error(diagnostic.code),{code:diagnostic.code,diagnostic});
const planKey=(target,sourceBucket)=>digest(sourceBucket&&sourceBucket!==target.bucketName
 ?[target.accountId,target.bucketName,sourceBucket]:[target.accountId,target.bucketName]);
export function createProvisioner({request,readModule,load,store,authority=async()=>null}){
 const locks=new Map();
 function withPlanLock(key,run){
  if(globalThis.navigator?.locks?.request)return navigator.locks.request('click2cloud-worker-plan:'+key,run);
  const task=(locks.get(key)??Promise.resolve()).catch(()=>{}).then(run);
  locks.set(key,task);
  return task.finally(()=>{if(locks.get(key)===task)locks.delete(key);});
 }
 async function json(path,options={},operation,auth,allowMissing=false){
  let r,body;
  try{r=await request(path,{...options,...(auth?.sessionId?{expectedSession:auth.sessionId}:{})});body=await r.json();}catch(error){
   if(['AUTH_REQUIRED','AUTH_SESSION_CHANGED','AUTHORIZATION_REVOKED','WRONG_ACCOUNT'].includes(error.code))throw error;
   const diagnostic=safeWorkerDiagnostic({operation,code:error.code??(r?'CLOUDFLARE_RESPONSE_INVALID':'TRANSIENT_API_FAILURE'),classification:r?'RESPONSE_INVALID':error.code==='REAUTH_REQUIRED'||error.code==='TOKEN_EXPIRED'?'AUTHENTICATION_REJECTED':'TRANSIENT_API_FAILURE',httpStatus:r?.status??error.diagnostic?.httpStatus,providerCodes:error.diagnostic?.providerCodes,challenge:error.diagnostic?.challenge,observedAt:new Date().toISOString(),requestId:r?.headers?.get('cf-ray'),grantedScopes:auth?.scopes,scopeEvidence:auth?.scopeEvidence,selectedAccountVerified:auth?.selectedAccountVerified,workerIntent:auth?.workerIntent});throw workerError(diagnostic);
  }
  if(allowMissing&&r.status===404)return null;
  if(!r.ok||body?.success!==true){const d=diagnoseCloudflare(r,body,{context:'worker',scopes:auth?.scopes,requiredScopes:['script-upload','script-subdomain-enable'].includes(operation)&&!hasWorkerWriteScope(auth?.scopes)?['workers-scripts.write']:[]});const noSubdomain=operation==='account-subdomain-read'&&r.status===404&&!['INSUFFICIENT_SCOPE','REAUTH_REQUIRED','TOKEN_EXPIRED','WRONG_ACCOUNT'].includes(d.code),code=noSubdomain?'WORKERS_SUBDOMAIN_UNAVAILABLE':r.status===400||r.status===409||r.status===422?'WORKER_REQUEST_REJECTED':d.code;
   throw workerError(safeWorkerDiagnostic({...d,operation,code,observedAt:new Date().toISOString(),requestId:r.headers?.get('cf-ray'),classification:noSubdomain?'ACCOUNT_CONFIGURATION_REQUIRED':d.code==='INSUFFICIENT_SCOPE'?'OAUTH_SCOPE_MISSING':['REAUTH_REQUIRED','TOKEN_EXPIRED'].includes(d.code)?'AUTHENTICATION_REJECTED':r.status===400||r.status===422?'REQUEST_REJECTED':d.code==='TRANSIENT_API_FAILURE'?'TRANSIENT_API_FAILURE':'AUTHORIZATION_UNRESOLVED',grantedScopes:auth?.scopes,scopeEvidence:auth?.scopeEvidence,selectedAccountVerified:auth?.selectedAccountVerified,workerIntent:auth?.workerIntent}));
  }return body.result;
 }

 const validSubdomain=result=>typeof result?.subdomain==='string'&&/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(result.subdomain);
 async function accountSubdomain(base,accountId,auth,bootstrap){
  const settings={...auth,workerIntent:'account-settings'};
  const read=()=>json(base+'/subdomain',{},'account-subdomain-read',settings);
  try{
   const existing=await read();
   if(validSubdomain(existing))return existing;
   // A malformed successful response is insufficient evidence of absence.
   fail('WORKER_ADDRESS_UNAVAILABLE');
  }catch(error){
   if(error.code!=='WORKERS_SUBDOMAIN_UNAVAILABLE'||!bootstrap||!hasWorkerCreateScope(auth?.scopes))
    throw error;
  }
  const accountHash=await digest(['redown-workers-subdomain',accountId]);
  const name='redown-'+accountHash.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,22);
  const key='account-subdomain:'+accountHash;
  // Once sent, reconcile a lost acknowledgement by reading the account.
  // Never update a subdomain that is already configured.
  if(!await load(key)){
   await store(key,{dispatched:true});
   try{
    const result=await json(base+'/subdomain',{method:'PUT',headers:{'content-type':'application/json'},
     body:JSON.stringify({subdomain:name})},'account-subdomain-create',settings);
    if(validSubdomain(result))return result;
   }catch(error){
    if(!['TRANSIENT_API_FAILURE','CLOUDFLARE_RESPONSE_INVALID','WORKER_REQUEST_REJECTED'].includes(error.code)){
     // A denied request can be attempted after the account's authority changes.
     if(['REAUTH_REQUIRED','TOKEN_EXPIRED','INSUFFICIENT_SCOPE','WORKER_PERMISSION_DENIED'].includes(error.code))await store(key,null);
     throw error;
    }
   }
  }
  for(let attempt=0;;attempt++){
   try{
    const existing=await read();
    if(validSubdomain(existing))return existing;
    fail('WORKER_ADDRESS_UNAVAILABLE');
   }catch(error){
    if(attempt===2||!['WORKERS_SUBDOMAIN_UNAVAILABLE','TRANSIENT_API_FAILURE'].includes(error.code))throw error;
    await new Promise(resolve=>setTimeout(resolve,150*2**attempt));
   }
  }
 }

 return Object.freeze({async prepare(target,{prefixScope,approved=false,rebuild=false,retryDenied=false,inspect=false,renewSigning=false,workerName,expandScope=false,sourceBucket,updateOnly=false,recoverMissing=false,expectedSession,bootstrapSubdomain=false,onObservation}={}){
  if(!approved)fail('SETUP_APPROVAL_REQUIRED');const d=remoteDestination(target),key=await planKey(d,sourceBucket);
  return withPlanLock(key,async()=>{
  if(sourceBucket===d.bucketName)sourceBucket=undefined;
  const identity=await authority();
  if(expectedSession&&identity?.sessionId!==expectedSession)fail('AUTHORIZATION_REVOKED');
  const savePlan=async plan=>{
   if(identity?.sessionId&&(await authority())?.sessionId!==identity.sessionId)fail('AUTHORIZATION_REVOKED');
   await store(key,plan);
  };
  let auth=identity?{...identity,selectedAccountVerified:identity.accounts?.some(a=>a.id===d.accountId)}:null;
  let plan=await load(key);
  if(updateOnly&&!plan)fail('WORKER_SETUP_REQUIRED');
  try{if(plan&&(plan.accountId!==d.accountId||plan.bucketName!==d.bucketName||plan.sourceBucket!==sourceBucket||(plan.protocol!==PROTOCOL&&!(rebuild&&plan.protocol==='click2cloud-remote-1'))||!/^click2cloud-r2-[a-f0-9]{20}$/.test(plan.name??'')))fail('TRANSPORT_PLAN_INVALID');if(plan&&!/^[a-f0-9]{64}$/.test(plan.secret??'')&&!renewSigning)fail('WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED');const renewing=!!plan&&(renewSigning||plan.signingRenewalPending===true);if(renewing)rebuild=true;if(plan?.failure&&!retryDenied)throw workerError(safeWorkerDiagnostic(plan.failure));
  if(identity&&!auth.selectedAccountVerified)fail('WRONG_ACCOUNT');
  const expanding=expandScope&&!!plan?.prefixScope;
  if(expanding){prefixScope='';rebuild=true;}
  prefixScope??=plan?.prefixScope??'';
  if(plan&&prefixScope!==(plan.prefixScope??'')&&!expanding)fail('WORKER_DESTINATION_SCOPE_REQUIRED');
  if(plan?.state==='ready'&&!rebuild&&!inspect&&!recoverMissing)return plan;
  const base='/accounts/'+encodeURIComponent(d.accountId)+'/workers';
  const sub=await accountSubdomain(base,d.accountId,auth,bootstrapSubdomain);
  const observe=code=>passiveObservation(onObservation,{outcome:'ok',code});
  const enableRoute=async()=>{
   const path=base+'/scripts/'+plan.name+'/subdomain';
   if(plan.routeRequested||plan.failure?.operation==='script-subdomain-enable'){
    const route=await json(path,{},'script-subdomain-read',{...auth,workerIntent:'inspect'},true);
    if(route?.enabled===true){
     observe('CLOUDFLARE_WORKER_ROUTE_RECONCILED');
     return;
    }
   }
   plan={...plan,routeRequested:true};
   await savePlan(plan);
   await json(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({enabled:true})},'script-subdomain-enable',{...auth,workerIntent:'update'});
   observe('CLOUDFLARE_WORKER_ROUTE_ACKNOWLEDGED');
  };
  let recoveredMissing=false,workerIntent=plan?'update':'create';
  if(plan?.state==='pending'||plan&&(rebuild||inspect||recoverMissing)){
   const readSettings=()=>json(base+'/scripts/'+plan.name+'/settings',{},'script-settings-read',{...auth,workerIntent:'inspect'},true);
   let settings=await readSettings();
   const uploadUnconfirmed=plan.state==='pending'&&plan.failure?.operation==='script-upload'&&
    ['TRANSIENT_API_FAILURE','CLOUDFLARE_RESPONSE_INVALID'].includes(plan.failure.code);
   for(let attempt=0;!settings&&uploadUnconfirmed&&attempt<2;attempt++){
    await new Promise(resolve=>setTimeout(resolve,150*2**attempt));
    settings=await readSettings();
   }
   if(!settings&&uploadUnconfirmed)throw workerError(safeWorkerDiagnostic(plan.failure));
   if(settings){const bindings=settings.bindings??[];
    if(!bindings.some(x=>x.name==='STORAGE'&&x.type==='r2_bucket'&&x.bucket_name===d.bucketName)||!bindings.some(x=>x.name==='ACCOUNT_ID'&&x.text===d.accountId)||!bindings.some(x=>x.name==='BUCKET_NAME'&&x.text===d.bucketName)||!bindings.some(x=>x.name==='CLAIMS'&&x.type==='durable_object_namespace'&&x.class_name==='RemoteClaims'&&!x.script_name)||!bindings.some(x=>x.name==='SIGNING_KEY'&&x.type==='secret_text'))fail('PROVISION_RECONCILE_REQUIRED');
    const sourceBinding=bindings.find(x=>x.name==='SOURCE_STORAGE'),sourceName=bindings.find(x=>x.name==='SOURCE_BUCKET_NAME');
    if(sourceBucket
      ?sourceBinding?.type!=='r2_bucket'||sourceBinding.bucket_name!==sourceBucket||sourceName?.text!==sourceBucket
      :sourceBinding||sourceName)fail('PROVISION_RECONCILE_REQUIRED');
    const deployedScope=bindings.find(x=>x.name==='PREFIX_SCOPE')?.text;
    const deployedDigest=bindings.find(x=>x.name==='CODE_DIGEST')?.text;
    const desiredBinding=deployedScope===(plan.prefixScope??'');
    const previousBinding=plan.previousBinding&&deployedScope===plan.previousBinding.prefixScope&&deployedDigest===plan.previousBinding.codeDigest;
    if(!desiredBinding&&!previousBinding)fail('PROVISION_RECONCILE_REQUIRED');
    if(!plan.codeDigest||deployedDigest!==plan.codeDigest&&!previousBinding)fail('WORKER_BUILD_MISMATCH');
    if(plan.state==='ready'&&!rebuild){
     if(recoverMissing)fail('WORKER_ENDPOINT_MISSING');
     return plan;
    }
    if(plan.state==='pending'&&!renewing&&!expanding&&desiredBinding&&deployedDigest===plan.codeDigest){
     observe('CLOUDFLARE_WORKER_DEPLOYMENT_RECONCILED');
     await enableRoute();
     const {failure,previousBinding,signingRenewalPending,routeRequested,...resumed}=plan;
     plan={...resumed,state:'ready',url:'https://'+plan.name+'.'+sub.subdomain+'.workers.dev'};
     await savePlan(plan);return plan;
    }
   }else{if(updateOnly)fail('WORKER_SETUP_REQUIRED');recoveredMissing=true;workerIntent='create';}
  }
  if(plan&&!['ready','pending'].includes(plan.state))fail('PROVISION_RECONCILE_REQUIRED');
  auth={...auth,workerIntent};
  if(workerIntent==='create'&&auth?.scopes&&!hasWorkerCreateScope(auth.scopes))throw workerError(safeWorkerDiagnostic({operation:'script-upload',workerIntent:'create',code:'WORKER_CREATE_PERMISSION_REQUIRED',classification:'OAUTH_SCOPE_MISSING',httpStatus:null,providerCodes:[],missingScopes:['workers-scripts.admin'],grantedScopes:auth.scopes,scopeEvidence:auth.scopeEvidence,selectedAccountVerified:auth.selectedAccountVerified}));
  const updating=!!plan&&!recoveredMissing;
  if(workerName!==undefined&&!/^click2cloud-r2-[a-f0-9]{20}$/.test(workerName))fail('WORKER_ADDRESS_INVALID');
  if(!plan&&workerName&&await json(base+'/scripts/'+workerName+'/settings',{},'script-settings-read',{...auth,workerIntent:'inspect'},true))fail('PROVISION_RECONCILE_REQUIRED');
  const name=plan?.name??workerName??'click2cloud-r2-'+crypto.randomUUID().replace(/-/g,'').slice(0,20),secret=renewing&&!plan.signingRenewalPending||!plan?.secret?Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join(''):plan.secret;
  const previousBinding=plan?.previousBinding??(updating&&plan.state==='ready'?{prefixScope:plan.prefixScope??'',codeDigest:plan.codeDigest}:null);
  const sources=await Promise.all(WORKER_MODULES.map(async path=>[path,await readModule(path)])),codeDigest=await digest(sources);
  plan={name,secret,codeDigest,state:'pending',accountId:d.accountId,bucketName:d.bucketName,prefixScope,protocol:PROTOCOL,
   ...(sourceBucket?{sourceBucket}:{}),...(previousBinding?{previousBinding}:{}),...(renewing?{signingRenewalPending:true}:{})};await savePlan(plan);
  const form=new FormData();
  form.append('metadata',new Blob([JSON.stringify({main_module:'src/cloudflare/worker.mjs',compatibility_date:'2026-01-01',compatibility_flags:['nodejs_compat'],observability:{enabled:false},
   bindings:[{name:'STORAGE',type:'r2_bucket',bucket_name:d.bucketName},
    ...(sourceBucket?[{name:'SOURCE_STORAGE',type:'r2_bucket',bucket_name:sourceBucket},{name:'SOURCE_BUCKET_NAME',type:'plain_text',text:sourceBucket}]:[]),{name:'CLAIMS',type:'durable_object_namespace',class_name:'RemoteClaims'},
    {name:'CODE_DIGEST',type:'plain_text',text:codeDigest},{name:'ACCOUNT_ID',type:'plain_text',text:d.accountId},{name:'BUCKET_NAME',type:'plain_text',text:d.bucketName},{name:'PREFIX_SCOPE',type:'plain_text',text:prefixScope},
    {name:'SIGNING_KEY',type:'secret_text',text:secret}],...(!updating?{migrations:{new_tag:'v1',new_sqlite_classes:['RemoteClaims']}}:{})})],{type:'application/json'}));
  for(const [path,source] of sources)form.append(path,new Blob([source],{type:'application/javascript+module'}),path);
  await json(base+'/scripts/'+name,{method:'PUT',body:form},'script-upload',auth);
  observe('CLOUDFLARE_WORKER_UPLOAD_ACKNOWLEDGED');
  await enableRoute();
 if(!/^[a-z0-9-]+$/.test(sub?.subdomain??''))fail('WORKER_ADDRESS_UNAVAILABLE');
  delete plan.failure;delete plan.signingRenewalPending;delete plan.previousBinding;delete plan.routeRequested;
  plan={...plan,state:'ready',url:'https://'+name+'.'+sub.subdomain+'.workers.dev'};await savePlan(plan);return plan;
  }catch(error){const diagnostic=safeWorkerDiagnostic(error.diagnostic);if(diagnostic){if(plan)await savePlan({...plan,failure:diagnostic});throw workerError(diagnostic);}throw error;}
  });
 },async markVerified(target,sessionId){
  const d=remoteDestination(target),key=await planKey(d);
  return withPlanLock(key,async()=>{
   const plan=await load(key);
   if(plan?.state!=='ready')fail('WORKER_SETUP_REQUIRED');
   if(plan.accountId!==d.accountId||plan.bucketName!==d.bucketName||plan.protocol!==PROTOCOL)fail('TRANSPORT_PLAN_INVALID');
   if(plan.prefixScope&&d.prefix!==plan.prefixScope&&!d.prefix.startsWith(plan.prefixScope+'/'))fail('WORKER_DESTINATION_SCOPE_REQUIRED');
   const auth=await authority();
   if(auth?.sessionId&&auth.sessionId!==sessionId)fail('AUTHORIZATION_REVOKED');
   await store(key,{...plan,verifiedAt:Date.now(),verifiedTargets:{...plan.verifiedTargets,[d.prefix]:{at:Date.now(),sessionId,codeDigest:plan.codeDigest}}});
  });
 },async lookup(target,sourceBucket){return load(await planKey(remoteDestination(target),sourceBucket));}});
}
