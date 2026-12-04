import assert from 'node:assert/strict';
import test from 'node:test';
import {createAdapters,sha256} from '../src/basic/providers/index.js';
import {createBasicDestinations,generalCloud,redownFolder,resolveBasicDestination} from '../src/basic/lib/destinations.js';
import {createBasicScreenshotTransport} from '../src/basic/lib/screenshot.js';
import {capturePlan,createScreenshotRules,screenshotDefaultCard,screenshotIds,screenshotTarget,screenshotTargetKey} from '../src/screenshot/rules.mjs';
import {bindBasicScreenshotPlan} from '../src/screenshot/connections.mjs';
import {basicDestinationFixture} from './fixtures/basic-destinations.mjs';
import {createApi} from '../src/basic/lib/api.js';
import {compileMenuSpec} from '../src/core/menu-spec.mjs';
import {resolveMenuAction} from '../src/core/action-resolver.mjs';

const bytes=new Uint8Array([137,80,78,71,13,10,26,10,42]);
const imageDigest=await sha256(bytes);
const context={url:'https://fixture.example/path'};
const startedAt='2026-12-02T00:00:00.000Z';
const command='screenshot.capture.alt-q';
const deferred=()=>Promise.withResolvers();
const rejectAfter=(work)=>Promise.race([work,new Promise((_,reject)=>{
 const timeout=setTimeout(()=>reject(Error('Independent operation did not finish')),1000);
 timeout.unref();
})]);
function setup(){
 const fixture=basicDestinationFixture();
 const adapters=createAdapters({fetch:fixture.fetch});
 const destinations=()=>createBasicDestinations({storage:fixture.storage,adapters});
 const auth={authorization:async provider=>fixture.grant(provider)};
 return {...fixture,adapters,destinations,transport:()=>createBasicScreenshotTransport(auth,adapters)};
}
function makeTarget(fixture,provider,location){
 const [accountId,rootId]=fixture.identities[provider];
 return screenshotTarget({provider,accountId,rootId,location});
}
function planFor(targets,dedup=true){
 const ids=screenshotIds(command);
 const config={revision:1,dedup,rules:[{active:true,ruleId:crypto.randomUUID(),name:'Fixture',websites:[],destinations:targets}]};
 return capturePlan({ids,config,context,startedAt});
}
async function transfer(transport,plan,output,prior,options={}){
 const result=await transport.deliver({output,captureId:plan.captureId,bytes,byteLength:bytes.length,imageDigest,prior,
  trace(){},async persist(fields){Object.assign(prior,structuredClone(fields));},...options});
 return result;
}

for(const provider of ['google','dropbox','onedrive']){
 test(provider+' creates or reuses one verified folder through simultaneous preparation and a lost creation response',async()=>{
  const fixture=setup(),service=fixture.destinations(),grant=fixture.grant(provider);
  fixture.controls.loseFolderAck=provider;
  const one=service.prepare(provider,grant),two=service.prepare(provider,grant);
  assert.equal(one,two);
  assert.equal((await one).state,'pending');
  assert.equal(fixture.rows[provider].folders.length,1);
  const restarted=fixture.destinations();
  const found=await restarted.prepare(provider,grant,{force:true});
  assert.equal(found.state,'ready');
  assert.equal(found.folder.id,fixture.rows[provider].folders[0].id);
  assert.equal(fixture.rows[provider].createCount,1);
  assert.deepEqual((await restarted.read(provider,grant.identity)).folder,found.folder);
 });
 test(provider+' holds a folder write independently of ordinary bytes and freezes a same-root convergence on restart',async()=>{
  const fixture=setup(),destinations=fixture.destinations(),grant=fixture.grant(provider);
  const gate=deferred();
  fixture.controls.holdFolder=provider;
  fixture.controls.folderGate=gate.promise;
  const held=destinations.prepare(provider,grant);
  try{
   for(let count=0;count<20&&!fixture.rows[provider].createCount;count++)await new Promise(setImmediate);
   assert.equal(fixture.rows[provider].createCount,1);
   const general=makeTarget(fixture,provider,generalCloud),folder=makeTarget(fixture,provider,redownFolder);
   for(const dedup of [true,false]){
    const original=planFor([general,folder],dedup);
    const binding={target:general,readiness:await destinations.read(provider,grant.identity)};
    const {plan}=bindBasicScreenshotPlan(original,[binding,binding]);
    assert.equal(plan.outputs.length,1);
    const [output]=plan.outputs;
    assert.deepEqual(output.requestedTargets.map(item=>item.target.location),[generalCloud,redownFolder]);
    assert.equal(output.effectiveDestination.location,generalCloud);
    fixture.controls.loseWriteAck=provider;
    const durable={};
    const first=await rejectAfter(transfer(fixture.transport(),plan,output,durable));
    assert.equal(first.state,'unknown');
    assert.equal(durable.commitStarted,true);
    const resumed=await transfer(fixture.transport(),plan,output,structuredClone(durable),{retry:true,readOnly:true,bytes:undefined});
    assert.equal(resumed.state,'confirmed');
    assert.equal(resumed.destination.location,generalCloud);
    assert.deepEqual(fixture.rows[provider].files.at(-1).body,bytes);
   }
   assert.equal(fixture.rows[provider].files.length,2);
  }finally{gate.resolve();await held;}
  const readiness=await destinations.read(provider,grant.identity);
  const general=makeTarget(fixture,provider,generalCloud),folder=makeTarget(fixture,provider,redownFolder);
  const original=planFor([general,folder],false);
  const binding={target:general,readiness};
  const {plan}=bindBasicScreenshotPlan(original,[binding,binding]);
  assert.equal(plan.outputs.length,2);
  const [rootOutput,folderOutput]=plan.outputs;
  for(const output of [rootOutput,folderOutput]){
   const saved=await transfer(fixture.transport(),plan,output,{});
   assert.equal(saved.state,'confirmed');
   assert.equal(saved.destination.location,output.target.location);
  }
  const saved=fixture.rows[provider].files;
  assert.equal(saved.length,4);
  assert.equal(saved.at(-1).parent,readiness.folder.id);
  assert.deepEqual(saved.at(-1).body,bytes);
 });
 test(provider+' confirms distinct rooted ReDown bytes after a lost file response with no fallback or repeat',async()=>{
  const fixture=setup(),service=fixture.destinations(),grant=fixture.grant(provider);
  const readiness=await service.prepare(provider,grant);
  const folder=makeTarget(fixture,provider,redownFolder),original=planFor([folder]);
  const {plan}=bindBasicScreenshotPlan(original,[{target:folder,readiness}]);
  const [output]=plan.outputs,durable={};
  fixture.controls.loseWriteAck=provider;
  const first=await transfer(fixture.transport(),plan,output,durable);
  assert.equal(first.state,'unknown');
  assert.equal(fixture.rows[provider].files.length,1);
  assert.equal(durable.effectiveDestination.folderId,readiness.folder.id);
  const resumed=await transfer(fixture.transport(),plan,output,structuredClone(durable),
   {retry:true,readOnly:true,bytes:undefined});
  assert.equal(resumed.state,'confirmed');
  assert.equal(resumed.destination.folderId,readiness.folder.id);
  assert.equal(fixture.rows[provider].files.length,1);
  assert.deepEqual(fixture.rows[provider].files[0].body,bytes);
 });
 test(provider+' rejects folder creation without holding or replacing the authorized root',async()=>{
  const fixture=setup(),service=fixture.destinations(),grant=fixture.grant(provider);
  fixture.controls.denyFolder=provider;
  const denied=await service.prepare(provider,grant);
  assert.equal(denied.state,'unavailable');
  assert.equal(resolveBasicDestination(provider,grant.identity,redownFolder,denied).location,generalCloud);
  delete fixture.controls.denyFolder;
  assert.equal((await service.prepare(provider,grant,{force:true})).state,'ready');
  assert.equal(fixture.rows[provider].folders.length,1);
 });
}

test('Google multiple owned folders remain ambiguous and keep General Cloud eligible',async()=>{
 const fixture=setup(),rows=fixture.rows.google;
 rows.folders.push(...['first','second'].map(id=>fixture.makeFolder('google',id)));
 const result=await fixture.destinations().prepare('google',fixture.grant('google'));
 assert.equal(result.reason,'REDOWN_FOLDER_AMBIGUOUS');
 assert.equal(rows.createCount,0);
 assert.equal(resolveBasicDestination('google',fixture.identities.google,redownFolder,result).location,generalCloud);
});

test('canonical rule and explicit default preserve both location intents on storage and never infer Automatic by name',async()=>{
 const fixture=setup();
 const general=makeTarget(fixture,'google',generalCloud),folder=makeTarget(fixture,'google',redownFolder);
 assert.notEqual(screenshotTargetKey(general),screenshotTargetKey(folder));
 const options={storage:fixture.storage,authorizeTarget:async target=>target};
 const rules=createScreenshotRules(options);
 await rules.change('save',{name:'Default Screenshots',websites:[],destinations:[general,folder,general]});
 await rules.change('select-default',{target:general});
 const config=await createScreenshotRules(options).read();
 assert.deepEqual(config.rules.find(rule=>rule.ruleId!==config.defaultRuleId).destinations,[general,folder]);
 assert.equal(config.automaticRuleId,undefined);
 assert.deepEqual(screenshotDefaultCard(config).destinations,[general]);
 const legacy=makeTarget(fixture,'google');
 assert.equal(legacy.location,undefined);
 assert.notEqual(screenshotTargetKey(legacy),screenshotTargetKey(general));
 const first=createScreenshotRules({...options,storage:setup().storage});
 await first.initializeVirgin();
 const initialized=await first.change('prove-default',{target:folder,current:async()=>true});
 const plan=capturePlan({ids:screenshotIds(command),config:initialized,context,startedAt});
 assert.equal(plan.outputs[0].target.location,redownFolder);
 assert.equal(initialized.defaultOrigin,'first-connection');
 const edited=await first.change('save',{ruleId:initialized.defaultRuleId,expectedRevision:1,
  name:'Default Screenshots',websites:[{kind:'all'}],destinations:[legacy]});
 assert.equal(edited.defaultOrigin,undefined);
 assert.equal(edited.defaultRuleId,initialized.defaultRuleId);
 assert.equal(capturePlan({ids:screenshotIds(command),config:edited,context,startedAt}).outputs[0].target.location,undefined);
});

test('definitive stale folder rejection falls back once while an uncertain original never does',async()=>{
 for(const provider of ['google','dropbox','onedrive']){
  const fixture=setup(),service=fixture.destinations();
  const readiness=await service.prepare(provider,fixture.grant(provider));
  const folder=makeTarget(fixture,provider,redownFolder);
  const original=planFor([folder]);
  const {plan}=bindBasicScreenshotPlan(original,[{target:folder,readiness}]);
  const [output]=plan.outputs,durable={};
  fixture.rows[provider].folders.length=0;
  const fallback=await transfer(fixture.transport(),plan,output,durable);
  assert.equal(fallback.state,'confirmed');
  assert.equal(fallback.destination.location,generalCloud);
  assert(fallback.destination.fallbackReason);
  assert.equal(fixture.rows[provider].files.length,1);
  assert.deepEqual(fixture.rows[provider].files[0].body,bytes);
 }
});

test('a rejected provider grant or temporary folder lookup cannot redirect bytes to root',async()=>{
 for(const [provider,status] of [['dropbox',401],['dropbox',403],['dropbox',503],['google',403],['onedrive',403]]){
  const fixture=setup();
  const grant=fixture.grant(provider);
  const readiness=await fixture.destinations().prepare(provider,grant);
  const target=makeTarget(fixture,provider,redownFolder);
  const {plan}=bindBasicScreenshotPlan(planFor([target]),[{target,readiness}]);
  let rejectionCount=0;
  const adapters=createAdapters({fetch:async(input,init)=>{
   const {pathname}=new URL(input);
   const blocked=provider==='dropbox'?pathname.endsWith('/get_metadata')&&JSON.parse(init.body).path==='/redown':
    provider==='google'?pathname==='/upload/drive/v3/files'&&JSON.parse(init.body).parents[0]===readiness.folder.id:
    pathname.includes(readiness.folder.id)&&pathname.endsWith('/createUploadSession');
   if(!blocked)return fixture.fetch(input,init);
   rejectionCount++;
   return Response.json({error:'fixture provider rejection'},{status});
  }});
  const transport=createBasicScreenshotTransport({authorization:async()=>grant},adapters);
  const result=await transfer(transport,plan,plan.outputs[0],{});
  assert.equal(result.state,'failed',provider+' '+status);
  assert.equal(result.httpStatus,status);
  assert.equal(result.effectiveDestination.location,redownFolder);
  assert.equal(fixture.rows[provider].files.length,0);
  assert(rejectionCount>0);
 }
});

test('two held saves on one Basic provider leave a healthy provider slot available',async()=>{
 const {openStore}=await import('../src/basic/lib/store.js');
 const {createCoordinator}=await import('../src/basic/lib/coordinator.js');
 const {IDBFactory}=await import('fake-indexeddb');
 const fixture=setup(),service=fixture.destinations(),store=await openStore(new IDBFactory());
 const gate=deferred();
 fixture.controls.holdWrite='google';
 fixture.controls.writeGate=gate.promise;
 const coordinator=createCoordinator({store,adapters:fixture.adapters,destinations:service,
  auth:{authorization:async provider=>fixture.grant(provider)},
  acquire:async input=>({bytes,filename:input.filename,mime:'image/png'})});
 const save=(provider,filename)=>coordinator.start({provider,location:generalCloud,
  filename,sourceUrl:'https://fixture.example/'+filename});
 const held=[save('google','a.png'),save('google','b.png')];
 try{
  const [ordinary]=await rejectAfter(Promise.all([save('dropbox','independent.png')]));
  assert.equal(ordinary.state,'SAVED');
  assert.equal(ordinary.destination.location,generalCloud);
  assert.equal(fixture.rows.google.files.length,0);
  assert.equal(fixture.rows.dropbox.files.length,1);
 }finally{gate.resolve();await Promise.all(held);store.close();}
});

test('native Basic Google original ID readback restores one verified count after worker recovery',async()=>{
 const {openStore}=await import('../src/basic/lib/store.js');
 const {createCoordinator}=await import('../src/basic/lib/coordinator.js');
 const {IDBFactory}=await import('fake-indexeddb');
 const fixture=setup(),service=fixture.destinations(),indexedDB=new IDBFactory();
 let store=await openStore(indexedDB);
 const coordinator=()=>createCoordinator({store,adapters:fixture.adapters,destinations:service,
  auth:{authorization:async provider=>fixture.grant(provider)},
  acquire:async input=>({bytes,filename:input.filename,mime:'image/png'})});
 fixture.controls.loseWriteAck='google';
 const original=await coordinator().start({provider:'google',location:generalCloud,
  filename:'native.png',sourceUrl:'https://fixture.example/native.png'});
 assert.equal(original.state,'UNCERTAIN');
 assert.equal(fixture.rows.google.files.length,1);
 assert.equal((await store.counter()).count,0);
 store.close();
 store=await openStore(indexedDB);
 try{
  const restarted=coordinator();
  const read=await restarted.reconcile('google',original.id);
  assert.equal(read.state,'SAVED');
  assert.equal(await sha256(fixture.rows.google.files[0].body),imageDigest);
  assert.equal((await restarted.reconcile('google',original.id)).objectId,read.objectId);
  assert.equal(fixture.rows.google.files.length,1);
  assert.equal((await store.counter()).count,1);
 }finally{store.close();}
});

test('late folder rejection coalesces root writes and leaves an independent capture output free to finish',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {createScreenshotCapture}=await import('../src/screenshot/capture.mjs');
 const {currentReceipt}=await import('../src/queue/receipts.mjs');
 const png=await readFile(new URL('./fixtures/images/picture.png',import.meta.url));
 const fixture=setup(),service=fixture.destinations();
 const readiness=await service.prepare('google',fixture.grant('google'));
 fixture.rows.google.folders.length=0;
 const google=makeTarget(fixture,'google',generalCloud),folder=makeTarget(fixture,'google',redownFolder);
 const dropbox=makeTarget(fixture,'dropbox',generalCloud);
 const connections=[{target:google,readiness},{target:dropbox}];
 const tab={id:1,windowId:2,url:context.url};
 const event=()=>({addListener(){},removeListener(){}});
 const chrome={
  windows:{getLastFocused:async()=>({id:tab.windowId,type:'normal',focused:true}),onFocusChanged:event()},
  tabs:{query:async()=>[tab],onActivated:event(),onUpdated:event(),onRemoved:event(),onReplaced:event(),
   captureVisibleTab:async()=> 'data:image/png;base64,'+png.toString('base64')},
  webNavigation:{getFrame:async()=>({documentId:'fixture-doc',url:tab.url,documentLifecycle:'active'}),
   onCommitted:event(),onHistoryStateUpdated:event()}
 };
 const rule=destinations=>({ruleId:crypto.randomUUID(),name:'Fixture',active:true,websites:[],destinations});
 const config={revision:1,dedup:false,rules:[rule([google,folder,dropbox]),rule([google])]};
 const googleGate=deferred(),independent=deferred();
 fixture.controls.holdWrite='google';
 fixture.controls.writeGate=googleGate.promise;
 const runner=createScreenshotCapture({chrome,rules:{read:async()=>config},uploader:{
  connections:async()=>connections,
  bind:plan=>plan.outputs.map(({target})=>connections.find(entry=>entry.target.provider===target.provider)),
  deliver:fixture.transport().deliver
 },retryCache:{store:async()=>{},remove:async()=>{}},record:async()=>{},read:async()=>null,
 outputSettled(output,result){if(output.target.provider==='dropbox')independent.resolve(result);}});
 const pending=runner.start(command,tab);
 try{
  const healthy=await rejectAfter(independent.promise);
  assert.equal(healthy.state,'confirmed');
  assert.equal(fixture.rows.google.files.length,0);
 }finally{googleGate.resolve();}
 const result=await pending;
 assert.equal(result.state,'confirmed',JSON.stringify({outputs:result.outputs,plan:result.plan.outputs}));
 assert.equal(fixture.rows.google.files.length,1);
 assert.equal(fixture.rows.dropbox.files.length,1);
 assert.equal(result.outputs.filter(output=>output.state==='coalesced').length,2);
 const receipts=currentReceipt({kind:'screenshot-to-cloud',operationId:result.plan.operationId,screenshot:result,state:result.state});
 const verified=receipts.filter(record=>record.status==='verified');
 assert.equal(verified.length,2);
 assert.equal(verified.find(record=>record.provider==='google').requestedTargets.length,3);
 assert.equal(await sha256(fixture.rows.google.files[0].body),result.captured.sha256);
});

test('a grant retired after recording a fresh create fence does not strand an unsent attempt',async()=>{
 for(const provider of ['google','dropbox','onedrive']){
  const fixture=setup(),service=fixture.destinations();
  const grant=fixture.grant(provider);
  let checks=0;
  const blocked=await service.prepare(provider,{...grant,isCurrent:()=>++checks<3});
  assert.equal(blocked.reason,'AUTH_ACCOUNT_CHANGED');
  assert.equal(fixture.rows[provider].createCount,0);
  assert.equal((await service.read(provider,grant.identity)).attempt,undefined);
  const resumed=await fixture.destinations().prepare(provider,grant,{force:true});
  assert.equal(resumed.state,'ready');
  assert.equal(fixture.rows[provider].createCount,1);
 }
});

test('ordinary Basic preference is identity-scoped and separate from explicit and first-connection screenshot intent', async () => {
 const f=setup(), provider='dropbox';
 const grant=f.grant(provider), [accountId,rootId]=grant.identity;
 const explicit=makeTarget(f,provider,redownFolder);
 const rules=createScreenshotRules({storage:f.storage,authorizeTarget:async target=>target});
 await rules.change('select-default',{target:explicit});
 const config=await rules.read();
 let identity=grant.identity;
 const api=createApi({chrome:{storage:{local:f.storage}},destinations:f.destinations(),
  auth:{storedConnection:async()=>identity?{identity,connected:true}:null}});
 const read=()=>api.invoke('settings.getMenuDestination',{provider});
 const input={provider,accountId,rootId,location:generalCloud};
 assert.equal((await read()).location,redownFolder);
 assert.equal((await api.invoke('settings.setMenuDestination',input)).location,generalCloud);
 assert.deepEqual(await rules.read(),config);
 assert.equal((await api.invoke('providers.getDestinations',{provider})).length,2);
 const compile=()=>compileMenuSpec({mode:'composite',basicDestinations:[{provider,accountId,rootId}]});
 const row=compile().rows.find(item=>item.basicTarget);
 assert.equal(row.role,'provider-action');
 assert.equal(row.parentId,null);
 assert.equal(row.label,'Dropbox');
 assert.equal(row.basicTarget.location,undefined);
 assert.deepEqual(resolveMenuAction(compile(),{itemId:row.id,context:'link',generation:1,acknowledgedGeneration:1}).action.basicTarget,
  {provider,accountId,rootId});
 identity=null;
 assert.equal(await read(),null);
 identity=[accountId,'other-root'];
 assert.equal((await read()).location,redownFolder);
 await assert.rejects(api.invoke('settings.setMenuDestination',input),{code:'AUTH_ACCOUNT_CHANGED'});
 identity=grant.identity;
 assert.equal((await read()).location,generalCloud);
 const isolated=createScreenshotRules({storage:setup().storage});
 await isolated.initializeVirgin();
 const isolatedAutomatic=await isolated.change('prove-default',{target:explicit,current:async()=>true});
 assert.equal(capturePlan({ids:screenshotIds(command),config:isolatedAutomatic,context,startedAt}).outputs[0].target.location,redownFolder);
 assert.equal(compile().rows.find(item=>item.basicTarget).actionId,row.actionId);
});

test('Google owned-folder discovery leaves an existing foreign REDOWN folder untouched',async()=>{
 const fixture=setup(),grant=fixture.grant('google');
 const legacy={...fixture.makeFolder('google','legacy-folder'),name:'REDOWN',appProperties:{redown:'drive-v1'}};
 fixture.rows.google.folders.push(legacy);
 const first=await fixture.destinations().prepare('google',grant);
 assert.equal(first.state,'ready');
 assert.equal(fixture.rows.google.folders.length,2);
 assert.equal(fixture.rows.google.folders[1].name,'redown');
 assert.deepEqual(fixture.rows.google.folders[0],legacy);
 const second=await fixture.destinations().prepare('google',grant,{force:true});
 assert.equal(second.state,'ready');
 assert.equal(second.folder.id,first.folder.id);
 assert.equal(fixture.rows.google.createCount,1);
});

test('Google app-owned folder rediscovery after local settings loss does not create another folder',async()=>{
 const fixture=setup(),grant=fixture.grant('google');
 const folder=fixture.makeFolder('google','already-created');
 fixture.rows.google.folders.push(folder);
 const result=await fixture.destinations().prepare('google',grant);
 assert.equal(result.state,'ready');
 assert.equal(result.folder.id,folder.id);
 assert.equal(result.preparationStage,'ready');
 assert.equal(fixture.rows.google.createCount,0);
});
test('Google folder creation rejection preserves a specific stage and HTTP status',async()=>{
 const fixture=setup(),grant=fixture.grant('google');
 fixture.controls.denyFolder='google';
 const result=await fixture.destinations().prepare('google',grant);
 assert.equal(result.state,'unavailable');
 assert.equal(result.preparationStage,'create');
 assert.equal(result.failureCode,'REDOWN_FOLDER_CREATION_REJECTED');
 assert.equal(result.httpStatus,403);
});
test('Google create readback accepts reserved ID despite delayed listing only with verified root',async()=>{
 const fixture=setup(),grant=fixture.grant('google');
 fixture.controls.hideGoogleFolderListing=true;
 const result=await fixture.destinations().prepare('google',grant);
 assert.equal(result.state,'ready');
 assert.equal(result.folder.id,fixture.rows.google.folders[0].id);
 assert.equal(fixture.rows.google.createCount,1);
 fixture.rows.google.folders[0].parents=['other-parent'];
 const moved=await fixture.destinations().prepare('google',grant,{force:true});
 assert.equal(moved.state,'unavailable');
 assert.equal(moved.failureCode,'REDOWN_FOLDER_UNVERIFIED');
 assert.equal(fixture.rows.google.createCount,1);
});

test('cached folder authentication failures cannot coalesce into an independent General Cloud claim',async()=>{
 const fixture=setup(),provider='dropbox',grant=fixture.grant(provider);
 const folder=makeTarget(fixture,provider,redownFolder);
 const root=makeTarget(fixture,provider,generalCloud);
 const bound=bindBasicScreenshotPlan(planFor([folder,root]),[
  {target:folder,readiness:{state:'unavailable',reason:'PROVIDER_AUTH_REVOKED'}},{target:root}
 ]).plan;
 assert.equal(bound.outputs.length,2);
 assert.equal(bound.outputs[0].effectiveDestination,undefined);
 const blocked=await transfer(fixture.transport(),bound,bound.outputs[0],{});
 assert.equal(blocked.state,'blocked');
 assert.equal(blocked.code,'PROVIDER_AUTH_REVOKED');
 assert.equal(fixture.rows[provider].files.length,0);
 const separate=await transfer(fixture.transport(),bound,bound.outputs[1],{});
 assert.equal(separate.state,'confirmed');
 assert.equal(fixture.rows[provider].files[0].parent,'root');
 const service=fixture.destinations();
 const repaired=createBasicScreenshotTransport({authorization:async()=>grant},fixture.adapters,service);
 const verified=await transfer(repaired,bound,bound.outputs[0],{},{retry:false});
 assert.equal(verified.state,'confirmed');
 assert.equal(fixture.rows[provider].files[1].parent,fixture.rows[provider].folders[0].id);
});
