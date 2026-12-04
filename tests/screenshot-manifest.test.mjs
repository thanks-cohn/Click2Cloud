import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';
import {createEngineApi} from '../src/api/service.mjs';
import {createPermissions} from '../src/api/permissions.mjs';
import {createAgentGateway} from '../src/api/gateway.mjs';
import {createScreenshotRules,screenshotManifestMaxBytes,screenshotPreference} from '../src/screenshot/rules.mjs';

const fixtures=new URL('../codex/redown-3.35/manifests/',import.meta.url);
const files=Object.fromEntries(await Promise.all((await readdir(fixtures)).filter(name=>name.endsWith('.json')).map(async name=>
 [name,await readFile(new URL(name,fixtures),'utf8')])));
const version='3+1.1';
const methods=['exportScreenshotManifest','validateScreenshotManifest','applyScreenshotManifest'];
const [exportMethod,validateMethod,applyMethod]=methods;
const request=(method,params={})=>({version,method,params});
const completed=result=>{assert.equal(result.state,'completed',JSON.stringify(result));return result.data;};
const empty=files['empty-automatic.json'];

function profile(){
 const stored={history:{independent:true}};
 const storage={
  get:async key=>({[key]:structuredClone(stored[key])}),
  set:async values=>Object.assign(stored,structuredClone(values))
 };
 const permissions=createPermissions();
 let assignments=0;
 const options={storage,authorizeTarget:async target=>{assignments++;return target;}};
 let rules;
 const start=()=>{
  rules=createScreenshotRules(options);
  return createEngineApi({engine:{},current:{read:async()=>assert.fail('No unrelated configuration read')},screenshotSettings:()=>rules,
   authorize:request=>request.actor==='gui'||permissions.authorize(request),
   confirm:request=>request.actor==='gui'||permissions.confirm(request)});
 };
 let api=start();
 const call=(method,params={},actor='gui')=>api.invoke(request(method,params),actor);
 return {stored,permissions,call,get rules(){return rules;},get api(){return api;},restart(){api=start();},assignments:()=>assignments};
}

test('all delivered fixture files replace a populated profile through the production engine and roundtrip across restart',async()=>{
 const p=profile();
 const settings=await p.rules.change('save',{name:'Prior only',websites:[],destinations:[{provider:'local'}]});
 assert.equal(settings.revision,1);
 const expectedCounts={'empty-automatic.json':0,'explicit-local.json':2,'website-commands.json':3,
  'dedup-on.json':2,'dedup-off.json':2,'basic-destinations.json':1,'mixed-local-cloud.json':2,
  'cloudflare.json':1,'generated-automatic.json':0};
 assert.deepEqual(Object.keys(files).sort(),Object.keys(expectedCounts).sort());
 for(const [name,json] of Object.entries(files)){
  const {revision,ruleCount}=completed(await p.call(validateMethod,{json}));
  assert.equal(ruleCount,expectedCounts[name],name);
  assert.equal((await p.rules.read()).revision,revision);
  const result=completed(await p.call(applyMethod,{json,expectedRevision:revision,confirmed:true}));
  const next=completed(await p.call(exportMethod));
  const file=JSON.parse(json);
  const portable=JSON.parse(next.json);
  const {defaultTarget,...rest}=file;
  const expected={dedup:true,diagnosticsEnabled:true,defaultHandled:false,...rest};
  if(defaultTarget){
   expected.defaultRule=0;
   expected.rules=[{name:'Default Screenshots',active:true,websites:[],destinations:[defaultTarget]},...expected.rules];
  }
  assert.deepEqual(portable,expected,name);
  assert.equal(next.revision,result.revision);
  assert.equal(next.ruleCount,ruleCount);
  p.restart();
  assert.deepEqual(completed(await p.call(exportMethod)),next);
  const replay=completed(await p.call(applyMethod,{json,expectedRevision:next.revision,confirmed:true}));
  assert.equal(replay.revision,next.revision,name);
  assert.deepEqual(completed(await p.call(exportMethod)),next);
  const fresh=profile();
  const restored=completed(await fresh.call(applyMethod,{json:next.json,expectedRevision:0,confirmed:true}));
  assert.equal(restored.ruleCount,ruleCount);
  assert.equal(completed(await fresh.call(exportMethod)).json,next.json);
  assert.equal(fresh.assignments(),0);
  if(name==='generated-automatic.json'){
   const read=await p.rules.read();
   assert.equal(read.automaticRuleId,read.rules[0].ruleId);
   assert.equal(read.diagnosticsEnabled,false);
  }
 }
 const last=completed(await p.call(exportMethod));
 completed(await p.call(applyMethod,{json:empty,expectedRevision:last.revision,confirmed:true}));
 const cleared=await p.rules.read();
 assert.deepEqual(cleared.rules,[]);
 assert.equal(cleared.dedup,true);
 assert.equal(cleared.diagnosticsEnabled,true);
 assert(!Object.hasOwn(cleared,'defaultTarget'));
 assert(!Object.hasOwn(cleared,'automaticRuleId'));
 assert.deepEqual(p.stored.history,{independent:true});
 assert.equal(p.assignments(),1);
});

test('invalid, canceled or stale requests leave every screenshot field intact',async()=>{
 const p=profile();
 const config=completed(await p.call(applyMethod,{json:files['mixed-local-cloud.json'],expectedRevision:0,confirmed:true}));
 const prior=structuredClone(p.stored[screenshotPreference]);
 const invalid=[
  ['{','SCREENSHOT_MANIFEST_INVALID'],
  ['{"schemaVersion":2,"rules":[]}','SCREENSHOT_MANIFEST_VERSION_UNSUPPORTED'],
  ['{"schemaVersion":1,"rules":[],"automaticRule":0}','SCREENSHOT_MANIFEST_INVALID'],
  ['{"schemaVersion":1,"rules":[],"credentials":{}}','SCREENSHOT_MANIFEST_INVALID'],
  ['{"schemaVersion":1,"rules":[],"defaultTarget":{"provider":"local","path":"/private"}}','SCREENSHOT_MANIFEST_INVALID'],
  ['{"schemaVersion":1,"rules":[],"dedup":"false"}','SCREENSHOT_MANIFEST_INVALID'],
  [JSON.stringify({schemaVersion:1,rules:[{name:'é'.repeat(screenshotManifestMaxBytes/2),active:true,
   websites:[],destinations:[{provider:'local'}]}]}),'SCREENSHOT_MANIFEST_TOO_LARGE'],
 ];
 for(const [json,code] of invalid){
  assert.equal((await p.call(validateMethod,{json})).code,code);
  assert.equal((await p.call(applyMethod,{json,expectedRevision:config.revision,confirmed:true})).code,code);
  assert.deepEqual(p.stored[screenshotPreference],prior);
 }
 completed(await p.call(validateMethod,{json:empty}));
 assert.equal((await p.call(applyMethod,{json:empty,expectedRevision:config.revision,confirmed:false})).code,'INVALID_REQUEST');
 assert.equal((await p.call(applyMethod,{json:empty,expectedRevision:0,confirmed:true})).code,'SCREENSHOT_CONFIGURATION_CHANGED');
 assert.deepEqual(p.stored[screenshotPreference],prior);
});

test('the existing gateway enforces full configuration, prior and incoming account scope, and exact one-operation confirmation',async()=>{
 const p=profile(),actor='fixture-manifest-agent';
 const initial=completed(await p.call(applyMethod,{json:files['mixed-local-cloud.json'],expectedRevision:0,confirmed:true}));
 const gateway=createAgentGateway({api:p.api});
 const grant=accounts=>{
  const fields={actor,methods,accounts,allConfiguration:true,expiresAt:Date.now()+60000};
  p.permissions.issue(fields);
  const handle=gateway.grant(fields);
  return (method,params)=>gateway.request(handle,request(method,params),actor);
 };
 let send=grant(['another-account']);
 const params={json:empty,expectedRevision:initial.revision,confirmed:true};
 assert.equal((await send(exportMethod,{})).code,'PERMISSION_DENIED');
 assert.equal((await send(validateMethod,{json:files['cloudflare.json']})).code,'PERMISSION_DENIED');
 p.permissions.approve(actor,applyMethod,params);
 assert.equal((await send(applyMethod,params)).code,'PERMISSION_DENIED');
 assert.equal((await p.rules.read()).rules.length,2);
 p.permissions.revoke(actor);
 send=grant(['isolated-account','a'.repeat(32)]);
 assert.equal((await send(applyMethod,params)).code,'CONFIRMATION_REQUIRED');
 p.permissions.approve(actor,applyMethod,params);
 const applied=completed(await send(applyMethod,params));
 assert.equal(applied.ruleCount,0);
 assert.equal((await send(applyMethod,{...params,expectedRevision:applied.revision})).code,'CONFIRMATION_REQUIRED');
});

test('the same serialized owner protects against simultaneous apply and normal edits',async()=>{
 const p=profile();
 const first=completed(await p.call(validateMethod,{json:empty}));
 await p.rules.change('dedup',{enabled:false});
 assert.equal((await p.call(applyMethod,{json:empty,expectedRevision:first.revision,confirmed:true})).code,'SCREENSHOT_CONFIGURATION_CHANGED');
 let authorize,entered;
 const allowed=new Promise(resolve=>{authorize=resolve;});
 const entry=new Promise(resolve=>{entered=resolve;});
 const before=await p.rules.read();
 const applying=p.rules.change('replace-manifest',{json:files['explicit-local.json'],expectedRevision:before.revision,
  async approve(){entered();await allowed;}});
 await entry;
 const editing=p.rules.change('diagnostics',{enabled:false});
 assert.deepEqual(await p.rules.read(),before);
 authorize();
 const [applied,edited]=await Promise.all([applying,editing]);
 assert.equal(applied.revision,before.revision+1);
 assert.equal(edited.revision,applied.revision+1);
 assert.equal(edited.diagnosticsEnabled,false);
 assert(edited.rules.some(rule=>rule.name==='Local control'));
});

test('distributed manifest hashes match the actual API fixture bytes',async()=>{
 const expected=JSON.parse(await readFile(new URL('../codex/redown-3.35/manifests.sha256.json',import.meta.url)));
 const actual=Object.fromEntries(Object.entries(files).map(([name,json])=>[name,createHash('sha256').update(json).digest('hex')]));
 assert.deepEqual(actual,expected);
});


test('confirmed identical virgin import closes onboarding, and the receiving shortcut budget is atomic',async()=>{
 const p=profile();
 const virgin=completed(await p.call(exportMethod));
 const local={provider:'local'};
 const target={provider:'google',accountId:'fixture',location:'redown-folder'};
 const invalid=JSON.stringify({schemaVersion:1,rules:Array.from({length:4},()=>({name:'Shared',active:true,websites:[],destinations:[local]}))});
 for(const [method,params] of [[validateMethod,{json:invalid}],[applyMethod,{json:invalid,expectedRevision:virgin.revision,confirmed:true}]]){
  const result=await p.call(method,params);
  assert.equal(result.code,'SCREENSHOT_CARD_LIMIT_EXCEEDED');
  assert.equal(result.diagnostic.cardBudget.commands.length,2);
 }
 assert.deepEqual(completed(await p.call(exportMethod)),virgin);
 const pending=await p.rules.initializeVirgin();
 const applied=completed(await p.call(applyMethod,{json:virgin.json,expectedRevision:pending.revision,confirmed:true}));
 assert.equal(applied.revision,pending.revision+1);
 assert.equal(applied.ruleCount,0);
 assert.equal(completed(await p.call(exportMethod)).json,virgin.json);
 p.restart();
 const late=await p.rules.change('prove-default',{target,current:async()=>true});
 assert.equal(late.pendingDefault,undefined);
 assert.deepEqual(late.rules,[]);
 assert.equal((await p.rules.change('prove-default',{target,current:()=>true})).revision,applied.revision);
 const identical=profile();
 assert.equal(completed(await identical.call(applyMethod,{json:virgin.json,expectedRevision:0,confirmed:true})).revision,1);
 assert.equal((await identical.rules.change('prove-default',{target,current:()=>true})).pendingDefault,undefined);
 await p.rules.change('set-card-limit',{limit:4});
 const preview=completed(await p.call(validateMethod,{json:invalid}));
 assert.equal(preview.cardBudget.limit,4);
 completed(await p.call(applyMethod,{json:invalid,expectedRevision:preview.revision,confirmed:true}));
 const exported=completed(await p.call(exportMethod));
 assert.equal(exported.cardBudget.limit,4);
 assert.equal(JSON.parse(exported.json).activeCardLimit,4);
 assert.equal(completed(await profile().call(validateMethod,{json:exported.json})).cardBudget.limit,4);
});

test('legacy and explicit default limits compare after inheritance without reminting authored cards',async()=>{
 const local={provider:'local'};
 const rules=[{name:'Ordered',active:false,websites:[{kind:'host',value:'a.example'},{kind:'all'}],destinations:[local]}];
 for(const limit of [undefined,1,2,3,4]){
  const p=profile();
  if(limit!==undefined)await p.rules.change('set-card-limit',{limit});
  const apply=async json=>completed(await p.call(applyMethod,{json,expectedRevision:(await p.rules.read()).revision,confirmed:true}));
  const legacy=JSON.stringify({schemaVersion:1,rules});
  await apply(legacy);
  const before=await p.rules.read();
  assert.equal((await apply(legacy)).revision,before.revision);
  assert.deepEqual(await p.rules.read(),before);
  const canonical=completed(await p.call(exportMethod));
  assert.equal((await apply(canonical.json)).revision,before.revision);
  assert.equal((await apply(JSON.stringify({schemaVersion:1,rules,activeCardLimit:limit??3}))).revision,before.revision);
  const reordered=[{...rules[0],websites:[...rules[0].websites].reverse()}];
  assert.equal((await apply(JSON.stringify({schemaVersion:1,rules:reordered}))).revision,before.revision+1);
  assert.deepEqual((await p.rules.read()).rules[0].websites,reordered[0].websites);
 }
});

test('a stale API preview cannot overwrite a recovered configuration at the same revision',async()=>{
 const p=profile();
 await p.rules.initializeVirgin();
 const google=JSON.stringify({schemaVersion:1,defaultRule:0,rules:[{name:'Cloud',active:true,websites:[],
  destinations:[{provider:'google',accountId:'fixture',location:'redown-folder'}]}]});
 const preview=completed(await p.call(validateMethod,{json:google}));
 delete p.stored[screenshotPreference];
 const local=JSON.stringify({schemaVersion:1,defaultRule:0,rules:[{name:'Local',active:true,websites:[],
  destinations:[{provider:'local'}]}]});
 const recovered=await p.rules.restoreLocalManifest(local,new AbortController().signal);
 assert.equal(recovered.revision,preview.revision);
 const stale=await p.call(applyMethod,{json:google,expectedRevision:preview.revision,expectedSnapshot:preview.snapshot,confirmed:true});
 assert.equal(stale.code,'SCREENSHOT_CONFIGURATION_CHANGED');
 assert.deepEqual(await p.rules.read(),recovered);
});
