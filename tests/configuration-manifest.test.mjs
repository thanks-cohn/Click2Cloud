import {readFile, writeFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createEngineApi, toolRegistry} from '../src/api/service.mjs';
import {createShortcutStore,listCommands,shortcutConflict,shortcutStorageKey} from '../src/api/shortcuts.mjs';
import {createManifestStore} from '../src/manifest/service.mjs';
import {parseConfigurationManifest,screenshotManifestKind,completeShortcutsManifestKind} from '../src/manifest/schema.mjs';
import {createScreenshotRules,screenshotPreference} from '../src/screenshot/rules.mjs';

const sampleDir=new URL('../codex/2026-11-30-silent-auth-recovery/',import.meta.url);
const github='a'.repeat(32);
const providerTargets={
 cloudflare:{provider:'cloudflare',accountId:github,connectionId:'cloudflare:'+github,bucketName:'qa-screenshots',prefix:'Visual/'},
 google:{provider:'google',accountId:'qa-drive',mode:'redown'},
 onedrive:{provider:'onedrive',accountId:'qa-onedrive',rootId:'qa-drive-root',mode:'direct'},
 dropbox:{provider:'dropbox',accountId:'qa-dropbox',rootId:'701',mode:'redown'},
};
const commandId='screenshot.capture.alt-q', contextual='Ctrl+Shift+K';
const ruleId=index=>'c2c00000-0000-4000-a000-'+String(index).padStart(12,'0');
const rule=(index,name,targets,extra={})=>({ruleId:ruleId(index),revision:1,name,active:true,
 websites:[{kind:'host',value:'screenshot.example.test'}],destinations:targets,shortcut:commandId,...extra});
const definitions=[
 rule(1,'Preferred Google Drive',[providerTargets.google],{websites:[{kind:'domain',value:'example.test'}]}),
 rule(2,'OneDrive directly',[providerTargets.onedrive]),
 rule(3,'Dropbox and Cloudflare',[providerTargets.dropbox,providerTargets.cloudflare]),
 rule(4,'Direct Google Drive',[{...providerTargets.google,mode:'direct'}]),
 rule(5,'Webpage shortcut retained inactive',[providerTargets.google],{shortcut:undefined,chord:contextual}),
];
const chromeBindings=new Map([
 [commandId,'Alt+Q'], ['screenshot.capture.ctrl-shift-y','Ctrl+Shift+Y'],
 ['shelf.explorer.search','Alt+Shift+F'], ['shelf.history.toggle','Alt+Shift+H'],
]);
const commands=listCommands(toolRegistry);
const screenshots={schemaVersion:1,revision:1,dedup:true,defaultHandled:true,rules:definitions};
const createInput=(kind=completeShortcutsManifestKind)=>({kind,schemaVersion:1,exportedProductVersion:'0.3.32.8',screenshots,
 ...(kind===completeShortcutsManifestKind?{shortcuts:{schemaVersion:1,revision:1,
  local:[{commandId:'explorer.focusSearch',context:'explorer',requested:'Ctrl+Shift+F8'}],
  chrome:[{commandId:'shelf.history.toggle',requested:'Alt+Shift+J',effective:'Alt+Shift+H'}]}}:{})});

function fixture({values={},initialDraft,connected=true,r2='ready',mayProvision=true,createFailure=false}={}){
 let draft=initialDraft, creationCount=0, have=false, blockWrite=false;
 const writes=[], calls=[];
 const storage={
  get:async keys=>Object.fromEntries([keys].flat().map(key=>[key,structuredClone(values[key])])),
  async set(patch){
   if(blockWrite){blockWrite=false;throw Object.assign(Error(),{code:'STORAGE_UNAVAILABLE'});}
   writes.push(Object.keys(patch));Object.assign(values,structuredClone(patch));
  },
 };
 const locations={
  async inspect(targets){
   calls.push('inspect');
   return targets.map(target=>({target,state:have||r2==='ready'?'EXISTING_READY':r2==='missing'?'BUCKET_MISSING':'NO_PERMISSION',
    ready:have||r2==='ready'}));
  },
  async plan(targets){calls.push('plan');return targets.map(target=>({target,bucket:'create-if-absent',
   worker:'prepare',workerName:'qa-precise-worker',prefixes:[target.prefix],effects:'fixture effects'}));},
  async create(action,planId,{stillAuthorized}){
   calls.push('create'); assert(await stillAuthorized()); assert(planId); creationCount++;
   if(createFailure)return {target:action.target,state:'uncertain',code:'BUCKET_CREATE_REQUIRES_INSPECTION'};
   have=true;
   return {target:action.target,state:'completed',code:'LOCATION_READY'};
  },
 };
 const shortcuts=createShortcutStore(storage,commands);
 const rules=createScreenshotRules({storage,authorizeTarget:async()=>{},transact:shortcuts.transact});
 const api=createEngineApi({engine:{},current:{read:()=>assert.fail('Unrelated CURRENT read')},
  configurationManifest:{storage,chromeBindings:async()=>new Map(chromeBindings),
   basicDestinations:async()=>Object.values(providerTargets).slice(1).map(({provider,accountId,rootId})=>({
    provider,reason:connected?'READY':'AUTH_REQUIRED',accounts:connected?[{accountId,rootId}]:[]}))},
  shortcutStore:shortcuts,manifestLocations:locations,version:'0.3.32.8',
  manifestStore:createManifestStore({load:async()=>draft,save:async next=>{draft=structuredClone(next);}}),
  authorize:async ({scope})=>scope!=='provision'||mayProvision,confirm:async()=>true,
 });
 const call=(method,params,actor='gui')=>api.invoke({version:'3+1.1',method,params},actor);
 const invoke=async (method,params)=>{const answer=await call(method,params);assert.equal(answer.state,'completed',JSON.stringify(answer));return answer.data;};
 const preview=(manifest=createInput(),options={})=>invoke('previewConfigurationManifest',{json:JSON.stringify(manifest),...options});
 const apply=(plan,options)=>invoke('applyConfigurationManifest',{draftId:plan.draftId,previewToken:plan.previewToken,...options});
 const exported=async kind=>(await invoke('exportConfigurationManifest',{kind})).manifest;
 return {call,invoke,preview,apply,exported,values,writes,calls,shortcuts,rules,
  drafts:()=>draft,creates:()=>creationCount,failStorage:()=>{blockWrite=true;}};
}

test('Complete alone writes both owners atomically and exports the same canonical screenshot section',async()=>{
 const f=fixture();
 const preview=await f.preview();
 assert.equal(f.writes.length,0);
 assert(preview.rules.find(row=>row.ruleId===ruleId(5)).trigger.code==='CHROME_CAPTURE_PERMISSION_DENIED');
 assert.equal(preview.registration[0].effective,'Alt+Shift+H');
 const result=await f.apply(preview);
 assert.equal(result.applied,true);
 assert.deepEqual(f.writes,[[screenshotPreference,shortcutStorageKey]]);
 const standalone=await f.exported(screenshotManifestKind), complete=await f.exported(completeShortcutsManifestKind);
 assert.deepEqual(complete.screenshots,standalone.screenshots);
 assert.equal(standalone.screenshots.rules.length,5);
 assert.equal(complete.shortcuts.chrome.find(binding=>binding.commandId==='shelf.history.toggle').effective,'Alt+Shift+H');
 assert.equal(complete.shortcuts.chrome.find(binding=>binding.commandId==='shelf.history.toggle').requested,'Alt+Shift+J');
 assert.equal((await f.shortcuts.read())['explorer.focusSearch'],'Ctrl+Shift+F8');
 const repeated=await f.apply(await f.preview(complete));
 assert.equal(repeated.changed,false);
 const fresh=fixture();
 await fresh.apply(await fresh.preview(complete));
 assert.deepEqual((await fresh.exported(completeShortcutsManifestKind)).screenshots,standalone.screenshots);
 for(const [name,value] of [['screenshot-manifest.example.json',standalone],['shortcuts-manifest.example.json',complete]]){
  const path=new URL(name,sampleDir);
  if(process.env.REDOWN_WRITE_MANIFEST_EXAMPLES==='1')await writeFile(path,JSON.stringify(value,null,2)+'\n');
  assert.deepEqual(parseConfigurationManifest(await readFile(path,'utf8')),value);
 }
});

test('screenshot-only merge ignores unrelated local changes and explicit replace is scoped',async()=>{
 const f=fixture();
 await f.shortcuts.set('explorer.focusSearch','Ctrl+Shift+F8');
 const before=structuredClone(f.values[shortcutStorageKey]);
 const plan=await f.preview(createInput(screenshotManifestKind));
 await f.rules.change('dedup',{enabled:false});
 assert.equal((await f.call('applyConfigurationManifest',{draftId:plan.draftId,previewToken:plan.previewToken})).code,'REVISION_CONFLICT');
 const approved=await f.preview(createInput(screenshotManifestKind),{policy:'replace'});
 assert.equal((await f.call('applyConfigurationManifest',{draftId:approved.draftId,previewToken:approved.previewToken})).code,'CONFIRMATION_REQUIRED');
 await f.apply(approved,{replaceConfirmed:true});
 assert.deepEqual(f.values[shortcutStorageKey],before);
 assert.equal((await f.rules.read()).rules.length,5);
});

test('malformed, stale, canceled and cross-actor drafts leave both owners untouched',async()=>{
 const f=fixture();
 for(const json of ['{}','{','{"__proto__":{}}',JSON.stringify({...createInput(),schemaVersion:2}),
  JSON.stringify({...createInput(),oauthToken:'fixture-private'})]){
  assert.notEqual((await f.call('previewConfigurationManifest',{json})).state,'completed');
 }
 const plan=await f.preview();
 assert.equal((await f.call('applyConfigurationManifest',{draftId:plan.draftId,previewToken:plan.previewToken},'another')).code,'MANIFEST_DRAFT_CHANGED');
 assert.equal((await f.call('applyConfigurationManifest',{draftId:plan.draftId,previewToken:'stale'})).code,'MANIFEST_PREVIEW_CHANGED');
 await f.invoke('discardConfigurationManifest',{draftId:plan.draftId});
 assert.equal((await f.call('applyConfigurationManifest',{draftId:plan.draftId,previewToken:plan.previewToken})).code,'MANIFEST_DRAFT_CHANGED');
 assert.deepEqual(f.writes,[]);
});

for(const kind of [screenshotManifestKind,completeShortcutsManifestKind])
test(`${kind}: No leaves missing R2 dormant while Yes resumes exact plan after a failed local commit`,async()=>{
 const f=fixture({r2:'missing'});
 const first=await f.preview(createInput(kind)), missing=providerTargets.cloudflare;
 assert.deepEqual(first.missing,[missing]);
 assert.equal(first.creationPlan.length,1);
 assert.equal(first.decisionRequired,true);
 assert(first.rules.find(row=>row.ruleId===ruleId(3)).destinations.some(route=>route.target.provider==='dropbox'&&route.ready));
 assert.equal((await f.call('applyConfigurationManifest',{draftId:first.draftId,previewToken:first.previewToken})).code,'MANIFEST_DESTINATION_DECISION_REQUIRED');
 const declined=await f.apply(first,{decision:'no'});
 assert.equal(f.creates(),0);
 assert(declined.routes.some(route=>route.state==='BUCKET_MISSING'&&!route.ready));
 const changed=createInput(kind);
 changed.screenshots={...changed.screenshots,dedup:false};
 const second=await f.preview(changed);
 f.failStorage();
 const failed=await f.call('applyConfigurationManifest',{draftId:second.draftId,previewToken:second.previewToken,decision:'yes'});
 assert.equal(failed.code,'STORAGE_UNAVAILABLE');
 assert.equal(f.creates(),1);
 assert.equal((await f.rules.read()).dedup,true);
 const reopened=fixture({values:f.values,initialDraft:f.drafts(),r2:'ready'});
 const resumed=await reopened.apply(second,{decision:'yes'});
 assert.equal(reopened.creates(),0);
 assert.equal(resumed.creations[0].state,'completed');
 assert.equal((await reopened.rules.read()).dedup,false);
 assert.equal((await reopened.apply(second,{decision:'yes'})).replayed,true);
});

test('valid config segments denied, disconnected and unsupported routes; explicit grants remain required',async()=>{
 const f=fixture({r2:'missing',connected:false,mayProvision:false});
 const plan=await f.preview();
 assert(plan.results.some(route=>route.state==='AUTH_REQUIRED'));
 assert.equal((await f.call('applyConfigurationManifest',{draftId:plan.draftId,previewToken:plan.previewToken,decision:'yes'})).code,'PERMISSION_DENIED');
 await f.apply(plan,{decision:'no'});
 assert.equal((await f.rules.read()).rules.length,5);
 assert.equal(f.creates(),0);
 const denied=fixture({r2:'denied'});
 const scope=await denied.preview();
 assert.equal(scope.decisionRequired,false);
 await denied.apply(scope);
 assert(denied.calls.every(method=>method!=='create'));
});

test('incompatible input stays dormant and keeps existing local settings; disjoint contexts are compatible',async()=>{
 const f=fixture();
 await f.shortcuts.set('explorer.focusSearch','Ctrl+Shift+F8');
 const draft=createInput();
 draft.shortcuts.local=[
  {commandId:'file.refreshExplorer',context:'explorer',requested:'Ctrl+Shift+F8'},
  {commandId:'explorer.focusSearch',context:'explorer',requested:'Ctrl+Shift+N'},
 ];
 const plan=await f.preview(draft);
 assert.deepEqual(plan.inactiveShortcuts.map(row=>row.reason),['SHORTCUT_COLLISION','SHORTCUT_INVALID_OR_RESERVED']);
 await f.apply(plan);
 assert.equal((await f.shortcuts.read())['explorer.focusSearch'],'Ctrl+Shift+F8');
 assert.equal((await f.shortcuts.read())['file.refreshExplorer'],null);
 assert.equal(shortcutConflict({context:'explorer'},{context:'history'}),false);
 assert.equal(shortcutConflict({context:'website',website:{kind:'host',value:'a.test'}},
  {context:'website',website:{kind:'host',value:'b.test'}}),false);
 assert.equal(shortcutConflict({context:'website',action:'screenshot',trigger:'keydown',source:'chrome'},
  {context:'website',action:'screenshot',trigger:'keydown',source:'chrome'}),false);
});

test('Laboratory manifest replay validates, previews, applies the actual decision and exports',async()=>{
 const kinds={screenshot:screenshotManifestKind,complete:completeShortcutsManifestKind};
 const selected=process.env.REDOWN_MANIFEST_REPLAY_KIND;
 const decision=process.env.REDOWN_MANIFEST_REPLAY_DECISION;
 for(const [label,kind] of Object.entries(kinds).filter(([label])=>!selected||selected===label)){
  const filename=label==='complete'?'shortcuts-manifest.example.json':'screenshot-manifest.example.json';
  const json=await readFile(new URL(filename,sampleDir),'utf8');
  for(const choice of decision?[decision]:['yes','no']){
   const f=fixture({r2:'missing'});
   const validation=await f.invoke('validateConfigurationManifest',{json});
   const preview=await f.invoke('previewConfigurationManifest',{json});
   const receipt=await f.apply(preview,{decision:choice});
   const exported=await f.exported(kind);
   assert.equal(validation.kind,kind);
   assert.equal(preview.decisionRequired,true);
   assert.equal(f.creates(),choice==='yes'?1:0);
   assert.deepEqual(exported.screenshots.rules,parseConfigurationManifest(json).screenshots.rules);
   if(selected)console.log(JSON.stringify({state:'PASS',evidence:'production API with isolated provider fixtures',
    kind,decision:choice,rules:validation.ruleCount,missing:preview.missing.length,creations:receipt.creations,
    ready:receipt.routes.filter(row=>row.ready).length,exportKind:exported.kind,publications:0}));
  }
 }
});
