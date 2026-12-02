import assert from 'node:assert/strict';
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
const scratch=await mkdtemp(join(tmpdir(),'redown-3343-shelf-'));
const unpacked=join(scratch,'unpacked');
let context;
const report={status:'FAIL',build:BUILD_INFO,checks:[]};
const defaultTabs=['Files','Remotes','Queue','Screenshots','History'];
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
 const fresh=await tabs(shelf);
 assert.deepEqual(fresh,{main:defaultTabs,more:['Settings'],unique:6,rows:true,fits:true});
 for(const view of ['explorer','remotes','queue','screenshot','history','settings']){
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
 await wait(async()=> (await tabs(shelf)).main.length===6,'all six registered views in Main');
 const beforeResize=await shelf.evaluate(async()=>(await chrome.storage.local.get('shelfNavigationPlacementV1')).shelfNavigationPlacementV1);
 const widths=[];
 for(const width of [380,320,205,155,320,480]){
  await resized(shelf,width);
  await delay(100);
  const actual=await tabs(shelf);
  assert(actual.fits&&actual.rows&&actual.unique===6);
  assert.deepEqual(actual.main, [...defaultTabs,'Settings'].slice(0,actual.main.length));
  assert.deepEqual(actual.more,[...defaultTabs,'Settings'].slice(actual.main.length));
  if(width===320)assert(actual.main.length>=5);
  if(width===155)assert(actual.more.length>=2);
  widths.push({width,...actual});
 }
 assert.deepEqual(await shelf.evaluate(async()=>(await chrome.storage.local.get('shelfNavigationPlacementV1')).shelfNavigationPlacementV1),beforeResize);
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
 report.checks.push({status:'PASS',gate:'genuine Shelf navigation and independent local settings',widths,independentLocalMedia:true,focusRestored:true,themeSwitch:true});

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
  await shelf.evaluate(async()=>chrome.storage.local.set({shelfNavigationPlacementV1:{
   explorer:'main',remotes:'main',queue:'main',history:'more',screenshot:'more',settings:'more',
   order:['explorer','remotes','queue','history','screenshot','settings']
  }}));
  const saved=await call(shelf,'setGalleryLoadingVisual',{expectedRevision:0,mode:'media',media});
  assert.equal(saved.state,'completed');
  await context.close();
  await rm(unpacked,{recursive:true});await cp(packaged,unpacked,{recursive:true});
  shelf=await start(unpacked,'upgrade',{reload:true});
  assert.deepEqual((await tabs(shelf)).main,defaultTabs);
  const result=await call(shelf,'getGalleryLoadingVisual',{includeMedia:true});
  assert.equal(result.data.revision,1);assert.equal(result.data.media.base64,png);
  assert.equal((await call(shelf,'getGalleryLoadingVisual',{context:'history'})).data.mode,'harmonic');
  report.checks.push({status:'PASS',gate:'same-profile upgrade preserves Gallery bytes, revision and new navigation default'});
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
