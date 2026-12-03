import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,mkdir,copyFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';

const root=await mkdtemp(join(tmpdir(),'redown-3344-oauth-'));
const extension=join(root,'identity-fixture');
const evidence=process.env.REDOWN_AUTH_EVIDENCE??'work/chrome-auth-popup.json';
const packaged=resolve(process.env.REDOWN_SHELF_PACKAGE??'dist/click2cloud');
const report={status:'FAIL',checks:[]};
const server=createServer((request,response)=>{
 const url=new URL(request.url,'http://127.0.0.1');
 if(url.pathname==='/complete'){
  const nonce=url.searchParams.get('state'),id=url.searchParams.get('extension');
  if(nonce==='second'&&/^[a-p]{32}$/.test(id)){
   response.writeHead(302,{location:'https://'+id+'.chromiumapp.org/?state=second&code=fixture'});
   return response.end();
  }
 }
 response.end('<!doctype html><title>Isolated OAuth popup</title>');
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const origin='http://127.0.0.1:'+server.address().port;
let context;
try{
 await mkdir(extension);
 await copyFile(join(packaged,'src/auth/chrome-auth-popup.mjs'),join(extension,'chrome-auth-popup.mjs'));
 await writeFile(join(extension,'manifest.json'),JSON.stringify({manifest_version:3,name:'Disposable Chrome Identity probe',
  version:'1',permissions:['identity'],host_permissions:['http://127.0.0.1/*'],background:{service_worker:'sw.mjs',type:'module'}}));
 await writeFile(join(extension,'sw.mjs'),`
  import {closeOwnedAuthPopup} from './chrome-auth-popup.mjs';
  globalThis.closeOwnedAuthPopup=closeOwnedAuthPopup;
  chrome.runtime.onMessage.addListener(()=>{});
 `);
 context=await chromium.launchPersistentContext(join(root,'profile'),{
  executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:false,viewport:null,
  ignoreDefaultArgs:['--disable-extensions'],
  args:['--no-sandbox','--disable-extensions-except='+extension,'--load-extension='+extension]});
 report.browser=context.browser().version();
 const worker=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:8000});
 const first=origin+'/pending?state=first';
 const innocent=await context.newPage();
 await innocent.goto(origin+'/pending?state=unrelated');
 await worker.evaluate(url=>{
  globalThis.firstOutcome='pending';
  globalThis.firstSettled=chrome.identity.launchWebAuthFlow({url,interactive:true}).then(
   ()=>{globalThis.firstOutcome='accepted';},()=>{globalThis.firstOutcome='rejected';});
 },first);
 const count=()=>worker.evaluate(async first=>(await chrome.windows.getAll({populate:true,windowTypes:['popup']}))
  .filter(window=>window.tabs?.some(tab=>tab.url===first)).length,first);
 for(let retry=0;retry<40&&!await count();retry++)await delay(100);
 assert.equal(await count(),1);
 assert.equal(await worker.evaluate(()=>closeOwnedAuthPopup(chrome,'http://127.0.0.1/unowned',firstSettled)),false);
 assert.equal(await count(),1);
 assert.equal(await worker.evaluate(url=>closeOwnedAuthPopup(chrome,url,firstSettled),first),true);
 assert.equal(await worker.evaluate(()=>firstOutcome),'rejected');
 assert.equal(await count(),0);
 assert.equal(await innocent.title(),'Isolated OAuth popup');
 const second=await worker.evaluate(async origin=>{
  const url=origin+'/complete?state=second&extension='+chrome.runtime.id;
  const response=await chrome.identity.launchWebAuthFlow({url,interactive:true});
  const callback=new URL(response);
  return callback.searchParams.get('state')==='second'&&callback.searchParams.get('code')==='fixture';
 },origin);
 assert(second);
 report.checks.push({status:'PASS',gate:'real Chrome Identity rejects retired popup and completes a replacement callback',
  exactPopup:true,unrelatedPageRetained:true,oldPopupCountAfterClose:0,syntheticProvider:true});
 report.checks.push({status:'NOT_TESTED',gate:'live or redirected provider windows and Google getAuthToken cancellation',
  limitation:'Loopback authorization holds its original URL and uses launchWebAuthFlow.'});
 report.status='PASS';
}catch(error){
 report.error=error.message.replaceAll(root,'<disposable profile>').replaceAll(origin,'<loopback>');
 process.exitCode=1;
}finally{
 await context?.close();
 await new Promise(ok=>server.close(ok));
 await rm(root,{recursive:true,force:true});
 await mkdir(resolve(evidence,'..'),{recursive:true});
 await writeFile(evidence,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}
