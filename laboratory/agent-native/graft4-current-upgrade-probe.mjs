// Compare synthetic CURRENT state across versions in a disposable browser profile.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';

const require=createRequire(resolve('package.json'));
const {chromium}=require('playwright-core');
const roots={base:resolve(process.argv[2]),incoming:resolve(process.argv[3]),candidate:resolve(process.argv[4])};
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://fixture').pathname;
 if(pathname==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<title>Isolated ReDown version upgrade fixture</title>');
 const [_,label,...rest]=pathname.split('/');
 if(!Object.hasOwn(roots,label))return res.writeHead(404).end();
 const root=roots[label], path=resolve(root,rest.join('/'));
 if(!path.startsWith(root+'/')||!/\.(mjs|js|json)$/.test(path))return res.writeHead(404).end();
 try{res.writeHead(200,{'Content-Type':path.endsWith('.json')?'application/json':'text/javascript'}).end(await readFile(path));}
 catch{res.writeHead(404).end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const profile=await mkdtemp(join(tmpdir(),'redown-i2-upgrade-'));
const options={executablePath:'/usr/bin/chromium',headless:true};
const open=async()=> {
 const context=await chromium.launchPersistentContext(profile,options);
 const page=await context.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 return {context,page};
};
let browser;
try {
 browser=await open();
 const before=await browser.page.evaluate(async()=>{
  const records=[];
  for(const label of ['base','incoming']){
   const {createCurrentStore}=await import('/'+label+'/src/persistence/current-store.mjs');
   const {qaFixture}=await import('/'+label+'/tests/fixtures/menu-manifest.mjs');
   const {exportMenuManifest}=await import('/'+label+'/src/manifest/export.mjs');
   const c=createCurrentStore({dbName:'i2-upgrade-'+label});
   const initial=await c.read(), config=qaFixture({extra:true});
   await c.commitProduct({...config,expectedRevision:initial.product.revision,idempotencyKey:'seed',fingerprint:'fixture-export'});
   await c.setDesiredGeneration(42,{expectedGeneration:0});
   await c.acknowledgeGeneration(42);
   const state=await c.read(), receipt=await c.findRetry('seed'), manifest=exportMenuManifest(state);
   records.push({label,state,receipt,manifest});
   await c.close();
  }
  return records;
 });
 await browser.context.close();
 browser=await open();
 const after=await browser.page.evaluate(async old=>{
  const {createCurrentStore}=await import('/candidate/src/persistence/current-store.mjs');
  const {parseManifest}=await import('/candidate/src/manifest/schema.mjs');
  const result=[];
  for(const row of old){
   const c=createCurrentStore({dbName:'i2-upgrade-'+row.label,readEstablishment:async()=>({nativeGeneration:42})});
   const state=await c.read(),receipt=await c.findRetry('seed');
   const parsed=parseManifest(JSON.stringify(row.manifest));
   const endpoint=parsed.simple[0].path??parsed.simple[0].prefix??parsed.simple[0].target;
   result.push({label:row.label,state,receipt,manifestAccepted:parsed.simple.length===row.manifest.simple.length,endpoint});
   await c.close();
  }
  return result;
 },before);
 for(let i=0;i<after.length;i++){
  assert.deepEqual(after[i].state,before[i].state,before[i].label+' CURRENT');
  assert.deepEqual(after[i].receipt,before[i].receipt,before[i].label+' receipt');
  assert.equal(after[i].manifestAccepted,true);
  assert.equal(after[i].state.generation.applied,42);
 }
 console.log(JSON.stringify({status:'PASS',environment:'Chromium 156 loopback, same disposable profile, process closed and reopened, actual IndexedDB with injected native generation witness',
  cohorts:after.map(({label,state,receipt,manifestAccepted})=>({label,currentRevision:state.product.revision,
    generation:state.generation,modeCounts:Object.fromEntries(Object.entries(state.configs).map(([mode,data])=>[mode,(data.destinations??data.scopes).length])),
    exactConfigurationAndReceiptMatched:true,receiptFingerprint:receipt.fingerprint,manifestAccepted}))},null,2));
} finally {
 await browser?.context.close();
 server.close();
 await rm(profile,{recursive:true,force:true});
}
