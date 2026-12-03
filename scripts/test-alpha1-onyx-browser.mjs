// Render real package files with disposable IndexedDB and explicit browser/provider fixtures.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {extname, join, resolve, sep} from 'node:path';
import {chromium} from 'playwright-core';

const packageRoot=resolve(process.env.C2C_ALPHA_BUILD??'dist/click2cloud');
const output=resolve(process.env.C2C_ALPHA_EVIDENCE??'work/alpha1-onyx');
const reference=process.env.C2C_ALPHA_BEFORE==='1';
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
 const page=await browser.newPage({viewport:{width:800,height:800},deviceScaleFactor:1});
 page.setDefaultTimeout(9000);
 page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{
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
      if(message.op==='history.latestOutcome')return {ok:true,value:null};
      if(message.op==='providers.goTo'){
       (window.fixtureGoTo??=[]).push(provider);
       return {ok:true,value:{opened:true}};
      }
      return {ok:true,value:providers.get(provider)??{}};
     }
     if(message.channel==='queue-history-scan')return {ok:true,records:[]};
     if(message.channel==='redown-local-downloads')return {ok:true,data:{rows:[],total:0,page:1,pages:1}};
     if(message.channel==='screenshot'&&message.method==='list')return {state:'completed',data:{items:[],rules:[],page:1,pages:1,total:0}};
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
   commands:{getAll:async()=>[]}
  };
  window.fixtureNotify=message=>runtimeListeners.forEach(fn=>fn(message,{id:'alpha-fixture'}));
  if(new URLSearchParams(location.search).has('holdTheme')){
   window.alphaHoldTheme=new Promise(resolve=>{window.releaseAlphaTheme=resolve;});
   window.alphaHoldColor=new Promise(resolve=>{window.releaseAlphaColor=resolve;});
  }
 });
 const load=async({hold=false}={})=>{
  await page.goto(origin+'/extension/app.html?fixturePerformance=1'+(hold?'&holdTheme=1':''));
 };
 if(!reference){
  await load({hold:true});
  await page.waitForFunction(()=>document.documentElement.hasAttribute('data-aesthetic-pending')&&typeof releaseAlphaTheme==='function');
  assert.equal(await page.locator('body').evaluate(node=>getComputedStyle(node).visibility),'hidden');
  await page.evaluate(()=>releaseAlphaTheme());
  await page.waitForFunction(()=>document.documentElement.dataset.aesthetic==='onyx');
  assert.equal(await page.locator('body').evaluate(node=>getComputedStyle(node).visibility),'hidden');
  await page.evaluate(()=>releaseAlphaColor());
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-aesthetic-pending'));
  checks.push({gate:'delayed-preference-and-color-release',state:'PASS'});
 }else await load();
 await page.locator('#theme:enabled').waitFor();
 await page.waitForFunction(()=>window.productFixture);
 const theme=()=>page.locator('html').getAttribute('data-aesthetic');
 assert.equal(await theme(),reference?'minimal':'onyx');

 async function navigate(id){
  const selector='[data-view="'+id+'"]';
  if(await page.locator('#header-menu '+selector).count()){
   if(await page.locator('#header-menu').isHidden())await page.locator('#header-more').click();
   await page.locator('#header-menu '+selector).click();
  }else await page.locator('header nav '+selector).click();
  await page.waitForFunction(id=>document.querySelector('#shell').dataset.view===id,id);
 }

 await page.evaluate(async bytes=>{
  const {createHistoryStore}=await import('/src/queue/store.mjs');
  const store=createHistoryStore();
  const {target,setReady,r2Objects}=window.productFixture;
  setReady(target.bucketName);
  const key='fixture-image.png',now=Date.now();
  window.fixtureImageData={[key]:bytes};
  r2Objects.set(target.bucketName+':'+key,{key,displayName:key,size:bytes.length,etag:'fixture-preview'});
  const rows=Array.from({length:54},(_,index)=>{
   const time=now-index*1000,active=index===1,waiting=index===3,failed=index===2,provider=['cloudflare','google','dropbox','onedrive'][index%4];
   return {schemaVersion:1,recordId:'alpha-'+index,sourceRecordId:'fixture-'+index,kind:'save',
    provider,status:active?'uploading':waiting?'waiting':failed?'failed':'verified',terminal:!active&&!waiting,
    rank:active?0:waiting?2:failed?1:3,sortAt:time,updatedAt:time,requestedAt:time,terminalAt:active||waiting?undefined:time,
    filename:index===0?key:'fixture-'+index+'.txt',etag:index===0?'fixture-preview':undefined,
    code:failed?'FIXTURE_PROVIDER_UNAVAILABLE':undefined,cancellable:active,progress:active?34:undefined,bytes:index===0?bytes.length:64,
    destination:{account:target.accountId,bucket:target.bucketName,key:index===0?key:'fixture-'+index+'.txt'},
    hostUrl:'https://host.example.test/capture',sourceUrl:'https://source.example.test/original',
    publicUrl:index===0?'https://public.example.test/image.png':undefined};
  });
  await store.reconcile(rows);
  await store.close();
  window.fixtureNotify({channel:'queue-history-changed'});
 },screenshotBytes);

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
  await page.locator('.remote-provider[data-provider=dropbox]').getByRole('button',{name:'Details'}).click();
  await page.getByText('Sign in again to reach the original destination.').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.remote-provider[data-provider=dropbox] [data-onyx-details-open]').count(),0);
  checks.push({gate:'Browse geometry, handler, live progress sample and reachable provider details',state:'PASS'});

  await navigate('queue');
  const queue=page.locator('.queue-job').first();
  await queue.waitFor();
  const rowHeight=await queue.evaluate(node=>node.getBoundingClientRect().height);
  await page.locator('#main').evaluate(node=>node.scrollTop=node.scrollHeight);
  await page.locator('.queue-job').filter({hasText:'fixture-image.png'}).waitFor();
  assert(await page.locator('.queue-job').count()<54);
  checks.push({gate:'Queue scroll, recent active row height and bounded virtualization',rowHeight,state:'PASS'});
  assert(rowHeight>=82);
  const head=await queue.innerText();
  await page.locator('#main').evaluate(node=>node.scrollTop=3000);
  await page.waitForFunction(text=>document.querySelector('.queue-job')?.innerText!==text,head);
  assert(await page.locator('.queue-job').count()<=30);
  checks.push({gate:'Queue outer scroll and bounded rows',rowHeight,state:'PASS'});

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
  if((await page.locator('.product-version').count())>0)assert.equal(await page.locator('.product-version').innerText(),'ReDown 1.0.0 · Alpha 1');
  assert.equal(await page.locator('[data-preview]').count(),4);
  assert.equal(await page.locator('#debug-mode').isChecked(),false);
  await page.locator('input[name=notificationStyle][value=classic]').check();
  await page.waitForFunction(async()=>((await chrome.storage.local.get('aestheticVisualFeedbackV1')).aestheticVisualFeedbackV1?.notificationStyle)==='classic');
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
