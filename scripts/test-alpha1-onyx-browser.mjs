// Render real package files with disposable IndexedDB and explicit browser/provider fixtures.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {extname, join, resolve, sep} from 'node:path';
import {chromium} from 'playwright-core';

const packageRoot=resolve(process.env.C2C_ALPHA_BUILD??'dist/click2cloud');
const output=resolve(process.env.C2C_ALPHA_EVIDENCE??'work/alpha1-onyx');
const reference=process.env.C2C_ALPHA_BEFORE==='1';
const assets=Object.fromEntries(await Promise.all(Object.entries({
 'fixture-image.png':'tests/fixtures/images/picture.png',
 'fixture-audio.wav':'tests/fixtures/saved-media/tone.wav',
 'fixture-video.webm':'tests/fixtures/saved-media/pattern.webm',
}).map(async([name,path])=>[name,Array.from(await readFile(path))])));
const checks=[];
const errors=[];
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'};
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
  response.end(content);
 }catch{response.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const evidence={class:'PACKAGED_FILES_IN_CHROMIUM_WITH_BROWSER_AND_PROVIDER_FIXTURES',reference,checks,errors};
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
      if(message.op==='history.get'&&message.input.id==='fixture-9')return {ok:true,value:window.basicImageFixture};
      if(message.op==='history.stageDownload'){
       const {createHistoryDownloadReader}=await import('/src/basic/lib/history-download.js');
       const reader=createHistoryDownloadReader({
        readAttempt:async()=>window.basicImageFixture,
        auth:{authorization:async()=>({identity:['fixture-basic-account'],accessToken:'fixture',isCurrent:()=>true})},
        adapters:{google:{async readSavedContent({write}){await write(new Uint8Array(window.fixtureImageData['fixture-image.png']));}}}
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
     if(message.channel==='screenshot'&&message.method==='read')return {state:'completed',data:{rules:[],revision:0}};
     if(message.channel==='screenshot'&&message.method==='destinations')return {state:'completed',data:[]};
     if(message.channel!=='engine')return null;
     const {invoke}=await import('/tests/product-browser-host.mjs');
     if(message.method==='getConfiguration'&&window.alphaHoldColor)await window.alphaHoldColor;
     return invoke({version:message.version,method:message.method,params:message.params});
    }},
   storage:{local:{
    async get(keys){
     if(Array.isArray(keys)&&keys.includes('aestheticPreferenceV1')&&window.alphaHoldTheme)await window.alphaHoldTheme;
     const values=storage();return Object.fromEntries([keys].flat().map(key=>[key,values[key]]));
    },
    async set(update){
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
    search:async()=>[{id:1,state:'complete'}],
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
 if(!reference){
  // Freeze the bounded fail-open timer while the two delayed reads are exercised.
  const time=Date.now();
  await page.clock.install({time:new Date(time)});
  await page.clock.pauseAt(new Date(time+100));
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

 await page.evaluate(async assets=>{
  const {createHistoryStore}=await import('/src/queue/store.mjs');
  const store=createHistoryStore();
  const {target,setReady,r2Objects,current}=window.productFixture;
  setReady(target.bucketName);
  const now=Date.now(), filenames={0:'fixture-image.png',4:'fixture-audio.wav',8:'fixture-video.webm'};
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
  await page.getByText('Sign in again to reach the original destination.').waitFor();
  const logout=google.getByRole('button',{name:'Log out of Google Drive'});
  assert.equal(await logout.isVisible(),true);
  const providerDock=async()=>google.locator('[data-logout],[data-refresh],[data-go]').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().toJSON()));
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-provider=google] [data-refresh]')).opacity==='1');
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

  const dock=page.locator('#history-pagination-dock');
  await page.locator('#main').evaluate(node=>node.scrollTop=0);
  const box=await dock.boundingBox();
  assert(box?.height>0);
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.waitForTimeout(450);
  assert.equal(await dock.getAttribute('data-revealed'),null);
  await page.waitForFunction(()=>document.querySelector('#history-pagination-dock').hasAttribute('data-revealed'));
  await dock.getByRole('button',{name:'Next page'}).click();
  await page.waitForFunction(()=>document.querySelector('#history-pagination-dock input').value==='02');
  assert.equal(await dock.getByRole('spinbutton').inputValue(),'02');
  await dock.getByRole('spinbutton').fill('1');
  await dock.getByRole('spinbutton').press('Enter');
  await record.waitFor();
  await page.locator('[data-history-find]').fill('fixture-35');
  await page.locator('[data-record-id=alpha-35]').waitFor();
  assert.equal(await page.locator('[data-record-id]').count(),1);
  checks.push({gate:'History dwell, editable counter, pagination and current search',state:'PASS'});

  await navigate('settings');
  await page.locator('#screenshot-manifest').waitFor();
  assert(await page.locator('#portable-menu-manifests').isVisible());
  assert.equal(await page.locator('.product-version').innerText(),'ReDown 1.0.0 · Alpha 1');
  assert.equal(await page.locator('[data-preview]').count(),4);
  assert.equal(await page.locator('#debug-mode').isChecked(),false);
  const other=await page.context().newPage();
  await other.goto(origin+'/extension/app.html?fixturePerformance=1');
  await other.locator('#theme:enabled').waitFor();
  await navigate('settings',other);
  await other.locator('#screenshot-manifest').waitFor();
  await Promise.all([
   page.locator('input[name=notificationStyle][value=classic]').check(),
   other.locator('select[name=notificationHover]').selectOption('false'),
  ]);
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
  assert(await page.locator('input[name=notificationStyle][value=classic]').isChecked());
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
