import {parseManifest,manifestCounts,manifestError,parseConfigurationManifest,configurationManifestKinds,
 completeShortcutsManifestKind} from './schema.mjs';
import {screenshotConfiguration,screenshotPreference,screenshotTargetKey} from '../screenshot/rules.mjs';
import {shortcutRecord,shortcutStorageKey} from '../api/shortcuts.mjs';
import {wait} from '../../right2cloud-module/src/common.mjs';
import {exportMenuManifest,exportConfigurationManifest} from './export.mjs';
import {manifestTargets,buildImportCandidate,mapConfigurationTargets,buildConfigurationCandidate} from './import-plan.mjs';
import {targetKey,ancestors,scopeKey} from '../core/menu-identity.mjs';
import {digest} from '../cloudflare/wire.mjs';
const copy=structuredClone;
const fail=manifestError;
// Private, separate durable draft. Never recovery authority or live menu state.
export function createManifestStore({load=async()=>(await chrome.storage.local.get('menuManifestState')).menuManifestState,save=value=>chrome.storage.local.set({menuManifestState:value})}={}){
 return {read:async()=>copy(await load()??{draft:null,undo:null}),write:async value=>save(copy(value))};
}
export function createManifestService({current,readCurrent,store,locations,oauth,authorize,confirm,applyCurrent,version,configuration}){
 const config=configuration&&configurationManifestService({...configuration,locations,store,version,authorize,confirm});
 const read=readCurrent??(()=>current.read());
 const get=async(id)=>{const saved=await store.read();if(!saved.draft||saved.draft.id!==id)fail('MANIFEST_DRAFT_CHANGED');return saved;};
 const allTargets=w=>[...new Map([...w.simple,...w.nested,...w.depth,...(w.defaultTarget?[{target:w.defaultTarget}]:[])].map(r=>[targetKey(r.target),r.target])).values()];
 const authorized=async(actor,method,params,bindings)=>{if(await authorize({actor,method,params,scope:method==='provisionMenuManifest'?'provision':'configure',bindings})!==true)fail('PERMISSION_DENIED');};
 const publicDraft=d=>d?copy({id:d.id,manifest:d.manifest,mapping:d.mapping,counts:manifestCounts(d.manifest),options:d.options,preview:d.preview??null,progress:d.progress??[],pending:d.pending??null,creationApproved:!!d.approvedPlan}):null;
 async function inspect(saved,{mapping,options}={},actor){
  const d=saved.draft,m=d.manifest;await authorized(actor,'inspectManifestBindings',{},allTargets(manifestTargets(m,d.mapping)));
  if(mapping){const slots=new Set(m.bindings.map(b=>b.slot));if(Object.keys(mapping).some(k=>!slots.has(k)))fail('MANIFEST_MAPPING_INVALID');d.mapping=copy(mapping);}
  if(options)d.options=copy(options);
  const wanted=manifestTargets(m,d.mapping),targets=allTargets(wanted);
  await authorized(actor,'inspectManifestBindings',{},targets);
  const results=await locations.inspect(targets),ancestorsWanted=[...new Map(wanted.nested.filter(r=>!r.hidden).flatMap(r=>['',...ancestors(r.target.prefix)].map(prefix=>({...r.target,prefix}))).map(t=>[targetKey(t),t])).values()].filter(t=>!targets.some(x=>targetKey(x)===targetKey(t)));
  const ancestorResults=await locations.inspect(ancestorsWanted);
  const plan=await locations.plan(targets,results,d.preview?.creationPlan??d.approvedPlan??[]);
  let state,currentError,candidate;try{state=await read();candidate=buildImportCandidate(state,m,d.mapping,new Set(results.filter(r=>r.ready).map(r=>targetKey(r.target))),d.options);}catch(e){currentError=e.code??'CONFIGURATION_UNAVAILABLE';}
  const token=crypto.randomUUID();
  d.preview={token,expectedRevision:state?.product.revision??null,currentError,results,ancestors:ancestorResults,creationPlan:plan,ready:results.filter(r=>r.ready).length,total:targets.length,changes:candidate?.changes??null,existing:state?{simple:state.configs.simple.destinations.length,narrow:state.configs.nested.destinations.length,depth:state.configs.depth.scopes.length,entries:Object.entries(state.configs).flatMap(([mode,c])=>(c.destinations??[]).map(r=>({mode,id:r.id,label:r.label??r.target.prefix??r.target.bucketName,target:r.target}))),defaultTarget:state.product.defaultTarget,show:state.product.show,providerVisibility:state.product.providerVisibility}:null};
  await store.write(saved);return publicDraft(d);
 }
 async function invoke(method,params,actor){
  if(configurationManifestMethods.includes(method)){
   if(!config)fail('MANIFEST_CONFIGURATION_UNAVAILABLE');
   return config.invoke(method,params,actor);
  }
  if(method==='exportMenuManifest'){const state=await read();await authorized(actor,method,params,state);return {manifest:exportMenuManifest(state,version)};}
  if(method==='getMenuManifestDraft'){const s=await store.read();await authorized(actor,method,params,{draft:s.draft?allTargets(manifestTargets(s.draft.manifest,s.draft.mapping)):null,undo:s.undo?.configuration});return {draft:publicDraft(s.draft),undoAvailable:!!s.undo};}
  if(method==='previewMenuManifest'){
   const manifest=parseManifest(params.json),saved=await store.read();await authorized(actor,method,params,allTargets(manifestTargets(manifest)));
   if(saved.draft)fail('MANIFEST_DRAFT_EXISTS');
   saved.draft={id:crypto.randomUUID(),manifest,mapping:{},options:{policy:'skip-identical',replaceIds:[],applyPreferences:false},preview:null};await store.write(saved);
   return publicDraft(saved.draft);
  }
  if(method==='discardMenuManifest'){
   const s=await get(params.draftId);await authorized(actor,method,params,allTargets(manifestTargets(s.draft.manifest,s.draft.mapping)));s.draft=null;await store.write(s);return {discarded:true};
  }
  if(method==='inspectManifestBindings')return inspect(await get(params.draftId),params,actor);
  if(method==='undoMenuManifest'){
   const s=await store.read(),u=s.undo;if(!u)fail('MANIFEST_UNDO_UNAVAILABLE');
   const state=await read();if(!await current.findRetry(u.idempotencyKey)||params.expectedRevision!==state.product.revision||state.product.revision!==u.after)fail('REVISION_CONFLICT');
   await authorized(actor,method,params,{prior:state,restored:u.configuration});
   if(await confirm({actor,method,params})!==true)fail('CONFIRMATION_REQUIRED');
   const configs=Object.fromEntries(Object.entries(u.configuration.configs).map(([k,v])=>[k,{...v,revision:state.configs[k].revision}]));
   const receipt=await current.commitProduct({product:{...u.configuration.product,revision:state.product.revision},configs,expectedRevision:state.product.revision,idempotencyKey:actor+':manifest-undo:'+params.idempotencyKey,fingerprint:JSON.stringify(params)});
   s.undo=null;await store.write(s);return {configuration:await read(),receipt,native:await applyCurrent({refreshDepth:true,refreshDepthReadiness:true,depthBudget:{maxRequests:256,maxFolders:4096}})};
  }
  if(method==='commitMenuManifest'){const replay=await current.findRetry(actor+':manifest:'+params.idempotencyKey);if(replay){if(replay.fingerprint!==await digest(params))fail('IDEMPOTENCY_CONFLICT');const configuration=await read();await authorized(actor,method,params,configuration);return {configuration,receipt:{...replay,replayed:true},native:{state:'partial',code:'RECONCILE_NATIVE_MENU'}};}}
  const saved=await get(params.draftId),d=saved.draft,p=d.preview;
  if(!p||params.previewToken!==p.token)fail('MANIFEST_PREVIEW_CHANGED');
  if(p.currentError)fail(p.currentError);
  const state=await read();if(params.expectedRevision!==state.product.revision||p.expectedRevision!==state.product.revision)fail('REVISION_CONFLICT');
  const wanted=manifestTargets(d.manifest,d.mapping),targets=allTargets(wanted);
  await authorized(actor,method,params,{targets,prior:state,original:allTargets(manifestTargets(d.manifest))});
  if(method==='provisionMenuManifest'){
   let plan=p.creationPlan;if(!plan.length)fail('MANIFEST_NO_FEASIBLE_CREATIONS');
   // The single informed GUI Yes (or host-owned agent approval) consumes this
   // exact preview. No per-resource or second setup confirmation is invoked.
   if(d.approvedPlan){if(!plan.every(a=>d.approvedPlan.some(b=>targetKey(a.target)===targetKey(b.target)&&a.workerName===b.workerName&&a.prefixScope===b.prefixScope&&JSON.stringify(a.prefixes)===JSON.stringify(b.prefixes))))fail('MANIFEST_CREATION_PLAN_CHANGED');plan=d.approvedPlan;}
   else if(await confirm({actor,method,params,bindings:plan})!==true)fail('CONFIRMATION_REQUIRED');
   const planId=await digest(plan);
   d.approvedPlan=copy(plan);d.planId=planId;p.token=null;await store.write(saved);
   const stillAuthorized=async()=>{const now=await get(d.id),live=await read();return live.product.revision===state.product.revision&&now.draft.planId===planId&&await authorize({actor,scope:'provision',method,params,bindings:{targets,plan}})===true;};
   d.progress=[];
   for(const action of plan){
    let result;try{if(!await stillAuthorized())fail('AUTHORIZATION_REVOKED');result=await locations.create(action,planId,{stillAuthorized});}catch(e){result={state:'blocked',code:e.code??'MANIFEST_CREATION_FAILED',target:action.target};}
    d.progress.push(result);await store.write(saved);
   }
   const refreshed=await inspect(saved,{},actor);
   return {draft:refreshed,creationResults:copy(d.progress),complete:refreshed.preview.ready===refreshed.preview.total,activation:'APPLY_REQUIRED'};
  }
  if(method!=='commitMenuManifest')fail('VERSION_OR_METHOD_UNSUPPORTED');
  const fingerprint=await digest(params);
  const retry=await current.findRetry(actor+':manifest:'+params.idempotencyKey);
  if(retry){if(retry.fingerprint!==fingerprint)fail('IDEMPOTENCY_CONFLICT');return {configuration:state,receipt:{...retry,replayed:true},native:{state:'partial',code:'RECONCILE_NATIVE_MENU'}};}
  // Fresh identity, bucket access and exact scoped capability for each route.
  const fresh=await locations.inspect(targets),ready=new Set(fresh.filter(r=>r.ready).map(r=>targetKey(r.target)));
  if(!params.partial&&ready.size!==targets.length)fail('MANIFEST_LOCATIONS_NOT_READY');
  if(params.partial&&ready.size===0)fail('MANIFEST_NO_READY_LOCATIONS');
  const candidate=buildImportCandidate(state,d.manifest,d.mapping,ready,d.options);
  await authorized(actor,method,params,{...candidate.configuration,prior:state});
  if((candidate.changes.replaced||d.options.applyPreferences)&&await confirm({actor,method,params,bindings:candidate.changes})!==true)fail('CONFIRMATION_REQUIRED');
  // Write a private preimage before Apply. A failed commit leaves an inert
  // checkpoint; its after revision and durable retry receipt fence Undo.
  saved.undo={configuration:{product:state.product,configs:state.configs},after:state.product.revision+1,idempotencyKey:actor+':manifest:'+params.idempotencyKey,fingerprint};await store.write(saved);
  const receipt=await current.commitProduct({...candidate.configuration,expectedRevision:params.expectedRevision,idempotencyKey:actor+':manifest:'+params.idempotencyKey,fingerprint});
  // CURRENT and the receipt win if the following optional draft write is lost.
  d.pending=fresh.filter(r=>!r.ready).map(r=>r.target);d.lastReceipt=receipt;d.preview.token=null;
  if(!d.pending.length)saved.draft=null;
  let draftSaved=true;try{await store.write(saved);}catch{draftSaved=false;}
  const native=await applyCurrent({refreshTargets:candidate.activated,refreshDepth:true,refreshDepthReadiness:true,depthBudget:{maxRequests:256,maxFolders:4096}});
  return {configuration:await read(),receipt,native,changes:candidate.changes,pending:d.pending,draftSaved,remoteSave:'NOT_VERIFIED'};
 }
 let writes=Promise.resolve();
 return Object.freeze({invoke(method,params,actor){
  if(['exportMenuManifest','exportConfigurationManifest','validateConfigurationManifest'].includes(method))return invoke(method,params,actor);
  const next=writes.then(()=>invoke(method,params,actor));
  writes=next.catch(()=>{});
  return next;
 }});
}

export const configurationManifestMethods=Object.freeze([
 'exportConfigurationManifest','validateConfigurationManifest','previewConfigurationManifest',
 'applyConfigurationManifest','discardConfigurationManifest',
]);

function configurationManifestService({storage,shortcuts,chromeBindings,basicDestinations,locations,store,version,authorize,confirm}){
 const keys=[screenshotPreference,shortcutStorageKey];
 const read=async()=>{
  const values=await storage.get(keys);
  return {screenshots:screenshotConfiguration(values[screenshotPreference]),shortcuts:shortcutRecord(values[shortcutStorageKey])};
 };
 const revisions=state=>[state.screenshots.revision,state.shortcuts.revision];
 const same=(left,right)=>JSON.stringify(left)===JSON.stringify(right);
 const targetList=manifest=>[...new Map(manifest.screenshots.rules.flatMap(rule=>rule.destinations)
  .map(target=>[screenshotTargetKey(target),target])).values()];
 const affected=(state,manifest,policy)=>{
  const incoming=new Set(manifest.screenshots.rules.map(rule=>rule.ruleId));
  return [...targetList(manifest),...state.screenshots.rules.filter(rule=>policy==='replace'||incoming.has(rule.ruleId))
   .flatMap(rule=>rule.destinations)];
 };
 async function authorized(actor,method,params,bindings,scope='configure'){
  if(await authorize({actor,method,params,bindings,scope})!==true)fail('PERMISSION_DENIED');
 }
 async function bounded(read,fallback){
  const signal=AbortSignal.timeout(5_000);
  try{return await wait(Promise.resolve().then(read),signal);}catch{return fallback;}
 }
 async function inspect(manifest){
  const targets=targetList(manifest),r2=targets.filter(target=>target.provider==='cloudflare');
  const basic=targets.filter(target=>target.provider!=='cloudflare');
  const [r2Results,providers,commands]=await Promise.all([
   r2.length?bounded(()=>locations.inspect(r2),[]):[],
   basic.length?Promise.all([...new Set(basic.map(target=>target.provider))]
    .map(provider=>bounded(()=>basicDestinations(provider),[]))).then(results=>results.flat()):[],
   bounded(chromeBindings,new Map()),
  ]);
  const r2States=new Map(r2Results.map(row=>[screenshotTargetKey(row.target),row]));
  const byProvider=new Map(providers.map(provider=>[provider.provider,provider]));
  const details=new Map(basic.map(target=>{
   const provider=byProvider.get(target.provider);
   const ready=provider?.accounts.some(account=>account.accountId===target.accountId&&account.rootId===target.rootId)===true;
   return [screenshotTargetKey(target),{target,ready,state:ready?'READY':provider?.reason==='READY'?'ACCOUNT_UNRESOLVED':provider?.reason??'LOCATION_CHECK_UNKNOWN'}];
  }));
  const results=targets.map(target=>{
   const key=screenshotTargetKey(target);
   if(target.provider!=='cloudflare')return details.get(key);
   const state=r2States.get(key)??{target,ready:false,state:'LOCATION_CHECK_UNKNOWN'};
   // Screenshots publish through the existing direct R2 path. A virtual prefix
   // and existing authorized bucket need no folder marker or Worker deployment.
   return state.state==='NEEDS_WORKER'?{...state,ready:true,state:'EXISTING_VIRTUAL_DESTINATION'}:state;
  });
  const missing=results.filter(row=>row.state==='BUCKET_MISSING');
  const creationPlan=missing.length?(await bounded(()=>locations.plan(missing.map(row=>row.target),missing),[]))
   .filter(action=>action.bucket==='create-if-absent'):[];
  const byTarget=new Map(results.map(result=>[screenshotTargetKey(result.target),result]));
  const rules=manifest.screenshots.rules.map(rule=>({
   ruleId:rule.ruleId,enabled:rule.active,
   trigger:rule.chord?{ready:false,code:'CHROME_CAPTURE_PERMISSION_DENIED',requested:rule.chord}:
    rule.shortcut?{ready:!!commands.get(rule.shortcut),effective:commands.get(rule.shortcut)??null,
     ...(!commands.get(rule.shortcut)?{code:'CHROME_COMMAND_UNASSIGNED'}:{})}:{ready:true,legacy:true},
   destinations:rule.destinations.map(target=>byTarget.get(screenshotTargetKey(target))),
  }));
  const registration=(manifest.shortcuts?.chrome??[]).map(({commandId,requested})=>({
   commandId,requested,effective:commands.get(commandId)??null,registered:commands.has(commandId),
   ...(requested!==(commands.get(commandId)??null)?{code:'CHROME_REQUEST_NOT_EFFECTIVE'}:{}),
  }));
  return {results,rules,registration,creationPlan,
   decisionRequired:creationPlan.length>0,missing:missing.map(row=>row.target)};
 }
 async function invoke(method,params,actor){
  if(method==='validateConfigurationManifest'){
   const manifest=parseConfigurationManifest(params.json);
   await authorized(actor,method,params,targetList(manifest),'inspect');
   return {kind:manifest.kind,valid:true,ruleCount:manifest.screenshots.rules.length};
  }
  if(method==='exportConfigurationManifest'){
   if(!configurationManifestKinds.includes(params.kind))fail('MANIFEST_INVALID');
   const state=await read();
   const manifest=exportConfigurationManifest({kind:params.kind,screenshots:state.screenshots,shortcutState:state.shortcuts,
    commands:shortcuts.commands,chromeBindings:await chromeBindings(),version});
   await authorized(actor,method,params,targetList(manifest),'inspect');
   return {manifest};
  }
  const saved=await store.read();
  if(method==='previewConfigurationManifest'){
   const manifest=mapConfigurationTargets(parseConfigurationManifest(params.json),params.mapping);
   const policy=params.policy??'merge';
   if(!['merge','replace'].includes(policy))fail('MANIFEST_INVALID_POLICY');
   const state=await read();
   await authorized(actor,method,params,affected(state,manifest,policy));
   const preview=await inspect(manifest);
   const registered=new Map(preview.registration.filter(row=>row.registered).map(row=>[row.commandId,row.effective]));
   const candidate=buildConfigurationCandidate(state,manifest,shortcuts.commands,{policy,chromeBindings:registered});
   const id=crypto.randomUUID(),previewToken=crypto.randomUUID();
   saved.configurationDraft={id,previewToken,actor,manifest,policy,revisions:revisions(state),preview};
   await store.write(saved);
   return {draftId:id,previewToken,policy,revisions:revisions(state),...preview,inactiveShortcuts:candidate.inactive,
    changes:{screenshots:candidate.screenshotChanged,shortcuts:candidate.shortcutsChanged}};
  }
  const draft=saved.configurationDraft;
  if(draft?.id!==params.draftId||draft.actor!==actor)fail('MANIFEST_DRAFT_CHANGED');
  const {manifest,preview,policy}=draft,targets=targetList(manifest);
  await authorized(actor,method,params,targets);
  if(method==='discardConfigurationManifest'){
   delete saved.configurationDraft;
   await store.write(saved);
   return {discarded:true};
  }
  if(params.previewToken!==draft.previewToken)fail('MANIFEST_PREVIEW_CHANGED');
  const decision=params.decision??null;
  if(preview.decisionRequired?!['yes','no'].includes(decision):decision!==null&&decision!=='no')
   fail('MANIFEST_DESTINATION_DECISION_REQUIRED');
  if(policy==='replace'&&params.replaceConfirmed!==true)fail('CONFIRMATION_REQUIRED');
  if(draft.pending&&draft.pending.decision!==decision)fail('MANIFEST_PREVIEW_CHANGED');
  let state=await read();
  await authorized(actor,method,params,affected(state,manifest,policy));
  const expected=manifest.kind===completeShortcutsManifestKind?revisions(state):[state.screenshots.revision,draft.revisions[1]];
  const select=state=>manifest.kind===completeShortcutsManifestKind?state:{screenshots:state.screenshots};
  if(draft.receipt){
   if(await digest(select(state))!==draft.receipt.stateDigest)fail('REVISION_CONFLICT');
   return {...draft.receipt,replayed:true};
  }
  if(!same(expected,draft.revisions)){
   if(draft.pending&&await digest(select(state))===draft.pending.after)
    return {...draft.pending.receipt,stateDigest:draft.pending.after,replayed:true};
   fail('REVISION_CONFLICT');
  }
  const effects=decision==='yes'?preview.creationPlan:[];
  if(decision==='yes')await authorized(actor,method,params,effects.map(action=>action.target),'provision');
  if(!draft.pending&&(policy==='replace'||decision==='yes')&&
   !await confirm({actor,method,params,bindings:[...affected(state,manifest,policy),...effects],
    scope:decision==='yes'?'provision':'configure'}))fail('CONFIRMATION_REQUIRED');
  if(decision==='yes'){
   const actions=effects;
   const planId=await digest(actions);
   if(!draft.pending){
    draft.pending={decision,planId,creations:[]};
    await store.write(saved);
   }
   const stillAuthorized=async()=>{
    const live=await read(),versions=revisions(live);
    return versions[0]===draft.revisions[0]&&(manifest.kind!==completeShortcutsManifestKind||versions[1]===draft.revisions[1])&&
     await authorize({actor,method,params,bindings:actions.map(entry=>entry.target),scope:'provision'})===true;
   };
   for(const [index,action] of actions.entries()){
    if(draft.pending.creations[index]?.state==='completed')continue;
    let result;
    try{
     if(!await stillAuthorized())fail('REVISION_CONFLICT');
     result=await locations.create(action,planId,{stillAuthorized});
    }catch(error){result={state:'blocked',code:error.code??'MANIFEST_CREATION_FAILED',target:action.target};}
    draft.pending.creations[index]=result;
    await store.write(saved);
   }
  }
  return shortcuts.transact(async()=>{
   state=await read();
   const live=revisions(state);
   if(live[0]!==draft.revisions[0]||manifest.kind===completeShortcutsManifestKind&&live[1]!==draft.revisions[1])fail('REVISION_CONFLICT');
   const registered=await chromeBindings();
   const next=buildConfigurationCandidate(state,manifest,shortcuts.commands,{policy,chromeBindings:registered});
   const patch={};
   if(next.screenshotChanged)patch[screenshotPreference]=next.screenshots;
   if(next.shortcutsChanged)patch[shortcutStorageKey]=next.shortcuts;
   const creations=(draft.pending?.creations??[]).map(({state,code,target})=>({state,code,target}));
   const stateDigest=await digest(select({screenshots:next.screenshotChanged?next.screenshots:state.screenshots,
    shortcuts:next.shortcutsChanged?next.shortcuts:state.shortcuts}));
   const succeeded=new Set(creations.filter(result=>result.state==='completed').map(result=>scopeKey(result.target)));
   const routes=preview.results.map(result=>result.target.provider==='cloudflare'&&succeeded.has(scopeKey(result.target))?
    {...result,ready:true,state:'LOCATION_READY'}:result);
   const registration=preview.registration.map(({commandId,requested})=>{
    const effective=registered.get(commandId)??null;
    return {commandId,requested,effective,registered:registered.has(commandId),
     ...(requested!==effective?{code:'CHROME_REQUEST_NOT_EFFECTIVE'}:{})};
   });
   const receipt={applied:true,policy,decision,creations,routes,inactiveShortcuts:next.inactive,
    registration,revisions:revisions(next),changed:Object.keys(patch).length>0,stateDigest};
   draft.pending={...draft.pending,decision,after:stateDigest,receipt};
   await store.write(saved);
   if(Object.keys(patch).length)await storage.set(patch);
   draft.receipt=receipt;
   try{await store.write(saved);}catch{/* The committed digest recovers the receipt. */}
   return receipt;
  });
 }
 return {invoke};
}
