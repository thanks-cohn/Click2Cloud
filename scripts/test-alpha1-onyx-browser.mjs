// Render real package files with disposable IndexedDB and explicit browser/provider fixtures.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {extname, join, resolve, sep} from 'node:path';
import {chromium} from 'playwright-core';
import {pdfFixture} from '../tests/fixtures/campaign-007-pdf.mjs';

const packageRoot=resolve(process.env.C2C_ALPHA_BUILD??'dist/click2cloud');
const output=resolve(process.env.C2C_ALPHA_EVIDENCE??'work/alpha1-onyx');
const reference=process.env.C2C_ALPHA_BEFORE==='1';
const journey=process.env.C2C_ALPHA_JOURNEY;
const manifest=JSON.parse(await readFile(join(packageRoot,'manifest.json')));
const candidate=['1.0.4','1.0.5'].includes(manifest.version_name);
const visibleDefault=manifest.version_name==='1.0.5';
const assets=Object.fromEntries(await Promise.all(Object.entries({
 'fixture-image.png':'tests/fixtures/images/picture.png',
 'fixture-audio.wav':'tests/fixtures/saved-media/tone.wav',
 'fixture-video.webm':'tests/fixtures/saved-media/pattern.webm',
 'fixture-video-2.mp4':'tests/fixtures/saved-media/pattern.mp4',
 'fixture-portrait.mp4':'tests/fixtures/saved-media/pattern-portrait.mp4',
 'fixture-basic.mp3':'tests/fixtures/saved-media/tone.mp3',
}).map(async([name,path])=>[name,Array.from(await readFile(path))])));
const checks=[];
const errors=[];
const mime={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.html':'text/html','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'};
const screenshotBytes=Array.from(await readFile('tests/fixtures/images/picture.png'));
await mkdir(output,{recursive:true});
const server=createServer(async(request,response)=>{
 try{
  const path=new URL(request.url,'http://localhost').pathname;
  const base=path.startsWith('/tests/')?resolve('.'):packageRoot;
  const file=resolve(base,'.'+path);
  if(!file.startsWith(base+sep))return response.writeHead(404).end();
  const content=await readFile(file);
  response.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream');
  if(journey==='campaign-007-pdf')
   response.setHeader('Content-Security-Policy',manifest.content_security_policy.extension_pages);
  response.end(content);
 }catch{response.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const evidence={class:'PACKAGED_FILES_IN_CHROMIUM_WITH_BROWSER_AND_PROVIDER_FIXTURES',version:manifest.version_name,reference,checks,errors};
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:true});
 evidence.browser=browser.version();
 const context=await browser.newContext({viewport:{width:800,height:800},deviceScaleFactor:1});
 const page=await context.newPage();
 page.setDefaultTimeout(9000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.context().addInitScript(()=>{
  const runtimeListeners=new Set(),preferenceListeners=new Set(),providers=new Map([
   ['google',{connected:true,ready:true,authorized:true}],
   ['onedrive',{connected:false,ready:false,reason:'AUTH_REQUIRED'}],
   ['dropbox',{connected:true,ready:false,reason:'AUTH_REQUIRED',message:'Sign in again to reach the original destination.'}]
  ]);
  window.fixtureProviderStatus=(provider,status)=>{
   providers.set(provider,status);
   window.fixtureNotify({channel:'redown-basic-status',status:{provider,...status}});
  };
  const storage=()=>JSON.parse(localStorage.getItem('alphaFixturePrefs')??'{}');
  const changes=(before,after)=>Object.fromEntries(Object.keys(after)
    .filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key]))
    .map(key=>[key,{oldValue:before[key],newValue:after[key]}]));
  window.addEventListener('storage',event=>{
   if(event.key==='alphaFixturePrefs')for(const listener of preferenceListeners)
    listener(changes(JSON.parse(event.oldValue??'{}'),JSON.parse(event.newValue??'{}')),'local');
  });
  globalThis.chrome={
   runtime:{id:'alpha-fixture',getURL:path=>new URL(path,location.origin).href,
    onMessage:{addListener:fn=>runtimeListeners.add(fn),removeListener:fn=>runtimeListeners.delete(fn)},
    async sendMessage(message){
     if(message.channel==='redown-basic-v1'){
      const {provider}=message.input;
      if(message.op==='history.get'&&window.stabilizationHistory?.attempts[message.input.id])
       return {ok:true,value:window.stabilizationHistory.attempts[message.input.id]};
      if(message.op==='history.readImagePreview'&&window.stabilizationHistory?.attempts[message.input.id]){
       if(window.holdHistory&&message.input.id==='camera-history-2')await window.holdHistory;
       return {ok:true,value:{mime:'image/png',preview:window.stabilizationHistory.preview}};
      }
      if(message.op==='history.get'&&message.input.id==='fixture-9')return {ok:true,value:window.basicImageFixture};
      if(message.op==='history.stageDownload'){
       const {createHistoryDownloadReader}=await import('/src/basic/lib/history-download.js');
       const retained=message.input.id==='fixture-9'?window.basicImageFixture:window.basicAudioFixtures[message.input.id];
       const binding=['fixture-basic-account',...(provider==='google'?[]:['fixture-basic-root'])];
       const reader=createHistoryDownloadReader({
        readAttempt:async()=>retained,
        auth:{authorization:async()=>({identity:binding,accessToken:'fixture',scopes:['files.content.read'],isCurrent:()=>true})},
        adapters:{[provider]:{async readSavedContent({write}){await write(new Uint8Array(window.fixtureImageData[message.input.playback?'fixture-basic.mp3':'fixture-image.png']));}}}
       });
       return {ok:true,value:await reader.stage(message.input,'alpha-fixture')};
      }
      if(message.op==='history.latestOutcome')return {ok:true,value:null};
      if(message.op==='providers.goTo'){
       (window.fixtureGoTo??=[]).push(provider);
       return {ok:true,value:{opened:true}};
      }
      return {ok:true,value:providers.get(provider)??{}};
     }
     if(message.channel==='queue-history-scan')return {ok:true,records:[]};
     if(message.channel==='redown-local-downloads')return {ok:true,data:{rows:[],total:0,page:1,pages:1}};
     if(message.channel==='screenshot'&&window.screenshotJourney){
      try{return {state:'completed',data:await window.screenshotJourney.request(message.method,message.params)};}
      catch(error){return {state:'blocked',code:error.code??error.message};}
     }
     if(message.channel==='screenshot'&&message.method==='read')return {state:'completed',data:{rules:[],revision:0}};
     if(message.channel==='screenshot'&&message.method==='destinations')return {state:'completed',data:[]};
     if(message.channel!=='engine')return null;
     if(window.c007Reads&&message.cancelReadId){window.c007Cancelled.push(message.cancelReadId);return null;}
     if(window.c007Reads&&message.method==='readFileChunk'){
      const {key,offset}=message.params;
      window.c007Reads.push({key,offset,id:message.readId});
      if(key===window.c007Hold?.key&&offset===65536)await window.c007Hold.promise;
      if(key===window.c007Failure?.key&&offset===65536)return {state:'failed',code:window.c007Failure.code};
     }
     const {invoke}=await import('/tests/product-browser-host.mjs');
     if(message.method==='getConfiguration'&&window.alphaHoldColor)await window.alphaHoldColor;
     if(message.method==='getGalleryLoadingVisual'&&window.holdSettings)await window.holdSettings;
     return invoke({version:message.version,method:message.method,params:message.params});
    }},
   storage:{local:{
    async get(keys){
     if(Array.isArray(keys)&&keys.includes('aestheticPreferenceV1')&&window.alphaHoldTheme)await window.alphaHoldTheme;
     const values=storage();return Object.fromEntries([keys].flat().map(key=>[key,values[key]]));
    },
    async set(update){
     if(window.failLoadingWrite&&Object.hasOwn(update,'redownLoadingPresentationV1'))throw Error('FIXTURE_FAILED_WRITE');
     const before=storage(),after={...before,...update};
     localStorage.setItem('alphaFixturePrefs',JSON.stringify(after));
     for(const listener of preferenceListeners)listener(changes(before,after),'local');
    }
   },onChanged:{addListener:fn=>preferenceListeners.add(fn),removeListener:fn=>preferenceListeners.delete(fn)}},
   windows:{getCurrent:async()=>({id:1})},
   commands:{getAll:async()=>[]},
   downloads:{
    async download({url,filename}){
     window.fixtureDownloaded={filename,bytes:[...new Uint8Array(await (await fetch(url)).arrayBuffer())]};
     return 1;
    },
    search:async()=>[{id:1,state:'complete',fileSize:window.fixtureDownloaded?.bytes.length}],
    onChanged:{addListener(){},removeListener(){}}
   }
  };
  window.addEventListener('storage',event=>{
   if(event.key!=='alphaFixturePrefs')return;
   const before=JSON.parse(event.oldValue??'{}'),after=JSON.parse(event.newValue??'{}');
   const changed=Object.fromEntries(Object.keys(after).filter(key=>JSON.stringify(after[key])!==JSON.stringify(before[key]))
    .map(key=>[key,{newValue:after[key]}]));
   for(const listener of preferenceListeners)listener(changed,'local');
  });
  window.fixtureNotify=message=>runtimeListeners.forEach(fn=>fn(message,{id:'alpha-fixture'}));
  if(new URLSearchParams(location.search).has('holdTheme')){
   window.alphaHoldTheme=new Promise(resolve=>{window.releaseAlphaTheme=resolve;});
   window.alphaHoldColor=new Promise(resolve=>{window.releaseAlphaColor=resolve;});
  }
 });
 const load=async({hold=false}={})=>{
  await page.goto(origin+'/extension/app.html?fixturePerformance=1'+(hold?'&holdTheme=1':''),{waitUntil:hold?'commit':'load'});
 };
 if(!reference&&!['first-paint','campaign-007-documents','campaign-007-setup','campaign-007-pdf','stabilization-camera','stabilization-views'].includes(journey)){
  // Freeze the bounded fail-open timer while the two delayed reads are exercised.
  const time=Date.now();
  await page.clock.install({time:new Date(time)});
  await page.clock.pauseAt(new Date(time+30000));
  await load({hold:true});
  await page.waitForFunction(()=>document.documentElement.hasAttribute('data-aesthetic-pending')&&document.body&&typeof releaseAlphaTheme==='function',null,{polling:20});
  assert.equal(await page.locator('body').evaluate(node=>getComputedStyle(node).visibility),'hidden');
  await page.evaluate(()=>releaseAlphaTheme());
  await page.waitForFunction(()=>document.documentElement.dataset.aesthetic==='onyx',null,{polling:20});
  assert.equal(await page.locator('body').evaluate(node=>getComputedStyle(node).visibility),'hidden');
  await page.evaluate(()=>releaseAlphaColor());
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-aesthetic-pending'),null,{polling:20});
  await page.clock.resume();
  checks.push({gate:'delayed-preference-and-color-release',state:'PASS'});
 }else await load();
 await page.locator('#theme:enabled').waitFor();
 await page.waitForFunction(()=>window.productFixture);
 const theme=()=>page.locator('html').getAttribute('data-aesthetic');
 assert.equal(await theme(),reference?'minimal':'onyx');

 async function navigate(id,target=page){
  const selector='[data-view="'+id+'"]';
  if(await target.locator('#header-menu '+selector).count()){
   if(await target.locator('#header-menu').isHidden())await target.locator('#header-more').click();
   await target.locator('#header-menu '+selector).click();
  }else await target.locator('header nav '+selector).click();
  await target.waitForFunction(id=>document.querySelector('#shell').dataset.view===id,id);
 }

 if(journey==='stabilization-camera'){
  const seed=()=>page.evaluate(async()=>{
   const {createScreenshotRules}=await import('/src/screenshot/rules.mjs');
   const targets=[
    {provider:'google',accountId:'google-original',location:'general-cloud'},
    {provider:'onedrive',accountId:'onedrive-original',rootId:'drive',location:'redown-folder'},
    {provider:'dropbox',accountId:'dropbox-original',rootId:'root',location:'redown-folder'}
   ];
   const rules=createScreenshotRules({storage:chrome.storage.local,authorizeTarget:async target=>target});
   if((await rules.read()).revision===0){
    await rules.change('select-default',{target:{provider:'local'},expectedRepresentative:null});
    await rules.change('save',{name:'Existing Google choice',websites:[],destinations:[targets[0]]});
   }
   window.cameraRequests=[];
   window.screenshotJourney={request(method,params){
    cameraRequests.push({method,params});
    if(method==='read')return rules.read();
    if(method==='destinations')return targets.map(target=>({target,connected:true,readiness:'ready'}));
    if(window.failCameraWrite)throw Object.assign(Error(),{code:'FIXTURE_WRITE_FAILED'});
    return rules.change(method,params);
   }};
   for(const {provider} of targets)window.fixtureProviderStatus(provider,{connected:true,authorized:true,ready:true});
  });
  await seed();
  const camera=provider=>page.locator('.remote-provider[data-provider="'+provider+'"] [data-screenshot-default]');
  await camera('google').press('Enter');
  await page.waitForFunction(()=>document.querySelector('.remote-provider[data-provider=google] [data-screenshot-default]').getAttribute('aria-pressed')==='true');
  const selected=await page.evaluate(async()=>{
   const cfg=await screenshotJourney.request('read');
   return cfg.rules.find(rule=>rule.ruleId===cfg.defaultRuleId);
  });
  assert.deepEqual(selected.destinations,[{provider:'google',accountId:'google-original',connectionId:'google:google-original',location:'general-cloud'}]);
  assert.equal(await page.locator('#shell').getAttribute('data-view'),'remotes');
  assert.equal(await page.locator('[data-screenshot-default][aria-pressed=true]').count(),1);
  await page.evaluate(()=>{window.failCameraWrite=true;});
  await camera('onedrive').press('Enter');
  await page.locator('[data-provider=onedrive] [data-feedback]').filter({hasText:/Could not confirm/}).waitFor({state:'attached'});
  assert.equal(await camera('google').getAttribute('aria-pressed'),'true');
  await page.evaluate(()=>{window.failCameraWrite=false;});
  await camera('dropbox').press('Enter');
  await page.waitForFunction(()=>document.querySelector('.remote-provider[data-provider=dropbox] [data-screenshot-default]').getAttribute('aria-pressed')==='true');
  await page.reload();await page.locator('#theme:enabled').waitFor();
  await seed();
  await page.waitForFunction(()=>document.querySelector('.remote-provider[data-provider=dropbox] [data-screenshot-default]').getAttribute('aria-pressed')==='true');
  await page.evaluate(()=>window.fixtureProviderStatus('dropbox',{connected:false,ready:false,reason:'AUTH_SIGNED_OUT'}));
  assert.equal(await camera('dropbox').getAttribute('aria-pressed'),'true');
  assert(await camera('dropbox').isDisabled());
  await navigate('screenshot');
  await page.locator('[data-default-target]').selectOption('local');
  await page.getByText('Default destination saved.',{exact:true}).waitFor();
  await navigate('remotes');
  await page.waitForFunction(()=>!document.querySelector('[data-screenshot-default][aria-pressed=true]'));
  const writes=await page.evaluate(()=>cameraRequests.filter(item=>item.method==='select-default'));
  assert.equal(writes.length,1);
  assert.deepEqual(writes[0].params.target,{provider:'local'});
  checks.push({gate:'Camera uses saved exact route, committed readback, logout, reload, and existing Screenshots writer',state:'PASS'});
 }else if(journey==='stabilization-views'){
  await page.evaluate(()=>{
   window.badViewFrames=[];window.observedViewFrames=0;window.frameSampling=true;
   const label={remotes:/All Your Clouds/i,history:/^History$/,settings:/^Settings$/,queue:/^Queue$/,
     downloads:/^Downloads$/,screenshot:/^Screenshots$/};
   function sample(){
    if(!window.frameSampling)return;
    const view=document.querySelector('#shell').dataset.view,main=document.querySelector('#main');
    const current=main.querySelector('h1')?.textContent??'';
    if(view!=='explorer'&&(!label[view]?.test(current)||main.querySelector('.remote-providers')&&view!=='remotes'))
     badViewFrames.push({view,current});
    if(view==='explorer'&&!main.querySelector('.explorer-shell')&&!/File Explorer/.test(current))badViewFrames.push({view,current});
    observedViewFrames++;requestAnimationFrame(sample);
   }
   requestAnimationFrame(sample);
  });
  for(const finish of ['onyx','midnight-violet'])for(const theme of ['dark','light']){
   await page.evaluate(async({finish,theme})=>{
    const {AESTHETIC_PREFERENCE_KEY}=await import('/src/aesthetic/host.mjs');
    await chrome.storage.local.set({[AESTHETIC_PREFERENCE_KEY]:{id:'onyx-arcade',onyxFinish:finish}});
    const fixture=productFixture;
    const snapshot=await fixture.current.read();
    await fixture.api.invoke({version:'3+1.1',method:'commitConfigChange',
     params:{expectedRevision:snapshot.product.revision,idempotencyKey:crypto.randomUUID(),changes:[{type:'setTheme',theme}]}},'gui');
   },{finish,theme});
   await page.setViewportSize({width:finish==='onyx'?350:800,height:740});
   await navigate('remotes');
   await page.evaluate(()=>{window.holdSettings=new Promise(resolve=>{window.resumeSettings=resolve;});});
   await navigate('settings');
   await page.evaluate(()=>new Promise(requestAnimationFrame));
   await navigate('history');
   await page.evaluate(()=>{window.resumeSettings();window.holdSettings=null;});
   for(const view of ['remotes','history','queue','downloads','screenshot','explorer','remotes','history'])await navigate(view);
  }
  const frames=await page.evaluate(()=>{frameSampling=false;return {count:observedViewFrames,bad:badViewFrames};});
  assert(frames.count>50);
  assert.deepEqual(frames.bad,[]);
  checks.push({gate:'Shelf changes views atomically while Settings reads are held',frames:frames.count,state:'PASS'});

  await page.evaluate(async bytes=>{
   const {encodePreview}=await import('/src/basic/lib/preview.mjs');
   const {basicReceipt}=await import('/src/queue/receipts.mjs');
   const {createHistoryStore}=await import('/src/queue/store.mjs');
   const now=Date.now();
   const attempts=Object.fromEntries([1,2].map(n=>{
    const id='camera-history-'+n;
    return [id,{id,provider:'google',state:'SAVED',confirmed:true,objectId:'image-'+n,filename:'Preview '+n+'.png',
     mime:'image/png',bytes:bytes.length,destination:{accountId:'history-account'},createdAt:now-n,updatedAt:now-n}];
   }));
   window.stabilizationHistory={attempts,preview:encodePreview(Uint8Array.from(bytes),'image/png')};
   const store=createHistoryStore();await store.reconcile(Object.values(attempts).flatMap(basicReceipt));await store.close();
  },screenshotBytes);
  await navigate('remotes');
  await navigate('history');
  const first=page.locator('[data-record-id="basic:google:camera-history-1"]');
  const imageDisclosure=first.getByText('Image',{exact:true});
  if(!await imageDisclosure.evaluate(node=>node.parentElement.open))await imageDisclosure.click();
  await first.getByRole('button',{name:'Preview Preview 1.png'}).click();
  const preview=page.locator('.queue-image-dialog');
  await preview.locator('img.preview:not([hidden])').waitFor();
  assert.equal(await preview.getByText('Live image from the provider',{exact:true}).count(),0);
  await page.evaluate(()=>{window.holdHistory=new Promise(resolve=>{window.resumeHistory=resolve;});});
  await preview.getByRole('button',{name:'Next image'}).click();
  const announcement=preview.locator('[data-preview-loading-status]');
  assert.equal(await announcement.textContent(),'Loading image…');
  assert.equal(await announcement.evaluate(el=>getComputedStyle(el).position),'absolute');
  assert.equal(await preview.locator('.gallery-body > p[role=status]').evaluate(el=>el.getBoundingClientRect().height),0);
  await page.evaluate(()=>window.resumeHistory());
  await preview.locator('img.preview:not([hidden])').waitFor();
  await preview.getByRole('button',{name:'Immersive View'}).click();
  const font=await preview.locator('[data-preview-title]').evaluate(async el=>{
   const faces=await document.fonts.load('400 15px "ReDown Geist Pixel"');
   return {font:getComputedStyle(el).fontFamily,loaded:faces.some(face=>face.status==='loaded')};
  });
  assert.match(font.font,/ReDown Geist Pixel/);
  assert(font.loaded);
  assert.equal(await preview.getByText('Live image from the provider',{exact:true}).count(),0);
  await page.keyboard.press('Escape');await page.keyboard.press('Escape');
  await preview.waitFor({state:'detached'});
  checks.push({gate:'History loading announcement uses no visible row; live caption omitted; immersive filename font loaded',state:'PASS'});
 }else if(journey==='campaign-007-setup'){
  const expectedSuppression=process.env.C2C_CAMPAIGN_GENERIC_RETRY==='before'?false:true;
  const generic='Cloudflare is waiting to retry setup.';
  await navigate('remotes');
  const settle=async result=>{
   await page.evaluate(result=>fixtureNotify({channel:'cloudflare-initialization-result',result}),result);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  };
  for(const debug of [false,true]){
   await page.evaluate(debug=>chrome.storage.local.set({uiDebugMode:debug}),debug);
   await settle({state:'pending',code:'TRANSIENT_API_FAILURE',retrying:true,nativeSaveReady:false});
   assert.equal((await page.locator('#main').textContent()).includes(generic),!expectedSuppression);
   assert.equal((await page.locator('#status').textContent()).includes(generic),!expectedSuppression);
   assert.equal((await page.locator('#main').textContent()).includes('Ready for right-click'),false);
   await settle({state:'blocked',code:'R2_CONFIRMED_INACTIVE',retrying:true,nativeSaveReady:false});
   await page.getByText(/Enable R2 for the selected account/).first().waitFor();
   await settle({state:'blocked',code:'TRANSIENT_API_FAILURE',retrying:false,nativeSaveReady:false});
   await page.getByText(/Cloudflare could not be reached/).first().waitFor();
   await settle({state:'completed',code:'CLOUDFLARE_READY',retrying:false,nativeSaveReady:true});
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Cloudflare is ready to save.'));
   assert.equal((await page.evaluate(()=>productFixture.oauth.status())).state,'CONNECTED');
  }
  checks.push({gate:'Providers retry text, actionable guidance, terminal readiness and Debug settings',
   expectedSuppression,state:'PASS'});
 }else if(journey==='campaign-007-pdf'){
  const sample=pdfFixture(18),tiny=pdfFixture(1,{padding:0});
  const pdfs={
   'pages.pdf':sample,'large-page.pdf':pdfFixture(1,{pageWidth:5000,padding:0}),
   'too-many.pdf':pdfFixture(65,{padding:0}),'oversized.pdf':Buffer.alloc(0),
   'invalid.pdf':Buffer.from('%PDF-1.7\nbroken'),'password.pdf':await readFile('tests/fixtures/campaign-007-encrypted.pdf'),
   'changed.pdf':sample,'offline.pdf':sample,'protected.pdf':sample,'slow.pdf':sample,'tiny.pdf':tiny,
  };
  const external=[],dialogs=[],workers=new Set();
  context.on('request',request=>{if(!request.url().startsWith(origin+'/'))external.push(request.url());});
  page.on('dialog',async item=>{dialogs.push(item.message());await item.dismiss();});
  page.on('worker',worker=>{
   workers.add(worker);worker.on('close',()=>workers.delete(worker));
  });
  await page.evaluate(files=>{
   window.c007Reads=[];window.c007Cancelled=[];window.c007Violations=[];
   addEventListener('securitypolicyviolation',event=>c007Violations.push({directive:event.violatedDirective,url:event.blockedURI}));
   window.fixtureImageData=Object.fromEntries(Object.entries(files)
    .map(([key,value])=>[key,Uint8Array.from(atob(value),char=>char.charCodeAt(0))]));
   const {r2Objects,target,setReady}=productFixture;
   for(const [key,bytes] of Object.entries(fixtureImageData))
    r2Objects.set(target.bucketName+':'+key,{bucketName:target.bucketName,key,displayName:key,folder:false,
     etag:'fixture-preview',size:key==='oversized.pdf'?2*1024*1024+1:bytes.length});
   setReady(target.bucketName);
  },Object.fromEntries(Object.entries(pdfs).map(([key,buffer])=>[key,buffer.toString('base64')])));
  await navigate('explorer');
  const open=key=>page.locator('#files').getByText(key,{exact:true}).dblclick();
  const close=()=>page.getByRole('button',{name:'Close',exact:true}).click();
  const scroll=page.getByRole('region',{name:'PDF pages'});
  const canvas=number=>page.locator(`[data-page="${number}"] canvas`);
  const countReads=key=>page.evaluate(key=>c007Reads.filter(row=>row.key===key).length,key);
  const session=await context.newCDPSession(page);
  await session.send('Performance.enable');
  const heap=async()=> (await session.send('Performance.getMetrics')).metrics.find(({name})=>name==='JSHeapUsedSize').value;
  const before=await heap(),start=Date.now();
  await page.setViewportSize({width:320,height:760});
  await open('pages.pdf');
  await canvas(1).waitFor();
  const firstRenderMs=Date.now()-start,firstRenderRanges=await countReads('pages.pdf'),after=await heap();
  assert.equal(workers.size,1);
  assert([...workers].every(worker=>worker.url()===origin+'/src/explorer/vendor/pdfjs/pdf.worker.min.mjs'));
  const pageNumbers=[...Array.from({length:18},(_,i)=>i+1),1];
  let peakCanvases=0,peakCanvasPixels=0;
  for(const number of pageNumbers){
   await scroll.evaluate((node,n)=>{node.scrollTop+=node.querySelector(`[data-page="${n}"]`).getBoundingClientRect().top-node.getBoundingClientRect().top;},number);
   await canvas(number).waitFor();
   const stats=await canvas(number).evaluate(el=>{
    const bytes=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
    let ink=0;for(let i=0;i<bytes.length;i+=4)if(bytes[i]<60&&bytes[i+3]>200)ink++;
    const canvases=[...document.querySelectorAll('#preview-pdf canvas')];
    return {ink,count:canvases.length,pixels:canvases.reduce((sum,c)=>sum+c.width*c.height,0)};
   });
   assert(stats.ink>20&&stats.count<=4&&stats.pixels<=8*1024*1024);
   peakCanvases=Math.max(peakCanvases,stats.count);peakCanvasPixels=Math.max(peakCanvasPixels,stats.pixels);
  }
  const narrow=await canvas(1).evaluate(el=>el.width);
  assert(narrow<320);
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  await page.getByRole('button',{name:'Zoom in',exact:true}).click();
  assert.equal(await page.getByLabel('PDF zoom').textContent(),'150%');
  assert(await canvas(1).evaluate(el=>el.width)>narrow);
  assert(await scroll.evaluate(node=>node.scrollWidth>node.clientWidth));
  await page.screenshot({path:join(output,'pdf-narrow-zoom.png')});
  await page.setViewportSize({width:920,height:880});
  await page.waitForFunction(narrow=>document.querySelector('[data-page="1"] canvas')?.width>narrow*2,narrow);
  assert.equal(await page.locator('#preview-pdf a, iframe, embed, object').count(),0);
  assert(await page.getByRole('button',{name:'Download',exact:true}).isVisible());
  await close();assert.equal(await page.locator('#preview-pdf canvas').count(),0);
  await expectWorkersClosed();
  checks.push({gate:'Every PDF page, backward scroll, true pixel rendering, narrow and wide zoom',state:'PASS',
   pages:18,firstRenderMs,firstRenderRanges,fixtureBytes:sample.length,fixtureSha256:createHash('sha256').update(sample).digest('hex'),
   peakCanvases,peakCanvasPixels,heapBeforeBytes:before,heapFirstRenderBytes:after,heapAfterCloseBytes:await heap()});
  for(const [key,notice,code] of [
   ['oversized.pdf','up to 2 MiB'],['too-many.pdf','up to 64 pages'],['large-page.pdf','supported preview dimensions'],
   ['invalid.pdf','could not be previewed'],['password.pdf','password protected'],
   ['changed.pdf','could not be previewed','OBJECT_CHANGED'],['offline.pdf','could not be previewed','NETWORK_UNAVAILABLE'],
   ['protected.pdf','could not be previewed','AUTH_REQUIRED'],
  ]){
   await page.evaluate(([key,code])=>window.c007Failure={key,code},[key,code]);
   await open(key);await page.getByRole('alert').filter({hasText:notice}).waitFor();
   assert.equal(await page.locator('#preview-pdf canvas').count(),0);
   assert(await page.getByRole('button',{name:'Download',exact:true}).isVisible());
   await close();await expectWorkersClosed();
  }
  assert.equal(await countReads('oversized.pdf'),0);
  await page.evaluate(()=>{window.c007Hold={key:'slow.pdf',promise:new Promise(resolve=>window.c007Release=resolve)};});
  await open('slow.pdf');
  await page.waitForFunction(()=>c007Reads.some(row=>row.key==='slow.pdf'&&row.offset===65536));
  await close();
  await page.waitForFunction(()=>c007Reads.some(row=>row.key==='slow.pdf'&&row.id&&c007Cancelled.includes(row.id)));
  await open('tiny.pdf');await page.evaluate(()=>window.c007Release());
  await canvas(1).waitFor();assert.equal(await page.locator('#preview-pdf .pdf-page').count(),1);
  await close();await expectWorkersClosed();
  assert.deepEqual(external,[]);assert.deepEqual(dialogs,[]);
  assert.deepEqual(await page.evaluate(()=>window.c007Violations),[]);
  checks.push({gate:'PDF failure, source binding, cancellation, switch, worker cleanup, CSP and inert actions',state:'PASS',
   external,dialogs});
  async function expectWorkersClosed(){
   for(let attempt=0;attempt<25&&workers.size;attempt++)await new Promise(resolve=>setTimeout(resolve,40));
   assert.equal(workers.size,0);
  }
 }else if(journey==='campaign-007-documents'){
  await page.evaluate(async media=>{
   window.c007Reads=[];window.c007Cancelled=[];
   const encoder=new TextEncoder(),first='<img src=x onerror="window.inertPreviewFailed=true">\n';
   const body=first+'a'.repeat(65535-first.length)+'旅\n'+('x'.repeat(510)+'\n').repeat(3940)+'LAST-LINE';
   window.fixtureImageData={...media,'read.txt':encoder.encode(body),'empty.txt':new Uint8Array(),
    'oversized.txt':new Uint8Array(0),'bad.txt':Uint8Array.of(255),'changed.txt':encoder.encode(body),
    'protected.txt':encoder.encode(body),'slow.txt':encoder.encode(body)};
   const {r2Objects,target,current,setReady}=productFixture;
   for(const [key,bytes] of Object.entries(window.fixtureImageData))
    r2Objects.set(target.bucketName+':'+key,{bucketName:target.bucketName,key,displayName:key,folder:false,
     etag:'fixture-preview',size:key==='oversized.txt'?2*1024*1024+1:bytes.length});
   const key='fixture-portrait.mp4',size=media[key].length,operationId='fixture-c007-video',now=Date.now();
   const destination={...target,provider:'cloudflare-r2'};
   setReady(target.bucketName);
   await current.recordRemoteResult({kind:'save',operationId,state:'verified',proofKind:'independent-head-version-size',
    destination,receipt:{key,size,etag:'fixture-preview',destination}});
   const {createHistoryStore}=await import('/src/queue/store.mjs');
   const store=createHistoryStore();
   await store.reconcile([{schemaVersion:1,recordId:'c007-history-video',sourceRecordId:operationId,kind:'save',
    provider:'cloudflare',status:'verified',terminal:true,sortAt:now,updatedAt:now,requestedAt:now,terminalAt:now,
    filename:key,etag:'fixture-preview',bytes:size,destination:{account:target.accountId,connection:target.connectionId,
     bucket:target.bucketName,key}}]);
   await store.close();
  },Object.fromEntries(Object.entries(assets).filter(([name])=>/\.(webm|mp4)$/.test(name))));
  await navigate('explorer');
  const open=key=>page.locator('#files').getByText(key,{exact:true}).dblclick();
  const close=()=>page.locator('#dialog .dialog-head button').click();
  const text=page.locator('#preview-text');
  const session=await context.newCDPSession(page);
  await session.send('Performance.enable');
  const heap=async()=> (await session.send('Performance.getMetrics')).metrics.find(({name})=>name==='JSHeapUsedSize').value;
  const before=await heap(),start=Date.now();
  await open('read.txt');
  await page.waitForFunction(()=>document.querySelector('#preview-text')?.lastChild?.textContent.endsWith('LAST-LINE'));
  const textResult=await text.evaluate(el=>{
   const value=el.textContent;
   el.scrollTop=el.scrollHeight;const bottom=el.scrollTop;el.scrollTop=0;
   return {prefix:value.slice(0,4),split:value.slice(65535,65537),suffix:value.slice(-9),length:value.length,
    nodes:el.childNodes.length,bottom,top:el.scrollTop,wide:el.scrollWidth>el.clientWidth,images:el.querySelectorAll('img').length};
  });
  assert.equal(textResult.prefix,'<img');assert.equal(textResult.split,'旅\n');assert.equal(textResult.suffix,'LAST-LINE');
  assert(textResult.nodes<=32&&textResult.bottom>0&&textResult.top===0&&textResult.wide&&textResult.images===0);
  assert.equal(await page.evaluate(()=>window.inertPreviewFailed),undefined);
  assert.equal(await page.evaluate(()=>window.c007Reads.filter(row=>row.key==='read.txt').length),32);
  checks.push({gate:'Full incremental inert UTF-8 with split code point, long line and backward scroll',state:'PASS',
   ...textResult,elapsedMs:Date.now()-start,heapBeforeBytes:before,heapAfterBytes:await heap()});
  await close();
  for(const [key,notice] of [['empty.txt','This text file is empty.'],['oversized.txt','up to 2 MiB'],['bad.txt','could not be decoded as UTF-8']]){
   await open(key);await page.getByText(notice,{exact:key==='empty.txt'}).waitFor();
   assert(await page.getByRole('button',{name:'Download',exact:true}).isVisible());await close();
  }
  assert.equal(await page.evaluate(()=>window.c007Reads.some(row=>row.key==='oversized.txt')),false);
  for(const [key,code,notice] of [['changed.txt','OBJECT_CHANGED','object changed'],['protected.txt','AUTH_REQUIRED','Log in to browse']]){
   await page.evaluate(([key,code])=>window.c007Failure={key,code},[key,code]);
   await open(key);await page.getByRole('alert').filter({hasText:notice}).waitFor();
   assert(await text.isHidden());assert.equal(await text.textContent(),'');await close();
  }
  await page.evaluate(()=>{
   window.c007Hold={key:'slow.txt',promise:new Promise(resolve=>window.c007Release=resolve)};
  });
  await open('slow.txt');
  await page.waitForFunction(()=>c007Reads.some(row=>row.key==='slow.txt'&&row.offset===65536));
  await close();
  await page.waitForFunction(()=>c007Reads.some(row=>row.key==='slow.txt'&&row.id&&c007Cancelled.includes(row.id)));
  await open('empty.txt');await page.evaluate(()=>window.c007Release());
  await page.getByText('This text file is empty.').waitFor();assert(await text.isHidden());await close();
  checks.push({gate:'Text limits, invalid UTF-8, changed identity, access loss and cancellation',state:'PASS'});
  for(const [name,width,height,history] of [['fixture-video.webm',800,600,false],['fixture-portrait.mp4',320,800,false],['fixture-portrait.mp4',320,800,true]]){
   await page.setViewportSize({width,height});
   if(history){
    await navigate('history');
    await page.locator('[data-record-id=c007-history-video]').getByRole('button',{name:'Play '+name}).click();
   }else await open(name);
   const video=page.locator('video');
   await page.waitForFunction(()=>document.querySelector('video')?.readyState>=1);
   const beforeExpand=await page.evaluate(key=>c007Reads.filter(row=>row.key===key).length,name);
   const original=await video.evaluate(el=>{
    window.c007Video=el;el.currentTime=el.duration/3;el.volume=.27;el.muted=true;el.playbackRate=.8;
    return {src:el.src,time:el.currentTime,portrait:el.videoHeight>el.videoWidth};
   });
   assert.equal(original.portrait,name==='fixture-portrait.mp4');
   if(original.portrait&&!history){
    const compact=await video.evaluate(el=>el.getBoundingClientRect().toJSON());
    assert(compact.height>compact.width,'ordinary Explorer portrait video needs a portrait frame');
   }
   for(let cycle=0;cycle<2;cycle++){
    const expand=page.getByRole('button',{name:'Expand video',exact:true});
    await expand.click();
    const restore=page.getByRole('button',{name:'Restore video view'});
    assert(await restore.isVisible());assert.equal(await restore.evaluate(el=>el===document.activeElement),true);
    assert(await page.locator('#dialog-title').isHidden());assert(await page.locator('[data-media-download]').isHidden());
    const shown=await video.evaluate(el=>({rect:el.getBoundingClientRect().toJSON(),same:el===c007Video,
     time:el.currentTime,src:el.src,controls:el.controls,paused:el.paused,volume:el.volume,mute:el.muted,rate:el.playbackRate,
     fit:getComputedStyle(el).objectFit,fullscreen:!!document.fullscreenElement}));
    assert(shown.same&&shown.controls&&shown.paused&&shown.mute&&!shown.fullscreen&&shown.fit==='contain');
    assert.equal(shown.src,original.src);assert.equal(shown.time,original.time);assert.equal(shown.volume,.27);assert.equal(shown.rate,.8);
    assert(shown.rect.height>height*.8&&shown.rect.width>=width-2);
    if(cycle===0)await page.keyboard.press('Escape');else await restore.click();
    assert(await expand.isVisible());assert.equal(await expand.evaluate(el=>el===document.activeElement),true);
   }
   await video.evaluate(async el=>{el.loop=true;await el.play();});
   await page.getByRole('button',{name:'Expand video',exact:true}).click();
   await page.setViewportSize({width:width+30,height:height-100});
   assert(await video.evaluate(el=>el===c007Video&&!el.paused&&el.controls&&el.volume===.27&&el.playbackRate===.8));
   await page.keyboard.press('Escape');
   assert(await video.evaluate(el=>el===c007Video&&!el.paused));
   assert.equal(await page.evaluate(key=>c007Reads.filter(row=>row.key===key).length,name),beforeExpand);
   await page.keyboard.press('Escape');await video.waitFor({state:'detached'});
   assert(await page.evaluate(()=>!c007Video.hasAttribute('src')&&c007Video.paused));
   checks.push({gate:'Shelf video expansion, restoration, same node and no extra provider reads',name,width,height,history,state:'PASS'});
  }
 }else if(journey==='1'){
  const result=await page.evaluate(async bytes=>(await import('/tests/fixtures/screenshot-ui-journey.mjs')).firstScreenshotJourney(bytes),screenshotBytes);
  assert.equal(result.saved.length,2);
  assert(result.saved.every(row=>row.matches));
  assert(result.results.every(row=>row.state==='confirmed'&&row.recorded&&row.local));
  await page.waitForTimeout(100);
  const redundant=await page.getByText('Screenshot saved to Downloads.',{exact:true}).count();
  assert.equal(Boolean(redundant),!candidate);
  checks.push({gate:'Explicit Local screenshot terminal message and file boundary',state:'PASS',redundant,result});
  await page.screenshot({path:join(output,'local-screenshot-message.png')});
  await page.evaluate(async bytes=>{
   const {screenshotJourney}=await import('/tests/fixtures/screenshot-ui-journey.mjs');
   window.screenshotJourney=await screenshotJourney(bytes,{generated:true});
  },screenshotBytes);
  await navigate('screenshot');
  const selector=page.locator('[data-default-target]');
  await selector.selectOption('local');
  await page.getByText('Default destination saved.',{exact:true}).waitFor();
  const compared=await page.evaluate(async()=>{
   const before=window.screenshotJourney.result();
   const committed=await window.screenshotJourney.request('read');
   await window.screenshotJourney.start(0);
   const after=window.screenshotJourney.result();
   return {committed,result:after,discovery:after.discovery-before.discovery,automatic:after.automatic-before.automatic,
    readback:await window.screenshotJourney.request('read')};
  });
  if(visibleDefault){
   const card=compared.committed.rules.find(rule=>rule.ruleId===compared.committed.defaultRuleId);
   assert.deepEqual(card?.destinations,[{provider:'local'}]);
   await page.locator('[data-rule-edit="'+card.ruleId+'"]').getByText('Local',{exact:true}).first().waitFor();
   await page.locator('[data-rule-edit="'+card.ruleId+'"]').click();
   await page.getByRole('heading',{name:'Edit Default Screenshots'}).waitFor();
   await page.locator('#screenshot-editor [data-cancel]').click();
   assert.deepEqual(await page.evaluate(()=>window.screenshotJourney.request('read')),compared.committed);
  }else assert.deepEqual(compared.committed.defaultTarget,{provider:'local'});
  assert.deepEqual(compared.committed,compared.readback);
  assert.equal(compared.result.results[0].state,'confirmed');
  assert.equal(compared.result.results[0].local,candidate);
  if(!visibleDefault)assert.equal(compared.automatic,candidate?0:1);
  assert.equal(compared.discovery,candidate?0:1);
  assert(candidate?compared.result.saved[0].matches:compared.result.r2Objects[0]);
  await page.screenshot({path:join(output,'generated-route-selector.png')});
  checks.push({gate:'Existing selector, committed default and independent PNG delivery',state:'PASS',
   requested:'local',actual:candidate?'local':'cloudflare',automatic:compared.automatic,discovery:compared.discovery,
   operation:compared.result.results[0],localOutputs:compared.result.saved,remoteOutputs:compared.result.remote});
 }else if(journey==='bare-header-icons'){
  const checkBare=async selector=>{
   const result=await page.locator(selector).evaluate(element=>{
    const style=getComputedStyle(element),r=element.getBoundingClientRect();
    return {background:style.backgroundColor,image:style.backgroundImage,shadow:style.boxShadow,width:r.width,height:r.height};
   });
   assert.deepEqual([result.background,result.image,result.shadow],['rgba(0, 0, 0, 0)','none','none'],selector);
   assert(result.width>=24&&result.height>=24,selector+' hit area');
  };
  for(const width of [320,800]){
   await page.setViewportSize({width,height:800});
   for(const finish of ['onyx','midnight-violet']){
    await navigate('settings');
    await page.locator('#onyx-finish').selectOption(finish);
    await page.waitForFunction(f=>document.documentElement.dataset.onyxFinish===f,finish);
    for(const selector of ['#header-more','#theme']){
     await page.mouse.move(0,0);
     await checkBare(selector);
     await page.locator(selector).hover();
     await checkBare(selector);
     await page.mouse.down();
     await checkBare(selector);
     await page.mouse.up();
     if(selector==='#header-more'){
      await page.locator('#header-menu').waitFor({state:'visible'});
      await checkBare(selector);
      await page.keyboard.press('Escape');
     }else{
      await page.locator('#theme:enabled').waitFor();
      await checkBare(selector);
      if(await page.locator('html').getAttribute('data-theme')==='light'){
       await page.locator('#theme').click();
       await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
      }
     }
    }
   }
  }
  checks.push({gate:'Bare header utility icons at rest, hover, press and open menu',state:'PASS'});
 }else if(journey==='graft-surfaces'){
  const inspect=element=>{
   const style=getComputedStyle(element),rect=element.getBoundingClientRect();
   return {background:style.backgroundColor,border:style.borderTopWidth,rounding:style.borderTopLeftRadius,
    shadow:style.boxShadow,width:rect.width,height:rect.height,glyph:element.textContent};
  };
  const bare=style=>{
   assert.deepEqual([style.background,style.border,style.rounding,style.shadow,style.glyph],['rgba(0, 0, 0, 0)','0px','0px','none','×']);
   assert(style.width>=28&&style.height>=28);
  };
  for(const width of [320,800]){
   await page.setViewportSize({width,height:800});
   await page.evaluate(async()=>{
    const {renderWelcome}=await import('/extension/welcome-notification.mjs');
    const attach=Element.prototype.attachShadow;
    let root;
    Element.prototype.attachShadow=function(options){root=attach.call(this,options);return root;};
    try{window.welcomeFixture=renderWelcome({onDismiss:()=>{window.welcomeDismissed=true;}});}
    finally{Element.prototype.attachShadow=attach;}
    window.welcomeClose=root.querySelector('button');
    window.welcomeDismissed=false;
    const {createShelfNotifications}=await import('/extension/shelf-notifications.mjs');
    createShelfNotifications(document,{preferences:{confirmed:true,value:{},subscribe(){}}}).showFooter('Provider detail fixture');
   });
   const welcome=(await page.evaluateHandle(()=>window.welcomeClose)).asElement();
   bare(await welcome.evaluate(inspect));
   await welcome.focus();
   await page.keyboard.press('Enter');
   assert(await page.evaluate(()=>window.welcomeDismissed&&!window.welcomeFixture.isConnected));
   const dismiss=page.getByRole('button',{name:'Dismiss footer notification'});
   bare(await dismiss.evaluate(inspect));
   await dismiss.hover();
   bare(await dismiss.evaluate(inspect));
   await dismiss.focus();
   await page.keyboard.press('Enter');
   await page.locator('#footer-notice').waitFor({state:'hidden'});
   checks.push({gate:'Bare Welcome and detail glyphs with existing keyboard dismissal',width,state:'PASS'});
  }
  await page.evaluate(async()=>{
   const {createHistoryCards}=await import('/extension/history-v2-cards.mjs');
   const record={recordId:'isolated-screen',kind:'screenshot',deliveryId:'output-a',sourceRecordId:'original-operation',
    filename:'fixture.png',provider:'dropbox',status:'uncertain',code:'STORAGE_FULL',bytes:147,terminalAt:Date.now(),
    httpStatus:409,failureStage:'upload',destination:{location:'redown-folder',account:'fixture'}};
   const host=document.createElement('div');host.id='receipt-fixture';
   const requests=[];
   const result=new Promise(resolve=>{window.releaseReceipt=resolve;});
   const cards=createHistoryCards({api:async()=>{throw Error('The disclosure must not request a file.');},
    screenshotRequest:(method,params)=>{requests.push({method,params});return result;},
    canRead:()=>false,signal:new AbortController().signal,preferences:{timezone:'UTC',preset:'full'}});
   window.receiptFixture={host,requests,replace(){host.replaceChildren(cards.render(record));}};
   window.receiptFixture.replace();
   document.querySelector('#main').append(host);
  });
  const receipt=page.locator('#receipt-fixture .history-receipt');
  await receipt.locator('summary').click();
  await receipt.getByText('409',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.receiptFixture.requests),[]);
  await receipt.getByRole('button',{name:'Verify with provider'}).click();
  assert.deepEqual(await page.evaluate(()=>window.receiptFixture.requests),[{method:'reconcile',params:{operationId:'original-operation'}}]);
  await page.evaluate(()=>{
   window.receiptFixture.replace();
   document.querySelector('#receipt-fixture .history-receipt').open=true;
   window.releaseReceipt({outputs:[{outputId:'other-output',state:'confirmed'},{outputId:'output-a',state:'unknown'}]});
  });
  await receipt.getByText('The original publication could not be proven. No new upload was requested.',{exact:true}).waitFor();
  checks.push({gate:'Stored Storage Full detail and output-scoped read-only verification survive render',state:'PASS'});
 }else if(journey==='first-paint'){
  evidence.firstPaint=[];
  const cdp=await context.newCDPSession(page);
  const defaultDark=await page.locator('html').getAttribute('data-aesthetic-variant')==='onyx-arcade'?'191b22':'13171e';
  for(const [theme,finishes] of Object.entries({dark:{onyx:defaultDark,platinum:'e8edf3',gunmetal:'30363e',obsidian:'101113',azure:'101d2d','midnight-violet':'09090b'},light:{onyx:'e8edf3',platinum:'e8edf3',gunmetal:'e8edf3',obsidian:'e8edf3',azure:'e8edf3','midnight-violet':'e8edf3'}})){
   if(await page.locator('html').getAttribute('data-theme')!==theme){
    await page.locator('#theme').click();
    await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
   }
   for(const [finish,hex] of Object.entries(finishes)){
    await navigate('settings');
    await page.locator('#onyx-finish').selectOption(finish);
    const hint='#'+hex;
    await page.waitForFunction(({finish,theme,hint})=>{
     const cached=JSON.parse(localStorage.getItem('redownShelfPaintV1'));
     return cached?.finish===finish&&cached.theme===theme&&cached.background===hint;
    },{finish,theme,hint});
    await load({hold:true});
    await page.waitForFunction(()=>document.body&&typeof releaseAlphaTheme==='function',null,{polling:20});
    const first=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
     const root=document.documentElement;
     resolve({ms:Math.round(performance.now()),pending:root.hasAttribute('data-aesthetic-pending'),
      background:getComputedStyle(root).backgroundColor,visibility:getComputedStyle(document.body).visibility});
    })));
    assert.equal(first.background,'rgb('+hex.match(/../g).map(pair=>parseInt(pair,16)).join(', ')+')');
    assert.equal(first.visibility,'hidden');
    if(theme==='dark'){
     const {data}=await cdp.send('Page.captureScreenshot');
     const uniform=await page.evaluate(async({data,hex})=>{
      const image=new Image();
      image.src='data:image/png;base64,'+data;
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=image.width;canvas.height=image.height;
      const context=canvas.getContext('2d');
      context.drawImage(image,0,0);
      const target=[...hex.matchAll(/../g)].map(([pair])=>parseInt(pair,16));
      const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
      return !pixels.some((value,index)=>index%4<3&&value!==target[index%4]);
     },{data,hex});
     assert.equal(uniform,true,'Visible descendants leaked into the held first frame for '+finish);
     await writeFile(join(output,'first-paint-'+finish+'.png'),Buffer.from(data,'base64'));
     first.uniform=uniform;
    }
    // One case exercises the actual timer, all others restore before it.
    const timeout=theme==='dark'&&finish==='azure';
    if(!timeout){
     await page.evaluate(()=>{releaseAlphaTheme();releaseAlphaColor();});
    }
    await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-aesthetic-pending'));
    const release=await page.evaluate(()=>({ms:Math.round(performance.now()),visibility:getComputedStyle(document.body).visibility,
     finish:document.documentElement.dataset.onyxFinish,color:getComputedStyle(document.querySelector('#main')).backgroundColor}));
    assert.equal(release.visibility,'visible');
    assert.equal(release.finish,finish);
    assert.equal(release.color,first.background);
    evidence.firstPaint.push({theme,finish,first,release,timeout});
    if(timeout)await page.evaluate(()=>{releaseAlphaTheme();releaseAlphaColor();});
    await page.locator('#theme:enabled').waitFor();
   }
  }
  checks.push({gate:'First visible Shelf at all saved Onyx finishes and modes',state:'PASS'});
 }else{
 await page.evaluate(async assets=>{
  const {createHistoryStore}=await import('/src/queue/store.mjs');
  const store=createHistoryStore();
  const {target,setReady,r2Objects,current}=window.productFixture;
  setReady(target.bucketName);
  const now=Date.now(), filenames={0:'fixture-image.png',4:'fixture-audio.wav',8:'fixture-video.webm',12:'fixture-video-2.mp4'};
  window.fixtureImageData=assets;
  for(const [index,key] of Object.entries(filenames)){
   const destination={...target,provider:'cloudflare-r2'};
   r2Objects.set(target.bucketName+':'+key,{bucketName:target.bucketName,key,displayName:key,size:assets[key].length,etag:'fixture-preview'});
   await current.recordRemoteResult({kind:'save',operationId:'fixture-'+index,state:'verified',
    proofKind:'independent-head-version-size',destination,receipt:{key,size:assets[key].length,etag:'fixture-preview',destination}});
  }
  const rows=Array.from({length:54},(_,index)=>{
   const time=now-index*1000,active=index===1,waiting=index===3,failed=index===2,provider=['cloudflare','google','dropbox','onedrive'][index%4];
   const key=filenames[index]??'fixture-'+index+'.txt';
   return {schemaVersion:1,recordId:'alpha-'+index,sourceRecordId:'fixture-'+index,kind:'save',
    provider,status:active?'uploading':waiting?'waiting':failed?'failed':'verified',terminal:!active&&!waiting,
    rank:active?0:waiting?2:failed?1:3,sortAt:time,updatedAt:time,requestedAt:time,terminalAt:active||waiting?undefined:time,
    filename:key,etag:assets[key]?'fixture-preview':undefined,
    code:failed?'FIXTURE_PROVIDER_UNAVAILABLE':undefined,cancellable:active,progress:active?34:undefined,bytes:assets[key]?.length??64,
    destination:{account:target.accountId,connection:target.connectionId,bucket:target.bucketName,key},
    hostUrl:'https://host.example.test/capture',sourceUrl:'https://source.example.test/original',
    publicUrl:index===0?'https://public.example.test/image.png':undefined};
  });
  const basicBytes=new Uint8Array(assets['fixture-image.png']);
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',basicBytes))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
  window.basicImageFixture={id:'fixture-9',provider:'google',objectId:'file-basic',state:'SAVED',confirmed:true,
   filename:'fixture-basic.png',mime:'image/png',bytes:basicBytes.length,destination:{accountId:'fixture-basic-account'},
   publication:{evidence:{imageDigest:hash}},preview:btoa(String.fromCharCode(...basicBytes))};
  Object.assign(rows[9],{sourceApi:'basic:google',filename:'fixture-basic.png',mime:'image/png',checksum:hash,
   providerObjectId:'file-basic',bytes:basicBytes.length,destination:{account:'fixture-basic-account'}});
  const audioBytes=new Uint8Array(assets['fixture-basic.mp3']);
  const audioHash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',audioBytes))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
  window.basicAudioFixtures={};
  for(const [index,provider] of [[13,'google'],[14,'dropbox'],[15,'onedrive']]){
   const id='fixture-'+index;
   const retained={id,provider,objectId:'file-'+provider,state:'SAVED',confirmed:true,
    filename:provider+'-fixture.mp3',mime:'audio/mpeg',bytes:audioBytes.length,
    destination:{accountId:'fixture-basic-account',rootId:'fixture-basic-root',namespace:'fixture-basic-root'},
    publication:{evidence:{imageDigest:audioHash}}};
   window.basicAudioFixtures[id]=retained;
   Object.assign(rows[index],{sourceApi:'basic:'+provider,filename:retained.filename,mime:retained.mime,
    checksum:audioHash,providerObjectId:retained.objectId,bytes:retained.bytes,
    destination:{account:'fixture-basic-account',drive:'fixture-basic-root',namespace:'fixture-basic-root'}});
  }
  for(const [index,key] of Object.entries(filenames)){
   const result=await window.productFixture.api.invoke({version:'3+1.1',method:'openRemoteResult',params:{operationId:'fixture-'+index}},'gui');
   if(result.state!=='completed')throw Error('Fixture provider could not locate '+key+': '+result.code);
  }
  await store.reconcile(rows);
  await store.close();
  window.fixtureNotify({channel:'queue-history-changed'});
 },assets);

 for(const color of ['dark','light']){
  await page.setViewportSize({width:800,height:800});
  if((await page.locator('html').getAttribute('data-theme'))!==color){
   await page.locator('#theme').click();
   await page.waitForFunction(color=>document.documentElement.dataset.theme===color,color);
  }
  for(const width of [320,380,800]){
   await page.setViewportSize({width,height:800});
   for(const id of ['remotes','queue','history']){
    await navigate(id);
    const content=page.locator(id==='remotes'?'.remote-provider':id==='queue'?'.queue-job':'[data-record-id]');
    await content.first().waitFor();
    await page.mouse.move(10,80);
    if(id==='remotes'&&!reference)await page.waitForFunction(()=>![...document.querySelectorAll('.remote-provider')].some(card=>card.getAnimations({subtree:true}).some(animation=>Number.isFinite(animation.effect.getComputedTiming().endTime)&&animation.playState==='running')));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,[id,color,width].join(' '));
    if(id==='remotes'){
     const cards=await page.locator('.remote-provider, .remote-cloudflare').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
     assert.equal(cards.length,4);
     assert(cards.every((card,i)=>!i||card.top>=cards[i-1].bottom-1&&card.left===cards[0].left&&card.width===cards[0].width));
     const cloudflare=await page.locator('.remote-cloudflare').evaluate(card=>{
      const rect=query=>card.querySelector(query)?.getBoundingClientRect().toJSON();
      return {icon:rect('.cf-chrome-mark'),connection:rect('#connection'),control:rect('#browse'),logout:rect('#sign-out')};
     });
     if(cloudflare.control&&cloudflare.logout){
      (evidence.cloudflare??=[]).push({width,color,gap:cloudflare.control.top-cloudflare.icon.bottom,
       actionGap:cloudflare.logout.top-cloudflare.control.bottom,logoutWidth:cloudflare.logout.width,connectionWidth:cloudflare.connection.width});
      if(candidate){
       assert(cloudflare.control.top-cloudflare.icon.bottom>=10);
       assert(cloudflare.logout.top-cloudflare.control.bottom>=7);
       assert.equal(cloudflare.logout.width,cloudflare.connection.width);
      }
     }
    }
    await page.screenshot({path:join(output,id+'-'+color+'-'+width+'.png')});
   }
   checks.push({gate:'Remotes, Queue and History width and screenshots',width,color,state:'PASS'});
  }
 }

 if(!reference){
  await page.setViewportSize({width:380,height:800});
  await navigate('remotes');
  const google=page.locator('.remote-provider[data-provider=google]');
  await google.waitFor();
  assert.equal(await google.getAttribute('data-onyx-connected'),'');
  assert.equal(await google.getByRole('progressbar').getAttribute('aria-valuenow'),'34');
  const before=await google.boundingBox();
  await google.hover();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.onyx-folder-open')).opacity==='1');
  assert.deepEqual(await google.boundingBox(),before);
  await google.getByRole('button',{name:'GO TO Google Drive'}).click();
  assert.deepEqual(await page.evaluate(()=>window.fixtureGoTo),['google']);
  assert.match(await page.locator('[data-provider=dropbox] .remote-provider-info').textContent(),/Sign in again to reach the original destination\./);
  const logout=google.getByRole('button',{name:'Log out of Google Drive'});
  assert.equal(await logout.isVisible(),true);
  const providerDock=async()=>google.locator('[data-logout],[data-screenshot-default],[data-go]').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-provider=google] [data-screenshot-default]')).opacity==='1');
  const positions=await providerDock();
  assert(positions[0].right<=positions[1].left&&positions[1].right<=positions[2].left);
  assert.equal(await logout.locator('span').evaluate(node=>getComputedStyle(node).opacity),'0');
  await logout.hover();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-provider=google] [data-logout] span')).opacity==='1');
  assert.deepEqual(await providerDock(),positions);
  await page.screenshot({path:join(output,'provider-logout.png')});
  for(const width of [320,345,800]){
   await page.setViewportSize({width,height:800});
   await logout.focus();
   assert.equal(await logout.locator('span').evaluate(node=>getComputedStyle(node).visibility),width<=345?'hidden':'visible');
  }
  checks.push({gate:'Browse handler, accessible provider feedback and stationary logout geometry',state:'PASS'});
  // Geometry is invariant to notification visibility; all ordinary messages
  // share the floating host, including debug-only status and old footer notices.
  for(const width of [320,380,800]){
   await page.setViewportSize({width,height:800});
   const geometry=()=>page.evaluate(()=>Object.fromEntries(['#main','#manage-slot','.remote-provider[data-provider=google]','.remote-provider[data-provider=dropbox]'].map(selector=>[selector,document.querySelector(selector).getBoundingClientRect().toJSON()])));
   await page.evaluate(()=>{for(const id of ['status','action-feedback','footer-notice'])document.getElementById(id).hidden=true;});
   const before=await geometry();
   const notice=await page.evaluate(()=>{
    const el=document.getElementById('footer-notice');el.hidden=false;
    document.getElementById('footer-notice-text').textContent='A long provider detail. '.repeat(12);
    return {bottom:el.getBoundingClientRect().bottom,footer:document.getElementById('manage-slot').getBoundingClientRect().top};
   });
   assert(notice.bottom<=notice.footer&&notice.footer-notice.bottom<=9);
   assert.deepEqual(await geometry(),before);
   await page.evaluate(()=>{document.getElementById('footer-notice').hidden=true;});
   assert.deepEqual(await geometry(),before);
   checks.push({gate:'Floating feedback preserves Shelf and card geometry',width,state:'PASS'});
  }

  // The focused reconnect action is a single visual replacement for the
  // real caption, including when a narrow heading wraps or transfer is active.
  for(const width of [320,360,380,800]){
   await page.setViewportSize({width,height:800});
   await google.locator('[data-connect]').focus();
   await page.waitForFunction(()=>![...document.querySelectorAll('.remote-provider')].some(card=>card.getAnimations({subtree:true}).some(animation=>Number.isFinite(animation.effect.getComputedTiming().endTime)&&animation.playState==='running')));
   const caption=await google.evaluate(card=>{
    const button=card.querySelector('[data-connect]'),meta=card.querySelector('.onyx-provider-meta'),name=card.querySelector('h2');
    const a=button.getBoundingClientRect(),b=meta.getBoundingClientRect(),h=name.getBoundingClientRect();
    return {caption:getComputedStyle(meta.querySelector('.onyx-free-caption')).visibility,
     action:getComputedStyle(button).opacity,delta:Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
     nameOverlap:a.top<h.bottom&&a.bottom>h.top,
     transfer:getComputedStyle(meta.querySelector('.onyx-provider-transfer')).visibility,
     anchors:CSS.supports('anchor-scope: --redown-connection-caption')&&CSS.supports('top: anchor(top)')};
   });
   assert.equal(caption.caption,'hidden');assert.equal(caption.action,'1');
   if(caption.anchors){assert(caption.delta<1);assert.equal(caption.nameOverlap,false);assert.equal(caption.transfer,'hidden');}
   await logout.focus();
   assert.equal(await google.locator('.onyx-provider-transfer').evaluate(node=>getComputedStyle(node).visibility),'visible');
   checks.push({gate:'Onyx connected caption exclusive and aligned',width,anchorSupport:caption.anchors,state:'PASS'});
  }



  await navigate('queue');
  const bulk=page.locator('.queue-jobs > .queue-actions > button');
  assert.deepEqual(await bulk.allTextContents(),['Clear All','Cancel All']);
  assert((await bulk.first().boundingBox()).x < (await bulk.last().boundingBox()).x);
  const queue=page.locator('.queue-job').first();
  await queue.waitFor();
  const rowHeight=await queue.evaluate(node=>node.getBoundingClientRect().height);
  await page.locator('#main').evaluate(node=>node.scrollTop=node.scrollHeight);
  await page.locator('.queue-job').filter({hasText:'fixture-image.png'}).waitFor();
  assert(await page.locator('.queue-job').count()<54);
  checks.push({gate:'Queue scroll, recent active row height and bounded virtualization',rowHeight,state:'PASS'});
  assert(rowHeight>=104);
  assert(await page.locator('.queue-job').count()<=30);

  await navigate('history');
  await page.setViewportSize({width:800,height:800});
  const record=page.locator('[data-record-id=alpha-0]');
  await record.waitFor();
  assert.equal(await record.locator('time span').count(),2);
  const urls=record.locator('.history-urls');
  await urls.locator('summary').click();
  assert.equal(await urls.getByRole('link').count(),3);
  await urls.locator('summary').click();
  const media=record.getByText('Media',{exact:true});
  await media.scrollIntoViewIfNeeded();
  await media.click();
  const actions=record.locator('[data-media-singularity]');
  await actions.locator('svg.media-singularity-scene').waitFor();
  const started=Date.now();
  await page.screenshot({path:join(output,'history-media-motion.png')});
  await page.waitForFunction(()=>!document.querySelector('[data-singularity-painted]'),null,{timeout:5500});
  const remaining=Date.now()-started;
  assert(remaining>=2900&&remaining<4900);
  await record.getByRole('button',{name:'Download fixture-image.png'}).focus();
  await media.click();
  await actions.locator('svg.media-singularity-scene').waitFor();
  await media.click();
  await page.waitForFunction(()=>!document.querySelector('[data-singularity-painted]'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await media.click();
  assert.equal(await page.locator('[data-singularity-painted]').count(),0);
  checks.push({gate:'History single disclosure, two-line timestamp, native actions and original motion',remainingMs:remaining,state:'PASS'});
  if((await record.locator('details:has(.history-preview)').getAttribute('open'))===null)await media.click();
  await record.getByRole('button',{name:'Preview fixture-image.png'}).click();
  const gallery=page.locator('.queue-image-dialog[open]');
  await gallery.locator('[data-enter-immersive]:enabled').click();
  assert(await gallery.getAttribute('data-immersive')!==null);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await gallery.waitFor({state:'detached'});
  for(const [index,kind] of [[4,'audio'],[8,'video']]){
   await page.locator('[data-record-id=alpha-'+index+']').getByRole('button',{name:/Play fixture/}).click();
   const player=page.locator('[data-saved-media] '+kind);
   await player.waitFor();
   const duration=await player.evaluate(async media=>{
    if(media.readyState===0)await new Promise((resolve,reject)=>{
     media.addEventListener('loadedmetadata',resolve,{once:true});
     media.addEventListener('error',reject,{once:true});
    });
    media.muted=true;
    await media.play();
    const start=media.currentTime;
    await new Promise(resolve=>media.addEventListener('timeupdate',resolve,{once:true}));
    return media.currentTime-start;
   });
   assert(duration>0);
   await page.keyboard.press('Escape');
   await player.waitFor({state:'detached'});
  }
  checks.push({gate:'History image and Immersive View plus real WAV and WebM playback from provider fixtures',state:'PASS'});
  for(const provider of ['google','dropbox','onedrive']){
   await page.getByRole('button',{name:'Play '+provider+'-fixture.mp3'}).click();
   const audio=page.locator('[data-saved-media] audio');
   await audio.waitFor();
   await page.getByRole('button',{name:'Immersive View',exact:true}).click();
   const seek=page.getByRole('slider',{name:'Seek audio'});
   await seek.waitFor();
   await page.waitForFunction(()=>!document.querySelector('[data-audio-seek]').disabled);
   await seek.press('End');
   const progress=await audio.evaluate(media=>({current:media.currentTime,duration:media.duration,
    fill:document.querySelector('[data-audio-fill]').style.transform}));
   assert(Math.abs(progress.current-progress.duration)<.1);
   await page.waitForFunction(()=>{
    const player=document.querySelector('[data-saved-media] audio');
    const fill=document.querySelector('[data-audio-fill]').style.transform;
    const fraction=Number(fill.slice(7,-1));
    return Math.abs(fraction-player.currentTime/player.duration)<.04;
   });
   assert(progress.duration>0);
   await page.evaluate(()=>{
    const root=document.querySelector('[data-saved-media]');
    root.style.transform='translateY(300vh)';
   });
   await audio.waitFor({state:'detached'});
   await page.waitForFunction(()=>[...document.querySelectorAll('[data-media-resume]')].some(node=>!node.hidden));
   await page.locator('[data-saved-media]').evaluate(root=>root.style.removeProperty('transform'));
   await page.getByRole('button',{name:'Exit Immersive View',exact:true}).click();
   await page.locator('#close-dialog').click();
   await page.locator('#dialog[open]').waitFor({state:'detached'});
  }
  checks.push({gate:'MP3 playback for all Basic providers, native seek, neon progress and offscreen cleanup',state:'PASS'});


  const legacy=page.locator('[data-record-id=alpha-5]');
  assert.equal(await legacy.locator('[data-download]').count(),0);
  await legacy.getByRole('button',{name:'GO TO',exact:true}).click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  const basicImage=page.locator('[data-record-id=alpha-9]');
  const basicActions=basicImage.locator('.queue-actions');
  assert.deepEqual(await basicActions.locator('button').allTextContents(),['Download','GO TO']);
  const imageDisclosure=basicImage.getByText('Image',{exact:true});
  await imageDisclosure.click();
  await basicActions.locator('svg.media-singularity-scene').waitFor();
  await imageDisclosure.click();
  await basicActions.locator('[data-download]').focus();
  await basicActions.locator('[data-download]').press('Enter');
  await basicImage.getByText('Download complete.',{exact:true}).waitFor();
  const basicDownloaded=await page.evaluate(()=>window.fixtureDownloaded);
  assert.deepEqual(basicDownloaded,{filename:'fixture-basic.png',bytes:assets['fixture-image.png']});
  await basicActions.getByRole('button',{name:'GO TO',exact:true}).click();
  assert.deepEqual((await page.evaluate(()=>window.fixtureGoTo)).slice(-2),['google','google']);
  checks.push({gate:'Basic GO TO fallback, original two-action animation, and exact completed download bytes',state:'PASS'});

  const dock=page.locator('#manage-slot .queue-pager');
  await page.locator('#main').evaluate(node=>node.scrollTop=0);
  assert(await dock.isVisible());
  assert.equal(await dock.evaluate(node=>getComputedStyle(node).pointerEvents),'auto');
  await dock.getByRole('button',{name:'Next page'}).click();
  await page.waitForFunction(()=>document.querySelector('#manage-slot .queue-pager input').value==='02');
  assert.equal(await dock.getByRole('spinbutton').inputValue(),'02');
  await dock.getByRole('spinbutton').fill('1');
  await dock.getByRole('spinbutton').press('Enter');
  await record.waitFor();
  await page.locator('[data-history-find]').fill('fixture-35');
  await page.locator('[data-record-id=alpha-35]').waitFor();
  assert.equal(await page.locator('[data-record-id]').count(),1);
  checks.push({gate:'History footer hit target, editable counter, pagination and current search',state:'PASS'});

  await navigate('explorer');
  const files=page.locator('#files');
  const videoRow=files.getByText('fixture-video.webm',{exact:true});
  await videoRow.waitFor();
  await videoRow.dblclick();
  await page.locator('[data-saved-media] video').waitFor();
  await page.getByRole('button',{name:'Expand video',exact:true}).click();
  const moved=[];
  for(const expected of ['fixture-video-2.mp4','fixture-image.png','fixture-audio.wav']){
   const title=await page.locator('#dialog-title').textContent();
   const arrow=page.locator('#gallery-previous');
   assert(await arrow.isEnabled(),`No previous gallery file for ${title}`);
   await page.evaluate(()=>{window.retiredMedia=document.querySelector('[data-saved-media] video,[data-saved-media] audio');});
   if(await arrow.isVisible())await arrow.focus();
   else await page.locator('#exit-immersive').focus();
   await page.keyboard.press('ArrowLeft');
   await page.waitForFunction(title=>document.querySelector('#dialog-title').textContent!==title,title).catch(async error=>{
    throw Error(JSON.stringify(await page.evaluate(()=>({
     title:document.querySelector('#dialog-title').textContent,focused:document.activeElement?.outerHTML,
     gallery:document.querySelector('[data-gallery]')?.outerHTML.slice(0,1100),url:location.href
    }))),{cause:error});
   });
   const selected=await page.locator('#dialog-title').textContent();
   moved.push(selected);assert.equal(selected,expected);
   assert(await page.evaluate(()=>!window.retiredMedia||!window.retiredMedia.isConnected&&window.retiredMedia.paused&&!window.retiredMedia.hasAttribute('src')));
   assert(await page.locator('#dialog').getAttribute('data-immersive')!==null);
   assert(await page.locator('[data-saved-media] video,[data-saved-media] audio').count()<=1);
  }
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('#dialog[open]').waitFor({state:'detached'});
  assert.equal(await page.locator('[data-saved-media] video,[data-saved-media] audio').count(),0);
  checks.push({gate:'Mixed Explorer navigation preserves immersion and releases the previous media element',moved,state:'PASS'});

  await navigate('settings');
  await page.locator('#screenshot-manifest').waitFor();
  assert(await page.locator('#portable-menu-manifests').isVisible());
  assert.equal(await page.locator('.product-version').innerText(),'ReDown '+manifest.version_name+' · Alpha 1');
  assert.equal(await page.locator('[data-preview]').count(),4);
  assert.equal(await page.locator('#debug-mode').isChecked(),false);
  assert.equal(await page.locator('#loading-visual-mode').inputValue(),'cloudy');
  assert.equal(await page.locator('#image-reveal-style').inputValue(),'retro');
  assert.equal(await page.locator('#full-cloudy-animation').isChecked(),false);
  if(candidate){
   await page.locator('#loading-demo-surface').selectOption('floating');
   await page.locator('[data-preview-loading]').click();
   const floating=page.locator('body > .loading-visual:has(.cloudy-loader[data-floating])');
   await floating.waitFor({state:'attached'});
   const geometry=await floating.evaluate(root=>{
    const preview=root.querySelector('.cloudy-loader'),bounds=preview.getBoundingClientRect();
    return {zIndex:getComputedStyle(root).zIndex,pointerEvents:getComputedStyle(root).pointerEvents,
     width:bounds.width,visible:bounds.bottom<innerHeight&&bounds.right<innerWidth};
   });
   assert.deepEqual(geometry,{zIndex:'61',pointerEvents:'none',width:344,visible:true});
   await page.screenshot({path:join(output,'floating-settings-preview.png')});
   await page.evaluate(()=>document.dispatchEvent(new Event('redown-live-success')));
   await floating.waitFor({state:'detached'});
   await page.locator('#loading-demo-surface').selectOption('embedded');
   checks.push({gate:'Floating Settings preview foreground and live feedback cleanup',state:'PASS',geometry});
  }
  await page.locator('#cloudy-appearance').selectOption('gray');
  await page.locator('#full-cloudy-animation').check();
  await page.locator('[data-preview-loading]').scrollIntoViewIfNeeded();
  await page.locator('[data-preview-loading]').click();
  await page.locator('.cloudy-loader[data-appearance=gray][data-detail=full]').waitFor();
  await page.locator('[data-stop-loading]').click();
  assert.equal(await page.locator('.cloudy-loader').count(),0);
  if(candidate){
   assert.equal(await page.locator('#image-reveal-speed').inputValue(),'0.25');
   assert.equal(await page.evaluate(async()=>Object.hasOwn(await chrome.storage.local.get('redownLoadingPresentationV1'),'redownLoadingPresentationV1')&&
    (await chrome.storage.local.get('redownLoadingPresentationV1')).redownLoadingPresentationV1!==undefined),false);
  }
  await page.locator('#image-reveal-style').selectOption('fade');
  await page.locator('#image-reveal-speed').focus();
  await page.keyboard.press('Home');
  await page.waitForFunction(()=>document.querySelector('#image-reveal-duration').textContent.includes('1280 ms'));
  if(candidate){
   await page.locator('[data-preview-transition]').click();
   await page.waitForFunction(()=>document.querySelector('.loading-sample img')?.getAnimations()[0]?.effect.getTiming().duration===1280);
   evidence.reveal={style:'fade',timingMs:1280,source:'decoded Settings image Web Animation timing'};
   await page.evaluate(()=>window.failLoadingWrite=true);
   await page.locator('[data-save-loading-presentation]').click();
   await page.getByText('Save could not be confirmed. Your edits are available to retry.',{exact:true}).waitFor();
   assert.equal(await page.locator('#image-reveal-speed').inputValue(),'0.25');
   await page.evaluate(()=>window.failLoadingWrite=false);
   await page.locator('[data-save-loading-presentation]').click();
   await page.locator('[data-loading-save-status]').getByText('Saved.',{exact:true}).waitFor();
   await page.locator('#loading-visual-mode').selectOption('plain');
   assert.equal(await page.evaluate(async()=> (await productFixture.current.readGalleryLoadingVisual()).mode),'math');
   await page.locator('#loading-visual-save').click();
   await page.getByText('Loading visual saved locally.',{exact:true}).waitFor();
   assert.equal(await page.evaluate(async()=> (await productFixture.current.readGalleryLoadingVisual()).mode),'plain');
   await page.locator('#loading-visual-mode').selectOption('cloudy');
   await page.locator('#loading-visual-save').click();
   await page.getByText('Loading visual saved locally.',{exact:true}).waitFor();
  }
  await page.locator('[data-stop-loading]').click();
  const other=await page.context().newPage();
  await other.goto(origin+'/extension/app.html?fixturePerformance=1');
  await other.locator('#theme:enabled').waitFor();
  await navigate('settings',other);
  await other.locator('#screenshot-manifest').waitFor();
  await Promise.all([
   page.locator('input[name=notificationStyle][value=classic]').check(),
   other.locator('select[name=notificationHover]').selectOption('false'),
  ]);
  if(candidate){
   // The second window commits while the first still has a pending draft.
   await other.locator('[data-save-feedback]').click();
   await other.locator('[data-save-feedback]:disabled').waitFor();
   await page.waitForFunction(async()=>{
    const data=await chrome.storage.local.get('aestheticVisualFeedbackV1');
    return data.aestheticVisualFeedbackV1?.notificationHover===false;
   });
   await page.locator('[data-save-feedback]').click();
  }
  for(const surface of [page,other]){
   await surface.waitForFunction(()=>document.querySelector('input[name=notificationStyle][value=classic]').checked&&
    document.querySelector('select[name=notificationHover]').value==='false');
  }
  await other.close();
  await page.bringToFront();
  await page.locator('#onyx-finish').selectOption('azure');
  await page.waitForFunction(async()=>((await chrome.storage.local.get('aestheticPreferenceV1')).aestheticPreferenceV1?.onyxFinish)==='azure');
  await load();
  await page.locator('#theme:enabled').waitFor();
  await navigate('settings');
  assert.equal(await page.locator('#onyx-finish').inputValue(),'azure');
  assert.equal(await page.locator('#image-reveal-style').inputValue(),'fade');
  assert.equal(await page.locator('#image-reveal-speed').inputValue(),'0.25');
  assert.equal(await page.locator('#cloudy-appearance').inputValue(),'gray');
  assert(await page.locator('#full-cloudy-animation').isChecked());
  assert(await page.locator('input[name=notificationStyle][value=classic]').isChecked());
  if(candidate){
   await page.locator('#image-reveal-style').selectOption('instant');
   await navigate('history');
   const image=page.locator('[data-record-id=alpha-0]').getByRole('button',{name:'Preview fixture-image.png'});
   await image.click();
   await page.waitForFunction(()=>document.querySelector('.queue-image-dialog[open] img')?.getAnimations()
    .some(animation=>animation.effect.getTiming().duration===1280));
   await page.keyboard.press('Escape');
   await navigate('settings');
   assert.equal(await page.locator('#image-reveal-style').inputValue(),'fade');
   checks.push({gate:'Decoded History image applies stored duration after discarding an unsaved style',state:'PASS',duration:1280});
  }
  await page.locator('#appearance').selectOption('minimal');
  await page.waitForFunction(async()=>((await chrome.storage.local.get('aestheticPreferenceV1')).aestheticPreferenceV1?.id)==='minimal');
  await load();
  await page.locator('#theme:enabled').waitFor();
  assert.equal(await theme(),'minimal');
  checks.push({gate:'Separate Settings cards, four previews and persistent theme/style choices in disposable profile',state:'PASS'});
  await navigate('screenshot');
  await page.getByRole('heading',{name:'Saved Screenshot Rules'}).waitFor();
  await navigate('downloads');
  await page.getByText('No ReDown downloads yet.').waitFor();
  checks.push({gate:'Screenshots and Downloads remain reachable through overflow',state:'PASS'});
  if(candidate){
   await navigate('remotes');
   await page.locator('#sign-out').click();
   await page.locator('#login').waitFor();
   assert.equal(await page.evaluate(async()=> (await productFixture.oauth.status()).state),'DISCONNECTED');
   checks.push({gate:'Cloudflare full-size control reaches existing logout handler',state:'PASS'});
  }
 }
 }
 assert.deepEqual(errors,[]);
 evidence.result='PASS';
 console.log(JSON.stringify(evidence));
}catch(error){
 evidence.result='FAIL';
 evidence.failure=error.message;
 throw error;
}finally{
 await writeFile(join(output,'receipt.json'),JSON.stringify(evidence,null,2)+'\n');
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
