import {freeze,normalizeTarget,targetKey} from '../core/menu-identity.mjs';
import {PROVIDERS} from '../basic/lib/common.js';
import {basicDestinationKey,basicLocations,redownFolder} from '../basic/lib/destinations.js';
import {captureUuid,screenshotFilename} from '../cloudflare/screenshot-wire.mjs';
export {captureUuid};

export const screenshotSignal='screenshot.capture';
export const screenshotCommands=Object.freeze(['screenshot.capture.alt-q','screenshot.capture.ctrl-shift-y']);
export const screenshotPreference='screenshotRulesV1';
export const screenshotRulePageSize=25;
export const screenshotError=code=>Object.assign(Error(code),{code});
export const localScreenshotTarget=Object.freeze({provider:'local'});
export function ordinaryPage(value){
 try{
  const url=new URL(value);
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;
  url.hostname=url.hostname.replace(/\.$/,'');
  return url;
 }catch{return null;}
}

export function websiteCondition({kind,value}={}){
 if(kind==='all')return {kind};
 if(kind==='url'){
  const url=ordinaryPage(value);
  if(!url)throw screenshotError('SCREENSHOT_URL_INVALID');
  return {kind,value:url.href};
 }
 if(!['domain','host'].includes(kind)||typeof value!=='string'||!value.trim()||/[\s:/@?#\\]/.test(value.trim()))
  throw screenshotError('SCREENSHOT_HOST_INVALID');
 const url=ordinaryPage('https://'+value.trim());
 if(!url?.hostname)throw screenshotError('SCREENSHOT_HOST_INVALID');
 return {kind,value:url.hostname};
}
export function matchesWebsite(websites,url){
 return !websites.length||websites.some(site=>site.kind==='all'||
  (site.kind==='url'?url.href===site.value:
   url.hostname===site.value||site.kind==='domain'&&url.hostname.endsWith('.'+site.value)));
}
export function screenshotTarget(target){
 if(target?.provider==='local'){
  if(Object.keys(target).length!==1)throw screenshotError('SCREENSHOT_TARGET_INVALID');
  return localScreenshotTarget;
 }
 if(PROVIDERS.some(provider=>provider.id===target?.provider)){
  const {provider,accountId,rootId,location}=target;
  const valid=value=>typeof value==='string'&&value.length>0&&value.length<=1024&&!/[\x00-\x1f]/.test(value);
  if(!valid(accountId)||rootId!==undefined&&(!valid(rootId)||provider==='google')||provider==='onedrive'&&!valid(rootId)||
     target.bucketName!==undefined||target.prefix!==undefined||location!==undefined&&!basicLocations.includes(location))
   throw screenshotError('SCREENSHOT_TARGET_INVALID');
  return freeze({provider,accountId,connectionId:provider+':'+accountId,...(rootId?{rootId}:{}),...(location?{location}:{})});
 }
 if(target?.location!==undefined)throw screenshotError('SCREENSHOT_TARGET_INVALID');
 const normalized=normalizeTarget(target);
 if(normalized.provider!=='cloudflare'||normalized.connectionId!=='cloudflare:'+normalized.accountId)
  throw screenshotError('SCREENSHOT_TARGET_INVALID');
 return normalized;
}
export const screenshotTargetKey=target=>target.provider==='local'?'local':target.provider==='cloudflare'?targetKey(target):
 basicDestinationKey(target);

function validatedRule(value){
 if(!value||!Array.isArray(value.websites)||!Array.isArray(value.destinations)||!value.destinations.length||
   !captureUuid(value.ruleId)||typeof value.active!=='boolean'||typeof value.name!=='string'||!value.name.trim()||
   !Number.isSafeInteger(value.revision)||value.revision<1)throw screenshotError('SCREENSHOT_RULE_INVALID');
 const websites=[...new Map(value.websites.map(site=>{const item=websiteCondition(site);return [JSON.stringify(item),item];})).values()];
 const destinations=[...new Map(value.destinations.map(input=>{const target=screenshotTarget(input);return [screenshotTargetKey(target),target];})).values()];
 const shortcut=value.shortcut||null;
 if(shortcut&&!screenshotCommands.includes(shortcut))throw screenshotError('SCREENSHOT_RULE_INVALID');
 return {...(shortcut?{shortcut}:{}),ruleId:value.ruleId,name:value.name.trim(),active:value.active,revision:value.revision,websites,destinations};
}
const defaults=()=>({schemaVersion:1,revision:0,dedup:true,rules:[],defaultTarget:localScreenshotTarget,defaultOrigin:'initial'});
export const screenshotDefaultName='Default Screenshots';
export const screenshotManifestMaxBytes=2*1024*1024;
const manifestFields=(value,allowed)=>{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!allowed.includes(key)))
  throw screenshotError('SCREENSHOT_MANIFEST_INVALID');
};
function manifestTarget(input){
 const {provider}=input??{};
 const fields=provider==='local'?['provider']:provider==='cloudflare'?
  ['provider','accountId','bucketName','prefix']:['provider','accountId','rootId','location'];
 manifestFields(input,fields);
 return screenshotTarget(provider==='cloudflare'?{...input,connectionId:'cloudflare:'+input.accountId}:input);
}
function checkManifestSize(json){
 if(typeof json!=='string'||!json.length)throw screenshotError('SCREENSHOT_MANIFEST_INVALID');
 if(json.length>screenshotManifestMaxBytes||new TextEncoder().encode(json).length>screenshotManifestMaxBytes)
  throw screenshotError('SCREENSHOT_MANIFEST_TOO_LARGE');
}
export function parseScreenshotManifest(json){
 checkManifestSize(json);
 let manifest;
 try{manifest=JSON.parse(json.replace(/^\uFEFF/,''));}
 catch{throw screenshotError('SCREENSHOT_MANIFEST_INVALID');}
 if(Number.isSafeInteger(manifest?.schemaVersion)&&manifest.schemaVersion!==1)
  throw screenshotError('SCREENSHOT_MANIFEST_VERSION_UNSUPPORTED');
 try{
  manifestFields(manifest,['schemaVersion','rules','dedup','diagnosticsEnabled','defaultHandled','defaultTarget','automaticRule']);
  const {schemaVersion,rules,dedup=true,diagnosticsEnabled=true,defaultHandled=false,defaultTarget,automaticRule}=manifest;
  if(schemaVersion!==1||!Array.isArray(rules)||[dedup,diagnosticsEnabled,defaultHandled].some(value=>typeof value!=='boolean')||
    automaticRule!==undefined&&(!Number.isSafeInteger(automaticRule)||automaticRule<0||automaticRule>=rules.length))
   throw screenshotError('SCREENSHOT_MANIFEST_INVALID');
  const normalized=rules.map(rule=>{
   manifestFields(rule,['name','active','websites','destinations','shortcut']);
   if(Object.hasOwn(rule,'shortcut')&&rule.shortcut!==null&&!screenshotCommands.includes(rule.shortcut))
    throw screenshotError('SCREENSHOT_MANIFEST_INVALID');
   for(const website of rule.websites)manifestFields(website,website?.kind==='all'?['kind']:['kind','value']);
   return validatedRule({...rule,destinations:rule.destinations.map(manifestTarget),ruleId:crypto.randomUUID(),revision:1});
  });
  return {schemaVersion,dedup,diagnosticsEnabled,defaultHandled,rules:normalized,
   ...(defaultTarget!==undefined?{defaultTarget:defaultTarget===null?null:manifestTarget(defaultTarget)}:{}),
   ...(automaticRule!==undefined?{automaticRuleId:normalized[automaticRule].ruleId}:{})};
 }catch{throw screenshotError('SCREENSHOT_MANIFEST_INVALID');}
}
export function screenshotManifestJson(config,{bounded=false}={}){
 const target=({connectionId,...portable})=>portable;
 const automaticRule=config.rules.findIndex(rule=>rule.ruleId===config.automaticRuleId);
 const manifest={schemaVersion:1,dedup:config.dedup,diagnosticsEnabled:config.diagnosticsEnabled!==false,
  defaultHandled:config.defaultHandled===true,
  ...(Object.hasOwn(config,'defaultTarget')?{defaultTarget:config.defaultTarget?target(config.defaultTarget):null}:{}),
  ...(automaticRule!==-1?{automaticRule}:{}),
  rules:config.rules.map(({name,active,websites,destinations,shortcut})=>({
   name,active,websites,destinations:destinations.map(target),...(shortcut?{shortcut}:{})
  }))};
 const json=JSON.stringify(manifest)+'\n';
 if(bounded)checkManifestSize(json);
 return json;
}

export function createScreenshotRules({storage,authorizeTarget,discoverDefault=async()=>null}){
 let writes=Promise.resolve();
 async function read(){
  const saved=(await storage.get(screenshotPreference))[screenshotPreference];
  if(saved===undefined)return defaults();
  if(saved?.schemaVersion!==1||!Number.isSafeInteger(saved.revision)||saved.revision<0||typeof saved.dedup!=='boolean'||!Array.isArray(saved.rules))
   throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
  const rules=saved.rules.map(validatedRule);
  if(new Set(rules.map(rule=>rule.ruleId)).size!==rules.length)throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
  return {...saved,rules,
   ...(Object.hasOwn(saved,'defaultTarget')&&saved.defaultTarget!==null?{defaultTarget:screenshotTarget(saved.defaultTarget)}:{})};
 }
 async function authorizeAssignment(target){
  const verified=await authorizeTarget(target);
  // Older Dropbox profiles can learn their existing root when verified.
  return target.provider==='dropbox'&&!target.rootId&&verified?.rootId&&verified.accountId===target.accountId
   ?screenshotTarget({...target,rootId:verified.rootId}):target;
 }
 async function authorizedDestinations(destinations,previous=new Set()){
  const verified=new Map();
  for(const target of destinations){
   const destination=previous.has(screenshotTargetKey(target))?target:await authorizeAssignment(target);
   verified.set(screenshotTargetKey(destination),destination);
  }
  return [...verified.values()];
 }
 function change(method,params={}){
  const work=writes.catch(()=>{}).then(async()=>{
   let config=await read();
   const priorRevision=config.revision;
   let retire=false;
   const selectDefault=async target=>{
    config.defaultTarget=target===null?null:await authorizeAssignment(screenshotTarget(target));
    const generated=config.rules.find(rule=>rule.ruleId===config.automaticRuleId);
    if(generated&&config.defaultTarget){
     generated.destinations=[config.defaultTarget];
     generated.revision++;
    }
   };
   if(method==='intro-transaction'){
    if(!await params.apply(config,selectDefault))return config;
   }else if(method==='replace-manifest'){
    if(config.revision!==params.expectedRevision)throw screenshotError('SCREENSHOT_CONFIGURATION_CHANGED');
    const replacement=parseScreenshotManifest(params.json);
    // Account scope and confirmation are checked on the exact pair inside
    // the same write queue that excludes concurrent rule edits.
    await params.approve(config,replacement);
    const serialized=screenshotManifestJson(replacement,{bounded:true});
    if(config.defaultOrigin==='committed'&&screenshotManifestJson(config)===serialized)return config;
    if(!Object.hasOwn(replacement,'defaultTarget')&&!replacement.defaultHandled&&
       (config.defaultOrigin==='initial'||config.screenshotIntro))replacement.defaultTarget=config.defaultTarget;
    config={...replacement,revision:priorRevision,defaultOrigin:'committed'};
   }else if(method==='select-default'){
    if(params.expectedRevision!==undefined&&params.expectedRevision!==priorRevision)throw screenshotError('SCREENSHOT_CONFIGURATION_CHANGED');
    const target=params.target===null?null:screenshotTarget(params.target);
    await params.approve?.(config.defaultTarget,target);
    if(config.defaultOrigin!=='initial'&&Object.hasOwn(config,'defaultTarget')&&
       (config.defaultTarget?screenshotTargetKey(config.defaultTarget):null)===(target?screenshotTargetKey(target):null))return config;
    await selectDefault(target);
    retire=true;
   }else if(method==='settings-options'){
    const {options}=params;
    if(!options||Object.keys(options).some(key=>!['dedup','diagnosticsEnabled'].includes(key)||typeof options[key]!=='boolean'))
     throw screenshotError('SCREENSHOT_RULE_INVALID');
    config={...config,...options};
   }else if(method==='diagnostics'){
    if(typeof params.enabled!=='boolean')throw screenshotError('SCREENSHOT_RULE_INVALID');
    config.diagnosticsEnabled=params.enabled;
   }else if(['initialize-default','save-default','dismiss-default'].includes(method)){
    if(config.defaultHandled)return config;
    retire=method!=='initialize-default';
    const existing=config.rules.some(rule=>rule.name===screenshotDefaultName&&
     (!rule.websites.length||rule.websites.some(site=>site.kind==='all'))&&
     rule.destinations.some(target=>target.bucketName==='redown'&&target.prefix==='screenshots/'));
    if(!existing&&method==='initialize-default'&&(config.revision!==0||config.rules.length))return config;
    if(!existing&&method!=='dismiss-default'){
     const inputs=method==='initialize-default'?[await discoverDefault()]:params.destinations;
     if(method==='initialize-default'&&!inputs[0])return config;
     const rule=validatedRule({ruleId:crypto.randomUUID(),revision:1,name:screenshotDefaultName,
      websites:[{kind:'all'}],destinations:inputs,shortcut:params.shortcut,active:true});
     if(method==='save-default')rule.destinations=await authorizedDestinations(rule.destinations);
     else{
      config.automaticRuleId=rule.ruleId;
      if(config.defaultTarget)rule.destinations=[config.defaultTarget];
     }
     config.rules.unshift(rule);
    }
    config.defaultHandled=true;
   }else if(method==='dedup'){
    if(typeof params.enabled!=='boolean')throw screenshotError('SCREENSHOT_RULE_INVALID');
    config.dedup=params.enabled;
   }else{
    retire=true;
    const index=config.rules.findIndex(rule=>rule.ruleId===params.ruleId),prior=config.rules[index];
    if(params.ruleId&&!prior)throw screenshotError('SCREENSHOT_RULE_NOT_FOUND');
    if(method==='save'){
     if(prior&&prior.revision!==params.expectedRevision)throw screenshotError('SCREENSHOT_RULE_CHANGED');
     const rule=validatedRule({ruleId:prior?.ruleId??crypto.randomUUID(),revision:(prior?.revision??0)+1,
      name:params.name,websites:params.websites,destinations:params.destinations,shortcut:Object.hasOwn(params,'shortcut')?params.shortcut:prior?.shortcut,active:prior?.active??true});
     const previous=new Set(prior?.destinations.map(screenshotTargetKey));
     rule.destinations=await authorizedDestinations(rule.destinations,previous);
     if(prior){
      config.rules[index]=rule;
      if(config.automaticRuleId===prior.ruleId)delete config.automaticRuleId;
     }
     else config.rules.unshift(rule);
    }else if(method==='toggle'&&prior&&typeof params.active==='boolean'){
     if(prior.active===params.active)return config;
     config.rules[index]={...prior,revision:prior.revision+1,active:params.active};
     if(config.automaticRuleId===prior.ruleId)delete config.automaticRuleId;
    }else if(method==='delete'&&prior){
     config.rules.splice(index,1);
     if(config.automaticRuleId===prior.ruleId)delete config.automaticRuleId;
    }
    else throw screenshotError('SCREENSHOT_RULE_INVALID');
   }
   if(retire){
    delete config.screenshotIntro;
    config.defaultOrigin='committed';
   }
   config.revision++;
   await storage.set({[screenshotPreference]:config});
   if(method==='select-default'||method==='intro-transaction'){
    let confirmed;
    try{confirmed=await read();}catch{throw screenshotError('SCREENSHOT_COMMIT_UNCONFIRMED');}
    if(confirmed.revision!==config.revision||JSON.stringify(confirmed.defaultTarget)!==JSON.stringify(config.defaultTarget))
     throw screenshotError('SCREENSHOT_COMMIT_UNCONFIRMED');
    return confirmed;
   }
   return config;
  });
  writes=work;
  return work;
 }
 return {read,change};
}

export function screenshotIds(commandId){
 const operationId=crypto.randomUUID();
 return {commandId,signal:screenshotSignal,signalId:crypto.randomUUID(),captureId:crypto.randomUUID(),operationId,jobId:operationId};
}
export function capturePlan({ids,config,context,oneOff,defaultTarget,automaticDefault=false,automaticRuleTarget,startedAt}){
 const claims=new Map(),matchedRules=[];
 const rules=oneOff?[{active:true,ruleId:null,websites:[],destinations:[oneOff]}]:config.rules;
 const url=ordinaryPage(context.url);
 if(!url)throw screenshotError('SCREENSHOT_PAGE_UNSUPPORTED');
 for(const rule of rules){
  if(!rule.active||rule.shortcut&&rule.shortcut!==ids.commandId||!matchesWebsite(rule.websites,url))continue;
  if(rule.ruleId)matchedRules.push({ruleId:rule.ruleId,name:rule.name});
  const generated=rule.ruleId&&rule.ruleId===config.automaticRuleId;
  const resolved=automaticRuleTarget===undefined?(config.defaultTarget??undefined):automaticRuleTarget;
  const destinations=generated&&resolved!==undefined?(resolved?[resolved]:[]):rule.destinations;
  for(const requested of destinations){
   const automatic=generated&&!config.defaultTarget&&PROVIDERS.some(item=>item.id===requested.provider);
   const target=automatic&&!requested.location?screenshotTarget({...requested,location:redownFolder}):requested;
   const identity=JSON.stringify([screenshotTargetKey(target),config.dedup?null:rule.ruleId]);
   if(!claims.has(identity))claims.set(identity,{target,ruleIds:new Set(),...(automatic?{automatic:true}:{})});
   const contributors=claims.get(identity).ruleIds;
   if(rule.ruleId)contributors.add(rule.ruleId);
  }
 }
 if(!claims.size&&defaultTarget)claims.set(screenshotTargetKey(defaultTarget),{
  target:defaultTarget,ruleIds:new Set(),...(automaticDefault&&PROVIDERS.some(item=>item.id===defaultTarget.provider)?{automatic:true}:{})});
 if(!claims.size)return null;
 const outputs=[...claims.values()].map((intent,index)=>{
  const outputId=ids.captureId+'-'+(index+1);
  return {...intent,ruleIds:[...intent.ruleIds],outputId,key:(intent.target.prefix??'')+screenshotFilename(ids.captureId,outputId)};
 });
 return freeze({schemaVersion:1,...ids,startedAt,context,configurationVersion:oneOff?null:config.revision,
  dedup:config.dedup,matchedRuleIds:matchedRules.map(rule=>rule.ruleId),matchedRules,outputs});
}

export function fallbackLocalScreenshotPlan(plan){
 const {outputId}=plan.outputs[0];
 return freeze({...plan,outputs:[{target:localScreenshotTarget,ruleIds:plan.matchedRuleIds,
  outputId,key:screenshotFilename(plan.captureId,outputId)}]});
}

export function permitsAutomaticDefault(config,ids,context){
 if(config.defaultHandled&&!Object.hasOwn(config,'defaultTarget'))return false;
 const url=ordinaryPage(context.url);
 return !config.rules.some(rule=>!rule.active&&(!rule.shortcut||rule.shortcut===ids.commandId)&&matchesWebsite(rule.websites,url));
}
