import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {cp,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';
import {openInstalledShelf} from './installed-shelf-fixture.mjs';
import {BUILD_INFO} from '../dist/click2cloud/src/build-info.mjs';

const packaged=resolve(process.env.REDOWN_SHELF_PACKAGE??'dist/click2cloud');
const base=process.env.REDOWN_SHELF_BASELINE&&resolve(process.env.REDOWN_SHELF_BASELINE);
const output=resolve(process.env.REDOWN_SHELF_EVIDENCE??'work/redown-3343-shelf.json');
const visuals=process.env.REDOWN_SHELF_VISUALS;
const scratch=await mkdtemp(join(tmpdir(),'redown-3343-shelf-'));
const unpacked=join(scratch,'unpacked');
let context;
const report={status:'FAIL',build:BUILD_INFO,checks:[]};
const pointerTab=BUILD_INFO.extensionVersion==='3.34.5';
const defaultTabs=['Files','Remotes','Queue','Screenshots',...(pointerTab?['Key + Click']:[]),'History'];
const totalTabs=defaultTabs.length+1;
const call=(shelf,method,params={})=>shelf.evaluate(request=>chrome.runtime.sendMessage(request),
 {channel:'engine',version:'3+1.1',method,params});
const open=(shelf,view)=>shelf.evaluate(id=>{
 const button=document.querySelector('header [data-view="'+id+'"]');
 if(button.closest('[hidden]'))document.querySelector('#header-more').click();
 button.click();
},view);
async function wait(check,label){
 for(let attempt=0;attempt<100;attempt++){
  const result=await check();
  if(result)return result;
  await delay(80);
 }
 throw Error('Timed out: '+label);
}
async function start(packagePath,profile,{reload=false}={}){
 context=await chromium.launchPersistentContext(join(scratch,profile),{
  headless:false,executablePath:process.env.C2C_CHROME_EXECUTABLE,
  viewport:null,ignoreDefaultArgs:['--disable-extensions'],args:['--no-sandbox','--enable-unsafe-extension-debugging',
   '--window-size=1250,900','--window-position=0,0','--disable-extensions-except='+packagePath,'--load-extension='+packagePath]});
 report.browser=context.browser().version();
 if(reload){
  const manage=await context.newPage();await manage.goto('chrome://extensions/');
  const developer=manage.locator('extensions-toolbar #devMode');
  if(await developer.getAttribute('aria-pressed')!=='true')await developer.click();
  const item=manage.locator('extensions-item#ajppphdiamdobknpamcheohmdbdbeoal');
  await item.locator('#dev-reload-button').click();
  await item.getByText(BUILD_INFO.extensionVersion,{exact:true}).waitFor();
  await manage.close();
 }
 const shelf=await openInstalledShelf(context);
 await wait(()=>shelf.evaluate(()=>!!document.querySelector('header [data-view=remotes]:enabled')),'Shelf ready');
 return shelf;
}
const tabs=shelf=>shelf.evaluate(()=>({
 main:[...document.querySelectorAll('header nav > [data-view]:not([hidden])')].map(b=>b.textContent.trim()),
 more:[...document.querySelectorAll('#header-menu > [data-view]:not([hidden])')].map(b=>b.textContent.trim()),
 unique:document.querySelectorAll('header [data-view]').length,
 rows:(()=>{const box=selector=>document.querySelector(selector).getBoundingClientRect();
  return box('.brand-lockup').top<box('header nav').top&&box('.header-controls').top<box('header nav').top;})(),
 fits:(()=>{const nav=document.querySelector('header nav'),edge=nav.getBoundingClientRect().right;
  return [...nav.children].every(button=>button.getBoundingClientRect().right<=edge+.5);})()
}));
const resized=(shelf,width)=>shelf.evaluate(width=>{
 document.querySelector('header').style.inlineSize=width+'px';
},width);

try{
 if(visuals)await mkdir(visuals,{recursive:true});
 let shelf=await start(packaged,'fresh');
 await wait(async()=> (await tabs(shelf)).main.length>0,'laid-out Shelf navigation').catch(async error=>{
  const size=await shelf.evaluate(()=>{
   const nav=document.querySelector('header nav');
   return {innerWidth,outerWidth,hidden:document.hidden,nav:nav.getBoundingClientRect().toJSON(),
    header:nav.parentElement.getBoundingClientRect().toJSON(),headerDisplay:getComputedStyle(nav.parentElement).display,
    outer:document.body.getBoundingClientRect().toJSON()};
  });
  throw Error(error.message+' '+JSON.stringify(size));
 });
 if(pointerTab){
  await resized(shelf,560);
  await wait(async()=> (await tabs(shelf)).main.length===defaultTabs.length,'all default views at expanded width');
 }
 const fresh=await tabs(shelf);
 assert.deepEqual(fresh,{main:defaultTabs,more:['Settings'],unique:totalTabs,rows:true,fits:true});
 for(const view of ['explorer','remotes','queue','screenshot',...(pointerTab?['key-click']:[]),'history','settings']){
  await open(shelf,view);
  await wait(()=>shelf.evaluate(id=>document.querySelector('header [data-view="'+id+'"]').getAttribute('aria-current')==='page',view),'active '+view);
 }
 await wait(()=>shelf.evaluate(()=>!!document.querySelector('#history-loading-visual-mode')),'both visual controls');
 const setMode=(context,mode)=>shelf.evaluate(({context,mode})=>{
  const select=document.querySelector((context==='gallery'?'#loading-visual':'#history-loading-visual')+'-mode');
  select.value=mode;select.dispatchEvent(new Event('change',{bubbles:true}));
 },{context,mode});
 const settings=async context=>(await call(shelf,'getGalleryLoadingVisual',{context})).data;
 const observed={gallery:await settings('gallery'),history:await settings('history')};
 assert.equal(observed.gallery.mode,'math');assert.equal(observed.history.mode,'harmonic');
 for(const [context,mode] of [['gallery','harmonic'],['history','math'],['history','plain']]){
  await setMode(context,mode);
  await wait(async()=> (await settings(context)).mode===mode,'persisted '+context+' '+mode);
  await wait(()=>shelf.evaluate(context=>{
   const prefix=context==='gallery'?'#loading-visual':'#history-loading-visual';
   return !document.querySelector(prefix+'-mode').disabled&&
    document.querySelector(prefix+'-result').textContent.includes('saved locally');
  },context),'Settings settled');
 }
 const png=await shelf.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=7;canvas.height=3;
  canvas.getContext('2d').fillRect(0,0,7,3);return canvas.toDataURL().split(',')[1];
 });
 const h=await settings('history');
 const media={name:'fixture.png',type:'image/png',base64:png};
 assert.equal((await call(shelf,'setGalleryLoadingVisual',{context:'history',mode:'media',media,expectedRevision:h.revision})).state,'completed');
 assert.equal((await call(shelf,'setGalleryLoadingVisual',{context:'history',mode:'media',media:{...media,base64:btoa('invalid')},expectedRevision:h.revision+1})).state,'failed');
 assert.equal((await call(shelf,'getGalleryLoadingVisual',{context:'history',includeMedia:true})).data.media.base64,png);
 assert.equal((await settings('gallery')).mode,'harmonic');
 await shelf.close();
 shelf=await openInstalledShelf(context);
 await wait(()=>shelf.evaluate(()=>!!document.querySelector('header [data-view=remotes]:enabled')),'reopened Shelf ready');
 assert.equal((await settings('history')).mode,'media');

 await open(shelf,'settings');
 await wait(()=>shelf.evaluate(()=>!!document.querySelector('#placement-settings')),'navigation customization');
 await shelf.evaluate(()=>{
  const select=document.querySelector('#placement-settings');select.value='main';
  select.dispatchEvent(new Event('change',{bubbles:true}));
 });
 await wait(()=>shelf.evaluate(async()=>(await chrome.storage.local.get('shelfNavigationPlacementV1'))
  .shelfNavigationPlacementV1?.settings==='main'),'Settings Main placement committed');
 const beforeResize=await shelf.evaluate(async()=>(await chrome.storage.local.get('shelfNavigationPlacementV1')).shelfNavigationPlacementV1);
 const widths=[];
 for(const width of [380,320,205,155,320,480]){
  await resized(shelf,width);
  await delay(100);
  const actual=await tabs(shelf);
  assert(actual.fits&&actual.rows&&actual.unique===totalTabs);
  assert.deepEqual(actual.main, [...defaultTabs,'Settings'].slice(0,actual.main.length));
  assert.deepEqual(actual.more,[...defaultTabs,'Settings'].slice(actual.main.length));
  if(width===320)assert(actual.main.length>=(pointerTab?4:5));
  if(width===155)assert(actual.more.length>=2);
  widths.push({width,...actual});
  if(visuals&&[205,320].includes(width))execFileSync('import',['-window','root',join(visuals,'shelf-'+width+'.png')]);
 }
 assert.deepEqual(await shelf.evaluate(async()=>(await chrome.storage.local.get('shelfNavigationPlacementV1')).shelfNavigationPlacementV1),beforeResize);
 await resized(shelf,320);
 await delay(100);
 const standardType=await tabs(shelf);
 await shelf.evaluate(()=>{
  document.querySelector('header nav').style.fontSize='25px';
  document.documentElement.style.setProperty('--fixture-font-test','1');
 });
 await delay(100);
 const largerType=await tabs(shelf);
 assert(largerType.fits&&largerType.main.length<standardType.main.length);
 await shelf.evaluate(()=>{
  document.querySelector('header nav').style.removeProperty('font-size');
  document.documentElement.style.removeProperty('--fixture-font-test');
 });
 await wait(async()=> (await tabs(shelf)).main.length===standardType.main.length,'original font restores fit');
 await resized(shelf,480);
 await delay(100);
 await shelf.evaluate(()=>{
  const title=[...document.querySelectorAll('#main h2')].find(title=>title.textContent==='Customize Navigation');
  const button=[...title.parentElement.querySelectorAll('button')].find(button=>button.textContent==='Reset to Defaults');
  button.click();
 });
 await wait(async()=> (await tabs(shelf)).more.join()==='Settings','reset Settings placement').catch(async error=>{
  const state=await shelf.evaluate(async()=>{
   const card=[...document.querySelectorAll('#main h2')].find(title=>title.textContent==='Customize Navigation')?.parentElement;
   return {saved:(await chrome.storage.local.get('shelfNavigationPlacementV1')).shelfNavigationPlacementV1,
    status:card?.querySelector('[role=status]')?.textContent,width:document.querySelector('header nav').clientWidth};
  });
  throw Error(error.message+' '+JSON.stringify({state,tabs:await tabs(shelf)}));
 });
 await shelf.evaluate(()=>document.querySelector('header nav [data-view=history]').focus());
 await resized(shelf,155);
 await wait(()=>shelf.evaluate(()=>document.activeElement.id==='header-more'),'focus follows a tab moving into More');
 await shelf.evaluate(()=>{
  document.querySelector('#header-more').click();
  document.querySelector('#header-menu [data-view=history]').focus();
 });
 await resized(shelf,480);
 await wait(()=>shelf.evaluate(()=>document.activeElement.matches('header nav [data-view=history]')),'same focused control moves back to Main');
 const themeBefore=await shelf.evaluate(()=>document.documentElement.dataset.theme);
 await shelf.evaluate(()=>document.querySelector('#theme').click());
 await wait(()=>shelf.evaluate(before=>document.documentElement.dataset.theme!==before,themeBefore),'existing appearance button');
 assert((await tabs(shelf)).fits);
 report.checks.push({status:'PASS',gate:'genuine Shelf navigation and independent local settings',widths,independentLocalMedia:true,focusRestored:true,themeSwitch:true,
  fontChange:{standard:standardType.main.length,larger:largerType.main.length}});

 for(const [width,mode] of [[300,'harmonic'],[560,'media'],[280,'plain']]){
  const geometry=await shelf.evaluate(async ({width,png,mode})=>{
   const {createHistoryCards}=await import('/extension/history-v2-cards.mjs');
   const panel=document.createElement('div');
   panel.style.cssText='position:fixed;z-index:999;inset:0 auto auto 0;overflow:auto;height:530px;background:var(--panel);width:'+width+'px';
   document.body.append(panel);
   const controller=new AbortController(),decode=HTMLImageElement.prototype.decode;
   let releaseDecode,releaseRead,deny=false,readError,preferenceReads=0,decoded=0,peak=0,active=0,blockDecode=true;
   const waitDecode=new Promise(resolve=>{releaseDecode=resolve;});
   const waitRead=new Promise(resolve=>{releaseRead=resolve;});
   HTMLImageElement.prototype.decode=async function(){
    if(this.hasAttribute('data-history-preview-image')&&blockDecode){
     decoded++;
     await waitDecode;
    }
    return decode.call(this);
   };
   const bytes=Array.from(atob(png),c=>c.charCodeAt(0));
   const target={provider:'cloudflare',connectionId:'cloudflare:fixture',accountId:'fixture',bucketName:'fixture',prefix:''};
   const api=async (method,input,{signal}={})=>{
    if(method==='openRemoteResult')return {target,highlightKey:input.operationId+'.png'};
    active++;peak=Math.max(peak,active);
    try{
     await waitRead;signal?.throwIfAborted();
     if(readError)return {state:'failed',code:readError};
     return {state:'completed',data:{bytes,offset:0,total:bytes.length,etag:'fixture',done:true}};
    }finally{active--;}
   };
   const cards=createHistoryCards({api,canRead:()=>!deny,signal:controller.signal,
    loadingVisual:async()=>{
     preferenceReads++;
     return {mode,...(mode==='media'?{blob:new Blob([Uint8Array.from(bytes)],{type:'image/png'})}:{})};
    },
    preferences:{previews:'all',timezone:'UTC'},isFirstPage:true});
   const renderStarted=performance.now();
   for(let index=0;index<10;index++){
    panel.append(cards.render({provider:'cloudflare',sourceRecordId:'image-'+index,recordId:'image-'+index,kind:'save',
     status:'verified',filename:'image-'+index+'.png',destination:{account:'fixture',bucket:'fixture',key:'image-'+index+'.png'},
     bytes:index===1?undefined:bytes.length,etag:'fixture',requestedAt:Date.now()}));
   }
   const renderMs=performance.now()-renderStarted;
   const read=selector=>panel.querySelector(selector);
   const first=read('[data-record-id=image-0]'),slot=first.querySelector('.history-preview-frame');
   const next=read('[data-record-id=image-1]');
   const rect=element=>{const b=element.getBoundingClientRect();return [b.x,b.y,b.width,b.height];};
   const bounds=()=>[...rect(first),...rect(slot),...rect(next),panel.scrollTop];
   const until=async (test,label)=>{
    for(let i=0;i<100&&!test();i++)await new Promise(resolve=>setTimeout(resolve,30));
    if(!test())throw Error('Preview state timeout: '+label+' '+slot.textContent);
   };
   const artworkSelector='[data-kind="'+mode+'"]';
   const initial=bounds();
   try{
    await until(()=>!!slot.querySelector(artworkSelector),'artwork attached');
    releaseRead();await until(()=>decoded>0,'decode started');
    const decoding=bounds();
    const artworkDuringDecode=!!slot.querySelector(artworkSelector)&&!slot.querySelector('[data-history-preview-image]');
    blockDecode=false;releaseDecode();await until(()=>!!slot.querySelector('[data-history-preview-image]'),'decoded result displayed');
    const loaded=bounds();
    const displayed=slot.querySelector('[data-history-preview-image]');
    const exactBytes=Array.from(new Uint8Array(await (await fetch(displayed.src)).arrayBuffer())).every((byte,index)=>byte===bytes[index]);
    deny=true;cards.invalidatePreviewAccess('cloudflare');
    await until(()=>!!slot.querySelector('.history-preview-unavailable svg'),'access unavailable');
    const unavailable=bounds(),noRealImage=!slot.querySelector('[data-history-preview-image]');
    deny=false;cards.invalidatePreviewAccess('cloudflare');
    await until(()=>!!slot.querySelector('[data-history-preview-image]'),'decoded result displayed');
    const reconnected=bounds();
    let retried;
    if(mode==='harmonic'){
     readError='ENGINE_READ_TIMEOUT';cards.invalidatePreviewAccess('cloudflare');
     await until(()=>!!slot.querySelector('button:not(.history-thumbnail)'),'retry available');
     const transient=bounds();
     readError=undefined;
     slot.querySelector('button:not(.history-thumbnail)').click();
     await until(()=>!!slot.querySelector('[data-history-preview-image]'),'retry displayed image');
     retried={transient,recovered:bounds()};
     const url=slot.querySelector('[data-history-preview-image]').src;
     panel.scrollTop=panel.scrollHeight;
     await until(()=>!slot.querySelector('[data-history-preview-image]'),'offscreen image released');
     let released=false;
     try{await fetch(url);}catch{released=true;}
     retried.offscreenURLReleased=released;
     panel.scrollTop=0;
     await until(()=>!!slot.querySelector('[data-history-preview-image]'),'re-entry displayed image');
    }
    return {width,mode,initial,decoding,loaded,unavailable,reconnected,retried,renderMs,peak,preferenceReads,artworkDuringDecode,
     exactBytes,noRealImage,cleanedOnSuccess:!slot.querySelector('.loading-visual')};
   }finally{controller.abort();HTMLImageElement.prototype.decode=decode;panel.remove();}
  },{width,png,mode});
  for(const bound of ['decoding','loaded','unavailable','reconnected'])
   assert(geometry[bound].every((number,index)=>Math.abs(number-geometry.initial[index])<=.5),JSON.stringify(geometry));
  assert(geometry.artworkDuringDecode&&geometry.exactBytes&&geometry.noRealImage&&geometry.cleanedOnSuccess);
  if(geometry.retried){
   for(const rect of [geometry.retried.transient,geometry.retried.recovered])
    assert(rect.every((number,index)=>Math.abs(number-geometry.initial[index])<=.5));
   assert(geometry.retried.offscreenURLReleased);
  }
  assert(geometry.peak<=2);
  assert.equal(geometry.preferenceReads,1);
  report.checks.push({status:'PASS',gate:'installed History geometry, decode and access lifecycle',...geometry});
 }
 await context.close();
 if(base){
  await cp(base,unpacked,{recursive:true});
  shelf=await start(unpacked,'upgrade');
  const baselineManifest=await shelf.evaluate(()=>chrome.runtime.getManifest().version);
  const saved=await call(shelf,'setGalleryLoadingVisual',{expectedRevision:0,mode:'media',media});
  assert.equal(saved.state,'completed');
  const shortcut=await call(shelf,'setShortcutBinding',{commandId:'explorer.focusSearch',chord:'Ctrl+Shift+F8'});
  assert.equal(shortcut.state,'completed');
  await shelf.evaluate(async()=>{
   const {createHistoryStore}=await import('/src/queue/store.mjs');
   const {createCurrentStore}=await import('/src/persistence/current-store.mjs');
   const {applyConfigChanges}=await import('/src/api/config.mjs');
   const history=createHistoryStore(),current=createCurrentStore(),configuration=await current.read();
   const target={provider:'cloudflare',connectionId:'cloudflare:upgrade-fixture',accountId:'upgrade-fixture',bucketName:'fixture',prefix:'kept/'};
   const next=applyConfigChanges(configuration,[{type:'createDestination',mode:'simple',target,label:'Upgrade fixture'}]);
   await current.commitProduct({...next,expectedRevision:configuration.product.revision,
    idempotencyKey:'fixture-upgrade-config',fingerprint:'fixture-upgrade-config'});
   const now=Date.now(),name='upgrade-sentinel.png',id='upgrade-sentinel';
   await current.recordRemoteResult({operationId:id,state:'failed',code:'FIXTURE_ABORTED',attemptedFilename:name});
   await history.reconcile([{schemaVersion:1,kind:'save',recordId:id,sourceRecordId:id,provider:'cloudflare',filename:name,
    status:'verified',terminal:true,sortAt:now,terminalAt:now,requestedAt:now,updatedAt:now,rank:3,jobAt:now}]);
   await chrome.storage.local.set({'redownRemoteBasicV1:auth:dropbox':{
    connected:false,signedOut:true,identity:['fixture-identity','fixture-root'],scopes:[],screenshotConnectedAt:now}});
   await Promise.all([history.close(),current.close()]);
  });
  const snapshot=()=>shelf.evaluate(async()=>{
   const {createHistoryStore}=await import('/src/queue/store.mjs');
   const {createCurrentStore}=await import('/src/persistence/current-store.mjs');
   const history=createHistoryStore(),current=createCurrentStore(),id='upgrade-sentinel';
   try{
    const stamp=await chrome.storage.local.get(['redownRemoteBasicV1:auth:dropbox','currentProvenance','commandShortcutBindings']);
    const parsed=await current.read();
    return {origin:location.origin,id:chrome.runtime.id,stamp,
     destinations:parsed.configs.simple.destinations,product:parsed.product,record:await history.get(id),
     job:await history.job(id),receipt:await current.readRemoteResult(id)};
   }finally{await Promise.all([history.close(),current.close()]);}
  });
  const before=await snapshot();
  assert(before.record&&before.job&&before.receipt&&before.stamp.currentProvenance&&before.destinations.length);
  await context.close();
  await rm(unpacked,{recursive:true});await cp(packaged,unpacked,{recursive:true});
  shelf=await start(unpacked,'upgrade',{reload:true});
  if(pointerTab)await resized(shelf,560);
  await wait(async()=> (await tabs(shelf)).main.length===defaultTabs.length,'upgraded Shelf laid out');
  assert.deepEqual((await tabs(shelf)).main,defaultTabs);
  assert.deepEqual(await snapshot(),before);
  const result=await call(shelf,'getGalleryLoadingVisual',{includeMedia:true});
  assert.equal(result.data.revision,1);assert.equal(result.data.media.base64,png);
  const installed=await shelf.evaluate(async()=>({
   version:chrome.runtime.getManifest().version,
   permission:await chrome.permissions.contains({permissions:['unlimitedStorage']}),
   persistent:await navigator.storage.persisted(),
  }));
  assert.equal(installed.version,BUILD_INFO.extensionVersion);
  assert(installed.permission);
  assert.equal((await call(shelf,'getShortcutBindings')).data.bindings['explorer.focusSearch'],'Ctrl+Shift+F8');
  await open(shelf,'history');
  await wait(()=>shelf.evaluate(()=>document.body.innerText.includes('upgrade-sentinel.png')),'retained History rendered');
  await open(shelf,'queue');
  await wait(()=>shelf.evaluate(()=>document.body.innerText.includes('upgrade-sentinel.png')),'retained Queue rendered');
  await open(shelf,'settings');
  await wait(()=>shelf.evaluate(()=>!!document.querySelector('#placement-settings')),'retained settings open');
  const usable=await call(shelf,'setShortcutBinding',{commandId:'explorer.focusSearch',chord:'Ctrl+Shift+F10'});
  assert.equal(usable.state,'completed');
  assert.equal((await call(shelf,'getShortcutBindings')).data.bindings['explorer.focusSearch'],'Ctrl+Shift+F10');
  await shelf.evaluate(()=>{
   const {open}=IDBFactory.prototype,{transaction}=IDBDatabase.prototype;
   IDBFactory.prototype.open=function(name,...args){
    if(name==='redown-history-v2')throw new DOMException('disposable fixture','UnknownError');
    return open.call(this,name,...args);
   };
   IDBDatabase.prototype.transaction=function(...args){
    if(this.name==='redown-history-v2')throw new DOMException('disposable fixture','InvalidStateError');
    return transaction.call(this,...args);
   };
   globalThis.restoreHistoryFixture=()=>{
    IDBFactory.prototype.open=open;
    IDBDatabase.prototype.transaction=transaction;
   };
  });
  await open(shelf,'history');
  await wait(()=>shelf.evaluate(()=>document.body.innerText.includes('History is unavailable')),'truthful storage outage');
  await shelf.evaluate(()=>{
   globalThis.restoreHistoryFixture();
   const find=document.querySelector('[data-history-find]');
   find.value='upgrade-sentinel';
   find.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await wait(()=>shelf.evaluate(()=>document.body.innerText.includes('upgrade-sentinel.png')),'same running Shelf read restored');
  await open(shelf,'queue');
  await wait(()=>shelf.evaluate(()=>document.body.innerText.includes('upgrade-sentinel.png')),'Queue read restored');
  await open(shelf,'settings');
  await wait(()=>shelf.evaluate(()=>!!document.querySelector('#placement-settings')),'Settings after restoration');
  await shelf.close();
  shelf=await openInstalledShelf(context);
  await wait(()=>shelf.evaluate(()=>!!document.querySelector('header [data-view=history]:enabled')),'same-profile Shelf reopened');
  await open(shelf,'history');
  await wait(()=>shelf.evaluate(()=>document.body.innerText.includes('upgrade-sentinel.png')),'same-profile reopened History');
  report.checks.push({status:'PASS',gate:'installed History unavailable and restored in the same running Shelf',
   injected:['transaction-start InvalidStateError','open UnknownError'],restored:['History search refresh','Queue','Settings','Shelf reopen']});
  report.checks.push({status:'PASS',gate:'populated same-profile unpacked upgrade',baselineManifest,...installed,
   extensionId:before.id,preserved:['exact origin','signed-out account binding','product','destinations','Gallery bytes and revision',
    'custom shortcuts','History row','Queue row','remote failure receipt','CURRENT provenance'],
   exercised:['History','Queue','Settings','persisted shortcut edit']});
 }
 report.status='PASS';
}catch(error){report.error=error.message;process.exitCode=1;}
finally{
 await context?.close();
 await rm(scratch,{recursive:true,force:true});
 await mkdir(resolve(output,'..'),{recursive:true});
 await writeFile(output,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}
