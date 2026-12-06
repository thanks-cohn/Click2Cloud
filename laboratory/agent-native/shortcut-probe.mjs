// Run a real rule writer and capture runner against synthetic storage, tab and delivery.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const runtime=resolve(process.argv[2]??'.');
const load=path=>import(pathToFileURL(resolve(runtime,path)));
const {createScreenshotRules,screenshotDefaultCard}=await load('src/screenshot/rules.mjs');
const {createScreenshotCapture}=await load('src/screenshot/capture.mjs');
const {chromeCommandBindings}=await load('src/chrome/command-bindings.mjs');
const built=await load('dist/click2cloud/src/build-info.mjs');
const first='screenshot.capture.alt-q',second='screenshot.capture.ctrl-shift-y';
const tab={id:11,windowId:2,url:'https://fixture.example/observe'};
const png=await readFile(resolve(runtime,'tests/fixtures/images/picture.png'));
const digest=value=>createHash('sha256').update(value).digest('hex');
const pngHash=digest(png);
const local={provider:'local'},site=[{kind:'all'}];
const event=()=>({addListener(){},removeListener(){}});
const evidence={testId:'SS-SHORTCUT-01',tier:'direct production modules with synthetic browser, storage and delivery',
 build:built.BUILD_INFO,fixtureSha256:pngHash,attemptId:process.env.REDOWN_PROBE_ATTEMPT_ID,attempts:[]};
const configKey='screenshotRulesV1';
const otherRule={name:'Additional rule',websites:site,destinations:[local],shortcut:second};
function profile(){
 const data={},writes=[],deliveries=[];
 let captures=0;
 const storage={
  async get(key){return {[key]:structuredClone(data[key])};},
  async set(values){writes.push(Object.keys(values));Object.assign(data,structuredClone(values));}
 };
 const open=()=>createScreenshotRules({storage,authorizeTarget:async target=>assert.deepEqual(target,local)});
 const chrome={
  windows:{getLastFocused:async()=>({id:2,type:'normal',focused:true}),onFocusChanged:event()},
  tabs:{query:async()=>[tab],onActivated:event(),onUpdated:event(),onRemoved:event(),onReplaced:event(),
   async captureVisibleTab(id,options){
    assert.equal(id,tab.windowId);
    assert.equal(options.format,'png');
    captures++;
    return 'data:image/png;base64,'+png.toString('base64');
   }},
  webNavigation:{getFrame:async()=>({documentId:'fixture-document',url:tab.url,documentLifecycle:'active'}),
   onCommitted:event(),onHistoryStateUpdated:event()}
 };
 const openRunner=()=>createScreenshotCapture({chrome,rules:open(),uploader:{async deliver(input){
   const bytes=Buffer.from(await input.image.arrayBuffer());
   deliveries.push({id:input.output.outputId,target:input.output.target,sha256:digest(bytes),bytes:bytes.length});
   return {outputId:input.output.outputId,state:'confirmed',bytes:bytes.length};
  }},record:async()=>{}});
 async function probe(command,expectedRuleIds,expectedDestinations){
  const start=captures,prior=deliveries.length;
  const outcome=await openRunner().start(command,tab);
  const actual=deliveries.slice(prior);
  assert.equal(outcome.state,'confirmed');
  assert.deepEqual(outcome.plan.matchedRuleIds,expectedRuleIds);
  assert.deepEqual(actual.map(output=>output.target),expectedDestinations);
  assert.equal(captures-start,1,'exactly one browser capture per runner start');
  assert.equal(new Set(actual.map(x=>x.id)).size,actual.length);
  for(const {sha256,bytes} of actual){
   assert.equal(sha256,pngHash);
   assert.equal(bytes,png.length);
  }
  evidence.attempts.push({command,matched:expectedRuleIds.length,outputs:actual.length,chromeCaptureCalls:captures-start,
   independentlyHashedOutputs:actual.length,observedState:outcome.state});
 }
 async function probeCorruptRules(){
  // A corrupt committed configuration must not take the virgin Local path.
  const stored={schemaVersion:0};
  data[configKey]=structuredClone(stored);
  const outcome=await openRunner().start(first,tab);
  assert.deepEqual(outcome,{state:'blocked',code:'SCREENSHOT_RULES_UNAVAILABLE'});
  assert.deepEqual(data[configKey],stored);
  assert.equal(captures,0);
  assert.equal(deliveries.length,0);
  assert.equal(writes.length,0);
  return {...outcome,captures,deliveries:deliveries.length,writes:writes.length};
 }
 return {open,probe,probeCorruptRules,writes,data};
}

try{
 const p=profile(),rules=p.open();
 await rules.change('select-default',{target:local,expectedRepresentative:null});
 const storedDefault=screenshotDefaultCard(await rules.read());
 const afterAdd=await rules.change('save',otherRule);
 const additional=afterAdd.rules.find(rule=>rule.name===otherRule.name);
 assert.deepEqual(screenshotDefaultCard(await p.open().read()),storedDefault);
 assert.equal(additional.shortcut,second);
 assert.deepEqual(additional.destinations,[local]);
 assert.equal(p.writes.length,2,'only explicit default and additional-card commits');
 const defaultId=storedDefault.ruleId;
 await p.probe(first,[defaultId],[local]);
 await p.probe(second,[additional.ruleId,defaultId],[local]);
 await rules.change('dedup',{enabled:false});
 await p.probe(second,[additional.ruleId,defaultId],[local,local]);

 // Simulate an explicit manual edit through the existing writer, without implementing an invitation.
 const manual=await rules.change('save',{...storedDefault,expectedRevision:storedDefault.revision,shortcut:first});
 assert.equal(screenshotDefaultCard(manual).shortcut,first);
 assert.deepEqual(screenshotDefaultCard(manual).destinations,storedDefault.destinations);
 assert.deepEqual((await p.open().read()).rules.find(rule=>rule.ruleId===additional.ruleId),additional);
 await p.probe(first,[defaultId],[local]);
 await p.probe(second,[additional.ruleId],[local]);

 // Sharing a logical Chrome command among rule cards is currently supported up to a budget.
 const coassigned=await rules.change('save',{...otherRule,name:'Another card on first command',shortcut:first});
 assert.equal(coassigned.rules.filter(rule=>rule.shortcut===first).length,2);
 await assert.rejects(rules.change('save',{...storedDefault,expectedRevision:storedDefault.revision,shortcut:first}),
  {code:'SCREENSHOT_RULE_CHANGED'});
 assert.deepEqual(p.data[configKey],await p.open().read());
 const bindings=await chromeCommandBindings({commands:{getAll:async()=>[{name:first,shortcut:''},{name:second,shortcut:'Ctrl+Shift+Y'}]}});
 assert.deepEqual([...bindings],[[first,null],[second,'Ctrl+Shift+Y']]);
 evidence.unassignedChromeBindingFixture=true;
 evidence.permittedSharedFirstCommand=true;
 evidence.staleEditRejected=true;
 evidence.reopenedDefaultAndOtherCardPreserved=true;
 evidence.corruptRules=await profile().probeCorruptRules();
 evidence.status='PASS';
}catch(error){
 evidence.status='FAIL';
 evidence.error={name:error.name,message:error.message,stack:error.stack?.split('\n').slice(0,4)};
 process.exitCode=1;
}finally{
 console.log(JSON.stringify(evidence,null,2));
}
