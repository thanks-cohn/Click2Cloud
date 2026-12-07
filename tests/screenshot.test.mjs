import {exportHistory,validateHistoryPreferences} from '../src/history/model.mjs';
import {hasVerifiedSave} from '../src/history/verified-save.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {crc32,deflateSync} from 'node:zlib';
import {AUTH_SCOPES} from '../src/basic/lib/auth.js';
import {capturePlan,createScreenshotRules,screenshotCardBudget,screenshotDefaultCard,screenshotCommands,screenshotIds,screenshotTarget,websiteCondition} from '../src/screenshot/rules.mjs';
import {createBasicScreenshotTransport} from '../src/basic/lib/screenshot.js';
import {createScreenshotConnections} from '../src/screenshot/connections.mjs';
import {createScreenshotCapture} from '../src/screenshot/capture.mjs';
import {createChromeRegistrar} from '../src/chrome/registrar.mjs';
import {compileMenuSpec} from '../src/core/menu-spec.mjs';
import {createRemoteTransport} from '../src/cloudflare/transport.mjs';
import {createCloudflareOAuth} from '../src/auth/cloudflare-oauth.mjs';
import {createDirectScreenshotUpload} from '../src/cloudflare/screenshot-direct-upload.mjs';
import {createScreenshotRetryCache,screenshotRetryLifetime} from '../src/screenshot/retry-cache.mjs';
import {screenshotDigest} from '../src/cloudflare/screenshot-wire.mjs';
import {screenshotReceipt} from '../src/recorder/schema.mjs';
import {historyRecord} from '../src/history/model.mjs';
import {createRecorderHost} from '../src/recorder/host.mjs';
import {exportComplete} from '../src/recorder/export.mjs';
import {fixtureTarget,fixtureSecret,fixtureSession,localScreenshotWorker} from './fixtures/screenshot-worker.mjs';
import {createScreenshotBackground} from '../extension/screenshot-background.mjs';
import {screenshotFeedback,screenshotFeedbackIsError} from '../extension/screenshot-page.mjs';
import {retainedScreenshotOutput,matchScreenshotObject} from '../src/history/screenshot-output.mjs';

const folder=prefix=>({...fixtureTarget,prefix});
const rule=(destinations,websites=[],active=true)=>({ruleId:crypto.randomUUID(),name:'fixture',revision:1,websites,destinations,active});
const context={tabId:13,windowId:3,url:'https://mail.google.com/mail?x=1#inbox',documentId:'navigation-1'};
const png=await readFile(new URL('./fixtures/images/picture.png',import.meta.url));
const dataUrl='data:image/png;base64,'+png.toString('base64');
const bytesHash=await screenshotDigest(png);
const makePlan=(rules,dedup=true,source=context,oneOff)=>capturePlan({ids:screenshotIds(screenshotCommands[0]),config:{revision:3,rules,dedup},
 context:source,startedAt:new Date().toISOString(),oneOff});
const forSite=(kind,value)=>websiteCondition({kind,value});
const event=()=>{
 const observers=new Set();
 return {addListener:fn=>observers.add(fn),removeListener:fn=>observers.delete(fn),emit:(...args)=>{for(const fn of observers)fn(...args);},size:()=>observers.size};
};
function browserFixture(hook=()=>{},picture=dataUrl){
 let captures=0;
 const tab={id:context.tabId,windowId:context.windowId,url:context.url};
 const chrome={windows:{getLastFocused:async()=>({id:context.windowId,type:'normal',focused:true}),onFocusChanged:event()},
  tabs:{query:async()=>[tab],onActivated:event(),onUpdated:event(),onRemoved:event(),onReplaced:event(),
   captureVisibleTab:async(id,options)=>{assert.equal(id,context.windowId);assert.equal(options.format,'png');captures++;await hook(chrome);return picture;}},
  webNavigation:{getFrame:async()=>({documentId:context.documentId,url:tab.url,documentLifecycle:'active'}),onCommitted:event(),onHistoryStateUpdated:event()}};
 return {chrome,tab,captures:()=>captures};
}
const fixtureConnections={
 connected:async()=>[fixtureTarget,{...fixtureTarget,accountId:'other',connectionId:'cloudflare:other'}]
  .map(target=>({target,sessionId:fixtureSession})),
 bind:(plan,available)=>plan.outputs.map(output=>available.find(entry=>entry.target.accountId===output.target.accountId)),
};
const fixtureUploader=uploader=>({
 connections:fixtureConnections.connected,bind:fixtureConnections.bind,
 async deliver(input){
  const {sessionId}=await uploader.authority();
  if(input.binding&&input.binding.sessionId!==sessionId)
   return {outputId:input.output.outputId,state:'blocked',code:'AUTH_SESSION_CHANGED',recoverable:!!input.image};
  return uploader.deliver({...input,sessionId});
 },
});
function cacheFixture(){
 const files=new Map();
 return {store:async(id,image)=>files.set(id,image),read:async id=>files.get(id),remove:async id=>files.delete(id),files};
}
const store=()=>{
 const kept=new Map();
 return {kept,record:async job=>kept.set(job.plan.operationId,structuredClone(job)),read:async id=>structuredClone(kept.get(id))};
};
test('History resolves only the selected retained screenshot output and recognizes changed objects',()=>{
 const plan=makePlan([rule([folder('One/'),{...folder('Other/'),bucketName:'another-bucket'}])]);
 const outputs=plan.outputs.map(output=>({outputId:output.outputId,state:'confirmed',bytes:png.length,
  checksum:bytesHash,verification:'direct-r2-get-sha256'}));
 const row={kind:'screenshot-to-cloud',screenshot:{plan,outputs,captured:{bytes:png.length,sha256:bytesHash}}};
 const identity={operationId:plan.operationId,outputId:outputs[1].outputId};
 const result=retainedScreenshotOutput(row,identity);
 assert.equal(result.target.bucketName,'another-bucket');
 assert.equal(result.target.prefix,'Other/');
 assert.equal(result.key,plan.outputs[1].key);
 assert.equal(result.checksum,bytesHash);
 assert(matchScreenshotObject(result,{key:result.key,size:String(png.length)}));
 assert.equal(matchScreenshotObject(result,{key:plan.outputs[0].key,size:png.length}),false);
 assert.equal(matchScreenshotObject(result,{key:result.key,size:png.length+1}),false);
 assert.throws(()=>retainedScreenshotOutput(row,{...identity,operationId:crypto.randomUUID()}),{code:'RESULT_NOT_FOUND'});
 outputs[1].state='blocked';
 assert.equal(retainedScreenshotOutput(row,identity).confirmed,false);
 const bad=structuredClone(row);bad.screenshot.plan.outputs[1].key='Different/image.png';
 assert.throws(()=>retainedScreenshotOutput(bad,identity),{code:'SOURCE_SCOPE_MISMATCH'});
});
test('Screenshot R04–R08 and C01–C07 additivity, URL boundaries, OR, cardinality, and exact R2 identities',()=>{
 const google=rule([folder('photos/')],[forSite('domain','Google.COM.'),forSite('host','mail.google.com'),forSite('url',context.url)]);
 const all=rule([folder('general/')]);
 assert.equal(makePlan([google,all]).outputs.length,2);
 assert.equal(makePlan([google,all],true,{...context,url:'https://notgoogle.com/mail'}).outputs[0].target.prefix,'general/');
 assert.equal(makePlan([google],false).outputs.length,1);
 assert.equal(makePlan([google],true,{...context,url:'https://notgoogle.com'}),null);
 assert.equal(makePlan([rule([folder('exact/')],[forSite('url',context.url)])],true,{...context,url:context.url+'2'}),null);
 const many=Array.from({length:100},()=>rule([folder('photos/')]));
 assert.equal(makePlan(many).outputs.length,1);
 assert.equal(makePlan(many).outputs[0].ruleIds.length,100);
 assert.equal(new Set(makePlan(many,false).outputs.map(output=>output.key)).size,100);
 assert.equal(makePlan(many.map((item,index)=>({...item,destinations:[folder(index%3+'/')]}))).outputs.length,3);
 const sameName=rule([folder('Photos/'),folder('photos/'),{...folder('photos/'),bucketName:'other'},
  {...folder('photos/'),accountId:'other',connectionId:'cloudflare:other'}]);
 assert.equal(makePlan([sameName]).outputs.length,4);
 const oneOff=makePlan(many,false,context,folder('only/'));
 assert.equal(oneOff.outputs[0].target.prefix,'only/');
 assert.deepEqual(oneOff.matchedRuleIds,[]);
});
test('Screenshot R09–R13 config preserves 26+ rules, immutable IDs, explicit deletion and dedup preference',async()=>{
 const persisted={};let authorizationCount=0;
 const backend={get:async key=>({[key]:persisted[key]}),set:async values=>Object.assign(persisted,structuredClone(values))};
 const rules=createScreenshotRules({storage:backend,authorizeTarget:async()=>authorizationCount++});
 const first=await rules.read();assert(first.dedup);
 persisted.screenshotRulesV1={schemaVersion:1,revision:27,dedup:true,rules:Array.from({length:27},()=>rule([folder('same/')]))};
 const config=await rules.read(),edit=config.rules[26],other=config.rules[0];
 assert.equal(config.rules.length,27);
 const saved=await rules.change('save',{ruleId:edit.ruleId,expectedRevision:edit.revision,name:'Renamed',
  websites:[forSite('domain','example.com')],destinations:[folder('same/'),folder('same/'),folder('new/')]});
 assert.equal(saved.rules[26].ruleId,edit.ruleId);assert.equal(saved.rules[26].destinations.length,2);assert.equal(authorizationCount,1);
 await rules.change('toggle',{ruleId:edit.ruleId,active:false});
 await rules.change('dedup',{enabled:false});
 await rules.change('delete',{ruleId:other.ruleId});
 const reopened=await createScreenshotRules({storage:backend}).read();
 assert.equal(reopened.rules.length,26);assert.equal(reopened.rules.at(-1).name,'Renamed');
 assert.equal(reopened.rules.at(-1).active,false);assert.equal(reopened.dedup,false);
});
test('Screenshot S02–S09/C08–C10 dispatch preserves independent IDs, frozen plans, zero match, and tab-race protection',async()=>{
 let config={revision:1,dedup:true,rules:[rule([folder('A/')])]},uploads=[];
 const browser=browserFixture(),receipts=store();
 const uploader={authority:async()=>({sessionId:fixtureSession}),async deliver(input){
  uploads.push(input);
  assert(Object.isFrozen(input.output));
  config={...config,revision:config.revision+1,rules:[rule([folder('B/')])]};
  return {outputId:input.output.outputId,state:'confirmed',bytes:png.length};
 }};
 const runner=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>config},uploader:fixtureUploader(uploader),retryCache:cacheFixture(),...receipts});
 const a=await runner.start(screenshotCommands[0],browser.tab);
 const b=await runner.start(screenshotCommands[1],browser.tab);
 assert.equal(browser.captures(),2);assert.equal(uploads.length,2);
 assert.equal(a.plan.outputs[0].target.prefix,'A/');assert.equal(b.plan.outputs[0].target.prefix,'B/');
 for(const id of ['signalId','captureId','operationId'])assert.notEqual(a.plan[id],b.plan[id]);
 config={...config,rules:[],defaultHandled:true};
 assert.equal((await runner.start(screenshotCommands[0],browser.tab)).code,'SCREENSHOT_NO_MATCHING_RULES');
 assert.equal(browser.captures(),2);
 await runner.start('screenshot.one-off',browser.tab,{oneOff:folder('only/')});
 assert.equal(uploads.at(-1).output.target.prefix,'only/');
 browser.tab.url='chrome://extensions/';
 assert.equal((await runner.start(screenshotCommands[0],browser.tab)).code,'SCREENSHOT_PAGE_UNSUPPORTED');
 const race=browserFixture(chrome=>{chrome.tabs.onActivated.emit({windowId:context.windowId,tabId:85});});
 config={...config,rules:[rule([folder('A/')])]};
 const raced=createScreenshotCapture({chrome:race.chrome,rules:{read:async()=>config},uploader:fixtureUploader(uploader),retryCache:cacheFixture(),...receipts});
 assert.equal((await raced.start(screenshotCommands[1],race.tab)).code,'SCREENSHOT_PAGE_CHANGED');
 assert.equal(race.captures(),1);assert.equal(uploads.length,3);assert.equal(race.chrome.tabs.onActivated.size(),0);
});

test('B03 explicitly selected Local native commands use Local without remote history, retry bytes or upload work',async()=>{
 const browser=browserFixture(),receipts=store(),cache=cacheFixture(),feedback=[];
 const local=[];
 const runner=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>({dedup:true,rules:[rule([{provider:'local'}])]})},
  uploader:{connections:async()=>[],async deliver({output,bytes}){
   assert.deepEqual(output.target,{provider:'local'});
   assert.deepEqual(Buffer.from(bytes),png);
   local.push(output.outputId);
   return {state:'confirmed',outputId:output.outputId};
  }},
  retryCache:cache,record:job=>job.localOnly?undefined:receipts.record(job),
  transient:outcome=>feedback.push(outcome)});
 let completed=0;
 for(const count of [1,10,50,100]){
  const results=await Promise.all(Array.from({length:count},(_,i)=>runner.start(screenshotCommands[i%2],browser.tab)));
  assert.equal(results.filter(item=>item.state==='confirmed').length,Math.min(count,2));
  assert(results.every(item=>item.state==='confirmed'||item.code==='SCREENSHOT_BUSY'));
  completed+=Math.min(count,2);
  assert.equal(receipts.kept.size,0);
  assert.equal(cache.files.size,0);
  assert.equal(browser.captures(),completed);
  assert.equal(new Set(local).size,completed);
  assert.equal(browser.chrome.tabs.onActivated.size(),0);
 }
 assert(feedback.some(item=>item.code==='SCREENSHOT_BUSY'));
});

test('ordinary admission retains remote intent and never invents Local fallback',async()=>{
 const browser=browserFixture(),cache=cacheFixture(),receipts=store();
 const drive=screenshotTarget({provider:'google',accountId:'fixture-drive',location:'general-cloud'});
 const unrelated=screenshotTarget({provider:'dropbox',accountId:'fixture-dropbox',rootId:'fixture-root'});
 const local={provider:'local'};
 const primary=rule([drive]);
 let config={revision:1,dedup:false,rules:[primary,{...primary,ruleId:crypto.randomUUID()}]};
 let connections=[{target:unrelated}],discoveryFailure,deliveryFailure,reads=0;
 const {bind}=createScreenshotConnections({});
 const runner=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>config},
  uploader:{connections:async()=>{reads++;if(discoveryFailure)throw discoveryFailure;return connections;},bind,
   async deliver({output,bytes,binding}){
    assert.deepEqual(Buffer.from(bytes),png);
    return {outputId:output.outputId,state:deliveryFailure??(binding?'confirmed':'blocked')};
   }},
  retryCache:cache,...receipts});
 const start=(command=screenshotCommands[0],options)=>runner.start(command,browser.tab,options);
 const targets=result=>result.plan.outputs.map(output=>output.target.provider);
 const fallback=await start();
 assert.deepEqual(targets(fallback),['google','google']);
 assert.equal(fallback.state,'failed');
 assert.equal(fallback.code,'SCREENSHOT_DESTINATION_UNAVAILABLE');
 assert.equal(browser.captures(),0);
 assert.deepEqual(fallback.plan.matchedRuleIds,config.rules.map(item=>item.ruleId));
 assert.equal(fallback.plan.configurationVersion,1);
 assert.equal(cache.files.size,0);
 connections.push({target:drive});
 assert.deepEqual(targets(await start()),['google','google']);
 config={...config,rules:[rule([drive,unrelated])]};
 connections=[{target:drive}];
 assert.deepEqual(targets(await start()),['google','dropbox']);
 config={...config,rules:[rule([unrelated])]};
 const unavailable=await start();
 assert.deepEqual(targets(unavailable),['dropbox']);
 assert.equal(unavailable.code,'SCREENSHOT_DESTINATION_UNAVAILABLE');
 discoveryFailure=Object.assign(Error(),{code:'TEST_DISCOVERY_FAILED'});
 const failedDiscovery=await start();
 assert.equal(failedDiscovery.code,'TEST_DISCOVERY_FAILED');
 assert.deepEqual(targets(failedDiscovery),['dropbox']);
 config={...config,rules:[rule([local])]};
 const prior=reads;
 assert.deepEqual(targets(await start()),['local']);
 assert.equal(reads,prior);
 config={...config,rules:[rule([local,drive])]};
 assert.deepEqual(targets(await start()),['local','google']);
 discoveryFailure=null;
 assert.equal((await start(screenshotCommands[0],{oneOff:unrelated})).code,'SCREENSHOT_DESTINATION_UNAVAILABLE');
 config={...config,rules:[rule([drive])]};
 deliveryFailure='unknown';
 const uncertain=await start();
 assert.deepEqual(targets(uncertain),['google']);
 assert.equal(uncertain.state,'unknown');
});

test('retired provenance cannot route or suppress, and unmatched cards never elect a provider',async()=>{
 const browser=browserFixture(),receipts=store(),local={provider:'local'};
 const initialized=rule([folder('screenshots/')]);
 const manual={...rule([local]),name:'Default Screenshots',shortcut:screenshotCommands[0]};
 let config={revision:1,dedup:true,defaultHandled:true,automaticRuleId:initialized.ruleId,rules:[initialized]};
 const runner=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>config},retryCache:cacheFixture(),
  uploader:{connections:async()=>assert.fail('A retired or nonmatching card must not discover providers'),async deliver({output}){
   assert.deepEqual(output.target,local);
   return {outputId:output.outputId,state:'confirmed'};
  }},...receipts});
 const start=(command=screenshotCommands[0])=>runner.start(command,browser.tab);
 assert.equal((await start()).code,'SCREENSHOT_NO_MATCHING_RULES');
 config={...config,rules:[{...initialized,active:false},manual]};
 assert.deepEqual((await start()).plan.matchedRuleIds,[manual.ruleId]);
 assert.equal((await start(screenshotCommands[1])).code,'SCREENSHOT_NO_MATCHING_RULES');
 assert.equal(browser.captures(),1);
});

test('B02 10, 50 and 100 screenshot bursts bound capture, fan-out, feedback and listeners',async(t)=>{
 for(const count of [10,50,100]){
  const browser=browserFixture(),receipts=store(),cache=cacheFixture(),feedback=[];
  let release,entered,uploads=0,inFlight=0,peak=0;
  const holding=new Promise(resolve=>release=resolve),admitted=new Promise(resolve=>entered=resolve);
  const capture=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>({revision:1,dedup:true,rules:[rule([folder('a/'),folder('b/'),folder('c/'),folder('d/')]) ]})},
   uploader:{connections:fixtureConnections.connected,bind:fixtureConnections.bind,async deliver({output}){
    uploads++;inFlight++;peak=Math.max(peak,inFlight);if(inFlight===6)entered();
    await holding;inFlight--;return {outputId:output.outputId,state:'confirmed',bytes:png.length};
   }},retryCache:cache,...receipts,transient:value=>feedback.push(value)});
  const then=performance.now();
  const commands=Array.from({length:count},(_,i)=>capture.start(screenshotCommands[i%2],browser.tab));
  const busy=await Promise.all(commands.slice(2));
  const admissionMs=performance.now()-then;
  assert(busy.every(item=>item.code==='SCREENSHOT_BUSY'));
  await admitted;assert.equal(receipts.kept.size,2);
  assert.equal(browser.captures(),2);assert.equal(cache.files.size,2);
  release();const completed=await Promise.all(commands.slice(0,2));
  assert(completed.every(item=>item.state==='confirmed'));
  assert.equal(cache.files.size,0);assert.equal(uploads,8);assert.equal(inFlight,0);
  assert.equal(browser.chrome.tabs.onActivated.size(),0);assert.equal(feedback.length,1);
  t.diagnostic(JSON.stringify({commands:count,accepted:2,busy:busy.length,peakUploadTasks:peak,blobBytes:2*png.length,busyAdmissionMs:Number(admissionMs.toFixed(2))}));
 }
});

test('B04 screenshot admitted before an OAuth change remains one truthful blocked History operation',async()=>{
 const browser=browserFixture(),receipts=store(),cache=cacheFixture(),states=[];
 const runner=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>({revision:1,dedup:true,rules:[rule([folder('a/')])]})},
  uploader:fixtureUploader({authority:async()=>({sessionId:'other-session'}),deliver:async()=>assert.fail('Changed session cannot write')}),
  retryCache:cache,...receipts,record:async job=>{states.push([job.plan.operationId,job.state]);await receipts.record(job);}});
 const job=await runner.start(screenshotCommands[0],browser.tab);
 assert.equal(job.state,'blocked');assert.equal(job.outputs[0].code,'AUTH_SESSION_CHANGED');
 assert.equal(receipts.kept.size,1);assert.equal(cache.files.size,1);
 assert.equal(states[0][1],'pending');assert.equal(states.at(-1)[1],'blocked');
 assert(states.every(([id])=>id===job.plan.operationId));
});

test('B08 pending screenshot uploads do not prevent cold native registration or independent gesture dispatch',async()=>{
 const browser=browserFixture(),receipts=store(),cache=cacheFixture();
 const rendered=new Map(),listeners=new Set();
 const chrome={runtime:{},contextMenus:{create(row,cb){rendered.set(row.id,row);cb();},
  update(id,props,cb){rendered.set(id,{...rendered.get(id),...props});cb();},removeAll(){assert.fail('A wake must preserve registered entries');},
  onClicked:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)}}};
 const spec=compileMenuSpec({mode:'composite'});
 const route=spec.rows.find(row=>row.providerAction==='cloudflare');
 let nativeReceipt,release,started;
 const upload=new Promise(resolve=>release=resolve),active=new Promise(resolve=>started=resolve);
 const capture=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>({revision:1,dedup:true,rules:[rule([folder('mix/')])]})},
  uploader:{connections:fixtureConnections.connected,bind:fixtureConnections.bind,async deliver({output}){started();await upload;return {outputId:output.outputId,state:'confirmed'};}},
  retryCache:cache,...receipts});
 const owner=()=>createChromeRegistrar({chrome,readRegistration:async()=>nativeReceipt,persist:async value=>{nativeReceipt=value;},
  dispatch:async action=>({state:'blocked',code:action.providerAction==='cloudflare'?'LOGIN_REQUIRED':'UNEXPECTED_PROVIDER'})});
 let registrar=owner();await registrar.apply(spec);
 const screenshot=capture.start(screenshotCommands[0],browser.tab);
 await active;
 registrar.close();registrar=owner();
 assert.equal((await registrar.apply(spec)).state,'completed');
 assert.equal((await registrar.handleClick({menuItemId:route.id,pageUrl:'https://example.org'})).code,'LOGIN_REQUIRED');
 assert.equal(rendered.size,spec.rows.length);assert.equal(listeners.size,1);
 release();assert.equal((await screenshot).state,'confirmed');
 assert.equal(cache.files.size,0);assert.equal(browser.chrome.tabs.onActivated.size(),0);
});

test('Screenshot W01/W02/W05/W07 actual local workerd one image, distinct R2 objects, lost HTTP ACK and unsupported bucket',async()=>{
 const worker=await localScreenshotWorker();
 try{
  const bodies=[];
  const plannedTargets=[folder('One/'),folder('Two/'),folder('Three/'),{...folder('One/'),bucketName:'other'}];
  const plan={state:'ready',url:'https://screenshot.fixture.workers.dev',accountId:fixtureTarget.accountId,bucketName:fixtureTarget.bucketName,
   protocol:'click2cloud-remote-2',secret:fixtureSecret,codeDigest:'screenshot-fixture'};
  const transport=createRemoteTransport({expectedCodeDigest:plan.codeDigest,oauth:{authority:async()=>({sessionId:fixtureSession,
   accounts:[{id:fixtureTarget.accountId}]})},lookup:async()=>plan,verifyAuthority:async()=>true,fetch:async(url,input)=>{
    const path=new URL(url).pathname;
    bodies.push(path);
    const response=await worker.dispatchFetch('https://fixture.invalid'+path,{...input,body:input.body instanceof Blob?await input.body.arrayBuffer():input.body});
    if(path==='/screenshot'){assert.equal(response.status,200);await response.text();throw Error('lost HTTP acknowledgment');}
    return response;
   }});
  async function legacyTransfer(rules,dedup=true){
   const plan=makePlan(rules,dedup),selection=await transport.resolveScreenshotTargets(plan.outputs);
   const data={plan,selection,image:new Blob([png],{type:'image/png'}),byteLength:png.length,imageDigest:bytesHash};
   await assert.rejects(()=>transport.deliverScreenshot(data),{code:'SCREENSHOT_WORKER_RESPONSE_LOST'});
   return {plan,outputs:[...await transport.deliverScreenshot({...data,verify:true}),...selection.excluded]};
  }
  const job=await legacyTransfer(plannedTargets.map(target=>rule([target])));
  assert.deepEqual(bodies,['/screenshot','/screenshot/verify']);
  assert.deepEqual(job.outputs.map(out=>out.state),['confirmed','confirmed','confirmed','blocked']);
  const bucket=await worker.getR2Bucket('STORAGE'),listed=await bucket.list();
  assert.equal(listed.objects.length,3);
  for(const [index,output] of job.outputs.slice(0,3).entries()){
   assert.equal(output.checksum,bytesHash);assert.equal(output.verification,'independent-r2-head-sha256');
   const saved=await bucket.get(job.plan.outputs[index].key);
   assert.deepEqual(Buffer.from(await saved.arrayBuffer()),png);
  }
  const repeated=Array.from({length:100},()=>rule([folder('Many/')]));
  for(const dedup of [true,false]){
   const count=dedup?1:100,requests=bodies.length;
   const capture=await legacyTransfer(repeated,dedup);
   assert.equal(capture.outputs.filter(output=>output.state==='confirmed').length,count);
   assert.equal(new Set(capture.plan.outputs.map(output=>output.key)).size,count);
   assert.deepEqual(bodies.slice(requests),['/screenshot','/screenshot/verify']);
  }
  assert.equal((await bucket.list({prefix:'Many/'})).objects.length,101);
  console.log('Screenshot workerd receipt '+JSON.stringify({captureId:job.plan.captureId,ruleIds:job.plan.matchedRuleIds,
   physicalFiles:listed.objects.length,outputs:job.outputs.map(({outputId,state,verification})=>({outputId,state,verification}))}));
 }finally{await worker.dispose();}
});

const itemGrants=['workers-r2-bucket-item.read','workers-r2-bucket-item.write'];
function directFixture(handler,{scopes=itemGrants,scopeEvidence='provider-returned',refreshToken}={}){
 const objects=new Map(),calls=[];
 const state={click2cloudOAuth:{sessionId:fixtureSession,accessToken:'test-token',expiresAt:Date.now()+3600000,
  scopeEvidence,scopes,refreshToken,accounts:[{id:fixtureTarget.accountId},{id:'other'}]}};
 const storage={get:async key=>({[key]:structuredClone(state[key])}),set:async values=>Object.assign(state,structuredClone(values))};
 const oauth=createCloudflareOAuth({chrome:{storage:{local:storage,session:storage}},async fetch(url,options){
  const address=new URL(url);
  if(address.hostname==='dash.cloudflare.com')
   return Response.json({access_token:'new-test-token',expires_in:3600,scope:itemGrants.join(' ')});
  const path=address.pathname,parts=path.split('/'),key=parts.slice(9).map(decodeURIComponent).join('/');
  const call={path,key,account:parts[4],bucket:parts[7],method:options.method??'GET',token:options.headers.get('authorization')};
  calls.push(call);
  const identity=path;
  const failure=await handler?.({call,objects,state,identity});
  if(failure)return failure;
  if(call.method==='PUT'){
   assert.equal(options.headers.get('content-type'),'image/png');
   assert(options.body instanceof Blob);assert.equal(options.body.type,'image/png');
   assert.equal(options.headers.get('if-none-match'),'*');
   objects.set(identity,Buffer.from(await options.body.arrayBuffer()));
   return Response.json({success:true,result:{key,size:String(options.body.size)}});
  }
  return objects.has(identity)?new Response(objects.get(identity),{headers:{'content-type':'image/png'}}):new Response(null,{status:404});
 }});
 return {oauth,uploader:createDirectScreenshotUpload(oauth,{backoff:async()=>{}}),calls,objects,state};
}
test('Screenshot completion and retry send Shelf and History results without desktop notifications',async()=>{
 let failCapture=false, denyUpload=false, terminal;
 const browser=browserFixture(()=>{if(failCapture)throw Error('Capture unavailable');});
 const provider=directFixture(({call})=>{
  if(!call.path.includes('/objects'))return Response.json({success:true,result:{name:fixtureTarget.bucketName}});
  if(call.method==='PUT'&&denyUpload)return Response.json({success:false,errors:[{code:10000}]},{status:403});
 });
 const saved=new Map(), settings={}, notices=[];
 const local={get:async key=>({[key]:settings[key]}),set:async update=>Object.assign(settings,structuredClone(update))};
 Object.assign(browser.chrome,{storage:{local},runtime:{
  getURL:path=>'chrome-extension://fixture/'+path,
  async sendMessage(message){if(message.channel==='screenshot-result'&&message.state!=='uploading')setImmediate(()=>terminal?.(message));}
 },notifications:{async create(...args){notices.push(args);}}});
 const background=createScreenshotBackground({chrome:browser.chrome,oauth:provider.oauth,screenshotConnections:fixtureConnections,retryCache:cacheFixture(),
  current:{read:async()=>({product:{cloudflare:{}}}),recordRemoteResult:async job=>saved.set(job.operationId,structuredClone(job)),readRemoteResult:async id=>saved.get(id)},
  fileApi:{noteRemoteWrite(){}}});
 await background.request('save',{name:'Quiet test',websites:[],destinations:[folder('quiet/')]});
 async function capture(command){
  const result=new Promise(resolve=>{terminal=resolve;});
  background.onCommand(command,browser.tab);
  return result;
 }
 assert.equal((await capture(screenshotCommands[0])).state,'confirmed');
 denyUpload=true;
 assert.equal((await capture(screenshotCommands[1])).state,'blocked');
 const blocked=[...saved.values()].at(-1);
 denyUpload=false;
 const feedback=new Promise(resolve=>{terminal=resolve;});
 await background.request('retry',{operationId:blocked.operationId});
 assert.equal((await feedback).state,'confirmed');
 assert.equal(saved.get(blocked.operationId).screenshot.state,'confirmed');
 failCapture=true;
 assert.equal((await capture(screenshotCommands[0])).state,'failed');
 assert.equal(saved.size,3);
 assert.deepEqual(notices,[]);
});
test('REDOWN-NOTICE-ISOLATION: terminal screenshot acknowledgements cannot own capture, retry or reconcile slots', {timeout:10000},async()=>{
 for(const method of ['capture','retry','reconcile']){
  const browser=browserFixture(),rows=new Map(),settings={},messages=[];
  const cache=cacheFixture();
  let seed=method!=='capture',report,quotaNotices=0,release;
  const held=new Promise(resolve=>{release=resolve;});
  const provider=directFixture(({call})=>{
   if(!call.path.includes('/objects'))return Response.json({success:true,result:{name:fixtureTarget.bucketName}});
   if(seed&&call.method===(method==='retry'?'PUT':'GET'))
    return Response.json({success:false,errors:[{code:10000}]},{status:403});
  });
  const local={get:async key=>({[key]:settings[key]}),set:async update=>Object.assign(settings,structuredClone(update))};
  Object.assign(browser.chrome,{storage:{local},runtime:{sendMessage(message){
   if(message.channel!=='screenshot-result'||message.state==='uploading')return Promise.resolve();
   messages.push(message);
   report?.(message);
   return seed?Promise.resolve():held;
  }}});
  const host=createScreenshotBackground({chrome:browser.chrome,oauth:provider.oauth,screenshotConnections:fixtureConnections,
   retryCache:cache,current:{recordRemoteResult:async row=>rows.set(row.operationId,structuredClone(row)),
    readRemoteResult:async id=>structuredClone(rows.get(id))},fileApi:{noteRemoteWrite(){}},
   onStorageFull(){quotaNotices++;return held;}});
  await host.request('save',{name:'Isolation',websites:[],destinations:[folder('isolation/')]});
  function observeNext(count){
   const observed=[];
   return new Promise(resolve=>{report=event=>{observed.push(event);if(observed.length===count)resolve(observed);};});
  }
  function start(count){
   const observed=observeNext(count);
   for(let i=0;i<count;i++)host.onCommand(screenshotCommands[0],browser.tab);
   return observed;
  }
  function verify(event){
   assert.equal(event.state,'confirmed',method);
   assert.equal(event.recorded,true);
   const receipt=rows.get(event.operationId).screenshot;
   assert.equal(receipt.state,'confirmed');
   assert.ok(receipt.finishedAt);
   const [output]=receipt.outputs;
   assert.equal(output.checksum,bytesHash);
   const [plan]=receipt.plan.outputs;
   const saved=[...provider.objects].find(([path])=>decodeURIComponent(path).endsWith('/'+plan.key))?.[1];
   assert.deepEqual(saved,png);
  }
  let work=[];
  try{
   let pair;
   if(seed){
    const seeds=await start(2);
    assert(seeds.every(event=>event.recorded&&event.state!=='confirmed'&&!event.transient));
    seed=false;
    const observed=observeNext(2);
    work=seeds.map(({operationId})=>host.request(method,{operationId}));
    pair=await observed;
    if(method==='reconcile')assert.equal(provider.calls.filter(call=>call.method==='PUT').length,2);
   }else pair=await start(2);
   pair.forEach(verify);
   const [third]=await start(1);
   verify(third);
   if(work.length)assert.deepEqual((await Promise.all(work)).map(job=>job.state),['confirmed','confirmed']);
   assert.equal(new Set([...pair,third].map(event=>event.operationId)).size,3);
   assert.equal(provider.objects.size,3);
   assert.equal(cache.files.size,0);
   assert.equal(quotaNotices,0);
   assert.equal(messages.length,method==='capture'?3:5);
   assert.equal(browser.chrome.tabs.onActivated.size(),0);
  }finally{
   release();
   await Promise.allSettled(work);
  }
 }
});

function directRunner(fixture,targetRules,options={}){
 const {browser=browserFixture(),receipts=store(),cache=cacheFixture(),dedup=true,record}=options;
 const runner=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>({revision:1,dedup,rules:targetRules})},
  uploader:fixtureUploader(fixture.uploader),retryCache:cache,...receipts,...(record?{record}:{})});
 return {runner,browser,receipts,cache};
}
test('Direct R2 makes exact encoded PUT and GET for PNG, with item grants and without any Worker record',async()=>{
 const fixture=directFixture();
 const target={...folder("Screenshots/日 #! stray..dots/"),bucketName:'redown'};
 const {runner,browser}=directRunner(fixture,[rule([target])]);
 const job=await runner.start(screenshotCommands[0],undefined);
 assert.equal(browser.captures(),1);
 assert.equal(job.state,'confirmed');
 const output=job.outputs[0];
 assert.equal(output.checksum,bytesHash);
 assert.equal(output.bytes,png.length);
 assert.equal(output.verification,'direct-r2-get-sha256');
 assert.deepEqual(fixture.calls.map(call=>call.method),['PUT','GET']);
 assert.match(fixture.calls[0].path,/\/redown\/objects\/Screenshots\/%E6%97%A5%20%23%21%20stray%2E%2Edots\/Screenshot-/);
 assert.equal(fixture.calls[0].key,job.plan.outputs[0].key);
 assert.deepEqual([...fixture.objects.values()],[png]);
 const limited=directFixture(undefined,{scopes:[itemGrants[0]]});
 const blocked=await directRunner(limited,[rule([target])]).runner.start(screenshotCommands[0]);
 assert.equal(blocked.outputs[0].code,'INSUFFICIENT_SCOPE');
 assert.equal(limited.calls.length,0);
 const inferred=directFixture(undefined,{scopes:[],scopeEvidence:'oauth-default-requested'});
 const accepted=await directRunner(inferred,[rule([target])]).runner.start(screenshotCommands[0]);
 assert.equal(accepted.state,'confirmed');
});
test('Direct R2 updates expired OAuth using the existing wrapper and GET after a rejected PUT',async()=>{
 const fixture=directFixture(({call})=>call.token==='Bearer test-token'?
  Response.json({success:false,errors:[{code:10000,message:'Token has expired'}]},{status:401}):null,{refreshToken:'test-refresh'});
 const job=await directRunner(fixture,[rule([folder('screenshots/')])]).runner.start(screenshotCommands[0]);
 assert.equal(job.state,'confirmed');
 assert.deepEqual(fixture.calls.map(({method,token})=>[method,token]),[
  ['PUT','Bearer test-token'],['GET','Bearer new-test-token'],['PUT','Bearer new-test-token'],['GET','Bearer new-test-token']
 ]);
});
test('Direct R2 multi-target across accounts and buckets keeps confirmed results untouched on partial retry',async()=>{
 let denied=true;
 const fixture=directFixture(({call})=>call.key.startsWith('broken/')&&call.method==='PUT'&&denied?
  Response.json({success:false,errors:[{code:10000,message:'private bucket access denied'}]},{status:403}):null);
 const targets=[folder('first/'),{...folder('broken/'),bucketName:'redown'},{
  ...folder('last/'),accountId:'other',connectionId:'cloudflare:other'}];
 const browser=browserFixture(),receipts=store(),cache=cacheFixture(),options={browser,receipts,cache};
 const create=()=>directRunner(fixture,[rule(targets)],options).runner;
 const job=await create().start(screenshotCommands[0],browser.tab);
 assert.equal(job.state,'partial');
 assert.deepEqual(job.outputs.map(output=>output.state),['confirmed','blocked','confirmed']);
 assert.equal(job.outputs[1].code,'R2_BUCKET_ACCESS_DENIED');
 assert.equal(job.outputs[1].httpStatus,403);
 assert.deepEqual(job.outputs[1].providerCodes,[10000]);
 assert.equal(fixture.calls.filter(call=>call.method==='PUT').length,3);
 assert.deepEqual(new Set(fixture.calls.map(call=>call.account)),new Set([fixtureTarget.accountId,'other']));
 const beforeCheck=fixture.calls.length;
 const checked=await create().retry(job.plan.operationId,{readOnly:true});
 assert.equal(checked.state,'partial');
 assert(checked.outputs[1].recoverable);
 assert.deepEqual(fixture.calls.slice(beforeCheck).map(call=>call.method),['GET']);
 denied=false;
 const retried=await create().retry(job.plan.operationId);
 assert.equal(retried.state,'confirmed');
 assert.equal(browser.captures(),1);
 assert.deepEqual(retried.plan.outputs,job.plan.outputs);
 assert.deepEqual([retried.outputs[0],retried.outputs[2]],[job.outputs[0],job.outputs[2]]);
 assert.deepEqual(fixture.calls.slice(-3).map(call=>[call.method,call.key]),[['GET',job.plan.outputs[1].key],['PUT',job.plan.outputs[1].key],['GET',job.plan.outputs[1].key]]);
 assert.deepEqual(screenshotReceipt(retried,{secure:true}).traceGaps,[]);
});
test('Direct R2 dedup is per capture and off produces a unique PNG for each matching rule',async()=>{
 const fixture=directFixture(),browser=browserFixture();
 const targetRules=[rule([folder('same/')]),rule([folder('same/')])];
 const a=await directRunner(fixture,targetRules,{browser}).runner.start(screenshotCommands[0]);
 const b=await directRunner(fixture,targetRules,{browser,dedup:false}).runner.start(screenshotCommands[1]);
 assert.equal(a.state,'confirmed');assert.equal(b.state,'confirmed');
 assert.notEqual(a.plan.captureId,b.plan.captureId);
 assert.equal(a.plan.outputs.length,1);assert.equal(a.plan.outputs[0].ruleIds.length,2);
 assert.equal(b.plan.outputs.length,2);
 assert.equal(browser.captures(),2);
 assert.equal(fixture.calls.filter(call=>call.method==='PUT').length,3);
 assert.equal(fixture.objects.size,3);
 assert([...fixture.objects.values()].every(bytes=>bytes.equals(png)));
});
test('Direct R2 lost PUT response reconciles equal bytes, retries absence once and never overwrites a conflict',async()=>{
 for(const mode of ['written','absent','conflict']){
  let first=true;
  const fixture=directFixture(({call,objects,identity})=>{
   if(call.method==='PUT'&&first){
    first=false;
    if(mode==='written')objects.set(identity,png);
    if(mode==='conflict')objects.set(identity,Buffer.from('wrong object'));
    throw Error('response lost');
   }
  });
  const job=await directRunner(fixture,[rule([folder('screenshots/')])]).runner.start(screenshotCommands[0]);
  assert.deepEqual(fixture.calls.map(call=>call.method),mode==='absent'?['PUT','GET','PUT','GET']:['PUT','GET']);
  assert.equal(new Set(fixture.calls.map(call=>call.path)).size,1);
  assert.equal(job.state,mode==='conflict'?'failed':'confirmed');
  if(mode==='conflict'){
   assert.equal(job.outputs[0].code,'R2_OBJECT_CONFLICT');
   assert.equal(job.outputs[0].recoverable,false);
  }
 }
});
test('Direct R2 rejects accepted PUT with absent bytes, wrong key, wrong size, wrong digest or a false success envelope',async()=>{
 for(const mode of ['absent','key','size','digest','envelope']){
  const fixture=directFixture(({call,identity,objects})=>{
   if(call.method==='PUT'){
    if(!['absent','envelope'].includes(mode))objects.set(identity,mode==='size'?Buffer.concat([png,png]):
     mode==='digest'?Buffer.from(png).fill(1):png);
    return Response.json({success:mode!=='envelope',result:{key:mode==='key'?'wrong.png':call.key,size:png.length}});
   }
  });
  const job=await directRunner(fixture,[rule([folder('screenshots/')])]).runner.start(screenshotCommands[0]);
  assert.notEqual(job.state,'confirmed',mode);
  if(job.state==='failed')assert.equal(historyRecord({kind:'screenshot-to-cloud',screenshot:job}).statusLabel,'Delivery failed');
  assert.equal(job.outputs[0].code,({absent:'R2_OBJECT_UNCONFIRMED',key:'R2_UPLOAD_METADATA_MISMATCH',
   size:'R2_OBJECT_CONFLICT',digest:'R2_OBJECT_CONFLICT',envelope:'R2_API_REJECTED'})[mode]);
 }
});
test('Direct R2 retries frozen bytes only, expires the real cache policy and tolerates recording failure',async()=>{
 let clock=Date.now();
 const entries=new Map();
 const cache=createScreenshotRetryCache({open:async()=>({
  keys:async()=>[...entries.keys()],match:async key=>entries.get(key)?.clone(),
  put:async(key,response)=>entries.set(key,response),delete:async key=>entries.delete(key)
 })},()=>clock);
 const fixture=directFixture(({call})=>call.method==='PUT'?new Response(null,{status:503}):null);
 const {runner,browser}=directRunner(fixture,[rule([folder('retry/')])],{cache});
 const first=await runner.start(screenshotCommands[0]);
 assert.equal(first.outputs[0].state,'pending');
 assert.equal(first.outputs[0].recoverable,true);
 assert.equal(fixture.calls.filter(call=>call.method==='PUT').length,2);
 clock+=screenshotRetryLifetime;
 const expired=await runner.retry(first.plan.operationId);
 assert.equal(expired.outputs[0].code,'SCREENSHOT_ORIGINAL_UNAVAILABLE');
 assert.equal(expired.originalUnavailable,true);
 assert.equal(expired.outputs[0].recoverable,false);
 assert.equal(browser.captures(),1);
 assert.equal(fixture.calls.filter(call=>call.method==='PUT').length,2);
 const logged=directRunner(directFixture(),[rule([folder('ok/')])],{record:async()=>{throw Error('recorder quota');}});
 assert.equal((await logged.runner.start(screenshotCommands[0])).state,'confirmed');
});
test('Direct R2 does not silently follow a changed Cloudflare session during readback or retry',async()=>{
 const fixture=directFixture(({call,state})=>{
  if(call.method==='PUT')state.click2cloudOAuth.sessionId='different-session';
 });
 const {runner}=directRunner(fixture,[rule([folder('screenshots/')])]);
 const job=await runner.start(screenshotCommands[0]);
 assert.equal(job.outputs[0].code,'AUTH_SESSION_CHANGED');
 assert.deepEqual(fixture.calls.map(call=>call.method),['PUT']);
 fixture.state.click2cloudOAuth.accounts=[{id:'other'}];
 const retried=await runner.retry(job.plan.operationId);
 assert.equal(retried.outputs[0].code,'WRONG_ACCOUNT');
 assert.equal(fixture.calls.length,1);
});
test('Chrome capture failures have distinct stage/code classifications and no R2 requests',async()=>{
 for(const [mode,code,stage,errorName] of [
  ['url','TAB_URL_UNAVAILABLE','tab-observation',null],
  ['unsupported','SCREENSHOT_PAGE_UNSUPPORTED','page-eligibility',null],
  ['permission','CHROME_CAPTURE_PERMISSION_DENIED','capture-api','chrome-permission-denied'],
  ['rate','SCREENSHOT_CAPTURE_RATE_LIMIT','capture-api','chrome-rate-limit'],
  ['race','SCREENSHOT_PAGE_CHANGED','tab-observation',null],
  ['png','SCREENSHOT_PNG_INVALID','png-validation',null]
 ]){
  const fixture=directFixture();
  const browser=browserFixture(chrome=>{
   if(mode==='permission')throw Error('The activeTab permission was denied: https://private.example?token=secret');
   if(mode==='rate')throw Error('MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND');
   if(mode==='race')chrome.tabs.onActivated.emit({windowId:context.windowId,tabId:999});
  });
  if(mode==='url')delete browser.tab.url;
  if(mode==='unsupported')browser.tab.url='chrome://version';
  if(mode==='png')browser.chrome.tabs.captureVisibleTab=async()=>'data:image/png;base64,AA==';
  const {runner}=directRunner(fixture,[rule([folder('screenshots/')])],{browser});
  const job=await runner.start(screenshotCommands[0],browser.tab);
  const secure=screenshotReceipt(job,{secure:true});
  assert.equal(secure.code,code,mode);
  assert.equal(secure.failureStage,stage,mode);
  assert.equal(secure.trace.at(-1).browserError,errorName,mode);
  assert(!JSON.stringify(secure).includes('private.example'));
  assert.equal(fixture.calls.length,0);
 }
});
test('first ready proof wins once, explicit Local and known configuration loss fence late proof',async()=>{
 const persisted={};
 const storage={get:async key=>({[key]:structuredClone(persisted[key])}),set:async values=>Object.assign(persisted,structuredClone(values))};
 const target=screenshotTarget({provider:'google',accountId:'wanted',location:'redown-folder'});
 const other=screenshotTarget({provider:'onedrive',accountId:'other',rootId:'root',location:'redown-folder'});
 const local={provider:'local'};
 const open=()=>createScreenshotRules({storage,authorizeTarget:async()=>{}});
 let rules=open();
 await rules.initializeVirgin();
 const initial=await rules.read();
 assert.equal(initial.onboardingVirgin,true);
 assert.deepEqual(await rules.change('prove-default',{target,current:async()=>false}),initial);
 rules=open();
 const [winner,late]=await Promise.all([rules.change('prove-default',{target:other,current:async()=>true}),
  rules.change('prove-default',{target,current:async()=>true})]);
 assert.deepEqual(winner,late);
 assert.deepEqual(screenshotDefaultCard(winner).destinations,[other]);
 const configured=await rules.change('select-default',{target:local});
 assert.deepEqual(await rules.change('prove-default',{target,current:async()=>true}),configured);
 const card=screenshotDefaultCard(configured);
 await rules.change('toggle',{ruleId:card.ruleId,active:false});
 assert.equal(screenshotDefaultCard(await rules.change('prove-default',{target,current:async()=>true})).active,false);
 await rules.change('delete',{ruleId:card.ruleId});
 assert.equal((await rules.change('prove-default',{target,current:async()=>true})).rules.length,0);
 delete persisted.screenshotRulesV1;
 rules=open();
 assert.equal((await rules.change('prove-default',{target,current:async()=>true})).revision,0);
});

test('Screenshot W08 scoped RAW and SECURE ZIP receipts preserve IDs and redact sensitive URLs and targets',async()=>{
 const browser=browserFixture();browser.tab.url='https://secret.example/page?token=example-private-signature';
 const plan=makePlan([rule([folder('private-folder/')])],true,{...context,url:browser.tab.url});
 const job={plan,captured:{bytes:png.length,sha256:bytesHash},state:'confirmed',attempts:[],
  outputs:[{state:'confirmed',bytes:png.length,verification:'independent-r2-head-sha256',comparison:'match',checksum:bytesHash}]};
 const direct=await directRunner(directFixture(),[rule([folder('private-folder/')])],{browser}).runner.start(screenshotCommands[0]);
 const interrupted=structuredClone(direct);
 interrupted.trace=interrupted.trace.filter(event=>event.stage!=='R2_RESPONSE');
 assert.deepEqual(screenshotReceipt(interrupted,{secure:true}).traceGaps,[{stage:'R2_RESPONSE',outputId:direct.outputs[0].outputId}]);
 const stub={setDebug:async()=>{},ready:Promise.resolve()};
 const host=await createRecorderHost({chrome:{storage:{local:{get:async()=>({uiDebugMode:true})}}},recorder:stub,readScreenshotReceipts:async()=>[job,direct]});
 const call=async(method,params)=>{const value=await host.request({version:2,method,params});assert.equal(value.state,'completed',value.code);return value.data;};
 const snapshot=await call('snapshot',{scope:'screenshot-to-cloud'});
 const getPage=params=>call('page',{...params,snapshotId:snapshot.id});
 const secure=await exportComplete({snapshot,getPage,privacy:'SECURE'});
 const raw=await exportComplete({snapshot,getPage,privacy:'RAW',consent:true});
 const rawText=await raw.blob.text(),secureText=await secure.blob.text();
 assert.equal(raw.manifest.scope,'screenshot-to-cloud');
 assert.equal(secure.counts.transfersExported,2);
 assert.match(rawText,/example-private-signature|private-folder/);
 assert(!secureText.includes('secret.example')&&!secureText.includes('private-folder')&&!secureText.includes(bytesHash));
 assert(secureText.includes(plan.captureId)&&secureText.includes('independent-r2-head-sha256'));
 assert(secureText.includes(direct.plan.captureId)&&secureText.includes('direct-r2-get-sha256')&&secureText.includes('R2_READBACK'));
 assert.equal(screenshotReceipt(job,{secure:true}).outputs[0].comparison,'match');
 assert(!rawText.includes(png.toString('base64')));
});

test('an optional screenshot command assignment separates overlapping rules, and clearing restores both',async()=>{
 let saved;
 const storage={get:async()=>({screenshotRulesV1:saved}),set:async values=>{saved=structuredClone(values.screenshotRulesV1);}};
 const rules=createScreenshotRules({storage,authorizeTarget:async()=>{}});
 const websites=[forSite('domain','google.com')];
 const first=(await rules.change('save',{name:'Work',websites,destinations:[folder('work/')],shortcut:screenshotCommands[0]})).rules[0];
 const second=(await rules.change('save',{name:'Personal',websites,destinations:[folder('personal/')],shortcut:screenshotCommands[1]})).rules[0];
 const prefixes=(config,commandId)=>capturePlan({ids:screenshotIds(commandId),config,context,startedAt:new Date().toISOString()})
  .outputs.map(output=>output.target.prefix);
 assert.deepEqual(prefixes(await rules.read(),screenshotCommands[0]),['work/']);
 assert.deepEqual(prefixes(await rules.read(),screenshotCommands[1]),['personal/']);
 const updated=await rules.change('save',{...second,expectedRevision:second.revision,shortcut:''});
 assert.deepEqual(prefixes(updated,screenshotCommands[0]),['personal/','work/']);
 assert.deepEqual(prefixes(updated,screenshotCommands[1]),['personal/']);
 assert.equal(updated.rules[0].ruleId,second.ruleId);
 assert.deepEqual(updated.rules[1],first);
 await assert.rejects(rules.change('save',{...second,expectedRevision:second.revision,shortcut:screenshotCommands[0]}),{code:'SCREENSHOT_RULE_CHANGED'});
});

test('Both browser commands dispatch one capture to their matching saved rule',async()=>{
 const browser=browserFixture(),saved=new Map(),settings={};
 const provider=directFixture(({call})=>!call.path.includes('/objects')?
  Response.json({success:true,result:{name:fixtureTarget.bucketName}}):null);
 let notify;
 Object.assign(browser.chrome,{
  storage:{local:{get:async key=>({[key]:settings[key]}),set:async values=>Object.assign(settings,values)}},
  runtime:{getURL:path=>'chrome-extension://fixture/'+path,async sendMessage(message){
   if(message.channel==='screenshot-result'&&message.state!=='uploading')setImmediate(()=>notify(message));
  }},
 });
 const background=createScreenshotBackground({chrome:browser.chrome,oauth:provider.oauth,screenshotConnections:fixtureConnections,retryCache:cacheFixture(),
  current:{read:async()=>({product:{cloudflare:{}}}),recordRemoteResult:async row=>saved.set(row.operationId,structuredClone(row)),
   readRemoteResult:async id=>saved.get(id)},fileApi:{noteRemoteWrite(){}}});
 for(const [index,command] of screenshotCommands.entries())
  await background.request('save',{name:'Shortcut '+index,websites:[],destinations:[folder('command'+index+'/')],shortcut:command});
 for(const [index,command] of screenshotCommands.entries()){
  const result=new Promise(resolve=>{notify=resolve;});
  background.onCommand(command,browser.tab);
  const confirmed=await result;
  assert.equal(confirmed.state,'confirmed');
  const {plan,outputs}=saved.get(confirmed.operationId).screenshot;
  assert.equal(plan.commandId,command);
  assert.deepEqual(plan.outputs.map(output=>output.target.prefix),['command'+index+'/']);
  assert.equal(outputs.length,1);
 }
 assert.equal(browser.captures(),2);
 assert.equal(saved.size,2);
 assert.equal(provider.calls.filter(call=>call.method==='PUT').length,2);
});

test('History exports one multi-destination screenshot receipt in all formats and can omit it entirely',async()=>{
 const at=Date.parse('2026-11-20T17:00:00Z');
 const hostPageURL='https://capture.example/article?q=1';
 const plan=makePlan([rule([folder('one/'),folder('two/'),folder('three/')])]);
 const screenshot={plan,state:'partial',attempts:[],trace:[],outputs:plan.outputs.map((output,index)=>({
  outputId:output.outputId,state:index===0?'confirmed':'failed',bytes:png.length,verification:'direct-r2-get-sha256'
 }))};
 const saved=[{kind:'save',operationId:'ordinary',state:'failed',at},
  {kind:'screenshot-to-cloud',operationId:plan.operationId,state:'partial',at,screenshot,historyContext:{hostPageURL}}];
 for(const format of ['json','jsonl','csv'])for(const includeScreenshots of [true,false]){
  let text='',counts;
  for await(const part of exportHistory([saved.slice(0,1),saved.slice(1)],{format,includeScreenshots,onComplete:value=>{counts=value;},
   range:'custom',start:'2026-11-20',end:'2026-11-20',timezone:'UTC'}))text+=part;
  assert.deepEqual(counts,{operations:includeScreenshots?2:1,screenshots:Number(includeScreenshots)});
  assert(text.includes('ordinary'));
  assert.equal(text.includes(plan.operationId),includeScreenshots);
  assert.equal(text.includes(plan.outputs[2].outputId),includeScreenshots);
  assert.equal(text.includes(hostPageURL),includeScreenshots);
  if(format==='csv')assert.match(text.split('\r\n')[0],/"screenshot"/);
  if(format==='json'&&includeScreenshots){
   const record=JSON.parse(text).operations.find(row=>row.operationId===plan.operationId);
   assert.equal(record.screenshot.outputs.length,3);assert.equal(record.hostPageURL,hostPageURL);
  }
  if(format==='jsonl'&&includeScreenshots)
   assert.equal(text.trim().split('\n').map(JSON.parse).find(row=>row.operationId===plan.operationId).hostPageURL,hostPageURL);
  if(format==='csv'&&includeScreenshots){
   const cells=line=>line.match(/"(?:[^"]|"")*"/g);
   const [header,,,shot]=text.trim().split('\r\n').map(cells);
   assert.equal(shot[header.indexOf('"operationId"')],'"'+plan.operationId+'"');
   assert.equal(shot[header.indexOf('"hostPageURL"')],'"'+hostPageURL+'"');
  }
 }
});

test('Screenshot Host URL defaults to collapsed and validates only booleans',()=>{
 const old={range:'weekly',previews:'first',timezone:'America/Chicago'};
 assert.deepEqual(validateHistoryPreferences(old),{...old,expandScreenshotHostURL:false});
 assert.deepEqual(validateHistoryPreferences({...old,expandScreenshotHostURL:true}),{...old,expandScreenshotHostURL:true});
 assert.throws(()=>validateHistoryPreferences({...old,expandScreenshotHostURL:'true'}),/HISTORY_PREFERENCE_INVALID/);
});


test('Basic screenshot routing and History do not wait for a failing Cloudflare account',async()=>{
 const browser=browserFixture(),cached=cacheFixture(),rows=new Map(),messages=[];
 const key=id=>'redownRemoteBasicV1:auth:'+id;
 const change=event(),data={};
 let cloudCalls=0,providerCalls=0,waitForCapture;
 const local={get:async keys=>Object.fromEntries([keys].flat().map(key=>[key,structuredClone(data[key])])),
  set:async patch=>{
   const changes=Object.fromEntries(Object.entries(patch).map(([key,newValue])=>[key,{oldValue:data[key],newValue}]));
   Object.assign(data,structuredClone(patch));change.emit(changes,'local');
  }};
 Object.assign(browser.chrome,{storage:{local,onChanged:change},runtime:{async sendMessage(message){
  messages.push(message);
  if(message.channel==='screenshot-result'&&message.state!=='uploading')waitForCapture(message);
 }}});
 const connection=()=>createScreenshotConnections({chrome:browser.chrome,trustedStorage:async()=>{}});
 const connections=connection();
 const google={connected:true,identity:['drive-account'],screenshotConnectedAt:2,
  scopes:['https://www.googleapis.com/auth/drive.file']};
 const dropbox={connected:true,refreshToken:'fixture-only',identity:['dropbox-account','namespace'],screenshotConnectedAt:1,
  scopes:['account_info.read','files.metadata.read','files.content.write']};
 await local.set({[key('dropbox')]:dropbox});
 await local.set({[key('google')]:google});
 await local.set({click2cloudOAuth:{accessToken:'no-live-access',expiresAt:Date.now()+3600000,
  sessionId:fixtureSession,accounts:[{id:fixtureTarget.accountId}],screenshotConnections:[{id:fixtureTarget.accountId,at:3}]}});
 const basic=createBasicScreenshotTransport({
  authorization:async provider=>({identity:data[key(provider)].identity,accessToken:'local',isCurrent:()=>true})
 },Object.fromEntries(['google','dropbox'].map(provider=>[provider,{async upload(input){
  providerCalls++;
  assert.deepEqual(Buffer.from(input.bytes),png);
  input.onCommitting();input.onConfirming();
  return {confirmed:true,provider,id:'object-'+provider,name:input.filename,requestedName:input.filename,
   size:input.bytes.length,byteVerification:'provider-checksum'};
 }}])));
 let failCloud=false;
 const screenshot=createScreenshotBackground({chrome:browser.chrome,screenshotConnections:connections,basic,
  oauth:{async authority(){
   cloudCalls++;
   if(failCloud)throw Object.assign(Error(),{code:'REAUTH_REQUIRED'});
   return {sessionId:fixtureSession,accounts:[{id:fixtureTarget.accountId}]};
  },async request(){cloudCalls++;return Response.json({success:true,result:{name:fixtureTarget.bucketName}});}},
  current:{recordRemoteResult:async row=>{rows.set(row.operationId,structuredClone(row));return row;},
   readRemoteResult:async id=>rows.get(id)},fileApi:{noteRemoteWrite:()=>assert.fail('Basic did not write R2')},retryCache:cached});
 const capture=()=>{
  const terminal=new Promise(resolve=>{waitForCapture=resolve;});
  screenshot.onCommand(screenshotCommands[0],browser.tab);
  return terminal;
 };
 const dropboxTarget=screenshotTarget({provider:'dropbox',accountId:'dropbox-account',rootId:'namespace',location:'redown-folder'});
 await local.set({'redownRemoteBasicV1:destination:dropbox':{'["dropbox-account","namespace"]':{version:1,state:'ready',folder:{id:'fixture-folder'}}}});
 await screenshot.settings.initializeVirgin();
 await screenshot.completeDefault();
 const first=await capture();
 assert.equal(first.state,'confirmed');
 const row=rows.get(first.operationId);
 const [dropboxOutput]=row.screenshot.plan.outputs;
 assert.equal(dropboxOutput.target.provider,'dropbox');
 assert.equal((await screenshot.request('history-output',{operationId:first.operationId,outputId:dropboxOutput.outputId})).object.id,'object-dropbox');
 assert.equal(cloudCalls,0);
 assert.equal(screenshotReceipt(row.screenshot).outputs[0].verification,'provider-checksum');
 assert.deepEqual(screenshotReceipt(row.screenshot).traceGaps,[]);
 const explicit=screenshotTarget({provider:'google',accountId:'drive-account'});
 await screenshot.request('select-default',{target:explicit});
 const configured=await capture();
 assert.equal(rows.get(configured.operationId).screenshot.plan.outputs[0].target.provider,'google');
 await assert.rejects(screenshot.request('select-default',{target:null}),{code:'SCREENSHOT_AUTOMATIC_REQUIRES_DECISION'});
 await screenshot.request('select-default',{target:dropboxTarget});
 assert.equal((await connection().connected())[0].target.provider,'dropbox');
 await screenshot.request('diagnostics',{enabled:false});
 const off=rows.get((await capture()).operationId).screenshot;
 assert.equal(off.state,'confirmed');assert.deepEqual(off.trace,[]);
 assert.equal(cloudCalls,0);
 await screenshot.request('save',{name:'Mixed',websites:[],destinations:[fixtureTarget,explicit]});
 failCloud=true;
 const mixed=rows.get((await capture()).operationId).screenshot;
 assert.equal(mixed.state,'partial');
 assert.deepEqual(mixed.outputs.map(output=>output.state),['blocked','confirmed','confirmed']);
 assert.equal(providerCalls,5);
});

test('screenshot recorder faults preserve publication, operational History and evidence of missing traces',async()=>{
 const browser=browserFixture(),target=screenshotTarget({provider:'google',accountId:'fixture-account'});
 const kept=store();
 let failedWrites=0,uploads=0;
 const runner=createScreenshotCapture({chrome:browser.chrome,retryCache:cacheFixture(),read:kept.read,
  record:async job=>{
   if(job.trace.length){failedWrites++;throw Error('synthetic trace quota failure');}
   return kept.record(job);
  },rules:{read:async()=>({dedup:true,rules:[rule([target])]})},uploader:{
   connections:async()=>[{target}],bind:()=>[{target}],
   async deliver({output,bytes}){
    uploads++;
    assert.deepEqual(Buffer.from(bytes),png);
    return {outputId:output.outputId,state:'confirmed',bytes:png.length,method:'basic-provider-upload',
     providerAcknowledged:true,verification:'provider-checksum',objectId:'fixture',destination:target};
   }
  }});
 const job=await runner.start(screenshotCommands[0],browser.tab);
 assert.equal(job.state,'confirmed');assert.equal(uploads,1);assert(failedWrites>0);
 const retained=await kept.read(job.plan.operationId);
 assert.equal(retained.state,'confirmed');assert.deepEqual(retained.trace,[]);
 assert.equal(screenshotReceipt(retained).traceTruncated,true);
});

if(process.env.C2C_SCREENSHOT_DIAGNOSTICS_BENCHMARK==='1')
 test('measure screenshot observation overhead while retaining operational receipts',async t=>{
  const batches=[];
  const target=screenshotTarget({provider:'google',accountId:'fixture-account'});
  for(const enabled of [false,true,true,false]){
   const browser=browserFixture(),kept=store();
   let writes=0,storageBytes=0,traceBytes=0;
   const runner=createScreenshotCapture({chrome:browser.chrome,retryCache:cacheFixture(),read:kept.read,
    record:async job=>{
     writes++;storageBytes+=Buffer.byteLength(JSON.stringify(job));
     if(job.trace.length)traceBytes+=Buffer.byteLength(JSON.stringify(job.trace));
     await kept.record(job);
    },rules:{read:async()=>({rules:[rule([target])],dedup:true,diagnosticsEnabled:enabled})},uploader:{
     connections:async()=>[{target}],bind:()=>[{target}],
     async deliver({output,bytes,trace,persist}){
      trace('AUTHORIZATION','ok');await persist({commitStarted:true,safeRetry:false});
      trace('PROVIDER_ACKNOWLEDGED','ok',{bytes:bytes.length});await persist({providerAcknowledged:true});
      trace('BYTE_VERIFICATION','ok',{bytes:bytes.length});
      return {outputId:output.outputId,state:'confirmed',bytes:bytes.length,method:'basic-provider-upload',
       providerAcknowledged:true,verification:'provider-checksum',objectId:'fixture',destination:target};
     }
    }});
   const start=performance.now();
   for(let i=0;i<30;i++)assert.equal((await runner.start(screenshotCommands[0],browser.tab)).state,'confirmed');
   batches.push({enabled,elapsedMs:performance.now()-start,writes,storageBytes,traceBytes,verified:kept.kept.size});
  }
  t.diagnostic(JSON.stringify(batches));
 });

test('Local screenshot capture skips remote resolution and mixed capture retains only independently proven cloud output',async()=>{
 const fixture=browserFixture(),storage={},rows=new Map(),messages=[],local=[];
 const remote={provider:'google',accountId:'fixture-google',location:'general-cloud'};
 const localTarget={provider:'local'};
 assert.throws(()=>screenshotTarget({...localTarget,accountId:'cloud'}),{code:'SCREENSHOT_TARGET_INVALID'});
 const {chrome}=fixture;
 chrome.storage={local:{get:async key=>({[key]:storage[key]}),set:async values=>Object.assign(storage,structuredClone(values))}};
 chrome.runtime={sendMessage:async message=>{messages.push(message);}};
 let connectionReads=0,remoteWrites=0,exhausted=false;
 const host=createScreenshotBackground({chrome,oauth:{},fileApi:{},
  current:{async recordRemoteResult(row){rows.set(row.operationId,structuredClone(row));return row;},
   readRemoteResult:async id=>rows.get(id)},
  screenshotConnections:{connected:async()=>{connectionReads++;return [{target:remote,connected:true}];},
   bind:(plan,available)=>plan.outputs.map(({target})=>target.provider==='local'?{target}:available[0])},
  basic:{async deliver({output,bytes}){
   assert.deepEqual(Buffer.from(bytes),png);
   if(exhausted)return {outputId:output.outputId,state:'blocked',code:'REMOTE_ALLOWANCE_EXHAUSTED'};
   remoteWrites++;
   return {outputId:output.outputId,state:'confirmed',method:'basic-provider-upload',comparison:'match',
    objectId:'fixture-proof',verification:'provider-checksum',bytes:bytes.length,checksum:bytesHash};
  }},
  localSaves:{async screenshot(value){local.push(value);assert.deepEqual(Buffer.from(value.bytes),png);return {state:'complete'};}},
  retryCache:cacheFixture()});
 const command=async key=>{
  const prior=messages.filter(item=>item.channel==='screenshot-result'&&item.state!=='uploading').length;
  host.onCommand(key,fixture.tab);
  for(let attempt=0;attempt<100;attempt++){
   const settled=messages.filter(item=>item.channel==='screenshot-result'&&item.state!=='uploading');
   if(settled.length===prior+1)return settled.at(-1);
   await new Promise(resolve=>setTimeout(resolve,2));
  }
  assert.fail('No capture result');
 };
 await host.request('select-default',{target:localTarget});
 assert.deepEqual(screenshotDefaultCard(await host.request('read')).destinations,[localTarget]);
 assert.equal((await command(screenshotCommands[0])).confirmed,1);
 assert.equal((await command(screenshotCommands[1])).confirmed,1);
 assert.equal(connectionReads,0);assert.equal(remoteWrites,0);assert.equal(rows.size,0);
 const config=await host.request('save',{name:'Mixed',websites:[{kind:'all'}],destinations:[localTarget,remote]});
 assert.equal(config.rules.length,2);
 const mixed=await command(screenshotCommands[0]);
 assert.equal(mixed.confirmed,2);
 assert.equal(remoteWrites,1);assert.equal(local.length,3);
 assert.equal(local.at(-1).operationId,mixed.operationId);
 const receipt=rows.get(mixed.operationId).screenshot;
 assert.deepEqual(receipt.plan.outputs.map(output=>output.target.provider),['google']);
 assert.equal(receipt.outputs[0].objectId,'fixture-proof');
 assert.equal(receipt.state,'confirmed');
 assert.equal(hasVerifiedSave(rows.get(mixed.operationId)),true);
 exhausted=true;
 const blocked=await command(screenshotCommands[1]);
 assert.equal(blocked.confirmed,1);assert.equal(local.length,4);assert.equal(remoteWrites,1);
 assert.equal(rows.get(blocked.operationId).state,'blocked');
 assert.equal(hasVerifiedSave(rows.get(blocked.operationId)),false);
});

test('committed Local replaces the established R2 card through the existing command, writer and receipt boundaries', {timeout:10000}, async()=>{
 const provider=directFixture(({call})=>!call.path.includes('/objects')?
  Response.json({success:true,result:{name:call.bucket}}):null);
 const browser=browserFixture(),settings={},history=new Map(),downloads=new Map();
 const storage={get:async key=>({[key]:structuredClone(settings[key])}),
  set:async update=>Object.assign(settings,structuredClone(update))};
 const connection={target:folder('screenshots/'),sessionId:fixtureSession,connectedAt:1,selectedForSetup:true};
 connection.target={...connection.target,bucketName:'redown'};
 const authority=createScreenshotConnections({});
 let discovery=0,offline=false,terminal;
 const screenshotConnections={
  connected:async()=>{discovery++;if(offline)throw Object.assign(Error('Offline fixture'),{code:'FIXTURE_OFFLINE'});return [connection];},
  bind:authority.bind
 };
 Object.assign(browser.chrome,{storage:{local:storage},runtime:{
  async sendMessage(message){if(message.channel==='screenshot-result'&&message.state!=='uploading')terminal(message);}
 }});
 const background=createScreenshotBackground({chrome:browser.chrome,oauth:provider.oauth,screenshotConnections,retryCache:cacheFixture(),
  current:{recordRemoteResult:async job=>history.set(job.operationId,structuredClone(job)),readRemoteResult:async id=>history.get(id)},
  localSaves:{async screenshot(input){downloads.set(input.id,input);return {state:'complete'};}},
  fileApi:{noteRemoteWrite(){}}});
 await background.settings.initializeVirgin();
 await background.completeDefault();
 const fresh=await background.request('read');
 assert.equal(fresh.defaultOrigin,'first-connection');
 const run=command=>new Promise(resolve=>{terminal=resolve;background.onCommand(command,browser.tab);});
 const automaticResult=await run(screenshotCommands[0]);
 const automaticReceipt=history.get(automaticResult.operationId).screenshot;
 assert.equal(automaticReceipt.plan.outputs[0].target.provider,'cloudflare');
 assert.deepEqual([...provider.objects.values()],[png]);
 assert.equal(automaticReceipt.outputs[0].checksum,bytesHash);
 const selected=await background.request('select-default',{target:{provider:'local'}});
 assert.equal(selected.defaultRuleId,fresh.defaultRuleId);
 assert.deepEqual(screenshotDefaultCard(selected).destinations,[{provider:'local'}]);
 const counts=[discovery,provider.objects.size];
 const result=await run(screenshotCommands[1]);
 const cloudReceipt=history.get(result.operationId)?.screenshot;
 const localReceipt=[...downloads.values()].find(row=>row.operationId===result.operationId);
 console.log('Generated default fixture '+JSON.stringify({requested:screenshotDefaultCard(selected).destinations[0],
  effective:cloudReceipt?.plan.outputs[0]?.target.provider??(localReceipt?'local':null),
  state:result.state,operationId:result.operationId,outputId:cloudReceipt?.outputs[0]?.outputId??localReceipt?.id,
  sha256:cloudReceipt?.outputs[0]?.checksum??(localReceipt&&await screenshotDigest(localReceipt.bytes)),
  discovery:discovery-counts[0],r2Writes:provider.objects.size-counts[1]}));
 assert.equal(result.state,'confirmed');
 assert.equal(result.local,true);
 assert.deepEqual(Buffer.from(localReceipt.bytes),png);
 assert.equal(cloudReceipt,undefined);
 assert.deepEqual([discovery,provider.objects.size],counts);
 offline=true;
 assert.equal((await run(screenshotCommands[0])).state,'confirmed');
 assert.deepEqual([discovery,provider.objects.size],counts);
 assert.deepEqual(await background.request('read'),selected);

});

test('representative defaults preserve selected providers, exact binding, fallback and admitted captures', {timeout:15000}, async()=>{
 const provider=directFixture(({call})=>!call.path.includes('/objects')?
  Response.json({success:true,result:{name:call.bucket}}):null);
 const basicTargets=['google','dropbox','onedrive'].map((id,index)=>screenshotTarget({
  provider:id,accountId:'fixture-'+id,...(index?{rootId:id+'-root'}:{})
 }));
 const alternate=screenshotTarget({...fixtureTarget,bucketName:'alternate-bucket',prefix:'Chosen/Nested/'});
 const browser=browserFixture(async()=>{await onCapture?.();});
 const settings={},history=new Map(),downloads=new Map(),basicFiles=new Map();
 const storage={get:async key=>({[key]:structuredClone(settings[key])}),
  set:async update=>Object.assign(settings,structuredClone(update))};
 const authority=createScreenshotConnections({});
 let terminal,onCapture,connected=true,ready=true;
 const screenshotConnections={
  connected:async()=>[{target:{...fixtureTarget,bucketName:'redown',prefix:'screenshots/'},sessionId:fixtureSession,
   connectedAt:1,selectedForSetup:true},...basicTargets.map(target=>({
   target,connected,readiness:ready?{state:'ready',folder:{id:'chosen-folder-'+target.provider}}:{state:'pending'}
  }))],
  bind:authority.bind
 };
 const basic=createBasicScreenshotTransport({authorization:async id=>{
  const target=basicTargets.find(item=>item.provider===id);
  return {identity:[target.accountId,...(target.rootId?[target.rootId]:[])],accessToken:'fixture',isCurrent:()=>true};
 }},Object.fromEntries(basicTargets.map(({provider})=>[provider,{async upload(input){
  await input.beforeCommit();input.onCommitting();
  const objectId=provider+':'+input.filename;
  basicFiles.set(objectId,Buffer.from(input.bytes));input.onConfirming();
  return {confirmed:true,provider,id:objectId,name:input.filename,requestedName:input.filename,
   size:basicFiles.get(objectId).length,byteVerification:'content-readback'};
 }}])));
 Object.assign(browser.chrome,{storage:{local:storage},runtime:{
  async sendMessage(message){if(message.channel==='screenshot-result'&&message.state!=='uploading')terminal(message);}
 }});
 const open=()=>createScreenshotBackground({chrome:browser.chrome,oauth:provider.oauth,basic,screenshotConnections,retryCache:cacheFixture(),
  current:{recordRemoteResult:async row=>history.set(row.operationId,structuredClone(row)),readRemoteResult:async id=>history.get(id)},
  localSaves:{async screenshot(input){downloads.set(input.id,input);return {state:'complete'};}},fileApi:{noteRemoteWrite(){}}});
 let background=open();
 await background.settings.initializeVirgin();
 await background.completeDefault();
 const fresh=await background.request('read');
 const run=(command=screenshotCommands[0])=>new Promise(resolve=>{terminal=resolve;background.onCommand(command,browser.tab);});
 const cases=[];
 for(const requested of [alternate,...basicTargets.flatMap(target=>['general-cloud','redown-folder'].map(location=>({...target,location}))) ]){
  const config=await background.request('select-default',{target:requested});
  background=open(); // Worker reconstruction with the same durable profile.
  const result=await run();
  const receipt=history.get(result.operationId).screenshot;
  const [planned]=receipt.plan.outputs,[output]=receipt.outputs;
  cases.push({provider:requested.provider,requestedLocation:requested.location??requested.prefix,admitted:planned.target.provider,
   effective:output.effectiveDestination?.location??planned.target.prefix,
   operationId:receipt.plan.operationId,outputId:output.outputId,sha256:output.checksum,state:result.state});
  assert.equal(result.state,'confirmed');
  assert.deepEqual(planned.target,screenshotDefaultCard(config).destinations[0]);
  assert.equal(planned.automatic,undefined);
  assert.equal(output.checksum,bytesHash);
  if(requested.provider==='cloudflare'){
   assert(planned.key.startsWith(alternate.prefix));
   assert.deepEqual([...provider.objects.values()].at(-1),png);
  }else{
   assert.equal(output.effectiveDestination.rootId,requested.rootId);
   assert.equal(output.effectiveDestination.location,requested.location);
   assert.deepEqual(basicFiles.get(output.objectId),png);
   assert.equal((await background.request('history-output',{operationId:result.operationId,outputId:output.outputId})).object.id,output.objectId);
  }
  assert.equal((await background.request('read')).defaultRuleId,fresh.defaultRuleId);
 }
 const drive={...basicTargets[0],location:'redown-folder'};
 const committed=await background.request('select-default',{target:drive});
 ready=false;
 const fallback=history.get((await run()).operationId).screenshot;
 assert.equal(fallback.plan.outputs[0].target.location,'redown-folder');
 assert.equal(fallback.outputs[0].effectiveDestination.location,'general-cloud');
 assert.equal(fallback.outputs[0].effectiveDestination.fallbackReason,'REDOWN_FOLDER_PENDING');
 assert.deepEqual(await background.request('read'),committed);
 connected=false;
 const downloadsBefore=downloads.size;
 const unavailable=await run();
 assert.equal(unavailable.local,false);
 assert.equal(unavailable.code,'SCREENSHOT_DESTINATION_UNAVAILABLE');
 assert.equal(downloads.size,downloadsBefore);
 assert.deepEqual(history.get(unavailable.operationId).screenshot.plan.outputs[0].target,screenshotDefaultCard(committed).destinations[0]);
 assert.deepEqual(await background.request('read'),committed);
 connected=ready=true;
 onCapture=async()=>{onCapture=null;await background.request('select-default',{target:{provider:'local'}});};
 const admitted=history.get((await run(screenshotCommands[1])).operationId).screenshot;
 assert.equal(admitted.outputs[0].effectiveDestination.location,'redown-folder');
 assert.equal((await run()).local,true);
 console.log('Generated default matrix '+JSON.stringify(cases));
});

test('committed cloud after remote authorization loss never invokes Local delivery',async()=>{
 const browser=browserFixture(),receipts=store(),drive=screenshotTarget({provider:'google',accountId:'fixture-drive'});
 let connections=[{target:drive}],localWrites=0,remoteWrites=0;
 const authority=createScreenshotConnections({});
 const runner=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>({revision:1,dedup:true,rules:[rule([drive])]})},
  uploader:{...authority,connections:async()=>connections,async deliver({output}){
   if(output.target.provider==='local'){localWrites++;return {outputId:output.outputId,state:'confirmed'};}
   remoteWrites++;
   connections=[{target:drive,connected:false}];
   return {outputId:output.outputId,state:'blocked',code:'AUTH_REQUIRED',failureStage:'authorization'};
  }},retryCache:cacheFixture(),...receipts});
 const first=await runner.start(screenshotCommands[0],browser.tab);
 assert.equal(first.outputs[0].code,'AUTH_REQUIRED');
 const next=await runner.start(screenshotCommands[0],browser.tab);
 assert.equal(next.code,'SCREENSHOT_DESTINATION_UNAVAILABLE');
 assert.equal(remoteWrites,1);
 assert.equal(localWrites,0);
 assert.equal(browser.captures(),1);
});


test('first Basic cloud requires an exact verified folder and does not reserve while pending',async()=>{
 const transforms={google:['google-account'],dropbox:['dropbox-account','home'],onedrive:['onedrive-account','drive']};
 for(const [provider,identity] of Object.entries(transforms)){
  const browser=browserFixture(),saved={},key='redownRemoteBasicV1:auth:'+provider,destinationKey='redownRemoteBasicV1:destination:'+provider;
  const local={get:async keys=>Object.fromEntries([keys].flat().map(key=>[key,structuredClone(saved[key])])),
   set:async values=>Object.assign(saved,structuredClone(values))};
  Object.assign(browser.chrome,{storage:{local}});
  const host=createScreenshotBackground({chrome:browser.chrome,oauth:{},screenshotConnections:createScreenshotConnections({chrome:browser.chrome,trustedStorage:async()=>{}})});
  await host.settings.initializeVirgin();
  const newValue={connected:true,scopes:AUTH_SCOPES[provider],identity,refreshToken:'fixture',screenshotConnectedAt:1};
  await local.set({[key]:newValue});
  await host.completeDefault();
  assert.equal((await host.request('read')).onboardingVirgin,true);
  await local.set({[destinationKey]:{[JSON.stringify(identity)]:{version:1,state:'ready',folder:{id:'exact-'+provider}}}});
  await host.completeDefault();
  const committed=await host.request('read');
  const target=screenshotTarget({provider,accountId:identity[0],rootId:identity[1],location:'redown-folder'});
  assert.deepEqual(screenshotDefaultCard(committed).destinations,[target]);
  assert.equal(committed.defaultOrigin,'first-connection');
 }
});

test('card budget uses stable scope, rejects concurrent overage and supports recovery from Golden Graft data',async()=>{
 const saved={};
 const storage={get:async key=>({[key]:structuredClone(saved[key])}),set:async patch=>Object.assign(saved,structuredClone(patch))};
 const rules=createScreenshotRules({storage,authorizeTarget:async()=>{}});
 const local={provider:'local'};
 const add=(shortcut,website='')=>rules.change('save',{shortcut, name:'Scoped delivery',websites:website?[{kind:'host',value:website}]:[],destinations:[local]});
 const [a,b]=screenshotCommands;
 await rules.change('select-default',{target:local});
 await add(a);
 const concurrent=await Promise.allSettled([add(a,'one.example'),add(a,'two.example')]);
 assert.equal(concurrent.filter(item=>item.status==='fulfilled').length,1);
 const rejected=concurrent.find(item=>item.status==='rejected').reason;
 assert.equal(rejected.code,'SCREENSHOT_CARD_LIMIT_EXCEEDED');
 assert.deepEqual(rejected.details.commands,[a]);
 await add(b);
 await add(b);
 const prior=await rules.read();
 assert.deepEqual(screenshotCardBudget(prior),{limit:3,usage:{[a]:3,[b]:3}});
 await assert.rejects(rules.change('set-card-limit',{limit:2}),{code:'SCREENSHOT_CARD_LIMIT_EXCEEDED'});
 await assert.rejects(rules.change('set-card-limit',{limit:3.5}),{code:'SCREENSHOT_CARD_LIMIT_INVALID'});
 await assert.rejects(rules.change('set-card-limit',{limit:5}),{code:'SCREENSHOT_CARD_LIMIT_INVALID'});
 assert.deepEqual(await rules.read(),prior);
 await rules.change('set-card-limit',{limit:4});
 await add();
 assert.deepEqual(screenshotCardBudget(await rules.read()),{limit:4,usage:{[a]:4,[b]:4}});
 const editor=screenshotDefaultCard(await rules.read());
 await rules.change('select-default',{target:local});
 await assert.rejects(rules.change('save',{...editor,expectedRevision:editor.revision}),{code:'SCREENSHOT_RULE_CHANGED'});
 const c=screenshotDefaultCard(await rules.read());
 const alternate=folder('explicit/');
 const advanced=await rules.change('save',{...c,expectedRevision:c.revision,destinations:[local,alternate],shortcut:a});
 await assert.rejects(rules.change('select-default',{target:alternate}),{code:'SCREENSHOT_DEFAULT_MULTIPLE_TARGETS'});
 assert.deepEqual(await rules.read(),advanced);
 // Golden Graft could save over budget. Preserve records and allow corrections.
 saved.screenshotRulesV1={schemaVersion:1,revision:19,dedup:true,rules:Array.from({length:5},()=>({...rule([local]),shortcut:a}))};
 const legacy=await rules.read();
 assert.equal(legacy.rules.length,5);
 await add(b);
 await rules.change('toggle',{ruleId:legacy.rules[0].ruleId,active:false});
 await rules.change('delete',{ruleId:legacy.rules[1].ruleId});
 assert.deepEqual(screenshotCardBudget(await rules.read()),{limit:3,usage:{[a]:3,[b]:1}});
});


if(process.env.C2C_SCREENSHOT_CAPACITY==='1')test('large PNG capacity at 3 and 4 active cards, slow mixed delivery and no waiting backlog',async()=>{
 const width=1920,height=1080,stride=width*4+1;
 const pixels=Buffer.alloc(stride*height);
 let seed=1229;
 for(let row=0;row<height;row++)for(let column=1;column<stride;column++){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  pixels[row*stride+column]=seed&255;
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
 function chunk(name,data){
  const header=Buffer.alloc(4),checksum=Buffer.alloc(4),tag=Buffer.from(name);
  header.writeUInt32BE(data.length);checksum.writeUInt32BE(crc32(data,crc32(tag)));
  return Buffer.concat([header,tag,data,checksum]);
 }
 const large=Buffer.concat([png.subarray(0,8),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
 const digest=await screenshotDigest(large),picture='data:image/png;base64,'+large.toString('base64');
 const targets=[screenshotTarget({provider:'google',accountId:'a'}),screenshotTarget({provider:'dropbox',accountId:'b',rootId:'b-root'}),
  screenshotTarget({provider:'onedrive',accountId:'c',rootId:'c-root'}),fixtureTarget];
 for(const limit of [3,4]){
  const browser=browserFixture(()=>{},picture),rows=store(),cache=cacheFixture();
  const config={revision:1,dedup:false,activeCardLimit:limit,rules:targets.slice(0,limit).map(target=>rule([target]))};
  const latencies=[],receiptBytes=[];
  let peak=0,active=0,peakCache=0,rss=process.memoryUsage().rss,maxEventLoopDelay=0;
  const connections=createScreenshotConnections({});
  const runner=createScreenshotCapture({chrome:browser.chrome,rules:{read:async()=>config},retryCache:{...cache,
   async store(id,blob){await cache.store(id,blob);peakCache=Math.max(peakCache,[...cache.files.values()].reduce((n,file)=>n+file.size,0));}},...rows,
   uploader:{connections:async()=>targets.map(target=>({target})),bind:connections.bind,async deliver({output,bytes,retry}){
    active++;peak=Math.max(peak,active);rss=Math.max(rss,process.memoryUsage().rss);
    try{
     assert.equal(await screenshotDigest(bytes),digest);
     await new Promise(resolve=>setTimeout(resolve,50));
     if(!retry&&output.target.provider==='dropbox')return {outputId:output.outputId,state:'blocked',code:'HTTP_429',recoverable:true,safeRetry:true};
     return {outputId:output.outputId,state:'confirmed',bytes:bytes.byteLength,checksum:digest};
    }finally{active--;}
   }}});
  for(let iteration=0;iteration<3;iteration++){
   const start=performance.now();
   const heartbeat=new Promise(resolve=>{
    const scheduled=performance.now();setTimeout(()=>{maxEventLoopDelay=Math.max(maxEventLoopDelay,performance.now()-scheduled);resolve();},10);
   });
   const completed=await Promise.all(Array.from({length:10},(_,i)=>runner.start(screenshotCommands[i%2],browser.tab)));
   await heartbeat;
   latencies.push(Math.round(performance.now()-start));
   assert.equal(completed.filter(job=>job.code==='SCREENSHOT_BUSY').length,8);
   const jobs=completed.filter(job=>job.state==='partial');
   assert.equal(jobs.length,2);
   for(const job of jobs){
    assert.equal(job.plan.outputs.length,limit);
    assert.equal(job.captured.sha256,digest);
    const retried=await runner.retry(job.plan.operationId);
    assert.equal(retried.state,'confirmed');
    receiptBytes.push(Buffer.byteLength(JSON.stringify(retried)));
   }
   assert.equal(cache.files.size,0);
   assert.equal(browser.chrome.tabs.onActivated.size(),0);
  }
  assert.equal(peak,limit*2);
  assert.equal(browser.captures(),6);
  assert.equal(peakCache,large.length*2);
  console.log('Screenshot capacity '+JSON.stringify({limit,pngBytes:large.length,peakDeliveries:peak,peakCacheBytes:peakCache,
   peakRssBytes:rss,eventLoopTimerMaxMs:Math.round(maxEventLoopDelay),batchMs:latencies,receiptBytes,confirmedReceipts:rows.kept.size}));
 }
});

test('quick selector rejects a stale representative in the real background API and allows unrelated cards',async()=>{
 const data={};
 const storage={get:async key=>({[key]:structuredClone(data[key])}),set:async patch=>Object.assign(data,structuredClone(patch))};
 const host=createScreenshotBackground({chrome:{storage:{local:storage}},oauth:{},screenshotConnections:{}});
 const local={provider:'local'};
 const choose=expectedRepresentative=>host.request('select-default',{target:local,expectedRepresentative});
 const first=await choose(null);
 const prior=screenshotDefaultCard(first);
 const expected={ruleId:prior.ruleId,revision:prior.revision};
 const unrelated=await host.request('save',{name:'Advanced',websites:[],destinations:[local]});
 const selected=await choose(expected);
 assert.deepEqual(selected.rules.find(rule=>rule.name==='Advanced'),unrelated.rules[0]);
 const representative=screenshotDefaultCard(selected);
 const view={ruleId:representative.ruleId,revision:representative.revision};
 const writer=host.request('save',{...representative,expectedRevision:representative.revision,websites:[{kind:'host',value:'new.example'}]});
 const stale=assert.rejects(choose(view),{code:'SCREENSHOT_RULE_CHANGED'});
 const edited=await writer;
 await stale;
 assert.deepEqual(await host.request('read'),edited);
 await host.request('delete',{ruleId:edited.defaultRuleId,expectedRevision:screenshotDefaultCard(edited).revision});
 await assert.rejects(choose({ruleId:edited.defaultRuleId,revision:screenshotDefaultCard(edited).revision}),{code:'SCREENSHOT_RULE_CHANGED'});
});

test('all verified-connection orders accept the first ready provider and reject later proof',async()=>{
 const targets=[
  {provider:'google',accountId:'google',location:'redown-folder'},
  {provider:'dropbox',accountId:'dropbox',rootId:'dropbox-root',location:'redown-folder'},
  {provider:'onedrive',accountId:'onedrive',rootId:'onedrive-root',location:'redown-folder'},
  {...fixtureTarget,bucketName:'redown',prefix:'screenshots/'}
 ].map(screenshotTarget);
 const orders=items=>items.length?items.flatMap((item,index)=>orders(items.filter((_,i)=>i!==index)).map(rest=>[item,...rest])):[[]];
 let passed=0;
 for(const order of orders(targets)){
  for(const blocked of [false,true]){
   const data={};
   const storage={get:async key=>({[key]:structuredClone(data[key])}),set:async patch=>Object.assign(data,structuredClone(patch))};
   const rules=createScreenshotRules({storage,authorizeTarget:async()=>{}});
   const passive=await rules.initializeVirgin();
   const accepted=blocked?order[1]:order[0];
   for(const [index,target] of order.entries()){
    await rules.change('prove-default',{target,current:async()=>!blocked||index!==0});
   }
   const winner=await rules.read();
   assert.deepEqual(screenshotDefaultCard(winner).destinations,[accepted]);
   assert.equal(winner.revision,passive.revision+1);
   assert.equal(winner.onboardingVirgin,undefined);
   passed++;
  }
 }
 assert.equal(passed,48);
});

test('held Cloudflare proof does not block Basic readiness or supersede an explicit Local Save',async()=>{
 for(const deliberate of [false,true]){
  const data={};
  const storage={get:async key=>({[key]:structuredClone(data[key])}),set:async patch=>Object.assign(data,structuredClone(patch))};
  const pending=Promise.withResolvers(),started=Promise.withResolvers();
  const cloud={target:screenshotTarget({...fixtureTarget,bucketName:'redown',prefix:'screenshots/'}),sessionId:fixtureSession,
   connectedAt:1,selectedForSetup:true};
  const google={target:screenshotTarget({provider:'google',accountId:'verified'}),connectedAt:2,
   readiness:{state:'ready',folder:{id:'folder'},checkedAt:15}};
  const entries=[cloud];
  const host=createScreenshotBackground({chrome:{storage:{local:storage}},screenshotConnections:{
   connected:async()=>[...entries],bind:createScreenshotConnections({}).bind
  },oauth:{authority:async()=>({sessionId:fixtureSession,accounts:[{id:cloud.target.accountId}]}),
   request:async()=>{started.resolve();await pending.promise;return Response.json({success:true,result:{name:'redown'}});}}});
  await host.settings.initializeVirgin();
  const slow=host.completeDefault();
  await started.promise;
  if(deliberate)await host.request('select-default',{target:{provider:'local'},expectedRepresentative:null});
  else{entries.push(google);await host.completeDefault();}
  const committed=await host.request('read');
  assert.equal(screenshotDefaultCard(committed).destinations[0].provider,deliberate?'local':'google');
  pending.resolve();
  await slow;
  assert.deepEqual(await host.request('read'),committed);
 }
});

test('successful screenshot diagnostics and budget edits retire virgin eligibility',async()=>{
 for(const [method,params] of [['diagnostics',{enabled:false}],['set-card-limit',{limit:3}]]){
  const data={};
  const storage={get:async key=>({[key]:structuredClone(data[key])}),set:async patch=>Object.assign(data,structuredClone(patch))};
  const rules=createScreenshotRules({storage});
  await rules.initializeVirgin();
  const configured=await rules.change(method,params);
  assert.equal(configured.onboardingVirgin,undefined);
  assert.deepEqual(await rules.change('prove-default',{target:{provider:'google',accountId:'demo',location:'redown-folder'},
   current:()=>true}),configured);
 }
});


test('Local unresolved screenshot feedback is neutral, not a premature failure or success',()=>{
 for(const state of ['pending','unknown']){
  const message={local:true,state,confirmed:0,total:1,recorded:false};
  assert.equal(screenshotFeedback(message),'You can check your screenshot in Downloads.');
  assert.equal(screenshotFeedbackIsError(message),false);
 }
 assert.equal(screenshotFeedbackIsError({local:true,state:'failed',confirmed:0,total:1}),true);
 assert.equal(screenshotFeedbackIsError({local:true,state:'partial',confirmed:1,total:2,retryable:1}),true);
 assert.equal(screenshotFeedbackIsError({local:false,state:'unknown',confirmed:0,total:1}),true);
 assert.equal(screenshotFeedback({local:true,state:'confirmed',confirmed:1,total:1}),'Screenshot saved to Downloads.');
});
