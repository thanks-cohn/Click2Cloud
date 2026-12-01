import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:https';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {dropboxHash} from '../src/basic/providers/index.js';

const packageRoot=resolve(process.env.C2C_EXTENSION_PATH??'dist/click2cloud');
const customizeShortcut=process.env.C2C_SCREENSHOT_CUSTOMIZE==='1';
const profile=await mkdtemp(join(tmpdir(),'redown-part-a-'));
const cert=join(profile,'cert.pem'),key=join(profile,'key.pem');
const site='screenshot.example.test';
const providerHosts=[site,'www.googleapis.com','api.dropboxapi.com','content.dropboxapi.com','graph.microsoft.com','qa.sharepoint.com','api.cloudflare.com'];
const fixtures=new URL('../codex/2026-11-30-silent-auth-recovery/',import.meta.url);
const manifest=await readFile(new URL('shortcuts-manifest.example.json',fixtures),'utf8');
const screenshotManifest=await readFile(new URL('screenshot-manifest.example.json',fixtures),'utf8');
const account='a'.repeat(32),session='2c200000-0000-4000-8000-000000000001';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const uploads=[],sessions=new Map(),errors=[];
let r2='denied',staleGoogle=false,oneDriveInterrupted=false;
const win=(ms=100)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(read,message){
 for(let n=0;n<180;n++){const value=await read();if(value)return value;await win();}
 throw Error('Timed out '+message);
}
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN='+site,'-days','1','-keyout',key,'-out',cert],{stdio:'ignore'});
const server=createServer({key:await readFile(key),cert:await readFile(cert)},async(req,res)=>{
 const url=new URL('https://'+req.headers.host+req.url),path=decodeURIComponent(url.pathname);
 const json=(data,status=200)=>res.writeHead(status,{'content-type':'application/json'}).end(JSON.stringify(data));
 const body=async()=>{
  const chunks=[];
  for await(const chunk of req)chunks.push(chunk);
  return Buffer.concat(chunks);
 };
 const publish=(provider,id,where,name,bytes)=>{
  assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  assert(!uploads.some(row=>row.provider===provider&&row.id===id));
  const row={provider,id,where,name,bytes:bytes.length,sha256:sha(bytes),data:bytes};
  uploads.push(row);
  return row;
 };
 try{
  if(url.hostname===site)return res.writeHead(200,{'content-type':'text/html'}).end(
   '<title>Screenshot fixture</title><body style="background:#4677ae"><h1>One frozen viewport</h1></body>');
  if(url.hostname==='www.googleapis.com'){
   if(path.endsWith('/about'))return json({user:{permissionId:'qa-drive'}});
   if(path==='/drive/v3/files')return json({files:[{id:'google-redown',name:'redown',
    mimeType:'application/vnd.google-apps.folder',trashed:false,capabilities:{canAddChildren:true}}]});
   if(path==='/upload/drive/v3/files'){
    const {name,parents}=JSON.parse(await body()),id='google-'+crypto.randomUUID();
    if(staleGoogle&&parents[0]==='google-redown')return json({error:'fixture-folder-removed'},404);
    sessions.set(id,{name,where:parents[0]});
    return res.writeHead(200,{location:'https://www.googleapis.com/upload/drive/session/'+id}).end();
   }
   const id=path.split('/').at(-1);
   if(path.startsWith('/upload/drive/session/')){
    const {name,where}=sessions.get(id);
    publish('google',id,where,name,await body());
    return json({id});
   }
   const row=uploads.find(row=>row.id===id);
   if(row&&url.searchParams.get('alt')==='media')return res.writeHead(200,{'content-type':'image/png','content-length':row.bytes}).end(row.data);
   if(row)return json({id,name:row.name,parents:[row.where],size:row.bytes,trashed:false,sha256Checksum:row.sha256});
  }
  if(url.hostname==='api.dropboxapi.com'){
   if(path==='/2/users/get_current_account')return json({account_id:'qa-dropbox',root_info:{home_namespace_id:'701'}});
   if(path==='/2/files/list_folder')return json({entries:[],has_more:false});
   const {path:reference}=JSON.parse(await body());
   if(reference==='/redown')return json({'.tag':'folder',id:'fixture-folder',path_lower:'/redown'});
   const row=uploads.find(row=>row.id===reference);
   if(row)return json({'.tag':'file',id:row.id,rev:'fixture-rev',name:row.name,size:row.bytes,
    path_display:row.where,path_lower:row.where.toLowerCase(),content_hash:await dropboxHash(row.data)});
  }
  if(url.hostname==='content.dropboxapi.com'){
   if(path.endsWith('/start'))return json({session_id:'dropbox-'+crypto.randomUUID()});
   if(path.endsWith('/finish')){
    const {cursor,commit}=JSON.parse(req.headers['dropbox-api-arg']);
    const name=commit.path.split('/').at(-1);
    const row=publish('dropbox','id:'+cursor.session_id,commit.path,name,await body());
    return json({id:row.id,rev:'fixture-rev',name,size:row.bytes,content_hash:await dropboxHash(row.data)});
   }
  }
  if(url.hostname==='graph.microsoft.com'){
   if(path==='/v1.0/me')return oneDriveInterrupted?json({error:'fixture-unavailable'},503):json({id:'qa-onedrive'});
   if(path==='/v1.0/me/drive/root')return json({id:'qa-drive-root'});
   if(path==='/v1.0/me/drive/root:/redown')return json({id:'graph-redown',name:'redown',folder:{},parentReference:{id:'qa-drive-root'}});
   if(path.endsWith('/createUploadSession')){
    const parts=path.split('/'),where=parts.at(-3).slice(0,-1),{item}=JSON.parse(await body());
    const id='onedrive-'+crypto.randomUUID();
    sessions.set(id,{name:item.name,where});
    return json({uploadUrl:'https://qa.sharepoint.com/'+id});
   }
   const id=path.split('/').at(-1);
   const row=uploads.find(row=>row.id===id);
   if(row)return json({id,name:row.name,size:row.bytes,parentReference:{id:row.where},file:{hashes:{sha256Hash:row.sha256}}});
  }
  if(url.hostname==='qa.sharepoint.com'){
   const id=path.slice(1),{name,where}=sessions.get(id);
   assert.equal(req.headers.authorization,undefined);
   publish('onedrive',id,where,name,await body());
   return json({id,name},201);
  }
  if(url.hostname==='api.cloudflare.com'){
   const prefix='/client/v4/accounts/'+account+'/r2/buckets/qa-screenshots';
   if(path===prefix)return json({success:true,result:{name:'qa-screenshots'}});
   if(path.startsWith(prefix+'/objects/')){
    const id=path.slice((prefix+'/objects/').length);
    if(req.method==='PUT'){
     const data=await body();
     if(r2==='denied')return json({success:false,errors:[{code:10000}]},503);
     const row=publish('cloudflare',id,'qa-screenshots',id,data);
     return json({success:true,result:{key:id,size:String(row.bytes)}});
    }
    const row=uploads.find(row=>row.id===id);
    if(row)return res.writeHead(200,{'content-type':'image/png','content-length':row.bytes,etag:'"'+row.sha256+'"'}).end(row.data);
    return json({success:false,errors:[{code:10007}]},404);
   }
   return json({success:true,result:[]});
  }
  errors.push({host:url.hostname,path,method:req.method});
  return json({fixture:'unexpected request'},404);
 }catch(error){errors.push(error.message);return json({fixture:'failure'},500);}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const records=[];
let browser;
try{
 browser=await chromium.launchPersistentContext(profile,{headless:false,
  executablePath:process.env.C2C_CHROME_EXECUTABLE??'/usr/bin/chromium',timeout:25000,viewport:null,
  ignoreDefaultArgs:['--disable-extensions'],args:['--no-sandbox','--disable-gpu','--no-proxy-server','--ignore-certificate-errors',
   '--window-position=0,0','--window-size=1280,900','--disable-extensions-except='+packageRoot,'--load-extension='+packageRoot,
   '--host-resolver-rules='+providerHosts.map(host=>'MAP '+host+' 127.0.0.1:'+server.address().port).join(',')]});
 const worker=browser.serviceWorkers()[0]??await browser.waitForEvent('serviceworker',{timeout:10_000});
 const input=(...args)=>execFileSync(process.env.C2C_SCREENSHOT_PYTHON??'python3',['tests/fixtures/screenshot-x11.py',...args]);
 const page=browser.pages()[0]??await browser.newPage();
 let keyAssignment;
 if(customizeShortcut){
  const settings=await browser.newPage();
  await settings.goto('chrome://extensions/shortcuts');
  await settings.getByRole('button',{name:'Edit shortcut Capture a screenshot to cloud for REDOWN',exact:true}).click();
  input('key','Control_L','Shift_L','k');
  keyAssignment=await until(async()=>(await worker.evaluate(()=>chrome.commands.getAll())).find(command=>
   command.name==='screenshot.capture.alt-q'&&command.shortcut==='Ctrl+Shift+K'),'effective customized Chrome command');
  await settings.close();
 }
 await page.goto('https://'+site+'/');
 await page.bringToFront();
 await page.locator('h1').click();
 input('focus');
 const call=async(method,params={})=>{
  const answer=await worker.evaluate(({method,params})=>click2cloud.api.invoke({version:'3+1.1',method,params},'gui'),{method,params});
  assert.equal(answer.state,'completed',JSON.stringify(answer));
  return answer.data;
 };
 await worker.evaluate(async ()=>{
  const expiresAt=Date.now()+3600_000;
  const stored=(identity,scopes)=>({connected:true,accessToken:'local-fixture',refreshToken:'local-fixture',expiresAt,identity,scopes});
  chrome.identity.getAuthToken=async({interactive,scopes})=>{
   if(interactive)throw Error('Unexpected interactive login in test');
   return {token:'local-fixture',grantedScopes:scopes};
  };
  await chrome.storage.local.set({
   'redownRemoteBasicV1:auth:google':stored(['qa-drive'],['https://www.googleapis.com/auth/drive.file']),
   'redownRemoteBasicV1:auth:dropbox':stored(['qa-dropbox','701'],['account_info.read','files.metadata.read','files.content.write']),
   'redownRemoteBasicV1:auth:onedrive':stored(['qa-onedrive','qa-drive-root'],['Files.ReadWrite','User.Read','offline_access']),
  });
 });
 const valid=await call('validateConfigurationManifest',{json:manifest});
 assert.equal(valid.ruleCount,5);
 const initial=await call('previewConfigurationManifest',{json:manifest});
 assert.equal(initial.decisionRequired,false);
 assert.equal(initial.results.filter(row=>row.ready).length,4,JSON.stringify(initial.results));
 const applied=await call('applyConfigurationManifest',{draftId:initial.draftId,previewToken:initial.previewToken});
 const scoped=await call('exportConfigurationManifest',{kind:'redown.screenshot-manifest'});
 const unified=await call('exportConfigurationManifest',{kind:'redown.shortcuts-manifest'});
 assert.deepEqual(scoped.manifest.screenshots,unified.manifest.screenshots);
 assert.deepEqual(scoped.manifest.screenshots.rules,JSON.parse(screenshotManifest).screenshots.rules);
 assert.equal(uploads.length,0);
 const read=()=>worker.evaluate(()=>click2cloud.current.readScreenshotReceipts());
 async function gesture(label){
  const existing=new Set((await read()).map(row=>row.plan.operationId));
  assert.equal(await worker.evaluate(async()=>(await chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']})).length),0);
  if(keyAssignment)input('key','Control_L','Shift_L','k');
  else input('key','Alt_L','q');
  const captured=await until(async()=>(await read()).find(row=>row.finishedAt&&!existing.has(row.plan.operationId)),label);
  assert.equal(captured.trace.filter(event=>event.stage==='PNG_CAPTURED').length,1);
  records.push({label,operationId:captured.plan.operationId,state:captured.state,configured:captured.plan.outputs.length,
   bytes:captured.captured?.bytes,sha256:captured.captured?.sha256,
   outputs:captured.outputs.map(({destination,state,code,checksum,verification})=>({destination,state,code,checksum,verification}))});
  return captured;
 }
 let before=uploads.length;
 const disconnected=await gesture('Cloudflare disconnected');
 assert.equal(disconnected.state,'partial',JSON.stringify(disconnected.outputs));
 assert.deepEqual(uploads.slice(before).map(row=>row.provider).sort(),['dropbox','google','onedrive']);
 assert.equal(uploads.find(row=>row.provider==='google').where,'root');
 assert.equal(uploads.find(row=>row.provider==='onedrive').where,'qa-drive-root');
 assert(uploads.every(row=>row.sha256===disconnected.captured.sha256));
 await worker.evaluate(async ({account,session})=>{
  await chrome.storage.local.set({click2cloudOAuth:{sessionId:session,accessToken:'fixture-only',expiresAt:Date.now()+3600_000,
   scopes:['workers-r2.read','workers-r2.write','workers-r2-bucket-item.read','workers-r2-bucket-item.write'],
   scopeEvidence:'provider-returned',accounts:[{id:account,name:'Local fixture'}]}});
 },{account,session});
 await win(1000);
 before=uploads.length;
 const failing=await gesture('Cloudflare connected, PUT unavailable');
 assert.equal(failing.state,'partial',JSON.stringify(failing.outputs));
 const second=uploads.slice(before);
 assert.deepEqual(second.map(row=>row.provider).sort(),['dropbox','google','google','onedrive']);
 assert.deepEqual(second.filter(item=>item.provider==='google').map(item=>item.where).sort(),['google-redown','root']);
 assert(second.some(item=>item.provider==='dropbox'&&item.where.startsWith('/redown/')));
 assert(second.every(row=>row.sha256===failing.captured.sha256));
 assert.equal(failing.captured.sha256,disconnected.captured.sha256);
 assert.notEqual(failing.plan.captureId,disconnected.plan.captureId);
 await win(650);
 r2='ready';
 before=uploads.length;
 const healthy=await gesture('All four providers');
 assert.equal(healthy.state,'confirmed',JSON.stringify(healthy.outputs));
 assert.deepEqual(uploads.slice(before).map(row=>row.provider).sort(),['cloudflare','dropbox','google','google','onedrive']);
 assert(uploads.slice(before).every(row=>row.sha256===healthy.captured.sha256));
 await win(650);
 staleGoogle=true;
 before=uploads.length;
 const converged=await gesture('Prepared Google folder rejected before publication');
 assert.equal(converged.state,'confirmed');
 assert.equal(converged.coalescedOutputs.length,1);
 assert.deepEqual(uploads.slice(before).filter(row=>row.provider==='google').map(row=>row.where),['root']);
 staleGoogle=false;
 const basicOnly=JSON.parse(screenshotManifest);
 for(const rule of basicOnly.screenshots.rules)rule.destinations=rule.destinations.filter(target=>target.provider!=='cloudflare');
 const more=[{provider:'dropbox',accountId:'qa-dropbox',rootId:'701',mode:'direct'},
  {provider:'onedrive',accountId:'qa-onedrive',rootId:'qa-drive-root',mode:'redown'}];
 basicOnly.screenshots.rules[1].destinations.push(...more);
 const basicPlan=await call('previewConfigurationManifest',{json:JSON.stringify(basicOnly),policy:'replace'});
 await call('applyConfigurationManifest',{draftId:basicPlan.draftId,previewToken:basicPlan.previewToken,replaceConfirmed:true});
 await worker.evaluate(()=>chrome.storage.local.remove('click2cloudOAuth'));
 await win(650);
 const only=await gesture('Basic-only routes with Cloudflare disconnected');
 assert.equal(only.state,'confirmed');
 assert(only.plan.outputs.every(output=>output.target.provider!=='cloudflare'));
 await win(650);
 before=uploads.length;
 const prepared=await gesture('Basic-only after both optional folders prepare');
 assert.equal(prepared.state,'confirmed');
 assert.deepEqual(uploads.slice(before).filter(row=>row.provider==='onedrive').map(row=>row.where).sort(),['graph-redown','qa-drive-root']);
 assert.deepEqual(uploads.slice(before).filter(row=>row.provider==='dropbox').map(row=>row.where.split('/').slice(0,-1).join('/')).sort(),['','/redown']);
 const app=await browser.newPage();
 await app.goto(worker.url().split('/extension/')[0]+'/extension/app.html');
 const screenshotCall=(method,params)=>app.evaluate(({method,params})=>chrome.runtime.sendMessage({channel:'screenshot',method,params}),{method,params});
 const googleOutput=prepared.plan.outputs.find(output=>output.target.provider==='google');
 const lookup={operationId:prepared.plan.operationId,outputId:googleOutput.outputId};
 const history=await screenshotCall('history-output',lookup);
 assert.equal(history.state,'completed',JSON.stringify(history));
 assert.equal(history.data.target.provider,'google');
 assert.equal(history.data.object.size,prepared.captured.bytes);
 const preview=await screenshotCall('history-preview',{...lookup,requestId:crypto.randomUUID()});
 assert.equal(preview.state,'completed',JSON.stringify(preview));
 assert.equal(sha(Buffer.from(preview.data.preview.split(',')[1],'base64')),prepared.captured.sha256);
 await page.bringToFront();input('focus');
 await win(650);
 oneDriveInterrupted=true;
 const interrupted=await gesture('A Basic provider becomes unavailable after capture');
 assert.equal(interrupted.state,'partial');
 const unsettled=interrupted.outputs.filter(row=>row.state!=='confirmed');
 assert.equal(unsettled.length,2);
 assert(unsettled.every(row=>row.code==='AUTH_READINESS_HTTP'&&row.recoverable));
 oneDriveInterrupted=false;
 before=uploads.length;
 const retried=await screenshotCall('retry',{operationId:interrupted.plan.operationId});
 assert.equal(retried.state,'completed');
 assert.equal(retried.data.state,'confirmed');
 assert.equal(retried.data.trace.filter(event=>event.stage==='PNG_CAPTURED').length,1);
 assert.deepEqual(uploads.slice(before).map(row=>row.provider).sort(),['onedrive','onedrive']);
 assert(uploads.slice(before).every(row=>row.sha256===interrupted.captured.sha256));
 await app.close();
 const build=await worker.evaluate(async()=>(await click2cloud.api.invoke({version:'3+1.1',method:'describeCapabilities',params:{}},'gui')).data.build);
 console.log(JSON.stringify({state:'PASS',browser:browser.browser().version(),build,manifestReceipt:applied.revisions,records,
  keyAssignment,historyLookup:history.data.target.provider,historyPreview:'verified original PNG digest',
  retry:{state:retried.data.state,providers:['onedrive'],publications:uploads.length-before,captures:1},
  uploads:uploads.map(({data,...row})=>row),fixtureErrors:errors},null,2));
} catch(error) {
 console.error(JSON.stringify({state:'FAIL',error:error.message,records,fixtureErrors:errors},null,2));
 throw error;
} finally {
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
 await rm(profile,{recursive:true,force:true,maxRetries:5});
}
