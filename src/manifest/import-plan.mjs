import {normalizeTarget,targetKey,scopeKey,stableId} from '../core/menu-identity.mjs';
import {validateProduct} from '../api/config.mjs';
import {manifestError,completeShortcutsManifestKind} from './schema.mjs';
import {screenshotTarget} from '../screenshot/rules.mjs';
import {normalizeChord,shortcutConflict,resolveShortcutState} from '../api/shortcuts.mjs';
export function manifestTargets(m,mapping={}){
 const b=new Map(m.bindings.map(b=>[b.slot,b]));
 const resolve=t=>{const slot=b.get(t.slot),mapped=mapping[t.slot];return normalizeTarget({provider:slot.provider,accountId:mapped?.accountId??slot.accountHint,connectionId:mapped?.connectionId??slot.connectionHint,bucketName:slot.bucketName,prefix:t.prefix});};
 return {simple:m.simple.map(r=>({...r,target:resolve(r.target)})),nested:m.narrow.map(r=>({...r,target:resolve(r.target)})),depth:m.depth.map(r=>({...r,target:resolve(r.target)})),defaultTarget:m.preferences.defaultTarget?resolve(m.preferences.defaultTarget):null};
}
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const signature=r=>JSON.stringify(canonical(Object.fromEntries(['target','label','hidden','quick','order','levels','visibilityMode','maxDepth'].filter(k=>r[k]!==undefined).map(k=>[k,r[k]]))));
// A scoped import writer, not an exception in commitConfigChange's discovery gate.
// Replacement selects exact local presentation IDs; no full-menu destructive reset.
export function buildImportCandidate(state,m,mapping,ready,{policy='skip-identical',replaceIds=[],applyPreferences=false}={}){
 const next=structuredClone({product:state.product,configs:state.configs}),wanted=manifestTargets(m,mapping),changes={added:0,skipped:0,replaced:0,pending:0},activated=[];
 const eligible=t=>ready.has(targetKey(t));
 if(!['skip-identical','add-alongside','replace-selected'].includes(policy))manifestError('MANIFEST_INVALID_POLICY');
 if(replaceIds.length&&policy!=='replace-selected')manifestError('MANIFEST_INVALID_POLICY');
 const remaining=new Set(replaceIds),replacedTargets=new Set();
 for(const mode of ['simple','nested','depth']){
  const key=mode==='depth'?'scopes':'destinations',all=next.configs[mode][key],used=new Set();
  for(const r of wanted[mode]){
   if(!eligible(r.target)){changes.pending++;continue;}
   const origin=mode==='depth'?scopeKey(r.target):r.id;
   const id=stableId('import-presentation',JSON.stringify([mode,origin,scopeKey(r.target)]));
   const same=all.find(x=>!used.has(x)&&(mode==='depth'?scopeKey(x.target)===scopeKey(r.target):x.id===id||stableId('portable-route',mode+':'+x.id)===r.id||signature(x)===signature(r)));
   if(same)used.add(same);
   // Simple has one physical route by domain contract; never overwrite its label.
   const physical=mode==='simple'&&all.find(x=>targetKey(x.target)===targetKey(r.target));
   const selected=mode!=='depth'&&policy==='replace-selected'&&all.find(x=>remaining.has(x.id)&&targetKey(x.target)===targetKey(r.target));
   if(selected){const i=all.indexOf(selected);remaining.delete(selected.id);replacedTargets.add(targetKey(selected.target));all[i]={...r,id:selected.id};changes.replaced++;}
   else if(same&&(policy!=='add-alongside'||same.id===id)||physical){changes.skipped++;}
   else {const added=mode==='depth'?r:{...r,id};all.push(added);used.add(added);changes.added++;}
   activated.push(r.target);
  }
 }
 if(remaining.size)manifestError('MANIFEST_REPLACEMENT_UNMATCHED');
 const empty=!state.product.defaultTarget&&!Object.values(state.configs).some(c=>(c.destinations??c.scopes).length);
 if(empty||applyPreferences){next.product.show=structuredClone(m.preferences.show);next.product.providerVisibility=structuredClone(m.preferences.providerVisibility);next.product.placement=structuredClone(m.preferences.placement);}
 if(!next.product.defaultTarget&&wanted.defaultTarget&&eligible(wanted.defaultTarget))next.product.defaultTarget=wanted.defaultTarget;
 // Keep the existing Default and its Quick exclusion even when adding imports.
 if(next.product.defaultTarget)for(const c of Object.values(next.configs))for(const r of c.destinations??[])if(targetKey(r.target)===targetKey(next.product.defaultTarget))r.quick=false;
 next.product.menuCustomized=true;
 return {configuration:validateProduct(next),changes,activated};
}

export function mapConfigurationTargets(manifest,mapping=[]){
 const records=new Map();
 const reference=(provider,accountId,rootId)=>JSON.stringify([provider,accountId,rootId??null]);
 for(const row of mapping){
  const key=reference(row.provider,row.fromAccountId,row.fromRootId);
  if(records.has(key))manifestError('MANIFEST_MAPPING_INVALID');
  records.set(key,row);
 }
 const used=new Set();
 const rules=manifest.screenshots.rules.map(rule=>({...rule,destinations:rule.destinations.map(target=>{
  const key=reference(target.provider,target.accountId,target.rootId),map=records.get(key);
  if(!map)return target;
  used.add(key);
  return screenshotTarget({...target,accountId:map.accountId,...(target.provider==='cloudflare'?
   {connectionId:'cloudflare:'+map.accountId}:{rootId:map.rootId})});
 })}));
 if(used.size!==records.size)manifestError('MANIFEST_MAPPING_INVALID');
 return {...manifest,screenshots:{...manifest.screenshots,rules}};
}

export function buildConfigurationCandidate(current,manifest,commands,{policy='merge',chromeBindings=new Map()}={}){
 const prior=current.screenshots,complete=manifest.kind===completeShortcutsManifestKind;
 const rules=new Map((policy==='replace'?[]:prior.rules).map(rule=>[rule.ruleId,rule]));
 const original=new Map(prior.rules.map(rule=>[rule.ruleId,rule]));
 const ruleContent=rule=>JSON.stringify(canonical({...rule,revision:0}));
 for(const item of manifest.screenshots.rules){
  const last=original.get(item.ruleId);
  rules.set(item.ruleId,last&&ruleContent(item)===ruleContent(last)?last:
   {...item,revision:last?Math.max(last.revision+1,item.revision):item.revision});
 }
 const screenshots={...prior,rules:[...rules.values()],dedup:manifest.screenshots.dedup,
  defaultHandled:policy==='replace'?manifest.screenshots.defaultHandled:!!prior.defaultHandled||manifest.screenshots.defaultHandled};
 const screenshotChanged=JSON.stringify(canonical({...screenshots,defaultHandled:!!screenshots.defaultHandled}))!==
  JSON.stringify(canonical({...prior,defaultHandled:!!prior.defaultHandled}));
 if(screenshotChanged)screenshots.revision++;
 const shortcuts=structuredClone(current.shortcuts), inactive=[];
 if(complete){
  if(policy==='replace'){shortcuts.overrides={};shortcuts.requestedChrome={};shortcuts.dormantLocal={};}
  const byId=new Map(commands.map(item=>[item.commandId,item]));
  for(const binding of manifest.shortcuts.local){
   const {commandId,context,requested}=binding,command=byId.get(commandId);
   const effective=resolveShortcutState(commands,shortcuts).bindings;
   const chord=normalizeChord(requested);
   const reason=!command?'SHORTCUT_COMMAND_UNKNOWN':command.context!==context?'SHORTCUT_CONTEXT_UNSUPPORTED':
    requested!==null&&!chord?'SHORTCUT_INVALID_OR_RESERVED':chord&&commands.some(other=>
     other.commandId!==commandId&&effective[other.commandId]===chord&&shortcutConflict(command,other))?'SHORTCUT_COLLISION':null;
   if(reason){
    shortcuts.dormantLocal[commandId]=binding;
    if(policy==='replace'&&Object.hasOwn(current.shortcuts.overrides,commandId))
     shortcuts.overrides[commandId]=current.shortcuts.overrides[commandId];
    inactive.push({commandId,reason});
   }else{
    delete shortcuts.dormantLocal[commandId];
    if(command.defaultChord===requested)delete shortcuts.overrides[commandId];
    else shortcuts.overrides[commandId]=requested;
   }
  }
  for(const {commandId,requested} of manifest.shortcuts.chrome){
   if(chromeBindings.has(commandId)&&requested===chromeBindings.get(commandId))delete shortcuts.requestedChrome[commandId];
   else shortcuts.requestedChrome[commandId]=requested;
  }
 }
 const shortcutsChanged=complete&&JSON.stringify(canonical(shortcuts))!==JSON.stringify(canonical(current.shortcuts));
 if(shortcutsChanged)shortcuts.revision++;
 return {screenshots,shortcuts,screenshotChanged,shortcutsChanged,inactive};
}
