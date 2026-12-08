import {isTextPreview} from '../explorer/r2-adapter.mjs';
import {providerDefaults} from '../explorer/configuration.mjs';
import {objectUrls,objectTags,safeObjectMetadata,verifiedDomains,verifiedDevelopmentDomain,metadataBudget,TAG_KEY} from '../explorer/object-exports.mjs';
import {apiShortcutMetadata,listCommands} from './shortcuts.mjs';
import {locateSavedResult} from '../history/navigation.mjs';
import {createManifestService,createManifestStore} from '../manifest/service.mjs';
import {createAgentDebugApi} from '../glaciaring/agent-api.mjs';
import {describeReliability} from '../glaciaring/reliability.mjs';
import {supportReport} from '../glaciaring/support-report.mjs';
import {operationIdentity,observe} from '../core/boundary-observation.mjs';
import {REASON_CODES} from '../glaciaring/catalog.mjs';
import {fileOperationTarget} from '../cloudflare/file-transport.mjs';
import {digest,remoteDestination} from '../cloudflare/wire.mjs';
import {safeWorkerDiagnostic} from '../cloudflare/deployment.mjs';
import {BUILD_INFO} from '../build-info.mjs';
import {describeExplorerContextMenu} from './explorer-context-menu.mjs';
import {describeCanonicalContextMenu} from './menu-view.mjs';
import {productState,fail,validateProduct,CONFIG_CHANGE_FIELDS,applyConfigChanges} from './config.mjs';
import {normalizeTarget,targetKey,stableId,ancestors,scopeKey} from '../core/menu-identity.mjs';
import {validateModeConfig} from '../persistence/schema.mjs';
import {diffMenuSpecs,inspectMenuTree} from '../core/menu-spec.mjs';
import {parseScreenshotManifest,screenshotManifestJson,screenshotManifestMaxBytes,screenshotCardBudget,visibleScreenshotRules} from '../screenshot/rules.mjs';
const str={type:'string',minLength:1,maxLength:8192},num={type:'integer',minimum:0},bool={type:'boolean'};
const obj=(properties={},required=[])=>({type:'object',properties,required,additionalProperties:false});
const recoveryReceiptId={type:'string',minLength:36,maxLength:36};
const recoveryParams=obj({previewToken:{type:'string',minLength:1,maxLength:128},idempotencyKey:{type:'string',minLength:1,maxLength:128},replace:{enum:[true]}},['previewToken','idempotencyKey']);
const target=obj({provider:str,connectionId:str,accountId:str,bucketName:str,prefix:{type:'string',maxLength:2048}},['provider','connectionId','accountId','bucketName','prefix']);
const arr=items=>({type:'array',items,maxItems:Number.MAX_SAFE_INTEGER});
const show=obj({simple:bool,nested:bool,depth:bool,flat:bool},['simple','nested','depth','flat']);
const level=obj({hidden:bool,label:str});
const change=obj({type:str,mode:{enum:['simple','nested','narrow']},id:str,target,label:{type:'string',maxLength:256},hidden:bool,quick:bool,order:num,ensureSimple:bool,
  visibilityMode:{enum:['all','hide-all','custom']},levels:{type:'object',additionalProperties:level},show,theme:{enum:['dark','light']},view:{enum:['details','list','grid']},explorerLayout:obj({split:{type:'number',minimum:0,maximum:100},toolbarRows:{type:'integer',minimum:1,maximum:7}},['split','toolbarRows']),connectionId:str,favorite:bool,provider:str,visible:bool,placement:{enum:['direct','other']},
  scopes:arr(obj({target,hidden:bool,maxDepth:{type:'integer',minimum:1}},['target','maxDepth'])),signature:str,
  policy:obj({cadence:{enum:['weekly','daily']},simple:bool,nested:bool,location:{enum:['automatic','documents']},buckets:arr(obj({target,enabled:bool,depth:{type:'integer',minimum:1}},['target','enabled','depth']))},['cadence','simple','nested','location','buckets'])},['type']);
const changeFields=CONFIG_CHANGE_FIELDS;
change.oneOf=Object.entries(changeFields).map(([type,fields])=>({...obj({type:{enum:[type]},...Object.fromEntries(fields.map(k=>[k,change.properties[k]]))},['type',...(type==='createDestination'?['mode','target']:type==='updateDestination'?['mode','id']:type==='makeDefault'?['target']:fields)]),...(type==='updateDestination'?{minProperties:4}:{})}));
const rebuild=obj({accountId:str,changes:arr(change),acknowledgeUnknown:{enum:[true]}},['accountId','changes','acknowledgeUnknown']);
const manifestOptions=obj({policy:{enum:['skip-identical','add-alongside','replace-selected','replace-all']},replaceIds:{type:'array',items:str,maxItems:4096},applyPreferences:bool},['policy','replaceIds','applyPreferences']);
const draftParams={draftId:str,previewToken:str,expectedRevision:num,idempotencyKey:str};
const manifestDefinitions={
 exportMenuManifest:['inspect',obj()],getMenuManifestDraft:['inspect',obj()],
 previewMenuManifest:['configure',obj({json:{type:'string',minLength:1,maxLength:2097152,multiline:true}},['json'])],
 inspectManifestBindings:['configure',obj({draftId:str,mapping:{type:'object',additionalProperties:obj({accountId:str,connectionId:str},['accountId','connectionId'])},options:manifestOptions},['draftId'])],
 discardMenuManifest:['configure',obj({draftId:str},['draftId'])],
 commitMenuManifest:['configure',obj({...draftParams,partial:bool},['draftId','previewToken','expectedRevision','idempotencyKey','partial'])],
 provisionMenuManifest:['provision',obj(draftParams,['draftId','previewToken','expectedRevision','idempotencyKey'])],
 undoMenuManifest:['configure',obj({expectedRevision:num,idempotencyKey:str},['expectedRevision','idempotencyKey'])]
};
const screenshotJson={type:'string',minLength:1,maxLength:screenshotManifestMaxBytes,multiline:true};
const screenshotManifestDefinitions={
 exportScreenshotManifest:['inspect',obj()],
 validateScreenshotManifest:['inspect',obj({json:screenshotJson},['json'])],
 applyScreenshotManifest:['configure',obj({json:screenshotJson,expectedRevision:num,expectedSnapshot:{type:'string',minLength:6,maxLength:36},confirmed:{enum:[true]}},
  ['json','expectedRevision','confirmed'])]
};
const definitions={
 ...manifestDefinitions,
 ...screenshotManifestDefinitions,
  getGalleryLoadingVisual:['inspect',obj({includeMedia:bool,context:{enum:['gallery','history']}})],setGalleryLoadingVisual:['configure',obj({expectedRevision:num,mode:{enum:['math','harmonic','media','plain','cloudy']},context:{enum:['gallery','history']},removeMedia:bool,media:obj({name:{type:'string',minLength:1,maxLength:256},type:{enum:['image/png','image/jpeg','image/webp','image/gif','video/mp4']},base64:{type:'string',minLength:1,maxLength:11184812}},['name','type','base64'])},['expectedRevision','mode'])],
  initializeCloudflare:['provision',obj({resume:bool,accountId:str})],inspectShelfAttention:['inspect',obj()],openCloudflareDestinations:['configure',obj()],inspectCloudflare:['inspect',obj()],checkCloudflareR2:['inspect',obj({accountId:str,target})],selectCloudflareAccount:['configure',obj({accountId:str},['accountId'])],openCloudflareActivation:['configure',obj({accountId:str},['accountId'])],
  approveCloudflareSetup:['provision',obj({accountId:str,expectedRevision:num,idempotencyKey:str},['accountId','expectedRevision','idempotencyKey'])],repairCloudflareDestination:['provision',obj({accountId:str,target,expectedRevision:num,idempotencyKey:str},['accountId','expectedRevision','idempotencyKey'])],
  recoverCloudflareDestination:['provision',obj({target,expectedRevision:num,idempotencyKey:str,authorizeSetup:bool,screenshotUpgrade:bool},['target'])],
  invokeProviderAction:['execute',obj({provider:{enum:['cloudflare','google-drive','dropbox','onedrive']},generation:num,source:obj({url:str,filename:str,responseFilename:bool},['url','filename']),idempotencyKey:str},['provider','idempotencyKey'])],
  getHistoryPreferences:['inspect',obj()],setHistoryPreferences:['configure',obj({range:{enum:['all','daily','weekly']},previews:{enum:['all','first','closed']},timezone:str,expandScreenshotHostURL:bool},['range','previews','timezone'])],
  inspectRemoteHistory:['inspect',obj({operationIds:{...arr(str),minItems:1,maxItems:64},customer:bool,cursor:str,limit:{type:'integer',minimum:1,maximum:100}})],inspectRemoteReceipt:['inspect',obj({operationId:str,target},['operationId'])],inspectCloudflareSetup:['inspect',obj({accountId:str,idempotencyKey:str},['accountId','idempotencyKey'])],cancelRemoteOperation:['execute',obj({target,operationId:str},['target','operationId'])],openRemoteResult:['inspect',obj({operationId:str},['operationId'])],refreshExplorer:['inspect',obj({source:target,cursor:str},['source'])],enterExplorer:['inspect',obj()],navigateExplorer:['inspect',obj({target},['target'])],readFileChunk:['inspect',obj({source:target,key:str,offset:num,etag:str,length:{type:'integer',minimum:1,maximum:65536}},['source','key','offset'])],
  inspectExplorerContextMenu:['inspect',obj({target,entry:obj({key:str,folder:bool,displayName:str},['key','folder']),hasClipboard:bool},['target'])],previewContextMenu:['inspect',obj({context:{enum:['image','link','page','selection','video','audio']}})],describeCapabilities:['inspect',obj({section:{enum:['reliability']}})],getConfiguration:['inspect',obj()],getEngineHealth:['inspect',obj({view:{enum:['health','trace','support','recovery']},receiptId:recoveryReceiptId,operationId:num,cursor:str,limit:{type:'integer',minimum:1,maximum:128}})],getProviderConnections:['inspect',obj()],
  loginBegin:['auth',obj({verifyOnly:bool})],loginStatus:['inspect',obj()],loginCancel:['auth',obj()],disconnect:['auth',obj()],
  fileAction:['execute',obj({action:{enum:['mkdir','copy','move','rename','delete','createBucket']},authorizeSetup:bool,source:target,destination:target,entry:obj({key:str,folder:bool,displayName:str},['key','folder']),name:str,conflict:{enum:['keep','skip','replace','numbered']},idempotencyKey:str},['action','source','idempotencyKey'])],
  listAccounts:['inspect',obj()],listAuthorizedBuckets:['inspect',obj({accountId:str,cursor:str},['accountId'])],
  listFolders:['inspect',obj({source:target,cursor:str},['source'])],fileMetadata:['inspect',obj({source:target,key:str},['source','key'])],
  readFile:['inspect',obj({source:target,entry:obj({key:str,folder:bool},['key','folder']),textPreview:obj({etag:str,size:num})},['source','entry'])],
  listDestinations:['inspect',obj({mode:{enum:['simple','nested','narrow','depth']},cursor:str,limit:{type:'integer',minimum:1,maximum:20}})],
  inspectMenuTree:['inspect',obj({generation:num,cursor:str,limit:{type:'integer',minimum:1,maximum:1000},parentId:str,recursive:bool,includeOmissions:bool},['generation'])],previewNativeMenu:['inspect',obj()],inspectNativeACK:['inspect',obj()],getOrganizationSuggestion:['inspect',obj()],
  previewConfigChange:['configure',obj({changes:arr(change),expectedRevision:num},['changes','expectedRevision'])],
  commitConfigChange:['configure',obj({changes:arr(change),expectedRevision:num,idempotencyKey:str,prepareModes:{type:'array',items:{enum:['simple','nested','depth']},maxItems:3}},['changes','expectedRevision','idempotencyKey'])],
  reconcileNativeMenu:['configure',obj({expectedGeneration:num},['expectedGeneration'])],
  chooseBackupLocation:['restore',obj({purpose:{enum:['rebuild']}})],inspectRecoveryCoverage:['inspect',obj({target},['target'])],runRecoveryPage:['restore',obj({target},['target'])],inspectBackupRoots:['inspect',obj()],listRecoveryPolicies:['inspect',obj()],writeRecovery:['restore',obj()],
  recoverOperations:['restore',recoveryParams],
  requestRestorePreview:['restore',obj({rebuild})],restoreRightClickMenu:['restore',obj({expectedRevision:num,previewToken:str,idempotencyKey:str,rebuild},['previewToken','idempotencyKey'])],
  inspectWholeCloudJobs:['inspect',obj()],enableWholeCloudJob:['configure',obj({identity:obj({provider:str,connectionId:str,accountId:str},['provider','connectionId','accountId']),cadence:{enum:['weekly','daily']}},['identity'])],
  disableWholeCloudJob:['configure',obj({identity:obj({provider:str,connectionId:str,accountId:str},['provider','connectionId','accountId'])},['identity'])],
  dispatchExplorerSave:['execute',obj({itemId:str,generation:num,context:{enum:['image','link','video','audio','page']},source:target,entry:obj({key:str,folder:bool,displayName:str,contentType:str},['key','folder']),idempotencyKey:str},['itemId','generation','source','entry','idempotencyKey'])],
  dispatchSave:['execute',obj({itemId:str,generation:num,context:{enum:['image','link','video','audio','page']},source:obj({url:str,filename:str,bytes:{type:'array',items:{type:'integer',minimum:0,maximum:255},maxItems:Number.MAX_SAFE_INTEGER},contentType:str,responseFilename:bool},['filename']),idempotencyKey:str},['itemId','generation','source','idempotencyKey'])],
  searchDirectoryNames:['inspect',obj({source:target,query:{type:'string',maxLength:1024},pageToken:{type:'string',minLength:1,maxLength:8192},pageSize:{type:'integer',minimum:1,maximum:200},refresh:bool},['source','query'])],
  listCommands:['inspect',obj()],getShortcutBindings:['inspect',obj()],
  setShortcutBinding:['configure',obj({commandId:str,chord:{oneOf:[str,{enum:[null]}]}},['commandId','chord'])],
  resetShortcutBindings:['configure',obj()],
  listDirectoryObjects:['inspect',obj({source:target,cursor:str,immediate:bool},['source'])],
  getPublicUrls:['inspect',obj({source:target,key:str,domains:{type:'array',items:str,maxItems:100}},['source'])],
  enableBucketPublicAccess:['provision',obj({source:target,key:str,confirmed:{enum:[true]}},['source','confirmed'])],
  getExportObjectMetadata:['inspect',obj({source:target,key:str},['source','key'])]
};
export const toolRegistry=Object.freeze(Object.entries(definitions).map(([name,[scope,inputSchema]])=>Object.freeze({name,scope,version:'3+1.1',inputSchema,...(apiShortcutMetadata[name]?{command:apiShortcutMetadata[name]}:{}),effectful:!['inspect'].includes(scope)&&name!=='requestRestorePreview',transport:'trusted-local',outputSchema:obj({version:{enum:['3+1.1']},state:{enum:['completed','partial','blocked','failed','uncertain','cancelled']},code:str,data:{},diagnostic:{},receipt:{}},['version','state','code'])})));
export function validate(schema,value) {
  if(schema.oneOf){let matches=0;for(const variant of schema.oneOf)try{validate(variant,value);matches++;}catch{}if(matches!==1)fail('INVALID_REQUEST');}

  if(schema.enum&&!schema.enum.includes(value))fail('INVALID_REQUEST');
  if(schema.type==='object') {
    if(!value||typeof value!=='object'||Array.isArray(value))fail('INVALID_REQUEST');
    if(Object.keys(value).length<(schema.minProperties??0))fail('INVALID_REQUEST');
    for(const k of schema.required??[])if(!Object.hasOwn(value,k))fail('INVALID_REQUEST');
    for(const [k,v] of Object.entries(value)) {if(['__proto__','constructor','prototype'].includes(k))fail('INVALID_REQUEST');const sub=schema.properties?.[k]??schema.additionalProperties;if(!sub)fail('INVALID_REQUEST');if(sub!==true)validate(sub,v);}
  }
  if(schema.type==='array'){if(!Array.isArray(value)||value.length<(schema.minItems??0)||value.length>(schema.maxItems??Number.MAX_SAFE_INTEGER))fail('INVALID_REQUEST');for(const v of value)validate(schema.items,v);}
  if(schema.type==='string'&&(typeof value!=='string'||value.length<(schema.minLength??0)||value.length>(schema.maxLength??8192)||(!schema.multiline&&/[\x00-\x1f]/.test(value))))fail('INVALID_REQUEST');
  if(schema.type==='integer'&&(!Number.isSafeInteger(value)||value<(schema.minimum??0)||value>(schema.maximum??Number.MAX_SAFE_INTEGER)))fail('INVALID_REQUEST');
  if(schema.type==='boolean'&&typeof value!=='boolean')fail('INVALID_REQUEST');
}

export function organizationSuggestion(spec,product) {
  const count=spec.rows.filter(r=>r.parentId===null&&r.role!=='separator').length;
  const signature=JSON.stringify([count,product.placement,spec.rows.filter(r=>r.parentId===null).map(r=>r.id)]);
  return {count,eligible:count>=7&&product.suggestionDismissed!==signature,signature};
}
/** Same source-owned API for GUI and separately granted local agents. No network listener. */
export function createEngineApi({engine,current,fileApi,oauth,getInventory,readBasicDestinations=async()=>[],authorize,confirm=async()=>false,navigate=async()=>{},recovery,wholeCloud,recoveryCrawl,cloudflare,attention,diagnostics,breadcrumbs,readNative=async()=>null,scheduleNative,startCloudflareInitialization,onCloudflareLoginCommitted,cancelCloudflareSave,readStorageHealth=async()=>({state:'UNOBSERVED'}),readState=context=>current.read(context),prepareFileWorker,manifestStore=createManifestStore(),manifestLocations,screenshotSettings,shortcutStore,onHistoryPreferenceChange,readCustomDomains,readManagedDomain,enableManagedDomain,readExportOptions,operationalRecovery,manifestPreferences}={}) {
  if(!engine||!current||typeof authorize!=='function')throw TypeError('Trusted owners required');
  let queue=Promise.resolve(),nativeQueue=Promise.resolve(),traceInspector;
  async function bucketPublicDomains(source, confirmed) {
    const [custom,managed]=await Promise.allSettled([
      Promise.resolve().then(()=>readCustomDomains(source)).then(verifiedDomains),
      Promise.resolve().then(()=>confirmed??readManagedDomain?.(source))
    ]);
    const customDomains=custom.value??verifiedDomains(custom.reason?.knownDomains??[]);
    const managedDomain=verifiedDevelopmentDomain(managed.value);
    const managedPublicAccess=managedDomain?'enabled':managed.value?.enabled===false?'disabled':'unknown';
    const domainCheckComplete=custom.status==='fulfilled'&&managedPublicAccess!=='unknown';
    const reasons=[managed.reason?.code,custom.reason?.code];
    const authCode=reasons.find(code=>['REAUTH_REQUIRED','AUTH_REQUIRED','AUTH_SESSION_CHANGED','TOKEN_EXPIRED','AUTHORIZATION_REVOKED'].includes(code));
    // A revoked session cannot authorize an inventory assembled during that session.
    if(authCode)fail(authCode);
    return {domains:[...new Set([...customDomains,...(managedDomain?[managedDomain]:[])])],managedDomain,
      managedPublicAccess,domainCheckComplete,checkedAt:new Date().toISOString(),
      ...(!domainCheckComplete?{domainCheckCode:reasons.find(Boolean)??'PUBLIC_DOMAIN_CHECK_INCOMPLETE'}:{})};
  }
  async function loadCurrent(context){try{return await readState(context);}catch(error){const candidate=error.code??error.message,code=typeof candidate==='string'&&/^[A-Z][A-Z0-9_]{1,79}$/.test(candidate)?candidate:'STORAGE_UNAVAILABLE';throw Object.assign(Error(code),{code,diagnostic:{stage:'current-read',...(['CURRENT_STORE','BACKGROUND_NATIVE_FENCE'].includes(error.origin)?{origin:error.origin}:{}),...(['ESTABLISHED_BOUNDARY_MISSING','HISTORICAL_EVIDENCE_WITHOUT_CONFIGURATION','REQUIRED_RECORD_MISSING','GENERATION_RECORD_MISSING','NATIVE_GENERATION_WITH_ZERO_CURRENT'].includes(error.subreason)?{subreason:error.subreason}:{}),...(['AbortError','InvalidStateError','QuotaExceededError','SecurityError','VersionError','UnknownError'].includes(error.name)?{causeName:error.name}:{})}});}}
  const compile=async state=>engine.compile({mode:'composite',configs:state.configs,product:state.product,defaultTarget:state.product.defaultTarget,basicDestinations:await readBasicDestinations(),inventory:await getInventory({localOnly:true,currentState:state})});
  // 3+1.1 reconcileNativeMenu / commitConfigChange. Boot and provider visibility
  // use local observations. Only explicit Cloudflare refreshes get a live budget.
  async function nativeInventory(options,timeoutMs){
    const controller=new AbortController();
    let timer;
    try{
      return await Promise.race([
        getInventory({...options,signal:controller.signal}),
        new Promise((_,reject)=>{timer=setTimeout(()=>{
          const error=Object.assign(Error(),{code:'CLOUDFLARE_INVENTORY_TIMEOUT'});
          reject(error);controller.abort(error);
        },timeoutMs);})
      ]);
    }finally{clearTimeout(timer);}
  }
  async function buildAndApply({refreshTargets=[],refreshDepth=false,refreshDepthReadiness=false,depthTarget,depthBudget,preparedTargets=[],saveSelection,lifecycle=false,primeBasic=false,signal}={}){
    try{
      signal?.throwIfAborted();
      const state=await loadCurrent(signal?{signal}:undefined);
      signal?.throwIfAborted();
      const generation=state.generation?.desired;
      const selectedDepthKeys=saveSelection&&new Set(saveSelection.filter(s=>s.mode==='depth').map(s=>scopeKey(s.target)));
      const hasCloudflareRoutes=state.product.providerVisibility.cloudflare&&
        (state.product.defaultTarget?.provider==='cloudflare'||Object.values(state.configs).some(config=>
          (config.destinations??config.scopes).some(row=>row.target.provider==='cloudflare')));
      const refreshDepthScopes=refreshDepth&&state.product.show.depth
        ?state.configs.depth.scopes.filter(s=>(!depthTarget||scopeKey(s.target)===scopeKey(depthTarget))&&(!selectedDepthKeys||selectedDepthKeys.has(scopeKey(s.target)))):[];
      const live=hasCloudflareRoutes&&!lifecycle&&(refreshTargets.length>0||refreshDepthReadiness||refreshDepthScopes.length>0);
      const local={currentState:state,preparedTargets,saveSelection,localOnly:true};
      const evidence=engine.getEvidence?.();
      const currentAck=!evidence?.pending&&evidence?.lastOutcome?.state==='completed'&&
        evidence.acknowledgedGeneration===generation&&engine.matchesCurrent?.(evidence.desired,state)
        ?evidence.lastOutcome:null;
      const pending=error=>({state:'pending',code:/^[A-Z][A-Z0-9_]+$/.test(error?.code??'')?error.code:'CLOUDFLARE_INVENTORY_UNAVAILABLE'});
      const applyInventory=(inventory,generation)=>serializeNative(async()=>{
        signal?.throwIfAborted();
        const latest=await loadCurrent(signal?{signal}:undefined);
        signal?.throwIfAborted();
        if(latest.product.revision!==state.product.revision)return {state:'blocked',code:'STALE_CONFIGURATION'};
        const options={mode:'composite',configs:state.configs,product:state.product,defaultTarget:state.product.defaultTarget,inventory,basicDestinations:state.product.localRouting?[]:await readBasicDestinations(),...(signal?{signal}:{})};
        let spec;
        if(generation>0){
          const retained=engine.getMenu?.(generation);
          const cached=retained??(await readNative().catch(()=>null))?.desired;
          if(cached?.generation===generation){
            const candidate=await engine.compile({...options,generation});
            // Persisted ACKs are comparisons only. Recompile against CURRENT
            // and obtain a real Chrome ACK before using a cold plan.
            const signature=({mode,modeRevision,rows})=>JSON.stringify({mode,modeRevision,rows});
            if(signature(candidate)===signature(cached))spec=retained??candidate;
          }
        }
        const next=spec??await engine.compile(options);
        signal?.throwIfAborted();
        return engine.apply(next,signal?{signal}:undefined);
      });
      let inventory,localNative,cloudflareInventory;
      if(!live||primeBasic&&!currentAck){
        if(hasCloudflareRoutes)try{inventory=await nativeInventory(local,1500);}catch(error){cloudflareInventory=pending(error);}
        // Keep an already acknowledged, current plan when the cache itself
        // cannot be read. A cold worker still needs a fresh canonical apply.
        localNative=cloudflareInventory&&currentAck
          ?{...currentAck,retained:true}:await applyInventory(inventory??{scopes:[]},lifecycle?generation:undefined);
      }
      if(live){
        // A standalone native reconcile primes Basic before a live refresh.
        // Explicit Cloudflare edits retain their exact discovery/ACK ordering.
        if(localNative&&!['completed','partial'].includes(localNative.state))return localNative;
        try{inventory=await nativeInventory({...local,localOnly:false,refreshTargets,refreshDepthReadiness,refreshDepthScopes,depthBudget},25000);}
        catch(error){
          cloudflareInventory=pending(error);
          if(!primeBasic)return {state:'blocked',code:cloudflareInventory.code,cloudflareInventory};
          const native=localNative??{...currentAck,retained:true};
          return {...native,cloudflareInventory,...(native.state==='completed'?{state:'partial',code:cloudflareInventory.code}:{})};
        }
      }
      inventory??={scopes:[]};
      cloudflareInventory=live?inventory.cloudflareInventory:cloudflareInventory??inventory.cloudflareInventory;
      const native=live?await applyInventory(inventory,primeBasic?(localNative?.appliedGeneration??generation):undefined):localNative;
      if(cloudflareInventory){
        return {...native,cloudflareInventory,...(live&&native.state==='completed'?{state:'partial',code:cloudflareInventory.code}:{})};
      }
      const selectedDepth=depthTarget&&inventory.depthScopes?.filter(s=>scopeKey(s.target)===scopeKey(depthTarget));
      const configuredDepth=depthTarget&&state.configs.depth?.scopes.some(s=>scopeKey(s.target)===scopeKey(depthTarget));
      const coverage=selectedDepthKeys
        ?[...selectedDepthKeys].every(key=>inventory.depthScopes?.some(s=>scopeKey(s.target)===key&&!s.stale))
        :configuredDepth&&selectedDepth?selectedDepth.length>0&&selectedDepth.every(s=>!s.stale):inventory.depthCoverageComplete;
      return native.state==='completed'&&coverage===false
        ?{...native,state:'partial',code:'DEPTH_DISCOVERY_REQUIRED',depthFailures:inventory.depthFailures??[]}:native;
    }catch(error){
      const code=error.code??error.message;
      return {state:'blocked',code:/^[A-Z][A-Z0-9_]+$/.test(code??'')?code:'NATIVE_RECONCILE_UNAVAILABLE'};
    }
  }
  // Only compile/apply owns the shared native queue. A live provider read
  // may finish later and must revalidate the configuration before applying.
  function serializeNative(apply){
    const task=nativeQueue.then(apply);
    nativeQueue=task.catch(()=>{});
    return task;
  }
  const applyCurrent=options=>buildAndApply(options);
  const reconcile=({refreshDepthReadiness=true,lifecycle=false,signal}={})=>applyCurrent({refreshDepthReadiness,lifecycle,primeBasic:true,signal});
  const manifests=createManifestService({current,readCurrent:loadCurrent,store:manifestStore,locations:manifestLocations,oauth,authorize,confirm,applyCurrent,preferences:manifestPreferences,version:BUILD_INFO.extensionVersion});
  // Save selects current visible routes. No cloud action is derived from rows
  // merely observed in Explorer, hidden entries or a previous menu generation.
  function saveTargets(state,params,prior){
    const priorScopes=new Map(prior.configs.depth.scopes.map(row=>[scopeKey(row.target),row]));
    const selected=new Map();
    const include=(mode,row)=>{
      if(!row||row.hidden||row.target.provider!=='cloudflare'||!state.product.providerVisibility.cloudflare||!state.product.show[mode])return;
      const target=normalizeTarget(row.target);
      selected.set(mode+':'+targetKey(target),{mode,target});
    };
    for(const mode of params.prepareModes){
      const config=state.configs[mode];
      for(const row of config.destinations??config.scopes)include(mode,row);
    }
    for(const change of params.changes){
      const mode=change.mode==='narrow'?'nested':change.mode;
      if(change.type==='setDepthDisplayBuckets')for(const row of state.configs.depth.scopes){
        const previous=priorScopes.get(scopeKey(row.target));
        if(!previous||previous.maxDepth!==row.maxDepth||previous.hidden!==row.hidden)include('depth',row);
      }
      if(change.type==='createDestination'||change.type==='updateDestination'){
        for(const row of state.configs[mode].destinations){
          if(change.id?row.id===change.id:targetKey(row.target)===targetKey(normalizeTarget(change.target)))include(mode,row);
        }
      }
      if(change.type==='makeDefault'&&state.product.defaultTarget){
        const target=state.product.defaultTarget;
        for(const m of ['simple','nested','depth']){
          for(const row of state.configs[m].destinations??state.configs[m].scopes)
            if(targetKey(row.target)===targetKey(target))include(m,row);
        }
        const assigned=Object.values(state.configs).some(c=>(c.destinations??c.scopes).some(row=>targetKey(row.target)===targetKey(target)));
        if(!assigned&&Object.values(state.product.show).some(Boolean)&&state.product.providerVisibility.cloudflare&&target.provider==='cloudflare')
          selected.set('simple:'+targetKey(target),{mode:'simple',target});
      }
    }
    return [...selected.values()].sort((a,b)=>a.target.prefix.length-b.target.prefix.length);
  }
  async function prepareSelected(selected,revision,verifiedDefault){
    const results=new Map();
    const needsScopedProjection=new Set(selected.filter(({mode})=>mode!=='simple').map(({target})=>scopeKey(target)));
    if(verifiedDefault)results.set(targetKey(verifiedDefault),{state:'completed'});
    for(const {target} of selected){
      const key=targetKey(target);
      if(results.has(key))continue;
      try{results.set(key,await cloudflare.recoverDestination({target,expectedRevision:revision,authorizeSetup:true,
        preserveReadyScope:!needsScopedProjection.has(scopeKey(target))}));}
      catch(error){const code=error?.code??error?.message;results.set(key,{state:'blocked',code:/^[A-Z][A-Z0-9_]+$/.test(code??'')?code:'WORKER_RECOVERY_FAILED'});}
    }
    return results;
  }
  async function restorePreview(){
    const local=await current.inspect(),evidence=await current.evidence();
    let present;if(local.database?.present!==false)try{present=await loadCurrent({observe:false});}catch{};
    let candidate,internal;try{internal=await current.readRecoveryCandidate?.();}catch{fail('RECOVERY_CONFLICT');}
    try{candidate=validateProduct(await recovery.readVerified(present));if(internal&&JSON.stringify(internal)!==JSON.stringify(candidate))fail('RECOVERY_CONFLICT');}catch(e){if(e.code==='RECOVERY_CONFLICT')throw e;if(internal)candidate=internal;else return {available:false,current:local,reason:/^[A-Z][A-Z0-9_]+$/.test(e.code??e.message)?e.code??e.message:'NO_VALID_RECOVERY_POINT',nativeSalvage:'PARTIAL_PROJECTION_ONLY_NOT_RESTORABLE'};}
    const map=Object.fromEntries(evidence.state.map(r=>[r.id,r.value]));
    if(!present)for(const [id,value] of [['product',candidate.product],...Object.entries(candidate.configs).map(([m,c])=>['mode:'+m,c])])if(Object.hasOwn(map,id)&&JSON.stringify(map[id])!==JSON.stringify(value))return {available:false,current:local,reason:'CONFIGURATION_CONFLICT',nativeSalvage:'PARTIAL_PROJECTION_ONLY_NOT_RESTORABLE'};
    if(!present)for(const row of evidence.journal){const value=row.kind==='product'?candidate.product:row.kind==='config'?candidate.configs[row.mode]:null;if(value&&row.current.revision>value.revision)return {available:false,current:local,reason:'RECOVERY_STALE'};}
    if(!present){
      const last=new Map();for(const row of evidence.journal)if(row.kind==='product'||row.kind==='config')last.set(row.kind==='product'?'product':row.mode,row.current);
      for(const row of evidence.checkpoints)if(row.config&&(!last.has(row.mode)||last.get(row.mode).revision<=row.config.revision))last.set(row.mode,row.config);
      for(const [key,value] of last){const proposed=key==='product'?candidate.product:candidate.configs[key];if(!proposed||value.revision>proposed.revision)return {available:false,current:local,reason:'RECOVERY_STALE'};if(value.revision===proposed.revision&&JSON.stringify(value)!==JSON.stringify(proposed))return {available:false,current:local,reason:'CONFIGURATION_CONFLICT'};}
    }
    // A backup older than retained durable evidence is not an exact recovery.
    const retainedRevision=Math.max(map.product?.revision??0,...evidence.journal.filter(r=>r.kind==='product').map(r=>r.current?.revision??0));
    if(candidate.product.revision<retainedRevision)return {available:false,current:local,reason:'RECOVERY_STALE'};
    return {available:true,...candidate,current:local,previewToken:await digest({candidate,evidence}),provenance:internal?'VALIDATED_COMPLETE_LOCAL_JOURNAL':'USER_AUTHORIZED_EXTERNAL_CHECKSUM_VERIFIED',requiresPreservation:true};
  }
  async function affectedConfigurationAccounts(native){
    const accounts=new Set();
    let prior;try{prior=await readState({observe:false});}catch(e){if(!['CONFIGURATION_RECORD_MISSING','CONFIGURATION_CORRUPT','CONFIGURATION_CONFLICT'].includes(e.code))throw e;}
    if(!prior)for(const row of native?.desired?.rows??[])if(typeof row.target?.accountId==='string')accounts.add(row.target.accountId);
    for(const t of [prior?.product?.defaultTarget,...Object.values(prior?.configs??{}).flatMap(c=>(c.destinations??c.scopes??[]).map(d=>d.target))].filter(Boolean))accounts.add(t.accountId);
    return [...accounts].map(accountId=>({accountId}));
  }
  async function rebuildPreview(params,actor,activeMethod){
    const local=await current.inspect(),evidence=await current.evidence(),native=await readNative(),identity=await oauth.status();
    if(local.state!=='ESTABLISHED_MISSING'||evidence.journal.length||evidence.checkpoints.length||evidence.state.some(r=>['product','generation','configurationIntegrity','configurationProvenance'].includes(r.id)||r.id.startsWith('mode:')))return {available:false,current:local,reason:'REBUILD_REQUIRES_ABSENT_CONFIGURATION'};
    if(identity.state!=='CONNECTED'||!identity.accounts?.some(a=>a.id===params.accountId))fail('AUTH_REQUIRED');
    if(await authorize({actor,scope:'restore',method:activeMethod,params:{rebuild:params},bindings:await affectedConfigurationAccounts(native)})!==true)fail('PERMISSION_DENIED');
    const nativePartial=(native?.desired?.rows??[]).filter(r=>r.role==='save'&&r.target?.accountId===params.accountId&&r.target.provider==='cloudflare').flatMap(r=>{try{return [{target:normalizeTarget(r.target),label:typeof r.label==='string'?r.label.slice(0,256):''}];}catch{return [];}});
    if(!params.changes.length)return {available:false,current:local,reason:'OWNER_CHOICES_REQUIRED',nativePartial,unknown:['modes','hidden','Quick','Default','unprojected destinations','setup approval'],reconstruction:'NEW_OWNER_CHOICES_REQUIRED'};
    const allowed=new Set(['createDestination','updateDestination','setDepthDisplayBuckets','makeDefault','setShowInChrome','setProviderMenuVisibility','setProviderPlacement','setFavorite']);
    if(params.changes.some(c=>!allowed.has(c.type)))fail('REBUILD_CHANGE_DENIED');
    const candidate=applyConfigChanges({product:productState(),configs:Object.fromEntries(['simple','nested','depth'].map(m=>[m,validateModeConfig(m,{})]))},params.changes);
    for(const t of [candidate.product.defaultTarget,...Object.values(candidate.configs).flatMap(c=>(c.destinations??c.scopes??[]).map(d=>d.target))].filter(Boolean))if(t.provider!=='cloudflare'||t.accountId!==params.accountId||t.connectionId!=='cloudflare:'+params.accountId)fail('SCOPE_UNAUTHORIZED');
    if(!Object.values(candidate.configs).some(c=>(c.destinations??c.scopes??[]).length))fail('OWNER_CHOICES_REQUIRED');
    const proof=await recovery.verifyProfileCopy();if(proof?.state!=='VERIFIED'||proof.proofClass!=='PRIVATE_PROFILE_COPY_FILE_READBACK')fail('RECOVERY_PRESERVATION_REQUIRED');
    return {available:true,...candidate,current:local,nativePartial,provenance:'NEW_OWNER_CONFIRMED_CONFIGURATION',outcome:'REBUILT_WITH_OWNER_CONFIRMATION',profileCopy:{state:proof.state,proofClass:proof.proofClass,checksum:proof.checksum},previewToken:await digest({rebuild:params,candidate,evidence,native,proof}),unknown:['Original settings and physical deletion cause remain unknown'],requiresPreservation:true};
  }
  function nativeReadiness(readiness){
    const evidence=engine.getEvidence?.();
    if(readiness?.state!=='READY'||!evidence)return readiness;
    if(evidence.pending||evidence.acknowledgedGeneration==null||evidence.acknowledgedGeneration!==evidence.desired?.generation)return {...readiness,state:'NATIVE_APPLY_INCOMPLETE',code:'NATIVE_APPLY_INCOMPLETE'};
    const row=evidence.desired?.rows?.find(r=>r.role==='save'&&readiness.target&&r.target&&targetKey(r.target)===targetKey(readiness.target));
    if(!row||!row.enabled||row.visible===false||row.actionKind==='attention')
      return {...readiness,state:'REPAIR_REQUIRED',code:row?.reason??'DESTINATION_NOT_REGISTERED'};
    return readiness;
  }
  async function finishInitialization(data,{refreshDepthReadiness=true}={}){
    const native=await applyCurrent({refreshDepthReadiness});if(data.state!=='completed')return {...data,native};
    if(native.state!=='completed')return {...data,native,state:'partial',code:'NATIVE_APPLY_INCOMPLETE'};
    const readiness=nativeReadiness({state:'READY',target:data.target});return {...data,native,...(readiness.state!=='READY'?{state:'blocked',code:readiness.code}:{})};
  }
  async function resumeCloudflare(accountId,{target,expectedSetupId,expectedSession}={}){
    if(!cloudflare)fail('CLOUDFLARE_HOST_UNAVAILABLE');
    await loadCurrent();
    return cloudflare.initialize({accountId,target,expectedSetupId,expectedSession,resume:true,pendingOnly:true});
  }
  async function invoke(request,actor,{screenshotHistory=false,signal,windowId}={}) {
    const operationId=crypto.randomUUID(),traceId=operationIdentity(),requestStarted=performance.now(),inspectOnly=['getEngineHealth','describeCapabilities','requestRestorePreview'].includes(request?.method);const traceMethodIndex=toolRegistry.findIndex(t=>t.name===request?.method)+1;const startSignal=inspectOnly?0:observe(diagnostics?.emit,'api.invoke','started','API_INVOKE_STARTED',{operationId:traceId},[],traceMethodIndex);
    try {
      if(request?.version!=='3+1.1'||Object.keys(request).some(k=>!['version','method','params'].includes(k))||!Object.hasOwn(definitions,request.method))fail('VERSION_OR_METHOD_UNSUPPORTED');
      const {method}=request,params=request.params??{},[scope,schema]=definitions[method];validate(schema,params);
      if(await authorize({actor,scope,method,params})!==true)fail('PERMISSION_DENIED');
      const work=async()=>{
        // Authentication and introspection do not depend on menu/configuration storage.
        const screenshotManifestMethod=Object.hasOwn(screenshotManifestDefinitions,method);
        const independent=screenshotManifestMethod||['readFile','listDirectoryObjects','getPublicUrls','enableBucketPublicAccess','getExportObjectMetadata','listCommands','getShortcutBindings','setShortcutBinding','resetShortcutBindings','fileAction','getHistoryPreferences','setHistoryPreferences','inspectRemoteHistory','getGalleryLoadingVisual','setGalleryLoadingVisual','loginBegin','loginStatus','loginCancel','disconnect','getProviderConnections','describeCapabilities','inspectShelfAttention','getEngineHealth','requestRestorePreview','restoreRightClickMenu','recoverOperations','inspectBackupRoots','chooseBackupLocation',...Object.keys(manifestDefinitions).filter(m=>m!=='exportMenuManifest')].includes(method);
        let state=independent?null:await loadCurrent({operationId:traceId,requires:startSignal?[startSignal]:[]}),data,receipt;
        // Resolve IDs against the current authoritative state before account scoping.
        const bindings=[];
        if(method==='initializeCloudflare')bindings.push(...(params.accountId?[{accountId:params.accountId}]:
          ((await oauth.status()).accounts??[]).map(a=>({accountId:a.id}))));
        if(['inspectRemoteReceipt','openRemoteResult'].includes(method)&&!params.target){const saved=await current.readRemoteResult?.(params.operationId);if(saved?.destination)bindings.push(saved.destination);if(saved?.receipt?.destination)bindings.push(saved.receipt.destination);}
        for(const c of params.changes??[])if(c.id){const d=Object.values(state.configs).flatMap(c=>c.destinations??[]).find(d=>d.id===c.id);if(d)bindings.push(d.target);}
        let providerActionRow;
        if(method==='invokeProviderAction'){
          const spec=params.generation===undefined?null:engine.getMenu(params.generation);
          const selection=params.provider==='cloudflare'?await cloudflare?.defaultSelection?.():null;
          providerActionRow=spec?.rows.find(row=>row.providerAction===params.provider||
            row.role==='save'&&row.id===stableId('provider-entry',params.provider))??
            spec?.rows.find(row=>row.role==='save'&&selection?.target&&row.target&&targetKey(row.target)===targetKey(selection.target));
          const target=providerActionRow?.target??selection?.target;
          if(target)bindings.push(target);
          else if(selection)bindings.push({accountId:selection.accountId});
        }
        if((params.changes??[]).some(c=>c.type==='clearDefault')&&state.product.defaultTarget)bindings.push(state.product.defaultTarget);
        if(params.itemId){const row=engine.getMenu(params.generation)?.rows.find(r=>r.id===params.itemId);if(row?.target)bindings.push(row.target);}
        if(await authorize({actor,scope,method,params,bindings})!==true)fail('PERMISSION_DENIED');
        if(Object.hasOwn(manifestDefinitions,method))data=await manifests.invoke(method,params,actor);
        else if(screenshotManifestMethod){
          const settings=screenshotSettings?.();
          if(!settings)fail('SCREENSHOT_RULES_UNAVAILABLE');
          const request={actor,scope,method,params};
          const checkAccounts=async bindings=>{
            if(await authorize({...request,bindings})!==true)fail('PERMISSION_DENIED');
          };
          let config;
          if(method==='applyScreenshotManifest'){
            config=await settings.change('replace-manifest',{...params,async approve(prior,incoming){
              const bindings=[prior,incoming];
              await checkAccounts(bindings);
              if(await confirm({...request,bindings})!==true)fail('CONFIRMATION_REQUIRED');
            }});
          }else if(method==='validateScreenshotManifest'){
            const incoming=parseScreenshotManifest(params.json);
            await checkAccounts(incoming);
            screenshotManifestJson(incoming,{bounded:true});
            const preview=await settings.validateManifest(incoming);
            config={...incoming,...preview};
          }else{
            config=await settings.read();
            await checkAccounts(config);
          }
          data={revision:config.revision,ruleCount:visibleScreenshotRules(config).length,
            cardBudget:config.cardBudget??screenshotCardBudget(config),
            ...(method==='exportScreenshotManifest'?{json:screenshotManifestJson(config,{bounded:true})}:
             method==='validateScreenshotManifest'?{snapshot:config.snapshot}:{})};
          receipt={before:method==='applyScreenshotManifest'?params.expectedRevision:config.revision,after:config.revision};
        }
        else if(method==='listCommands')data={commands:listCommands(toolRegistry)};
        else if(['getShortcutBindings','setShortcutBinding','resetShortcutBindings'].includes(method)){
          if(!shortcutStore)fail('SHORTCUT_STORAGE_UNAVAILABLE');
          data={bindings:await (method==='getShortcutBindings'?shortcutStore.read():method==='setShortcutBinding'?shortcutStore.set(params.commandId,params.chord):shortcutStore.reset())};
        }
        else if(method==='getGalleryLoadingVisual')data=await current.readGalleryLoadingVisual(params.includeMedia,params.context);
        else if(method==='setGalleryLoadingVisual')data=await current.setGalleryLoadingVisual(params);
        else if(['initializeCloudflare','inspectCloudflare','checkCloudflareR2','selectCloudflareAccount','openCloudflareActivation','approveCloudflareSetup','repairCloudflareDestination','recoverCloudflareDestination','invokeProviderAction','inspectRemoteHistory','inspectRemoteReceipt'].includes(method)){
          if(!cloudflare)fail('CLOUDFLARE_HOST_UNAVAILABLE');
          if(['openCloudflareActivation','approveCloudflareSetup','repairCloudflareDestination','invokeProviderAction'].includes(method)&&await confirm({actor,scope,method,params})!==true)fail('CONFIRMATION_REQUIRED');
          if(method==='initializeCloudflare'){
            data=params.accountId?await resumeCloudflare(params.accountId):await finishInitialization(await cloudflare.initialize(params));
          }
          if(method==='inspectCloudflare'){data=await cloudflare.inspect();data.status=nativeReadiness(data.status);}
          if(method==='checkCloudflareR2')data=nativeReadiness(await cloudflare.check(params.accountId,params.target));
          if(method==='selectCloudflareAccount'){
            data=await cloudflare.select(params.accountId);
            if(data.state==='pending')startCloudflareInitialization?.();
          }
          if(method==='openCloudflareActivation')data=await cloudflare.activation(params.accountId);
          if(method==='approveCloudflareSetup'||method==='repairCloudflareDestination'){data=await cloudflare.setup({...params,repair:method==='repairCloudflareDestination'});if(data.state==='completed')data=await finishInitialization(data);}
          // Existing approval can resume this exact configured bucket. New
          // approval is a separately confirmed, account-scoped provision action.
          if(method==='recoverCloudflareDestination'){
            if(params.screenshotUpgrade&&!params.authorizeSetup||params.authorizeSetup&&await confirm({actor,scope,method,params})!==true)
              fail('CONFIRMATION_REQUIRED');
            const pending=params.screenshotUpgrade?null:await cloudflare.pendingInitialization?.(
              params.target.accountId,{state,target:params.target});
            data=pending?await resumeCloudflare(params.target.accountId,{target:params.target,expectedSetupId:pending.idempotencyKey})
              :await cloudflare.recoverDestination(params);
            if(data.state==='completed'&&!params.screenshotUpgrade){
              const native=await applyCurrent({refreshDepth:true,refreshTargets:[params.target],depthTarget:params.target});
              let readiness=nativeReadiness(await cloudflare.check(params.target.accountId,params.target));
              const evidence=engine.getEvidence?.(),row=evidence?.desired?.rows?.find(r=>r.role==='save'&&r.target&&targetKey(r.target)===targetKey(params.target)&&r.enabled&&r.visible&&r.actionKind!=='attention');
              if(readiness.state==='READY'&&!row)readiness={...readiness,state:'REPAIR_REQUIRED',code:'DESTINATION_NOT_REGISTERED'};
              data={...data,native,readiness,...(native.state!=='completed'?{state:'partial',code:native.code??'NATIVE_APPLY_INCOMPLETE'}:readiness.state!=='READY'?{state:'blocked',code:readiness.code??readiness.worker?.code??readiness.state}:{})};
            }
          }
          if(method==='invokeProviderAction'){
            if(!await current.reserveOperation(actor+':provider:'+params.idempotencyKey,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(params)))),b=>b.toString(16).padStart(2,'0')).join('')))fail('SAVE_RETRY_REQUIRES_INSPECTION');
            if(params.source){
              if(!Number.isSafeInteger(params.generation))fail('GENERATION_REQUIRED');
              if(!providerActionRow)fail('CANONICAL_ACTION_UNAVAILABLE');
              data=await engine.save({itemId:providerActionRow.id,generation:params.generation,context:'link',source:params.source,
                authorizeProviderTarget:target=>authorize({actor,scope,method,params,bindings:[target]})});
            }else data=await cloudflare.invoke(params);
          }
          if(method==='inspectRemoteHistory'){
            const ids=params.operationIds;
            if(ids&&(actor!=='gui'||!params.customer||params.cursor||params.limit))fail('INVALID_REQUEST');
            const uniqueIds=ids&&[...new Set(ids)];
            const rows=ids?(await (current.readRemoteResultsById?.(uniqueIds)??Promise.all(uniqueIds.map(id=>current.readRemoteResult(id)))))
              .filter(row=>row&&!['readiness','depth-click'].includes(row.kind)):await cloudflare.history(params);
            const sanitize=row=>{
              if(row.kind!=='screenshot-to-cloud')return row;
              const {screenshot,...base}=row;
              if(actor!=='gui')return {...base,historyContext:undefined};
              if(!screenshot?.plan)return base;
              const context=screenshot.plan.context;
              return {...base,screenshot:{...screenshot,plan:{...screenshot.plan,context:context?{url:row.historyContext?.hostPageURL}:null}}};
            };
            data=Array.isArray(rows)?rows.map(sanitize):{...rows,items:rows.items.map(sanitize)};
          }
          if(method==='inspectRemoteReceipt')data=await cloudflare.receipt(params);
        }
        else if(method==='inspectShelfAttention')data=await attention?.read()??null;
        else if(method==='openCloudflareDestinations'){if(!cloudflare)fail('CLOUDFLARE_HOST_UNAVAILABLE');data=await cloudflare.manage();}
        else if(method==='inspectCloudflareSetup')data=await cloudflare.setupStatus(params);
        else if(method==='cancelRemoteOperation'){if(await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');data=await (cancelCloudflareSave??cloudflare.cancel)(params);}
        else if(method==='getHistoryPreferences')data=await current.readHistoryPreferences();
        else if(method==='setHistoryPreferences'){data=await current.setHistoryPreferences(params);onHistoryPreferenceChange?.();}
        else if(method==='openRemoteResult')data=await locateSavedResult(await current.readRemoteResult(params.operationId),fileApi);
        // One canonical startup decision for Shelf and trusted API. Never rewrites
        // Default or destinations. Only explicit navigateExplorer remembers user intent.
        else if(method==='enterExplorer'){
          const preferred=await current.readExplorerLocation?.()??null,a=await oauth.status();
          if(a.state!=='CONNECTED')data={state:'RECONNECT_REQUIRED',code:'AUTH_REQUIRED',preferred,accounts:[],buckets:[],target:null};
          else {
            const listed=await fileApi.run('accounts',{});if(listed.state!=='completed')fail(listed.code??'PROVIDER_READ_FAILED');
            const accounts=listed.data.accounts.filter(x=>a.accounts.some(y=>y.id===x.id)),valid=t=>t?.provider==='cloudflare'&&t.connectionId==='cloudflare:'+t.accountId&&accounts.some(x=>x.id===t.accountId);
            const candidates=[preferred,state.product.defaultTarget].filter(valid),byAccount=new Map();
            const bucketsFor=async accountId=>{if(byAccount.has(accountId))return byAccount.get(accountId);let cursor,buckets=[];do{const r=await fileApi.run('buckets',{accountId,...(cursor?{cursor}:{})});if(r.state!=='completed')fail(r.code??'PROVIDER_READ_FAILED');buckets.push(...r.data.buckets);cursor=r.data.cursor;}while(cursor);byAccount.set(accountId,buckets);return buckets;};
            let chosen;for(const t of candidates)if((await bucketsFor(t.accountId)).some(b=>b.name===t.bucketName)){chosen=t;break;}
            const accountId=chosen?.accountId??(accounts.some(x=>x.id===state.product.cloudflare.selectedAccountId)?state.product.cloudflare.selectedAccountId:null)??(accounts.length===1?accounts[0].id:null);
            if(!accountId)data={state:'CHOOSE_ACCOUNT',accounts,buckets:[],target:null,preferred};
            else {
              const buckets=await bucketsFor(accountId),bucket=chosen?.bucketName??buckets.find(b=>b.name==='redown')?.name??(buckets.length===1?buckets[0].name:null),t=chosen??(bucket?{provider:'cloudflare',connectionId:'cloudflare:'+accountId,accountId,bucketName:bucket,prefix:''}:null);
              if(t){if(await authorize({actor,scope,method,params,bindings:t})!==true)fail('PERMISSION_DENIED');await navigate(t,actor);}
              data={state:t?'completed':'CHOOSE_BUCKET',accounts,accountId,buckets,target:t,preferred};
            }
          }
        }
        else if(method==='navigateExplorer'){const t=params.target,a=await oauth.status();if(t.provider!=='cloudflare'||t.connectionId!=='cloudflare:'+t.accountId||a.state!=='CONNECTED'||!a.accounts.some(x=>x.id===t.accountId))fail('SCOPE_UNAUTHORIZED');await current.writeExplorerLocation?.(t);await navigate(t,actor);data={state:'completed',target:t};}
        else if(method==='describeCapabilities'&&params.section==='reliability')data=describeReliability(toolRegistry,diagnostics?.manifest?.()??[],BUILD_INFO);
        else if(method==='describeCapabilities')data={version:'3+1.1',build:BUILD_INFO,tools:toolRegistry,publicEndpoint:false,destructiveRemoteOperations:fileApi?.capabilities?.includes('delete')===true,remoteInfrastructureChanges:'explicit-provision-scope-and-confirmation',cloudflareTransfer:'true-remote-only',sourceCaptureMaxBytes:null,browserTransfer:'streaming-adapter-or-resident-bytes',explorer:{operations:fileApi?.capabilities??[],mutations:fileApi?.capabilities?.includes('mkdir')===true},providers:{cloudflare:{implemented:true,transfer:'true-remote-only',explorerSource:false,localFile:false},'google-drive':{implemented:false},dropbox:{implemented:false},onedrive:{implemented:false}},idempotencyRetention:256};
        else if(method==='getConfiguration')data=state;
        else if(method==='recoverOperations'){
          if(!operationalRecovery)fail('RECOVERY_UNAVAILABLE');
          data=await operationalRecovery.execute(params,{actor,
            confirm:()=>confirm({actor,method,params}),
            authorize:async evidence=>await authorize({actor,scope,method,params,
              bindings:evidence?{evidence,priorAccounts:(await readNative())?.desired?.rows?.flatMap(row=>[row.target,row.basicTarget].filter(Boolean))}:undefined})===true
          });
        }
        else if(method==='getEngineHealth'&&params.view==='recovery'){
          if(!operationalRecovery)fail('RECOVERY_UNAVAILABLE');
          data=await operationalRecovery.status(params.receiptId);
        }
        else if(method==='getEngineHealth'){
          let configuration;try{configuration=await current.inspect?.();}catch{configuration={state:'UNKNOWN',code:'STORAGE_UNAVAILABLE'};}
          let storage;if(configuration?.database?.present===false)storage={state:configuration.state==='FRESH_VERIFIED'?'available':'blocked',...(configuration.state==='FRESH_VERIFIED'?{}:{code:'CONFIGURATION_RECORD_MISSING'})};
          else try{state=await loadCurrent({observe:false});storage={state:'available'};}catch(error){storage={state:'blocked',code:/^[A-Z][A-Z0-9_]{1,79}$/.test(error.code??'')?error.code:'CURRENT_READ_UNAVAILABLE'};}
          let externalRecovery;try{externalRecovery=await recovery?.status();}catch{externalRecovery={state:'BLOCKED',code:'EXTERNAL_RECOVERY_UNAVAILABLE'};}
          let storagePolicy;try{storagePolicy=await readStorageHealth();}catch{storagePolicy={state:'UNOBSERVED'};}
          const native=engine.getEvidence();data={revision:state?.product.revision??null,generation:state?.generation??null,storage,configuration,storagePolicy,origin:{extensionId:globalThis.chrome?.runtime?.id??null,schemaVersion:1},native:{coverage:native.coverage,desiredGeneration:native.desired?.generation??null,acknowledgedGeneration:native.acknowledgedGeneration??null,pending:native.pending??null},externalRecovery};
          if(params.view==='trace'||params.view==='support'){const snapshot=diagnostics?.snapshot({...(params.operationId!==undefined?{operationId:params.operationId}:{} )}),durable=await breadcrumbs?.inspect();if(params.view==='support')data=await supportReport({health:data,snapshot,breadcrumbs:durable,build:BUILD_INFO});else{if(diagnostics&&!traceInspector)traceInspector=createAgentDebugApi({diagnostics,build:BUILD_INFO.revision,authorize:async(_request,context)=>await authorize({actor:context.actor,scope:'inspect',method:'getEngineHealth',params:{view:'trace'},phase:'diagnostic'})===true?{debug:true}:false});const page=await traceInspector?.getDiagnosticSnapshot({version:1,...(params.operationId!==undefined?{operationId:params.operationId}:{}),...(params.cursor?{cursor:params.cursor}:{}),limit:params.limit??64},{actor});data={snapshot:page??null,breadcrumbs:durable??null,coverage:'PARTIAL',gaps:['PHYSICAL_CAUSE_UNKNOWN','UNLINKED_BOUNDARIES_MAY_REMAIN',...(!page?['TRACE_UNOBSERVED']:[])]};}}
        }
        else if(method==='getProviderConnections'||method==='loginStatus')data=await oauth.status();
        else if(['loginBegin','loginCancel','disconnect'].includes(method)) {
          if(await confirm({actor,method,params})!==true)fail('HUMAN_INTERACTION_REQUIRED');
          if(method==='loginBegin'&&params.verifyOnly){await oauth.authority();data=await oauth.status();}else if(method==='loginBegin')data=await oauth.connect(actor==='gui'?{prepare:true,windowId}:undefined);
          else data=await oauth[method==='loginCancel'?'cancel':'disconnect']();
          if(method==='loginBegin'&&!params.verifyOnly&&data?.state==='CONNECTED'){
            const {setupSession,...connection}=data;
            data=connection;
            let stage='configuration';const operationId=crypto.randomUUID();
            try{
              await loadCurrent({operationId:traceId});
              stage='authorization';
              if(await authorize({actor,scope:'provision',method:'initializeCloudflare',params:{},bindings:(data.accounts??[]).map(a=>({accountId:a.id}))})!==true)fail('PERMISSION_DENIED');
              stage='initialization-admission';
              if(!cloudflare)fail('CLOUDFLARE_HOST_UNAVAILABLE');
              if(oauth.preparationContext&&!setupSession)fail('AUTHORIZATION_REVOKED');
              const context=await oauth.preparationContext?.();
              const initialization=await cloudflare.prepareInitialization({
                accountId:context?.sessionId===setupSession?context?.setupConsent?.accountId:undefined,
                expectedSession:setupSession,explicitLogin:true
              });
              data={...data,initialization:{operationId,stage,...initialization}};
              if(initialization.state==='pending'||initialization.state==='completed')startCloudflareInitialization?.(initialization);
              if(initialization.state==='pending'||initialization.state==='completed'){
                void Promise.resolve(cloudflare.primeConfigured?.((data.accounts??[]).map(a=>a.id),{resumeOnly:true,excludeRedown:true})).catch(()=>{});
              }
            }catch(error){
              const code=/^[A-Z][A-Z0-9_]{1,79}$/.test(error.code??'')?error.code:'INITIALIZATION_FAILED';
              if(code==='INITIALIZATION_WAKE_UNAVAILABLE')startCloudflareInitialization?.({restoreWake:true});
              data={...data,initialization:{state:'blocked',code,stage,operationId,...(safeWorkerDiagnostic(error.diagnostic)?{diagnostic:safeWorkerDiagnostic(error.diagnostic)}:{})}};
            }finally{
              scheduleNative?.('NATIVE_LOGIN');
              onCloudflareLoginCommitted?.();
            }
          }else if(method==='loginBegin'&&data?.state==='CONNECTED')scheduleNative?.('NATIVE_LOGIN');

        }
        else if(method==='fileAction'){
          const s=normalizeTarget(params.source),d=normalizeTarget(params.destination??s),a=await oauth.status();
          if(a.state!=='CONNECTED')fail('AUTH_REQUIRED');
          if([s,d].some(t=>t.provider!=='cloudflare'||t.connectionId!=='cloudflare:'+t.accountId||!a.accounts?.some(x=>x.id===t.accountId)))fail('SCOPE_UNAUTHORIZED');
          const createBucket=params.action==='createBucket',needsName=params.action==='mkdir'||createBucket;
          if(params.conflict==='numbered'&&params.action!=='mkdir')fail('FILE_CONFLICT_POLICY_INVALID');
          if(needsName?!params.name:!params.entry||!params.entry.key.startsWith(s.prefix))fail('SOURCE_SCOPE_MISMATCH');
          if(createBucket&&(s.prefix||s.bucketName!==params.name||!/^[a-z0-9](?:[a-z0-9-]{1,61})[a-z0-9]$/.test(params.name)))fail('BUCKET_NAME_INVALID');
          if(['rename'].includes(params.action)&&!params.name||['copy','move'].includes(params.action)&&!params.destination)fail('INVALID_REQUEST');
          const singleRename=params.action==='rename'&&!params.entry.folder;
          if(singleRename&&targetKey(s)!==targetKey(d))fail('FILE_SCOPE_MISMATCH');
          // Search can surface descendants of the current folder. Sign a
          // single-file rename for the object's actual parent in either view.
          const fileSource=singleRename?{...s,prefix:params.entry.key.slice(0,params.entry.key.lastIndexOf('/')+1)}:s;
          const operationTarget=fileOperationTarget(fileSource,singleRename?fileSource:d),sourceBucket=s.bucketName===d.bucketName?undefined:s.bucketName;
          if(await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');
          if(params.authorizeSetup&&prepareFileWorker&&await authorize({actor,scope:'provision',method:'recoverCloudflareDestination',params:{},bindings:[s,d]})!==true)fail('PERMISSION_DENIED');
          // Ordinary rename uses the signed file transport's exact-prefix
          // readiness check. The setup path requires a bucket-wide binding
          // and can perform infrastructure changes only with explicit consent.
          if(!createBucket&&prepareFileWorker&&(!singleRename||params.authorizeSetup))await prepareFileWorker(operationTarget,{sourceBucket,authorizeSetup:params.authorizeSetup});
          if(!await current.reserveOperation(actor+':files:'+params.idempotencyKey,await digest(params)))fail('FILE_RETRY_REQUIRES_INSPECTION');
          const input={source:fileSource,...(!singleRename&&params.destination?{destination:d}:{}),...(params.entry?{entry:params.entry,entries:[params.entry]}:{}),...(params.name?{name:params.name,newName:params.name}:{}),conflict:singleRename?'skip':params.conflict??'keep'};
          const destination=remoteDestination(operationTarget);
          await current.recordRemoteResult?.({kind:'file-action',operationId,state:'pending',code:'FILE_ACTION_PENDING',destination});
          data=await fileApi.run(params.action,createBucket?{accountId:s.accountId,name:params.name}:input,{operationId,...(params.action==='mkdir'&&Number.isInteger(windowId)?{windowId}:{})});
          if(params.action==='rename'&&data.state!=='completed'&&!data.code&&data.data?.code)data={...data,code:data.data.code};
          const r=data.data,receipt=r?.receipt;
          if(singleRename&&data.state==='completed'&&(r?.code!=='FILE_ACTION_VERIFIED'||r.completed!==1||receipt?.key!==fileSource.prefix+params.name||
            receipt.operationId!==operationId||!receipt.etag||!receipt.version||!Number.isSafeInteger(receipt.size)||receipt.size<0||
            ['provider','connectionId','accountId','bucketName','prefix'].some(field=>receipt.destination?.[field]!==destination[field]))){
            data={state:'uncertain',code:'FILE_RENAME_UNCONFIRMED'};
          }
          const finalReceipt=data.data?.receipt;
          await current.recordRemoteResult?.({kind:'file-action',operationId,state:data.state==='completed'&&finalReceipt?'verified':data.state,code:data.code??r?.code??'FILE_ACTION_RESULT',destination,receipt:finalReceipt});
        }
        else if(method==='listAccounts')data=await fileApi.run('accounts');
        else if(method==='listAuthorizedBuckets')data=await fileApi.run('buckets',params);
        else if(['listDirectoryObjects','getPublicUrls','enableBucketPublicAccess','getExportObjectMetadata'].includes(method)){
          const source=normalizeTarget(params.source);
          if(source.provider!=='cloudflare'||source.connectionId!=='cloudflare:'+source.accountId)fail('SCOPE_UNAUTHORIZED');
          const status=await oauth.status();
          if(status.state!=='CONNECTED'||!status.accounts?.some(account=>account.id===source.accountId))fail('AUTH_REQUIRED');
          if(params.key&&(!params.key.startsWith(source.prefix)||params.key.endsWith('/')))fail('SOURCE_SCOPE_MISMATCH');
          if(method==='listDirectoryObjects'){
            const result=await fileApi.run('listRaw',{source,cursor:params.cursor,...(params.immediate?{immediate:true}:{})});
            if(result.state!=='completed')fail(result.code??'EXPORT_LIST_FAILED');
            if(result.data.entries.some(entry=>typeof entry.key!=='string'||!entry.key.startsWith(source.prefix)))fail('SOURCE_SCOPE_MISMATCH');
            data={entries:result.data.entries.map(object=>({...safeObjectMetadata(object,source),customMetadata:undefined,httpMetadata:undefined})),nextCursor:result.data.cursor||null};
          }else if(method==='getPublicUrls'||method==='enableBucketPublicAccess'){
            if((!screenshotHistory&&!(await readExportOptions?.())?.urls)||!readCustomDomains)fail('PUBLIC_URL_EXPERIMENT_DISABLED');
            const activating=method==='enableBucketPublicAccess';
            if(activating){
              if(!enableManagedDomain)fail('PUBLIC_URL_ACTIVATION_UNAVAILABLE');
              if(await confirm({actor,scope,method,params})!==true)fail('CONFIRMATION_REQUIRED');
            }
            if(params.key){
              const result=await fileApi.run('stat',{source,key:params.key});
              if(result.state!=='completed')fail(result.code??'OBJECT_NOT_FOUND');
              if(result.data?.object?.key!==params.key||result.data.object.folder)fail('OBJECT_NOT_FOUND');
            }
            const verified=activating?await enableManagedDomain(source):undefined;
            data=await bucketPublicDomains(source,verified);
            if(params.domains?.some(domain=>!data.domains.includes(domain)))fail('DOMAIN_NOT_VERIFIED');
            if(params.key)data.file=objectUrls(source,params.key,params.domains??data.domains);
          }else{
            const options=await readExportOptions?.();
            if(!options?.tags&&!options?.metadata)fail('EXPORT_METADATA_EXPERIMENT_DISABLED');
            const result=await fileApi.run('stat',{source,key:params.key});
            if(result.state!=='completed'||!result.data.object)fail(result.code??'OBJECT_NOT_FOUND');
            const object=result.data.object;
            const tags=objectTags(object);
            const custom=object.customMetadata??object.custom_metadata;
            const withoutTags=custom?{...custom}:null;
            if(withoutTags)delete withoutTags[TAG_KEY];
            data={...safeObjectMetadata(object,source),...tags,
              ...(withoutTags?{tagBudget:metadataBudget(withoutTags,[])}:{})};
          }
        }
        else if(method==='searchDirectoryNames'){
          const s=normalizeTarget(params.source);
          if(s.provider!=='cloudflare'||s.connectionId!=='cloudflare:'+s.accountId)fail('SCOPE_UNAUTHORIZED');
          const a=await oauth.status();if(a.state!=='CONNECTED'||!a.accounts.some(x=>x.id===s.accountId))fail('AUTH_REQUIRED');
          if(!fileApi?.capabilities?.includes(method))fail('FILE_SEARCH_UNAVAILABLE');
          const result=await fileApi.run(method,{...params,source:s});
          data=result.state==='completed'?result.data:result;
        }
        else if(['listFolders','refreshExplorer','fileMetadata','readFile','readFileChunk'].includes(method)) {
          const s=params.source;
          if(s.provider!=='cloudflare'||s.connectionId!=='cloudflare:'+s.accountId)fail('SCOPE_UNAUTHORIZED');
          const a=await oauth.status();if(a.state!=='CONNECTED'||!a.accounts.some(x=>x.id===s.accountId))fail('AUTH_REQUIRED');
          if((method==='readFile'&&(params.entry.folder||!params.entry.key.startsWith(s.prefix)))||(method==='readFileChunk'&&!params.key.startsWith(s.prefix)))fail('SOURCE_SCOPE_MISMATCH');
          if(method==='readFileChunk')data=await fileApi.run('readChunk',params,signal?{signal}:undefined);
          else if(method==='readFile') {
            const preview=params.textPreview;
            if(preview)signal?.throwIfAborted();
            if(preview&&!isTextPreview(params.entry.key))fail('TEXT_PREVIEW_TYPE_UNSUPPORTED');
            const limit=preview?providerDefaults.textPreviewMaxBytes:8*1024*1024;
            const chunks=[];let size=0;
            const result=await fileApi.run('readStream',{source:s,key:params.entry.key,
              ...(preview?{maxBytes:limit,etag:preview.etag,expectedSize:preview.size}:{})
            },{...(preview?{signal:AbortSignal.any([AbortSignal.timeout(providerDefaults.requestTimeoutMs),...(signal?[signal]:[])])}:{}),onChunk:chunk=>{
              size+=chunk.length;if(size>limit)fail('PREVIEW_SIZE_LIMIT');chunks.push(chunk);
            }});
            const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
            data=result.state==='completed'?{state:'completed',data:{bytes:Array.from(bytes),key:params.entry.key,
              ...(preview?{truncated:result.data.truncated===true}:{})}}:result;
          } else if(method!=='fileMetadata'&&fileApi.listDirectory)data=await fileApi.listDirectory(params,{fresh:method==='refreshExplorer'});
          else data=await fileApi.run({listFolders:'list',refreshExplorer:'list',fileMetadata:'stat'}[method],params);
        }
        else if(method==='listDestinations') {
          const m=params.mode==='narrow'?'nested':params.mode??'simple',limit=params.limit??20;let offset=0;
          if(params.cursor){const c=JSON.parse(params.cursor);if(c.revision!==state.product.revision||c.mode!==m||!Number.isSafeInteger(c.offset)||c.offset<0)fail('STALE_CURSOR');offset=c.offset;}
          const rows=state.configs[m].destinations??state.configs[m].scopes;data={items:rows.slice(offset,offset+limit),total:rows.length,nextCursor:offset+limit<rows.length?JSON.stringify({revision:state.product.revision,mode:m,offset:offset+limit}):null};
        }
        else if(method==='inspectMenuTree'){const spec=engine.getMenu(params.generation);if(!spec)fail('STALE_GENERATION');data=inspectMenuTree(spec,params);}
        else if(method==='inspectExplorerContextMenu'){const a=await oauth?.status(),available=a?.state==='CONNECTED'&&a.accounts?.some(x=>x.id===params.target.accountId)&&params.target.connectionId==='cloudflare:'+params.target.accountId,scopes=a?.scopes??a?.permissions?.issuedScopes;data=describeExplorerContextMenu(params.target,{entry:params.entry,hasClipboard:params.hasClipboard,exports:await readExportOptions?.(),available:!!available,defaultAvailable:!!available&&(!Array.isArray(scopes)||['workers-r2.read','workers-r2.write'].every(scope=>scopes.includes(scope))),mutations:!!available&&(!Array.isArray(scopes)||scopes.includes('workers-r2.write'))&&fileApi?.capabilities?.includes('mkdir')===true});}
        else if(method==='previewContextMenu') {
          const evidence=engine.getEvidence(),generation=evidence.acknowledgedGeneration;
          const installed=generation!==null&&!evidence.pending&&evidence.desired?.generation===generation?engine.getMenu(generation):null;
          data=describeCanonicalContextMenu(installed??await compile(state),{context:params.context??'link',nativeAcknowledged:!!installed});
        }
        else if(method==='previewNativeMenu')data=await compile(state);
        else if(method==='inspectNativeACK')data=engine.getEvidence();
        else if(method==='getOrganizationSuggestion')data=organizationSuggestion(await compile(state),state.product);
        else if(method==='previewConfigChange'||method==='commitConfigChange') {
          if(method==='previewConfigChange'&&params.expectedRevision!==state.product.revision)fail('REVISION_CONFLICT');
          const fingerprint=JSON.stringify(params),replay=method==='commitConfigChange'?await current.findRetry(actor+':'+params.idempotencyKey):null;
          if(replay&&replay.fingerprint!==fingerprint)fail('IDEMPOTENCY_CONFLICT');
          if(!replay&&params.expectedRevision!==state.product.revision)fail('REVISION_CONFLICT');
          for(const c of replay?[]:params.changes)if(['createDestination','makeDefault'].includes(c.type)) {
            const t=normalizeTarget(c.target),inv=await getInventory(),scope=inv.scopes.find(s=>scopeKey(s.target??s)===scopeKey(t));
            if(!scope?.authorized||!['',...(scope.folders??[]).map(f=>typeof f==='string'?f:f.prefix??f.target?.prefix)].includes(t.prefix)){
              // Explorer can select a bucket before its object listing has
              // reached the menu inventory. Verify the exact location through
              // the authorized R2 File API, which needs no prepared Worker.
              if(t.provider!=='cloudflare'||!fileApi||c.type==='makeDefault'&&!c.ensureSimple&&params.prepareModes===undefined)fail('TARGET_NOT_DISCOVERED');
              const authority=await oauth.status();
              if(t.connectionId!=='cloudflare:'+t.accountId||authority.state!=='CONNECTED'||!authority.accounts?.some(a=>a.id===t.accountId))fail('AUTH_REQUIRED');
              const listed=await fileApi.run('listRaw',{source:t});
              if(listed.state!=='completed')fail(listed.code??'TARGET_NOT_DISCOVERED');
              if(!Array.isArray(listed.data?.entries)||t.prefix&&!listed.data.entries.some(e=>e.key.startsWith(t.prefix)))fail('TARGET_NOT_DISCOVERED');
            }
          }
          for(const c of replay?[]:params.changes)if(c.type==='setFavorite'&&c.favorite&&!/^provider:(google-drive|onedrive|dropbox|cloudflare)$/.test(c.connectionId)){const connection=await oauth.status();if(!connection.connections?.some(x=>x.connectionId===c.connectionId))fail('CONNECTION_UNKNOWN');}
          const readySave=params.prepareModes!==undefined;
          const unchanged=readySave&&!params.changes.length;
          if(unchanged&&params.expectedRevision!==state.product.revision)fail('REVISION_CONFLICT');
          const next=replay||unchanged?state:applyConfigChanges(state,params.changes);
          const selected=readySave?(replay?.destinationSelection??saveTargets(next,params,state)):[];
          if(selected.length){
            if(!cloudflare?.recoverDestination)fail('CLOUDFLARE_HOST_UNAVAILABLE');
            if(await authorize({actor,scope:'provision',method:'recoverCloudflareDestination',params:{},bindings:selected})!==true)fail('PERMISSION_DENIED');
          }
          if(await authorize({actor,scope,method,params,bindings:{configs:next.configs,defaultTarget:next.product.defaultTarget,prior:{configs:state.configs,defaultTarget:state.product.defaultTarget}}})!==true)fail('PERMISSION_DENIED');
          if(method==='previewConfigChange')data={configuration:next,diff:diffMenuSpecs(await compile(state),await compile(next))};
          else {
            if((selected.length||params.changes.some(c=>c.type==='deleteDestinationConfig'||c.type==='setDepthDisplayBuckets'&&state.configs.depth.scopes.some(old=>!c.scopes.some(n=>targetKey(n.target)===targetKey(old.target)))))&&await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');
            const newDefault=prepareFileWorker&&!replay&&next.product.defaultTarget?.provider==='cloudflare'&&params.changes.some(c=>c.type==='makeDefault')?next.product.defaultTarget:null;
            if(newDefault){
              const allowSetup=readySave&&await authorize({actor,scope:'provision',method:'recoverCloudflareDestination',params:{},bindings:[newDefault]})===true;
              if(readySave&&!selected.length&&await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');
              const useSavedApproval=params.changes.some(c=>c.type==='makeDefault'&&c.ensureSimple)
                &&await authorize({actor,scope:'provision',method:'recoverCloudflareDestination',params:{},bindings:[newDefault]})===true;
              await prepareFileWorker(newDefault,{authorizeSetup:allowSetup,requireWriteProof:true,...(useSavedApproval?{useSavedApproval:true}:{})});
            }
            receipt=unchanged?{after:state.product.revision,replayed:false}:await current.commitProduct({...next,expectedRevision:params.expectedRevision,idempotencyKey:actor+':'+params.idempotencyKey,fingerprint:JSON.stringify(params),...(readySave?{destinationSelection:selected}:{}),traceContext:{operationId:traceId,requires:startSignal?[startSignal]:[]}});
            const added=[...new Map(params.changes.flatMap(c=>['createDestination','makeDefault'].includes(c.type)?[c.target]:[]).map(t=>[targetKey(t),t])).values()];
            const refreshDepth=readySave?selected.some(s=>s.mode==='depth'):params.changes.some(c=>c.type==='setDepthDisplayBuckets'||c.type==='setShowInChrome'&&c.show.depth);
            const visibilityOnly=params.changes.every(c=>c.type==='setProviderMenuVisibility');
            const changesBasicVisibility=params.changes.some(c=>c.type==='setProviderMenuVisibility'&&c.provider!=='cloudflare');
            const displayOnly=params.changes.every(c=>['setView','setTheme','setExplorerLayout','setFavorite'].includes(c.type)),evidence=engine.getEvidence?.();
            const superseded=receipt.replayed&&(await current.read()).product.revision!==receipt.after;
            // Record the already confirmed bucket setup consent before exposing
            // its route. A first native click can own or join preparation.
            if(!superseded)for(const {target} of new Map(selected.map(entry=>[scopeKey(entry.target),entry])).values())
              await cloudflare.rememberDestinationApproval?.(target);
            let native;
            try{native=superseded?{state:'blocked',code:'CONFIGURATION_SUPERSEDED'}:!readySave&&displayOnly&&evidence
              ?(evidence.lastOutcome?.state==='completed'&&!evidence.pending&&evidence.acknowledgedGeneration===evidence.desired?.generation?{...evidence.lastOutcome,retained:true}:{state:'partial',code:'NATIVE_APPLY_INCOMPLETE',retained:true})
              :!readySave&&receipt.replayed&&!refreshDepth&&evidence?.lastOutcome?.state==='completed'&&!evidence.pending&&evidence.desired?.modeRevision===receipt.after
                ?evidence.lastOutcome:await applyCurrent({refreshTargets:[],refreshDepth,refreshDepthReadiness:!visibilityOnly&&!readySave&&!newDefault&&!evidence?.desired,saveSelection:readySave?selected:newDefault?[]:undefined,primeBasic:changesBasicVisibility});}
            catch(error){
              if(!newDefault||!params.changes.some(c=>c.type==='makeDefault'&&c.ensureSimple))throw error;
              native={state:'partial',code:error.code??'NATIVE_RECONCILE_UNAVAILABLE'};
            }
            // Default selection is conditional on usable native application.
            // Restore only the previous default when this exact revision still owns the commit.
            if(newDefault&&native.state==='completed'){
              const rows=engine.getEvidence?.().desired?.rows??[];
              if(!rows.some(row=>row.role==='save'&&row.visible&&row.enabled&&row.actionKind!=='attention'&&row.target&&targetKey(row.target)===targetKey(newDefault)))
                native={...native,state:'partial',code:'DEFAULT_DESTINATION_UNAVAILABLE'};
            }
            if(newDefault&&native.state!=='completed'){
              const saved=await current.read();
              if(saved.product.revision===receipt.after){
                await current.commitProduct({...saved,product:{...saved.product,defaultTarget:state.product.defaultTarget},
                  ...(params.changes.length===1&&params.changes[0].ensureSimple?{product:state.product,configs:state.configs}:{}),expectedRevision:receipt.after,
                  idempotencyKey:actor+':default-rollback:'+params.idempotencyKey,fingerprint:'default-rollback'});
                await applyCurrent({saveSelection:[]});
                fail(native.code??'NATIVE_APPLY_INCOMPLETE');
              }
            }
            const prepared=superseded?new Map():await prepareSelected(selected,receipt.after,newDefault);
            if(!readySave&&!superseded&&added.length&&await authorize({actor,scope:'provision',method:'recoverCloudflareDestination',params:{},bindings:added})===true){
              for(const target of added.slice(0,8))void Promise.resolve(cloudflare?.ensureSaveReady?.(target)).catch(()=>{});
            }
            let backup;
            if(unchanged)backup={state:'NOT_REPEATED'};else if(receipt.replayed)backup={state:'NOT_REPEATED',code:'IDEMPOTENT_REPLAY'};else try{backup=await recovery.writeVerified(await current.read());}catch{backup={state:'BLOCKED',code:'EXTERNAL_RECOVERY_UNAVAILABLE'};}
            const configuration=await current.read();
            if(readySave&&configuration.product.revision!==receipt.after)native={state:'blocked',code:'CONFIGURATION_SUPERSEDED'};
            const destinationReadiness=[];
            if(readySave){
              const evidence=engine.getEvidence?.(),rows=evidence?.desired?.rows??[];
              const acknowledged=!!evidence&&!evidence.pending&&evidence.acknowledgedGeneration===evidence.desired?.generation
                &&configuration.generation.applied===evidence.acknowledgedGeneration;
              for(const {mode,target} of selected){
                const checked=prepared.get(targetKey(target));
                const belongs=row=>row.role==='save'&&row.origin?.mode===mode&&row.target&&
                  (mode==='depth'?scopeKey(row.target)===scopeKey(target):targetKey(row.target)===targetKey(target));
                const candidates=rows.filter(belongs);
                const actionable=row=>row.enabled&&row.visible&&row.actionKind!=='attention';
                const nativeAck=acknowledged&&(native.state==='completed'||native.code==='DEPTH_DISCOVERY_REQUIRED'&&native.failedItems===0);
                const depthFailure=mode==='depth'&&native.depthFailures?.find(f=>scopeKey(f.target)===scopeKey(target));
                const ready=nativeAck&&!depthFailure&&checked?.state==='completed'&&candidates.length&&candidates.every(actionable);
                destinationReadiness.push({mode,target,state:ready?'READY':'blocked',code:ready?'DESTINATION_NATIVE_ACKNOWLEDGED':
                  checked?.state!=='completed'&&checked?.code?checked.code:depthFailure?depthFailure.code:!nativeAck?(native.state==='completed'?'NATIVE_APPLY_INCOMPLETE':native.code):
                  candidates.find(row=>!actionable(row))?.reason??'DESTINATION_NOT_REGISTERED'});
              }
              const blocked=destinationReadiness.find(r=>r.state!=='READY');
              if(blocked&&native.state==='completed'&&!cloudflare?.ensureSaveReady)native={...native,state:'partial',code:blocked.code};
            }
            for(const target of readySave?[]:added){
              const row=engine.getEvidence?.().desired?.rows.find(r=>r.target&&targetKey(r.target)===targetKey(target));
              if(row?.enabled&&row.actionKind!=='attention'&&native.state==='completed')destinationReadiness.push({target,state:'READY',code:'DESTINATION_NATIVE_ACKNOWLEDGED'});
              else {
                let checked;try{if(native.state==='completed')checked=await cloudflare?.check?.(target.accountId,target);}catch{/* The configuration commit is already durable. */}
                destinationReadiness.push({target,state:'blocked',code:checked?.worker?.code??checked?.code??row?.reason??native.code??'NATIVE_APPLY_INCOMPLETE'});
              }
            }
            data={configuration,native,backup,destinationReadiness};
          }
        }
        else if(method==='reconcileNativeMenu'){if(await authorize({actor,scope,method,params,bindings:{configs:state.configs,defaultTarget:state.product.defaultTarget}})!==true)fail('PERMISSION_DENIED');if(params.expectedGeneration!==state.generation.desired)fail('GENERATION_CONFLICT');data=await applyCurrent({refreshDepth:true,refreshDepthReadiness:true,primeBasic:true});}
        else if(method==='chooseBackupLocation'){if(await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');data=await recovery.choose(params);}
        else if(method==='inspectRecoveryCoverage')data=await recoveryCrawl.inspect(params.target);
        else if(method==='runRecoveryPage'){const policy=state.product.recovery.buckets.find(b=>scopeKey(b.target)===scopeKey(params.target));if(!policy?.enabled)fail('RECOVERY_NOT_ENABLED');data=await recoveryCrawl.tick(policy,{cadence:state.product.recovery.cadence});}
        else if(method==='inspectBackupRoots')data=await recovery.status();
        else if(method==='listRecoveryPolicies')data=state.product.recovery;
        else if(method==='writeRecovery')data=await recovery.writeVerified(state);
        else if(method==='requestRestorePreview')data=params.rebuild?await rebuildPreview(params.rebuild,actor,method):await restorePreview();
        else if(method==='restoreRightClickMenu') {
          if(await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');
          const requestFingerprint=await digest({previewToken:params.previewToken,rebuild:params.rebuild??null}),retry=await current.findRetry(actor+':'+params.idempotencyKey);
          if(retry){if(retry.fingerprint!==requestFingerprint&&!(retry.fingerprint===params.previewToken&&!params.rebuild))fail('IDEMPOTENCY_CONFLICT');receipt={...retry,replayed:true};data={configuration:await current.read(),native:engine.getEvidence().lastOutcome??{state:'partial',code:'NATIVE_ACK_UNAVAILABLE'},requiresReconnect:true,...(params.rebuild?{code:'REBUILT_WITH_OWNER_CONFIRMATION',outcome:'REBUILT_WITH_OWNER_CONFIRMATION',originalStateRestored:false}: {})};}
          else{
            const preview=params.rebuild?await rebuildPreview(params.rebuild,actor,method):await restorePreview();if(!preview.available)fail(preview.reason??'NO_VALID_RECOVERY_POINT');if(preview.previewToken!==params.previewToken)fail('RECOVERY_EVIDENCE_CHANGED');
            const restored=validateProduct({product:preview.product,configs:preview.configs});
            if(await authorize({actor,scope,method,params,bindings:{restored,priorAccounts:await affectedConfigurationAccounts(await readNative())}})!==true)fail('PERMISSION_DENIED');
            const evidence=await current.evidence();let preimage=evidence;if(params.rebuild){const native=await readNative(),proof=await recovery.verifyProfileCopy();if(await digest({rebuild:params.rebuild,candidate:restored,evidence,native,proof})!==params.previewToken)fail('RECOVERY_EVIDENCE_CHANGED');preimage={current:evidence,native,profileCopy:proof};}else if(await digest({candidate:restored,evidence})!==params.previewToken)fail('RECOVERY_EVIDENCE_CHANGED');const preservation=await recovery.preserveEvidence(preimage);
            if(preservation?.state!=='VERIFIED')fail('RECOVERY_PRESERVATION_REQUIRED');
            // Revalidate after external I/O; no CURRENT writes precede the verified preimage.
            if(await authorize({actor,scope,method,params,bindings:{restored,priorAccounts:await affectedConfigurationAccounts(await readNative())}})!==true)fail('PERMISSION_DENIED');
            if(params.rebuild){const identity=await oauth.status();if(identity.state!=='CONNECTED'||!identity.accounts?.some(a=>a.id===params.rebuild.accountId))fail('AUTH_REQUIRED');}
            let readable;try{readable=await loadCurrent({observe:false});}catch{};
            if(readable){if(params.expectedRevision!==readable.product.revision)fail('REVISION_CONFLICT');receipt=await current.commitProduct({...restored,expectedRevision:params.expectedRevision,idempotencyKey:actor+':'+params.idempotencyKey,fingerprint:requestFingerprint,traceContext:{operationId:traceId,requires:startSignal?[startSignal]:[]}});}
            else receipt=await current.recoverProduct({candidate:restored,expectedEvidence:evidence,idempotencyKey:actor+':'+params.idempotencyKey,fingerprint:requestFingerprint,generationFloor:evidence.establishment.nativeGeneration??0,kind:params.rebuild?'OWNER_CONFIRMED_REBUILD':'VERIFIED_RECOVERY',traceContext:{operationId:traceId,requires:startSignal?[startSignal]:[]}});
            let native;try{if(params.rebuild)await getInventory({refreshTargets:[...Object.values(restored.configs).flatMap(c=>(c.destinations??c.scopes??[]).map(d=>d.target))]});native=await applyCurrent();}catch{native={state:'blocked',code:'NATIVE_RECONCILE_UNAVAILABLE'};}data={configuration:await current.read(),native,preservation,requiresReconnect:true,...(params.rebuild?{code:'REBUILT_WITH_OWNER_CONFIRMATION',outcome:'REBUILT_WITH_OWNER_CONFIRMATION',originalStateRestored:false,remoteSave:'NOT_VERIFIED'}:{})};
          }
        }
        else if(method==='inspectWholeCloudJobs'){const ids=await wholeCloud.list();data=await Promise.all(ids.map(x=>wholeCloud.inspect(x)));}
        else if(method==='enableWholeCloudJob'||method==='disableWholeCloudJob') {
          if(await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');
          data=method==='enableWholeCloudJob'?await wholeCloud.enable(params.identity,{cadence:params.cadence}):await wholeCloud.disable(params.identity);
        }
        else if(method==='dispatchSave'||method==='dispatchExplorerSave') {
          if(await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');
          const reserved=await current.reserveOperation(actor+':'+params.idempotencyKey,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(params)))),b=>b.toString(16).padStart(2,'0')).join(''));
          if(!reserved)fail('SAVE_RETRY_REQUIRES_INSPECTION');
          if(method==='dispatchExplorerSave'){
            const auth=await oauth.status(),s=params.source;
            if(s.provider!=='cloudflare'||s.connectionId!=='cloudflare:'+s.accountId||auth.state!=='CONNECTED'||!auth.accounts.some(a=>a.id===s.accountId)||params.entry.folder||!params.entry.key.startsWith(s.prefix))fail('SOURCE_SCOPE_MISMATCH');
            data=await engine.saveExplorerEntry(params);
          } else {
          const source={...params.source,...(params.source.bytes?{bytes:new Uint8Array(params.source.bytes)}:{})};
          data=await engine.save({...params,source});
          }
        }
        if(await authorize({actor,scope,method,params,result:data,phase:'response'})!==true)fail('PERMISSION_DENIED');
        if(['listFolders','refreshExplorer','fileMetadata','readFile','readFileChunk'].includes(method)&&data?.state&&data.state!=='completed'&&(!data.code||data.code==='OK')){const reason=data.error;data={...data,code:/^[A-Z][A-Z0-9_]+$/.test(reason??'')&&reason!=='OK'?reason:'FILE_READ_FAILED'};}
        const inspection=method==='inspectRemoteReceipt';
        const status=inspection?'completed':data?.native&&typeof data.native.state==='string'&&data.native.state!=='completed'?'partial':data?.state;
        if(!inspectOnly)observe(diagnostics?.emit,'api.invoke','ok','API_INVOKE_COMPLETED',{operationId:traceId},startSignal?[startSignal]:[],traceMethodIndex);
        return {version:'3+1.1',state:['failed','blocked','partial','uncertain','cancelled'].includes(status)?status:'completed',code:inspection?'OK':status==='partial'&&data?.native?data.native.code??'NATIVE_APPLY_INCOMPLETE':data?.code??'OK',data,...(safeWorkerDiagnostic(data?.diagnostic)?{diagnostic:safeWorkerDiagnostic(data.diagnostic)}:{}),receipt:{operationId,traceId,durationMs:Math.round(performance.now()-requestStarted),method,before:receipt?.before??state?.product.revision??null,after:receipt?.after??state?.product.revision??null,replayed:receipt?.replayed??false}};
      };
      // Auth must remain cancellable while a provider sign-in window is pending.
      if(scope==='inspect'||['recoverOperations','applyScreenshotManifest','enableBucketPublicAccess','initializeCloudflare','loginBegin','loginCancel','disconnect','loginStatus','inspectCloudflare','checkCloudflareR2','inspectRemoteHistory','inspectRemoteReceipt','inspectCloudflareSetup','openRemoteResult','readFile','readFileChunk','refreshExplorer','navigateExplorer','fileAction','dispatchSave','dispatchExplorerSave','invokeProviderAction','cancelRemoteOperation'].includes(request.method))return await work();
      const task=queue.then(work,work);queue=task.catch(()=>{});return await task;
    } catch(error){if(!inspectOnly)observe(diagnostics?.emit,'api.invoke','failed',REASON_CODES.includes(error?.code)?error.code:'API_INVOKE_FAILED',{operationId:traceId},startSignal?[startSignal]:[],traceMethodIndex);const code=/^[A-Z][A-Z0-9_]+$/.test(error?.code??error?.message)?error.code??error.message:'OPERATION_FAILED';return {version:'3+1.1',state:['PERMISSION_DENIED','AUTH_REQUIRED','HUMAN_INTERACTION_REQUIRED','EXTERNAL_RECOVERY_UNAVAILABLE'].includes(code)?'blocked':'failed',code,...(safeWorkerDiagnostic(error?.diagnostic)?{diagnostic:safeWorkerDiagnostic(error.diagnostic)}:error?.diagnostic?.stage==='current-read'?{diagnostic:error.diagnostic}:code==='SCREENSHOT_CARD_LIMIT_EXCEEDED'?{diagnostic:{cardBudget:error.details}}:{}),receipt:{operationId,traceId,method:request?.method??null}};}
  }
  return Object.freeze({invoke,tools:toolRegistry,reconcile,resumeCloudflare});
}
