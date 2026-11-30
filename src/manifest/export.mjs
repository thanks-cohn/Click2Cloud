import {BUILD_INFO} from '../build-info.mjs';
import {validateProduct} from '../api/config.mjs';
import {scopeKey,stableId} from '../core/menu-identity.mjs';
import {validateManifest,parseConfigurationManifest,manifestError,completeShortcutsManifestKind} from './schema.mjs';
import {safeUrl} from '../basic/lib/common.js';
// Explicit allowlist: CURRENT provenance, revisions, native IDs, credentials,
// setup approvals, remote listings, source URLs and recorder data never enter JSON.
export function exportMenuManifest(state,version=BUILD_INFO.extensionVersion){
 const {product:p,configs}=validateProduct({product:state.product,configs:state.configs}),bindings=[],slots=new Map();
 const target=t=>{const key=scopeKey(t);if(!slots.has(key)){const slot='bucket-'+(bindings.length+1);slots.set(key,slot);bindings.push({slot,provider:t.provider,accountHint:t.accountId,connectionHint:t.connectionId,bucketName:t.bucketName});}return {slot:slots.get(key),prefix:t.prefix};};
 const routes=mode=>configs[mode].destinations.map(r=>({...Object.fromEntries(['label','hidden','quick','order','levels','visibilityMode'].filter(k=>r[k]!==undefined).map(k=>[k,structuredClone(r[k])])),id:stableId('portable-route',mode+':'+r.id),target:target(r.target)}));
 const simple=routes('simple'),narrow=routes('nested'),depth=configs.depth.scopes.map(r=>({...r,target:target(r.target)}));
 const preferences={show:structuredClone(p.show),providerVisibility:structuredClone(p.providerVisibility),placement:structuredClone(p.placement),defaultTarget:p.defaultTarget?target(p.defaultTarget):null};
 return validateManifest({kind:'click2cloud.menu-manifest',schemaVersion:1,purpose:'personal-restore',exportedProductVersion:version,bindings,simple,narrow,depth,preferences});
}

export function exportConfigurationManifest({kind,screenshots,shortcutState,commands,chromeBindings,version=BUILD_INFO.extensionVersion}){
 const {schemaVersion,revision,dedup,defaultHandled,rules}=screenshots;
 const manifest={kind,schemaVersion:1,exportedProductVersion:version,
  screenshots:{schemaVersion,revision,dedup,defaultHandled:Boolean(defaultHandled),rules:structuredClone(rules)}};
 for(const rule of rules)for(const site of rule.websites){
  if(site.kind==='url'&&safeUrl(site.value)!==site.value)
   manifestError('MANIFEST_PRIVATE_WEBSITE_UNEXPORTABLE');
 }
 if(kind===completeShortcutsManifestKind){
  const metadata=new Map(commands.map(item=>[item.commandId,item]));
  const ids=new Set([...metadata.keys(),...Object.keys(shortcutState.overrides),...Object.keys(shortcutState.dormantLocal)]);
  const chromeIds=new Set([...chromeBindings.keys(),...Object.keys(shortcutState.requestedChrome)]);
  manifest.shortcuts={schemaVersion:1,revision:shortcutState.revision,local:[...ids].sort().map(commandId=>
   shortcutState.dormantLocal[commandId]??{commandId,context:metadata.get(commandId)?.context??'unsupported',
    requested:Object.hasOwn(shortcutState.overrides,commandId)?shortcutState.overrides[commandId]:metadata.get(commandId)?.defaultChord??null}),
   chrome:[...chromeIds].sort().map(commandId=>({commandId,
    requested:Object.hasOwn(shortcutState.requestedChrome,commandId)?shortcutState.requestedChrome[commandId]:chromeBindings.get(commandId)??null,
    effective:chromeBindings.get(commandId)??null}))};
 }
 return parseConfigurationManifest(JSON.stringify(manifest));
}
