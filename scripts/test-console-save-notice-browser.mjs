// The packaged console renderer runs in Chromium with simulated extension messages.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {IDBFactory} from 'fake-indexeddb';
import {createLocalSaveDownloads} from '../src/chrome/local-save-downloads.mjs';
import {createClosedShelfSaveNotice} from '../src/chrome/save-notice.mjs';
import {createVisualFeedbackPreference} from '../src/aesthetic/visual-feedback.mjs';

const script=await readFile('dist/click2cloud/extension/console-save-notice.js');
const art=await readFile('dist/click2cloud/extension/icons/redown-console-r.png');
const cloudArt=await readFile('dist/click2cloud/extension/icons/success-cloud-mascot.png');
const uploadArt=await readFile('dist/click2cloud/extension/icons/wow.png');
const storageFull=await readFile('dist/click2cloud/extension/storage-full-notification.mjs');
const storageFullArt=await readFile('dist/click2cloud/extension/icons/storage-full.png');
const baseline=process.env.C2C_BASELINE_BUILD&&await readFile(join(process.env.C2C_BASELINE_BUILD,'extension/console-save-notice.js'));
const server=createServer((request,response)=>{
  if(request.url==='/extension/console-save-notice.js'){
    response.writeHead(200,{'Content-Type':'text/javascript'}).end(script);
  }else if(request.url==='/extension/icons/wow.png'){
    response.writeHead(200,{'Content-Type':'image/png'}).end(uploadArt);
  }else if(request.url==='/extension/storage-full-notification.mjs'){
    response.writeHead(200,{'Content-Type':'text/javascript'}).end(storageFull);
  }else if(request.url==='/extension/icons/storage-full.png'){
    response.writeHead(200,{'Content-Type':'image/png'}).end(storageFullArt);
  }else if(request.url==='/baseline-console.js'&&baseline){
    response.writeHead(200,{'Content-Type':'text/javascript'}).end(baseline);
  }else if(request.url==='/extension/icons/success-cloud-mascot.png'){
    response.writeHead(200,{'Content-Type':'image/png'}).end(cloudArt);
  }else if(request.url==='/extension/icons/redown-console-r.png'){
    response.writeHead(200,{'Content-Type':'image/png'}).end(art);
  }else{
    response.writeHead(200,{'Content-Type':'text/html','Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'"});
    response.end('<!doctype html><title>Console save notice fixture</title><script src="'+
      (request.url==='/baseline'?'/baseline-console.js':'/extension/console-save-notice.js')+'"></script>');
  }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:true});
  const page=await browser.newPage({viewport:{width:260,height:420}});
  let claimListener;
  const sender={id:'fixture',tab:{id:21,windowId:31},frameId:0};
  await page.exposeFunction('fixtureNoticeClaim',message=>new Promise(resolve=>{
    claimListener?.(message,sender,resolve);
    if(message.claim!==true)resolve(undefined);
  }));
  await page.addInitScript(()=>{
    // Open the otherwise closed shadow for accessibility and timing assertions.
    const attach=Element.prototype.attachShadow;
    Element.prototype.attachShadow=function(options){return attach.call(this,{...options,mode:'open'});};
    Object.defineProperty(window,'chrome',{value:{runtime:{id:'fixture',getURL:path=>new URL(path,location.origin).href,
      sendMessage:async message=>window.testProducerNotice
        ? window.fixtureNoticeClaim(message)
        : message.claim===true&&message.token!=='expired-offer',
      onMessage:{addListener(listener){
        window.emitConsoleNotice=(id,provider,sender='fixture',options={})=>new Promise(resolve=>{
          const reply=listener({channel:'redown-console-save',id,provider,surface:'page',token:id,deliverBy:Date.now()+500,...options},{id:sender},resolve);
          if(!reply)resolve(false);
        });
      }}}}});
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const send=(id,provider,sender,options)=>page.evaluate(args=>window.emitConsoleNotice(...args),[id,provider,sender,options]);
  const notice=page.getByRole('button',{name:'Dismiss save notification'});
  const origin='http://127.0.0.1:'+server.address().port;
  const providerTags={dropbox:['Dropbox','#ffe097','91'],google:['Google Drive','#b9ee71','115'],
    onedrive:['OneDrive','#71caff','85'],cloudflare:['Cloudflare R2','#ffb85d','125']};
  assert.equal(await send('untrusted','google','other'),false);
  assert.equal(await send('invalid','unknown'),false);
  for(const [provider,tag] of Object.entries(providerTags)){
    assert.equal(await send(provider,provider),true);
    assert.equal(await notice.count(),1);
    const actual=await notice.evaluate(button=>{
      const reward=button.parentElement,svg=reward.querySelector('svg'),rect=svg.querySelector('rect');
      return {
        tag:[rect.nextElementSibling.textContent,rect.getAttribute('fill'),rect.getAttribute('width')],
        heading:svg.querySelector('text').textContent,
        image:svg.querySelector('image').getAttribute('href'),
        animations:reward.getAnimations({subtree:true}).map(animation=>{
          const {delay,duration}=animation.effect.getTiming();
          return [delay,duration];
        }).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),
        bounds:reward.getBoundingClientRect().toJSON()
      };
    });
    assert.deepEqual(actual.tag,tag);
    assert.equal(actual.heading,'SUCCESS!');
    assert.match(actual.image,/\/extension\/icons\/redown-console-r\.png$/);
    assert.deepEqual(actual.animations,[[0,900],[0,10000],[650,650],[1250,240],[9200,800]]);
    assert(actual.bounds.left>=0&&actual.bounds.right<=260&&actual.bounds.bottom<=420);
  }
  for(const [provider,label] of [...Object.entries(providerTags).map(([p,t])=>[p,t[0]]),['local','Local']]){
    for(const style of ['cloud','classic']){
      assert.equal(await send('screenshot:'+provider+':'+style,provider,undefined,{style,hover:false}),true);
      assert.equal(await notice.count(),1);
      const actual=await notice.evaluate(button=>{
        const svg=button.parentElement.querySelector('svg'),rect=svg.querySelector('rect');
        return {label:rect.nextElementSibling.textContent,art:svg.querySelector('image').getAttribute('href'),title:svg.querySelector('[data-cloud-title]')?.parentElement.getAttribute('transform')};
      });
      assert.equal(actual.label,label);
      assert(actual.art.endsWith(style==='cloud'?'/success-cloud-mascot.png':'/redown-console-r.png'));
      if(style==='cloud')assert.equal(actual.title,'translate(112,15)');
    }
  }
  await notice.focus();
  await page.keyboard.press('Enter');
  assert.equal(await notice.count(),0);
  assert.equal(await send('cloudflare','cloudflare'),'duplicate');
  assert.equal(await notice.count(),0);
  // Verify the production Local completion -> dispatcher -> page renderer chain.
  // This fixture supplies the Chrome APIs, and IndexedDB persists the real Local records.
  await page.reload();
  await page.evaluate(()=>{window.testProducerNotice=true;});
  let stored={};
  const preferences=createVisualFeedbackPreference({
    local:{get:async()=>stored,set:async values=>{stored={...stored,...values};}}
  });
  const records=new Map(), offers=[], downloads=[];
  let changed;
  const chrome={
    runtime:{id:'fixture',getURL:path=>path,onMessage:{addListener(fn){claimListener=fn;}},
      sendMessage:async()=>false},
    tabs:{get:async()=>sender.tab,query:async()=>[sender.tab],
      sendMessage:async(_,message)=>{
        if(!message.stop)offers.push(message);
        return send(message.id,message.provider,'fixture',message);
      }},
    downloads:{
      onChanged:{addListener(fn){changed=fn;}},
      async download(input){
        downloads.push(input);
        const id=downloads.length;
        records.set(id,{id,state:'in_progress',byExtensionId:'fixture',url:input.url});
        return id;
      },
      async search({id}){return records.has(id)?[records.get(id)]:[];}
    }
  };
  const dispatcher=createClosedShelfSaveNotice({chrome,preferences,isClosed:async()=>true});
  const local=createLocalSaveDownloads({indexedDB:new IDBFactory(),chrome,
    acquire:async()=>({bytes:new Uint8Array([1]),filename:'local.png',mime:'image/png'}),
    onVerified:row=>dispatcher.saved('local',row.id,{tabId:row.originTabId,windowId:row.originWindowId}),
    onStorageFull:row=>dispatcher.storageFull('local',row.id,{tabId:row.originTabId,windowId:row.originWindowId})});
  for(const style of ['cloud','classic']){
    await preferences.update(current=>({...current,notificationStyle:style,notificationHover:false}));
    const row=style==='cloud'?await local.screenshot({
      id:crypto.randomUUID(),operationId:'screenshot',bytes:new Uint8Array([1]),filename:'capture.png',
      origin:{tabId:sender.tab.id,windowId:sender.tab.windowId}
    }):await local.click({srcUrl:'https://example.test/source.png'},sender.tab);
    assert.equal(row.state,'pending');
    assert.equal(offers.some(offer=>offer.id===row.id),false);
    const offerPromise=notice.waitFor();
    Object.assign(records.get(row.downloadId),{state:'complete',fileSize:1});
    changed({id:row.downloadId,state:{current:'complete'}});
    changed({id:row.downloadId,state:{current:'complete'}});
    await offerPromise;
    assert.equal(offers.filter(offer=>offer.id===row.id).length,1);
    assert.equal(offers.at(-1).style,style);
    const result=await notice.evaluate(button=>{
      const svg=button.parentElement.querySelector('svg');
      return [svg.querySelector('rect').nextElementSibling.textContent,svg.querySelector('image').getAttribute('href')];
    });
    assert.equal(result[0],'Local');
    assert(result[1].endsWith(style==='cloud'?'/success-cloud-mascot.png':'/redown-console-r.png'));
    await notice.click();
  }
  assert.equal(downloads.length,2);
  await preferences.update(current=>({...current,notifications:false}));
  const full=await local.click({srcUrl:'https://example.test/source.png'},sender.tab);
  const exhausted=page.getByRole('button',{name:'Dismiss storage full notification'});
  Object.assign(records.get(full.downloadId),{state:'interrupted',error:'FILE_NO_SPACE'});
  changed({id:full.downloadId,state:{current:'interrupted'}});
  changed({id:full.downloadId,state:{current:'interrupted'}});
  await exhausted.waitFor();
  assert.equal(offers.filter(offer=>offer.id==='storage-full:'+full.id).length,1);
  assert.equal(offers.at(-1).storageFull,true);
  assert(await exhausted.evaluate(button=>button.parentElement.querySelector('img').src.endsWith('/extension/icons/storage-full.png')));
  assert.equal(await exhausted.evaluate(button=>button.parentElement.getAttribute('aria-label')),'Storage full notification');
  assert.equal((await local.read(full.id)).state,'interrupted');
  assert.equal(downloads.length,3);
  await exhausted.click();

  console.log('PASS: the Local screenshot and right-click producers render their chosen Success style exactly once after a simulated Chrome completion.');
  assert.equal((await dispatcher.storageFull('local','active-free-space')).state,'rendered');
  await exhausted.waitFor();
  await preferences.update(current=>({...current,notificationMaster:false}));
  await exhausted.waitFor({state:'detached'});
  assert.equal((await dispatcher.storageFull('local','quiet-free-space')).state,'suppressed');
  assert.equal(offers.some(offer=>offer.id==='storage-full:quiet-free-space'),false);
  await preferences.update(current=>({...current,notificationMaster:true,storageFull:false,notifications:true}));
  assert.equal((await dispatcher.storageFull('local','quiet-free-space')).state,'duplicate');
  assert.equal((await dispatcher.storageFull('local','disabled-category')).state,'suppressed');
  assert.equal(await exhausted.count(),0);

  const ordinary=id=>{
    const offered=dispatcher.offer({type:'verified-save',provider:'cloudflare',id,distinct:true});
    return offered.completion??offered;
  };
  await page.route('**/success-cloud-mascot.png',route=>route.abort());
  await page.reload();
  await page.evaluate(()=>{window.testProducerNotice=true;});
  await preferences.update(current=>({...current,notificationStyle:'cloud',debugPopupChoice:false}));
  assert.equal((await ordinary('failed-cloud-debug-off')).state,'failed');
  assert.equal(await notice.count(),0);
  await preferences.update(current=>({...current,notificationStyle:'classic'}));
  assert.equal((await ordinary('classic-debug-off')).state,'rendered');
  assert.equal(await notice.count(),1);
  assert.match(await notice.evaluate(button=>button.parentElement.querySelector('image').getAttribute('href')), /redown-console-r\.png$/);
  await preferences.update(current=>({...current,debugPopupChoice:true}));
  await preferences.update(current=>({...current,debugPopupChoice:false}));
  assert.equal(await notice.count(),1);
  const categoryOffAt=performance.now();
  await preferences.update(current=>({...current,notifications:false}));
  await notice.waitFor({state:'detached'});
  await preferences.update(current=>({...current,notifications:true}));
  assert.equal((await dispatcher.savedBatch('verified-entire-job')).state,'rendered');
  const upload=page.getByRole('button',{name:'Dismiss upload notification'});
  await upload.waitFor();
  assert.match(await upload.evaluate(button=>button.parentElement.textContent),/That's ALOT!/);
  await upload.click();
  assert.equal((await dispatcher.savedBatch('verified-entire-job')).state,'duplicate');
  await preferences.update(current=>({...current,notifications:false}));
  console.log(JSON.stringify({case:'active-classic-category-off',fixtureWithdrawMs:Math.round(performance.now()-categoryOffAt)}));
  assert.equal((await ordinary('disabled-success')).state,'suppressed');
  await preferences.update(current=>({...current,notifications:true}));
  assert.equal((await ordinary('disabled-success')).state,'duplicate');
  assert.equal((await ordinary('classic-before-master-off')).state,'rendered');
  const masterOffAt=performance.now();
  await preferences.update(current=>({...current,notificationMaster:false}));
  await notice.waitFor({state:'detached'});
  console.log(JSON.stringify({case:'active-classic-master-off',fixtureWithdrawMs:Math.round(performance.now()-masterOffAt)}));
  assert.equal((await ordinary('master-off-success')).state,'suppressed');
  await preferences.update(current=>({...current,notificationMaster:true,notificationStyle:'classic'}));
  assert.equal((await ordinary('classic-selected-debug-off')).state,'rendered');
  assert.match(await notice.evaluate(button=>button.parentElement.querySelector('image').getAttribute('href')), /redown-console-r\.png$/);
  await notice.click();
  console.log('PASS: explicit Classic renders with debug OFF. A failed Cloud asset emits no substitute. Success and master OFF withdraw the active notice without replay.');

  // Send the same Local save through the production IndexedDB owner and Chrome
  // download adapter stub. Inspect bytes at the Chrome boundary independently.
  for(const [name,settings,midOperation] of [
    ['all-on',{notificationMaster:true,notifications:true,debugPopupChoice:true}],
    ['debug-off',{debugPopupChoice:false}],
    ['category-off',{notifications:false}],
    ['master-off',{notificationMaster:false,notifications:true}],
    ['category-off-during-save',{notificationMaster:true},true]
  ]){
    await preferences.update(value=>({...value,...settings}));
    const index=downloads.length;
    const row=await local.click({srcUrl:'https://example.test/source.png'},sender.tab);
    assert.equal(row.state,'pending');
    if(midOperation)await preferences.update(value=>({...value,notifications:false}));
    const bytes=Buffer.from(downloads[index].url.split(',')[1],'base64');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),
      '4bf5122f344554c53bde2ebb8cd2b7e3d1600ad631c385a5d7cce23c7785459a');
    assert.deepEqual({...downloads[index],url:undefined},{url:undefined,filename:'local.png',conflictAction:'uniquify',saveAs:false});
    Object.assign(records.get(row.downloadId),{state:'complete',fileSize:1});
    changed({id:row.downloadId,state:{current:'complete'}});
    const visible=name==='all-on'||name==='debug-off';
    if(visible){await notice.waitFor({state:'visible'});await notice.click();}
    else await wait(250);
    assert.equal(downloads.length,index+1);
    assert.equal(offers.filter(offer=>offer.id===row.id).length,Number(visible));
    assert.equal(await notice.count(),0);
    const receipt=await local.read(row.id);
    assert.deepEqual([receipt.state,receipt.filename,receipt.bytes],['complete','local.png',1]);
  }
  console.log('PASS: five identical Local operations preserve target, bytes, Chrome dispatch and durable completion across Settings choices.');

  // Exercise the existing artwork/offer deadlines with controlled request timing.
  await page.unroute('**/success-cloud-mascot.png');
  for(const debugPopupChoice of [false,true]){
    for(const [name,cloudDelay,classicDelay,expected,dismissPending] of [
      ['slow-cloud',200,0,'rendered'],
      ['failed-during-offer',180,180,'failed'],
      ['failed-after-artwork-deadline',400,320,'failed'],
      ['category-off-during-load',200,0,'suppressed',true]
    ]){
      const cloudRoute='**/success-cloud-mascot.png',classicRoute='**/redown-console-r.png';
      let cloudLoads=0,classicLoads=0;
      await page.route(cloudRoute,async route=>{
        cloudLoads++;
        if(dismissPending&&cloudLoads===1)await preferences.update(value=>({...value,notifications:false}));
        await wait(cloudDelay);
        if(name.startsWith('failed'))await route.abort();
        else await route.continue();
      });
      await page.route(classicRoute,async route=>{classicLoads++;await wait(classicDelay);await route.continue();});
      await page.reload();
      await page.evaluate(()=>{window.testProducerNotice=true;});
      await preferences.update(value=>({...value,notifications:true,notificationMaster:true,notificationStyle:'cloud',debugPopupChoice}));
      const id=name+'-'+debugPopupChoice;
      const result=await ordinary(id);
      assert.equal(result.state,expected,id);
      await wait(130);
      assert.equal(await notice.count(),Number(expected==='rendered'),id);
      assert.equal(offers.filter(offer=>offer.id===id).length,1);
      assert.equal(cloudLoads,1);
      assert.equal(classicLoads,0);
      console.log(JSON.stringify({case:name,debugPopupChoice,outcome:result.state,cloudLoads,classicLoads}));
      if(expected==='rendered')await notice.click();
      await page.unroute(cloudRoute);
      await page.unroute(classicRoute);
    }
  }
  await page.route('**/success-cloud-mascot.png',async route=>{
    // A different context saves OFF without delivering onChanged yet.
    stored.aestheticVisualFeedbackV1={...stored.aestheticVisualFeedbackV1,notificationMaster:false};
    await route.continue();
  });
  await page.reload();
  await page.evaluate(()=>{window.testProducerNotice=true;});
  await preferences.update(value=>({...value,notificationMaster:true,notifications:true,notificationStyle:'cloud'}));
  assert.equal((await ordinary('late-committed-master-off')).state,'suppressed');
  assert.equal(await page.locator('[data-redown-success-host]').count(),0);
  await page.unroute('**/success-cloud-mascot.png');
  await page.route('**/success-cloud-mascot.png',route=>route.abort());

  await page.reload();
  assert.equal(await send('missing-cloud-art','local',undefined,{style:'cloud'}),false);
  assert.equal(await notice.count(),0);
  await page.unroute('**/success-cloud-mascot.png');
  await page.clock.install();
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await send('reduced','google'),true);
  assert.deepEqual(await notice.evaluate(button=>button.parentElement.getAnimations({subtree:true}).map(animation=>animation.effect.getTiming().duration)),[10000]);
  await page.clock.fastForward(10001);
  assert.equal(await notice.count(),0);
  assert.equal(await send('reduced','google'),'duplicate');
  assert.equal(await notice.count(),0);
  await page.setViewportSize({width:900,height:720});
  let baselineSize;
  if(baseline){
    await page.goto(origin+'/baseline');
    assert.equal(await send('baseline-large','dropbox'),true);
    baselineSize=await notice.evaluate(button=>[button.parentElement.offsetWidth,button.parentElement.offsetHeight]);
    await page.goto(origin+'/');
  }
  assert.equal(await send('expired-offer','google'),false);
  for(const [size,width] of [['small',253],['standard',338],['large',422]]){
    for(const position of ['center','bottom-right']){
      assert.equal(await send(size+position,'dropbox',undefined,{size,position,hover:false}),true);
      const box=await notice.evaluate(button=>button.parentElement.getBoundingClientRect().toJSON());
      assert.equal(box.width,width);
      if(size==='large'&&baselineSize)assert.deepEqual(
        await notice.evaluate(button=>[button.parentElement.offsetWidth,button.parentElement.offsetHeight]),baselineSize);
      if(position==='center'){
        assert(Math.abs(box.x+box.width/2-450)<1);assert(Math.abs(box.y+box.height/2-360)<1);
      }else{
        assert.equal(box.right,892);assert.equal(box.bottom,708);
      }
      await page.mouse.move(box.x+30,box.y+30);
      assert.equal(await notice.count(),1);
      await notice.focus();await page.keyboard.press('Escape');
      assert.equal(await notice.count(),0);
    }
  }
  await page.mouse.move(850,680);
  assert.equal(await send('hover','dropbox'),true);
  assert.equal(await notice.count(),1,'An insertion under a stationary pointer must not dismiss');
  await page.mouse.move(400,450);
  await page.mouse.move(850,680);
  await notice.waitFor({state:'detached'});
  assert.equal(await send('hover','dropbox'),'duplicate');
  assert.equal(await notice.count(),0);
  assert.equal(await send('after-hover','dropbox'),true);
  assert.equal(await notice.count(),1);
  await send('hover','dropbox',undefined,{stop:true});
  assert.equal(await notice.count(),1,'An old stop cannot dismiss a newer notice');
  console.log('PASS: palettes, approved timings, narrow viewport, both positions, three sizes, baseline Large geometry, hover, keyboard dismissal, reduced motion, deduplication and expiry in Chromium.');
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
