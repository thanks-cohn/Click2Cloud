import {freeze,normalizeTarget,targetKey} from '../core/menu-identity.mjs';
import {PROVIDERS} from '../basic/lib/common.js';
import {basicDestinationKey,basicLocations,redownFolder} from '../basic/lib/destinations.js';
import {captureUuid,screenshotFilename} from '../cloudflare/screenshot-wire.mjs';
export {captureUuid};

export const screenshotSignal='screenshot.capture';
export const screenshotCommands=Object.freeze(['screenshot.capture.alt-q','screenshot.capture.ctrl-shift-y']);
export const screenshotPreference='screenshotRulesV1';
export const screenshotRulePageSize=25;
export const screenshotCardLimit=Object.freeze({min:1,default:3,max:4});
export const corruptScreenshotRules=error=>['SCREENSHOT_RULES_UNAVAILABLE','SCREENSHOT_RULE_INVALID',
 'SCREENSHOT_DESTINATION_INVALID','SCREENSHOT_WEBSITE_INVALID'].includes(error?.code);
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
export const unrestrictedScreenshotScope=websites=>!websites.length||websites.some(site=>site.kind==='all');
export function matchesWebsite(websites,url){
 return websites.length===0||websites.some(site=>site.kind==='all'||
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
const defaults=()=>({schemaVersion:1,revision:0,dedup:true,rules:[]});
export const screenshotDefaultName='Default Screenshots';
const legacyDefaultId='b388c118-6e65-42a0-aa52-167423121555';
export const visibleScreenshotRules=config=>config.rules.filter(rule=>rule.ruleId!==config.automaticRuleId);
export function screenshotCardBudget(config){
 const limit=config.activeCardLimit??screenshotCardLimit.default;
 const active=visibleScreenshotRules(config).filter(rule=>rule.active);
 const usage=Object.fromEntries(screenshotCommands.map(id=>[id,active.filter(rule=>!rule.shortcut||rule.shortcut===id).length]));
 return {limit,usage};
}
function checkBudget(config,prior){
 const {limit,usage}=screenshotCardBudget(config);
 const exceeded=screenshotCommands.filter(id=>usage[id]>limit&&(!prior||usage[id]>prior.usage[id]));
 if(exceeded.length)throw Object.assign(screenshotError('SCREENSHOT_CARD_LIMIT_EXCEEDED'),{details:{limit,usage,commands:exceeded}});
}
export const screenshotDefaultCard=config=>config.rules.find(rule=>rule.ruleId===config.defaultRuleId);
export function screenshotRepresentative(config){
 const rule=screenshotDefaultCard(config);
 return rule?{ruleId:rule.ruleId,revision:rule.revision}:null;
}
const defaultRule=(target,ruleId=crypto.randomUUID())=>({
 ruleId,revision:1,name:screenshotDefaultName,active:true,websites:[],destinations:[target]
});
function normalizeLegacyDefault(config, ruleId=legacyDefaultId){
 const {defaultTarget,...current}=config;
 if(Object.hasOwn(config,'defaultTarget')){
  current.configured=true;
  if(defaultTarget&&!current.defaultRuleId){
   if(current.rules.some(rule=>rule.ruleId===ruleId))throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
   current.defaultRuleId=ruleId;
   current.rules=[defaultRule(screenshotTarget(defaultTarget),ruleId),...current.rules];
  }
 }
 return current;
}
export const virginScreenshotDefaults=config=>config.onboardingVirgin===true&&
 !config.configured&&!config.defaultHandled&&!config.rules.length;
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
  manifestFields(manifest,['schemaVersion','rules','dedup','diagnosticsEnabled','defaultHandled','defaultTarget','automaticRule','defaultRule','defaultOrigin','activeCardLimit']);
  const {schemaVersion,rules,dedup=true,diagnosticsEnabled=true,defaultHandled=false,defaultTarget,automaticRule,defaultRule,defaultOrigin,activeCardLimit}=manifest;
  if(activeCardLimit!==undefined&&(!Number.isSafeInteger(activeCardLimit)||activeCardLimit<screenshotCardLimit.min||activeCardLimit>screenshotCardLimit.max))throw screenshotError('SCREENSHOT_MANIFEST_INVALID');
  if(schemaVersion!==1||!Array.isArray(rules)||[dedup,diagnosticsEnabled,defaultHandled].some(value=>typeof value!=='boolean')||
    [automaticRule,defaultRule].some(index=>index!==undefined&&(!Number.isSafeInteger(index)||index<0||index>=rules.length))||
    defaultRule!==undefined&&(defaultRule===automaticRule||Object.hasOwn(manifest,'defaultTarget'))||
    defaultOrigin!==undefined&&(defaultOrigin!=='first-connection'||defaultRule===undefined))
   throw screenshotError('SCREENSHOT_MANIFEST_INVALID');
  const normalized=rules.map(rule=>{
   manifestFields(rule,['name','active','websites','destinations','shortcut']);
   if(Object.hasOwn(rule,'shortcut')&&rule.shortcut!==null&&!screenshotCommands.includes(rule.shortcut))
    throw screenshotError('SCREENSHOT_MANIFEST_INVALID');
   for(const website of rule.websites)manifestFields(website,website?.kind==='all'?['kind']:['kind','value']);
   return validatedRule({...rule,destinations:rule.destinations.map(manifestTarget),ruleId:crypto.randomUUID(),revision:1});
  });
  if(defaultOrigin){
   const destinations=normalized[defaultRule].destinations;
   const target=destinations[0];
   if(destinations.length!==1||target.provider==='local'||(target.provider==='cloudflare'?
     target.bucketName!=='redown'||target.prefix!=='screenshots/':target.location!==redownFolder))
    throw screenshotError('SCREENSHOT_MANIFEST_INVALID');
  }
  return normalizeLegacyDefault({schemaVersion,dedup,diagnosticsEnabled,defaultHandled,rules:normalized,
   ...(defaultTarget!==undefined?{defaultTarget:defaultTarget===null?null:manifestTarget(defaultTarget)}:{}),
   ...(automaticRule!==undefined?{automaticRuleId:normalized[automaticRule].ruleId}:{}),
   ...(defaultRule!==undefined?{defaultRuleId:normalized[defaultRule].ruleId}:{}),
   ...(defaultOrigin?{defaultOrigin}:{}),...(activeCardLimit===undefined?{}:{activeCardLimit})},crypto.randomUUID());
 }catch{throw screenshotError('SCREENSHOT_MANIFEST_INVALID');}
}
export function screenshotManifestJson(config,{bounded=false}={}){
 const target=({connectionId,...portable})=>portable;
 const automaticRule=config.rules.findIndex(rule=>rule.ruleId===config.automaticRuleId);
 const defaultRule=config.rules.findIndex(rule=>rule.ruleId===config.defaultRuleId);
 const manifest={schemaVersion:1,dedup:config.dedup,diagnosticsEnabled:config.diagnosticsEnabled!==false,
  defaultHandled:config.defaultHandled===true,
  ...(config.activeCardLimit===undefined?{}:{activeCardLimit:config.activeCardLimit}),
  ...(defaultRule!==-1?{defaultRule}:{}),
  ...(defaultRule!==-1&&config.defaultOrigin?{defaultOrigin:config.defaultOrigin}:{}),
  ...(automaticRule!==-1?{automaticRule}:{}),
  rules:config.rules.map(({name,active,websites,destinations,shortcut})=>({
   name,active,websites,destinations:destinations.map(target),...(shortcut?{shortcut}:{})
  }))};
 const json=JSON.stringify(manifest)+'\n';
 if(bounded)checkManifestSize(json);
 return json;
}

export function createScreenshotRules({storage,authorizeTarget}){
 let writes=Promise.resolve(),initialization;
 async function readStored(){
  const saved=(await storage.get(screenshotPreference))[screenshotPreference];
  if(saved===undefined)return defaults();
  if(saved?.schemaVersion!==1||!Number.isSafeInteger(saved.revision)||typeof saved.dedup!=='boolean'||!Array.isArray(saved.rules))
   throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
  const rules=saved.rules.map(validatedRule);
  if(new Set(rules.map(rule=>rule.ruleId)).size!==rules.length)throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
  if(saved.activeCardLimit!==undefined&&(!Number.isSafeInteger(saved.activeCardLimit)||saved.activeCardLimit<screenshotCardLimit.min||saved.activeCardLimit>screenshotCardLimit.max))
   throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
  if(saved.defaultRuleId!==undefined&&(!rules.some(rule=>rule.ruleId===saved.defaultRuleId)||saved.defaultRuleId===saved.automaticRuleId))
   throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
  if(saved.onboardingVirgin!==undefined&&saved.onboardingVirgin!==true)
   throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
  return normalizeLegacyDefault({...saved,rules});
 }
 async function read(){
  if(initialization)await initialization.catch(()=>{});
  return readStored();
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
  // Older trusted callers give an immediate command. Take their observation
  // at invocation, before any queued conflicting edit can commit.
  const observed=method==='select-default'?
   (Object.hasOwn(params,'expectedRepresentative')?Promise.resolve({value:params.expectedRepresentative}):
    read().then(config=>({value:screenshotRepresentative(config)}),error=>({error}))):null;
  const work=writes.catch(()=>{}).then(async()=>{
   let config=await readStored();
   const priorBudget=screenshotCardBudget(config);
   if(method==='replace-manifest'){
    if(config.revision!==params.expectedRevision||
       params.expectedSnapshot!==undefined&&params.expectedSnapshot!==(config.snapshot??'legacy'))
     throw screenshotError('SCREENSHOT_CONFIGURATION_CHANGED');
    const replacement=parseScreenshotManifest(params.json);
    // Account scope and confirmation are checked inside the same write queue.
    const activeCardLimit=replacement.activeCardLimit??config.activeCardLimit;
    const incoming=activeCardLimit===undefined?replacement:{...replacement,activeCardLimit};
    checkBudget(incoming);
    await params.approve(config,incoming);
    const comparable=value=>screenshotManifestJson({...value,activeCardLimit:screenshotCardBudget(value).limit});
    if(comparable(config)===comparable(incoming)){
     if(config.configured)return config;
     config.configured=true;
     delete config.pendingDefault;
     delete config.onboardingVirgin;
    }else{
     config={...incoming,configured:true,revision:config.revision};
    }
   }else if(method==='initialize-virgin'){
    if(config.revision!==0||config.configured||config.rules.length)return config;
    config.onboardingVirgin=true;
   }else if(method==='prove-default'){
    if(!virginScreenshotDefaults(config))return config;
    const target=screenshotTarget(params.target);
    if(target.provider==='local'||(target.provider==='cloudflare'?
     target.bucketName!=='redown'||target.prefix!=='screenshots/':target.location!==redownFolder))
     throw screenshotError('SCREENSHOT_TARGET_INVALID');
    const current=await params.current();
    if(!current||typeof current==='function'&&!current())return config;
    const rule=defaultRule(target);
    config.rules.unshift(rule);
    config.defaultRuleId=rule.ruleId;
    config.defaultOrigin='first-connection';
    config.configured=true;
    delete config.onboardingVirgin;
    delete config.pendingDefault;
   }else if(method==='select-default'){
    if(params.target===null)throw screenshotError('SCREENSHOT_AUTOMATIC_REQUIRES_DECISION');
    const {value:expected,error}=await observed;
    if(error)throw error;
    const actual=screenshotRepresentative(config);
    if(expected===undefined||expected?.ruleId!==actual?.ruleId||expected?.revision!==actual?.revision||
       (expected===null)!==(actual===null))throw screenshotError('SCREENSHOT_RULE_CHANGED');
    const prior=screenshotDefaultCard(config);
    if(prior?.destinations.length>1)throw screenshotError('SCREENSHOT_DEFAULT_MULTIPLE_TARGETS');
    const target=screenshotTarget(params.target);
    const destination=prior?.destinations.some(item=>screenshotTargetKey(item)===screenshotTargetKey(target))?
     target:await authorizeAssignment(target);
    if(prior){
     config.rules[config.rules.indexOf(prior)]={...prior,revision:prior.revision+1,destinations:[destination]};
    }else{
     const rule=defaultRule(destination);
     config.rules.unshift(rule);
     config.defaultRuleId=rule.ruleId;
    }
    delete config.defaultOrigin;
   }else if(method==='set-card-limit'){
    const {limit}=params;
    if(!Number.isSafeInteger(limit)||limit<screenshotCardLimit.min||limit>screenshotCardLimit.max)
     throw screenshotError('SCREENSHOT_CARD_LIMIT_INVALID');
    config.activeCardLimit=limit;
    checkBudget(config);
   }else if(method==='diagnostics'||method==='dedup'){
    if(typeof params.enabled!=='boolean')throw screenshotError('SCREENSHOT_RULE_INVALID');
    config[method==='diagnostics'?'diagnosticsEnabled':'dedup']=params.enabled;
   }else{
    const index=config.rules.findIndex(rule=>rule.ruleId===params.ruleId),prior=config.rules[index];
    if(params.ruleId&&(!prior||prior.ruleId===config.automaticRuleId))throw screenshotError('SCREENSHOT_RULE_NOT_FOUND');
    if(prior&&(method==='save'||params.expectedRevision!==undefined)&&params.expectedRevision!==prior.revision)throw screenshotError('SCREENSHOT_RULE_CHANGED');
    if(method==='save'){
     const rule=validatedRule({ruleId:prior?.ruleId??crypto.randomUUID(),revision:(prior?.revision??0)+1,
      name:params.name,websites:params.websites,destinations:params.destinations,shortcut:Object.hasOwn(params,'shortcut')?params.shortcut:prior?.shortcut,active:prior?.active??true});
     const previous=new Set(prior?.destinations.map(screenshotTargetKey));
     rule.destinations=await authorizedDestinations(rule.destinations,previous);
     if(prior){
      config.rules[index]=rule;
      if(prior.ruleId===config.defaultRuleId&&rule.destinations.map(screenshotTargetKey).join('\n')!==prior.destinations.map(screenshotTargetKey).join('\n'))
       delete config.defaultOrigin;
     }else config.rules.unshift(rule);
    }else if(method==='toggle'&&prior&&typeof params.active==='boolean'){
     config.rules[index]={...prior,revision:prior.revision+1,active:params.active};
    }else if(method==='delete'&&prior){
     config.rules.splice(index,1);
     if(config.defaultRuleId===prior.ruleId){delete config.defaultRuleId;delete config.defaultOrigin;}
    }else throw screenshotError('SCREENSHOT_RULE_INVALID');
   }
   checkBudget(config,priorBudget);
   if(['save','toggle','delete','select-default','dedup','set-card-limit','diagnostics'].includes(method)){
    config.configured=true;
    delete config.pendingDefault;
    delete config.onboardingVirgin;
   }
   config.revision++;
   config.snapshot=crypto.randomUUID();
   await storage.set({[screenshotPreference]:config});
   return config;
  });
  writes=work;
  return work;
 }
 // Serialize with normal rules writes. An expired attempt never initiates
 // a delayed Chrome Storage write, even if queued behind an authorization.
 function restoreLocalManifest(json,signal){
  const work=writes.catch(()=>{}).then(async()=>{
   signal.throwIfAborted();
   const baseline={...parseScreenshotManifest(json),configured:true};
   let existing;
   try{existing=await read();}catch(error){
    if(!corruptScreenshotRules(error))throw error;
   }
   signal.throwIfAborted();
   const existingDefault=existing&&screenshotDefaultCard(existing);
   if(existing?.configured&&!existing.pendingDefault&&existingDefault?.active&&!existingDefault.shortcut&&
    (!existingDefault.websites.length||existingDefault.websites.some(site=>site.kind==='all'))&&
    existing.rules.every(rule=>rule.destinations.every(target=>target.provider==='local')))return existing;
   const next={...baseline,revision:(existing?.revision??0)+1,snapshot:crypto.randomUUID(),
    ...(existing?{dedup:existing.dedup,diagnosticsEnabled:existing.diagnosticsEnabled??true}:{}),
    ...(existing?.activeCardLimit!==undefined?{activeCardLimit:existing.activeCardLimit}:{})};
   checkBudget(next);
   await storage.set({[screenshotPreference]:next});
   signal.throwIfAborted();
   const actual=await read();
   if(actual.revision!==next.revision||screenshotManifestJson(actual)!==screenshotManifestJson(next))
    throw screenshotError('SCREENSHOT_RULES_UNAVAILABLE');
   return actual;
  });
  writes=work;
  return work;
 }
 async function validateManifest(incoming){
  const config=await read();
  const prospective={...incoming,activeCardLimit:incoming.activeCardLimit??config.activeCardLimit};
  checkBudget(prospective);
  return {revision:config.revision,snapshot:config.snapshot??'legacy',cardBudget:screenshotCardBudget(prospective)};
 }
 function initializeVirgin(){
  return initialization??=change('initialize-virgin');
 }
 return {read,change,validateManifest,restoreLocalManifest,initializeVirgin};
}

export function screenshotIds(commandId){
 const operationId=crypto.randomUUID();
 return {commandId,signal:screenshotSignal,signalId:crypto.randomUUID(),captureId:crypto.randomUUID(),operationId,jobId:operationId};
}
export function capturePlan({ids,config,context,oneOff,startedAt}){
 const claims=new Map(),matchedRules=[];
 const implicit=oneOff??(virginScreenshotDefaults(config)?localScreenshotTarget:null);
 const rules=implicit?[{active:true,ruleId:null,websites:[],destinations:[implicit]}]:visibleScreenshotRules(config);
 const url=ordinaryPage(context.url);
 if(!url)throw screenshotError('SCREENSHOT_PAGE_UNSUPPORTED');
 for(const rule of rules){
  if(!rule.active||rule.shortcut&&rule.shortcut!==ids.commandId||!matchesWebsite(rule.websites,url))continue;
  if(rule.ruleId)matchedRules.push({ruleId:rule.ruleId,name:rule.name});
  for(const target of rule.destinations){
   const identity=JSON.stringify([screenshotTargetKey(target),config.dedup?null:rule.ruleId]);
   if(!claims.has(identity))claims.set(identity,{target,ruleIds:new Set()});
   const contributors=claims.get(identity).ruleIds;
   if(rule.ruleId)contributors.add(rule.ruleId);
  }
 }
 if(!claims.size)return null;
 const outputs=[...claims.values()].map((intent,index)=>{
  const outputId=ids.captureId+'-'+(index+1);
  return {...intent,ruleIds:[...intent.ruleIds],outputId,key:(intent.target.prefix??'')+screenshotFilename(ids.captureId,outputId)};
 });
 return freeze({schemaVersion:1,...ids,startedAt,context,configurationVersion:oneOff?null:config.revision,
  dedup:config.dedup,matchedRuleIds:matchedRules.map(rule=>rule.ruleId),matchedRules,outputs});
}
