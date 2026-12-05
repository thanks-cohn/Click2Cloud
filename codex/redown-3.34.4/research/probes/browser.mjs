import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {cp,copyFile,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';

const runtime='9a7755305fe7b718d89eff92732512ad0d200a61';
const root=await mkdtemp(join(tmpdir(),'redown-research-'));
const packageRoot=resolve(process.env.REDOWN_RESEARCH_PACKAGE??'dist/click2cloud');
assert((await readFile(join(packageRoot,'src/build-info.mjs'),'utf8')).includes(runtime),'build exact recorded runtime');
const production=JSON.parse(await readFile(join(packageRoot,'manifest.json'),'utf8'));
const image=await readFile(new URL('../../../../tests/fixtures/images/picture.png',import.meta.url));
const extended=process.argv.includes('--extended');
const requested=process.argv.find(flag=>['shortcuts','downloads','all'].includes(flag))??'all';
const report={status:'PASS',exactRuntime:runtime,layer:'disposable installed MV3 and loopback',shortcuts:[],downloads:[]};
const server=createServer((request,response)=>{
 const path=new URL(request.url,'http://127.0.0.1').pathname;
 if(path==='/image.png'){response.writeHead(200,{'Content-Type':'image/png'});return response.end(image);}
 if(path==='/404'){response.writeHead(404);return response.end('fixture missing');}
 if(path==='/slow'){
  response.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':'1000000'});
  response.write(Buffer.alloc(4096));
  const timer=setTimeout(()=>response.destroy(),5000);
  response.on('close',()=>clearTimeout(timer));
  return;
 }
 if(path==='/save.bin'){response.writeHead(200,{'Content-Type':'application/octet-stream'});return response.end('redown-fixture-bytes');}
 response.setHeader('Content-Type','text/html');
 response.end(`<!doctype html><meta charset="utf-8"><title>Disposable ReDown research</title>
 <a href="/linked-target" id="link"><img id="image" width="100" height="55" src="/image.png"></a>
 <div contenteditable="true"><img id="editable" width="100" height="55" src="/image.png"></div>
 ${path==='/'?'<iframe src="/frame" id="frame"></iframe>':''}
 <div id="open"></div><div id="closed" style="display:block;width:100px;height:55px"></div>
 <script>for(const id of ['open','closed']){
  document.getElementById(id).attachShadow({mode:id}).innerHTML='<img width="100" height="55" src="/image.png">';
 }</script>`);
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
const local=name=>fileURLToPath(new URL(name,import.meta.url));
const close=async context=>context?.close();
async function launch(name,manifest){
 const dir=join(root,name);
 await mkdir(dir,{recursive:true});
 await writeFile(join(dir,'manifest.json'),JSON.stringify({manifest_version:3,name:'ReDown research '+name,version:'1',
  background:{service_worker:'worker.js'},...manifest}));
 await writeFile(join(dir,'worker.js'),`
  let fired=[];
  chrome.commands?.onCommand.addListener(name=>{fired.push(name);});
  chrome.runtime.onMessage.addListener(()=>{});
  globalThis.commandsFired=()=>fired.splice(0);
 `);
 await writeFile(join(dir,'probe.html'),'<!doctype html><title>Research test host</title>');
 const context=await chromium.launchPersistentContext(join(root,'profile-'+name),{
  executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:false,viewport:null,
  acceptDownloads:true,downloadsPath:join(root,'output-'+name),ignoreDefaultArgs:['--disable-extensions'],
  args:['--no-sandbox','--window-size=1100,850','--window-position=0,0',
   '--disable-extensions-except='+dir,'--load-extension='+dir]});
 context.setDefaultTimeout(8000);
 report.browser=context.browser().version();
 return {context,dir,worker:context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:8000})};
}
const ready=page=>page.waitForFunction(()=>document.documentElement.hasAttribute('data-research-observation'));
const read=locator=>locator.getAttribute('data-research-observation').then(JSON.parse);
const trustedAlt=async(page,selector)=>{
 await page.keyboard.down('Alt');
 try{await page.locator(selector).click();}finally{await page.keyboard.up('Alt');}
};

async function shortcuts(name,released){
 // Chrome reads the content script when navigating. Stage it before launch.
 const dir=join(root,name);
 await mkdir(dir,{recursive:true});
 await copyFile(local('recognize.js'),join(dir,'recognize.js'));
 const commands=Object.fromEntries(Object.entries(production.commands).filter(([id])=>!released.includes(id)));
 const {context,worker}=await launch(name,{commands,
  host_permissions:['http://127.0.0.1/*'],
  content_scripts:[{matches:['http://127.0.0.1/*'],all_frames:true,js:['recognize.js'],run_at:'document_start'}]});
 try{
  const page=await context.newPage();
  await page.goto(origin+'/');await ready(page);
  let recorded=await read(page.locator('html'));
  assert.equal(recorded.direct,0);
  const actual=await worker.evaluate(()=>chrome.commands.getAll());
  assert.deepEqual(actual.map(row=>row.name).sort(),Object.keys(commands).sort());
  await trustedAlt(page,'#image');
  recorded=await read(page.locator('html'));
  assert.equal(recorded.direct,1);
  assert.equal(recorded.held,1);
  assert.equal(page.url(),origin+'/');
  const result={id:'SC-layout-'+name,status:'PASS',declared:actual.length,released,
   registered:Object.fromEntries(actual.map(row=>[row.name,row.shortcut||null])),first:recorded};
  if(name==='all-commands'){
   await page.keyboard.down('Alt');
   try{await page.locator('#image').click({clickCount:1});await page.locator('#image').click({clickCount:1});}
   finally{await page.keyboard.up('Alt');}
   await page.locator('#editable').evaluate(node=>node.dispatchEvent(new MouseEvent('click',{bubbles:true,altKey:true})));
   await trustedAlt(page,'#editable');
   await trustedAlt(page,'#open img');
   await trustedAlt(page,'#closed');
   const frame=page.frameLocator('#frame');
   await frame.locator('#open img').click({modifiers:['Alt']});
   const child=await read(frame.locator('html'));
   const guarded=await read(page.locator('html'));
   assert.equal(guarded.direct,4);
   assert.equal(guarded.untrusted,1);
   assert(guarded.rejected>=2);
   assert.equal(child.clicks,1);
   assert.equal(child.direct,0);
   await page.keyboard.down('Alt');
   const away=await context.newPage();
   await away.goto('chrome://extensions/shortcuts');
   assert.equal(await away.locator('html').getAttribute('data-research-observation'),null);
   await away.bringToFront();
   await delay(70);
   await page.bringToFront();
   await page.keyboard.up('Alt');
   await page.locator('#open img').click();
   assert.equal((await read(page.locator('html'))).direct,4);
   assert.equal((await read(page.locator('html'))).held,guarded.held);
   await away.close();
   await page.locator('#image').click();
   await page.waitForURL('**/linked-target');
   result.guardrails={distinctEligible:4,syntheticRejected:guarded.untrusted,editingAndClosedShadowRejected:guarded.rejected,
    frameDelivered:child.clicks,frameAdmitted:child.direct,ordinaryLinkNavigates:true,focusLossAndReleaseDoNotArm:true,restrictedChromeDocumentBlank:true};
   await page.bringToFront();
  }
  if(extended){
   const x11=fileURLToPath(new URL('x11-input.py',import.meta.url));
   const image=page.locator('#image');
   const box=await image.boundingBox();
   const view=await page.evaluate(()=>({x:screenX+(outerWidth-innerWidth)/2,y:screenY+outerHeight-innerHeight}));
   const old=(await read(page.locator('html'))).direct;
   try{
    execFileSync('python3',[x11,String(Math.round(view.x+box.x+box.width/2)),String(Math.round(view.y+box.y+box.height/2))]);
    await delay(200);
    const observed=(await read(page.locator('html'))).direct-old;
    for(const keys of [['Alt_L','Shift_L','h'],['Alt_L','Shift_L','f'],['Alt_L','q'],['Control_L','Shift_L','y']])
     execFileSync('python3',[x11,'keys',...keys]);
    await delay(200);
    result.x11={status:observed===1?'PASS':'BLOCKED',delivered:observed,
     commands:await worker.evaluate(()=>commandsFired()),limit:'XTest on disposable Linux display; no physical Windows input'};
   }catch{result.x11={status:'BLOCKED',limit:'X11 driver or window unavailable'};}
  }
  report.shortcuts.push(result);
 }finally{await close(context);}
}

async function downloads(){
 const dir=join(root,'downloads');
 await mkdir(dir);
 await cp(join(packageRoot,'src'),join(dir,'src'),{recursive:true});
 await cp(join(packageRoot,'right2cloud-module'),join(dir,'right2cloud-module'),{recursive:true});
 await copyFile(local('download-records.mjs'),join(dir,'download-records.mjs'));
 const manifest={permissions:['downloads'],host_permissions:['http://127.0.0.1/*']};
 let instance=await launch('downloads',manifest);
 try{
  const page=await instance.context.newPage(),workerURL=instance.worker.url();
  const extensionOrigin=workerURL.slice(0,workerURL.lastIndexOf('/'));
  await page.goto(extensionOrigin+'/probe.html');
  const terminal=await page.evaluate(async origin=>{
   const observed=[];
   chrome.downloads.onCreated.addListener(item=>observed.push({id:item.id,owned:item.byExtensionId===chrome.runtime.id}));
   const {withHistoryDownload}=await import('./src/queue/zip.mjs');
   const bytes=new TextEncoder().encode('history-exact-fixture');
   const transfer=await withHistoryDownload('history-fixture.bin',async write=>{
    await write(bytes);
    return {bytes:bytes.length};
   });
   const find=async id=>(await chrome.downloads.search({id}))[0];
   const wait=async id=>{
    for(let n=0;n<100;n++){
     const row=await find(id);
     if(row?.state!=='in_progress')return row;
     await new Promise(done=>setTimeout(done,20));
    }
    throw Error('Timed out waiting for terminal download state');
   };
   const batchId='12345678-1234-4234-8234-123456789abc';
   const {downloadUploadReceipt}=await import('./src/chrome/local-upload-receipt-download.mjs');
   const receipt=await downloadUploadReceipt(chrome,{batchId,kind:'disposable research'},{mode:'manual',batchId});
   const receiptFile=await wait(receipt.id);
   const native=await chrome.downloads.download({url:origin+'/save.bin',filename:'same-fixture.bin'});
   const repeated=await chrome.downloads.download({url:origin+'/save.bin',filename:'same-fixture.bin'});
   const cancel=await chrome.downloads.download({url:origin+'/slow',filename:'stopped-fixture.bin'});
   await chrome.downloads.cancel(cancel);
   const failed=await chrome.downloads.download({url:origin+'/404',filename:'missing-fixture.bin'}).catch(()=>null);
   const [a,b,c,d]=await Promise.all([wait(native),wait(repeated),wait(cancel),failed===null?null:wait(failed)]);
   const history=(await chrome.downloads.search({})).find(row=>row.filename.endsWith('history-fixture.bin')||
    row.url.startsWith('blob:')&&row.byExtensionId===chrome.runtime.id);
   if(!history||history.state!=='complete')throw Error('Canonical History staging did not publish');
   await chrome.downloads.erase({id:repeated});
   const {indexedPageProbe}=await import('./download-records.mjs');
   return {a,b,c,d,history,receiptFile,historyBytes:transfer.bytes,eraseMissing:!await find(repeated),
    createdEvents:observed.length,ownedCreated:observed.filter(item=>item.owned).length,
    lookupOwnerCount:[a,b,c,d,history,receiptFile].filter(item=>item?.byExtensionId===chrome.runtime.id).length,
    pagination:await indexedPageProbe(indexedDB)};
  },origin);
  assert.equal(terminal.a.state,'complete');
  assert.equal(terminal.b.state,'complete');
  assert.notEqual(terminal.a.id,terminal.b.id);
  assert.equal(terminal.c.state,'interrupted');
  assert(terminal.d===null||terminal.d.state==='interrupted');
  assert(terminal.eraseMissing);
  assert.equal(terminal.receiptFile.state,'complete');
  assert.equal(JSON.parse(await readFile(terminal.receiptFile.filename,'utf8')).kind,'disposable research');
  assert.equal((await readFile(terminal.history.filename)).toString(),'history-exact-fixture');
  assert.equal((await readFile(terminal.a.filename)).toString(),'redown-fixture-bytes');
  const userPage=await instance.context.newPage();
  await userPage.goto(origin+'/');
  const click=await userPage.evaluate(origin=>{
   const link=document.createElement('a');link.href=origin+'/save.bin';link.download='unrelated.bin';link.textContent='Unrelated fixture';document.body.append(link);
   return link.outerHTML;
  },origin);
  assert(click.includes('download'));
  await userPage.locator('a[download]').click();
  const ownership=await page.evaluate(async()=>{
   for(let i=0;i<40;i++){
    const item=(await chrome.downloads.search({})).find(row=>row.filename.endsWith('unrelated.bin')||
      row.url.endsWith('/save.bin')&&!row.byExtensionId);
    if(item)return {found:true,ours:item.byExtensionId===chrome.runtime.id};
    await new Promise(done=>setTimeout(done,75));
   }
   return {found:false};
  });
  assert.deepEqual(ownership,{found:true,ours:false});
  report.downloads.push({id:'DL-native-and-history',status:'PASS',
   canonicalHistoryReadback:true,canonicalReceiptReadback:true,repeatedIDsDistinct:true,completeState:terminal.a.state,
   cancel:{state:terminal.c.state,error:terminal.c.error},rejection:terminal.d?.error??'BEFORE_ID',
   createdEvents:terminal.createdEvents,ownedAtCreated:terminal.ownedCreated,ownedAtLookup:terminal.lookupOwnerCount,erasedRecordMissing:terminal.eraseMissing,unrelatedOwnershipExcluded:true,
   browserPreferences:'Playwright disposable download directory; native Save As UI not exercised'});
  report.downloads.push({id:'DL-indexed-pagination',status:'PASS',cases:terminal.pagination});
  await close(instance.context);
  instance=await launch('downloads',manifest);
  assert.equal(instance.worker.url(),workerURL);
  const reopened=await instance.context.newPage();
  await reopened.goto(extensionOrigin+'/probe.html');
  const restart=await reopened.evaluate(async ({completed,erased})=>{
   const [known]=await chrome.downloads.search({id:completed});
   const gone=(await chrome.downloads.search({id:erased})).length===0;
   const request=indexedDB.open('redown-research-downloads-disposable',1);
   const db=await new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
   try{
    const cursor=db.transaction('records').objectStore('records').index('newest').openCursor(null,'prev');
    const first=await new Promise((resolve,reject)=>{cursor.onsuccess=()=>resolve(cursor.result?.value.id);cursor.onerror=()=>reject(cursor.error);});
    return {nativeIdRetained:known?.id===completed,terminalState:known?.state,
     historicalFilenameKnown:!!known?.filename,erasureRetained:gone,metadataTopRetained:first==='new-arrival'};
   }finally{db.close();}
  },{completed:terminal.a.id,erased:terminal.b.id});
  assert(restart.nativeIdRetained&&restart.erasureRetained&&restart.metadataTopRetained);
  assert.equal(restart.terminalState,'complete');
  report.downloads.push({id:'DL-same-profile-browser-restart',status:'PASS',...restart});
 }finally{await close(instance.context);}
}
try{
 if(requested!=='downloads'){
  const variants=[['all-commands',[]],['without-history',['shelf.history.toggle']],
   ['without-search',['shelf.explorer.search']],['without-both',['shelf.history.toggle','shelf.explorer.search']]];
  for(const [name,released] of variants){
   try{await shortcuts(name,released);}catch(error){
    report.status='FAIL';
    report.shortcuts.push({id:'SC-layout-'+name,status:'FAIL',error:error.message.replaceAll(root,'<disposable profile>').replaceAll(origin,'<loopback>')});
   }
  }
 }
 if(requested!=='shortcuts')try{await downloads();}catch(error){
  report.status='FAIL';
  report.downloads.push({id:'DL-browser',status:'FAIL',error:error.message.replaceAll(root,'<disposable profile>').replaceAll(origin,'<loopback>')});
 }
}finally{
 server.closeAllConnections();
 await new Promise(done=>server.close(done));
 await rm(root,{recursive:true,force:true});
 const output=process.env.REDOWN_RESEARCH_EVIDENCE??'work/redown-3344-research-browser.json';
 await writeFile(output,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 if(report.status==='FAIL')process.exitCode=1;
}
