import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {isAbsolute,join,relative,resolve} from 'node:path';
import {chromium} from 'playwright-core';

const extension=resolve(process.env.C2C_EXTENSION_PATH??'dist/click2cloud');
const experimental=process.env.C2C_SCREENSHOT_EXTRA_SLOT==='1';
const command=experimental?'screenshot.capture.custom-1':'screenshot.capture.alt-q';
const label=experimental?'Capture a screenshot (custom shortcut slot)':'Capture a screenshot to cloud';
const profile=await mkdtemp(join(tmpdir(),'redown-managed-keys-')),downloadPath=join(profile,'downloads');
await mkdir(join(profile,'Default'));
await mkdir(downloadPath);
await writeFile(join(profile,'Default','Preferences'),JSON.stringify({
 download:{default_directory:downloadPath,prompt_for_download:false,directory_upgrade:true},
}));
const site=createServer((_,response)=>response.writeHead(200,{'Content-Type':'text/html'})
 .end('<title>Managed shortcut capture fixture</title><h1>Local capture fixture</h1>'));
await new Promise(resolve=>site.listen(0,resolve));
const url=host=>'http://'+host+':'+site.address().port;
const input=(...args)=>execFileSync(process.env.C2C_SCREENSHOT_PYTHON??'python3',['tests/fixtures/screenshot-x11.py',...args]);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,label){
 for(let i=0;i<100;i++){const result=await check();if(result)return result;await delay(80);}
 throw Error('Timed out '+label);
}
async function launch(){
 return chromium.launchPersistentContext(profile,{headless:false,
  executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',downloadsPath:downloadPath,timeout:20000,
  ignoreDefaultArgs:['--disable-extensions'],args:['--no-sandbox','--disable-proxy','--disable-extensions-except='+extension,'--load-extension='+extension]});
}
let browser,worker;
let lastProbe=0;
const commands=()=>worker.evaluate(()=>chrome.commands.getAll());
const assigned=async()=>(await commands()).find(row=>row.name===command)?.shortcut;
const focus=async page=>{await page.bringToFront();input('focus');await page.locator('h1').click();};
async function capture(){
 const remaining=1100-(Date.now()-lastProbe);
 if(remaining>0)await delay(remaining);
 lastProbe=Date.now();
 return worker.evaluate(async()=>{
  const [tab]=await chrome.tabs.query({lastFocusedWindow:true,active:true});
  try{return {data:await chrome.tabs.captureVisibleTab(tab.windowId,{format:'png'})};}
  catch(error){return {code:error.message};}
 });
}
async function closedShelf(){
 assert.equal(await worker.evaluate(async()=>(await chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']})).length),0);
}
async function invoke(page){
 await focus(page);
 await closedShelf();
 input('key','Control_L','Shift_L','k');
 await delay(650);
 const outcome=await capture();
 assert.match(outcome.data??'',/^data:image\/png;base64,/,JSON.stringify(outcome));
 return outcome.data;
}
try{
 browser=await launch();
 worker=browser.serviceWorkers()[0]??await browser.waitForEvent('serviceworker');
 assert.equal(await assigned(),experimental?'':'Alt+Q');
 const installed=await commands();
 const page=browser.pages()[0]??await browser.newPage();
 await page.goto(url('127.0.0.1'));
 await focus(page);
 input('key','Control_L','Shift_L','k');
 await delay(600);
 assert.match((await capture()).code,/activeTab|all_urls/);
 const settings=await browser.newPage();
 await settings.goto('chrome://extensions/shortcuts');
 const edit=()=>settings.getByRole('button',{name:'Edit shortcut '+label+' for REDOWN',exact:true}).click();
 await edit();
 input('key','Control_L','Shift_L','k');
 await until(async()=>await assigned()==='Ctrl+Shift+K','actual browser assignment');
 await settings.close();
 const warm=await invoke(page);
 assert.equal(await worker.evaluate(async()=>(await chrome.storage.local.get('click2cloudOAuth')).click2cloudOAuth),undefined);
 const downloadId=await worker.evaluate(data=>chrome.downloads.download({url:data,filename:'managed-capture.png',saveAs:false}),warm);
 const asset=await until(async()=>worker.evaluate(async id=>{
  const [file]=await chrome.downloads.search({id});
  return file?.state==='complete'?{filename:file.filename,bytes:file.fileSize}:null;
 },downloadId),'completed local Chrome download');
 const destination=relative(downloadPath,asset.filename);
 assert(destination&&!destination.startsWith('..')&&!isAbsolute(destination));
 const bytes=await readFile(asset.filename);
 const hash=value=>createHash('sha256').update(value).digest('hex');
 assert.equal(hash(bytes),hash(Buffer.from(warm.split(',')[1],'base64')));
 await page.goto(url('localhost'));
 assert.match((await capture()).code,/activeTab|all_urls/);
 await invoke(page);
 const newTab=await browser.newPage();
 await newTab.goto(url('127.0.0.1'));
 await focus(newTab);
 assert.match((await capture()).code,/activeTab|all_urls/);
 await invoke(newTab);
 await browser.close();
 browser=await launch();
 worker=browser.serviceWorkers()[0]??await browser.waitForEvent('serviceworker');
 assert.equal(await assigned(),'Ctrl+Shift+K');
 const afterRestart=browser.pages()[0]??await browser.newPage();
 await afterRestart.goto(url('127.0.0.1'));
 await invoke(afterRestart);
 const conflictPage=await browser.newPage();
 await conflictPage.goto('chrome://extensions/shortcuts');
 await conflictPage.getByRole('button',{name:'Edit shortcut '+label+' for REDOWN',exact:true}).click();
 input('key','Control_L','Shift_L','y');
 await delay(400);
 const conflict=await commands();
 assert(conflict.filter(row=>row.shortcut==='Ctrl+Shift+Y').length<=1);
 console.log(JSON.stringify({state:'PASS',browser:browser.browser().version(),experimental,command,
  permissionChanges:false,installed,customized:'Ctrl+Shift+K',shelfClosed:true,localSignedOut:{bytes:bytes.length,sha256:hash(bytes),completion:'Chrome download complete'},
  crossOriginGrantInvalidated:true,newTabNeedsOwnGesture:true,restartPreservedBinding:true,
  conflict:conflict.filter(row=>[command,'screenshot.capture.ctrl-shift-y'].includes(row.name))},null,2));
}finally{
 await browser?.close();
 await new Promise(resolve=>site.close(resolve));
 await rm(profile,{recursive:true,force:true,maxRetries:5});
}
