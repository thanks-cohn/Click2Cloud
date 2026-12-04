// Chromium runs the packaged Settings component and the production API with isolated storage.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {createEngineApi} from '../src/api/service.mjs';
import {createScreenshotRules,screenshotManifestMaxBytes} from '../src/screenshot/rules.mjs';

const storage={
 values:{},
 async get(key){return {[key]:structuredClone(this.values[key])};},
 async set(values){Object.assign(this.values,structuredClone(values));}
};
const rules=createScreenshotRules({storage,authorizeTarget:async()=>assert.fail('Portable import must not provision or authorize a destination')});
const engine=createEngineApi({engine:{},current:{read:async()=>assert.fail('Unrelated configuration read')},
 screenshotSettings:()=>rules,authorize:request=>request.actor==='gui',confirm:request=>request.params.confirmed===true});
const invoke=(method,params={})=>engine.invoke({method,params,version:'3+1.1'},'gui');
const snapshot=async()=> (await invoke('exportScreenshotManifest')).data;
const candidate=await readFile(new URL('../codex/redown-3.35/manifests/mixed-local-cloud.json',import.meta.url),'utf8');
const server=createServer(async(request,response)=>{
 try{
  if(request.url==='/'){
   response.setHeader('Content-Type','text/html');
   return response.end(`<!doctype html><main></main><script type="module">
     import {screenshotManifestCard, mountScreenshotManifestPanel} from '/extension/screenshot-manifest-panel.mjs';
     const main=document.querySelector('main');
     main.innerHTML=screenshotManifestCard;
     mountScreenshotManifestPanel(main.firstElementChild,{api:async(method,params)=>{
       const {state,data,code}=await window.invoke(method,params);
       if(state!=='completed')throw Object.assign(Error(code),{code});
       return data;
     }});
   </script>`);
  }
  if(!/^\/(src|extension|right2cloud-module)\/[a-z0-9_./-]+\.m?js$/i.test(request.url)||request.url.includes('..')){
   response.writeHead(404).end();
   return;
  }
  const file=new URL('../dist/click2cloud'+request.url,import.meta.url);
  response.setHeader('Content-Type','text/javascript');
  response.end(await readFile(file));
 }catch{response.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',headless:true});
 const page=await browser.newPage({acceptDownloads:true});
 page.on("pageerror",error=>console.error(error.message));
 page.on("response",response=>{if(response.status()>=400)console.error(response.status(),response.url());});
 await page.exposeFunction('invoke',invoke);
 const load=async()=>{
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.getByRole('heading',{name:'Screenshot Manifest'}).waitFor();
 };
 const choose=text=>page.locator('input[type=file]').setInputFiles({name:'manifest.json',mimeType:'application/json',buffer:Buffer.from(text)});
 const expectStatus=text=>page.getByRole('status').filter({hasText:text}).waitFor();
 const replace=page.getByRole('button',{name:'Replace Configuration'});
 const virgin=await snapshot();
 await load();
 await choose(candidate);
 await replace.waitFor();
 assert.deepEqual(await snapshot(),virgin);
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.deepEqual(await snapshot(),virgin);
 await choose('{');
 await expectStatus('not a valid Screenshot Manifest');
 await choose('x'.repeat(screenshotManifestMaxBytes+1));
 await expectStatus('exceeds the size limit');
 assert.deepEqual(await snapshot(),virgin);

 await choose(candidate);
 await replace.waitFor();
 const prior=await readFile(new URL('../codex/redown-3.35/manifests/explicit-local.json',import.meta.url),'utf8');
 assert.equal((await invoke('applyScreenshotManifest',{json:prior,expectedRevision:0,confirmed:true})).state,'completed');
 const newer=await snapshot();
 await replace.click();
 await expectStatus('changed after validation');
 assert.deepEqual(await snapshot(),newer);

 await choose(candidate);
 await replace.click();
 await expectStatus('configuration saved with 2 rules');
 const saved=await snapshot();
 assert.notEqual(saved.revision,newer.revision);
 assert.deepEqual(JSON.parse(saved.json),{dedup:true,diagnosticsEnabled:true,defaultHandled:false,...JSON.parse(candidate)});
 await load();
 const downloaded=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export Manifest'}).click();
 const file=await downloaded;
 assert.equal(file.suggestedFilename(),'ReDown-Screenshot-Manifest.json');
 assert.equal(await readFile(await file.path(),'utf8'),saved.json);
 assert.deepEqual(await snapshot(),saved);
 console.log('PASS: packaged Screenshot Manifest component with production API and isolated storage. Validation, cancel, invalid/oversized input, stale revision, replacement, reload and exported bytes.');
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
