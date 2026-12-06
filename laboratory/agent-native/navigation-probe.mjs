// Frame-level browser fixture for UI-TRANS-01. Uses the pinned package and existing product fixture.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile,realpath} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {performance} from 'node:perf_hooks';

const runtime=resolve(process.argv[2]??'.');
const extension=resolve(runtime,'dist/click2cloud');
const {chromium}=createRequire(resolve(runtime,'package.json'))('playwright-core');
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css',
 '.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=createServer(async(request,response)=>{
 try{
  const pathname=new URL(request.url,'http://127.0.0.1').pathname;
  const base=pathname.startsWith('/tests/')?runtime:extension;
  const file=await realpath(resolve(base,'.'+pathname));
  if(!file.startsWith(base+sep))return response.writeHead(404).end();
  response.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));
 }catch{response.writeHead(404).end();}
});
const events=[];
const result={testId:'UI-TRANS-01',tier:'HTTP fixture with real packaged Shelf and Chromium',
 viewport:{width:Number(process.env.C2C_NAV_WIDTH??1200),height:800},events,attempts:[]};
const started=performance.now();
let browser;
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',
  headless:true,args:['--no-sandbox','--disable-background-networking']});
 result.browser=browser.version();
 const context=await browser.newContext({viewport:result.viewport,serviceWorkers:'block'});
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await context.addInitScript(()=>{
  const listeners=new Set(),messages=new Set();
  const read=()=>JSON.parse(localStorage.getItem('ui-trans-fixture')??'{}');
  const imports=()=>import('/tests/product-browser-host.mjs');
  window.fixtureDelays={};
  window.fixtureCalls={};
  globalThis.chrome={
   runtime:{id:'fixture',getURL:path=>new URL(path,location.origin).href,
    onMessage:{addListener:fn=>messages.add(fn),removeListener:fn=>messages.delete(fn)},
    async sendMessage(message){
     const key=message.channel==='engine'?message.method:message.channel+':'+message.method;
     window.fixtureCalls[key]=(window.fixtureCalls[key]??0)+1;
     if(window.fixtureDelays[key])await new Promise(resolve=>setTimeout(resolve,window.fixtureDelays[key]));
     if(message.channel==='engine'){
      const {invoke}=await imports();
      return invoke({version:message.version,method:message.method,params:message.params});
     }
     if(message.channel==='screenshot'){
      if(message.method==='read')return {state:'completed',data:{revision:0,rules:[],dedup:true}};
      if(message.method==='destinations')return {state:'completed',data:[]};
     }
     if(message.channel==='queue-history-scan')return {ok:true,records:[]};
     if(message.channel==='redown-basic-v1')return {ok:true,value:{ready:false,connected:false,reason:'AUTH_REQUIRED'}};
     if(message.channel==='redown-local-downloads')return {ok:true,data:{rows:[],total:0,page:1,pages:1}};
     return null;
    }},
   storage:{local:{async get(keys){
    const data=read();
    return Object.fromEntries([keys].flat().map(key=>[key,data[key]]));
   },async set(values){
    const before=read();
    localStorage.setItem('ui-trans-fixture',JSON.stringify({...before,...values}));
    const changes=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{oldValue:before[key],newValue:value}]));
    for(const listener of listeners)listener(changes,'local');
   }},onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)}},
   commands:{getAll:async()=>[{name:'screenshot.capture.alt-q',shortcut:'Alt+Q'},
    {name:'screenshot.capture.ctrl-shift-y',shortcut:'Ctrl+Shift+Y'}]},windows:{getCurrent:async()=>({id:1})}
  };
 });
 const page=await context.newPage();
 page.setDefaultTimeout(10_000);
 page.on('pageerror',error=>events.push({kind:'pageerror',message:error.message}));
 await page.goto(origin+'/extension/app.html?fixturePerformance=1');
 result.build=await page.evaluate(async()=> (await import('/src/build-info.mjs')).BUILD_INFO);
 const headings={remotes:'All Your Clouds One Place',screenshot:'Screenshots',settings:'Settings',history:'History',downloads:'Downloads',queue:'Queue'};
 const click=async view=>{
  const target=page.locator('header [data-view="'+view+'"]');
  if(!(await target.isVisible())) await page.locator('#header-more').click();
  await target.click();
 };
 const ready=view=>page.waitForFunction(text=>document.querySelector('#main > section h1')?.textContent.replace(/\s+/g,' ').trim()===text,headings[view]);
 await page.evaluate(()=>chrome.storage.local.set({shelfNavigationPlacementV1:{settings:'main',history:'main'}}));
 await click('settings');
 await ready('settings');
 await page.locator('#appearance').selectOption('onyx-arcade');
 await page.waitForFunction(()=>document.documentElement.dataset.aestheticVariant==='onyx-arcade');
 await page.evaluate(async()=>{
  await document.fonts.ready;
  let frameId=0,frames=[];
  window.takeFrame=()=>{
   const sections=[...document.querySelectorAll('#main > section')].filter(node=>{
    const box=node.getBoundingClientRect(),style=getComputedStyle(node);
    return box.width>0&&box.height>0&&box.bottom>0&&box.top<innerHeight&&style.visibility==='visible'&&style.opacity!=='0';
   });
   return {t:Math.round(performance.now()),view:document.querySelector('#shell').dataset.view,
    active:[...document.querySelectorAll('header [aria-current="page"]')].map(el=>el.dataset.view),
    theme:document.documentElement.dataset.aestheticVariant,fonts:document.fonts.status,
    headings:sections.map(node=>node.querySelector('h1')?.textContent.replace(/\s+/g,' ').trim()??null),
    sections:sections.map(node=>node.className),
    style:sections.map(node=>{
     const style=getComputedStyle(node.querySelector('h1')??node);
     return [style.fontFamily,style.fontSize,style.fontWeight,style.color];
    })};
  };
  function loop(){frames.push(window.takeFrame());frameId=requestAnimationFrame(loop);}
  window.startFrames=()=>{frames=[];frameId=requestAnimationFrame(loop);};
  window.endFrames=()=>{cancelAnimationFrame(frameId);return frames;};
 });
 async function sampled(id,from,to,trigger){
  await click(from);
  await ready(from);
  await page.evaluate(()=>window.startFrames());
  await trigger();
  await ready(to);
  await page.evaluate(async()=>{
   for(let i=0;i<8;i++)await new Promise(requestAnimationFrame);
  });
  const frames=await page.evaluate(()=>window.endFrames());
  const final=frames.at(-1);
  assert(final,id+' recorded frames');
  assert.deepEqual(final.headings,[headings[to]],id+' final heading');
  assert.equal(final.view,to,id+' final view');
  const targetFrames=frames.filter(frame=>frame.view===to);
  assert(targetFrames.length,id+' observed target frames');
  const firstIncoming=targetFrames.findIndex(frame=>frame.headings.includes(headings[to]));
  assert(firstIncoming>=0,id+' first incoming frame');
  const after=targetFrames.slice(firstIncoming);
  const steadyStyle=JSON.stringify(final.style);
  const overlap=after.filter(frame=>frame.headings.some(heading=>heading!==headings[to]));
  const sampledLate=after.filter(frame=>!frame.headings.includes(headings[to]));
  const typography=after.filter(frame=>frame.headings.length===1&&JSON.stringify(frame.style)!==steadyStyle);
  const retained=targetFrames.slice(0,firstIncoming).filter(frame=>frame.headings.includes(headings[from]));
  const wrongCurrent=targetFrames.filter(frame=>frame.active.length!==1||frame.active[0]!==to);
  result.attempts.push({id,from,to,retainedBeforeIncoming:retained.length,
   overlapAfterIncoming:overlap.length,replacedAfterIncoming:sampledLate.length,
   styleDeltaAfterIncoming:typography.length,wrongCurrent:wrongCurrent.length,frames});
  return {overlap,typography,retained};
 }
 for(const [from,to] of [['remotes','screenshot'],['screenshot','remotes'],['remotes','settings'],
  ['settings','screenshot'],['screenshot','history'],['history','downloads'],['downloads','queue']]){
  await sampled('ordinary:'+from+'->'+to,from,to,()=>click(to));
 }
 await page.evaluate(()=>{window.fixtureDelays['screenshot:read']=140;window.fixtureDelays['screenshot:destinations']=180;});
 for(const [from,to] of [['remotes','screenshot'],['screenshot','remotes']]){
  await sampled('rapid:'+from+'->'+to,from,to,()=>page.evaluate(async({from,to})=>{
   for(const name of [to,from,to,from,to]){
    document.querySelector('header [data-view="'+name+'"]').click();
    await new Promise(requestAnimationFrame);
   }
  },{from,to}));
 }
 await page.evaluate(()=>{window.fixtureDelays.inspectBackupRoots=180;});
 await sampled('delayed-settings','remotes','settings',()=>click('settings'));
 // Start a slow visit A, then leave and complete a fast visit B. An obsolete A must not replace B.
 await click('remotes');
 await ready('remotes');
 const before=await page.evaluate(()=>{
  window.fixtureDelays.inspectBackupRoots=550;
  return window.fixtureCalls.inspectBackupRoots??0;
 });
 await click('settings');
 await page.waitForFunction(before=>(window.fixtureCalls.inspectBackupRoots??0)>before,before);
 await click('screenshot');
 await ready('screenshot');
 await page.evaluate(()=>{window.fixtureDelays.inspectBackupRoots=0;});
 await click('settings');
 await ready('settings');
 const secondVisit=await page.locator('#appearance').elementHandle();
 const secondVisitAt=await page.evaluate(()=>performance.now());
 // Let the deliberately delayed first visit settle. Use DOM identity, independent of identical text.
 await page.waitForTimeout(580);
 result.sameViewReentry={secondVisitAtMs:Math.round(secondVisitAt),
  replacedAfterLatestVisit:!await secondVisit.evaluate(node=>node.isConnected)};
 const control=await sampled('negative-control:outgoing-and-font','remotes','screenshot',async()=>{
  await page.evaluate(()=>{
   const outgoing=document.querySelector('#main > section').cloneNode(true);
   document.querySelector('header [data-view="screenshot"]').click();
   const main=document.querySelector('#main'),h1=main.querySelector('h1');
   Object.assign(outgoing.style,{position:'fixed',top:'80px',left:'0px',width:'420px',zIndex:1000,pointerEvents:'none'});
   main.append(outgoing);
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    outgoing.remove();
    h1.style.fontFamily='monospace';
    requestAnimationFrame(()=>requestAnimationFrame(()=>h1.style.removeProperty('font-family')));
   }));
  });
 });
 assert(control.overlap.length,'oracle detects an outgoing section alongside incoming content');
 assert(control.typography.length,'oracle detects a transient heading font change');
 result.status='PASS';
}catch(error){
 result.status='FAIL';
 result.error={name:error.name,message:error.message};
 process.exitCode=1;
}finally{
 result.elapsedMs=Math.round(performance.now()-started);
 if(browser)await browser.close();
 server.close();
 console.log(JSON.stringify(result));
}
