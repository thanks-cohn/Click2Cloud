// A disposable browser/provider fixture. No installed or live claim follows from it.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cp, mkdir, readFile, writeFile, access} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join,resolve,extname,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {IDBFactory} from 'fake-indexeddb';
import {chromium} from 'playwright-core';

const output=resolve(process.env.REDOWN_JOURNEY_OUTPUT??'work/redown-102');
const seed=Number(process.env.REDOWN_JOURNEY_SEED??102);
const iterations=Number(process.env.REDOWN_JOURNEY_ITERATIONS??12);
assert(Number.isSafeInteger(seed)&&seed>=0&&seed<=4294967295);
assert(Number.isSafeInteger(iterations)&&iterations>0&&iterations<=1000);
const results=[],packages={};
const status=()=>({schemaVersion:1,seed,iterations,commit:spawnSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).stdout.trim(),command:'npm run test:journeys:102',runtime:process.version,
 platform:process.platform,packages,results});
await mkdir(output,{recursive:true});
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const png=await readFile('tests/fixtures/images/picture.png');
const providers=['google','onedrive','dropbox','cloudflare'];
const local={provider:'local'};
const cloudTargets=Object.fromEntries(providers.map(provider=>[provider,provider==='cloudflare'?
 {provider,accountId:'fixture-account',connectionId:'cloudflare:fixture-account',bucketName:'fixture-bucket',prefix:'screenshots/'}:
 {provider,accountId:'fixture-account',...(provider==='google'?{}:{rootId:'fixture-root'}),location:'redown-folder'}]));
let randomState=seed;
const random=length=>{randomState=(Math.imul(1664525,randomState)+1013904223)>>>0;return (randomState>>>8)%length;};
async function step(composition,scenario,step,expected,action,evidenceClass='ENGINE_WITH_ISOLATED_TRANSPORTS'){
 const started=performance.now();
 const row={composition,scenario,step,expected,evidenceClass,seed};
 try{row.actual=await action();row.status='PASS';}
 catch(error){row.status='FAIL';row.errorCode=error.code??error.name;row.actual=String(error.message).slice(0,1500);}
 row.durationMs=Math.round(performance.now()-started);
 results.push(row);return row;
}
const event=()=>({addListener(){},removeListener(){}});
const tab={url:'https://capture.example/fixture',id:1,windowId:1};
const context={tabId:1,windowId:1,url:tab.url,documentId:'fixture-document'};
const describe={google:'Google Drive',onedrive:'OneDrive',dropbox:'Dropbox',cloudflare:'Cloudflare R2'};
const scopes=['workers-r2-bucket-item.read','workers-r2-bucket-item.write'];
async function makeFixture(root,{fresh=true}={}){
 const load=path=>import(pathToFileURL(join(root,path)));
 const [{createScreenshotBackground},{createBasicScreenshotTransport},{createLocalSaveDownloads},rules]=await Promise.all([
  load('extension/screenshot-background.mjs'),load('src/basic/lib/screenshot.js'),load('src/chrome/local-save-downloads.mjs'),load('src/screenshot/rules.mjs')
 ]);
 const hasIntroduction=await access(join(root,'extension/cluddy/session.mjs')).then(()=>true,()=>false);
 const introFactory=hasIntroduction?(await load('extension/cluddy/session.mjs')).createScreenshotIntroduction:null;
 const stored={},rows=new Map(),writes=new Map(),downloads=new Map(),transient=new Map(),available=[],cache=new Map();
 const fixture={available,failMetadata:false,failWrite:false,failCandidates:false,captureHold:null};
 const storage={
  async get(key){return {[key]:structuredClone(stored[key])};},
  async set(values){if(fixture.failWrite)throw Object.assign(Error('Fixture storage failure'),{code:'FIXTURE_STORAGE_FAILURE'});Object.assign(stored,structuredClone(values));}
 };
 let captures=0,nextDownload=0;
 const chrome={storage:{local:storage},runtime:{id:'fixture',async sendMessage(message){
  if(message.channel==='screenshot-result'&&message.state!=='uploading')transient.set(message.operationId,message);
 }},windows:{getLastFocused:async()=>({id:1,type:'normal',focused:true}),onFocusChanged:event()},
 tabs:{query:async()=>[tab],onActivated:event(),onUpdated:event(),onRemoved:event(),onReplaced:event(),
  async captureVisibleTab(){captures++;await fixture.captureHold?.();return 'data:image/png;base64,'+png.toString('base64');}},
 webNavigation:{getFrame:async()=>({...context,documentLifecycle:'active'}),onCommitted:event(),onHistoryStateUpdated:event()},
 downloads:{onChanged:event(),onErased:event(),async search({id}){return downloads.has(id)?[downloads.get(id)]:[];},
  async download({url,filename}){
   assert.deepEqual(Buffer.from(url.split(',')[1],'base64'),png);
   const id=++nextDownload;
   downloads.set(id,{id,url,filename,byExtensionId:'fixture',state:'complete',fileSize:png.length});return id;
  }}
 };
 const localSaves=createLocalSaveDownloads({chrome,indexedDB:new IDBFactory()});
 const basic=createBasicScreenshotTransport({async authorization(provider){
  const target=cloudTargets[provider];
  return {identity:[target.accountId,...(target.rootId?[target.rootId]:[])],accessToken:'fixture',isCurrent:()=>true};
 }},Object.fromEntries(providers.filter(x=>x!=='cloudflare').map(provider=>[provider,{async upload(input){
  await input.beforeCommit();input.onCommitting();
  assert.deepEqual(Buffer.from(input.bytes),png);assert(!writes.has(input.filename));
  writes.set(input.filename,Buffer.from(input.bytes));input.onConfirming();
  return {confirmed:true,provider,id:'fixture-'+input.filename,name:input.filename,requestedName:input.filename,
   size:input.bytes.length,byteVerification:'content-readback'};
 }}])));
 const r2=new Map();
 const oauth={authority:async()=>({sessionId:'fixture-session',scopeEvidence:'provider-returned',scopes,accounts:[{id:'fixture-account'}]}),
  async request(path,options){
   if(!path.includes('/objects/'))return Response.json({success:true,result:{name:'fixture-bucket'}});
   const key=decodeURIComponent(path.split('/objects/')[1]);
   if(options.method==='PUT'){
    options.onSend?.();
    assert(!r2.has(key));
    const bytes=Buffer.from(await options.body.arrayBuffer());assert.deepEqual(bytes,png);
    r2.set(key,bytes);writes.set(key,bytes);return Response.json({success:true,result:{key,size:bytes.length}});
   }
   return new Response(r2.get(key),{status:r2.has(key)?200:404});
  }};
 const connections={
  connected:async()=>available.map(provider=>({target:cloudTargets[provider],connected:true,sessionId:'fixture-session'})),
  bind:(plan,entries)=>plan.outputs.map(({target})=>entries.find(item=>item.target.provider===target.provider)),
  choices:async()=>[...available.map(provider=>({target:cloudTargets[provider],connected:true,label:describe[provider]})),{target:local,connected:true}]
 };
 const opts={chrome,oauth,basic,screenshotConnections:connections,localSaves,
  current:{async recordRemoteResult(row){rows.set(row.operationId,structuredClone(row));return row;},async readRemoteResult(id){return rows.get(id);}},
  fileApi:{async noteRemoteWrite(){}},
  retryCache:{async store(id,image){cache.set(id,image);},async read(id){return cache.get(id);},async remove(id){cache.delete(id);},async prune(){}}
 };
 let background,intro;
 function restart(){
  background=createScreenshotBackground(opts);
  intro=introFactory?.({settings:background.settings,eligibleInstallation:async()=>{
   if(fixture.failMetadata)throw Error('Fixture metadata failure');return fresh;
  },candidates:async completed=>{
   if(fixture.failCandidates)throw Error('Fixture candidate failure');
   return available.filter(provider=>!completed.includes(provider)).map(provider=>({
    target:cloudTargets[provider],label:describe[provider],sessionId:'fixture-session'
   }));
  }});
 }
 restart();
 if(!fresh)await storage.set({[rules.screenshotPreference]:{schemaVersion:1,revision:5,dedup:true,rules:[],defaultTarget:null}});
 return Object.assign(fixture,{restart,stored,localSaves,context,rows,get background(){return background;},
  get intro(){return intro;},
  read:()=>background.settings.read(),request:(...args)=>background.request(...args),
  async capture(expected){
   const before=new Set(transient.keys());
   const priorCaptures=captures,priorWrites=writes.size,priorDownloads=downloads.size;
   background.onCommand(rules.screenshotCommands[priorCaptures%2],tab);
   const end=Date.now()+5000;
   while(![...transient.keys()].some(id=>!before.has(id))&&Date.now()<end)await new Promise(resolve=>setTimeout(resolve,5));
   const result=[...transient.values()].find(row=>!before.has(row.operationId));
   assert(result,'No terminal capture result');
   assert.equal(result.state,'confirmed',result.code);
   assert.equal(captures,priorCaptures+1);
   const localCount=expected.filter(x=>x==='local').length;
   assert.equal(downloads.size-priorDownloads,localCount);
   assert.equal(writes.size-priorWrites,expected.length-localCount);
   const actual=rows.get(result.operationId)?.screenshot;
   const receipts=actual?.plan.outputs.map((output,index)=>{
    assert.equal(actual.outputs[index].checksum,digest(png));
    return {provider:output.target.provider,id:output.outputId,store:'History'};
   })??[];
   const page=await localSaves.list(1);
   const localRows=page.rows.filter(row=>row.operationId===result.operationId);
   assert.equal(localRows.length,localCount);
   for(const row of localRows){
    assert.equal(row.state,'complete');
    receipts.push({provider:'local',id:row.id,store:'Downloads'});
   }
   assert.deepEqual(receipts.map(row=>row.provider).sort(),[...expected].sort());
   return {operationId:result.operationId,receipts,byteCount:png.length};
  }
 });
}

for(const composition of ['normal','no-confirmation','none']){
 const command=spawnSync(process.execPath,['scripts/build-extension.mjs','--onboarding='+composition],{encoding:'utf8'});
 const build=await step(composition,'package','build','Build succeeds and has the declared module composition',async()=>{
  assert.equal(command.status,0,command.stderr);
  const root=join(output,composition);
  await cp('dist/click2cloud',root,{recursive:true,force:true});
  const buildSource=await readFile(join(root,'src/build-info.mjs'),'utf8');
  const manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
  const present=await access(join(root,'extension/cluddy/session.mjs')).then(()=>true,()=>false);
  const artwork=await access(join(root,'extension/cluddy/cloudy-really.png')).then(()=>true,()=>false);
  assert.equal(present,composition!=='none');assert.equal(artwork,composition==='normal');
  assert.equal(manifest.version,'3.35.3');assert.equal(manifest.version_name,'1.0.2');
  return packages[composition]={sourceDigest:JSON.parse(buildSource.slice(buildSource.indexOf('({')+1,-3)).sourceDigest,
   manifestVersion:manifest.version,publicVersion:manifest.version_name,module:present,confirmationArtwork:artwork};
 },'PACKAGED_FILES');
 if(build.status!=='PASS')continue;
 const root=join(output,composition);
 const exercise=async(index)=>{
  const p=await makeFixture(root);
  const order=[...providers];
  for(let i=order.length-1;i>0;i--){const j=random(i+1);[order[i],order[j]]=[order[j],order[i]];}
  const choices=index===0?['no','dismiss','no','dismiss']:index===1?['no','yes','dismiss','no']:
   index===2?['yes','no','dismiss','yes']:order.map(()=>['yes','no','dismiss'][random(3)]);
  const scenario='provider-order-'+index;
  let current='local';
  for(const [i,provider] of order.entries()){
   p.available.push(provider);
   const decision=choices[i];
   const gate=await step(composition,scenario,'connect '+provider+' / '+decision,{unchanged:current},async()=>{
    const offer=await p.intro?.present('fixture-owner');
    if(p.intro){assert.equal(offer.provider,provider);assert.equal(offer.from,current);}
    const pre=await p.capture([current]);
    if(offer){await p.intro.decide('fixture-owner',{...offer,decision});if(decision==='yes')current=provider;}
    const after=await p.capture([current]);
    return {before:pre,after,decision:offer?decision:'none'};
   });
   if(gate.status==='FAIL')return;
  }
  p.restart();
  await step(composition,scenario,'retirement and reload',{default:current,invitation:false},async()=>{
   assert.equal(await p.intro?.present('fixture-owner')??null,null);
   const saved=await p.read();
   assert.equal(saved.defaultTarget.provider,current);
   if(p.intro)assert.equal(saved.defaultOrigin,current==='local'?'committed':'accepted-retired');
   return p.capture([current]);
  });
 };
 for(let index=0;index<(composition==='normal'?iterations:3);index++)await exercise(index);
 await step(composition,'manual-and-import','rules, explicit Automatic and import','Two outputs for a deliberate rule; first connection for explicit Automatic; import preserves committed target',async()=>{
  const p=await makeFixture(root);
  p.available.push('onedrive','google','dropbox');
  const offer=await p.intro?.present('fixture-owner');
  await p.request('save',{name:'Fixture match',websites:[{kind:'host',value:'capture.example'}],destinations:[local,cloudTargets.dropbox]});
  if(offer)await assert.rejects(p.intro.decide('fixture-owner',{...offer,decision:'yes'}),{code:'SCREENSHOT_INVITATION_STALE'});
  const multi=await p.capture(['local','dropbox']);
  await p.request('delete',{ruleId:(await p.read()).rules[0].ruleId});
  await p.request('select-default',{target:null,expectedRevision:(await p.read()).revision});
  const automatic=await p.capture(['onedrive']);
  await p.background.settings.change('replace-manifest',{json:'{"schemaVersion":1,"rules":[],"defaultTarget":{"provider":"local"}}',
   expectedRevision:(await p.read()).revision,approve:async()=>{}});
  p.restart();
  const imported=await p.capture(['local']);
  assert.equal(await p.intro?.present('fixture-owner')??null,null);
  return {multi,automatic,imported};
 });
 if(composition==='none')continue;
 await step(composition,'faults','metadata, candidates, storage write','No offer survives faults and the prior target still delivers bytes',async()=>{
  const receipts=[];
  for(const fault of ['metadata','candidates','write']){
   const p=await makeFixture(root);p.available.push('google','dropbox');
   const first=await p.intro.present('owner');
   if(fault!=='metadata')await p.intro.decide('owner',{...first,decision:'yes'});
   if(fault==='metadata')p.failMetadata=true;
   if(fault==='candidates')p.failCandidates=true;
   if(fault==='write'){
    const second=await p.intro.present('owner');p.failWrite=true;
    await assert.rejects(p.intro.decide('owner',{...second,decision:'yes'}),{code:'FIXTURE_STORAGE_FAILURE'});
   }
   assert.equal(await p.intro.present('owner'),null);
   assert.equal((await p.intro.inspect()).state,'unavailable');
   receipts.push(await p.capture([fault==='metadata'?'local':'google']));
  }
  return receipts;
 });
 await step(composition,'concurrency','in-flight capture keeps its destination','One Local upload in flight followed by one Dropbox capture',async()=>{
  const p=await makeFixture(root);p.available.push('dropbox');
  let arrive,unblock;
  const began=new Promise(resolve=>{arrive=resolve;});
  const release=new Promise(resolve=>{unblock=resolve;});
  p.captureHold=()=>{arrive();return release;};
  const pending=p.capture(['local']);await began;
  try{
   const offer=await p.intro.present('owner');
   await p.intro.decide('owner',{...offer,decision:'yes'});
  }finally{unblock();p.captureHold=null;}
  return {before:await pending,after:await p.capture(['dropbox'])};
 });
}

if(process.env.REDOWN_BASELINE_PACKAGE){
 await step('none','pinned baseline comparison','Equivalent established manual rules and Automatic',
  'Pinned 1.0.1 and 1.0.2 without Cluddy deliver the same outputs and receipts',async()=>{
  const captures={};
  for(const [version,root] of [['1.0.1',resolve(process.env.REDOWN_BASELINE_PACKAGE)],['1.0.2',join(output,'none')]]){
   const p=await makeFixture(root,{fresh:false});p.available.push('onedrive','dropbox');
   const automatic=await p.capture(['onedrive']);
   await p.request('save',{name:'Manual route',websites:[],destinations:[local,cloudTargets.dropbox]});
   const manual=await p.capture(['local','dropbox']);
   p.restart();
   captures[version]={automatic,manual,afterRestart:await p.capture(['local','dropbox'])};
  }
  return captures;
 });
}
await step('none','upgrade','Carry forward the exact accepted destination',
 'A stored Dropbox acceptance continues to save to Dropbox without the module',async()=>{
 const p=await makeFixture(join(output,'none'));
 p.available.push('google','dropbox');
 p.stored.screenshotRulesV1={schemaVersion:1,revision:3,dedup:true,rules:[],
  defaultTarget:cloudTargets.dropbox,defaultOrigin:'accepted',screenshotIntro:['google','dropbox']};
 p.restart();
 return p.capture(['dropbox']);
});
await step('normal','API authority','Account scope, host confirmation and revision',
 'Read returns initial Local. Wrong scope and absent host confirmation block the write. One host-approved change commits.',async()=>{
 const root=join(output,'normal');
 const [engine,permissions,gateway,client]=await Promise.all(['service','permissions','gateway','client']
  .map(name=>import(pathToFileURL(join(root,'src/api/'+name+'.mjs')))));
 const p=await makeFixture(root);
 p.available.push('dropbox');
 const grants=permissions.createPermissions();
 const api=engine.createEngineApi({engine:{},current:{},screenshotSettings:()=>p.background.settings,screenshotIntroduction:()=>p.intro.inspect(),
  authorize:grants.authorize,confirm:grants.confirm});
 const methods=['getScreenshotDefault','setScreenshotDefault','inspectScreenshotIntroduction'];
 const host=gateway.createAgentGateway({api});
 const actor='fixture-agent',expiresAt=Date.now()+60_000;
 const handle=host.grant({actor,methods,expiresAt});
 const connection=client.createAgentClient({gateway:host,handle,authenticatedActor:actor});
 const parameters={target:cloudTargets.dropbox,expectedRevision:0,confirmed:true};
 const authorize=accounts=>grants.issue({actor,accounts,methods,expiresAt});
 authorize(['other-fixture-account']);
 const rejected=await connection.invoke('setScreenshotDefault',parameters);assert.equal(rejected.code,'PERMISSION_DENIED');
 authorize(['fixture-account']);
 const before=(await connection.invoke('getScreenshotDefault')).data;assert.equal(before.mode,'initial-local');
 const noApproval=await connection.invoke('setScreenshotDefault',parameters);assert.equal(noApproval.code,'CONFIRMATION_REQUIRED');
 grants.approve(actor,'setScreenshotDefault',parameters);
 const saved=await connection.invoke('setScreenshotDefault',parameters);assert.equal(saved.state,'completed',saved.code);
 const replay=await connection.invoke('setScreenshotDefault',parameters);assert.equal(replay.code,'SCREENSHOT_CONFIGURATION_CHANGED');
 const intro=await connection.invoke('inspectScreenshotIntroduction');assert.equal(intro.data.state,'retired');
 return {before:before.mode,approved:saved.data.mode,blocked:[rejected.code,noApproval.code,replay.code],capture:await p.capture(['dropbox'])};
});

const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{
  const [composition,...pieces]=new URL(req.url,'http://fixture').pathname.split('/').slice(1);
  const base=resolve(output,composition),path=resolve(base,pieces.join('/'));
  if(!['normal','no-confirmation','none'].includes(composition)||!path.startsWith(base+sep))return res.writeHead(404).end();
  res.setHeader('Content-Security-Policy',"script-src 'self';style-src 'self';object-src 'none'");
  if(path.endsWith('/journey.html')){
   return res.end('<!doctype html><html data-theme="dark" data-aesthetic="onyx"><head><meta charset="utf-8"><link rel="stylesheet" href="extension/app.css"><link rel="stylesheet" href="extension/aesthetic.css"></head><body><main id="main"></main></body></html>');
  }
  const data=await readFile(path);
  res.setHeader('Content-Type',mime[extname(path)]??'application/octet-stream');
  res.end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:true});
 packages.browser=browser.version();
 for(const composition of ['normal','no-confirmation','none']){
  const root=join(output,composition);
  const p=await makeFixture(root);
  const page=await browser.newPage({viewport:{width:480,height:800}});
  page.setDefaultTimeout(5000);
  const evidenceClass='PACKAGED_CHROMIUM_WITH_ISOLATED_TRANSPORTS';
  try{
   await page.exposeFunction('fixtureRequest',async message=>{
    try{
     if(message.channel==='redown-screenshot-intro'){
      const intro=p.intro;
      const {action}=message;
      const data=action==='present'?await intro.present('browser-page'):
       action==='decide'?await intro.decide('browser-page',message):await intro[action]?.('browser-page');
      return {ok:true,data};
     }
     const data=await p.request(message.method,message.params);
     return {state:'completed',data};
    }catch(error){return {ok:false,state:'failed',code:error.code??'FIXTURE_REQUEST_FAILED'};}
   });
   await page.addInitScript(()=>{
    const listeners=new Set(),changes=new Set();
    const readPref={};
    globalThis.fixtureStatus=()=>{for(const listener of listeners)listener({channel:'redown-basic-status'});};
    globalThis.chrome={
     runtime:{onMessage:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)},id:'fixture',sendMessage:globalThis.fixtureRequest},
     commands:{getAll:async()=>[{name:'screenshot.capture.alt-q',shortcut:'Alt+U'},{name:'screenshot.capture.ctrl-shift-y',shortcut:'Ctrl+Shift+L'}]},
     storage:{local:{get:async key=>({[key]:readPref[key]}),set:async values=>Object.assign(readPref,values)},
      onChanged:{addListener:fn=>changes.add(fn),removeListener:fn=>changes.delete(fn)}},tabs:{create:async()=>{}}
    };
   });
   const base='http://127.0.0.1:'+server.address().port+'/'+composition+'/';
   await page.goto(base+'journey.html');
   await step(composition,'rendered consent','decision and confirmation',
    {localBeforeConsent:true,confirmation:composition==='normal',module:composition!=='none'},async()=>{
    if(composition==='none'){
     await page.evaluate(async()=>{const {mountScreenshotIntroduction}=await import('./extension/screenshot-intro-shelf.mjs');mountScreenshotIntroduction({chrome});});
     p.available.push('google');await page.evaluate(()=>fixtureStatus());
     assert.equal(await page.locator('.cluddy-notice').count(),0);
     return p.capture(['local']);
    }
    p.available.push('google');
    await page.evaluate(async()=>{
     const button=document.createElement('button');button.id='behind';button.textContent='Underlying navigation';document.body.append(button);
     const {mountScreenshotIntroduction}=await import('./extension/screenshot-intro-shelf.mjs');
     mountScreenshotIntroduction({chrome,feedback:message=>{document.body.dataset.message=message;}});
    });
    const modal=page.getByRole('dialog',{name:'Switch to Google Drive?'});
    await modal.waitFor();
    assert.equal(await modal.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0),true);
    assert.equal(await page.locator('#behind').evaluate(button=>button.closest('dialog:modal')===null&&!!document.querySelector('dialog:modal')),true);
    assert.equal(await modal.getByRole('button',{name:'No'}).evaluate(el=>el===document.activeElement),true);
    const before=await p.capture(['local']);
    if(composition==='normal')await page.screenshot({path:join(output,'cluddy-invitation.png')});
    await modal.getByRole('button',{name:'Yes',exact:true}).click();
    await modal.waitFor({state:'hidden'});
    const after=await p.capture(['google']);
    if(composition==='normal'){
     await page.getByRole('img',{name:'REALLY?'}).waitFor();
     await page.waitForTimeout(1150);
     await page.screenshot({path:join(output,'cluddy-really.png')});
     await page.getByText('Screenshots now go to Google Drive.').waitFor();
     assert.deepEqual(await page.locator('.cluddy-notice kbd').allTextContents(),['Alt','U','Ctrl','Shift','L']);
     await page.screenshot({path:join(output,'cluddy-instructions.png')});
     await page.getByRole('button',{name:'Dismiss confirmation'}).click();
    }else assert.equal(await page.locator('.cluddy-notice .reward').count(),0);
    return {before,after,frames:composition==='normal'?['cluddy-invitation.png','cluddy-really.png','cluddy-instructions.png']:[]};
   },evidenceClass);

   await step(composition,'default Save','stage, refresh, Save, capture and reopen',
    'The top card and actual capture change only on Save. Provider refresh keeps the draft.',async()=>{
    await page.reload();
    p.available.splice(0,p.available.length,'google','dropbox');
    await page.evaluate(async()=>{
     const {createScreenshotPage}=await import('./extension/screenshot-page.mjs');
     const api=async method=>({state:'completed',data:{
      accounts:[{id:'fixture-account',name:'Workspace fixture'}],
      buckets:[{name:'fixture-bucket'}],entries:[{key:'candidate/',displayName:'candidate',folder:true}]
     }});
     globalThis.screenPage=createScreenshotPage({api,dialog(){},closeDialog(){},esc:String});
     await screenPage.mount(document.querySelector('main'));
    });
    const card=page.locator('[data-default-card]'),selector=page.locator('[data-default-target]');
    const beforeLabel=await card.innerText();
    const target=await selector.locator('option').filter({hasText:'Dropbox'}).first().getAttribute('value');
    await selector.selectOption(target);
    assert.equal(await card.innerText(),beforeLabel);
    const before=await p.capture([composition==='none'?'local':'google']);
    await page.evaluate(()=>fixtureStatus());
    await page.waitForFunction(value=>document.querySelector('[data-default-target]').value===value,target);
    p.available.splice(1,1);
    await page.evaluate(()=>fixtureStatus());
    await page.waitForFunction(value=>[...document.querySelector('[data-default-target]').options].some(option=>option.value===value&&option.disabled),target);
    await page.locator('[data-save-default]').click();
    await page.locator('[data-default-status]').getByText(/unavailable|Could not save|Connect/i).waitFor();
    assert.equal(await card.innerText(),beforeLabel);
    assert.equal(await selector.inputValue(),target);
    p.available.push('dropbox');
    await page.evaluate(()=>fixtureStatus());
    await page.locator('[data-save-default]').click();
    await card.getByText(/Dropbox/).waitFor();
    assert.equal((await p.read()).defaultTarget.provider,'dropbox');
    const after=await p.capture(['dropbox']);
    await page.evaluate(()=>screenPage.mount(document.querySelector('main')));
    await card.getByText(/Dropbox/).waitFor();
    assert.equal(await card.count(),1);
    if(composition==='normal')await page.screenshot({path:join(output,'screenshot-default-card.png')});
    return {before,after,beforeLabel,afterLabel:await card.innerText(),evidence:composition==='normal'?'screenshot-default-card.png':null};
   },evidenceClass);

   if(composition==='normal')await step(composition,'default Save','Choose a Cloudflare subfolder and preserve the top card through rule paging',
    {provider:'cloudflare',prefix:'candidate/',dedicatedCards:1},async()=>{
    p.available.push('cloudflare');
    await page.evaluate(()=>fixtureStatus());
    await page.locator('[data-default-target]').selectOption('cloudflare');
    await page.getByRole('button',{name:'Choose folders'}).click();
    await page.getByRole('button',{name:'Workspace fixture'}).click();
    await page.getByRole('button',{name:'Browse fixture-bucket'}).click();
    await page.getByRole('checkbox',{name:'candidate'}).check();
    await page.evaluate(()=>fixtureStatus());
    const card=page.locator('[data-default-card]');
    assert.match(await card.innerText(),/Dropbox/);
    await page.locator('[data-save-default]').click();
    await card.getByText(/candidate/).waitFor();
    const capture=await p.capture(['cloudflare']);
    assert.equal((await p.read()).defaultTarget.prefix,'candidate/');
    for(let i=0;i<26;i++)await p.request('save',{name:'Unmatched rule '+i,
     websites:[{kind:'host',value:'site'+i+'.example'}],destinations:[local]});
    await page.evaluate(()=>screenPage.mount(document.querySelector('main')));
    await page.getByRole('button',{name:'Next',exact:true}).click();
    assert.equal(await card.count(),1);assert.match(await card.innerText(),/candidate/);
    return {capture,shown:await card.innerText()};
   },evidenceClass);
   if(composition==='normal')await step(composition,'notice lifecycle','A live notice interrupts an invitation and a dismissal releases the modal',
    {interruptionKeepsDefault:true,dismissalConsumesProvider:true},async()=>{
    const fixture=await makeFixture(root);
    fixture.available.push('onedrive');
    await page.exposeFunction('priorityRequest',async message=>{
     const {action}=message;
     if(action==='present')return {ok:true,data:await fixture.intro.present('priority-fixture')};
     if(action==='decide')return {ok:true,data:await fixture.intro.decide('priority-fixture',message)};
     return {ok:true,data:await fixture.intro[action]?.('priority-fixture')};
    });
    await page.reload();
    await page.evaluate(async()=>{
     chrome.runtime.sendMessage=globalThis.priorityRequest;
     const {mountScreenshotIntroduction}=await import('./extension/screenshot-intro-shelf.mjs');
     mountScreenshotIntroduction({chrome,feedback:()=>{}});
    });
    const modal=page.getByRole('dialog',{name:'Switch to OneDrive?'});
    await modal.waitFor();
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:true})));
    await modal.waitFor({state:'hidden'});
    assert.equal(await page.locator('dialog:modal').count(),0);
    const before=await fixture.capture(['local']);
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:false})));
    await modal.waitFor();
    await modal.getByRole('button',{name:'Dismiss invitation'}).click();
    await modal.waitFor({state:'hidden'});
    assert.deepEqual((await fixture.intro.inspect()).completed,['onedrive']);
    return {before,after:await fixture.capture(['local'])};
   },evidenceClass);
   if(composition==='normal')await step(composition,'reveal and loader','draft preview, decoded animation, first canvas frame and Save',
    {expectedFadeMs:320,firstStage:'0',firstCaption:'canvas'},async()=>{
    await page.reload();
    await page.evaluate(async()=>{
     const {createLoadingPreferences}=await import('./extension/loading-preferences.mjs');
     const {mountLoadingPreviewSettings}=await import('./extension/loading-preview-settings.mjs');
     const {mountCloudy}=await import('./src/explorer/loading-visuals/cloudy.mjs');
     const prefs=createLoadingPreferences(chrome.storage);await prefs.ready;
     globalThis.journeyPrefs=prefs;
     const loader=mountCloudy(document.body,{label:'Loading'});globalThis.firstCloudy=loader;
     const canvas=loader.element.shadowRoot.querySelector('canvas');
     const context=canvas.getContext('2d');
     globalThis.firstCaption={stage:loader.element.dataset.stage,
      domHidden:loader.element.shadowRoot.querySelector('.caption').hidden,
      lightPixels:Array.from(context.getImageData(0,65,canvas.width,14).data).filter((v,i)=>i%4===0&&v>=240).length};
     mountLoadingPreviewSettings(document.querySelector('main'),{preferences:prefs,selection:()=>({mode:'cloudy'})});
    });
    const first=await page.evaluate(()=>firstCaption);
    assert.equal(first.stage,'0');assert(first.domHidden);assert(first.lightPixels>0);
    await page.screenshot({path:join(output,'monochrome-first-frame.png')});
    await page.evaluate(()=>firstCloudy.destroy());
    assert.equal(await page.locator('#image-reveal-duration').textContent(),'0.25× · 1600 ms');
    await page.locator('.loading-sample').scrollIntoViewIfNeeded();
    await page.locator('[data-preview-loading]').click();
    await page.locator('#image-reveal-style').selectOption('fade');
    await page.waitForFunction(()=>document.querySelector('.loading-sample img')?.getAnimations().length>0);
    const frame=await page.locator('.loading-sample img').evaluate(img=>({width:img.naturalWidth,ms:img.getAnimations()[0].effect.getTiming().duration}));
    assert.equal(frame.ms,320);assert(frame.width>0);
    assert.equal(await page.evaluate(()=>journeyPrefs.value.style),'retro');
    await page.locator('[data-settings-save]').click();
    await page.waitForFunction(()=>journeyPrefs.value.style==='fade');
    return {first,frame,evidence:'monochrome-first-frame.png'};
   },evidenceClass);
  }finally{await page.close();}
 }
}catch(error){
 results.push({scenario:'packaged browser fixture',status:'FAIL',errorCode:error.code??error.name,actual:String(error.message).slice(0,1500)});
}finally{
 await browser?.close();
 server.close();
}
for(const missing of [
 ['installed Chrome and native shortcut delivery','NOT TESTED'],
 ['physical Windows / live-provider accounts','NOT TESTED']
])results.push({scenario:missing[0],status:missing[1],evidenceClass:'EXTERNAL_ACCEPTANCE'});
const restored=spawnSync(process.execPath,['scripts/build-extension.mjs'],{encoding:'utf8'});
if(restored.status!==0)results.push({scenario:'restore normal build',status:'FAIL',actual:restored.stderr.slice(0,1000)});
await writeFile(join(output,'journey-results.json'),JSON.stringify(status(),null,2)+'\n');
const counts=Object.fromEntries(Object.entries(Object.groupBy(results,row=>row.status)).map(([key,items])=>[key,items.length]));
console.log(JSON.stringify({seed,iterations,counts,result:join(output,'journey-results.json')}));
if(counts.FAIL)process.exitCode=1;
