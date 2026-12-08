import {corruptScreenshotRules} from '../src/screenshot/rules.mjs';
import {sameJSON} from '../src/core/json-value.mjs';
import {createManifestPreferences} from '../src/manifest/local-preferences.mjs';
import {createOperationalRecovery} from '../src/persistence/operational-recovery.mjs';
import {recoveryManifest} from '../src/persistence/recovery-manifest.mjs';
import {AESTHETIC_PREFERENCE_KEY} from '../src/aesthetic/host.mjs';
import {basicAuthKey,basicScreenshotConnection} from '../src/basic/lib/auth.js';
import {cf_default,redownRoot} from '../src/cloudflare/default.mjs';
import {createHistoryStore,HISTORY_CLEANUP_ALARM,QUEUE_CLEANUP_ALARM} from '../src/queue/store.mjs';
import {basicReceipt,currentReceipt,folderUploadReceipts,localDownloadReceipt,localSaveReceipt} from '../src/queue/receipts.mjs';
import {BASIC_CHANNEL, basicMenuProvider, createBasicHost} from '../src/basic/host.mjs';
import {createScreenshotConnections,screenshotConnectionKeys} from '../src/screenshot/connections.mjs';
import {createFirstCloudTracker,firstCloudKey,pendingFirstCloud,returningAuthentication} from './first-cloud-state.mjs';
import {basicDestinationKeys} from '../src/basic/lib/destinations.js';
import {createScreenshotBackground} from './screenshot-background.mjs';
import {exportOptions,exportPreferenceKey} from '../src/explorer/export-preferences.mjs';
import {showUploadsInHistoryKey} from '../src/history/upload-preference.mjs';
import {captureHistoryContext} from '../src/history/model.mjs';
import {retainedScreenshotOutput} from '../src/history/screenshot-output.mjs';
import {createManifestLocations} from '../src/cloudflare/manifest-locations.mjs';
import {createRecorderHost} from '../src/recorder/host.mjs';
import {createDepthNativeClick,createDepthFeedback} from '../src/modes/depth/native-click.mjs';
import {discoverDepthScope} from '../src/explorer/depth-inventory.mjs';
import {createBreadcrumbs} from '../src/glaciaring/breadcrumbs.mjs';
import {verifyProfileCopy} from '../src/persistence/profile-preservation.mjs';
import {BUILD_INFO} from '../src/build-info.mjs';
import {coalesceFileReads} from '../src/explorer/read-coalescer.mjs';
import {attachFilenameSearch} from '../src/explorer/search-file-api.mjs';
import {createShelfAttention,createShelfHistoryToggle,shelfHistoryCommand,shelfExplorerSearchCommand} from '../src/chrome/provider-panel.mjs';
import {createDailyBadge} from '../src/chrome/daily-badge.mjs';
import {storageFull} from '../src/chrome/storage-full.mjs';
import {createClosedShelfSaveNotice,createInitializationNotice} from '../src/chrome/save-notice.mjs';
import {createPreparationNotice,preparationNoticeChannel} from '../src/chrome/preparation-notice.mjs';
import {notificationEligible,createVisualFeedbackPreference} from '../src/aesthetic/visual-feedback.mjs';
import {createProjectileFeedback} from '../src/aesthetic/projectile.mjs';
import {screenshotShortcutSetupKey} from '../src/chrome/command-bindings.mjs';
import {appSenderDecision} from '../src/chrome/trusted-sender.mjs';
import {localUploadPort,uploadBatchJournal} from '../src/chrome/local-upload-files.mjs';
import {createPythonLab,labChannel} from '../src/chrome/python-lab/session.mjs';
import {createRightClickObservation} from '../src/chrome/python-lab/right-click.mjs';
import {sourceFromClick} from '../right2cloud-module/src/index.mjs';
import {createChromeRegistrar} from '../src/chrome/registrar.mjs';
import {operationIdentity,passiveObservation} from '../src/core/boundary-observation.mjs';
import {createCurrentStore} from '../src/persistence/current-store.mjs';
import {createEngine} from '../src/core/engine.mjs';
import {createEngineApi,toolRegistry} from '../src/api/service.mjs';
import {createShortcutStore,listCommands} from '../src/api/shortcuts.mjs';
import {createPermissions} from '../src/api/permissions.mjs';
import {createAgentGateway} from '../src/api/gateway.mjs';
import {createCloudflareOAuth,cloudflareOAuthKey,cloudflareScreenshotConnections,diagnoseCloudflare} from '../src/auth/cloudflare-oauth.mjs';
import {createClick2CloudFileApi} from '../src/explorer/index.mjs';
import {createExternalRecovery,directoryFiles,copyRecoveryDirectory} from '../src/persistence/external-recovery.mjs';
import {createRecoveryCrawl} from '../src/persistence/recovery-crawl.mjs';
import {createWholeCloudJobs} from '../src/api/whole-cloud.mjs';
import {createDiagnostics} from '../src/glaciaring/index.mjs';
import {createAgentDebugApi} from '../src/glaciaring/agent-api.mjs';
import {createDebugHost} from '../src/chrome/debug-host.mjs';
import {createProvisioner} from '../src/cloudflare/deployment.mjs';
import {createVerifiedBucket} from '../src/cloudflare/inventory.mjs';
import {createFileTransport} from '../src/cloudflare/file-transport.mjs';
import {createR2PublicDomains} from '../src/cloudflare/r2-public-domains.mjs';
import {createRemoteTransport,preparedDestination} from '../src/cloudflare/transport.mjs';
import {createCloudflareOnboarding,withCloudflareSetupLock} from '../src/cloudflare/onboarding.mjs';
import {sourceURL} from '../src/cloudflare/public-address.mjs';
import {levelHidden} from '../src/modes/nested/index.mjs';
import {uploadError,uploadId} from '../src/chrome/local-upload-plan.mjs';
import {createCloudflareSaveContinuity} from '../src/chrome/cloudflare-save-continuity.mjs';
import {createLocalUploadService,uploadCode,r2ReadScopes} from '../src/chrome/local-upload-service.mjs';
import {observeReceiptDelivery,receiptDataURL} from '../src/chrome/receipt-delivery.mjs';
import {createLocalDownloads,downloadReceiptPreferenceKey,localDownloadChannel} from '../src/chrome/local-download-service.mjs';
import {createLocalSaveDownloads,localDownloadsChannel} from '../src/chrome/local-save-downloads.mjs';
import {createLocalUploadBatches} from '../src/chrome/local-upload-batch.mjs';
import {qualifyUploadReceipt,readUploadReceiptSettings} from '../src/chrome/upload-receipt-policy.mjs';
import {downloadUploadReceipt,uploadReceiptGate} from '../src/chrome/local-upload-receipt-download.mjs';
import {scopeKey,targetKey,normalizeTarget,ancestors} from '../src/core/menu-identity.mjs';
// Coalesce trusted-storage access, but never retain a rejected startup attempt.
let storageReady;
function trustedStorage(){if(!storageReady){const attempt=Promise.resolve().then(()=>Promise.all(['local','session'].map(k=>chrome.storage[k].setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'}))));storageReady=attempt;attempt.catch(()=>{if(storageReady===attempt)storageReady=null;});}return storageReady;}
const workerEpoch=crypto.getRandomValues(new Uint32Array(1))[0]||1;
const breadcrumbs=createBreadcrumbs({epoch:workerEpoch,build:BUILD_INFO.revision,read:async()=>(await chrome.storage.local.get('criticalBreadcrumbs')).criticalBreadcrumbs,write:value=>chrome.storage.local.set({criticalBreadcrumbs:value})});
const lifecycle=(code,outcome='failed')=>breadcrumbs.enqueue({stage:'lifecycle',code,outcome});
lifecycle('OBSERVATION_WORKER_STARTED','ok');
for(const event of ['error','unhandledrejection'])globalThis.addEventListener?.(event,()=>lifecycle('OBSERVATION_WORKER_EXCEPTION'));
let observedNativeGeneration=0,observedNativeRevision=0;
const diagnostics=createDiagnostics({epoch:workerEpoch,build:BUILD_INFO.revision,onCritical:breadcrumbs.enqueue}),current=createCurrentStore({sink:diagnostics,readEstablishment:async()=>{await trustedStorage();const p=await chrome.storage.local.get(['nativeRegistration','currentProvenance']);return {established:!!p.currentProvenance||!!p.nativeRegistration||observedNativeGeneration>0,uncertain:!!p.currentProvenance&&(p.currentProvenance.version!==1||p.currentProvenance.established!==true),nativeGeneration:Math.max(observedNativeGeneration,p.nativeRegistration?.desired?.generation??0),nativeRevision:Math.max(observedNativeRevision,p.nativeRegistration?.desired?.modeRevision??0),native:{present:!!p.nativeRegistration,desiredGeneration:p.nativeRegistration?.desired?.generation??null,appliedGeneration:p.nativeRegistration?.appliedGeneration??null,state:['applying','acknowledged','applied','failed','partial'].includes(p.nativeRegistration?.state)?p.nativeRegistration.state:'unknown',rowCount:p.nativeRegistration?.desired?.rows?.length??0,roles:Object.fromEntries(['save','branch','provider-action','separator','navigation'].map(role=>[role,(p.nativeRegistration?.desired?.rows??[]).filter(r=>r.role===role).length]))}};},retainEstablishment:async proof=>{await chrome.storage.local.set({currentProvenance:proof});}});
let connectionObservation=null,attentionPreference=null;
const visualFeedback=createVisualFeedbackPreference(chrome.storage);
const projectile=createProjectileFeedback({chrome,preferences:visualFeedback});
const dailyBadge=createDailyBadge({chrome,
 countHistory:current.countRemoteResults,countBasic:range=>basic.verifiedCount(range),
 readPreferences:()=>current.readHistoryPreferences(),transmissionEnabled:()=>visualFeedback.value.toolbar});
visualFeedback.subscribe(value=>{if(!value.toolbar)dailyBadge.cancelTransmission();});
const queueHistory=createHistoryStore();
const observedQueueOperations=new Set();
async function accountQueueReceipt(project,row){
 if(project===currentReceipt){
  if(row.kind==='screenshot-to-cloud'?!row.screenshot?.finishedAt:row.state==='pending')observedQueueOperations.add(row.operationId);
  else observedQueueOperations.delete(row.operationId);
 }
 try{
  const records=project(row);
  if(records.length)await queueHistory.reconcile(records);
  void chrome.runtime.sendMessage({channel:'queue-history-changed'}).catch(()=>{});
 }catch{
  void chrome.runtime.sendMessage({channel:'queue-history-accounting-pending'}).catch(()=>{});
 }
}
const independentMenuProvider=provider=>provider==='local'||!!basicMenuProvider(provider);
function localSaveOutcome(row){
 const state={complete:'completed',failed:'failed',interrupted:'failed',canceled:'cancelled',unconfirmed:'uncertain'}[row.state]??'pending';
 return {state,code:row.error??(state==='completed'?'LOCAL_DOWNLOAD_COMPLETE':'LOCAL_DOWNLOAD_REQUESTED'),
  operationId:row.operationId};
}
const shelfHistory=createShelfHistoryToggle({chrome,
 onClosed:windowId=>{preparationNotice.repaint();void restoreInitializationAlarm({windowId}).catch(()=>{});},
 feedback:(windowId,code)=>{
 void chrome.runtime.sendMessage({channel:'shelf-history-feedback',windowId,code}).catch(()=>{});
}});
const canShowPreparation=()=>notificationEligible(visualFeedback,'preparing-worker');
const preparationNotice=createPreparationNotice({chrome,isClosed:shelfHistory.isClosed,allowed:canShowPreparation,
 confirmAllowed:()=>visualFeedback.read().then(canShowPreparation,()=>false)});
const observeNotice=code=>diagnostics.emit({stage:'chrome.save-notice',
 outcome:code==='CUSTOM_NOTICE_RENDERED'?'ok':code==='CUSTOM_NOTICE_OVERLOAD'?'skipped':'failed',code,operationId:operationIdentity()});
const saveNotice=createClosedShelfSaveNotice({chrome,preferences:visualFeedback,isClosed:shelfHistory.isClosed,reconnect:reconnectFromNotice,observe:observeNotice});
const initializationNotice=createInitializationNotice({chrome,preferences:visualFeedback,observe:observeNotice});
// Window and tab IDs are scoped to one browser session, including worker restarts.
const localNoticeSessionKey='redownLocalNoticeSessionV1';
let localNoticeSession;
const localNoticeReady=(async()=>{
 const saved=await chrome.storage.session.get(localNoticeSessionKey);
 const id=saved[localNoticeSessionKey]??crypto.randomUUID();
 if(!saved[localNoticeSessionKey])await chrome.storage.session.set({[localNoticeSessionKey]:id});
 localNoticeSession=id;
})().catch(()=>{});
const localSaves=createLocalSaveDownloads({chrome,observe:row=>accountQueueReceipt(localSaveReceipt,row),
 noticeSession:()=>localNoticeSession,
 onStorageFull:async row=>{
  await localNoticeReady;
  if(localNoticeSession&&row.originSession===localNoticeSession&&Number.isInteger(row.originWindowId)&&Number.isInteger(row.originTabId))
   void saveNotice.storageFull('local','local:'+row.id,{windowId:row.originWindowId,tabId:row.originTabId});
 },
 onVerified:async row=>{
  await localNoticeReady;
  if(localNoticeSession&&row.originSession===localNoticeSession&&Number.isInteger(row.originWindowId)&&Number.isInteger(row.originTabId))
   saveNotice.saved('local','local:'+row.id,{windowId:row.originWindowId,tabId:row.originTabId});
 }});
void localSaves.reconcilePending().catch(()=>lifecycle('LOCAL_SAVE_DOWNLOADS_UNAVAILABLE'));
const basic=createBasicHost({chrome,trustedStorage,onReady:()=>{void firstCloud.observe().catch(()=>{});return screenshotHost().completeDefault();},
 async readScreenshotOutput(operationId,outputId){
  return retainedScreenshotOutput(await current.readRemoteResult(operationId),{operationId,outputId});
 },onVerified:receipt=>{
 saveNotice.saved(receipt.provider,'basic:'+receipt.id);
 return dailyBadge.recordBasicVerified(receipt.badgeVerifiedAt);
},observeAttempt:row=>{
 if(['FAILED','UNCERTAIN'].includes(row?.state)&&storageFull(row.provider,row.code))
  void saveNotice.storageFull(row.provider,'basic:'+row.id);
 return accountQueueReceipt(basicReceipt,row);
}});
const basicProviders=['google','dropbox','onedrive'];
const basicAuthKeys=basicProviders.map(basicAuthKey);
async function readBasicDestinations(){
 await trustedStorage();
 const saved=await chrome.storage.local.get(basicAuthKeys);
 return basicProviders.flatMap(provider=>{
  const connection=basicScreenshotConnection(provider,saved[basicAuthKey(provider)]);
  if(!connection)return [];
  const [accountId,rootId]=connection.identity;
  return [{provider,accountId,...(rootId?{rootId}:{})}];
 });
}
const screenshotConnections=createScreenshotConnections({chrome,trustedStorage,basicConnection:basic.screenshotConnection});
const firstCloud=createFirstCloudTracker({storage:chrome.storage.local,connections:screenshotConnections.connected});
// An explicit UI attempt may outlive its notification or the Shelf document.
const authAttempts=new Map();
const engineLogin=(method,windowId)=>api.invoke({version:'3+1.1',method,params:{}},'gui',{windowId});
const explicitBasicLogin=message=>['auth.connect','auth.reconnect'].includes(message.op)&&
 basicProviders.includes(message.input?.provider)&&Object.keys(message.input).length===1;
function authOrigin(message,sender){
 const windowId=sender.tab?.windowId??message.windowId;
 return {windowId,...(Number.isInteger(sender.tab?.id)?{tabId:sender.tab.id}:{})};
}
function beginAuthentication(provider,origin,run,expected){
 if(authAttempts.has(provider))return null;
 const attempt={id:crypto.randomUUID(),cancelled:false,startedAt:Date.now()};
 authAttempts.set(provider,attempt);
 let returning=false;
 // Presentation evidence is optional and never delays the sign-in operation.
 void Promise.all([chrome.storage.local.get(firstCloudKey),screenshotConnections.connected()]).then(([stored,connections])=>{
  returning=returningAuthentication(stored[firstCloudKey],connections,attempt.startedAt);
 }).catch(()=>{});
 attempt.reply=Promise.resolve().then(run).then(reply=>{
  const status=provider==='cloudflare'?reply.data:reply.value;
  const verified=provider==='cloudflare'?reply.state==='completed'&&status?.state==='CONNECTED':
    reply.ok===true&&status?.provider===provider&&status.ready===true&&status.connected===true&&status.authorized===true&&status.reason==='READY';
  const matched=!expected||provider!=='cloudflare'||status?.accounts?.some(account=>account.id===expected.accountId);
  attempt.resultState=attempt.cancelled?'cancelled':verified?matched?'connected':'account-changed':
   reply.error?.code==='AUTH_CANCELLED'||reply.code==='OAUTH_CANCELLED'?'cancelled':'unavailable';
  if(attempt.resultState==='connected'){
   if(!expected)saveNotice.clearLogin(provider,origin.windowId);
   attempt.greeting=returning&&Number.isInteger(origin.windowId)&&notificationEligible(visualFeedback,
    provider==='cloudflare'?'welcome-home':'provider-hello');
   if(attempt.greeting)void saveNotice.authenticated(provider,attempt.id,origin);
  }
  return reply;
 }).finally(()=>{if(authAttempts.get(provider)===attempt)authAttempts.delete(provider);});
 return attempt;
}
async function cancelAuthentication(provider){
 const attempt=authAttempts.get(provider);
 if(attempt)attempt.cancelled=true;
 if(provider!=='cloudflare')return basic.cancelConnect(provider);
 const cancelled=await engineLogin('loginCancel');
 return cancelled.state==='completed'?{state:'cancelled',browserMayRemain:true}:{state:'unavailable'};
}
function reconnectFromNotice(provider,origin,login){
 const attempt=beginAuthentication(provider,origin??{},async()=>{
  if(authAttempts.get(provider)?.cancelled)
   return provider==='cloudflare'?{state:'cancelled',code:'OAUTH_CANCELLED'}:{ok:false,error:{code:'AUTH_CANCELLED'}};
  if(provider==='cloudflare')return engineLogin('loginBegin',origin?.windowId);
  const saved=(await readBasicDestinations()).find(target=>target.provider===provider);
  if(login.target&&(!saved||saved.accountId!==login.target.accountId||login.target.rootId&&saved.rootId!==login.target.rootId))
   return {ok:false,error:{code:'AUTH_ACCOUNT_CHANGED'}};
  if(authAttempts.get(provider)?.cancelled)return {ok:false,error:{code:'AUTH_CANCELLED'}};
  return {ok:true,value:await basic.connectForScreenshot(provider,[saved.accountId,...(saved.rootId?[saved.rootId]:[])])};
 },login.target);
 if(!attempt)return null;
 return {
  result:attempt.reply.then(reply=>({state:reply.error?.code==='AUTH_ACCOUNT_CHANGED'?'account-changed':attempt.resultState,greeting:attempt.greeting===true}),
   error=>({state:attempt.cancelled||error.code==='AUTH_CANCELLED'?'cancelled':error.code==='AUTH_ACCOUNT_CHANGED'?'account-changed':'unavailable'})),
  cancel:()=>authAttempts.get(provider)===attempt?cancelAuthentication(provider):{state:'settled'}
 };
}
const attention=createShelfAttention({chrome,preference:()=>attentionPreference,
 onOpened:info=>{saveNotice.shelfOpened(info.windowId);const result=shelfHistory.opened(info);preparationNotice.repaint();return result;},notify:()=>{void dailyBadge.refresh();}});
const oauth=createCloudflareOAuth({chrome,onStatus:s=>{connectionObservation=s;if(s.state==='DISCONNECTED')preparationNotice.clear();},
 resolveSetupAccount:accounts=>cloudflare.initializationAccount(accounts),
 onConnected:({sessionId})=>{
  snapshots.clear();
  void firstCloud.observe().catch(()=>{}).then(()=>oauth.preparationContext()).then(context=>{
   if(context?.sessionId===sessionId&&context.setupConsent?.accountId)
    return chrome.runtime.sendMessage({channel:'cloudflare-welcome',accountId:context.setupConsent.accountId,
     sessionId,windowId:context.setupConsent.windowId});
  }).catch(()=>{});
 }});
let inventory={revision:0,scopes:[]},inventoryHydrated=false,engine,revoking=false;
async function loadCloudInventory(signal){
 if(inventoryHydrated)return;
 const saved=await chrome.storage.local.get('discoveredInventory');
 signal?.throwIfAborted();
 if(inventoryHydrated)return;
 inventory=saved.discoveredInventory??inventory;
 inventoryHydrated=true;
}
function assertConnected(){if(revoking)throw Object.assign(Error(),{code:'AUTHORIZATION_REVOKED'});}
const setupOauth={...oauth,
 authority:()=>{assertConnected();return oauth.authority();},
 request:(...args)=>{assertConnected();return oauth.request(...args);}
};
const provisioner=createProvisioner({request:setupOauth.request,authority:setupOauth.authority,readModule:async path=>{const r=await fetch(chrome.runtime.getURL(path));if(!r.ok)throw Error('WORKER_MODULE_UNAVAILABLE');return r.text();},load:async key=>(await chrome.storage.local.get('remoteTransport:'+key))['remoteTransport:'+key],store:(key,value)=>chrome.storage.local.set({['remoteTransport:'+key]:value})});
async function checkSelectedBucket(target,auth,write=true,signal){
 assertConnected();
 if(write&&!auth.scopes?.includes('workers-r2.write')||!auth.scopes?.includes('workers-r2.read'))throw Object.assign(Error('INSUFFICIENT_SCOPE'),{code:'INSUFFICIENT_SCOPE'});
 const response=await oauth.request('/accounts/'+encodeURIComponent(target.accountId)+'/r2/buckets/'+encodeURIComponent(target.bucketName),{expectedSession:auth.sessionId,signal});
 const body=await response.json();
 assertConnected();
 if(!response.ok||body.success!==true){
  const diagnostic=diagnoseCloudflare(response,body,{context:'r2'}),code=response.status===404?'SELECTED_BUCKET_MISSING':diagnostic.code;
  throw Object.assign(Error(code),{code,diagnostic});
 }
 return true;
}
const remote=createRemoteTransport({expectedCodeDigest:BUILD_INFO.workerCodeDigest,requireCompleteSource:true,oauth,lookup:provisioner.lookup,verifyAuthority:checkSelectedBucket,record:recordRemote,authorizeSource:async s=>{try{sourceURL(s.url);return !s.bytes;}catch{return false;}}});
const snapshots=new Map();
async function remoteReady(target,signal){const a=await oauth.status();signal?.throwIfAborted();if(a.state!=='CONNECTED'||!a.accounts.some(x=>x.id===target.accountId))return false;const k=targetKey(target),snapshot=snapshots.get(k);if(snapshot&&Date.now()-snapshot.at<10000)return true;const r=await remote.status(target);signal?.throwIfAborted();if(r.state==='READY'){if(snapshots.size>=128)snapshots.delete(snapshots.keys().next().value);snapshots.set(k,{at:Date.now(),ready:true});}return r.state==='READY';}
const cloudflareInitializationAlarm='cloudflare-initialization';
const cloudflareInitializationRetry='cloudflareInitializationRetry';
const cloudflareSaveAlarm='cloudflare-save-continuity';
const initializationDelays=[0.5,1,2,4,8];
const initializationRetryable=new Set([
 'TRANSPORT_UNAVAILABLE','RESPONSE_INVALID','WORKER_UNAVAILABLE','TRANSIENT_API_FAILURE','WORKER_ENDPOINT_MISSING','REVISION_CONFLICT',
 'CLOUDFLARE_RESPONSE_INVALID','SERVICE_UNAVAILABLE','BUCKET_CREATE_UNCONFIRMED','SETUP_PROBE_REQUIRES_INSPECTION',
 'R2_CONFIRMED_INACTIVE','READINESS_RECONCILE_REQUIRED','READINESS_WRITE_UNVERIFIED','SETUP_COMPLETION_PENDING','WORKERS_SUBDOMAIN_UNAVAILABLE'
]);
visualFeedback.subscribe(()=>{
 if(!notificationEligible(visualFeedback,'preparing-worker'))preparationNotice.clear();
});
async function ensureInitializationAlarm(){
 if(!chrome.alarms?.get)return;
 const saved=(await chrome.storage.local.get(cloudflareInitializationRetry))[cloudflareInitializationRetry];
 if(saved&&!saved.stopped&&saved.attempt<initializationDelays.length&&!await chrome.alarms.get(cloudflareInitializationAlarm))
  await chrome.alarms.create(cloudflareInitializationAlarm,{delayInMinutes:initializationDelays[saved.attempt]});
}
function armInitialization(accountId,idempotencyKey,sessionId,{legacyStop=false}={}){
 return withCloudflareSetupLock(current,'initialization-wake',async()=>{
  if(!chrome.alarms?.get)throw Object.assign(Error(),{code:'INITIALIZATION_WAKE_UNAVAILABLE'});
  const saved=(await chrome.storage.local.get(cloudflareInitializationRetry))[cloudflareInitializationRetry];
  if(saved?.idempotencyKey!==idempotencyKey||saved.sessionId!==sessionId||legacyStop&&saved.stopped&&!saved.stopCode){
   await chrome.storage.local.set({[cloudflareInitializationRetry]:{accountId,idempotencyKey,sessionId,attempt:0}});
  }
  await ensureInitializationAlarm();
 });
}
async function restoreInitializationAlarm({windowId,accountId,expectedSession}={}){
 const context=await oauth.preparationContext();
 if(!context||expectedSession&&context.sessionId!==expectedSession)return;
 // A close in another window cannot act on an explicit login made elsewhere.
 if(windowId!==undefined&&context.setupConsent?.windowId!==undefined&&
    windowId!==context.setupConsent.windowId)return;
 if(windowId!==undefined&&context.setupConsent?.prepare){
  if(!context.setupConsent.accountId)return;
  accountId=context.setupConsent.accountId;
 }
 const result=await cloudflare.prepareInitialization({accountId,expectedSession:context.sessionId});
 await startPreparedInitialization(result,{recover:true});
}
async function nativeInitializationState(target){
 const state=await readCurrent(),evidence=registrar.inspect();
 return {
  ready:!evidence.pending&&evidence.acknowledgedGeneration===state.generation.desired&&
   engine.matchesCurrent(evidence.desired,state)&&evidence.desired?.rows.some(row=>
    row.role==='save'&&row.actionKind==='save'&&row.enabled&&row.visible!==false&&
    row.target&&targetKey(row.target)===targetKey(target)),
  permitted:state.product.providerVisibility.cloudflare&&Object.entries(state.configs).some(([mode,config])=>
   state.product.show[mode]&&(config.destinations??config.scopes).some(row=>!row.hidden&&targetKey(row.target)===targetKey(target)))
 };
}
async function startPreparedInitialization(result,{recover=false}={}){
 if(result.state==='completed'){
  if(result.target){
   const native=await nativeInitializationState(result.target);
   if(native.permitted&&!native.ready)await reconcileCloudflareMenu();
  }
  return;
 }
 if(result.state!=='pending')return;
 const saved=(await chrome.storage.local.get(cloudflareInitializationRetry))[cloudflareInitializationRetry];
 if(saved?.idempotencyKey!==result.operationId)return;
 // Preserve the one compatibility recovery for an old, unclassified stop.
 if(recover&&saved.stopped&&!saved.stopCode){
  const pending=await cloudflare.pendingInitialization(result.accountId);
  if(pending?.idempotencyKey===saved.idempotencyKey&&['approved','bucket-create-dispatched'].includes(pending.stage)){
   await armInitialization(saved.accountId,saved.idempotencyKey,saved.sessionId,{legacyStop:true});
   void wakeInitialization().catch(()=>{});
  }
 }else if(!saved.stopped&&saved.attempt===0)void wakeInitialization().catch(()=>{});
}
let initializationWake;
function wakeInitialization(){
 return initializationWake??=(resumeInitialization().finally(()=>{initializationWake=null;}));
}
async function resumeInitialization(){
 const attempt=await withCloudflareSetupLock(current,'initialization-wake',async()=>{
  const saved=(await chrome.storage.local.get(cloudflareInitializationRetry))[cloudflareInitializationRetry];
  if(!saved||saved.stopped||saved.attempt>=initializationDelays.length)return null;
  const next={...saved,attempt:saved.attempt+1};
  await chrome.storage.local.set({[cloudflareInitializationRetry]:next});
  // An interrupted provider attempt must not consume the only wake event.
  await ensureInitializationAlarm();
  return next;
 });
 if(!attempt)return;
 let result;
 try{
  result=await api.resumeCloudflare(attempt.accountId,{expectedSetupId:attempt.idempotencyKey,expectedSession:attempt.sessionId});
 }catch(error){result={code:error.code??'TRANSIENT_API_FAILURE'};}
 let nativeSaveReady=false,needsAck=false;
 if(result.state==='completed'&&result.target){
  let native=await nativeInitializationState(result.target).catch(()=>({}));
  if(native.permitted&&!native.ready){
   await reconcileCloudflareMenu().catch(()=>{});
   native=await nativeInitializationState(result.target).catch(()=>native);
  }
  nativeSaveReady=!!native.ready;
  needsAck=!!native.permitted&&!nativeSaveReady;
 }
 const stopCode=needsAck?'NATIVE_APPLY_INCOMPLETE':result.code??'INITIALIZATION_FAILED';
 const retrying=(needsAck||initializationRetryable.has(result.code))&&attempt.attempt<initializationDelays.length;
 await withCloudflareSetupLock(current,'initialization-wake',async()=>{
  const active=(await chrome.storage.local.get(cloudflareInitializationRetry))[cloudflareInitializationRetry];
  if(active?.idempotencyKey!==attempt.idempotencyKey||active.sessionId!==attempt.sessionId||active.attempt!==attempt.attempt)return;
  if(retrying)await ensureInitializationAlarm();
  else {
   await chrome.storage.local.set({[cloudflareInitializationRetry]:{...attempt,stopped:true,stopCode}});
   await chrome.alarms.clear(cloudflareInitializationAlarm);
  }
  // Chrome's optional notice follows the committed retry decision. The Shelf
  // receives the same result regardless of notification permissions or policy.
  if(!nativeSaveReady&&!retrying&&result.state!=='completed'&&result.code!=='NO_PENDING_SETUP')
   initializationNotice.show('Cloudflare setup paused','Check Cloudflare in ReDown Remotes for the next step.');
  void chrome.runtime.sendMessage({channel:'cloudflare-initialization-result',result:{
   state:needsAck?'pending':result.state,code:stopCode,stage:result.stage,retrying,nativeSaveReady
  }}).catch(()=>{});
 });
}
const cloudflare=createCloudflareOnboarding({current,oauth:setupOauth,inspectBucket:checkSelectedBucket,
 onDefaultSave:saveCloudflareDefault,onInitializationPending:armInitialization,onInitialDestination:(target,sessionId)=>{
  scheduleNative('NATIVE_LOGIN');
  void screenshotHost().completeDefault(target.accountId,sessionId).catch(()=>{});
  void chrome.runtime.sendMessage({channel:'cloudflare-initial-destination',accountId:target.accountId,sessionId}).catch(()=>{});
 },provisioner:{...provisioner,markVerified:async(t,sessionId)=>{await provisioner.markVerified(t,sessionId);snapshots.clear();}},transport:remote,readRequestedTarget:async()=>(await attention.read())?.target,openShelf:(provider,target,details)=>attention.attend(provider??'cloudflare',target,details),record:recordRemote,history:options=>current.readRemoteResults(options)});

function onVerifiedCurrent(row){
 const transmission=row.kind!=='screenshot-to-cloud'||row.state==='confirmed';
 if(row.kind!=='screenshot-to-cloud'&&row.saveMode!=='local-upload')saveNotice.saved('cloudflare','cloudflare:'+row.operationId);
 return dailyBadge.recordVerified(row,{transmission});
}
async function recordRemote(value){
 const saved=await current.recordRemoteResult(value,{onVerified:onVerifiedCurrent});
 void accountQueueReceipt(currentReceipt,saved);
 if(saved.kind==='save'&&saved.state!=='verified'&&saved.state!=='pending'&&storageFull('cloudflare',saved.code))
  void saveNotice.storageFull('cloudflare','r2:'+saved.operationId);
 try{void chrome.runtime.sendMessage({channel:'remote-result',result:{operationId:saved.operationId,state:saved.state,code:saved.code,kind:saved.kind,destination:saved.destination,key:saved.receipt?.key,stage:saved.stage,bytes:saved.bytes}}).catch(()=>{});}catch{/* No open app is normal; durable results remain inspectable. */}
 try{void Promise.resolve(fileApi.noteRemoteWrite(saved)).catch(()=>{});}catch{}
 return saved;
}
const executeFileMessage=createFileTransport({remote});

async function send(message,{signal}={}) {
  let path,field;
  if(message.type==='cfCreateBucket')return createVerifiedBucket(setupOauth,message);
  if(['cfCreateFolder','cfTransferObjects','cfRenameEntry','cfDeleteObjects'].includes(message.type))return executeFileMessage(message);
  if(message.type==='cfAccounts'){const status=await oauth.status();return {ok:true,accounts:status.accounts??[],cursor:''};}
  else if(message.type==='cfBuckets'){
    const status=await oauth.status();if(!status.accounts?.some(a=>a.id===message.accountId))throw Error('SCOPE_UNAUTHORIZED');
    const page=/^page:([1-9][0-9]*)$/.exec(message.cursor??'');path='/accounts/'+encodeURIComponent(message.accountId)+'/r2/buckets?per_page=1000'+(page?'&page='+page[1]:message.cursor?'&cursor='+encodeURIComponent(message.cursor):'');field='buckets';
  } else throw Object.assign(Error('AUTHORIZED_WORKER_TRANSPORT_UNAVAILABLE'),{code:'AUTHORIZED_WORKER_TRANSPORT_UNAVAILABLE'});
  const response=await oauth.request(path,{signal}),body=await response.json();
  if(!response.ok||body.success!==true)throw Object.assign(Error('PROVIDER_READ_FAILED'),{code:'PROVIDER_READ_FAILED'});
  const numericPage=Number(/^page:([1-9][0-9]*)$/.exec(message.cursor??'')?.[1]??1),nextPage=numericPage<(body.result_info?.total_pages??1)?'page:'+(numericPage+1):'';if((body.result?.truncated||body.result_info?.is_truncated)&&!body.result?.cursor&&!body.result_info?.cursor&&!nextPage)throw Error('PROVIDER_PAGINATION_UNAVAILABLE');
  return {ok:true,[field]:field==='buckets'?body.result.buckets.map(b=>({name:b.name})):body.result.map(a=>({id:a.id,name:a.name})),cursor:body.result?.cursor??body.result_info?.cursor??nextPage};
}
const baseFileApi=createClick2CloudFileApi({send,http:{request:oauth.request,boundedFetch:fetch}});
const providerFileApi=coalesceFileReads(Object.freeze({...baseFileApi,capabilities:baseFileApi.capabilities.filter(op=>['readChunk','accounts','buckets','list','listRaw','stat','preview','readStream','mkdir','copy','move','rename','delete','createBucket','upload'].includes(op)),async run(operation,input={},options={}) {
  if(operation==='upload')return localUploadService.run(input,options);
  // Unconfigured Worker transport is blocked before staging any object bytes.
  if(!['readChunk','accounts','buckets','list','listRaw','stat','preview','readStream','mkdir','copy','move','rename','delete','createBucket'].includes(operation))return {state:'blocked',code:'AUTHORIZED_WORKER_TRANSPORT_UNAVAILABLE'};
  const result=await baseFileApi.run(operation,input,options);
  if(operation==='list'&&result.state==='completed')await observeListing(input.source,result.data);
  return result;
}}),{authority:oauth.authority});
async function observeListing(source,result){
 try{await loadCloudInventory();}catch{return;}
 const t=normalizeTarget({provider:'cloudflare',connectionId:'cloudflare:'+source.accountId,...source,prefix:''});
 let s=inventory.scopes.find(x=>scopeKey(x.target)===scopeKey(t)),changed=false;
 if(!s){s={target:t,authorized:true,workerReady:false,folders:[],complete:false};inventory.scopes.push(s);changed=true;}
 for(const p of [source.prefix??'',...result.entries.filter(e=>e.folder).map(e=>e.key)])if(!s.folders.includes(p)){s.folders.push(p);changed=true;}
 if(changed){inventory.revision++;await chrome.storage.local.set({discoveredInventory:inventory}).catch(()=>{});}
}
const filenameApi=attachFilenameSearch(providerFileApi,{oauth,assertConnected,readFilePage:baseFileApi.run,onWrite(scopes,details){
 void chrome.runtime.sendMessage({channel:'filename-inventory-changed',scopes,...details}).catch(()=>{});
}});
const fileApi=Object.freeze({...filenameApi,async listDirectory(input,options){
 const result=await filenameApi.listDirectory(input,options);
 if(result.state==='completed')await observeListing(input.source,result.data);
 return result;
}});
// Menu inspection/boot projects saved observations without a full-cloud network
// sweep. Destination Save refreshes its exact new targets; every actual save
// independently rechecks current authority and scoped Worker capability.
async function getInventory({refreshTargets=[],refreshDepthScopes=[],refreshDepthReadiness=false,depthBudget,preparedTargets=[],saveSelection,localOnly=false,currentState,signal}={}) {
  const [liveStatus,state,observations]=await Promise.all([
    localOnly?null:oauth.status(),
    currentState??current.read(),
    chrome.storage.local.get(['depthInventory','depthRefreshPending',cloudflareOAuthKey]),
    loadCloudInventory(signal)
  ]);
  const {depthInventory=[],depthRefreshPending=[]}=observations;
  const localAccounts=localOnly?cloudflareScreenshotConnections(observations[cloudflareOAuthKey]):[];
  const status=liveStatus??{state:localAccounts.length?'CONNECTED':'DISCONNECTED',accounts:localAccounts};
  signal?.throwIfAborted();
  if(!localOnly)for(const b of state.product.recovery.buckets.filter(b=>b.enabled)){
    let index;
    try{index=await recoveryCrawl.inspect(b.target);}catch{continue;}
    signal?.throwIfAborted();
    let scope=inventory.scopes.find(s=>scopeKey(s.target)===scopeKey(b.target));
    if(!scope){scope={target:{...b.target,prefix:''},folders:[],complete:false};inventory.scopes.push(scope);}
    scope.folders=[...new Set([...scope.folders,...index.folders])];
  }
  const savedTargets=[state.product.defaultTarget,...Object.values(state.configs).flatMap(c=>(c.destinations??c.scopes??[]).map(d=>d.target))].filter(Boolean);
  // Keep the bounded Depth snapshot separate from Explorer and recovery observations.
  // A failed crawl leaves the previous snapshot intact.
  const depthSnapshots=new Map(depthInventory.map(s=>[scopeKey(s.target),s]));
  const pendingScopes=new Set(depthRefreshPending);
  const refreshSelections=refreshDepthScopes.filter(s=>!s.hidden);
  for(const selection of refreshSelections)pendingScopes.add(scopeKey(selection.target));
  if(refreshSelections.length)await chrome.storage.local.set({depthRefreshPending:[...pendingScopes]});
  const discovered=[],depthFailures=[];
  for(const selection of refreshSelections){
    signal?.throwIfAborted();
    try{
      if(status.state!=='CONNECTED'||!status.accounts.some(a=>a.id===selection.target.accountId))throw Object.assign(Error(),{code:'AUTH_REQUIRED'});
      const result=await discoverDepthScope(baseFileApi,selection,{...depthBudget,signal:signal??depthBudget?.signal});
      signal?.throwIfAborted();
      depthSnapshots.set(result.scopeKey,result);
      pendingScopes.delete(result.scopeKey);
      discovered.push(result.target,...result.folders.map(prefix=>({...result.target,prefix})));
    }catch(error){
      signal?.throwIfAborted();
      if(!saveSelection)throw error;
      const code=error?.code;
      depthFailures.push({target:selection.target,code:/^[A-Z0-9_]+$/.test(code??'')?code:'DEPTH_DISCOVERY_REQUIRED'});
    }
  }
  if(discovered.length){
    await chrome.storage.local.set({depthInventory:[...depthSnapshots.values()],depthRefreshPending:[...pendingScopes]});
    inventory.revision++;
  }
  const depthSelections=state.product.show.depth&&state.product.providerVisibility.cloudflare
    ?state.configs.depth.scopes.filter(s=>!s.hidden):[];
  const depthScopes=depthSelections.map(selection=>{
    const snapshot=depthSnapshots.get(scopeKey(selection.target));
    const previous=inventory.scopes.find(s=>scopeKey(s.target)===scopeKey(selection.target));
    const observed=snapshot??{target:selection.target,folders:previous?.folders??[],complete:false,listedDepth:0};
    return {...observed,stale:!observed.complete&&observed.listedDepth<selection.maxDepth||pendingScopes.has(scopeKey(selection.target))};
  });
  // Explicit diagnostics can refresh live readiness. Cold dispatch uses the
  // retained tree and keeps live authorization at the transfer boundary.
  const depthTargets=refreshDepthReadiness&&status.state==='CONNECTED'?depthScopes.flatMap((s,i)=>
    status.accounts.some(a=>a.id===s.target.accountId)?[s.target,...s.folders
      .filter(p=>p.split('/').filter(Boolean).length<=depthSelections[i].maxDepth)
      .map(prefix=>({...s.target,prefix}))]:[]):[];
  // Preview remains read-only. On explicit target refresh or cold reconciliation,
  // verify only visible curated Narrow ancestors, independently of child grants.
  const narrowTargets=state.product.show.nested&&state.product.providerVisibility.cloudflare
    ?state.configs.nested.destinations.filter(d=>!d.hidden)
      .flatMap(d=>['',...ancestors(d.target.prefix)].filter(prefix=>prefix!==d.target.prefix&&!levelHidden(d,prefix)).map(prefix=>({...d.target,prefix})))
    :[];
  const checkedTargets=new Set((saveSelection??[]).map(s=>targetKey(s.target)));
  const preparedBuckets=new Set(preparedTargets.map(scopeKey)),checkedBuckets=new Set((saveSelection??[]).map(s=>scopeKey(s.target)));
  const readinessTargets=[...new Map([...refreshTargets,...discovered,...depthTargets,...narrowTargets.filter(t=>refreshDepthReadiness||refreshTargets.some(r=>scopeKey(r)===scopeKey(t)))]
    .filter(t=>t.provider==='cloudflare'&&!checkedBuckets.has(scopeKey(t))).map(t=>[targetKey(t),t])).values()];
  if(refreshTargets.length||discovered.length)for(const t of [...refreshTargets,...discovered])snapshots.delete(targetKey(t));
  let readinessIndex=0;
  await Promise.all(Array.from({length:Math.min(4,readinessTargets.length)},async()=>{
    while(readinessIndex<readinessTargets.length){signal?.throwIfAborted();await remoteReady(readinessTargets[readinessIndex++],signal);}
  }));
  signal?.throwIfAborted();
  for(const saved of [...savedTargets,...narrowTargets]){let found=inventory.scopes.find(s=>scopeKey(s.target)===scopeKey(saved));if(!found){found={target:{...saved,prefix:''},folders:[],complete:false};inventory.scopes.push(found);}if(!found.folders.includes(saved.prefix))found.folders.push(saved.prefix);}
  const plans=new Map();
  for(const {target} of [...inventory.scopes,...depthScopes]){
    if(target.provider!=='cloudflare'||!status.accounts.some(a=>a.id===target.accountId)||plans.has(scopeKey(target)))continue;
    plans.set(scopeKey(target),Promise.resolve().then(()=>provisioner.lookup(target)).catch(()=>null));
  }
  for(const [key,plan] of plans)plans.set(key,await plan);
  const projectReady=t=>{
    const bucket=scopeKey(t);
    if(checkedBuckets.has(bucket)&&!preparedBuckets.has(bucket)&&checkedTargets.has(targetKey(t)))return false;
    const snapshot=snapshots.get(targetKey(t));
    if(!checkedBuckets.has(bucket)&&snapshot&&Date.now()-snapshot.at<10000)return snapshot.ready;
    try{return preparedDestination(plans.get(scopeKey(t)),t).state==='READY';}catch{return false;}
  };
  const projectScope=s=>({...s,authorized:status.state==='CONNECTED'&&status.accounts.some(a=>a.id===s.target.accountId),
    workerReady:projectReady(s.target),
    folders:s.folders.map(p=>{const prefix=typeof p==='string'?p:p.prefix;return {prefix,workerReady:projectReady({...s.target,prefix})};})});
  return {...inventory,scopes:inventory.scopes.map(projectScope),depthScopes:depthScopes.map(projectScope),
    depthCoverageComplete:depthScopes.every(s=>!s.stale),depthFailures};
}
const getAuthorization=async selection=>{
 if(revoking)return null;
 try{
  const auth=await oauth.authority();
  const target=selection?.provider?selection:registrar.inspect().desired?.rows.find(r=>r.id===String(selection?.menuItemId))?.target;
  const authorized=target?.provider==='cloudflare'&&target.connectionId==='cloudflare:'+target.accountId&&auth.accounts.some(a=>a.id===target.accountId);
  return {sessionId:auth.sessionId,authorizedTargets:authorized?[target]:[]};
 }catch{return null;}
};
const depthClick=createDepthNativeClick({current,inspect:()=>registrar.inspect(),authorize:getAuthorization,
 feedback:createDepthFeedback(chrome,()=>{void dailyBadge.refresh();})});
async function invokeProviderAction(input){
 if(input.provider==='local'&&input.source)return localSaveOutcome(await localSaves.saveSource(input.source,input));
 if(revoking)return {state:'blocked',code:'DISCONNECTING'};
 return cloudflare.invoke(input);
}
// MV3 supports static module loading only. The dependency graph is build-gated;
// execution/readiness stays deferred and never gates the native listener.
let recorder=null,recorderInitializationFailure=null,bootstrapDropped=0;
const bootstrapObservations=[];
function observeRecordedClick(delivery){
  if(recorder)return recorder.click(delivery);
  // Bounded early BASIC checkpoint. No RAW URLs/destination identities retained
  // before consent is restored. Each delivery keeps its own stage/outcome list.
  if(bootstrapObservations.length>=256){bootstrapDropped++;return;}
  const row=delivery.row,early={...delivery,info:{menuItemId:delivery.info.menuItemId,mediaType:delivery.info.mediaType},tab:undefined,row:{target:{provider:row?.target?.provider},providerAction:row?.providerAction,origin:{mode:row?.origin?.mode}}};
  const pending={early,events:[],forward:null};bootstrapObservations.push(pending);
  return event=>{if(pending.forward){pending.forward(event);return;}if(pending.events.length>=32){bootstrapDropped++;return;}const r=event.result;if(event.stage==='provider.verification')bootstrapDropped++;pending.events.push({monotonicMs:event.monotonicMs??performance.now(),timestampUtc:event.timestampUtc??new Date().toISOString(),stage:event.stage,outcome:event.outcome,code:event.code,...(event.stage==='native.identity'?{identity:{providerId:event.row?.target?.provider??event.row?.providerAction??event.row?.origin?.provider,mode:event.row?.origin?.mode,menuGeneration:event.menuGeneration}}:{}),...(r?{result:{state:r.state,code:r.code,completion:r.completion,proofKind:r.proofKind,receipt:{size:r.receipt?.size}}}:{})});};
}
void Promise.resolve().then(async()=>{
  recorder=await createRecorderHost({chrome,build:BUILD_INFO,startupGaps:()=>bootstrapDropped,readScreenshotReceipts:current.readScreenshotReceipts});
  for(const pending of bootstrapObservations){pending.forward=recorder.click(pending.early);for(const event of pending.events)pending.forward(event);pending.events.length=0;}
  bootstrapObservations.length=0;
}).catch(error=>{recorderInitializationFailure={stage:'recorder-initialization',causeName:['Error','TypeError','SyntaxError','ReferenceError','SecurityError','QuotaExceededError','InvalidStateError'].includes(error?.name)?error.name:'UnknownError'};bootstrapDropped+=bootstrapObservations.length;bootstrapObservations.length=0;});
function observeDeliveredClick(delivery){
 let trace=rightClickObservation.observe(delivery.row);
 const recorded=observeRecordedClick(delivery);
 return event=>{
  if(!trace&&event.stage==='native.identity')trace=rightClickObservation.observe(event.row);
  if(event.stage==='native.terminal')trace?.finish(event.result);
  else trace?.event(event);
  return recorded?.(event);
 };
}
let screenshots;
const screenshotHost=()=>screenshots??=createScreenshotBackground({chrome,oauth:setupOauth,current,fileApi,screenshotConnections,basic:basic.screenshot,localSaves,onVerified:onVerifiedCurrent,
 onConfirmed:(provider,id,origin)=>saveNotice.saved(provider,'screenshot:'+id,origin),
 onStorageFull:(provider,id,origin)=>saveNotice.storageFull(provider,'screenshot:'+id,origin),
 onReconnect:(target,operationId,origin)=>saveNotice.login(target.provider,operationId,origin,{target,operationId,sad:true}),
 observeResult:row=>accountQueueReceipt(currentReceipt,row),historyUrls:async(method,output,params)=>{
 if(method==='history-connect-domain'){
  if(params.confirmed!==true)throw Object.assign(Error('CONFIRMATION_REQUIRED'),{code:'CONFIRMATION_REQUIRED'});
  if(typeof params.domain!=='string')throw Object.assign(Error('CUSTOM_DOMAIN_INVALID'),{code:'CUSTOM_DOMAIN_INVALID'});
  return publicDomains.connectCustomDomain(output.target,params.domain);
 }
 const enable=method==='history-enable-public-urls';
 const result=await api.invoke({version:'3+1.1',method:enable?'enableBucketPublicAccess':'getPublicUrls',
  params:{source:output.target,key:output.key,...(enable?{confirmed:params.confirmed}:{})}},'gui',{screenshotHistory:true});
 if(result.state!=='completed')throw Object.assign(Error(result.code),{code:result.code});
 return result.data;
}});
chrome.commands?.onCommand?.addListener((command,tab)=>{
 if(command===shelfHistoryCommand)shelfHistory.command(tab);
 else if(command===shelfExplorerSearchCommand)shelfHistory.search(tab);
 else try{screenshotHost().onCommand(command,tab);}catch{lifecycle('OBSERVATION_WORKER_EXCEPTION');}
});
const readNativeRegistration=async()=>(await chrome.storage.local.get('nativeRegistration')).nativeRegistration??null;
const rightClickObservation=createRightClickObservation({readCurrent,inspectNative:()=>registrar.inspect(),
 readPlan:provisioner.lookup,readResult:current.readRemoteResult,
 readLastOperation:async()=>(await chrome.storage.local.get('lastSave')).lastSave?.operationId,readConnection:oauth.status});
const registrar=createChromeRegistrar({chrome,epoch:workerEpoch,readRegistration:readNativeRegistration,retiredRoots:['click2cloud-screenshot'],observeClick:observeDeliveredClick,depthClick,readDepthClickRow:async id=>(await readNativeRegistration())?.desired?.rows.find(r=>r.id===id&&r.origin?.mode==='depth'),beforeApply:async spec=>{const s=await readCurrent();if(s.generation.desired!==spec.generation||spec.mode==='composite'&&spec.modeRevision!==s.product.revision)throw Object.assign(Error(),{code:'STALE_GENERATION'});},onGesture:(info,tab)=>{projectile.arm(info,tab);const native=registrar.inspect(),row=native.desired?.rows.find(r=>r.id===String(info.menuItemId)),provider=row?.providerAction??row?.origin?.provider;attention.gesture(info,tab,{provider,enabled:!!row&&!native.pending&&native.acknowledgedGeneration===native.desired?.generation&&['save','provider-action'].includes(row.role),needsAttention:!independentMenuProvider(provider)&&(row?.role==='provider-action'||row?.actionKind==='attention'||connectionObservation?.state==='DISCONNECTED')});
},beforeClick:async info=>{
    const native=registrar.inspect(),itemId=String(info.menuItemId);
    const delivered=native.desired?.rows.find(r=>r.id===itemId);
    if(delivered?.providerAction==='local'&&!native.pending)return;
    // Basic uses its own authorization. The registrar still checks current
    // native acknowledgement, visibility and click context before dispatch.
    if(delivered?.role==='provider-action'&&basicMenuProvider(delivered.providerAction)&&!native.pending){
      const state=await readCurrent();
      if(state.product.providerVisibility[delivered.providerAction]!==true)throw Object.assign(Error(),{code:'STALE_GENERATION'});
      if(native.desired.generation===state.generation.desired)return;
    }
    if(!revoking&&registrar.cloudflareRouteAcknowledged(itemId,native.desired?.generation)){
      const state=await readCurrent(),active=registrar.inspect().desired;
      if(active===native.desired&&state.generation.desired===active.generation&&engine.matchesCurrent(active,state)&&
        registrar.cloudflareRouteAcknowledged(itemId,active.generation))return;
    }
    const retained=native.lastAcknowledged?null:await readNativeRegistration();
    const previous=native.lastAcknowledged??(retained?.state==='acknowledged'?retained.desired:null);
    const priorBasic=retained?.desired?.rows.find(r=>r.id===itemId&&independentMenuProvider(r.providerAction));
    const prior=previous?.rows.find(r=>r.id===itemId)??(delivered?.role==='provider-action'?delivered:priorBasic);
    if(revoking&&!independentMenuProvider(prior?.providerAction))throw Object.assign(Error(),{code:'AUTH_REQUIRED'});
    await nativeReady();
    const next=registrar.inspect().desired?.rows.find(r=>r.id===itemId);
    if(!prior||!next||prior.role!==next.role||prior.actionId!==next.actionId)
      throw Object.assign(Error(),{code:'STALE_GENERATION'});
  },sink:diagnostics,persist:async state=>{await chrome.storage.local.set({nativeRegistration:state});observedNativeGeneration=state.desired.generation;observedNativeRevision=state.desired.modeRevision;},getAuthorization,dispatchOwnsAuthorization:true,isIndependentProvider:independentMenuProvider,
  dispatchAttention:(provider,info)=>invokeProviderAction({provider,attentionContext:attention.context(info)}),
  dispatch:async(action,{info,tab,generation,depthAuthorization,observation})=>{
    const onAccepted=projectile.forClick(info);
    if(action.providerAction==='local')return localSaveOutcome(await localSaves.click(info,tab,onAccepted));
    const provider=basicMenuProvider(action.providerAction);
    if(provider){
      const result=await basic.click(provider,info,tab,onAccepted,action.basicTarget);
      if(result.state==='pending'||result.state==='failed'&&/^(?:AUTH_|OAUTH_CONFIG_REQUIRED$)/.test(result.code)){
        // Basic owns the click-time authorization and the failed save outcome.
        // Some Chrome versions reject sidePanel.open after the async check.
        try{
          await attention.attend(action.providerAction,undefined,{code:result.code,context:attention.context(info)});
        }catch{/* The original provider failure remains available in the Shelf. */}
      }
      return result;
    }
    let source;try{source={...sourceFromClick(info),historyContext:captureHistoryContext(info,tab)};}catch(error){if(!action.providerAction&&action.actionKind!=='attention')return {state:'blocked',code:error.code??'SOURCE_INVALID'};}
    return engine.save({observation,depthAuthorization,itemId:String(info.menuItemId),generation:generation??registrar.inspect().acknowledgedGeneration,attentionContext:attention.context(info),context:['video','audio'].includes(info.mediaType)?info.mediaType:info.srcUrl?'image':info.linkUrl?'link':'page',source,onAccepted});
  },onOutcome:result=>{
    if(result.code==='RESOURCE_BUSY'&&!showSaveBusy())return;
    void chrome.storage.local.set({lastSave:{state:result.state,code:result.code??'OK',operationId:result.remoteOperationId??result.operationId??result.attemptId,completion:result.completion??null,requiredAction:result.requiredAction??null}}).catch(()=>{});
  }
});
let lastSaveBusy=0;
function showSaveBusy(){
 const now=Date.now();
 if(now-lastSaveBusy<500)return false;
 lastSaveBusy=now;
 void chrome.runtime.sendMessage({channel:'remote-result',result:{kind:'save',state:'blocked',code:'RESOURCE_BUSY'}}).catch(()=>{});
 return true;
}
async function reconcileCloudflareMenu(){
 const scheduled=scheduleNative('NATIVE_LOGIN');
 await scheduled;
 if(nativeAttempt&&nativeAttempt!==scheduled)await nativeAttempt;
}
async function saveCloudflareDefault({accountId,sessionId,source,signal,onAccepted,dispatchPreparationMs}){
 const prepared=await cloudflare.initialize({accountId,expectedSession:sessionId});
 if(prepared.state!=='completed')return prepared;
 const target=cf_default((await readCurrent()).product,accountId);
 if(!target)return {state:'blocked',code:'TARGET_NOT_CONFIGURED'};
 await reconcileCloudflareMenu();
 const evidence=registrar.inspect();
 const row=evidence.desired?.rows.find(row=>row.provenance&&row.role==='save'&&row.actionKind==='save'&&
  row.enabled&&row.visible&&targetKey(row.target)===targetKey(target));
 if(!row)return {state:'blocked',code:'TARGET_NOT_CONFIGURED'};
 const authorize=async()=>!revoking&&(await setupOauth.authority()).sessionId===sessionId&&
  await isCurrentCloudflareRoute(target,row.id);
 const result=await cloudflareSaves.save({target,source,signal,onAccepted,dispatchPreparationMs,
  operationId:crypto.randomUUID(),provenance:row.provenance,authorize});
 return result.state==='verified'?{...result,state:'completed',completion:'verified'}:result;
}
async function prepareCloudflareSave(target,options){
 const saved=await readCurrent();
 if(targetKey(redownRoot(target.accountId))!==targetKey(target))return cloudflare.ensureSaveReady(target,options);
 let pending=await cloudflare.pendingInitialization(target.accountId,{target});
 if(!pending&&!saved.product.cloudflare.pending.includes(target.accountId))return cloudflare.ensureSaveReady(target,options);
 if(options.signal?.aborted||!await options.authorize())return {state:'blocked',code:'AUTHORIZATION_REVOKED'};
 if(!pending){
  const admitted=await cloudflare.admitInitialization({reuseApprovalOnly:true,requestedAccountId:target.accountId});
  if(admitted.state!=='pending')return admitted.state==='completed'?cloudflare.ensureSaveReady(target,options):admitted;
  pending=await cloudflare.pendingInitialization(target.accountId,{target});
 }
 const result=pending?await api.resumeCloudflare(target.accountId,{
  target,expectedSetupId:pending.idempotencyKey,expectedSession:options.expectedSession
 }):{state:'blocked',code:'NO_PENDING_SETUP'};
 if(result.code==='NO_PENDING_SETUP'){
  const latest=await readCurrent();
  if(!latest.product.cloudflare.pending.includes(target.accountId)&&cf_default(latest.product,target.accountId))return cloudflare.ensureSaveReady(target,options);
 }
 return result;
}
async function isCurrentCloudflareRoute(target,entryId){
  await nativeReady();
  const state=await readCurrent(),native=registrar.inspect(),spec=native.desired;
  if(native.pending||!spec||spec.generation!==state.generation.desired||!engine.matchesCurrent(spec,state))
   throw Object.assign(Error(),{code:'NATIVE_APPLY_INCOMPLETE'});
  const row=spec.rows.find(row=>row.id===entryId);
  return !!row&&row.role==='save'&&row.actionKind==='save'&&row.enabled&&row.visible&&
    targetKey(row.target)===targetKey(target)&&
    (native.acknowledgedGeneration===spec.generation||registrar.cloudflareRouteAcknowledged(row.id,spec.generation));
}
const cloudflareSaves=createCloudflareSaveContinuity({
 current,oauth:setupOauth,transport:remote,prepare:prepareCloudflareSave,record:recordRemote,readPlan:provisioner.lookup,
 async armWake(){
  if(!await chrome.alarms.get(cloudflareSaveAlarm))
   await chrome.alarms.create(cloudflareSaveAlarm,{delayInMinutes:0.5});
 },
 authorizeRoute:job=>isCurrentCloudflareRoute(job.target,job.provenance.entryId)
});
engine=createEngine({current,registrar,fileApi,providerSetupActions:true,providers:{},getAuthorization,diagnostics,
  remoteSave:async input=>{if(revoking)return {state:'blocked',code:'DISCONNECTING'};return cloudflareSaves.save(input);},onProviderAction:invokeProviderAction,
  authorizeSource:async s=>{if(s.bytes instanceof Uint8Array)return true;try{const u=new URL(s.url);return ['https:','http:'].includes(u.protocol)&&await chrome.permissions.contains({origins:[u.origin+'/*']});}catch{return false;}},fetchSource:fetch});
async function external(){const h=await current.readBackupRoot();if(!h||await h.queryPermission({mode:'readwrite'})!=='granted')throw Error('EXTERNAL_RECOVERY_UNAVAILABLE');return createExternalRecovery({files:directoryFiles(h)});}
const recovery={verifyProfileCopy:async()=>{const h=await current.readBackupRoot();if(!h||await h.queryPermission({mode:'readwrite'})!=='granted')throw Error('RECOVERY_PRESERVATION_REQUIRED');return verifyProfileCopy(directoryFiles(h),chrome.runtime.id);},choose:async options=>{
  const candidate=await current.readBackupCandidate();if(!candidate||await candidate.queryPermission({mode:'readwrite'})!=='granted')throw Error('EXTERNAL_RECOVERY_UNAVAILABLE');
  const previous=await current.readBackupRoot();
  if(options?.purpose==='rebuild'){const proof=await verifyProfileCopy(directoryFiles(candidate),chrome.runtime.id);if(previous&&!await previous.isSameEntry(candidate))throw Error('PREVIOUS_BACKUP_REQUIRES_REVIEW');if(!previous)await current.attachRecoveryRoot(candidate);return proof;}
  if(previous&&await previous.queryPermission({mode:'readwrite'})!=='granted')throw Error('PREVIOUS_BACKUP_PERMISSION_REQUIRED');
  if(previous&&!await previous.isSameEntry(candidate))await copyRecoveryDirectory(previous,candidate);
  const test=createExternalRecovery({files:directoryFiles(candidate)});await test.writeNamespace('recovery-root-check',{schemaVersion:1,verified:true});
  await current.setBackupRoot(candidate);return {state:'VERIFIED',evidenceClass:'external-filesystem-readback'};
},status:async()=>{try{await external();return {state:'AVAILABLE',evidence:'user-authorized-directory',windowsKnownFolder:'BLOCKED_NATIVE_COMPANION_REQUIRED'};}catch{return {state:'BLOCKED',code:'EXTERNAL_RECOVERY_UNAVAILABLE',windowsKnownFolder:'BLOCKED_NATIVE_COMPANION_REQUIRED'};}},...Object.fromEntries(['readNamespace','writeNamespace','readVerified','writeVerified','exportVerified','preserveEvidence'].map(m=>[m,async(...args)=>(await external())[m](...args)]))};
const cloudJobs=createWholeCloudJobs({recovery,fileApi,isAuthorized:async i=>{const stopped=(await chrome.storage.local.get('outlineStoppedAccounts')).outlineStoppedAccounts??[];if(stopped.includes(i.accountId))return false;const s=await oauth.status();return i.provider==='cloudflare'&&i.connectionId==='cloudflare:'+i.accountId&&s.state==='CONNECTED'&&s.accounts.some(a=>a.id===i.accountId);}});
const wholeCloud={...cloudJobs,enable:async(i,options)=>{const result=await cloudJobs.enable(i,options);const stopped=(await chrome.storage.local.get('outlineStoppedAccounts')).outlineStoppedAccounts??[];await chrome.storage.local.set({outlineStoppedAccounts:stopped.filter(a=>a!==i.accountId)});return result;}};
const oauthForApi={...oauth,connect:setupConsent=>{
  if(revoking)throw Object.assign(Error('SIGN_OUT_IN_PROGRESS'),{code:'SIGN_OUT_IN_PROGRESS'});
  return oauth.connect(undefined,{setupConsent});
},disconnect:async()=>{
  if(revoking)throw Object.assign(Error('SIGN_OUT_IN_PROGRESS'),{code:'SIGN_OUT_IN_PROGRESS'});
  revoking=true;snapshots.clear();
  const status=await oauth.cancel().catch(()=>({accounts:[]}));
  pythonLab.revoke('AUTHORIZATION_REVOKED');
  await localDownloads.revoke().catch(()=>{});
  try{
    try{
      const keys=(await chrome.storage.local.getKeys()).filter(key=>key.startsWith('remoteTransport:'));
      const plans=Object.values(await chrome.storage.local.get(keys)).filter(plan=>plan?.state==='ready'&&status.accounts.some(a=>a.id===plan.accountId));
      let next=0;
      await Promise.all(Array.from({length:Math.min(4,plans.length)},async()=>{
        while(next<plans.length){
          const plan=plans[next++],target={provider:'cloudflare',connectionId:'cloudflare:'+plan.accountId,accountId:plan.accountId,
            bucketName:plan.bucketName,prefix:plan.prefixScope?plan.prefixScope+'/':''};
          try{await remote.revoke(target,plan.sourceBucket);}catch{/* A failed revocation remains bounded by capability expiry. */}
        }
      }));
      const stopped=(await chrome.storage.local.get('outlineStoppedAccounts')).outlineStoppedAccounts??[];
      await chrome.storage.local.set({outlineStoppedAccounts:[...new Set([...stopped,...status.accounts.map(a=>a.id)])]});
      for(const identity of await wholeCloud.list())if(status.accounts.some(a=>a.id===identity.accountId))try{await wholeCloud.disable(identity);}catch{}
    }catch{/* Local credential removal still proceeds when ancillary state is unavailable. */}
    return await oauth.disconnect();
  }finally{
    const accounts=status.accounts??[];
    await Promise.all((accounts.length?accounts.map(a=>({provider:'cloudflare',accountId:a.id})):[{provider:'cloudflare'}]).map(scope=>fileApi.invalidateDirectorySearch(scope,{purge:true})));
    revoking=false;scheduleNative('NATIVE_DISCONNECT');passiveObservation(()=>chrome.runtime.sendMessage({channel:'connection-changed'}));
  }
}};
const recoveryCrawl=createRecoveryCrawl({fileApi,recovery,isAuthorized:async t=>{const s=await oauth.status();return s.state==='CONNECTED'&&s.accounts.some(a=>a.id===t.accountId)&&t.connectionId==='cloudflare:'+t.accountId;}});
const permissions=createPermissions();
const manifestLocations=createManifestLocations({oauth,current,provisioner,transport:remote});
const readExportOptions=async()=>exportOptions((await chrome.storage.local.get(exportPreferenceKey).catch(()=>({})))[exportPreferenceKey]);
const publicDomains=createR2PublicDomains({oauth,assertConnected});
const shortcutStore=createShortcutStore(chrome.storage.local,listCommands(toolRegistry));
const operationalRecovery=createOperationalRecovery({current,recorder:breadcrumbs,
 reconcile:async({signal})=>{
  const native=await api.reconcile({refreshDepthReadiness:false,lifecycle:true,signal});
  if(native.state!=='completed')return native;
  const saved=await current.read({signal});
  const registration=await readNativeRegistration();
  if(saved.generation.applied!==native.appliedGeneration||registration?.appliedGeneration!==native.appliedGeneration||
   !registration.desired.rows.some(row=>row.providerAction==='local'&&row.enabled&&row.visible)||
   saved.product.localRouting&&registration.desired.rows.some(row=>row.target&&row.target.provider!=='local'||row.providerAction&&row.providerAction!=='local'))
   return {state:'partial',code:'RECOVERY_NATIVE_UNCONFIRMED'};
  return native;
 },
 services:{
  async screenshot({signal,mode}){
   const settings=screenshotHost().settings;
   if(mode==='PACKAGED_LOCAL_RECOVERY')await settings.restoreLocalManifest(recoveryManifest.screenshot,signal);
   else {
    let saved;
    try{saved=await settings.read();}catch(error){if(!corruptScreenshotRules(error))throw error;}
    if(!saved||!saved.configured&&!saved.rules.length&&!saved.pendingDefault)
     await settings.restoreLocalManifest(recoveryManifest.screenshot,signal);
   }
  },
  async appearance({signal,mode}){
   const expected=recoveryManifest.appearance;
   const saved=(await chrome.storage.local.get(AESTHETIC_PREFERENCE_KEY))[AESTHETIC_PREFERENCE_KEY];
   if(mode!=='PACKAGED_LOCAL_RECOVERY'&&saved)return;
   signal.throwIfAborted();
   if(!sameJSON(saved,expected))await chrome.storage.local.set({[AESTHETIC_PREFERENCE_KEY]:expected});
   const verified=(await chrome.storage.local.get(AESTHETIC_PREFERENCE_KEY))[AESTHETIC_PREFERENCE_KEY];
   if(!sameJSON(verified,expected))throw Error('RECOVERY_APPEARANCE_UNCONFIRMED');
  },
  history:({signal})=>current.verifyRecoveryHistory(signal),
  queue:({signal})=>queueHistory.verifyOperational(signal),
  downloads:()=>localSaves.list(1)
 }});
const manifestPreferences=createManifestPreferences({
 storage:chrome.storage.local,current,queue:queueHistory,shortcuts:shortcutStore,afterWrite:async()=>{
  await scheduleQueueCleanup();
  const policy=await queueHistory.policy();
  if(policy.deleteSince)await chrome.alarms.create(HISTORY_CLEANUP_ALARM,{periodInMinutes:1});
  else await chrome.alarms.clear(HISTORY_CLEANUP_ALARM);
 }});
const api=createEngineApi({engine,current,operationalRecovery,manifestPreferences,shortcutStore,onHistoryPreferenceChange:dailyBadge.refresh,readExportOptions,...publicDomains,manifestLocations,diagnostics,breadcrumbs,readStorageHealth:async()=>{const storage=globalThis.navigator?.storage;if(!storage?.estimate||!storage?.persisted)return {state:'UNOBSERVED'};const [persistent,usage]=await Promise.all([storage.persisted(),storage.estimate()]);return {state:'OBSERVED_READ_ONLY',persistent,usageBytes:Number.isFinite(usage.usage)?usage.usage:null,quotaBytes:Number.isFinite(usage.quota)?usage.quota:null,pastDeletionCause:'UNKNOWN'};},readNative:readNativeRegistration,scheduleNative,startCloudflareInitialization:result=>void (result.restoreWake?restoreInitializationAlarm():startPreparedInitialization(result)).catch(()=>{}),onCloudflareLoginCommitted:()=>void chrome.runtime.sendMessage({channel:'connection-changed'}).catch(()=>{}),cancelCloudflareSave:cloudflareSaves.cancel,readState:readCurrent,fileApi,cloudflare,prepareFileWorker:cloudflare.ensureFileWorker,oauth:oauthForApi,recovery,wholeCloud,recoveryCrawl,getInventory,readBasicDestinations,attention,navigate:async(target,actor)=>{await chrome.storage.session.set({explorerLocation:target});if(actor!=='gui')try{await chrome.runtime.sendMessage({channel:'engine-navigation',target});}catch{}},
  screenshotSettings:()=>screenshotHost().settings,
  authorize:r=>r.actor==='gui'||permissions.authorize(r),confirm:r=>r.actor==='gui'||permissions.confirm(r)});
const gateway=createAgentGateway({api});
const debugApi=createAgentDebugApi({diagnostics,getMenu:g=>engine.getMenu(g??registrar.inspect().desired?.generation),getEvidence:engine.getEvidence,authorize:(_r,c)=>c?.grant??false});
const debugHost=createDebugHost({runtime:chrome.runtime,api:debugApi,getMenu:g=>engine.getMenu(g??registrar.inspect().desired?.generation),getEvidence:engine.getEvidence});
// Local File tickets and recovery metadata are available only to the trusted Shelf.
const uploadReadTransient = new Set(['TRANSPORT_UNAVAILABLE','NETWORK_ERROR','WORKER_UNREACHABLE','WORKER_UNAVAILABLE','RESOURCE_BUSY']);
const localUploadService=createLocalUploadService({assertConnected,oauth,lookup:provisioner.lookup,
 checkPrepared:preparedDestination,
 remote,executeFileMessage,runFileUpload:(input,options)=>fileApi.run('upload',input,options),
 current,onVerified:onVerifiedCurrent,onAccounted:row=>accountQueueReceipt(currentReceipt,row)
});
const receiptDelivery=observeReceiptDelivery({chrome,current,
 changed:delivery=>chrome.runtime.sendMessage({channel:'receipt-delivery-changed',delivery})});
void receiptDelivery.reconcile().catch(()=>{});
async function recordDownloadReceipt(job){
 if(!job.automaticReceipt||!['verified','partial','blocked','cancelled','uncertain','failed'].includes(job.state))return;
 return receiptDelivery.download('download',job.jobId,async()=>{
  const receipt=await localDownloads.receipt(job.jobId);
  const url=receiptDataURL(JSON.stringify(receipt)+'\n');
  if(!url)return 'manual-required';
  const id=await chrome.downloads.download({url,filename:'redown-download-receipt-'+job.jobId+'.json',saveAs:false});
  if(!Number.isInteger(id))throw Error('CHROME_DOWNLOAD_ID_UNAVAILABLE');
  return {state:'download-requested',id};
 });
}
const localDownloads=createLocalDownloads({current,authority:setupOauth.authority,
 makeFileApi:expectedSession=>createClick2CloudFileApi({send,http:{boundedFetch:fetch,
  request:(path,options)=>setupOauth.request(path,{...options,expectedSession,requiredScopes:r2ReadScopes,
   onSend:()=>{assertConnected();options.signal?.throwIfAborted();}})}}),
 allowExport:async mode=>exportOptions((await chrome.storage.local.get(exportPreferenceKey))[exportPreferenceKey])[mode],
 receiptEnabled:async()=>((await chrome.storage.local.get(downloadReceiptPreferenceKey))[downloadReceiptPreferenceKey]===true),
 onReceipt:receipt=>{
  void recordDownloadReceipt(receipt).catch(()=>{});
  void accountQueueReceipt(localDownloadReceipt,receipt);
  return chrome.runtime.sendMessage({channel:'local-download-changed',receipt});
 },
 onVerified:(id,files)=>dailyBadge.recordLocal(id,files)
});
const downloadAlarm='redown-local-download-wake';
let runningDownloads;
function wakeDownloads(){
 if(runningDownloads)return runningDownloads;
 runningDownloads=(async()=>{
  const jobs=(await current.activeDownloads()).filter(Boolean);
  if(jobs.length){
   // Alarm exists only while durable browser jobs remain, including worker restart.
   if(!await chrome.alarms.get(downloadAlarm))await chrome.alarms.create(downloadAlarm,{periodInMinutes:.5});
   await Promise.allSettled(jobs.map(job=>localDownloads.drive(job)));
  }
  if(!(await current.activeDownloads()).length)await chrome.alarms.clear(downloadAlarm);
 })().catch(()=>lifecycle('LOCAL_DOWNLOAD_SCHEDULER_UNAVAILABLE')).finally(()=>{runningDownloads=null;});
 return runningDownloads;
}
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name===downloadAlarm)void wakeDownloads();});
chrome.runtime.onStartup.addListener(()=>void wakeDownloads());
void wakeDownloads();
void current.recentDownloads().then(rows=>Promise.allSettled(rows.flatMap(row=>[
 recordDownloadReceipt(row),accountQueueReceipt(localDownloadReceipt,row)
]))).catch(()=>{});
const pythonLab=createPythonLab({runtime:chrome.runtime,storage:chrome.storage.local,diagnosticStorage:chrome.storage.session,
 build:BUILD_INFO,trustedStorage,permission:()=>chrome.permissions.contains({permissions:['nativeMessaging']}),
 authority:setupOauth.authority,
 buckets:(accountId,cursor,signal)=>send({type:'cfBuckets',accountId,cursor},{signal}),
 checkBucket:(target,auth,signal)=>checkSelectedBucket(target,auth,false,signal),
 workerPrefix:async target=>(await provisioner.lookup(target))?.prefixScope??'',
 checkUpload:localUploadService.checkDestination,upload:localUploadService.dispatchLabFile,
 readUploadOutcome:id=>current.readRemoteResult(id),reconcileUpload:localUploadService.reconcileFile,inspectRightClick:rightClickObservation.inspect,
 // Use production R2 stat/list/stream with exact OAuth session and scope
 // fences. The relay never owns either OAuth or signed Worker credentials.
 fileApi:(expectedSession,beforeRequest)=>createClick2CloudFileApi({send,http:{
  request:(path,options)=>{beforeRequest();return setupOauth.request(path,{...options,expectedSession,
   requiredScopes:r2ReadScopes});},
  boundedFetch:fetch
 }})
});
chrome.permissions?.onRemoved?.addListener(({permissions})=>{
 if(permissions?.includes('nativeMessaging'))pythonLab.revoke('NATIVE_PERMISSION_REVOKED');
});
const batchReceiptPorts=new Map();
const observeUploadEffect=code=>diagnostics.emit({stage:'chrome.local-upload',outcome:'failed',code,operationId:operationIdentity()});
async function requestUploadReceipt(receipt,gate){
 return receiptDelivery.download('upload',receipt.batchId,
  ()=>downloadUploadReceipt(chrome,receipt,gate,batchReceiptPorts.get(receipt.batchId)));
}
let historyProjection,historyProjectionTimer;
async function flushUploadHistory(){
 if(historyProjection)return historyProjection;
 historyProjection=(async()=>{
  const pending=await uploadBatchJournal.historyProjections();
  for(const snapshot of pending){
   const records=folderUploadReceipts(snapshot);
   for(let index=0;index<records.length;index+=250)await queueHistory.reconcile(records.slice(index,index+250));
   await uploadBatchJournal.acknowledgeHistory(snapshot);
  }
  if(pending.length)void chrome.runtime.sendMessage({channel:'queue-history-changed'}).catch(()=>{});
  if(pending.length===32)scheduleUploadHistory();
 })().catch(()=>observeUploadEffect('UPLOAD_HISTORY_PROJECTION_PENDING')).finally(()=>{historyProjection=null;});
 return historyProjection;
}
function scheduleUploadHistory(){
 if(historyProjectionTimer)return;
 historyProjectionTimer=setTimeout(()=>{historyProjectionTimer=null;void flushUploadHistory();},350);
}
const localUploadBatches=createLocalUploadBatches({
 journal:uploadBatchJournal,checkDestination:localUploadService.checkDestination,
 validatePlan:localUploadService.validatePlan,dispatch:localUploadService.dispatch,dispatchStored:localUploadService.dispatchStored,
 reconcile:localUploadService.reconcile,notify:saveNotice.savedBatch,receiptEnabled:()=>uploadReceiptGate(chrome.storage.local),downloadReceipt:requestUploadReceipt,
 showUploadHistory:async()=>((await chrome.storage.local.get(showUploadsInHistoryKey))[showUploadsInHistoryKey]!==false),
 historyChanged:scheduleUploadHistory,readReceiptDelivery:id=>receiptDelivery.read('upload',id),
 selectionReceiptPolicy:async (mode,items)=>qualifyUploadReceipt(await readUploadReceiptSettings(chrome.storage.local),mode,items),
 observe:observeUploadEffect,
 version:BUILD_INFO.extensionVersion
});
const durableUploadAlarm='redown-durable-local-upload';
const uploadRetryAlarm='redown-local-upload-retry';
let retryTimer;
async function scheduleUploadRetry(at){
 clearTimeout(retryTimer);
 const delay=Math.max(0,at-Date.now());
 if(delay<25_000)retryTimer=setTimeout(wakeLocalUploads,delay);
 await chrome.alarms.create(uploadRetryAlarm,{when:at});
}
async function driveLocalUploads(){
 await trustedStorage();
 await flushUploadHistory();
 const pending=await uploadBatchJournal.runnable();
 if(!pending.length){await chrome.alarms.clear(durableUploadAlarm).catch(()=>{});return;}
 if(!await chrome.alarms.get(durableUploadAlarm))await chrome.alarms.create(durableUploadAlarm,{periodInMinutes:.5});
 const results=await Promise.allSettled(pending.map(batch=>localUploadBatches.driveDurable(batch)));
 const due=results.flatMap(result=>Number.isFinite(result.value)?[result.value]:[]);
 if(due.length)await scheduleUploadRetry(Math.min(...due));
}
const wakeLocalUploads=()=>void driveLocalUploads().catch(()=>observeUploadEffect('LOCAL_UPLOAD_SCHEDULER_UNAVAILABLE'));
chrome.alarms.onAlarm.addListener(alarm=>{if([durableUploadAlarm,uploadRetryAlarm].includes(alarm.name))wakeLocalUploads();});
chrome.runtime.onStartup.addListener(wakeLocalUploads);
wakeLocalUploads();
chrome.runtime.onConnect?.addListener(port=>{
 if(port.name!==localUploadPort)return;
 if(!appSenderDecision(chrome.runtime,port.sender).accepted){port.disconnect();return;}
 const lease={};
 let active,batchId,storedSelection=false,disconnected=false,receiptRequest,receiptBatch;
 const sendLargeReceipt=payload=>new Promise((resolve,reject)=>{
  const id=crypto.randomUUID();
  const timer=setTimeout(()=>finish(Error('UPLOAD_RECEIPT_DOWNLOAD_UNACKNOWLEDGED')),25_000);
  function finish(error,value){
   clearTimeout(timer);
   receiptRequest=undefined;
   if(error)reject(error);else resolve(value);
  }
  receiptRequest={id,finish};
  try{port.postMessage({receiptDownload:{...payload,id}});}catch(error){finish(error);}
 });
 function registerReceiptPort(id){
  if(receiptBatch!==id&&batchReceiptPorts.get(receiptBatch)===sendLargeReceipt)batchReceiptPorts.delete(receiptBatch);
  receiptBatch=id;
  if(!batchReceiptPorts.has(id))batchReceiptPorts.set(id,sendLargeReceipt);
 }
 port.onDisconnect.addListener(()=>{
  disconnected=true;
  if(batchReceiptPorts.get(receiptBatch)===sendLargeReceipt)batchReceiptPorts.delete(receiptBatch);
  receiptRequest?.finish(Error('UPLOAD_RECEIPT_SHELF_UNAVAILABLE'));
  if(batchId&&!storedSelection)void localUploadBatches.stop(batchId,{detached:true},lease).catch(()=>{});
  else if(!batchId)active?.abort();
 });
 port.onMessage.addListener(message=>{
  if(message?.receiptAck){
   const pending=receiptRequest;
   if(message.receiptAck!==pending?.id)return;
   if(message.state==='disabled')pending.finish(null,'disabled');
   else if(message.state==='download-requested'&&Number.isInteger(message.downloadId))
    pending.finish(null,{state:'download-requested',id:message.downloadId});
   else pending.finish(Error('UPLOAD_RECEIPT_DOWNLOAD_FAILED'));
   return;
  }
  if(message?.ping===true)return;
  if(message?.cancel===true){
   if(batchId&&storedSelection)void localUploadBatches.cancelDurable(batchId).catch(()=>{});
   active?.abort();return;
  }
  if(!uploadId(message?.requestId))return;
  const reply=value=>{if(!disconnected)try{port.postMessage({requestId:message.requestId,...value});}catch{}};
  if(active){reply({state:'blocked',code:'RESOURCE_BUSY'});return;}
  const controller=new AbortController(),{signal}=controller;
  active=controller;
  void (async()=>{
   await trustedStorage();
   if(message.check===true)return localUploadBatches.check(message.source,signal);
   if(message.inspect===true)return localUploadBatches.inspect(message,signal);
   if(message.reconcile===true&&uploadId(message.batchId)){
    registerReceiptPort(message.batchId);
    const result=await localUploadBatches.reconcile(message,signal);
    if(result.batch?.durableRunnable==='yes')wakeLocalUploads();
    return result;
   }
   if((message.begin===true||message.resume===true)&&!batchId&&!disconnected&&uploadId(message.batchId)){
    batchId=message.batchId;
    storedSelection=message.begin===true&&uploadId(message.selectionId);
    registerReceiptPort(batchId);
    const windowId=port.sender.tab?.windowId??message.windowId;
    const result=await localUploadBatches[message.resume===true?'resume':'begin']({...message,origin:{windowId}},signal,lease);
    if(result.batch?.durableRunnable==='yes')wakeLocalUploads();
    return result;
   }
   if(!batchId||batchId!==message.batchId)
    throw uploadError('UPLOAD_BATCH_INVALID','Choose the local files again in the intended folder.');
   if(message.stop===true){
    const batch=await localUploadBatches.stop(batchId,{code:message.code},lease);
    return {state:'completed',batch};
   }
   return localUploadBatches.step(message,controller,progress=>reply({progress}),lease);
  })().then(result=>{
   active=undefined;
   reply(result);
  },error=>{
   active=undefined;
   const code=uploadCode(error.code,'LOCAL_UPLOAD_UNAVAILABLE');
   reply({state:signal.aborted?'cancelled':'blocked',code,retryable:message.check===true&&
    (uploadReadTransient.has(code)||error instanceof TypeError),error:signal.aborted?'Upload cancelled.':error.message});
  });
 });
});
const activePreviewReads=new Map();
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(message?.channel===labChannel){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond({ok:false,code:'LAB_SENDER_DENIED'});return false;}
    void pythonLab.request(message.action,message.input).then(respond);
    return true;
  }
  if(sender?.id===chrome.runtime.id&&sender.url===chrome.runtime.getURL('extension/mirror.html')){debugHost.request(message,sender).then(respond,()=>respond({state:'failed',code:'DEBUG_REQUEST_FAILED'}));return true;}
  if(message?.channel==='redown-console-save'&&message.browseReconnect===true){
    if(!appSenderDecision(chrome.runtime,sender).accepted)return false;
    const origin=authOrigin(message,sender);
    if(Number.isInteger(origin.windowId))void saveNotice.login('cloudflare',crypto.randomUUID(),origin,{sad:false});
    return false;
  }
  if(message?.channel===BASIC_CHANNEL){
    const explicit=message.api===1&&appSenderDecision(chrome.runtime,sender).accepted;
    const provider=message.input?.provider;
    if(explicit&&['auth.cancel','auth.logout'].includes(message.op)&&authAttempts.has(provider))
      authAttempts.get(provider).cancelled=true;
    const login=explicit&&explicitBasicLogin(message);
    const result=login?(beginAuthentication(provider,authOrigin(message,sender),()=>basic.request(message,sender))?.reply??
      Promise.resolve({ok:false,error:{code:'AUTH_CONNECTING',message:'A sign-in is already in progress.'}})):basic.request(message,sender);
    result.then(respond,()=>respond({
      ok:false,error:{code:'BASIC_HOST_FAILED',message:'The provider service could not respond. Reopen the Shelf and try again.'},
    }));
    return true;
  }
  if(message?.channel==='redown-console-save'&&message.restoreWelcome===true){
    if(!appSenderDecision(chrome.runtime,sender).accepted)return false;
    void chrome.storage.local.get(firstCloudKey).then(async saved=>{
      if(saved[firstCloudKey]?.state!=='awaiting-true-remote')return null;
      const context=await oauth.preparationContext(),accountId=context?.setupConsent?.accountId;
      return accountId?{accountId,sessionId:context.sessionId}:null;
    }).then(respond,()=>respond(null));
    return true;
  }
  if(message?.channel==='shelf-breadcrumb'){
    if(appSenderDecision(chrome.runtime,sender).accepted){
      if(message.event==='started')lifecycle('OBSERVATION_SHELF_STARTED','ok');
      if(message.event==='exception')lifecycle('OBSERVATION_SHELF_EXCEPTION');
      if(message.event==='divider-write-failed')lifecycle('OBSERVATION_DIVIDER_WRITE_FAILED');
    }
    return false;
  }
  if(message?.channel===localDownloadChannel){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond({ok:false,code:'UNTRUSTED_APP_SENDER'});return false;}
    const run=async()=>{
      await trustedStorage();
      if(message.action==='admit'){
        const receipt=await localDownloads.admit(message.input);
        void localDownloads.drive(receipt).catch(()=>lifecycle('LOCAL_DOWNLOAD_SCHEDULER_UNAVAILABLE'));
        if(!await chrome.alarms.get(downloadAlarm))await chrome.alarms.create(downloadAlarm,{periodInMinutes:.5});
        return receipt;
      }
      if(message.action==='list')return Promise.all((await localDownloads.list()).map(async job=>({
        ...job,receiptDelivery:await receiptDelivery.read('download',job.jobId)
      })));
      if(message.action==='receipt')return {...await localDownloads.receipt(message.jobId),
        receiptDelivery:await receiptDelivery.read('download',message.jobId)};
      if(message.action==='cancel')return localDownloads.cancel(message.jobId);
      throw Object.assign(Error(),{code:'DOWNLOAD_ACTION_INVALID'});
    };
    void run().then(data=>respond({ok:true,data}),error=>respond({ok:false,code:uploadCode(error.code,uploadCode(error.message,'DOWNLOAD_REQUEST_FAILED'))}));
    return true;
  }
  if(message?.channel==='verified-local-download'){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond({accepted:false});return false;}
    dailyBadge.recordLocal(message.jobId,message.files).then(()=>respond({accepted:true}),()=>respond({accepted:false}));
    return true;
  }
  if(message?.channel==='queue-control'){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond({ok:false});return false;}
    const {action,recordId}=message;
    const run=async()=>{
      if(action==='cancel-all'){
        await localDownloads.cancelAll?.();
        const pendingLocalJobs=await localUploadBatches.cancelDurableAll();
        wakeLocalUploads();
        const localJobs=localUploadService.cancelAll();
        const basicJobs=basic.cancelAll();
        const waitingCloudflareJobs=await cloudflareSaves.cancelWaiting().catch(()=>[{state:'blocked',code:'STORAGE_UNAVAILABLE'}]);
        const remoteJobs=remote.cancelActive();
        const known=new Set(remoteJobs.map(job=>job.id));
        const retained=await queueHistory.activeJobs(Date.now()-120_000);
        // A previous extension worker may have stopped while its remote save was running.
        const unfinished=retained.filter(job=>job.sourceApi==='r2'&&job.saveMode!=='local-upload'&&!known.has(job.sourceRecordId));
        const interrupted=await Promise.allSettled(unfinished.map(job=>{
          const {account,connection,bucket,folder}=job.destination;
          return remote.cancel({provider:'cloudflare',accountId:account,connectionId:connection,bucketName:bucket,prefix:folder??''},job.sourceRecordId);
        }));
        return {results:[...pendingLocalJobs,...localJobs,...waitingCloudflareJobs,...remoteJobs,...await basicJobs,...interrupted.map(result=>result.value??{state:'unsupported'})]};
      }
      if(action==='clear')return queueHistory.clearJobs();
      if(!['cancel','retry','dismiss','reconcile-upload'].includes(action)||typeof recordId!=='string'||recordId.length>2200)
        throw Error('QUEUE_INVALID_REQUEST');
      const job=await queueHistory.job(recordId);
      if(!job||job.acknowledged)throw Error('QUEUE_JOB_UNAVAILABLE');
      if(action==='dismiss')return queueHistory.acknowledge(recordId);
      if(action==='reconcile-upload'){
        if(localUploadService.isActive(job.sourceRecordId))throw Error('QUEUE_RECONCILIATION_UNAVAILABLE');
        const stored=await current.readRemoteResult(job.sourceRecordId);
        if(stored?.saveMode!=='local-upload'||!stored.localUpload)throw Error('QUEUE_RECONCILIATION_UNAVAILABLE');
        const upload=stored.localUpload;
        const receipt=await localUploadService.reconcileFile(upload);
        return {state:receipt?'verified':'uncertain'};
      }
      if(action==='retry'){
        if(job.terminal&&job.kind==='screenshot'&&job.recoverable&&job.retryExpiresAt>Date.now()&&
           ['failed','blocked','uncertain'].includes(job.status))
          return screenshotHost().request('retry',{operationId:job.sourceRecordId});
        if(!job.terminal||!['cancelled','failed'].includes(job.status)||job.retryExpiresAt<=Date.now())
          throw Error('QUEUE_RETRY_UNAVAILABLE');
        if(job.sourceApi?.startsWith('basic:')&&job.retryable&&job.retryExpiresAt>Date.now())
          return basic.retry(job.provider,job.sourceRecordId);
        throw Error('QUEUE_RETRY_UNAVAILABLE');
      }
      if(job.terminal||!job.cancellable)throw Error('QUEUE_CANCELLATION_UNAVAILABLE');
      if(job.sourceApi?.startsWith('basic:'))return basic.cancel(job.provider,job.sourceRecordId);
      if(job.sourceApi==='r2-download')return localDownloads.cancel(job.sourceRecordId);
      const local=localUploadService.cancel(job.sourceRecordId);
      if(local)return local;
      if(job.saveMode==='local-upload')throw Error('QUEUE_CANCELLATION_UNAVAILABLE');
      if(job.sourceApi==='r2'&&job.destination){
        const {account,connection,bucket,folder}=job.destination;
        const target={provider:'cloudflare',connectionId:connection,accountId:account,bucketName:bucket,prefix:folder??''};
        return cloudflareSaves.cancel({target,operationId:job.sourceRecordId});
      }
      throw Error('QUEUE_CANCELLATION_UNAVAILABLE');
    };
    run().then(data=>{
      void chrome.runtime.sendMessage({channel:'queue-history-changed'}).catch(()=>{});
      respond({ok:true,data});
    },error=>respond({ok:false,code:error.code??error.message}));
    return true;
  }
  if(message?.channel==='queue-history-scan'){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond({ok:false});return false;}
    const {source,cursor}=message;
    const validBasic=source==='basic'&&(cursor==null||typeof cursor==='string'&&/^[a-zA-Z0-9_-]{8,100}$/.test(cursor));
    const validCurrent=source==='current'&&(cursor==null||typeof cursor==='object'&&
      (typeof cursor.key==='string'&&cursor.key.startsWith('remote-result:')&&cursor.key.length<1024||
      Number.isSafeInteger(cursor.legacyOffset)&&cursor.legacyOffset>=0));
    if(!validBasic&&!validCurrent){respond({ok:false});return false;}
    const scan=validBasic?basic.historySource(cursor):
     flushUploadHistory().then(()=>current.readQueueHistorySource(cursor??{}));
    scan.then(({rows,next})=>{
      let malformed=0;
      const records=rows.flatMap(row=>{
        try{
          if(validBasic)return basicReceipt(row);
          const interrupted=(row.kind==='screenshot-to-cloud'?!row.screenshot?.finishedAt:row.state==='pending')&&
            !observedQueueOperations.has(row.operationId);
          return currentReceipt(row,{interrupted});
        }catch{malformed++;return [];}
      });
      respond({ok:true,records,next,malformed});
    },()=>respond({ok:false}));
    return true;
  }
  if(message?.channel===preparationNoticeChannel&&message.read===true){
    preparationNotice.snapshot(sender,message.windowId).then(respond,()=>respond(null));
    return true;
  }
  if(message?.channel==='shelf-preparation'){
    if(!appSenderDecision(chrome.runtime,sender).accepted||typeof message.accountId!=='string'||
       typeof message.sessionId!=='string')return false;
    const prepare=()=>restoreInitializationAlarm({accountId:message.accountId,expectedSession:message.sessionId});
    const tutorial=async()=>{
     const context=await oauth.preparationContext();
     if(context?.sessionId===message.sessionId&&context.setupConsent?.accountId===message.accountId)
      await firstCloud.afterTrueRemote();
    };
    if(message.tutorial===true)void tutorial().catch(()=>{});
    void (message.prepare===false?Promise.resolve():prepare()).then(()=>respond(null),()=>respond(null));
    return true;
  }
  if(message?.channel==='shelf-history'){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond(null);return false;}
    shelfHistory.request(message.method,message.windowId,message.view,sender,message.sequence).then(respond,()=>respond(null));
    return true;
  }
  if(message?.channel==='screenshot'){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond({state:'blocked',code:'UNTRUSTED_APP_SENDER'});return false;}
    Promise.resolve().then(()=>screenshotHost().request(message.method,message.params)).then(data=>respond({state:'completed',data}),error=>
     respond({state:'failed',code:/^[A-Z][A-Z0-9_]{1,79}$/.test(error?.code??'')?error.code:'SCREENSHOT_REQUEST_FAILED',
      ...(Number.isSafeInteger(error?.httpStatus)?{httpStatus:error.httpStatus}:{}),...(error?.providerCodes?{providerCodes:error.providerCodes}:{}),
      ...(error?.code==='SCREENSHOT_CARD_LIMIT_EXCEEDED'?{details:error.details}:{})}));
    return true;
  }
  if(message?.channel===localDownloadsChannel){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond({ok:false,code:'UNTRUSTED_APP_SENDER'});return false;}
    if(message.method!=='list'||!Number.isSafeInteger(message.page)||message.page<1){respond({ok:false,code:'DOWNLOADS_REQUEST_INVALID'});return false;}
    localSaves.list(message.page).then(data=>respond({ok:true,data}),()=>respond({ok:false,code:'LOCAL_SAVE_DOWNLOADS_UNAVAILABLE'}));
    return true;
  }
  if(message?.channel==='recorder'){
    if(!appSenderDecision(chrome.runtime,sender).accepted){respond({version:2,state:'blocked',code:'UNTRUSTED_APP_SENDER'});return false;}
    if(!recorder){respond({version:2,state:'failed',code:recorderInitializationFailure?'RECORDER_INITIALIZATION_FAILED':'RECORDER_NOT_READY',...(recorderInitializationFailure?{diagnostic:recorderInitializationFailure}:{})});return false;}
    recorder.request(message).then(respond,()=>respond({version:2,state:'failed',code:'RECORDER_UNAVAILABLE'}));return true;
  }
  if(message?.channel!=='engine')return false;
  const senderDecision=appSenderDecision(chrome.runtime,sender);
  if(!senderDecision.accepted){respond({version:'3+1.1',state:'blocked',code:'UNTRUSTED_APP_SENDER',diagnostic:{stage:'sender-validation',reason:senderDecision.reason}});return false;}
  const readOwner=sender.documentId??sender.tab?.id??sender.url;
  if(uploadId(message.cancelReadId)){
    activePreviewReads.get(JSON.stringify([readOwner,message.cancelReadId]))?.abort();
    respond(null);
    return false;
  }
  let readKey,readController;
  if((message.method==='readFile'&&message.params?.textPreview||message.method==='readFileChunk')&&uploadId(message.readId)){
    readKey=JSON.stringify([readOwner,message.readId]);
    if(activePreviewReads.size>=4||activePreviewReads.has(readKey)){
      respond({version:'3+1.1',state:'blocked',code:'RESOURCE_BUSY'});
      return false;
    }
    readController=new AbortController();
    activePreviewReads.set(readKey,readController);
  }
  // Returning literal true keeps Chrome's response channel alive across startup
  // and async API work. Every accepted request settles through this one owner.
  const failed=(code,stage,error)=>{const cause=error?.code??error?.message;return {version:'3+1.1',state:'failed',code,diagnostic:{stage,...(/^[A-Z][A-Z0-9_]{2,79}$/.test(cause??'')?{causeCode:cause}:{}),...(['AbortError','InvalidStateError','QuotaExceededError','SecurityError','VersionError','UnknownError'].includes(error?.name)?{causeName:error.name}:{})}};};
  // The API owns each operation's dependencies. Auth needs only trusted Chrome
  // credential storage; data operations still validate CURRENT through readCurrent.
  const recoveryRequest=message.method==='recoverOperations'||message.method==='getEngineHealth'&&message.params?.view==='recovery';
  const storageAccess=recoveryRequest?Promise.resolve():trustedStorage();
  storageAccess.then(async()=>{
    try{
      const origin=authOrigin(message,sender),invoke=()=>api.invoke({version:message.version,method:message.method,params:message.params},
        'gui',{signal:readController?.signal,windowId:origin.windowId});
      if(['loginCancel','disconnect'].includes(message.method)&&authAttempts.has('cloudflare'))
        authAttempts.get('cloudflare').cancelled=true;
      const login=message.method==='loginBegin'&&!message.params?.verifyOnly&&message.version==='3+1.1';
      const result=await (login?(beginAuthentication('cloudflare',origin,invoke)?.reply??
        {state:'blocked',version:'3+1.1',code:'OAUTH_WINDOW_ACTIVE'}):invoke());
      return result&&typeof result==='object'&&typeof result.state==='string'?result:failed('ENGINE_RESPONSE_INVALID','invoke');
    }
    catch(error){return failed('ENGINE_INVOCATION_FAILED','invoke',error);}
  },error=>failed('STORAGE_ACCESS_UNAVAILABLE','credential-storage',error)).then(respond).finally(()=>{if(readKey)activePreviewReads.delete(readKey);});return true;
});
chrome.action.onClicked.addListener(tab=>{void attention.manual(tab);});
void chrome.sidePanel?.setOptions({path:'extension/app.html',enabled:true}).catch(()=>{});
chrome.alarms.onAlarm.addListener(alarm=>{
 if(alarm.name===cloudflareInitializationAlarm)void wakeInitialization().catch(()=>{});
 if(alarm.name===cloudflareSaveAlarm)void cloudflareSaves.resume().catch(()=>{});
 if(alarm.name===QUEUE_CLEANUP_ALARM)void Promise.all([queueHistory.maintainJobs(),basic.expirePending()]).then(()=>
  chrome.runtime.sendMessage({channel:'queue-history-changed'})).catch(()=>{});
 if(alarm.name===HISTORY_CLEANUP_ALARM)void queueHistory.maintain().catch(()=>{
  void chrome.runtime.sendMessage({channel:'queue-history-accounting-pending'}).catch(()=>{});
 });
});
async function scheduleQueueCleanup(){
 const policy=await queueHistory.queuePolicy();
 if(policy.normalMinutes===null&&policy.keepErrors)return chrome.alarms.clear(QUEUE_CLEANUP_ALARM);
 if(!await chrome.alarms.get(QUEUE_CLEANUP_ALARM))
  await chrome.alarms.create(QUEUE_CLEANUP_ALARM,{periodInMinutes:1});
}
void scheduleQueueCleanup().catch(()=>{});
chrome.runtime.onStartup.addListener(()=>{
 void queueHistory.policy().then(policy=>{
  if(policy.deleteSince)return chrome.alarms.create(HISTORY_CLEANUP_ALARM,{periodInMinutes:1});
 }).catch(()=>{});
});
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='whole-cloud')void (async()=>{try{await screenshotHost().prune();}catch{lifecycle('OBSERVATION_WORKER_EXCEPTION');}try{for(const i of await wholeCloud.list())try{await wholeCloud.tick(i);}catch{}}catch{}const policy=(await current.read()).product.recovery;for(const b of policy.buckets.filter(b=>b.enabled))try{await recoveryCrawl.tick(b,{cadence:policy.cadence});}catch{}})().catch(()=>{});});
// Fresh validation on every state-dependent request; failures do not poison auth
// or future read attempts. Never reinterpret an established missing CURRENT as empty.
async function readCurrent(context){await trustedStorage();const saved=await current.read(context),prior=(await chrome.storage.local.get('nativeRegistration')).nativeRegistration;if(prior?.desired?.generation>0&&saved.generation.desired===0)throw Object.assign(Error(),{code:'CONFIGURATION_RECORD_MISSING',origin:'BACKGROUND_NATIVE_FENCE',subreason:'NATIVE_GENERATION_WITH_ZERO_CURRENT'});attentionPreference=saved.product.autoOpenAttention;return saved;}
let nativeAttempt, nextNativeReason;
function startNative(reason){
 const operationId=operationIdentity();
 diagnostics.emit({stage:'chrome.recovery',outcome:'started',code:reason,operationId});
 const attempt=api.reconcile({refreshDepthReadiness:false,lifecycle:true});
 nativeAttempt=attempt;
 void attempt.then(result=>diagnostics.emit({stage:'chrome.recovery',outcome:result.state==='completed'?'ok':result.state,code:result.code,operationId}),
  ()=>diagnostics.emit({stage:'chrome.recovery',outcome:'failed',code:'NATIVE_RECONCILE_UNAVAILABLE',operationId})).finally(()=>{
  nativeAttempt=null;
  if(nextNativeReason){const next=nextNativeReason;nextNativeReason=null;startNative(next);}
 });
 return attempt;
}
function scheduleNative(reason){
 if(!nativeAttempt)return startNative(reason);
 if(['NATIVE_LOGIN','NATIVE_DISCONNECT','NATIVE_BASIC_BINDING'].includes(reason))nextNativeReason=reason;
 return nativeAttempt;
}
async function nativeReady(){
 const state=await readCurrent(),e=registrar.inspect();
 if(!e.pending&&e.acknowledgedGeneration===state.generation.desired&&e.acknowledgedGeneration!==null&&engine.matchesCurrent(e.desired,state))return e.lastOutcome;
 return scheduleNative('NATIVE_CLICK');
}
// Retire confirmed-disabled one-shot occurrences even if no Shelf is open.
const welcomePendingKey='redownWelcomePendingV1';
function consumeDisabledOnboarding(changes){
 if(!visualFeedback.confirmed)return;
 const keys=[!notificationEligible(visualFeedback,'welcome')&&welcomePendingKey,
  !notificationEligible(visualFeedback,'first-cloud')&&firstCloudKey].filter(key=>key&&(!changes||changes[key]));
 if(!keys.length)return;
 void chrome.storage.local.get(keys).then(saved=>{
  const retired={};
  if(keys.includes(welcomePendingKey)&&saved[welcomePendingKey]===true)retired[welcomePendingKey]=false;
  if(keys.includes(firstCloudKey)&&pendingFirstCloud(saved[firstCloudKey]))retired[firstCloudKey]={state:'dismissed'};
  if(Object.keys(retired).length)return chrome.storage.local.set(retired);
 }).catch(()=>{});
}
visualFeedback.subscribe(()=>consumeDisabledOnboarding());
for(const event of [chrome.runtime.onInstalled,chrome.runtime.onStartup])event?.addListener(details=>{
 scheduleNative('NATIVE_STARTUP');void dailyBadge.refresh();
 if(details?.reason==='install'){
  void firstCloud.arm().catch(()=>{});
  void screenshotHost().settings.initializeVirgin().then(()=>screenshotHost().completeDefault()).catch(()=>{});
  void chrome.storage.local.set({[screenshotShortcutSetupKey]:true,redownWelcomePendingV1:true}).catch(()=>{});
 }
});
chrome.storage.onChanged?.addListener((changes,area)=>{
 if(area!=='local')return;
 if(changes[welcomePendingKey]||changes[firstCloudKey])consumeDisabledOnboarding(changes);
 if(screenshotConnectionKeys.some(key=>changes[key]))void firstCloud.observe().catch(()=>{});
 if([...screenshotConnectionKeys,...basicDestinationKeys].some(key=>changes[key]))
  void Promise.resolve().then(()=>screenshotHost().completeDefault()).catch(()=>{});
 const bindingChanged=basicProviders.some(provider=>{
  const change=changes[basicAuthKey(provider)];
  if(!change)return false;
  const identity=value=>basicScreenshotConnection(provider,value)?.identity;
  return JSON.stringify(identity(change.oldValue))!==JSON.stringify(identity(change.newValue));
 });
 if(bindingChanged)void scheduleNative('NATIVE_BASIC_BINDING');
});
scheduleNative('NATIVE_ACTIVATION');
void firstCloud.observe().catch(()=>{});
void screenshotHost().completeDefault().catch(()=>{});
void readCurrent().then(restoreInitializationAlarm).catch(()=>{});
void cloudflareSaves.resume().catch(()=>{});
void oauth.status().then(status=>status.state==='CONNECTED'&&cloudflare.primeConfigured(
 status.accounts.map(account=>account.id),{resumeOnly:true})).catch(()=>{});
// Developer/native-companion integration only. No website, content-script,
// external-message or localhost path can issue grants or use this interface.
Object.defineProperty(globalThis,'click2cloud',{value:Object.freeze({api,gateway,engine,current,registrar,get ready(){return readCurrent().then(()=>({state:'completed',code:'LOCAL_STATE_READY'}));},
  grantAgent(g){const handle=gateway.grant(g);permissions.issue(g);return handle;},
  revokeAgent:actor=>permissions.revoke(actor),
  approveAgent:(actor,method,params)=>permissions.approve(actor,method,params)
})});
void chrome.alarms.create('whole-cloud',{periodInMinutes:1});
void dailyBadge.refresh();
