// Installed MV3 and native Alt+Q. Chrome's identity response and the provider
// HTTPS server are disposable fixtures. Unmapped network hosts are denied.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:https';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';
import {AUTH_SCOPES} from '../src/basic/lib/auth.js';
import {dropboxHash} from '../src/basic/providers/index.js';

const profile=await mkdtemp(join(tmpdir(),'redown-basic-screenshot-'));
const key=join(profile,'key.pem'),cert=join(profile,'cert.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=screenshot-fixture.example',
 '-days','1','-keyout',key,'-out',cert],{stdio:'ignore'});
const extension=resolve('dist/click2cloud'),site='screenshot-fixture.example',account='isolated-account',root='2345678';
const targets=['google','onedrive','dropbox'];
const scope=provider=>AUTH_SCOPES[provider].join(' ');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const evidence={screenshots:[]};
let fixture;
const server=createServer({key:await readFile(key),cert:await readFile(cert)},async(req,res)=>{
 const url=new URL(req.url,'https://'+req.headers.host);
 const json=(data,status=200,headers={})=>res.writeHead(status,{'content-type':'application/json',...headers}).end(JSON.stringify(data));
 const path=url.pathname,provider=fixture.provider;
 try{
  if(url.hostname===site)return res.writeHead(200,{'content-type':'text/html'}).end('<title>Local PNG fixture</title><body style="background:#572987">Screenshot fixture</body>');
  if(url.hostname==='api.cloudflare.com'){fixture.cloudflare++;return json({success:false},503);}
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const body=Buffer.concat(chunks),method=req.method;
  if(path.endsWith('/oauth2/token')||path.endsWith('/oauth2/v2.0/token'))
   return json({access_token:'disposable-fixture-token',refresh_token:'disposable-fixture-refresh',expires_in:3600,scope:scope(provider)});
  if(path.endsWith('/about'))return json({user:{permissionId:account}});
  if(path==='/v1.0/me')return json({id:account});
  if(path.endsWith('/drive/root'))return json({id:root});
  if(path.endsWith('/get_current_account'))return json({account_id:account,root_info:{home_namespace_id:root}});
  if(path.endsWith('/list_folder'))return json({entries:[],has_more:false});
  if(path==='/upload/drive/v3/files'&&method==='POST'){
   const data=JSON.parse(body);assert.deepEqual(data.parents,['root']);fixture.filename=data.name;
   return json({},200,{location:'https://www.googleapis.com/upload/drive/fixture'});
  }
  if(path.endsWith('/createUploadSession')){
   assert(path.includes('/items/'+root+':/'));
   fixture.filename=decodeURIComponent(path.split(':/')[1]);
   return json({uploadUrl:'https://fixture.sharepoint.com/put'});
  }
  if(path.endsWith('/upload_session/start'))return json({session_id:'fixture-session'});
  if(path.endsWith('/upload_session/finish')){
   const path=JSON.parse(req.headers['dropbox-api-arg']).commit.path;
   assert(/^\/Screenshot-[^/]+\.png$/.test(path));fixture.filename=path.slice(1);fixture.png=body;
  }
  if(method==='PUT'){
   fixture.png=body;
   return json({id:'object-fixture',name:fixture.filename},201);
  }
  if(provider==='dropbox'&&fixture.png)
   return json({'.tag':'file',id:'id:fixture',rev:'rev',name:fixture.filename,size:fixture.png.length,
    content_hash:await dropboxHash(fixture.png),path_display:'/'+fixture.filename});
  if(provider==='onedrive'&&fixture.png)
   return json({id:'object-fixture',name:fixture.filename,size:fixture.png.length,parentReference:{id:root},file:{hashes:{sha256Hash:digest(fixture.png)}}});
  if(provider==='google'&&fixture.png)
   return json({id:'object-fixture',name:fixture.filename,size:String(fixture.png.length),trashed:false,sha256Checksum:digest(fixture.png)});
  return json({},404);
 }catch(error){fixture.error=error.message;return json({},500);}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
const wait=async(fn,label)=>{
 for(let i=0;i<100;i++){const result=await fn();if(result)return result;await delay(100);}
 throw Error('Timeout: '+label+' '+JSON.stringify({provider:fixture.provider,error:fixture.error,receivedPng:!!fixture.png}));
};
try{
 for(const provider of targets){
  fixture={provider,cloudflare:0};
  const context=await chromium.launchPersistentContext(join(profile,provider),{headless:false,
   executablePath:process.env.C2C_CHROME_EXECUTABLE,viewport:null,ignoreDefaultArgs:['--disable-extensions'],
   args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors','--window-size=1200,850',
    '--disable-extensions-except='+extension,'--load-extension='+extension,
    '--host-resolver-rules='+[site,'www.googleapis.com','api.dropboxapi.com','content.dropboxapi.com','graph.microsoft.com',
     'login.microsoftonline.com','fixture.sharepoint.com','api.cloudflare.com'].map(host=>'MAP '+host+' 127.0.0.1:'+port).join(', ')+', MAP * ~NOTFOUND']});
  try{
   const sw=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:12000});
   await sw.evaluate(()=>{
    chrome.identity.getAuthToken=async ({scopes})=>({token:'disposable-fixture-token',grantedScopes:scopes});
    chrome.identity.launchWebAuthFlow=async ({url})=>{
     const request=new URL(url),cb=new URL(request.searchParams.get('redirect_uri'));
     cb.searchParams.set('state',request.searchParams.get('state'));
     cb.searchParams.set('code','disposable-fixture-code');return cb.href;
    };
   });
   const accountName={google:'Google Drive',onedrive:'OneDrive',dropbox:'Dropbox'}[provider];
   const app=await context.newPage();
   await app.goto('chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html');
   const card=app.getByRole('region',{name:accountName,exact:true});
   await card.getByRole('button',{name:'Connect',exact:true}).click();
   await card.getByRole('button',{name:'Connected',exact:true}).waitFor({timeout:10000});
   await app.locator('#header-more').click();
   await app.getByRole('menuitem',{name:'Screenshots',exact:true}).click();
   await app.locator('[data-default-target]:enabled').waitFor({timeout:8000});
   assert.equal(await app.locator('[data-default-target]').inputValue(),'');
   assert((await app.locator('[data-default-target]').innerText()).includes(accountName));
   await app.close();
   const page=context.pages()[0];await page.goto('https://'+site+'/');await page.bringToFront();
   execFileSync('python3',['tests/fixtures/screenshot-x11.py','focus']);
   execFileSync('python3',['tests/fixtures/screenshot-x11.py','key','Alt_L','q']);
   const job=await wait(async()=>sw.evaluate(async()=> (await click2cloud.current.readScreenshotReceipts()).find(row=>row.finishedAt)),
    'native screenshot publication');
   assert.equal(job.state,'confirmed',JSON.stringify({code:job.code,outputs:job.outputs}));
   assert.equal(job.plan.outputs.length,1);assert.equal(job.plan.outputs[0].target.provider,provider);
   assert.equal(job.outputs[0].destination.accountId,account);
   assert.equal(digest(fixture.png),job.captured.sha256);
   const history=await context.newPage();
   await history.goto('chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html');
   await history.locator('#header-more').click();
   await history.getByRole('menuitem',{name:'History',exact:true}).click();
   await history.locator(`[data-provider="${provider}"]`).filter({hasText:fixture.filename}).waitFor({timeout:10000});
   const exported=await history.evaluate(async ({operationId,outputId})=>{
    const request=(method,params)=>chrome.runtime.sendMessage({channel:'screenshot',method,params});
    const locate=await request('history-output',{operationId,outputId});
    const call=async(method,params)=>{
     const reply=await chrome.runtime.sendMessage({channel:'recorder',version:2,method,params});
     if(reply.state!=='completed')throw Error(reply.code);
     return reply.data;
    };
    await call('debug',{enabled:true});
    const snapshot=await call('snapshot',{scope:'screenshot-to-cloud'});
    const {exportComplete}=await import('/src/recorder/export.mjs');
    const {unzipSync,strFromU8}=await import('/src/basic/vendor/fflate.js');
    const archive=await exportComplete({snapshot,privacy:'RAW',consent:true,getPage:params=>call('page',{...params,snapshotId:snapshot.id})});
    const files=unzipSync(new Uint8Array(await archive.blob.arrayBuffer()));
    const raw=JSON.parse(strFromU8(files['screenshot-receipts.jsonl']).trim());
    return {locate,raw};
   },{operationId:job.plan.operationId,outputId:job.outputs[0].outputId});
   assert.equal(exported.locate.data.confirmed,true);
   assert.equal(exported.raw.outputs[0].provider,provider);
   assert.equal(exported.raw.outputs[0].actualDestination.accountId,account);
   assert.equal(exported.raw.outputs[0].providerAcknowledged,true);
   assert.equal(exported.raw.captured.sha256,job.captured.sha256);
   assert.deepEqual(exported.raw.traceGaps,[]);
   assert.equal(fixture.cloudflare,0);
   evidence.screenshots.push({provider,bytes:fixture.png.length,sha256:job.captured.sha256,cloudflareRequests:fixture.cloudflare,
    proof:job.outputs[0].verification,visibleDefault:true,actualAltQ:true,guiFixtureLogin:true,history:true,rawExport:true});
  }finally{await context.close();}
 }
}finally{
 await new Promise(resolve=>server.close(resolve));
 await rm(profile,{recursive:true,force:true});
 const result=JSON.stringify(evidence,null,2)+'\n';
 if(process.env.C2C_BASIC_SCREENSHOT_EVIDENCE)await writeFile(process.env.C2C_BASIC_SCREENSHOT_EVIDENCE,result);
 console.log(result);
}
