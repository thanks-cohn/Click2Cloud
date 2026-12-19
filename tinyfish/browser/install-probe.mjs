import { chromium } from 'playwright-core';
import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const dir = resolve(process.argv[2] || 'dist/click2cloud');
const manifest = JSON.parse(await readFile(resolve(dir,'manifest.json'),'utf8'));
const profile = await mkdtemp(resolve(tmpdir(),'redown-browser-qa-'));
const result = {status:'BLOCKED', expectedVersion:manifest.version, serviceWorker:false, installedManifest:false, extensionPage:'NOT_RUN', nativeToolbar:'NOT_RUN', nativeMenu:'NOT_RUN'};
let context;
try {
  context = await chromium.launchPersistentContext(profile,{channel:'chromium',headless:false, args:[`--disable-extensions-except=${dir}`,`--load-extension=${dir}`],timeout:20000});
  const worker = context.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://')) || await context.waitForEvent('serviceworker',{predicate:w=>w.url().startsWith('chrome-extension://'),timeout:15000});
  const expectedId = manifest.key ? createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest('hex').slice(0,32).replace(/[0-9a-f]/g,x=>String.fromCharCode(97+parseInt(x,16))) : null;
  const actual = await worker.evaluate(()=>({id:chrome.runtime.id,manifest:chrome.runtime.getManifest()}));
  result.serviceWorker = true;
  result.extensionId=actual.id;
  result.installedManifest=actual.manifest.version===manifest.version && actual.manifest.name===manifest.name && (!expectedId || actual.id===expectedId);
  if(!result.installedManifest){result.status='FAIL';throw Error('Installed manifest identity mismatch');}
  const entry = manifest.action?.default_popup;
  if(entry){
    const page=await context.newPage();
    await page.goto(new URL(entry,'chrome-extension://'+actual.id+'/').href,{timeout:10000});
    const body=(await page.locator('body').innerText({timeout:5000})).trim();
    if(!body)throw Error('Extension page body empty');
    result.extensionPage='PASS';
    result.pageTitle=await page.title();
  }
  result.status='PASS';
} catch(e){result.error=e.name+': '+e.message; if(result.status!=='FAIL')result.status='BLOCKED';}
finally{
  try{await context?.close();await rm(profile,{recursive:true,force:true});result.cleanup='PASS';}catch{result.cleanup='BLOCKED';result.status='BLOCKED';}
  console.log(JSON.stringify(result,null,2));
  if(result.status!=='PASS')process.exitCode=2;
}
