import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {cp,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';

const runtime='9a7755305fe7b718d89eff92732512ad0d200a61';
const root=await mkdtemp(join(tmpdir(),'redown-direct-local-'));
const extension=join(root,'extension');
const png=await readFile(new URL('../../../../tests/fixtures/images/picture.png',import.meta.url));
const output=process.env.REDOWN_DIRECT_LOCAL_EVIDENCE??'work/redown-direct-local.json';
const report={exactRuntime:runtime,layer:'isolated MV3 Chrome/X11; direct-local platform experiment',checks:[]};
const server=createServer((request,response)=>{
 if(request.url==='/fixture.png'){
  response.writeHead(200,{'content-type':'image/png'});return response.end(png);
 }
 response.end('<!doctype html><meta charset=utf-8><title>Disposable Local trial</title><img id="fixture" width="200" height="160" src="/fixture.png">');
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
const input=fileURLToPath(new URL('x11-input.py',import.meta.url));
const action=(...args)=>execFileSync('python3',[input,...args.map(String)],{stdio:'pipe'});
const sha=value=>createHash('sha256').update(value).digest('hex');
let context;
try {
 await mkdir(extension);
 await writeFile(join(extension,'manifest.json'),JSON.stringify({manifest_version:3,name:'Local trial',version:'1',
  permissions:['downloads','contextMenus','activeTab','storage','webNavigation'],host_permissions:['http://127.0.0.1/*'],
  background:{service_worker:'worker.mjs',type:'module'},
  commands:{'screenshot.capture.alt-q':{suggested_key:{default:'Alt+Q'},description:'Isolated visible screenshot'}},
  content_scripts:[{matches:['http://127.0.0.1/*'],js:['chord.js']}]},null,2));
 const visible='src/chrome/visible-tab-screenshot.mjs';
 const packageRoot=process.env.REDOWN_RESEARCH_PACKAGE??'dist/click2cloud';
 const build=await readFile(join(packageRoot,'src/build-info.mjs'),'utf8');
 assert(build.includes(runtime));
 await cp(join(packageRoot,'src'),join(extension,'src'),{recursive:true});
 await cp(join(packageRoot,'right2cloud-module'),join(extension,'right2cloud-module'),{recursive:true});
 await writeFile(join(extension,'worker.mjs'),`
  import {openVisibleTabSource} from './${visible}';
  const fixture=${JSON.stringify(origin)};
  const allowed=url=>url===fixture+'/fixture.png';
  const write=async (source,url)=>{
   try{
    const id=await chrome.downloads.download({url,filename:source+'-fixture.png'});
    await chrome.storage.session.set({[source]:{id}});
   }catch(error){await chrome.storage.session.set({[source]:{failed:true}});}
  };
  chrome.runtime.onInstalled.addListener(()=>chrome.contextMenus.create({id:'fixture',
   title:'Fixture Save Local',contexts:['image'],documentUrlPatterns:['http://127.0.0.1/*']}));
  chrome.contextMenus.onClicked.addListener((info,tab)=>{
   if(info.menuItemId==='fixture'&&tab?.url===fixture+'/'&&allowed(info.srcUrl))void write('ordinary',info.srcUrl);
  });
  chrome.runtime.onMessage.addListener((message,sender)=>{
   if(message?.type==='fixture-chord'&&sender.id===chrome.runtime.id&&sender.frameId===0&&
      sender.url===fixture+'/'&&allowed(message.url))void write('chord',message.url);
  });
  chrome.commands.onCommand.addListener((name,tab)=>{
   if(name!=='screenshot.capture.alt-q'||tab?.url!==fixture+'/')return;
   void (async()=>{
    try {
     const source=await openVisibleTabSource(chrome,tab);
     try{
      const blob=await source.capture();
      const bytes=new Uint8Array(await blob.arrayBuffer());
      if(bytes.length>1024*1024)throw Error('FIXTURE_CAPTURE_TOO_LARGE');
      let binary='';
      for(const byte of bytes)binary+=String.fromCharCode(byte);
      await write('screenshot','data:image/png;base64,'+btoa(binary));
     }finally{source.close();}
    }catch(error){await chrome.storage.session.set({screenshot:{failed:true,code:error.code??'FIXTURE_CAPTURE_FAILED'}});}
   })();
  });
 `);
 await writeFile(join(extension,'chord.js'),`
  document.addEventListener('click',event=>{
   if(event.isTrusted&&event.altKey&&!event.shiftKey&&!event.ctrlKey&&!event.metaKey&&event.button===0&&
      event.target instanceof HTMLImageElement&&event.target.id==='fixture')
    void chrome.runtime.sendMessage({type:'fixture-chord',url:event.target.currentSrc});
  });
 `);
 context=await chromium.launchPersistentContext(join(root,'profile'),{
  executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:false,viewport:null,
  acceptDownloads:true,downloadsPath:join(root,'output'),ignoreDefaultArgs:['--disable-extensions'],
  args:['--no-sandbox','--window-size=1100,850','--window-position=0,0','--disable-extensions-except='+extension,'--load-extension='+extension]});
 report.browser=context.browser().version();
 const page=await context.newPage();await page.goto(origin+'/');await page.bringToFront();
 const worker=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:8000});
 const fixture=page.locator('#fixture'),box=await fixture.boundingBox();
 const view=await page.evaluate(()=>({x:screenX+(outerWidth-innerWidth)/2,y:screenY+outerHeight-innerHeight}));
 const x=Math.round(view.x+box.x+box.width/2),y=Math.round(view.y+box.y+box.height/2);
 async function proof(source){
  for(let attempt=0;attempt<48;attempt++){
   const observed=await worker.evaluate(async source=>{
    const intent=(await chrome.storage.session.get(source))[source];
    if(intent?.failed)return {failed:true,code:intent.code};
    if(!Number.isInteger(intent?.id))return null;
    const [item]=await chrome.downloads.search({id:intent.id});
    return item?.state==='complete'?{id:item.id,path:item.filename}:null;
   },source);
   if(observed?.failed)throw Error(source+' failed to publish in the fixture'+(observed.code?' · '+observed.code:''));
   if(observed){
    const bytes=await readFile(observed.path);
    if(source==='screenshot'){
     assert.deepEqual(bytes.subarray(0,8),png.subarray(0,8));
     assert(bytes.readUInt32BE(16)>100&&bytes.readUInt32BE(20)>100);
    }else assert.equal(sha(bytes),sha(png));
    return {trigger:source,status:'PASS',bytes:bytes.length,sha256:sha(bytes)};
   }
   await delay(100);
  }
  throw Error('Timed out waiting for '+source+' terminal native ID');
 }
 for(const [source,start] of [
  ['chord',()=>action(x,y)],
  ['screenshot',()=>action('keys','Alt_L','q')],
  ['ordinary',async()=>{
   action('right',x,y);
   await delay(260);
   const shot=join(root,'menu.png');
   execFileSync('import',['-window','root',shot]);
   const out=execFileSync('tesseract',[shot,'stdout','tsv'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
   const words=out.trim().split('\n').slice(1).map(line=>line.split('\t'));
   const match=words.find(word=>word[11]==='Fixture'&&words.some(other=>other[11]==='Local'&&other.slice(1,5).join()===word.slice(1,5).join()));
   if(!match)throw Error('Native context menu fixture item unavailable');
   action('click',+match[6]+Math.floor(+match[8]/2),+match[7]+Math.floor(+match[9]/2));
  }]]){
  try{await start();report.checks.push(await proof(source));}
  catch(error){report.checks.push({trigger:source,status:'BLOCKED',reason:error.message.replaceAll(root,'<disposable profile>')});}
 }
 const counts=await worker.evaluate(async()=>({
  ownedIntents:(await chrome.storage.session.getKeys()).length,profileLocal:(await chrome.storage.local.getKeys()).length
 }));
 report.noProviderOperations=true;
 report.screenshotUsesPackagedCapture=true;
 report.ownership=counts;
 report.status=report.checks.every(check=>check.status==='PASS')?'PASS':'BLOCKED';
}catch(error){
 report.status='FAIL';report.error=error.message.replaceAll(root,'<disposable profile>');
}finally{
 await context?.close();
 await new Promise(ok=>server.close(ok));
 await rm(root,{recursive:true,force:true});
 await writeFile(output,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 if(report.status!=='PASS')process.exitCode=1;
}
