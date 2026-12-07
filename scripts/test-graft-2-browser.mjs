// Test the exact packaged Shelf with disposable receipts. The HTTP mode uses the existing provider fixture.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {extname,join,resolve,sep} from 'node:path';
import {chromium} from 'playwright-core';

const installed=process.env.C2C_GRAFT_INSTALLED==='1';
const baseline=process.env.C2C_GRAFT_BASELINE==='1';
const extension=resolve(process.env.C2C_GRAFT_PACKAGE??'dist/click2cloud');
const out=resolve(process.env.C2C_GRAFT_EVIDENCE??'work/graft-2/browser');
const profile=await mkdtemp(join(tmpdir(),'graft-2-'));
let url='chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html';
const evidence={baseline,installed,checks:{},errors:[]};
await mkdir(out,{recursive:true});
let context,server;
try{
 if(!installed){
  const types={'.json':'application/json','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf'};
  server=createServer(async(request,response)=>{
   try{
    const pathname=new URL(request.url,'http://fixture').pathname;
    const root=pathname.startsWith('/tests/')?resolve('.'):extension;
    const file=resolve(root,'.'+pathname);
    if(!file.startsWith(root+sep))return response.writeHead(404).end();
    let bytes=await readFile(file);
    if(!baseline&&pathname==='/extension/console-save-notice.js'){
     // Supply the Shelf address in the HTTP fixture while retaining its real renderer.
     const originCheck="location.protocol === 'chrome-extension:' && location.pathname === '/extension/app.html'";
     assert(bytes.includes(originCheck));
     bytes=Buffer.from(bytes.toString().replace(originCheck,"location.pathname === '/extension/app.html'"));
    }
    response.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream'}).end(bytes);
   }catch{response.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  url=`http://127.0.0.1:${server.address().port}/extension/app.html?fixturePerformance=1`;
 }
 context=await chromium.launchPersistentContext(profile,{
  executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:true,
  ignoreDefaultArgs:['--disable-extensions'],viewport:{width:500,height:680},
  args:installed?['--no-sandbox','--enable-unsafe-extension-debugging',`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]:['--no-sandbox']
 });
 evidence.browser=context.browser().version();
 if(!installed)await context.addInitScript(()=>{
  const listeners=new Set(),messages=new Set();
  const attachShadow=Element.prototype.attachShadow;
  Element.prototype.attachShadow=function(options){
   const root=attachShadow.call(this,options);
   if(this.hasAttribute('data-redown-success-host'))globalThis.fixtureSaveShadow=root;
   return root;
  };
  const read=()=>JSON.parse(localStorage.getItem('graft-browser-preferences')??'{}');
  globalThis.chrome={
   runtime:{id:'graft-fixture',getURL:path=>new URL(path,location.origin).href,
    onMessage:{addListener:fn=>messages.add(fn),removeListener:fn=>messages.delete(fn)},
    async sendMessage(message){
     if(message.channel==='redown-console-save')return message.claim===true&&message.windowId===1;
     if(message.channel==='queue-history-scan')return {ok:true,records:[]};
     if(message.channel==='redown-basic-v1'){
      if(message.op==='history.get'&&message.input.id==='graft-basic')
       return {ok:false,error:{code:'AUTH_ACCOUNT_CHANGED',message:'Saved account differs.'}};
      if(globalThis.fixtureStillOpen&&message.op==='auth.connect')return {ok:false,error:{code:'AUTH_CONNECTING',
       message:'Chrome still owns the previous sign-in window.',nextAction:'Close the previous sign-in window, then press Connect again.'}};
      return {ok:true,value:{ready:false,connected:false,reason:'AUTH_REQUIRED'}};
     }
     if(message.channel==='redown-local-downloads')return {ok:true,data:{rows:[],total:0,page:1,pages:1}};
     if(message.channel==='engine'){
      const {invoke}=await import('/tests/product-browser-host.mjs');
      return invoke({version:message.version,method:message.method,params:message.params});
     }
     return null;
    }},
   storage:{local:{async get(keys){
    if(globalThis.fixtureVisualReadFailed&&keys==='aestheticVisualFeedbackV1')throw Error('Fixture preference read unavailable');
    const data=read();
    return Object.fromEntries([keys].flat().map(key=>[key,data[key]]));
   },
    async set(values){const before=read();localStorage.setItem('graft-browser-preferences',JSON.stringify({...before,...values}));
     const changes=Object.fromEntries(Object.entries(values).filter(([key,value])=>JSON.stringify(before[key])!==JSON.stringify(value))
      .map(([key,value])=>[key,{oldValue:before[key],newValue:value}]));
     for(const listener of listeners)listener(changes,'local');
    }},onChanged:{addListener:fn=>listeners.add(fn),removeListener:fn=>listeners.delete(fn)}},
   tabs:{getCurrent:async()=>undefined},windows:{getCurrent:async()=>({id:1})},commands:{getAll:async()=>[]}
  };
  globalThis.fixtureNotify=message=>messages.forEach(fn=>fn(message,{id:'graft-fixture'},()=>{}));
  globalThis.fixtureVisualReadFailed=new URLSearchParams(location.search).has('failedVisualRead');
 });
 const page=await context.newPage();
 page.on('pageerror',error=>evidence.errors.push(error.message));
 const stillRequests=[];
 page.on('request',request=>{
  if(/\/artwork\/(reconect(?:-static)?\.png|places-between-(?:cloudflare|google|dropbox|onedrive)\.svg)$/.test(request.url()))stillRequests.push(request.url());
 });
 page.setDefaultTimeout(10_000);
 await page.goto(url);
 evidence.build=await page.evaluate(async()=> (await import('/src/build-info.mjs')).BUILD_INFO);
 await page.evaluate(async()=>{
  const {createHistoryStore}=await import('/src/queue/store.mjs');
  const store=createHistoryStore();
  const now=Date.now();
  await store.reconcile(Array.from({length:83},(_,i)=>({
   schemaVersion:1,recordId:'graft-browser-'+i,sourceRecordId:'graft-browser-'+i,provider:'cloudflare',kind:'save',
   sortAt:now-i,terminalAt:now-i,requestedAt:now-i,updatedAt:now-i,status:'verified',terminal:true,
   filename:i%3===0?'cat '+i+'.png':'file '+i+'.png',hostUrl:i%2===0?'https://www.example.test/page':'https://cat.invalid/page',
   destination:{account:'fixture',connection:'fixture',bucket:'fixture',key:'file-'+i+'.png'},etag:'fixture',bytes:4
  })));
  await store.close();
  await chrome.storage.local.set({shelfNavigationPlacementV1:{history:'main',settings:'main'}});
 });
 const visit=async name=>{
  const button=page.locator(`header [data-view=${name}]`);
  if(!await button.isVisible())await page.locator('#header-more').click();
  await button.click();
 };
 await visit('settings');
 if(baseline)await page.locator('#appearance').selectOption('onyx-arcade');
 await page.waitForFunction(()=>document.documentElement.dataset.aestheticVariant==='onyx-arcade');
 const master=page.locator('input[name=notificationMaster]');
 evidence.checks.notificationMasterCount=await master.count();
 assert.equal(evidence.checks.notificationMasterCount,baseline?0:1);
 if(!baseline&&!installed){
  const key='aestheticVisualFeedbackV1',firstCloud='redownFirstCloudTutorialV1',welcome='redownWelcomePendingV1';
  const save=async()=>{
   await page.getByRole('button',{name:'Save visual feedback'}).click();
   await page.locator('.card [role=status]').filter({hasText:/^Saved\.$/}).waitFor();
  };
  const read=key=>page.evaluate(async key=>(await chrome.storage.local.get(key))[key],key);
  const set=values=>page.evaluate(values=>chrome.storage.local.set(values),values);
  const send=message=>page.evaluate(message=>fixtureNotify(message),message);
  const action=page.locator('#action-feedback');
  const authorize=(id,provider='google')=>send({channel:'redown-basic-attempt',
   attempt:{id,provider,state:'FAILED',code:'AUTH_REQUIRED',message:'Authorization required. Approve this provider, then retry.'}});
  await page.locator('input[name=projectile]').uncheck();
  await save();
  assert.equal(Object.hasOwn(await read(key),'debugPopups'),false);
  await page.locator('select[name=debugPopupChoice]').selectOption('true');
  await save();
  assert.equal((await read(key)).debugPopups,true);
  await authorize('live-before-off');
  await action.locator('.attention-title').getByText('Authorize to Save!').waitFor();
  await master.uncheck();
  await save();
  await action.waitFor({state:'hidden'});
  await authorize('suppressed-auth');
  await set({[welcome]:true,[firstCloud]:{state:'pending',provider:'google'}});
  await page.waitForFunction(async ({welcome,firstCloud})=>{
   const data=await chrome.storage.local.get([welcome,firstCloud]);
   return data[welcome]===false&&data[firstCloud]?.state==='dismissed';
  },{welcome,firstCloud});
  assert.equal(await page.locator('[data-welcome-live],[data-first-cloud-live]').count(),0);
  assert(await action.isHidden());
  await page.locator('button[data-preview=screenshot-capture]').click();
  await action.getByText('Sample · Screenshot Captured.',{exact:true}).waitFor();
  const {quotes}=JSON.parse(await readFile(join(extension,'extension/screenshot-quotes.json'),'utf8'));
  assert(quotes.includes(await action.locator('.capture-quote').textContent()),'preview quote belongs to the packaged pool');
  assert.equal(await read(welcome),false);
  assert.deepEqual(await read(firstCloud),{state:'dismissed'});
  await action.locator('button').click();
  const sampleState=await read(key);
  for(let cycle=0;cycle<8;cycle++){
   await page.locator('button[data-preview=welcome]').click();
   await page.locator('[data-notification-sample]').waitFor({state:'attached'});
   assert.equal(await page.locator('[data-notification-sample]').count(),1);
   await page.locator('button[data-preview=screenshot-capture]').click();
   await action.getByText('Sample · Screenshot Captured.',{exact:true}).waitFor();
   assert.equal(await page.locator('[data-notification-sample]').count(),1);
   await action.locator('button').click();
   assert.equal(await page.locator('[data-notification-sample]').count(),0);
  }
  assert.deepEqual(await read(key),sampleState);
  assert.equal(await read(welcome),false);
  assert.deepEqual(await read(firstCloud),{state:'dismissed'});
  evidence.checks.sampleCycles=8;
  await master.check();
  await page.locator('input[name=authorizeToSave]').uncheck();
  await save();
  await authorize('category-off','dropbox');
  assert(await action.isHidden());
  await page.locator('input[name=authorizeToSave]').check();
  await page.locator('select[name=debugPopupChoice]').selectOption('false');
  await save();
  await authorize('suppressed-auth');
  assert(await action.isHidden());
  for(const provider of ['google','dropbox','onedrive']){
   await authorize('enabled-'+provider,provider);
   await action.getByText('Authorize to Save!',{exact:true}).waitFor();
   await action.locator('button').press('Enter');
   await action.waitFor({state:'hidden'});
  }
  await send({channel:'remote-result',result:{kind:'save',state:'failed',operationId:'cloudflare-auth',code:'AUTH_REQUIRED'}});
  await action.getByText('Authorize to Save!',{exact:true}).waitFor();
  await action.locator('button').press('Enter');
  await action.waitFor({state:'hidden'});
  await send({channel:'screenshot-result',operationId:'fresh-screenshot',state:'uploading',total:1});
  await action.getByText('Screenshot Captured.',{exact:true}).waitFor();
  await page.locator('input[name=screenshotCaptured]').uncheck();
  await save();
  await action.waitFor({state:'hidden'});
  await set({[firstCloud]:{state:'pending',provider:'cloudflare'}});
  assert.equal(await page.locator('[data-first-cloud-live]').count(),0);
  await page.reload();
  await visit('settings');
  assert.equal(await page.locator('[data-first-cloud-live]').count(),0);
  await set({[welcome]:true,[firstCloud]:{state:'pending',provider:'onedrive'}});
  await page.locator('[data-welcome-live]').waitFor({state:'attached'});
  const firstCloudNotice=page.locator('[data-first-cloud-live]');
  await firstCloudNotice.waitFor();
  const originalVisual=await read(key);
  const geometry=[];
  for(const color of ['light','dark'])for(const width of [320,500]){
   await page.setViewportSize({width,height:680});
   await page.evaluate(color=>document.documentElement.dataset.theme=color,color);
   for(const size of ['small','standard','large'])for(const position of ['center','bottom-right']){
   await set({[key]:{...originalVisual,notificationSize:size,notificationPosition:position,screenshotCaptured:true}});
   await page.waitForFunction(({size,position})=>document.documentElement.dataset.redownNoticeSize===size&&document.documentElement.dataset.redownNoticePosition===position,{size,position});
   const before=await firstCloudNotice.boundingBox();
   assert(before,'First Cloud visible before capture');
   const token=['footprint',color,width,size,position].join('-');
   await send({channel:'screenshot-result',operationId:'capture-'+token,state:'uploading',total:1});
   await action.getByText('Screenshot Captured.',{exact:true}).waitFor();
   const capture=await action.boundingBox();
   for(const field of ['x','y','width','height'])assert(Math.abs(before[field]-capture[field])<=1,'shared First Cloud/capture '+field+' '+size+' '+position);
   assert.equal(await firstCloudNotice.evaluate(el=>getComputedStyle(el).visibility),'hidden');
   assert.deepEqual(await read(firstCloud),{state:'pending',provider:'onedrive'});
   await action.locator('button').click();
   await firstCloudNotice.waitFor();
   await send({channel:'redown-console-save',id:token,token,surface:'shelf',windowId:1,provider:'local',
    deliverBy:Date.now()+5000,style:'cloud',size,position});
   const success=page.locator('[data-redown-success-host]');await success.waitFor();
   const bounds=await success.boundingBox();
   for(const field of ['x','y','width','height'])assert(Math.abs(before[field]-bounds[field])<=1,'shared First Cloud/Success '+field+' '+token);
   assert(bounds.x>=0&&bounds.x+bounds.width<=width&&bounds.y>=0&&bounds.y+bounds.height<=680,token);
   assert(await success.evaluate(host=>{
    const button=window.fixtureSaveShadow.querySelector('button'),r=button.getBoundingClientRect();
    return r.width>=28&&r.height>=28&&window.fixtureSaveShadow.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===button;
   }),token);
   assert.equal(await firstCloudNotice.evaluate(el=>getComputedStyle(el).visibility),'hidden');
   await page.evaluate(()=>window.fixtureSaveShadow.querySelector('button').click());
   await success.waitFor({state:'detached'});
   await firstCloudNotice.waitFor();
   geometry.push({color,width,size,position,bounds});
   }
  }
  await set({[key]:originalVisual});
  evidence.checks.firstCloudFootprint=geometry;
  await page.locator('input[name=welcome]').uncheck();
  await page.locator('input[name=firstCloud]').uncheck();
  await save();
  await page.locator('[data-welcome-live],[data-first-cloud-live]').waitFor({state:'detached'});
  await page.reload();
  await visit('settings');
  assert.equal(await page.locator('select[name=debugPopupChoice]').inputValue(),'false');
  assert.deepEqual(await read(firstCloud),{state:'dismissed'});
  await page.evaluate(()=>{window.fixtureStillOpen=true;});
  const connect=page.locator('.remote-provider[data-provider=google] [data-connect]');
  const footer=page.locator('#footer-notice');
  await visit('remotes');
  await connect.click();
  await footer.getByText('Still Open!',{exact:true}).waitFor();
  await visit('settings');
  await page.locator('input[name=stillOpen]').uncheck();
  await save();
  await visit('remotes');
  await connect.click();
  await page.locator('.remote-provider[data-provider=google] [data-feedback][data-code=AUTH_CONNECTING]').waitFor({state:'attached'});
  assert(await footer.isHidden());
  await visit('settings');
  await page.locator('input[name=welcome]').check();
  await save();
  await visit('remotes');
  const welcomeDialog=page.locator('#true-remote-welcome');
  const remotesButton=page.locator('header [data-view=remotes]');
  await remotesButton.focus();
  await send({channel:'cloudflare-welcome',accountId:'fixture-welcome',sessionId:'fixture-session',windowId:1});
  await welcomeDialog.waitFor();
  assert.equal(await welcomeDialog.evaluate(dialog=>dialog.matches(':modal')),false);
  assert.equal(await remotesButton.evaluate(button=>button===document.activeElement),true);
  await visit('settings');
  await welcomeDialog.waitFor({state:'detached'});
  await master.uncheck();
  await save();
  await visit('remotes');
  await send({channel:'cloudflare-welcome',accountId:'fixture-welcome-off',sessionId:'fixture-session',windowId:1});
  assert.equal(await welcomeDialog.count(),0);
  await visit('settings');
  await master.check();
  await save();
  evidence.checks.optionalWelcome='Visible nonmodal Welcome preserves focus and navigation. Committed master OFF suppresses a fresh occurrence.';
  await page.locator('select[name=debugPopupChoice]').selectOption('true');
  await save();
  const shelfDiagnostic={channel:'shelf-history-feedback',windowId:1,code:'SHELF_CLOSE_UNAVAILABLE'};
  await send(shelfDiagnostic);
  await action.getByText('Use the Shelf close button in this version of Chrome.').waitFor();
  await page.locator('select[name=debugPopupChoice]').selectOption('false');
  await save();
  await action.waitFor({state:'hidden'});
  await send(shelfDiagnostic);
  assert(await action.isHidden());
  evidence.checks.shelfDiagnostic='Plain technical feedback renders with Debug ON and is withdrawn on committed Debug OFF.';
  evidence.checks.shelfNotifications='Saved inheritance and explicit ON/OFF; active dismissal, deduplication, provider authorization, screenshot opt-out, one-shots and isolated sample';
 }
 await visit('history');
 await page.getByText('83 results',{exact:true}).waitFor();
 const readPager=()=>page.locator('.queue-pager').evaluate(form=>({
  visible:!form.hidden&&Number(getComputedStyle(form.parentElement).opacity??1)>0,
  pointer:getComputedStyle(form).pointerEvents,
  dock:form.parentElement.id,
  page:form.querySelector('input').valueAsNumber,
  total:form.querySelector('[data-pages]').textContent.trim(),
  printedTotal:getComputedStyle(form.querySelector('[data-pages]'),'::after').content,
 }));
 if(baseline)await page.waitForFunction(()=>getComputedStyle(document.querySelector('#history-pagination-dock')).opacity==='0');
 evidence.checks.pager=await readPager();
 await page.screenshot({path:join(out,'history-83.png')});
 assert.equal(evidence.checks.pager.total,'/ 4');
 assert.equal(evidence.checks.pager.visible,!baseline);
 if(!baseline){
  assert.equal(evidence.checks.pager.printedTotal.replaceAll('"','').replace(/\s+/g,' ').trim(),'OF 4');
  const pager=page.locator('.queue-pager');
  const next=page.getByRole('button',{name:'Next page',exact:true});
  const manage=page.locator('#manage');
  for(const width of [320,440,560,850]){
   await page.setViewportSize({width,height:680});
   await manage.hover();
   assert(await pager.isVisible());
   assert(await next.evaluate(button=>{
    const {left,right,top,bottom}=button.getBoundingClientRect();
    return document.elementFromPoint((left+right)/2,(top+bottom)/2)===button;
   }));
   await manage.focus();
   assert(await pager.isVisible());
  }
  await page.setViewportSize({width:500,height:680});
  const ids=[];
  for(const expected of [25,25,25,8]){
   const rows=await page.locator('[data-record-id]').evaluateAll(cards=>cards.map(card=>card.dataset.recordId));
   assert.equal(rows.length,expected);ids.push(...rows);
   if(expected!==8){
    await next.click();
    await page.waitForFunction(first=>document.querySelector('[data-record-id]')?.dataset.recordId!==first,rows[0]);
   }
  }
  assert.equal(new Set(ids).size,83);
  await page.getByRole('button',{name:'Previous page',exact:true}).press('Enter');
  await page.waitForFunction(()=>document.querySelector('.queue-pager input').valueAsNumber===3);
  await pager.getByRole('spinbutton').fill('1');
  await pager.getByRole('spinbutton').press('Enter');
  await page.waitForFunction(()=>document.querySelector('[data-record-id]')?.dataset.recordId==='graft-browser-0');
  evidence.checks.paginationSizes=[25,25,25,8];
 }
 const query=page.locator('[data-history-find]');
 await query.fill('cat');
 await page.getByText(baseline?'55 results':'28 results',{exact:true}).waitFor();
 evidence.checks.filenameMatches=await page.locator('[data-history-notice]').textContent();
 if(!baseline){
  await query.fill('cat site:EXAMPLE.TEST');
  await page.getByText('14 results',{exact:true}).waitFor();
  await query.fill('site:');
  await page.getByText(/Enter one site:/).waitFor();
  assert.equal(await page.locator('[data-record-id]').count(),0);
  await query.fill('site:example.test');
  await page.getByText('42 results',{exact:true}).waitFor();
  await query.fill('');
  await page.getByText('83 results',{exact:true}).waitFor();
  await visit('settings');
  const modes=['light','dark'];
  for(const mode of modes){
   await page.locator('#setting-theme').selectOption(mode);
   await page.waitForFunction(mode=>document.documentElement.dataset.theme===mode,mode);
   await visit('history');
   await page.getByText('83 results',{exact:true}).waitFor();
   const pager=await readPager();
   assert(pager.visible&&pager.pointer==='auto'&&pager.total==='/ 4',mode);
   await visit('settings');
  }
  await visit('history');
  evidence.checks.pagerOnyxArcadeModes=modes;
 }
 if(process.env.C2C_GRAFT_ARTWORK==='1'){
  await query.fill('');
  await page.getByText('83 results',{exact:true}).waitFor();
  const media=page.locator('[data-record-id]').last().getByText('Media',{exact:true});
  if(!await media.evaluate(node=>node.parentElement.open))await media.click();
  await page.locator('#main').evaluate(node=>node.scrollTop=node.scrollHeight);
  const measure=()=>media.evaluate(summary=>{
   const main=summary.closest('#main'),card=summary.closest('[data-record-id]');
   return {header:card.getBoundingClientRect().top,summary:summary.getBoundingClientRect().top,
    scroll:main.scrollTop,max:main.scrollHeight-main.clientHeight,height:card.getBoundingClientRect().height};
  });
  await media.evaluate(node=>node.focus({preventScroll:true}));
  const before=await measure();
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>!document.querySelector('[data-record-id]:last-of-type details:has(>.history-preview)')?.open);
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  evidence.checks.bottomCollapse={before,after:await measure()};
  await page.screenshot({path:join(out,'collapse.png')});
  if(!baseline){
   assert(Math.abs(evidence.checks.bottomCollapse.after.header-before.header)<=1);
   const main=page.locator('#main');
   const motion=page.locator('[data-motion-scene]');
   const session=await context.newCDPSession(page);
   await session.send('Performance.enable');
   const metrics=async()=>Object.fromEntries((await session.send('Performance.getMetrics')).metrics
    .filter(metric=>['JSHeapUsedSize','Nodes','TaskDuration','LayoutDuration'].includes(metric.name))
    .map(metric=>[metric.name,metric.value]));
   const beforeActivity=await metrics();
   await page.keyboard.press('Space');
   await page.waitForFunction(()=>document.querySelector('[data-record-id]:last-of-type details:has(>.history-preview)')?.open);
   assert(Math.abs((await measure()).header-before.header)<=1);
   const first=page.locator('[data-record-id]').first().getByText('Media',{exact:true});
   await main.evaluate(node=>{node.scrollTop=0;});
   await first.scrollIntoViewIfNeeded();
   await motion.filter({visible:true}).first().waitFor();
   const frame=page.locator('.history-unavailable-scene').first();
   assert.equal(await frame.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(0, 0, 0)');
   const fonts=await page.locator('.history-preview-unavailable').first().evaluate(node=>[
    getComputedStyle(node.querySelector('.history-unavailable-login-title')).fontFamily,
    getComputedStyle(node.querySelector('.history-unavailable-login-subtitle')).fontFamily,
   ]);
   assert(fonts[0].includes('ReDown Rubik Broken Fax'));
   assert(fonts[1].includes('ReDown Geist Pixel'));
   assert.equal(await page.locator('[data-history-records]').evaluate(node=>node.style.paddingBlockEnd),'');
   const firstHeader=()=>first.evaluate(node=>node.closest('[data-record-id]').getBoundingClientRect().top);
   const firstY=await firstHeader();
   await first.click();
   await page.evaluate(()=>new Promise(requestAnimationFrame));
   assert(Math.abs(await firstHeader()-firstY)<=1);
   const {x,y,width,height}=await first.boundingBox();
   await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await session.send('Emulation.setTouchEmulationEnabled',{enabled:false});
   assert(await first.evaluate(node=>node.parentElement.open));
   assert(Math.abs(await firstHeader()-firstY)<=1);
   const middle=page.locator('[data-record-id]').nth(12);
   const following=page.locator('[data-record-id]').nth(13);
   const middleDisclosure=middle.getByText('Media',{exact:true});
   await middleDisclosure.scrollIntoViewIfNeeded();
   const top=locator=>locator.evaluate(node=>node.getBoundingClientRect().top);
   const middleY=await top(middle),followingY=await top(following);
   await middleDisclosure.click();
   await page.evaluate(()=>new Promise(requestAnimationFrame));
   assert(Math.abs(await top(middle)-middleY)<=1);
   assert(await top(following)<followingY);
   await middleDisclosure.click();
   assert(Math.abs(await top(middle)-middleY)<=1);
   await main.evaluate(node=>{node.scrollTop=0;});
   await motion.filter({visible:true}).first().waitFor();
   await page.evaluate(()=>{
    window.motionChanges={added:0,peak:0};
    const measure=()=>{motionChanges.peak=Math.max(motionChanges.peak,document.querySelectorAll('[data-motion-scene]').length);};
    window.motionObserver=new MutationObserver(records=>{
     for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&node.hasAttribute('data-motion-scene'))motionChanges.added++;
     measure();
    });
    motionObserver.observe(document.querySelector('#main'),{childList:true,subtree:true});
    measure();
   });
   await page.mouse.move(250,340);
   for(const delta of [1000,1200,-900,1200,-400])await page.mouse.wheel(0,delta);
   const during=await page.evaluate(()=>({...motionChanges}));
   assert.equal(during.added,0);
   await motion.filter({visible:true}).first().waitFor();
   const scrollCounts=await page.evaluate(()=>{
    motionObserver.disconnect();
    const view=document.querySelector('#main').getBoundingClientRect();
    const nodes=[...document.querySelectorAll('[data-motion-scene]')];
    return {...motionChanges,mounted:nodes.length,contained:nodes.every(node=>{
     const rect=node.parentElement.getBoundingClientRect();
     return Math.min(rect.bottom,view.bottom)>Math.max(rect.top,view.top)&&
      Math.min(rect.right,view.right)>Math.max(rect.left,view.left);
    })};
   });
   assert(scrollCounts.mounted>0&&scrollCounts.peak<=3&&scrollCounts.contained);
   await page.emulateMedia({reducedMotion:'reduce'});
   await motion.first().waitFor({state:'detached'});
   assert.equal(await motion.count(),0);
   assert.equal(await frame.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(0, 0, 0)');
   await page.emulateMedia({reducedMotion:'no-preference'});
   await motion.filter({visible:true}).first().waitFor();
   if(!installed){
    const png=Array.from(await readFile('tests/fixtures/images/picture.png'));
    await page.evaluate(async bytes=>{
     const {createHistoryStore}=await import('/src/queue/store.mjs');
     const store=createHistoryStore(),now=Date.now(),filename='gallery-fixture.png';
     const f=window.productFixture;
     f.setReady('fixture-bucket');
     window.fixtureImageData={[filename]:bytes};
     const base={schemaVersion:1,kind:'save',sortAt:now,terminalAt:now,requestedAt:now,updatedAt:now,status:'verified',terminal:true};
     await store.reconcile([
      {...base,sortAt:now+2,recordId:'graft-gallery',sourceRecordId:'graft-gallery',
       provider:'cloudflare',renamed:true,filename,bytes:bytes.length,etag:'fixture-preview',
       destination:{account:f.target.accountId,connection:f.target.connectionId,bucket:f.target.bucketName,key:filename}},
      {...base,sortAt:now+1,recordId:'graft-basic',sourceRecordId:'graft-basic',sourceApi:'basic:dropbox',
       provider:'dropbox',filename:'wrong-account.png',mime:'image/png',providerObjectId:'fixture-id',bytes:bytes.length,
       destination:{account:'fixture-dropbox',path:'/wrong-account.png'}},
      {...base,recordId:'graft-folder',sourceRecordId:'graft-folder',provider:'cloudflare',kind:'folder-upload',
       filename:'Folder fixture',destination:{account:'other',connection:'other',bucket:'fixture'},
       folderUpload:{total:1,candidates:[{operationId:'fixture-asset',key:'fixture/image.png'}]}}
     ]);
     await store.close();
     fixtureNotify({channel:'queue-history-changed'});
    },png);
    await page.getByText('86 results',{exact:true}).waitFor();
    const card=page.locator('[data-record-id=graft-gallery]');
    const preview=card.locator('.history-preview-frame');
    await preview.scrollIntoViewIfNeeded();
    const thumb=card.locator('.history-thumbnail');
    await thumb.locator('img').waitFor();
    const reads=()=>page.evaluate(()=>window.productFixture.calls.filter(entry=>entry.operation==='readChunk'&&entry.input.key==='gallery-fixture.png').length);
    const initialReads=await reads();
    assert(initialReads>0);
    for(let cycle=0;cycle<3;cycle++){
     await thumb.click();
     const gallery=page.getByRole('dialog',{name:'History image preview'});
     await gallery.waitFor();
     assert.equal(await motion.count(),0);
     await gallery.locator('img').waitFor();
     await gallery.getByRole('button',{name:'Close',exact:true}).click();
     await gallery.waitFor({state:'detached'});
     assert.equal(await motion.count(),0);
    }
    assert.equal(await reads(),initialReads);
    evidence.checks.gallery={cycles:3,initialReads,additionalReads:0};
    const basic=page.locator('[data-record-id=graft-basic]');
    await basic.locator('.history-preview-frame').scrollIntoViewIfNeeded();
    await basic.getByText('Switch to the saved account.',{exact:true}).waitFor();
    assert.equal(await basic.getByText(/Log in to/).count(),0);
    const folder=page.locator('[data-record-id=graft-folder]');
    const folderSummary=folder.getByText('Media',{exact:true});
    await folderSummary.scrollIntoViewIfNeeded();
    const folderY=await top(folder);
    await folderSummary.press('Enter');
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    assert(Math.abs(await top(folder)-folderY)<=1);
    evidence.checks.disclosures='First and middle Media, bottom keyboard, first touch, Basic wrong-account guidance and folder representative';
    await page.route('**/places-between-cloudflare-motion.svg',route=>route.abort());
    const failure=page.waitForEvent('requestfailed',request=>request.url().endsWith('/places-between-cloudflare-motion.svg'));
    await main.evaluate(node=>node.scrollTop=2000);
    await failure;
    await motion.first().waitFor({state:'detached'});
    assert.equal(await motion.count(),0);
    await page.unroute('**/places-between-cloudflare-motion.svg');
    await main.evaluate(node=>node.scrollTop=4000);
    await motion.filter({visible:true}).first().waitFor();
    evidence.checks.motionLoadFailure='Black after failed image request, visible motion recovered on later viewport entry';
   }
   evidence.checks.artwork={during,scrollCounts,beforeActivity,afterActivity:await metrics(),fonts};
   assert.deepEqual(stillRequests,[]);
   await visit('settings');
   assert.equal(await motion.count(),0);
  }
 }
 if(!baseline&&!installed){
  await page.evaluate(()=>{
   const key='graft-browser-preferences',data=JSON.parse(localStorage.getItem(key));
   localStorage.setItem(key,JSON.stringify({...data,aestheticVisualFeedbackV1:{notificationMaster:false,debugPopups:true},
    redownWelcomePendingV1:true,redownFirstCloudTutorialV1:{state:'pending',provider:'google'}}));
  });
  await page.goto(url+'&failedVisualRead=1');
  await visit('settings');
  const retry=page.getByRole('button',{name:'Retry loading preferences'});
  await retry.waitFor();
  assert.equal(await page.locator('[data-welcome-live],[data-first-cloud-live]').count(),0);
  assert.equal(await page.evaluate(async()=> (await chrome.storage.local.get('redownWelcomePendingV1')).redownWelcomePendingV1),true);
  assert.equal(await page.evaluate(async()=> (await chrome.storage.local.get('redownFirstCloudTutorialV1')).redownFirstCloudTutorialV1.state),'pending');
  await page.evaluate(()=>{window.fixtureVisualReadFailed=false;});
  await retry.click();
  await retry.waitFor({state:'hidden'});
  await page.waitForFunction(async()=>{
   const keys=['redownWelcomePendingV1','redownFirstCloudTutorialV1'];
   const values=await chrome.storage.local.get(keys);
   return values[keys[0]]===false&&values[keys[1]]?.state==='dismissed';
  });
  assert.equal(await page.locator('[data-welcome-live],[data-first-cloud-live]').count(),0);
  evidence.checks.coldPreferences='Failed cold read left One-shot state untouched and mounted no popup; Settings retry confirmed saved OFF and retired both occurrences';
 }
 evidence.checks.stillRequests=stillRequests;
 assert.deepEqual(evidence.errors,[]);
 evidence.result='PASS';
}catch(error){evidence.result='FAIL';evidence.failure=String(error.stack);throw error;}
finally{
 await writeFile(join(out,'results.json'),JSON.stringify(evidence,null,2)+'\n');
 await context?.close();
 if(server)await new Promise(resolve=>server.close(resolve));
 await rm(profile,{recursive:true,force:true});
}
