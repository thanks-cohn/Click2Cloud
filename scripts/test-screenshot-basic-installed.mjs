// Installed MV3 and both registered native commands. Chrome's identity response and the provider
// HTTPS server are disposable fixtures. Unmapped network hosts are denied.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cp,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:https';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright-core';
import {AUTH_SCOPES} from '../src/basic/lib/auth.js';
import {CLOUDFLARE_SCOPES} from '../src/auth/cloudflare-oauth.mjs';
import {dropboxHash} from '../src/basic/providers/index.js';
import {openInstalledShelf} from './installed-shelf-fixture.mjs';
import {basicDestinationFixture} from '../tests/fixtures/basic-destinations.mjs';

const profile=await mkdtemp(join(tmpdir(),'redown-basic-screenshot-'));
const key=join(profile,'key.pem'),cert=join(profile,'cert.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=screenshot-fixture.example',
 '-days','1','-keyout',key,'-out',cert],{stdio:'ignore'});
const extension=resolve(process.env.C2C_INSTALLED_EXTENSION??'dist/click2cloud'),site='screenshot-fixture.example',account='isolated-account',root='2345678';
const heldSetupOnly=process.env.C2C_HELD_CLOUDFLARE_SETUP_ONLY==='1';
const virginOnly=process.env.C2C_VIRGIN_SCREENSHOTS_ONLY==='1';
const virginBaseline=process.env.C2C_VIRGIN_BASELINE==='1';
const upgradeBase=process.env.C2C_SCREENSHOT_UPGRADE_BASE&&resolve(process.env.C2C_SCREENSHOT_UPGRADE_BASE);
const googleRegressionBase=process.env.C2C_GOOGLE_NATIVE_REGRESSION_BASE&&resolve(process.env.C2C_GOOGLE_NATIVE_REGRESSION_BASE);
const candidateVersion=JSON.parse(await readFile(join(extension,'manifest.json'))).version;
const startingVersion=upgradeBase?JSON.parse(await readFile(join(upgradeBase,'manifest.json'))).version:candidateVersion;
const targets=['google','onedrive','dropbox'];
const cloudAccount='a'.repeat(32), r2Base='/client/v4/accounts/'+cloudAccount+'/r2/buckets';
const remotes={google:'Google Drive',onedrive:'OneDrive',dropbox:'Dropbox'};
const hosts=[site,'www.googleapis.com','api.dropboxapi.com','content.dropboxapi.com','graph.microsoft.com',
 'login.microsoftonline.com','fixture.sharepoint.com','api.cloudflare.com','dash.cloudflare.com'];
const appUrl='chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html';
const pngMime='image/png';
const ordinaryImage=await readFile(new URL('../tests/fixtures/images/picture.png',import.meta.url));
const fixtureRows=()=>Object.fromEntries(targets.map(provider=>[provider,{provider,writes:[],sessions:new Map()}]));
const scope=(provider,read=false)=>(provider==='cloudflare'?CLOUDFLARE_SCOPES:
 [...AUTH_SCOPES[provider],...(read&&provider==='dropbox'?['files.content.read']:[])]).join(' ');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const evidence={screenshots:[],configuration:[]};
const visual=process.env.C2C_SCREENSHOT_VISUALS;
if(visual)await mkdir(visual,{recursive:true});
const shot=(page,name)=>visual?page.screenshot({path:join(visual,name+'.png'),fullPage:true}):null;
const shortcuts=[
 ['screenshot.capture.alt-q','Alt+Q',['Alt_L','q']],
 ['screenshot.capture.ctrl-shift-y','Ctrl+Shift+Y',['Control_L','Shift_L','y']]
];
let fixture;
const server=createServer({key:await readFile(key),cert:await readFile(cert)},async(req,res)=>{
 const url=new URL(req.url,'https://'+req.headers.host);
 const json=(data,status=200,headers={})=>res.writeHead(status,{'content-type':'application/json',...headers}).end(JSON.stringify(data));
 const path=url.pathname,method=req.method,host=url.hostname;
 const provider=host.includes('googleapis')?'google':host.includes('dropbox')?'dropbox':
  host.includes('cloudflare')?'cloudflare':'onedrive';
 try{
  if(host===site){
   if(path.endsWith('-source-failure.png'))return res.writeHead(404).end();
   if(path.endsWith('.png'))return res.writeHead(200,{'content-type':pngMime,'content-length':ordinaryImage.length}).end(ordinaryImage);
   return res.writeHead(200,{'content-type':'text/html'})
    .end('<title>Local PNG fixture</title><body style="background:#572987">Screenshot fixture '+path+
     '<p style="margin:100px"><img src="'+path+'.png" alt="Original fixture image" width="120" height="100"></p></body>');
  }
  fixture.remoteRequests=(fixture.remoteRequests??0)+1;
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const body=Buffer.concat(chunks);
  if(path.endsWith('/oauth2/token')||path.endsWith('/oauth2/v2.0/token'))
   return json({access_token:'disposable-fixture-token',refresh_token:'disposable-fixture-refresh',expires_in:3600,scope:scope(provider,new URLSearchParams(body.toString()).get('code')==='fixture-read-approved')});
  if(provider==='cloudflare'){
   fixture.cloudflare++;
   if(!fixture.r2||fixture.failCloud)return json({success:false},503);
   const r2=(result,status=200)=>json({success:status===200,result},status);
   if(path==='/client/v4/accounts')return r2([{id:cloudAccount,name:'Isolated R2 account'}]);
   if(path===r2Base)return r2({buckets:[{name:'redown'},{name:'archive'}]});
   if(fixture.holdSetup&&path.startsWith('/client/v4/accounts/'+cloudAccount+'/workers/')){
    fixture.setupEntered=true;
    await fixture.holdSetup;
   }
   if(!path.startsWith(r2Base+'/'))return r2(null,404);
   const [bucket,resource,...parts]=path.slice(r2Base.length+1).split('/');
   if(!resource)return r2({name:bucket});
   if(resource==='domains')return r2(parts[0]==='managed'?{enabled:false}:{domains:[]});
   if(resource!=='objects')return r2(null,404);
   if(!parts.length){
    const prefix=url.searchParams.get('prefix')??'',delimiter=url.searchParams.get('delimiter');
    const objects=[...fixture.r2.objects].flatMap(([id,bytes])=>{
     if(!id.startsWith(bucket+'/'+prefix))return [];
     const key=id.slice(bucket.length+1);
     if(delimiter&&key.slice(prefix.length).includes(delimiter))return [];
     return [{key,size:bytes.length,etag:'"'+digest(bytes)+'"',uploaded:'2026-11-20T10:00:00Z'}];
    });
    return r2({objects,delimited:prefix?[]:['Evidence/']});
   }
   const key=parts.map(decodeURIComponent).join('/'),id=bucket+'/'+key;
   if(method==='PUT'){
    if(fixture.holdR2){
     fixture.r2Entered=true;
     await fixture.holdR2;
     return r2(null,403);
    }
    if(fixture.r2.objects.has(id))return r2(null,412);
    fixture.r2.objects.set(id,body);
    fixture.r2.writes.push({key,body,bucket});
    return r2({key,size:body.length});
   }
   const bytes=fixture.r2.objects.get(id);
   if(!bytes)return r2(null,404);
   return res.writeHead(200,{'content-type':pngMime,'content-length':bytes.length,etag:'"'+digest(bytes)+'"'}).end(bytes);
  }
  if(fixture.destinations){
   const options={method,headers:req.headers,body:req.headers['content-type']?.startsWith('application/json')?body.toString():body};
   try{
    const response=await fixture.destinations.fetch(url,options);
    res.writeHead(response.status,Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
   }catch(error){
    if(error.message.startsWith('fixture lost '))json({error:'fixture acknowledgement unavailable'},503);
    else throw error;
   }
   return;
  }
  const row=fixture.providers[provider];
  if(url.searchParams.get('alt')==='media'||path.endsWith('/content')||path.endsWith('/files/download')){
   const id=provider==='dropbox'?JSON.parse(req.headers['dropbox-api-arg']).path:
    decodeURIComponent(path.split('/').at(provider==='onedrive'?-2:-1));
   const saved=row.writes.find(file=>file.id===id);
   if(!saved||fixture.missingPreview===id)return json({},provider==='dropbox'?409:404);
   if(fixture.deniedPreview===id)return json({},403);
   const data=Buffer.from(saved.body);
   if(fixture.changedPreview===id)data[data.length-1]^=1;
   return res.writeHead(200,{'content-type':pngMime,'content-length':data.length,
    ...(provider==='dropbox'?{'dropbox-api-result':JSON.stringify({id,size:data.length})}:{})}).end(data);
  }
  if(path.endsWith('/about'))return json({user:{permissionId:account}});
  if(path==='/v1.0/me')return json({id:account});
  if(path.endsWith('/drive/root'))return json({id:root});
  if(path.endsWith('/get_current_account'))return json({account_id:account,root_info:{home_namespace_id:root}});
  if(path.endsWith('/list_folder'))return json({entries:[],has_more:false});
  if(path.endsWith('/files/generateIds')){
   row.reserved=(row.reserved??0)+1;
   return json({ids:['google-reserved-'+row.reserved]});
  }
  if(path==='/upload/drive/v3/files'&&method==='POST'){
   const data=JSON.parse(body);assert.deepEqual(data.parents,['root']);
   const id=data.id??'google-'+row.sessions.size;
   row.sessions.set(id,data.name);
   return json({},200,{location:'https://www.googleapis.com/upload/drive/'+id});
  }
  if(path.endsWith('/createUploadSession')){
   assert(path.includes('/items/'+root+':/'));
   const id='onedrive-'+row.sessions.size;
   row.sessions.set(id,decodeURIComponent(path.split(':/')[1]));
   return json({uploadUrl:'https://fixture.sharepoint.com/put/'+id});
  }
  if(path.endsWith('/upload_session/start'))return json({session_id:'fixture-session'});
  if(path.endsWith('/upload_session/finish')){
   const path=JSON.parse(req.headers['dropbox-api-arg']).commit.path;
   assert(/^\/(?:Screenshot-|ordinary-)[^/]+\.png$/.test(path));
   const id='id:dropbox-'+row.writes.length;
   row.writes.push({id,name:path.slice(1),body});
   if(fixture.loseDropboxAck){
    fixture.loseDropboxAck=false;
    // The provider committed the bytes, but returned no usable receipt.
    return json({error:'fixture-acknowledgement-lost'},503);
   }
   return json({'.tag':'file',id,rev:'rev',name:path.slice(1),size:body.length,
    content_hash:await dropboxHash(body),path_display:path});
  }
  if(method==='PUT'){
   const id=path.split('/').at(-1),name=row.sessions.get(id);
   assert(name);
   row.writes.push({id,name,body});
   return json({id,name},201);
  }
  const id=provider==='dropbox'?JSON.parse(body).path:decodeURIComponent(path.split('/').at(-1));
  const saved=row.writes.find(item=>item.id===id||'/'+item.name===id);
  if(provider==='dropbox'&&saved)
   return json({'.tag':'file',id:saved.id,rev:'rev',name:saved.name,size:saved.body.length,
    content_hash:await dropboxHash(saved.body),path_display:'/'+saved.name});
  if(provider==='onedrive'&&saved)
   return json({id:saved.id,name:saved.name,size:saved.body.length,parentReference:{id:root},file:{hashes:{sha256Hash:digest(saved.body)}}});
  if(provider==='google'&&saved)
   return json({id:saved.id,name:saved.name,size:String(saved.body.length),trashed:false,sha256Checksum:digest(saved.body)});
  return json({},404);
 }catch(error){fixture.error=error.message;return json({},500);}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const port=server.address().port;
const wait=async(fn,label)=>{
 for(let i=0;i<100;i++){const result=await fn();if(result)return result;await delay(100);}
 throw Error('Timeout: '+label+' '+JSON.stringify({provider:fixture.provider,error:fixture.error,providerWrites:Object.values(fixture.providers).map(row=>row.writes.length)}));
};
async function launch(name,packagePath=extension,downloadDirectory){
 const location=join(profile,name);
 if(downloadDirectory){
  const preferences=join(location,'Default','Preferences');
  await mkdir(join(location,'Default'),{recursive:true});
  const previous=await readFile(preferences,'utf8').then(JSON.parse,error=>{if(error.code==='ENOENT')return {};throw error;});
  previous.download={...previous.download,default_directory:downloadDirectory,prompt_for_download:false,directory_upgrade:true};
  await writeFile(preferences,JSON.stringify(previous));
 }
 const installWithCDP=process.env.C2C_CHROME_CDP_INSTALL==='1';
 const context=await chromium.launchPersistentContext(location,{headless:false,
  executablePath:process.env.C2C_CHROME_EXECUTABLE,viewport:null,ignoreDefaultArgs:['--disable-extensions'],
  args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors','--window-size=1200,850',
   ...(installWithCDP?['--enable-unsafe-extension-debugging']:['--disable-extensions-except='+packagePath,'--load-extension='+packagePath]),
   '--host-resolver-rules='+hosts.map(host=>'MAP '+host+' 127.0.0.1:'+port).join(', ')+', MAP * ~NOTFOUND']});
 if(installWithCDP){
  try{
   const session=await context.browser().newBrowserCDPSession();
   const {id}=await session.send('Extensions.loadUnpacked',{path:packagePath});
   await session.detach();
   assert.equal(id,'ajppphdiamdobknpamcheohmdbdbeoal');
  }catch(error){await context.close();throw error;}
 }
 return context;
}
const worker=async (context,selected)=>{
 const sw=selected??context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:12000});
 await sw.evaluate(()=>{
  chrome.identity.getAuthToken=async ({scopes})=>({token:'disposable-fixture-token',grantedScopes:scopes});
  chrome.identity.launchWebAuthFlow=async ({url})=>{
   const request=new URL(url),cb=new URL(request.searchParams.get('redirect_uri'));
   cb.searchParams.set('state',request.searchParams.get('state'));
   const canRead=request.searchParams.get('scope')?.split(' ').includes('files.content.read');
   cb.searchParams.set('code',canRead?'fixture-read-approved':'disposable-fixture-code');return cb.href;
  };
 });
 const bindings=await sw.evaluate(()=>chrome.commands.getAll());
 for(const [command,key] of shortcuts)assert.equal(bindings.find(entry=>entry.name===command)?.shortcut,key);
 return sw;
};
const installed=sw=>sw.evaluate(async()=>{
 const {data}=await click2cloud.api.invoke({version:'3+1.1',method:'describeCapabilities',params:{}},'gui');
 const {version,version_name}=chrome.runtime.getManifest();
 return {id:chrome.runtime.id,version,version_name,build:data.build};
});
const open=async(app,name)=>{
 const view={Screenshots:'screenshot',History:'history',Settings:'settings',Queue:'queue',Downloads:'downloads'}[name];
 if(!await app.locator('header nav [data-view="'+view+'"]').count())await app.locator('#header-more').click();
 await app.locator('header [data-view="'+view+'"]').click();
};
const basicLogin=async(app,provider)=>{
 const card=app.getByRole('region',{name:remotes[provider],exact:true});
 await card.getByRole('button',{name:'Connect',exact:true}).click();
 await card.getByRole('button',{name:'Connected',exact:true}).waitFor({timeout:10000});
};
const reviews=sw=>sw.evaluate(()=>click2cloud.current.readScreenshotReceipts());
const press=async(page,keys)=>{
 await page.bringToFront();
 execFileSync('python3',['tests/fixtures/screenshot-x11.py','focus']);
 execFileSync('python3',['tests/fixtures/screenshot-x11.py','key',...keys]);
};
async function nativeBasicSave(context,provider,suffix,{outcome,configuredCloudflare=false,location,expectedMenu}={}){
 const page=await context.newPage(),filename='ordinary-'+provider+'-'+suffix+'.png';
 await page.goto('https://'+site+'/'+filename.slice(0,-4));await page.bringToFront();
 const input=(...args)=>execFileSync('python3',['tests/fixtures/screenshot-x11.py',...args]);
 input('focus');
 const {x,y,width,height}=await page.getByRole('img',{name:'Original fixture image'}).boundingBox();
 const offset=await page.evaluate(()=>({top:screenY+outerHeight-innerHeight,left:screenX}));
 const clickX=Math.round(offset.left+x+width/2),clickY=Math.round(offset.top+y+height/2);
 input('click',String(clickX),String(clickY),'3');
 const frame=join(visual??profile,'native-basic-'+provider+'-'+suffix+'.png');
 const textKey=label=>label.replace(/[^a-z0-9]/gi,'').toLowerCase();
 const locate=async(label,rightOf=-1,crop)=>wait(()=>{
  execFileSync('import',['-window','root',frame]);
  let input=frame;
  if(crop){
   input=frame.replace('.png','-crop.png');
   execFileSync('convert',[frame,'-crop',`300x250+${crop.x}+${crop.y}`,'+repage','-resize','250%',input]);
  }
  const analysis=execFileSync('tesseract',[input,'stdout','--psm','11','tsv'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
  const lines=new Map();
  for(const row of analysis.trim().split('\n').slice(1).map(line=>line.split('\t'))){
   if(!row[11]?.trim())continue;
   const id=row.slice(1,5).join(':');
   if(!lines.has(id))lines.set(id,[]);
   lines.get(id).push(row);
  }
  for(const words of lines.values()){
   const [x,y,w,h]=words[0].slice(6,10).map(Number);
   const scale=crop?2.5:1,left=(crop?.x??0)+x/scale,top=(crop?.y??0)+y/scale;
   const text=textKey(words.map(row=>row[11]).join(' '));
   if(text===label&&top>=offset.top&&left>rightOf)
    return {left,center:[String(Math.round(left+w/scale/2)),String(Math.round(top+h/scale/2))]};
  }
 },'native Basic menu '+label);
 try{
  const directLocal=expectedMenu?.length===1;
  const redown=directLocal?null:await locate('redown');
  if(redown)input('click',...redown.center);
  const providerCrop=redown&&{x:Math.round(redown.left+220),y:Math.max(0,Number(redown.center[1])-35)};
  const {menu,legacy,dividerCount}=await context.serviceWorkers().at(-1).evaluate(provider=>{
   const {desired,acknowledgedGeneration}=click2cloud.registrar.inspect();
   if(desired?.generation!==acknowledgedGeneration)return {};
   return {menu:desired.rows.filter(row=>row.parentId===null&&row.role!=='separator').map(row=>row.label),
    dividerCount:desired.rows.filter(row=>row.parentId===null&&row.reason==='LOCAL_DIVIDER').length,
    legacy:desired.rows.some(row=>row.basicTarget?.provider===provider&&row.basicTarget?.location)};
  },provider);
  if(provider==='local'){
   assert.equal(menu.filter(label=>label==='Local').length,1);
   const selected=await locate('local',redown?redown.left+120:-1,
    providerCrop??{x:clickX+45,y:clickY});
   if(expectedMenu){
    assert.deepEqual(new Set(menu),new Set(expectedMenu));
    const positions=[];
    for(const label of expectedMenu)positions.push({label,...(label==='Local'?selected:
     await locate(textKey(label),redown.left+120,providerCrop))});
    const rendered=positions.sort((a,b)=>Number(a.center[1])-Number(b.center[1]));
    assert.deepEqual(rendered.map(row=>row.label),expectedMenu);
    assert.equal(dividerCount,directLocal?0:1);
    let renderedDividers=0;
    if(!directLocal){
     const lastRemote=rendered.at(-2);
     const top=Number(lastRemote.center[1])+10,height=Number(selected.center[1])-10-top;
     assert(height>0);
     const width=50,left=Math.round(Math.min(selected.left,lastRemote.left)+3);
     const pixels=execFileSync('convert',[frame,'-crop',width+'x'+height+'+'+left+'+'+top,'+repage','-depth','8','rgb:-']);
     let previous=false;
     for(let row=0;row<height;row++){
      let gray=0;
      for(let i=row*width*3;i<(row+1)*width*3;i+=3){
       if(pixels[i]>150&&pixels[i]<245&&pixels[i+1]>170&&pixels[i+2]>190)gray++;
      }
      const line=gray>=width*0.9;
      if(line&&!previous)renderedDividers++;
      previous=line;
     }
     assert.equal(renderedDividers,1,'native divider directly above Local');
    }
    (evidence.nativeLocalOrder??=[]).push({scenario:suffix,actions:rendered.map(row=>row.label),renderedDividers});
   }
   input('click',...selected.center);
  }else if(legacy){
   location??='General Cloud';
   const selected=await locate(remotes[provider].replace(/ /g,'').toLowerCase(),redown.left+120,providerCrop);
   input('move',...selected.center);
   const option=await locate(location.replace(/ /g,'').toLowerCase(),selected.left,
    {x:Math.round(selected.left+115),y:Math.max(0,Number(selected.center[1])-40)});
   input('click',...option.center);
  }else if(configuredCloudflare||location){
   assert.deepEqual(menu.filter(label=>Object.values(remotes).includes(label)),['Google Drive','Dropbox','OneDrive']);
   const selected=await locate(remotes[provider].replace(/ /g,'').toLowerCase(),redown.left+120,providerCrop);
   input('click',...selected.center);
  }else{
   assert.deepEqual(menu,['Google Drive','Dropbox','OneDrive','Cloudflare',...(['3.34.9','3.35.0'].includes(candidateVersion)?['Local']:[])]);
   const first=await locate('googledrive',redown.left+120,providerCrop);
   const last=await locate('cloudflare',redown.left+120,providerCrop);
   const index=menu.indexOf(remotes[provider]);
   const y=Math.round(Number(first.center[1])+(Number(last.center[1])-Number(first.center[1]))*index/menu.indexOf('Cloudflare'));
   input('click',first.center[0],String(y));
  }
  if(outcome)return await outcome({filename,menu});
  let object;
  try{object=await wait(()=>fixture.providers[provider].writes.find(row=>row.name===filename),'native Basic publication');}
  catch(error){
   const inspect=await context.newPage();
   try{
    await inspect.goto(appUrl);
    const result=await inspect.evaluate(provider=>chrome.runtime.sendMessage({
     channel:'redown-basic-v1',api:1,op:'history.latestOutcome',input:{provider}
    }),provider);
    error.message+=' '+JSON.stringify({code:result.value?.code,state:result.value?.state});
   }finally{await inspect.close();}
   throw error;
  }
  assert.deepEqual(object.body,ordinaryImage);
  const history=await context.newPage();
  try{
   await history.goto(appUrl);await open(history,'History');
   const card=history.locator('[data-provider="'+provider+'"]').filter({hasText:filename});
   await wait(async()=>await card.count()&&/verified/i.test(await card.innerText()),'native Basic verified History');
   const thumbnail=card.getByRole('button',{name:'Preview '+filename,exact:true});
   await card.scrollIntoViewIfNeeded();
   await thumbnail.waitFor();
   assert.equal(await digestImage(thumbnail.locator('img')),digest(ordinaryImage));
  }finally{await history.close();}
  (evidence.nativeBasic??=[]).push({provider,suffix,menu,bytes:ordinaryImage.length,sha256:digest(ordinaryImage),verifiedHistory:true});
 }finally{await page.close();}
}
function providerBytes(job,output){
 const index=job.plan.outputs.findIndex(item=>item.outputId===output.outputId);
 const intended=job.plan.outputs[index];
 return intended.target.provider==='cloudflare'?fixture.r2.objects.get(intended.target.bucketName+'/'+intended.key):
  fixture.providers[intended.target.provider].writes.find(file=>file.id===output.objectId)?.body;
}
const screenshotCard=(app,output)=>app.locator('[data-record-id="screenshot:'+output.outputId+'"]');
const digestImage=element=>element.evaluate(async image=>{
 const bytes=await (await fetch(image.src)).arrayBuffer();
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
});
async function checkPreview(app,job,output,{consent=false}={}){
 const card=screenshotCard(app,output);
 await card.scrollIntoViewIfNeeded();
 if(consent){
  const approve=card.getByRole('button',{name:'Allow Dropbox image previews'});
  await approve.waitFor();
  await approve.click();
 }
 const filename=output.filename??job.plan.outputs.find(item=>item.outputId===output.outputId).key.split('/').at(-1);
 const preview=card.getByRole('button',{name:'Preview '+filename,exact:true});
 await preview.waitFor({timeout:12000});
 assert.equal(await digestImage(preview.locator('img')),job.captured.sha256);
 await preview.click();
 const viewer=app.getByRole('dialog',{name:'History image preview'});
 await viewer.getByRole('button',{name:'Immersive View',exact:true}).click();
 assert.equal(await viewer.getAttribute('data-immersive'),'');
 assert.equal(await digestImage(viewer.locator('img.preview')),job.captured.sha256);
 await viewer.getByRole('button',{name:'Exit Immersive View'}).click();
 await viewer.getByRole('button',{name:'Close',exact:true}).click();
 return true;
}
async function openExpiredHistory(app,job,output){
 await app.goto(appUrl);
 await app.evaluate(async id=>{
  const {createScreenshotRetryCache,screenshotRetryLifetime}=await import('/src/screenshot/retry-cache.mjs');
  const cache=createScreenshotRetryCache(caches,()=>Date.now()+screenshotRetryLifetime+60000);
  await cache.prune();
  if(await cache.preview(id,12*1024*1024))throw Error('Capture cache still contains the screenshot');
 },job.plan.operationId);
 await open(app,'History');
 return checkPreview(app,job,output);
}
const rules=app=>app.evaluate(async()=>{
 const result=await chrome.runtime.sendMessage({channel:'screenshot',method:'read'});
 if(result.state!=='completed')throw Error(result.code);
 return result.data;
});
const basicCall=(app,op,input)=>app.evaluate(async({op,input})=>{
 const result=await chrome.runtime.sendMessage({channel:'redown-basic-v1',api:1,op,input});
 if(!result.ok)throw Error(result.error.code);
 return result.value;
},{op,input});
const screenshotCall=(app,method,params)=>app.evaluate(async({method,params})=>{
 const result=await chrome.runtime.sendMessage({channel:'screenshot',method,params});
 if(result.state!=='completed')throw Error(result.code);
 return result.data;
},{method,params});
async function installedDestinations(){
 evidence.destinations=[];
 for(const provider of targets.filter(id=>!process.env.C2C_SCREENSHOT_PROVIDER||id===process.env.C2C_SCREENSHOT_PROVIDER)){
  const destinations=basicDestinationFixture(),row=destinations.rows[provider];
  const gate=Promise.withResolvers();
  Object.assign(destinations.controls,{holdFolder:provider,folderGate:gate.promise,loseFolderAck:provider});
  fixture={provider,cloudflare:0,providers:fixtureRows(),destinations};
  let context=await launch('destinations-'+provider);
  try{
   let sw=await worker(context),app=await context.newPage();
   evidence.installed=await installed(sw);
   await app.goto(appUrl);
   await basicLogin(app,provider);
   await wait(()=>row.createCount===1,'held folder create');
   await open(app,'Screenshots');
   const choice=app.locator('[data-default-target]');
   await choice.locator('option').filter({hasText:remotes[provider]+' · General Cloud'}).waitFor({state:'attached'});
   const observed=await basicCall(app,'providers.getDestinations',{provider});
   assert.equal(observed.find(item=>item.location==='redown-folder').effectiveDestination.location,'general-cloud');
   assert.equal(row.folders.length,0);
   const nativeIdentity=()=>sw.evaluate(provider=>{const {desired,acknowledgedGeneration}=click2cloud.registrar.inspect();
    const row=desired?.rows.find(row=>row.basicTarget?.provider===provider);
    return row&&desired.generation===acknowledgedGeneration?[row.id,row.actionId,desired.generation]:null;
   },provider);
   const chooseMenuLocation=async (provider,location)=>{
    await open(app,'Settings');
    const select=app.locator('[data-basic-save-destination="'+provider+'"]');
    await select.selectOption({label:location});
    const value=location==='General Cloud'?'general-cloud':'redown-folder';
    await wait(async()=> (await basicCall(app,'settings.getMenuDestination',{provider})).location===value,'saved native preference');
   };
   const outputFor=async (location,suffix,expected)=>{
    await chooseMenuLocation(provider,location);
    return nativeBasicSave(context,provider,suffix,{location,async outcome({filename}){
    const file=await wait(()=>row.files.find(item=>item.name===filename),'native destination '+location);
    assert.equal(digest(file.body),digest(ordinaryImage));
    const record=await wait(async()=>{
     const last=await sw.evaluate(async()=> (await chrome.storage.local.get('lastSave')).lastSave);
     if(!last?.operationId)return null;
     const attempt=await basicCall(app,'saves.getAttempt',{id:last.operationId});
     return attempt?.filename===filename&&attempt.state==='SAVED'?attempt:null;
    },'native verified attempt');
    assert.equal(record.destination.location,expected);
    assert.equal(record.requestedDestination.location,location==='General Cloud'?'general-cloud':'redown-folder');
    return {location:record.destination.location,folderId:record.destination.folderId??null,request:record.requestedDestination.location,
     bytes:file.body.length,sha256:digest(file.body),fallbackReason:record.destination.fallbackReason??null};
   }});
   };
   await wait(()=>sw.evaluate(provider=>{const {desired,acknowledgedGeneration}=click2cloud.registrar.inspect();
    return desired?.generation===acknowledgedGeneration&&desired.rows.filter(row=>row.basicTarget?.provider===provider&&row.parentId===null&&!row.basicTarget.location).length===1;
   },provider),'Basic account-bound native menu ACK');
   const boundIdentity=await nativeIdentity();
   const generalNative=await outputFor('General Cloud','general-held','general-cloud');
   const fallbackNative=await outputFor('ReDown Folder','folder-held','general-cloud');
   assert.deepEqual(await nativeIdentity(),boundIdentity);
   assert.equal(row.folders.length,0);
   let independentNative;
   if(provider==='google'){
    await app.locator('header [data-view=remotes]').click();
    await basicLogin(app,'dropbox');
    await wait(()=>sw.evaluate(()=>{const {desired,acknowledgedGeneration}=click2cloud.registrar.inspect();
     return desired?.generation===acknowledgedGeneration&&desired.rows.filter(row=>row.basicTarget?.provider==='dropbox'&&row.parentId===null).length===1;
    }),'independent Dropbox menu ACK');
    await chooseMenuLocation('dropbox','General Cloud');
    independentNative=await nativeBasicSave(context,'dropbox','while-google-folder-held',{location:'General Cloud',async outcome({filename}){
     const file=await wait(()=>destinations.rows.dropbox.files.find(item=>item.name===filename),'independent Dropbox publication');
     assert.equal(digest(file.body),digest(ordinaryImage));
     assert.equal(row.folders.length,0);
     return {provider:'dropbox',location:'general-cloud',bytes:file.body.length,sha256:digest(file.body)};
    }});
   }
   await open(app,'Screenshots');

   let page=await context.newPage();
   await page.goto('https://'+site+'/destinations');
   let recent=new Set();
   const capture=async([command,,keys])=>{
    await press(page,keys);
    const seen=await wait(async()=> (await reviews(sw)).find(job=>job.finishedAt&&job.plan.commandId===command&&
     !recent.has(job.plan.operationId)),'destination screenshot '+command);
    recent.add(seen.plan.operationId);
    await delay(600);
    return seen;
   };
   const automatic=await capture(shortcuts[0]);
   assert.equal(automatic.state,'confirmed');
   assert.equal(automatic.plan.outputs[0].target.location,'redown-folder');
   assert.equal(automatic.outputs[0].destination.location,'general-cloud');
   assert.equal(digest(row.files.find(file=>file.id===automatic.outputs[0].objectId).body),automatic.captured.sha256);

   const choices=await screenshotCall(app,'destinations');
   const pair=choices.filter(entry=>entry.target.provider===provider).map(entry=>entry.target);
   assert.equal(pair.length,2);
   const editor=app.locator('form').filter({has:app.locator('[data-rule-provider]')}).first();
   const picker=editor.locator('[data-rule-provider]');
   await picker.selectOption({label:remotes[provider]+' · General Cloud'});
   await editor.locator('[data-destination-to-edit]').selectOption('-1');
   await picker.selectOption({label:remotes[provider]+' · ReDown Folder'});
   await editor.getByRole('button',{name:'Save',exact:true}).click();
   const configured=await wait(async()=>{const config=await rules(app);return config.rules.find(rule=>rule.destinations.length===2);},'GUI dual selector readback');
   assert.deepEqual(configured.destinations,pair);
   // Let this rule match the second command and retain explicit Automatic on the first.
   await screenshotCall(app,'save',{...configured,expectedRevision:configured.revision,shortcut:shortcuts[1][0]});
   await screenshotCall(app,'dedup',{enabled:false});
   destinations.controls.loseWriteAck=provider;
   const expectedCount=row.files.length+1;
   const uncertain=await capture(shortcuts[1]);
   assert.equal(uncertain.state,'unknown');
   assert.equal(uncertain.plan.outputs.length,1);
   assert.equal(row.files.length,expectedCount);
   const verifiedCount=(sw,operationId)=>sw.evaluate(id=>click2cloud.current.countRemoteResults(
    row=>row.operationId===id&&Number.isFinite(row.badgeVerifiedAt)),operationId);
   assert.equal(await verifiedCount(sw,uncertain.plan.operationId),0);
   gate.resolve();
   await wait(()=>row.folders.length===1,'provider created one folder with lost response');
   await context.close();
   context=await launch('destinations-'+provider);
   sw=await worker(context);
   app=await context.newPage();
   await app.goto(appUrl);
   page=context.pages()[0];
   await page.goto('https://'+site+'/destinations');
   const reconciled=await screenshotCall(app,'reconcile',{operationId:uncertain.plan.operationId});
   assert.equal(reconciled.state,'confirmed');
   assert.equal(reconciled.outputs[0].destination.location,'general-cloud');
   assert.equal(reconciled.plan.outputs[0].requestedTargets.length,2);
   assert.equal(row.files.length,expectedCount);
   assert.equal(await verifiedCount(sw,uncertain.plan.operationId),1);
   assert.equal(digest(row.files.find(file=>file.id===reconciled.outputs[0].objectId).body),reconciled.captured.sha256);
   const prepared=await basicCall(app,'providers.prepareDestination',{provider});
   assert.equal(prepared.find(entry=>entry.location==='redown-folder').readiness,'ready');
   assert.equal(row.createCount,1);
   assert.deepEqual((await rules(app)).rules.find(rule=>rule.ruleId===configured.ruleId).destinations,pair);
   const readyNative=await outputFor('ReDown Folder','verified-folder','redown-folder');
   assert.deepEqual((await nativeIdentity()).slice(0,2),boundIdentity.slice(0,2));
   const readyAutomatic=await capture(shortcuts[0]);
   const both=await capture(shortcuts[1]);
   assert.equal(both.state,'confirmed');
   assert.equal(both.plan.outputs.length,2);
   assert.deepEqual(both.outputs.map(output=>output.destination.location),['general-cloud','redown-folder']);
   for(const output of both.outputs){
    const file=row.files.find(item=>item.id===output.objectId);
    assert.equal(digest(file.body),both.captured.sha256);
    if(output.destination.location==='redown-folder')assert.equal(file.parent,row.folders[0].id);
   }
   const originalFolder=row.folders[0].id;
   assert.equal(readyAutomatic.outputs[0].destination.folderId,originalFolder);
   if(provider==='google')row.folders[0].trashed=true;
   else row.folders.length=0;
   destinations.controls.denyFolder=provider;
   const deletedFolder=await capture(shortcuts[0]);
   assert.equal(deletedFolder.state,'confirmed',JSON.stringify({code:deletedFolder.code,output:deletedFolder.outputs[0]?.code}));
   assert.equal(deletedFolder.outputs[0].destination.location,'general-cloud');
   assert(deletedFolder.outputs[0].destination.fallbackReason);
   assert.equal(digest(row.files.find(file=>file.id===deletedFolder.outputs[0].objectId).body),deletedFolder.captured.sha256);
   await wait(async()=> (await basicCall(app,'providers.getDestinations',{provider}))
    .some(entry=>entry.location==='redown-folder'&&entry.readiness==='unavailable'),'unavailable deleted folder');
   delete destinations.controls.denyFolder;
   const recovered=await basicCall(app,'providers.prepareDestination',{provider});
   const newFolder=recovered.find(entry=>entry.location==='redown-folder').effectiveDestination;
   assert.equal(newFolder.location,'redown-folder');
   assert.notEqual(newFolder.folderId,originalFolder);

   await screenshotCall(app,'dismiss-default');
   const beforePause=row.files.length;
   const paused=await capture(shortcuts[0]);
   assert.equal(paused.code,'SCREENSHOT_NO_MATCHING_RULES');
   assert.equal(row.files.length,beforePause);
   await open(app,'Screenshots');
   await app.locator('[data-default-target]').selectOption({label:remotes[provider]+' · General Cloud'});
   await wait(async()=> (await rules(app)).defaultTarget?.location==='general-cloud','explicit default readback');
   const explicit=await capture(shortcuts[0]);
   assert.equal(explicit.state,'confirmed');
   assert.equal(explicit.outputs[0].destination.location,'general-cloud');
   assert.equal(digest(row.files.find(file=>file.id===explicit.outputs[0].objectId).body),explicit.captured.sha256);
   assert.equal(fixture.cloudflare,0);
   await chooseMenuLocation(provider,'General Cloud');
   assert.equal((await rules(app)).defaultTarget.location,'general-cloud');
   await basicCall(app,'auth.logout',{provider});
   await wait(async()=> !(await nativeIdentity()),'logout removes only the former bound action');
   await app.locator('header [data-view=remotes]').click();
   await basicLogin(app,provider);
   const reconnected=await wait(nativeIdentity,'same account native action after reconnect');
   assert.deepEqual(reconnected.slice(0,2),boundIdentity.slice(0,2));
   assert.equal((await basicCall(app,'settings.getMenuDestination',{provider})).location,'general-cloud');
   evidence.destinations.push({provider,stableMenu:true,preferenceAfterReconnect:'general-cloud',generalNative,fallbackNative,readyNative,independentNative,foldersAfterLostCreation:1,folderCreatesAfterRestart:1,
    deleted:{fallbackLocation:deletedFolder.outputs[0].destination.location,reason:deletedFolder.outputs[0].destination.fallbackReason,
     resumedFolder:newFolder.folderId},
    automaticPaused:{code:paused.code,writes:0},explicitDefault:{location:explicit.outputs[0].destination.location,sha256:explicit.captured.sha256},
    automaticPending:{location:automatic.outputs[0].destination.location,sha256:automatic.captured.sha256},
    automaticReady:{location:readyAutomatic.outputs[0].destination.location,sha256:readyAutomatic.captured.sha256},
    converged:{files:1,verifiedOperationCount:1,requested:reconciled.plan.outputs[0].requestedTargets.length,sha256:reconciled.captured.sha256},
    separate:{files:both.outputs.length,sha256:both.captured.sha256},cloudflareRequests:fixture.cloudflare});
  }finally{gate.resolve();await context.close();}
 }
}
async function googleNativeRegression() {
 evidence.googleNativeRegression=[];
 for(const [version,packagePath] of [['0.3.32.9',googleRegressionBase],[candidateVersion,extension]]){
  fixture={provider:'google',cloudflare:0,providers:fixtureRows()};
  const context=await launch('google-native-'+version,packagePath);
  try{
   const sw=await worker(context);
   assert.equal((await installed(sw)).version,version);
   const app=await context.newPage();
   await app.goto(appUrl);
   await basicLogin(app,'google');
   await app.close();
   const browserAppTabs=new Set();
   const observePage=page=>{
    if(page.url()===appUrl)browserAppTabs.add(page);
    page.on('framenavigated',frame=>{if(frame===page.mainFrame()&&frame.url()===appUrl)browserAppTabs.add(page);});
   };
   context.on('page',observePage);
   await sw.evaluate(()=>{
    const observed=globalThis.googleNativeRegression={sequence:[],attention:0,pageRequests:0,pages:new Set(),behavior:'recoverable'};
    const createTab=chrome.tabs.create.bind(chrome.tabs),isApp=url=>url?.endsWith('/extension/app.html');
    chrome.tabs.create=(options,...args)=>{
     if(isApp(options.url))observed.pageRequests++;
     return createTab(options,...args);
    };
    chrome.tabs.onCreated.addListener(tab=>{if(isApp(tab.pendingUrl??tab.url))observed.pages.add(tab.id);});
    chrome.tabs.onUpdated.addListener((id,change)=>{if(isApp(change.url))observed.pages.add(id);});
    chrome.sidePanel.open=async()=>{
     observed.attention++;
     throw Error('A user gesture is required to open the side panel.');
    };
    chrome.identity.getAuthToken=async({interactive,scopes})=>{
     if(interactive){
      observed.consentSeen=true;
      const declined=observed.behavior==='declined';
      observed.sequence.push(['interactive',declined?'user did not approve':'not granted or revoked']);
      throw Error(declined?'The user did not approve access.':'OAuth2 access not granted or revoked.');
     }
     const allowed=observed.consentSeen&&observed.behavior==='recoverable';
     observed.sequence.push(['passive',allowed?'token':'not granted or revoked']);
     if(!allowed)throw Error('OAuth2 access not granted or revoked.');
     return {token:'isolated-google-native-grant',grantedScopes:scopes};
    };
   });
   let priorOperationId;
   const click=async(suffix,expectedState)=>nativeBasicSave(context,'google',suffix,{async outcome({filename,menu}){
    const save=await wait(async()=>{
     const {lastSave}=await sw.evaluate(()=>chrome.storage.local.get('lastSave'));
     return lastSave?.operationId&&lastSave.operationId!==priorOperationId&&lastSave;
    },'original native Google operation');
    assert.equal(save.state,expectedState,JSON.stringify(save));
    priorOperationId=save.operationId;
    const writes=fixture.providers.google.writes.filter(row=>row.name===filename);
    assert.equal(writes.length,expectedState==='completed'?1:0);
    if(writes.length)assert.deepEqual(writes[0].body,ordinaryImage);
    return {operationId:save.operationId,state:save.state,code:save.code,menu,publicationCount:writes.length,
     ...(writes.length?{bytes:writes[0].body.length,sha256:digest(writes[0].body)}:{})};
   }});
   const baseline=version==='0.3.32.9';
   const original=await click('recoverable',baseline?'failed':'completed');
   if(baseline)await wait(async()=>context.pages().find(page=>page.url()===appUrl),'baseline unwanted extension page creation')
    .catch(async error=>{
     const observation=await sw.evaluate(async()=>{
      const {attention,pageRequests,pages,sequence}=globalThis.googleNativeRegression;
      const {shelfAttention}=await chrome.storage.session.get('shelfAttention');
      return {attention,pageRequests,openedAppTabs:pages.size,sequence,opening:shelfAttention?.opening?.code};
     });
     error.message+=' '+JSON.stringify({original,observation});
     throw error;
    });
   const originalTrace=await sw.evaluate(()=>{
    const {attention,pageRequests,pages,sequence}=globalThis.googleNativeRegression;
    return {attention,pageRequests,openedAppTabs:pages.size,sequence};
   });
   originalTrace.openedAppTabs=Math.max(originalTrace.openedAppTabs,browserAppTabs.size);
   assert.equal(originalTrace.openedAppTabs,baseline?1:0);
   assert.equal(originalTrace.pageRequests,baseline?1:0);
   if(baseline)assert.equal(originalTrace.attention,1);
   else{
    assert(originalTrace.sequence.some(([mode,outcome])=>mode==='passive'&&outcome==='token'));
    const denied=[];
    for(let i=0;i<2;i++){
     await sw.evaluate(()=>Object.assign(globalThis.googleNativeRegression,{behavior:'declined',consentSeen:false}));
     denied.push(await click('declined-'+i,'failed'));
    }
    const deniedTrace=await sw.evaluate(()=>{
     const {attention,pageRequests,pages}=globalThis.googleNativeRegression;
     return {attention,pageRequests,openedAppTabs:pages.size};
    });
    assert.equal(deniedTrace.attention,2);
    assert.equal(deniedTrace.openedAppTabs,0);
    assert.equal(browserAppTabs.size,0);
    assert.equal(deniedTrace.pageRequests,0);
    assert(denied.every(attempt=>attempt.code==='AUTH_CANCELLED'));
    const history=await context.newPage();
    await history.goto(appUrl);
    await open(history,'History');
    const row=history.locator('[data-provider="google"]').filter({hasText:'ordinary-google-recoverable.png'});
    await wait(async()=>await row.count()===1&&/verified/i.test(await row.innerText()),'verified original Google History');
    assert.equal(fixture.providers.google.writes.length,1);
    original.verifiedHistory=true;
    original.deniedAttempts=denied;
    original.deniedAttention=deniedTrace;
    original.explicitNavigation=history.url()===appUrl;
    assert(original.explicitNavigation);
   }
   evidence.googleNativeRegression.push({version,...original,...originalTrace});
  }finally{await context.close();}
 }
}
async function installedConnectRetries(){
 evidence.authRetries=[];
 for(const provider of [...targets,'cloudflare']){
  fixture={provider,cloudflare:0,providers:fixtureRows(),r2:{objects:new Map(),writes:[]}};
  const context=await launch('connect-retry-'+provider);
  try{
   const sw=await worker(context);
   evidence.installed=await installed(sw);
   await sw.evaluate(provider=>{
    const google=chrome.identity.getAuthToken.bind(chrome.identity);
    const popup=chrome.identity.launchWebAuthFlow.bind(chrome.identity);
    const windows=chrome.windows.getAll.bind(chrome.windows),remove=chrome.windows.remove.bind(chrome.windows);
    const model={opens:0,closed:0};
    const pending=Promise.withResolvers();
    self.retiredFixtureBrowser=model;
    self.settleFixtureBrowser=()=>pending.resolve();
    chrome.identity.getAuthToken=async options=>{
     if(provider==='google'&&options.interactive&&++model.opens===1)await pending.promise;
     return google(options);
    };
    chrome.identity.launchWebAuthFlow=async options=>{
     if(provider!=='google'&&++model.opens===1){model.url=options.url;await pending.promise;}
     return popup(options);
    };
    chrome.windows.getAll=options=>options.windowTypes?.includes('popup')&&model.url?
     Promise.resolve([{id:98765,type:'popup',tabs:[{url:model.url}]}]):windows(options);
    chrome.windows.remove=id=>{
     if(id!==98765)return remove(id);
     model.closed++;delete model.url;pending.resolve();return Promise.resolve();
    };
   },provider);
   const shelf=await openInstalledShelf(context);
   const selector=provider==='cloudflare'?'#login':'section[aria-labelledby="remote-provider-'+provider+'"] [data-connect]';
   const control=()=>shelf.evaluate(selector=>{
    const button=document.querySelector(selector);
    return button?{text:button.textContent.trim(),disabled:button.disabled||button.getAttribute('aria-disabled')==='true'}:null;
   },selector);
   const press=count=>shelf.evaluate(({selector,count})=>{
    for(let i=0;i<count;i++)document.querySelector(selector).click();
   },{selector,count});
   await wait(async()=> (await control())?.text.startsWith('Connect'),'regular Connect appears');
   await press(1);
   await wait(()=>sw.evaluate(()=>retiredFixtureBrowser.opens===1),'first browser authorization handed off');
   await wait(async()=> (await control())?.text==='Connecting…','actionable Connecting UI');
   assert.equal((await control()).disabled,false);
   await press(4);
   if(provider==='google'){
    await wait(()=>shelf.evaluate(()=>document.querySelector('[aria-labelledby="remote-provider-google"] [data-feedback]')?.textContent.includes('Chrome is still processing Google Drive sign-in')),
     'Google-owned dialog instructions');
    assert.equal((await control()).disabled,false);
    assert.equal(await sw.evaluate(()=>retiredFixtureBrowser.opens),1);
    await sw.evaluate(()=>settleFixtureBrowser());
    await wait(()=>sw.evaluate(async()=>!(await chrome.storage.session.get('redownRemoteBasicV1:pendingOAuth:google'))['redownRemoteBasicV1:pendingOAuth:google']),
     'old Google browser lease settled without committing');
    assert.equal(await sw.evaluate(async()=>Boolean((await chrome.storage.local.get('redownRemoteBasicV1:auth:google'))['redownRemoteBasicV1:auth:google'])),false);
    await press(1);
   }
   if(provider==='cloudflare')await wait(()=>shelf.evaluate(()=>!!document.querySelector('#browse')),'successful Cloudflare connection');
   else await wait(async()=> (await control())?.text==='Connected','successful Basic connection');
   const result=await sw.evaluate(()=>({opens:retiredFixtureBrowser.opens,closed:retiredFixtureBrowser.closed}));
   assert.deepEqual(result,{opens:2,closed:provider==='google'?0:1});
   evidence.authRetries.push({provider,status:'PASS',burstClicks:4,opens:result.opens,ownedPopupClosed:result.closed,
    requirement:provider==='google'?'explicit click after simulated browser settlement':'single logical replacement',
    evidenceClass:'installed Chrome Shelf; identity and popup lookup at controlled fixture boundary'});
  }finally{await context.close();}
 }
}
async function installedLocalDownloads(){
 fixture={provider:'dropbox',cloudflare:0,providers:fixtureRows(),remoteRequests:0};
 const directory=join(profile,'local-output');
 await mkdir(directory);
 let context=await launch('local-downloads',extension,directory);
 const browserBehavior=async behavior=>{
  const client=await context.browser().newBrowserCDPSession();
  await client.send('Browser.setDownloadBehavior',{behavior,downloadPath:directory});
  await client.detach();
 };
 let app,sitePage,sw;
 const mount=async()=>{
  await browserBehavior('allow');
  sw=await worker(context);
  await sw.evaluate(()=>{
   const capture=chrome.tabs.captureVisibleTab.bind(chrome.tabs);
   globalThis.captureEvidence=[];
   chrome.tabs.captureVisibleTab=async(...args)=>{
    const result=await capture(...args);
    const buffer=await (await fetch(result)).arrayBuffer();
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
    captureEvidence.push({bytes:buffer.byteLength,sha256:[...hash].map(byte=>byte.toString(16).padStart(2,'0')).join('')});
    return result;
   };
  });
  app=await context.newPage();await app.goto(appUrl);
  sitePage=await context.newPage();await sitePage.goto('https://'+site+'/local-commands');
 };
 const list=async()=>{
  const response=await app.evaluate(()=>chrome.runtime.sendMessage({channel:'redown-local-downloads',method:'list',page:1}));
  assert.equal(response.ok,true,JSON.stringify(response));return response.data;
 };
 const verifyDisk=async(row,expected)=>{
  assert.equal(row.state,'complete');assert(Number.isInteger(row.downloadId));
  assert.equal(resolve(row.lastLocation),join(directory,row.filename));
  assert.equal(digest(await readFile(row.lastLocation)),expected.sha256);
  assert.equal((await readFile(row.lastLocation)).length,expected.bytes);
  return {filename:row.filename,source:row.sourceType,sha256:expected.sha256,bytes:expected.bytes};
 };
 const native=async (suffix,expectedMenu)=>nativeBasicSave(context,'local',suffix,{expectedMenu,outcome:async({filename})=>{
  let row;
  try{row=await wait(async()=> (await list()).rows.find(item=>item.filename===filename&&item.state==='complete'),'native Local complete');}
  catch(error){error.message+=' '+JSON.stringify((await list()).rows.map(({filename,state,error,bytes,downloadId})=>({filename,state,error,bytes,downloadId})));throw error;}
  return verifyDisk(row,{sha256:digest(ordinaryImage),bytes:ordinaryImage.length});
 }});
 const screens=async shortcutsToRun=>{
  const outputs=[];
  for(const [command,shortcut,keys] of shortcutsToRun){
   const before=(await list()).total;
   await press(sitePage,keys);
   const row=await wait(async()=>{const data=await list();return data.total===before+1&&data.rows.find(item=>item.sourceType==='screenshot'&&item.state==='complete'&&item.id===data.rows[0].id);},shortcut+' Local output');
   const capture=await sw.evaluate(()=>captureEvidence.at(-1));
   outputs.push({...await verifyDisk(row,capture),shortcut,operationId:row.operationId});
   await delay(600);
  }
  return outputs;
 };
 const verified=()=>sw.evaluate(()=>click2cloud.current.countRemoteResults(row=>Number.isFinite(row.badgeVerifiedAt)));
 const automaticStatus=text=>app.getByText(text,{exact:typeof text==='string'}).waitFor();
 async function remoteScreenshot(provider){
  const before=new Set((await reviews(sw)).map(row=>row.plan.operationId)),localBefore=(await list()).total;
  const writes=fixture.providers[provider].writes.length;
  await press(sitePage,shortcuts[0][2]);
  const job=await wait(async()=> (await reviews(sw)).find(row=>row.finishedAt&&!before.has(row.plan.operationId)),
   provider+' native screenshot');
  assert.equal(job.state,'confirmed');
  assert.deepEqual(job.plan.outputs.map(({target})=>target.provider),[provider]);
  assert.equal(digest(providerBytes(job,job.outputs[0])),job.captured.sha256);
  assert.equal(fixture.providers[provider].writes.length,writes+1);
  assert.equal((await list()).total,localBefore);
  await delay(600);
  return {provider,sha256:job.captured.sha256,bytes:job.captured.bytes,outputs:1,state:job.state};
 }
 async function openRemotes(){
  const shelf=await context.newPage();
  await shelf.goto(appUrl);
  await shelf.locator('header [data-view=remotes]').click();
  return shelf;
 }
 const menu=(...labels)=>[...labels,'Local'];
 const initial=menu('Google Drive','Dropbox','OneDrive','Cloudflare');
 const afterGoogle=menu('Dropbox','OneDrive','Cloudflare','Google Drive');
 const afterDropbox=menu('OneDrive','Cloudflare','Google Drive','Dropbox');

 try{
  await mount();evidence.installed=await installed(sw);
  await wait(()=>sw.evaluate(()=>{const {desired,acknowledgedGeneration}=click2cloud.registrar.inspect();
   return desired?.generation===acknowledgedGeneration&&desired.rows.some(row=>row.providerAction==='local'&&row.parentId===null);
  }),'virgin Local native ACK');
  await open(app,'Downloads');
  await app.getByText('No ReDown downloads yet.',{exact:true}).waitFor();
  if(virginOnly){
   await open(app,'Screenshots');
   const selector=app.locator('[data-default-target]');
   await selector.locator('option[value=local]').waitFor({state:'attached'});
   if(virginBaseline){
    assert.equal(await selector.inputValue(),'');
    await press(sitePage,shortcuts[0][2]);
    const negative=await wait(async()=>(await reviews(sw)).find(row=>row.code==='SCREENSHOT_NO_MATCHING_RULES'),'baseline virgin no-match');
    assert.equal(negative.captured,undefined);
    assert.equal((await list()).total,0);
    await delay(650);
    await selector.selectOption('local');
    await app.locator('[data-default-status]').filter({hasText:'Default destination saved'}).waitFor();
    const healthy=await screens(shortcuts.slice(0,1));
    evidence.virgin={code:negative.code,explicitLocalControl:healthy,remoteRequests:fixture.remoteRequests};
    return;
   }
   const virgin=await wait(async()=>{
    const config=await rules(app);
    return config.onboardingVirgin&&config;
   },'onboarding initialized');
   assert.equal(await selector.inputValue(),'local');
   await app.getByRole('button',{name:'Save Local as default',exact:true}).waitFor();
   const rightClick=await native('virgin',initial);
   const count=Number(process.env.C2C_VIRGIN_CAPTURE_COUNT??100);
   assert(Number.isSafeInteger(count)&&count>=2&&count%2===0);
   const batch=Array.from({length:count/2},(_,index)=>shortcuts[index%shortcuts.length]);
   const saves=await screens(batch);
   assert.deepEqual(await rules(app),virgin);
   await context.close();
   context=await launch('local-downloads',extension,directory);
   await mount();
   assert.deepEqual(await rules(app),virgin);
   saves.push(...await screens(batch));
   assert.deepEqual(await rules(app),virgin);
   assert.equal((await list()).total,count+1);
   assert.equal(fixture.remoteRequests,0);
   assert.deepEqual(await reviews(sw),[]);
   evidence.virgin={nativeRightClick:rightClick,restart:true,verifiedPngs:saves,remoteRequests:fixture.remoteRequests};
   fixture.destinations=basicDestinationFixture();
   const shelf=await openRemotes();
   const auth=await basicCall(shelf,'auth.connect',{provider:'google'});
   assert.equal(auth.ready,true,JSON.stringify(auth));
   const defaultCard=await wait(async()=>{
    const config=await rules(app);
    return config.defaultOrigin==='first-connection'&&config.rules.find(card=>card.ruleId===config.defaultRuleId);
   },'verified Google folder established');
   assert.equal(defaultCard.destinations[0].location,'redown-folder');
   await shelf.close();await app.close();
   await press(sitePage,shortcuts[0][2]);
   const remote=await wait(async()=>(await reviews(sw)).find(row=>row.finishedAt&&row.state==='confirmed'),'Google delivery after 100 Local saves');
   const [result]=remote.outputs;
   const google=fixture.destinations.rows.google;
   const object=google.files.find(file=>file.id===result.objectId);
   assert(object);
   assert.equal(object.parent,google.folders[0].id);
   assert.equal(digest(object.body),remote.captured.sha256);
   assert.equal(remote.plan.outputs[0].target.location,'redown-folder');
   assert.equal(google.files.length,1);
   evidence.virgin.firstCloud={provider:'google',requested:remote.plan.outputs[0].target.location,
    parentVerified:true,sha256:digest(object.body),bytes:object.body.length,state:result.state};
   await delay(5200);
   await sw.evaluate(()=>{
    const healthy=chrome.identity.getAuthToken;
    globalThis.mockPassive={calls:0,missing:true};
    chrome.identity.getAuthToken=async params=>{
     if(params.interactive)throw Error('Unexpected interactive request');
     globalThis.mockPassive.calls++;
     return globalThis.mockPassive.missing?undefined:healthy(params);
    };
   });
   async function nextReceipt(){
    const seen=new Set((await reviews(sw)).map(row=>row.plan.operationId));
    await press(sitePage,shortcuts[0][2]);
    return wait(async()=>(await reviews(sw)).find(row=>row.finishedAt&&!seen.has(row.plan.operationId)),'passive Google receipt');
   }
   const blocked=await nextReceipt();
   assert.equal(blocked.outputs[0].code,'AUTH_REQUIRED');
   assert.equal(google.files.length,1);
   await sw.evaluate(()=>{globalThis.mockPassive.missing=false;});
   await delay(650);
   const recovered=await nextReceipt();
   const saved=google.files.find(file=>file.id===recovered.outputs[0].objectId);
   assert.deepEqual(recovered.plan.outputs[0].target,blocked.plan.outputs[0].target);
   assert.equal(recovered.plan.configurationVersion,blocked.plan.configurationVersion);
   assert.equal(recovered.state,'confirmed');
   assert.equal(saved.parent,google.folders[0].id);
   assert.equal(digest(saved.body),recovered.captured.sha256);
   assert.equal(google.files.length,2);
   evidence.virgin.passiveRecovery={shelfClosed:true,code:blocked.outputs[0].code,confirmed:recovered.state,
    sha256:digest(saved.body),parentVerified:true,passiveCalls:await sw.evaluate(()=>globalThis.mockPassive.calls)};
   assert.equal(evidence.virgin.passiveRecovery.passiveCalls,2);
   return;
  }
  const virginNative=await native('virgin',initial);
  await open(app,'Screenshots');
  const selection=app.locator('[data-default-target]');
  await selection.locator('option[value=local]').waitFor({state:'attached'});
  await app.locator('[data-rule-provider] option[value=local]').waitFor({state:'attached'});
  assert.equal(await selection.inputValue(),'');
  await automaticStatus('Automatic uses Local.');
  assert.deepEqual(await screenshotCall(app,'suggest-default'),{provider:'local'});
  assert.equal((await rules(app)).revision,0);
  const virginScreens=await screens(shortcuts);
  assert.equal((await rules(app)).revision,0);
  await open(app,'Downloads');
  await wait(()=>app.locator('[data-local-download]').count().then(count=>count===3),'Downloads card projection');
  assert.equal(fixture.remoteRequests,0);assert.equal(await verified(),0);assert.deepEqual(await reviews(sw),[]);

  await open(app,'Screenshots');
  const remoteShelf=await openRemotes();
  await basicLogin(remoteShelf,'google');
  await automaticStatus(/^Automatic uses Google Drive/);
  const lateGoogleNative=await native('late-google',afterGoogle);
  const googleAutomatic=await remoteScreenshot('google');
  await basicLogin(remoteShelf,'dropbox');
  await selection.locator('option').filter({hasText:'Dropbox · General Cloud'}).waitFor({state:'attached'});
  await automaticStatus(/^Automatic uses Google Drive/);
  const connectedNative=await native('connected',afterDropbox);
  await selection.selectOption('local');
  await wait(async()=> (await rules(app)).defaultTarget?.provider==='local','deliberate Local selection');
  const [explicitLocal]=await screens(shortcuts.slice(0,1));
  const dropbox=(await screenshotCall(app,'destinations')).find(entry=>entry.target.provider==='dropbox'&&entry.target.location==='general-cloud').target;
  const siteRule=await screenshotCall(app,'save',{name:'Exact site fixture',websites:[{kind:'host',value:site}],destinations:[dropbox]});
  const siteRuleId=siteRule.rules.find(rule=>rule.name==='Exact site fixture').ruleId;
  await basicCall(remoteShelf,'auth.logout',{provider:'dropbox'});
  await wait(async()=>!(await screenshotCall(app,'destinations')).some(entry=>entry.target.provider==='dropbox'&&entry.connected),'Dropbox disconnected');
  const [unboundLocal]=await screens(shortcuts.slice(0,1));
  assert.deepEqual(await rules(app),siteRule);
  assert.equal(await verified(),1);
  assert.equal(fixture.providers.dropbox.writes.length,0);
  await basicLogin(remoteShelf,'dropbox');
  const reconnectedNative=await native('reconnected',afterDropbox);
  const siteRemote=await remoteScreenshot('dropbox');
  await screenshotCall(app,'delete',{ruleId:siteRuleId});
  const ruleConfig=await screenshotCall(app,'save',{name:'Mixed fixture',websites:[{kind:'all'}],destinations:[{provider:'local'},dropbox]});
  const [mixed]=await screens(shortcuts.slice(0,1));
  const remote=await wait(async()=> (await reviews(sw)).find(job=>job.finishedAt&&job.plan.operationId===mixed.operationId),'mixed remote receipt');
  assert.equal(remote.state,'confirmed');assert.deepEqual(remote.plan.outputs.map(output=>output.target.provider),['dropbox']);
  assert.equal(remote.captured.sha256,mixed.sha256);assert.equal(fixture.providers.dropbox.writes.length,2);
  assert.equal(digest(fixture.providers.dropbox.writes.at(-1).body),mixed.sha256);
  assert.equal(await verified(),3);
  await screenshotCall(app,'delete',{ruleId:ruleConfig.rules.find(rule=>rule.name==='Mixed fixture').ruleId});
  await basicCall(remoteShelf,'auth.logout',{provider:'google'});
  await selection.selectOption('');
  await automaticStatus(/^Automatic uses Dropbox/);
  await basicCall(remoteShelf,'auth.logout',{provider:'dropbox'});
  await automaticStatus('Automatic uses Local.');
  const signedOutNative=await native('signed-out',afterDropbox);
  const beforeFailure=(await list()).total;
  await nativeBasicSave(context,'local','source-failure',{outcome:async()=>{
   const failed=await wait(async()=>{const data=await list(),row=data.rows[0];return data.total===beforeFailure+1&&row.state==='failed'&&row;},'source download did not complete');
   assert.equal(failed.error,'SOURCE_HTTP_ERROR');assert.equal(failed.downloadId,undefined);
   evidence.localSourceFailure={state:failed.state,code:failed.error};
  }});
  const beforeRestart=await list();
  await context.close();context=await launch('local-downloads',extension,directory);await mount();
  assert.equal((await list()).total,beforeRestart.total);
  assert.equal((await rules(app)).defaultTarget,null);
  const restartNative=await native('restart',initial);
  const afterRestart=await screens(shortcuts.slice(1));
  await open(app,'Screenshots');await automaticStatus('Automatic uses Local.');
  const restartedRemotes=await openRemotes();
  await basicLogin(restartedRemotes,'dropbox');
  await automaticStatus(/^Automatic uses Dropbox/);
  await basicLogin(restartedRemotes,'google');
  await automaticStatus(/^Automatic uses Google Drive/);
  const reversedNative=await native('reverse-connection-order',menu('OneDrive','Cloudflare','Dropbox','Google Drive'));
  await open(restartedRemotes,'Settings');
  for(const provider of ['google-drive','dropbox','onedrive','cloudflare']){
   await restartedRemotes.locator('[data-provider-visible="'+provider+'"]').uncheck();
   await wait(()=>sw.evaluate(provider=>{
    const {desired,acknowledgedGeneration}=click2cloud.registrar.inspect();
    return desired?.generation===acknowledgedGeneration&&!desired.rows.some(row=>row.origin.provider===provider);
   },provider),provider+' hidden from native menu');
  }
  const hiddenNative=await native('local-only',['Local']);
  const recordsAfterBrowserRestart=(await list()).total;
  const repeated=61-recordsAfterBrowserRestart;
  await sw.evaluate(async ({site,repeated})=>{
   const row=click2cloud.registrar.inspect().desired.rows.find(item=>item.providerAction==='local');
   for(let index=0;index<repeated;index++)await click2cloud.registrar.handleClick({menuItemId:row.id,srcUrl:'https://'+site+'/repeated.png',mediaType:'image'});
  },{site,repeated});
  await wait(async()=> (await list()).total===61,'61 owned records');
  await open(app,'Downloads');
  const cards=app.locator('[data-local-download]'), page=app.locator('[data-page]');
  await wait(async()=>await cards.count()===30&&await page.innerText()==='Page 1 of 3','first Downloads page');
  await app.getByRole('button',{name:'Next',exact:true}).click();
  await wait(async()=>await cards.count()===30&&await page.innerText()==='Page 2 of 3','second Downloads page');
  await app.getByRole('button',{name:'Next',exact:true}).click();
  await wait(async()=>await cards.count()===1&&await page.innerText()==='Page 3 of 3','last Downloads page');
  await app.getByRole('button',{name:'Previous',exact:true}).click();
  await wait(async()=>await cards.count()===30&&await page.innerText()==='Page 2 of 3','previous Downloads page');
  assert.equal(await verified(),3);assert.equal(fixture.providers.dropbox.writes.length,2);
  evidence.local={virginNative,virginScreens,virginRemoteRequests:0,lateGoogleNative,googleAutomatic,connectedNative,
   explicitLocal,unboundLocal,reconnectedNative,siteRemote,mixed,remoteWrites:3,remoteVerifiedOperations:3,
   signedOutNative,recordsBeforeBrowserRestart:beforeRestart.total,restartNative,reversedNative,hiddenNative,
   recordsAfterBrowserRestart,afterRestart,pagesAt61:[30,30,1],evidenceClass:'installed Chrome with disposable HTTPS providers and actual disk bytes'};
 }finally{await context.close();}
}

async function installedOperationalRecovery(){
 const baseline=process.env.C2C_OPERATIONAL_BASELINE==='1';
 fixture={provider:'recovery',cloudflare:0,providers:fixtureRows(),remoteRequests:0};
 const directory=join(profile,'recovery-downloads');
 await mkdir(directory);
 const context=await launch('operational-recovery',extension,directory);
 try{
  const sw=await worker(context);
  const browser=await context.browser().newBrowserCDPSession();
  await browser.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:directory});
  await browser.detach();
  const app=await context.newPage();
  await app.goto(appUrl);
  const call=(method,params={})=>app.evaluate(({method,params})=>chrome.runtime.sendMessage({
   channel:'engine',version:'3+1.1',method,params}),{method,params});
  const initial=await wait(async()=>{const reply=await call('getConfiguration');return reply.data?.generation.applied?reply.data:null;},'virgin ACK');
  assert.equal(await app.locator('#operational-recovery').count(),0);
  const currentNative=()=>sw.evaluate(()=>click2cloud.registrar.inspect().desired.rows.filter(row=>row.parentId===null&&row.role!=='separator').map(row=>row.label));
  assert.deepEqual(new Set(await currentNative()),new Set(['Google Drive','OneDrive','Dropbox','Cloudflare','Local']));
  const list=()=>app.evaluate(async()=>(await chrome.runtime.sendMessage({channel:'redown-local-downloads',method:'list',page:1})).data);
  const verifyLocal=(suffix,onlyLocal)=>nativeBasicSave(context,'local',suffix,{
   ...(onlyLocal?{expectedMenu:['Local']}:{}),
   outcome:async({filename})=>{
    const row=await wait(async()=>(await list()).rows.find(item=>item.filename===filename&&item.state==='complete'),'Local file completion');
    const bytes=await readFile(row.lastLocation);
    assert.equal(digest(bytes),digest(ordinaryImage));
    return {bytes:bytes.length,sha256:digest(bytes)};
   }
  });
  evidence.healthyLocal=await verifyLocal('before-recovery');
  await screenshotCall(app,'select-default',{target:{provider:'local'}});
  const screenshotPage=await context.newPage();
  await screenshotPage.goto('https://'+site+'/healthy-screenshot');
  await press(screenshotPage,shortcuts[0][2]);
  const originalScreenshot=await wait(async()=> (await list()).rows.find(row=>row.sourceType==='screenshot'&&row.state==='complete'),
   'healthy explicit Local screenshot');
  const originalPng=await readFile(originalScreenshot.lastLocation);
  assert.equal(originalPng.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  evidence.healthyScreenshot={bytes:originalPng.length,sha256:digest(originalPng)};
  await screenshotPage.close();
  await app.bringToFront();
  const connected=process.env.C2C_RECOVERY_CONNECTED==='1';
  if(!baseline&&connected){
   for(const provider of ['google','dropbox']){
    const result=await basicCall(app,'auth.connect',{provider});
    assert.equal(result.ready,true,JSON.stringify({provider,reason:result.reason,message:result.message,
     state:result.phase,fixtureRequests:fixture.remoteRequests}));
   }
   const {provider,accountId,rootId}=await basicCall(app,'settings.getMenuDestination',{provider:'google'});
   await basicCall(app,'settings.setMenuDestination',{provider,accountId,rootId,location:'general-cloud'});
   await screenshotCall(app,'select-default',{target:{provider:'google',accountId,location:'general-cloud'}});
  }
  const epoch=await sw.evaluate(()=>{globalThis.recoveryFixtureEpoch=crypto.randomUUID();return recoveryFixtureEpoch;});
  const httpStarted=fixture.remoteRequests;
  const original=await call('getConfiguration');
  const databaseLost=process.env.C2C_RECOVERY_DELETE_DATABASE==='1';
  const retainUncertain=process.env.C2C_RECOVERY_FORCE_PARTIAL==='1'&&!databaseLost;
  await sw.evaluate(async ({databaseLost,retainUncertain})=>{
   if(databaseLost){
    const request=indexedDB.deleteDatabase('click2cloud-current-v1');
    await new Promise((resolve,reject)=>{request.onsuccess=resolve;request.onerror=()=>reject(request.error);});
    return;
   }
   const opened=indexedDB.open('click2cloud-current-v1',1);
   const db=await new Promise((resolve,reject)=>{opened.onsuccess=()=>resolve(opened.result);opened.onerror=()=>reject(opened.error);});
   try{
    const tx=db.transaction(['state','journal','checkpoints'],'readwrite');
    const state=tx.objectStore('state');
    for(const key of ['product','mode:simple','mode:nested','mode:depth','generation','configurationIntegrity','configurationProvenance','journalMeta'])state.delete(key);
    if(retainUncertain)state.put({id:'remote-result:qualification-uncertain',value:{operationId:'qualification-uncertain',kind:'save',
     state:'uncertain',code:'WRITE_UNCONFIRMED',at:Date.now()}});
    tx.objectStore('journal').clear();
    tx.objectStore('checkpoints').clear();
    await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
   }finally{db.close();}
  },{databaseLost,retainUncertain});
  const lost=await call('getConfiguration');
  assert.equal(lost.code,'CONFIGURATION_RECORD_MISSING');
  await open(app,'Settings');
  await app.locator('header [data-view="remotes"]').click();
  if(baseline){
   await app.goto(appUrl);
   await app.getByRole('heading',{name:'Local Configuration Needs Recovery'}).waitFor();
   assert.equal(await app.locator('#reset-recover').count(),0);
   assert.equal((await call('requestRestorePreview')).data.available,false);
   evidence.recovery={baseline:true,condition:lost.code,resetAvailable:false,initialGeneration:initial.generation.applied};
   return;
  }
  const recovery=app.getByRole('button',{name:'Reset & Recover',exact:true});
  await recovery.waitFor();
  assert.equal(await app.locator('#operational-recovery').evaluate(card=>!!(card.compareDocumentPosition(document.querySelector('.remote-cloudflare'))&Node.DOCUMENT_POSITION_PRECEDING)),true);
  assert.equal(await app.locator('#operational-recovery details').evaluate(details=>details.open),false);
  await open(app,'Settings');
  await recovery.waitFor();
  await app.locator('header [data-view="explorer"]').click();
  await recovery.waitFor();
  await app.locator('header [data-view="remotes"]').click();
  if(process.env.C2C_RECOVERY_FORCE_PARTIAL==='1'){
   await sw.evaluate(()=>{
    globalThis.fixtureDatabases=indexedDB.databases.bind(indexedDB);
    indexedDB.databases=()=>Promise.reject(new DOMException('fixture storage I/O','UnknownError'));
   });
   assert.equal((await call('getEngineHealth',{view:'recovery'})).data.eligibility,'blocked');
   await sw.evaluate(()=>{indexedDB.databases=fixtureDatabases;});
  }
  const preview=(await call('getEngineHealth',{view:'recovery'})).data;
  assert.equal(preview.eligibility,'confirmation-required');
  const denied=await sw.evaluate(async previewToken=>click2cloud.api.invoke({
   version:'3+1.1',method:'recoverOperations',params:{previewToken,idempotencyKey:'ungranted',replace:true}},'ungranted'),preview.previewToken);
  assert.equal(denied.code,'PERMISSION_DENIED');
  if(process.env.C2C_RECOVERY_FORCE_PARTIAL==='1'){
   await sw.evaluate(()=>{
    globalThis.recoveryNativeRemove=chrome.contextMenus.remove;
    chrome.contextMenus.remove=()=>{throw Error('fixture native acknowledgement failure');};
   });
  }
  app.once('dialog',dialog=>dialog.accept());
  await recovery.focus();
  await app.keyboard.press('Enter');
  const partial=process.env.C2C_RECOVERY_FORCE_PARTIAL==='1';
  let receipt;
  if(partial){
   await app.locator('#recovery-progress').getByText(/Recovery is incomplete/).waitFor();
   const status=(await call('getEngineHealth',{view:'recovery'})).data;
   receipt=status.receipt;
   assert.equal(status.retryPending,true);
   assert.equal(receipt.configurationCommit,'confirmed');
   assert.equal(receipt.components.native.state,'blocked');
   await sw.evaluate(()=>{chrome.contextMenus.remove=recoveryNativeRemove;});
   const revised=(await call('getConfiguration')).data.product.revision;
   await recovery.focus();
   await app.keyboard.press('Enter');
   await recovery.waitFor({state:'hidden'});
   assert.equal((await call('getConfiguration')).data.product.revision,revised);
  }else try{await recovery.waitFor({state:'hidden',timeout:23000});}
  catch(error){
   const diagnostic=await call('getEngineHealth',{view:'recovery'});
   throw Error(JSON.stringify({message:await app.locator('#recovery-progress').textContent(),diagnostic}),{cause:error});
  }
  const restored=(await call('getConfiguration')).data;
  const outcome=(await call('getEngineHealth',{view:'recovery'})).data.receipt;
  assert.equal(outcome.state,'completed',JSON.stringify(outcome));
  assert.equal(outcome.providerCalls,0);
  if(retainUncertain)assert.equal((await sw.evaluate(()=>click2cloud.current.readRemoteResult('qualification-uncertain'))).state,'uncertain');
  assert.equal(restored.product.localRouting,true);
  assert.equal(restored.configurationOrigin,'PACKAGED_LOCAL_RECOVERY');
  assert(restored.generation.applied>original.data.generation.applied);
  assert.equal(restored.generation.applied,restored.generation.desired);
  assert.equal(await app.locator('html').getAttribute('data-aesthetic'),'onyx');
  assert.equal(await sw.evaluate(()=>globalThis.recoveryFixtureEpoch),epoch);
  assert.deepEqual(await currentNative(),['Local']);
  const native=await verifyLocal('after-recovery',true);
  const page=await context.newPage();
  await page.goto('https://'+site+'/recovered-screenshot');
  const seen=(await list()).total;
  await press(page,shortcuts[0][2]);
  const local=await wait(async()=>{const data=await list();return data.total===seen+1&&data.rows.find(item=>item.sourceType==='screenshot'&&item.state==='complete'&&item.id!==originalScreenshot.id);},'post-recovery keyboard screenshot');
  const screenshot=await readFile(local.lastLocation);
  assert.equal(screenshot.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(screenshot.length,local.bytes);
  assert.equal(await sw.evaluate(()=>click2cloud.current.countRemoteResults(row=>Number.isFinite(row.badgeVerifiedAt))),0);
  await app.bringToFront();
  await open(app,'Queue');
  await app.getByText(local.filename,{exact:true}).first().waitFor();
  await open(app,'History');
  if(!retainUncertain)await app.getByText(/No saves in this display range/).waitFor();
  else await app.locator('#main [role="status"]').first().waitFor();
  const recoveryRemoteRequests=fixture.remoteRequests-httpStarted;
  if(process.env.C2C_RECOVERY_CONNECTED!=='1')assert.equal(recoveryRemoteRequests,0);
  evidence.recovery={baseline:false,condition:lost.code,initialGeneration:initial.generation.applied,
   databaseLost,finalGeneration:restored.generation.applied,actualLocalFile:native,screenshot:{bytes:screenshot.length,sha256:digest(screenshot)},
   sameInstalledWorker:true,remoteHistoryCount:0,newLocalQueueEntry:true,fixtureRemoteRequests:recoveryRemoteRequests,
   retainedConnections:connected,retainedUncertainReceipt:retainUncertain,...(receipt?{partial:receipt}:{}),outcome};
  const jobDismiss=await app.evaluate(async sourceRecordId=>{
   const {createHistoryStore}=await import(chrome.runtime.getURL('src/queue/store.mjs'));
   const history=createHistoryStore();
   try{
    const {items}=await history.jobs({limit:20});
    const row=items.find(item=>item.sourceRecordId===sourceRecordId);
    if(!row)return false;
    const result=await chrome.runtime.sendMessage({channel:'queue-control',action:'dismiss',recordId:row.recordId});
    return result.ok&&(await history.job(row.recordId))?.acknowledged===true;
   }finally{await history.close();}
  },local.id);
  assert.equal(jobDismiss,true);
  evidence.recovery.queueDismissed=true;

  const originalMenu=(await call('exportMenuManifest')).data.manifest;
  if(connected)assert(originalMenu.preferences.localPreferences.basicDestinations.some(row=>row.provider==='google'&&row.location==='general-cloud'));
  assert.equal(originalMenu.preferences.localPreferences.appearance.id,'onyx');
  const manifest=structuredClone(originalMenu);
  manifest.preferences.theme='light';
  manifest.preferences.localPreferences.appearance.onyxFinish='platinum';
  manifest.preferences.localPreferences.history.timezone='Etc/UTC';
  manifest.preferences.localPreferences.queue.normalMinutes=15;
  const draft=(await call('previewMenuManifest',{json:JSON.stringify(manifest)})).data;
  const check=(await call('inspectManifestBindings',{draftId:draft.id,options:{policy:'replace-all',replaceIds:[],applyPreferences:true}})).data;
  const applied=await call('commitMenuManifest',{draftId:draft.id,previewToken:check.preview.token,
   expectedRevision:check.preview.expectedRevision,idempotencyKey:crypto.randomUUID(),partial:false});
  assert.equal(applied.data?.preferencesRestored,true,JSON.stringify(applied));
  const reexported=(await call('exportMenuManifest')).data.manifest;
  assert.deepEqual(reexported,manifest);
  evidence.recovery.menuAndPreferenceRoundTrip=Object.keys(reexported.preferences.localPreferences);

  if(process.env.C2C_RECOVERY_REMOTE_FIXTURE==='1'){
   await app.locator('header [data-view="remotes"]').click();
   if(!connected){
    const auth=await basicCall(app,'auth.connect',{provider:'google'});
    assert.equal(auth.ready,true,JSON.stringify({reason:auth.reason,message:auth.message,fixtureRequests:fixture.remoteRequests}));
   }
   assert.equal((await rules(app)).rules[0].destinations[0].provider,'local');
   const saved=(await call('exportScreenshotManifest')).data;
   const manifest=JSON.parse(saved.json);
   manifest.rules[0].destinations=[{provider:'google',accountId:account,location:'general-cloud'}];
   const imported=await call('applyScreenshotManifest',{json:JSON.stringify(manifest),expectedRevision:saved.revision,confirmed:true});
   assert.equal(imported.state,'completed',JSON.stringify(imported));
   await delay(600);
   await press(page,shortcuts[1][2]);
   const job=await wait(async()=> (await reviews(sw)).find(row=>row.finishedAt&&row.state==='confirmed'),'remote screenshot verified after reconnection');
   const output=job.outputs[0],stored=providerBytes(job,output);
   assert.equal(digest(stored),job.captured.sha256);
   assert.equal(output.state,'confirmed');
   await app.bringToFront();
   await open(app,'History');
   const filename=job.plan.outputs[0].key;
   await app.getByText(filename,{exact:true}).first().waitFor();
   evidence.recovery.reconnectedFixture={provider:'google',sha256:digest(stored),bytes:stored.length,newHistory:true};
  }
 }finally{await context.close();}
}

async function installedScreenshotManifest(){
 fixture={provider:'manifest',cloudflare:0,providers:fixtureRows(),remoteRequests:0};
 const directory=join(profile,'manifest-downloads');
 const manifests=new URL('../codex/redown-3.35/manifests/',import.meta.url);
 const hashes=JSON.parse(await readFile(new URL('../codex/redown-3.35/manifests.sha256.json',import.meta.url)));
 const files=Object.fromEntries(await Promise.all(Object.entries(hashes).map(async ([filename,sha256])=>{
  const json=await readFile(new URL(filename,manifests),'utf8');
  assert.equal(digest(json),sha256,filename);
  return [filename,{json,sha256}];
 })));
 await mkdir(directory);
 let context,sw,app;
 async function mount(){
  context=await launch('screenshot-manifest',extension,directory);
  sw=await worker(context);
  app=await context.newPage();await app.goto(appUrl);
  const downloads=await context.browser().newBrowserCDPSession();
  await downloads.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:directory});
  await downloads.detach();
 }
 const invoke=(method,params={})=>app.evaluate(({method,params})=>chrome.runtime.sendMessage({
  channel:'engine',version:'3+1.1',method,params
 }),{method,params});
 const call=async(method,params)=>{
  const result=await invoke(method,params);
  assert.equal(result.state,'completed',JSON.stringify(result));
  return result.data;
 };
 const snapshot=()=>call('exportScreenshotManifest');
 const validate=json=>call('validateScreenshotManifest',{json});
 const apply=async(json,expectedRevision)=>{
  const {snapshot}=await validate(json);
  return call('applyScreenshotManifest',{json,expectedRevision,expectedSnapshot:snapshot,confirmed:true});
 };
 const list=()=>app.evaluate(async()=>(await chrome.runtime.sendMessage({
  channel:'redown-local-downloads',method:'list',page:1
 })).data);
 try{
  await mount();
  evidence.installed=await installed(sw);
  const virgin=await snapshot();
  assert.equal(virgin.ruleCount,0);
  assert.deepEqual(virgin.cardBudget,{limit:3,usage:Object.fromEntries(shortcuts.map(([command])=>[command,0]))});
  await app.locator('#header-more').click();
  await app.locator('#header-menu [data-view=settings]').click();
  const panel=app.locator('#screenshot-manifest');
  await panel.waitFor();
  assert(await app.locator('#portable-menu-manifests').isVisible());
  assert.equal(await app.locator('#debug-mode').isChecked(),false);
  const choose=json=>panel.locator('input[type=file]').setInputFiles({name:'manifest.json',mimeType:'application/json',buffer:Buffer.from(json)});
  const mixed=files['mixed-local-cloud.json'];
  await choose(mixed.json);
  await panel.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.deepEqual(await snapshot(),virgin);
  await choose('{');
  await panel.getByRole('status').filter({hasText:'not a valid Screenshot Manifest'}).waitFor();
  assert.deepEqual(await snapshot(),virgin);
  await choose(mixed.json);
  const replace=panel.getByRole('button',{name:'Replace Configuration'});
  await replace.waitFor();
  await screenshotCall(app,'save',{name:'Concurrent edit',websites:[],destinations:[{provider:'local'}]});
  const concurrent=await snapshot();
  await replace.click();
  await panel.getByRole('status').filter({hasText:'changed after validation'}).waitFor();
  assert.deepEqual(await snapshot(),concurrent);
  await choose(mixed.json);
  await replace.click();
  await panel.getByRole('status').filter({hasText:'saved with 2 rules'}).waitFor();
  assert.deepEqual(JSON.parse((await snapshot()).json),{dedup:true,diagnosticsEnabled:true,defaultHandled:false,...JSON.parse(mixed.json)});
  evidence.manifestGui={debugMode:false,cancel:true,invalid:true,staleReplacementRejected:true,revalidatedReplacement:true};
  const existing=await snapshot();
  const scoped=JSON.stringify({schemaVersion:1,defaultRule:0,rules:[{name:'Observed representative',active:true,
   websites:[{kind:'host',value:site},{kind:'all'}],destinations:[{provider:'google',accountId:account,location:'redown-folder'}]}]});
  await apply(scoped,existing.revision);
  await open(app,'Screenshots');
  const config=await rules(app);
  const card=config.rules.find(row=>row.ruleId===config.defaultRuleId);
  const selector=app.locator('[data-default-target]');
  await selector.locator('option').filter({hasText:/^Google Drive · ReDown Folder · Unavailable$/}).waitFor({state:'attached'});
  await app.locator('[data-rule-edit="'+card.ruleId+'"]').getByText('All websites',{exact:true}).waitFor();
  assert.equal(card.websites.length,2);
  await app.evaluate(()=>{
   const send=chrome.runtime.sendMessage.bind(chrome.runtime);
   chrome.runtime.sendMessage=async (message,...rest)=>{
    if(message?.channel==='screenshot'&&message.method==='select-default'){
     window.quickObserved=message.params.expectedRepresentative;
     await new Promise(resolve=>{window.releaseQuick=resolve;});
    }
    return send(message,...rest);
   };
  });
  await selector.selectOption('local');
  await app.waitForFunction(()=>typeof window.releaseQuick==='function');
  assert.deepEqual(await app.evaluate(()=>window.quickObserved),{ruleId:card.ruleId,revision:card.revision});
  const advanced=await screenshotCall(app,'save',{...card,expectedRevision:card.revision,websites:[{kind:'host',value:site}]});
  await app.evaluate(()=>window.releaseQuick());
  await app.locator('[data-default-status]').filter({hasText:'This rule changed'}).waitFor();
  assert.deepEqual(await rules(app),advanced);
  evidence.quickSelectorGui={staleRejected:true,advancedScopeRetained:true,allWebsiteSummaryMatchesOr:true};

  await screenshotCall(app,'save',{name:'Preexisting settings',websites:[],destinations:[{provider:'local'}]});
  evidence.manifestApi=[];
  for(const [name,{json,sha256}] of Object.entries(files)){
   const prior=await snapshot();
   const {revision,ruleCount}=await validate(json);
   assert.equal(revision,prior.revision);
   assert.deepEqual(await snapshot(),prior);
   const applied=await apply(json,revision);
   const readback=await snapshot();
   assert.equal(applied.ruleCount,ruleCount);
   const {defaultTarget,...input}=JSON.parse(json);
   const expected={dedup:true,diagnosticsEnabled:true,defaultHandled:false,...input};
   if(defaultTarget){
    expected.defaultRule=0;
    expected.rules=[{name:'Default Screenshots',active:true,websites:[],destinations:[defaultTarget]},...expected.rules];
   }
   assert.deepEqual(JSON.parse(readback.json),expected,name);
   assert.equal((await apply(json,readback.revision)).revision,readback.revision);
   evidence.manifestApi.push({file:name,sha256,rules:ruleCount,state:'passed'});
  }
  const prior=await snapshot();
  const invalid=await invoke('applyScreenshotManifest',{json:'{',expectedRevision:prior.revision,confirmed:true});
  assert.equal(invalid.code,'SCREENSHOT_MANIFEST_INVALID');
  assert.deepEqual(await snapshot(),prior);
  const targetFile=files['basic-destinations.json'];
  await apply(targetFile.json,prior.revision);
  const beforeRestart=await snapshot();
  await context.close();await mount();
  assert.deepEqual(await snapshot(),beforeRestart);
  await sw.evaluate(()=>{
   const capture=chrome.tabs.captureVisibleTab.bind(chrome.tabs);
   chrome.tabs.captureVisibleTab=async(...args)=>{
    const result=await capture(...args);
    const bytes=await (await fetch(result)).arrayBuffer();
    globalThis.manifestCapture=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))]
     .map(byte=>byte.toString(16).padStart(2,'0')).join('');
    return result;
   };
  });
  const sitePage=await context.newPage();
  await sitePage.goto('https://'+site+'/manifest-api');
  await press(sitePage,shortcuts[0][2]);
  const refused=await wait(async()=>(await reviews(sw)).find(row=>row.finishedAt&&row.code==='SCREENSHOT_DESTINATION_UNAVAILABLE'),
   'six retained but unbound remote claims');
  assert.equal(refused.outputs.length,6);
  assert.equal(refused.captured,undefined);
  assert.equal((await list()).total,0);
  assert.equal(fixture.remoteRequests,0);
  const local=JSON.stringify({schemaVersion:1,defaultRule:0,rules:[{name:'Local',active:true,websites:[],destinations:[{provider:'local'}]}]});
  await apply(local,beforeRestart.revision);
  const localCommit=await snapshot();
  await press(sitePage,shortcuts[1][2]);
  const saved=await wait(async()=>{
   const rows=await list();
   return rows.total===1&&rows.rows.find(row=>row.state==='complete'&&row.sourceType==='screenshot');
  },'native Local download after explicit manifest restore');
  const bytes=await readFile(saved.lastLocation),sha256=digest(bytes);
  assert.equal(sha256,await sw.evaluate(()=>globalThis.manifestCapture));
  assert.equal(fixture.remoteRequests,0);
  assert.deepEqual((await reviews(sw)).map(row=>row.plan.operationId),[refused.plan.operationId]);
  assert.deepEqual(await snapshot(),localCommit);
  evidence.manifestRestart={file:'basic-destinations.json',manifestSha256:targetFile.sha256,
   unavailableClaims:refused.outputs.length,unavailableStage:refused.failureStage,
   explicitLocalAfterFailedRemote:true,captureSha256:sha256,bytes:bytes.length,outputs:1,state:saved.state,remoteRequests:0};
 }finally{await context?.close();}
}

try{
 if(process.env.C2C_OPERATIONAL_RECOVERY_ONLY==='1')await installedOperationalRecovery();
 else if(process.env.C2C_SCREENSHOT_MANIFEST_ONLY==='1')await installedScreenshotManifest();
 else if(virginOnly||process.env.C2C_LOCAL_DOWNLOADS_ONLY==='1')await installedLocalDownloads();
 else if(process.env.C2C_AUTH_RETRY_ONLY==='1')await installedConnectRetries();
 else {
 if(heldSetupOnly){
  let releaseSetup;
  fixture={provider:'cloudflare',cloudflare:0,providers:fixtureRows(),r2:{objects:new Map(),writes:[]},
   holdSetup:new Promise(resolve=>{releaseSetup=resolve;})};
  const context=await launch('held-cloudflare-setup');
  try{
   const sw=await worker(context);
   const app=await context.newPage();await app.goto(appUrl);
   const auth=await basicCall(app,'auth.connect',{provider:'google'});
   assert.equal(auth.ready,true,JSON.stringify(auth));
   await open(app,'Screenshots');
   await app.locator('[data-default-target]').selectOption({label:'Google Drive · General Cloud'});
   await wait(async()=>{
    const config=await rules(app),representative=config.rules.find(row=>row.ruleId===config.defaultRuleId);
    return representative?.destinations[0]?.provider==='google'&&representative.destinations[0].location==='general-cloud';
   },'saved Google screenshot target');
   await app.locator('header [data-view=remotes]').click();
   await app.locator('#login').click();
   await app.locator('#true-remote-welcome').waitFor();
   await wait(()=>fixture.setupEntered===true,'held fresh Cloudflare Workers preparation');
   await wait(()=>sw.evaluate(()=>{
    const {desired,acknowledgedGeneration}=click2cloud.registrar.inspect();
    return desired?.generation===acknowledgedGeneration&&desired?.rows.some(row=>row.role==='save'&&row.target?.provider==='cloudflare');
   }),'acknowledged Cloudflare route during hold');
   await nativeBasicSave(context,'google','workers-setup-held',{configuredCloudflare:true});
   const sitePage=context.pages()[0];await sitePage.goto('https://'+site+'/held-cloudflare-setup');
   const screenshots=[];
   for(const [command,shortcut,keys] of shortcuts){
    await press(sitePage,keys);
    const job=await wait(async()=>(await reviews(sw)).find(row=>row.finishedAt&&row.plan.commandId===command),shortcut+' during Workers setup hold');
    assert.equal(job.state,'confirmed');
    assert.equal(job.plan.outputs[0].target.provider,'google');
    assert.equal(digest(providerBytes(job,job.outputs[0])),job.captured.sha256);
    screenshots.push({shortcut,bytes:job.captured.bytes,sha256:job.captured.sha256});
   }
   assert.equal(fixture.r2.writes.length,0);
   assert(await app.locator('#true-remote-welcome').isVisible());
   evidence.installed=await installed(sw);
   evidence.heldCloudflareSetup={provider:'google',welcomeUntouched:true,healthyFinishedBeforeRelease:true,
    boundary:'Cloudflare Workers HTTP request',verifiedNativeHistory:true,screenshots};
  }finally{releaseSetup();await context.close();}
 }
 if(process.env.C2C_BASIC_DESTINATIONS==='1'){
  await installedDestinations();
  const output=process.env.C2C_SCREENSHOT_EVIDENCE;
  if(output)await writeFile(output,JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify(evidence));
 }
 if(googleRegressionBase)await googleNativeRegression();
 for(const provider of (heldSetupOnly||googleRegressionBase||process.env.C2C_BASIC_DESTINATIONS==='1'||process.env.C2C_SCREENSHOT_SKIP_BASIC==='1'?[]:
  targets.filter(provider=>!process.env.C2C_SCREENSHOT_PROVIDER||provider===process.env.C2C_SCREENSHOT_PROVIDER))){
  fixture={provider,cloudflare:0,providers:fixtureRows()};
  const installedPath=upgradeBase?join(profile,'installed-'+provider):extension;
  if(upgradeBase)await cp(upgradeBase,installedPath,{recursive:true});
  let context=await launch(provider,installedPath);
  try{
   const sw=await worker(context);
   const saved=[];
   const accountName=remotes[provider];
   const app=await context.newPage();
   await app.goto('chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html');
   const card=app.getByRole('region',{name:accountName,exact:true});
   await card.getByRole('button',{name:'Connect',exact:true}).click();
   await card.getByRole('button',{name:'Connected',exact:true}).waitFor({timeout:10000});
   await open(app,'Screenshots');
   await app.locator('[data-default-target]:enabled').waitFor({timeout:8000});
   assert.equal(await app.locator('[data-default-target]').inputValue(),'');
   const choices=app.locator('[data-default-target] option');
   const current=['3.34.7','3.34.9'].includes(startingVersion);
   await choices.filter({hasText:accountName+(current?' · General Cloud':' · Connected')}).waitFor({state:'attached'});
   assert.deepEqual(await choices.allTextContents(),['Automatic',...['Google Drive','Dropbox','OneDrive','Cloudflare R2']
    .flatMap(name=>name!==accountName?[name+' · Unavailable']:current?
     [name+' · General Cloud',name+' · ReDown Folder']:[name+' · Connected']),...(startingVersion==='3.34.9'?['Local']:[])]);
   assert.equal(await choices.filter({hasText:'Unavailable'}).count(),3);
   assert.equal(await app.getByText('Cloudflare Directories',{exact:true}).filter({visible:true}).count(),0);
   await shot(app,'screenshots-'+provider+'-only');
   await app.close();
   const page=context.pages()[0];await page.goto('https://'+site+'/');await page.bringToFront();
   const operations=new Set();
   for(const [command,shortcut,keys] of shortcuts){
   await page.bringToFront();
   execFileSync('python3',['tests/fixtures/screenshot-x11.py','focus']);
   execFileSync('python3',['tests/fixtures/screenshot-x11.py','key',...keys]);
   const job=await wait(async()=>sw.evaluate(async command=>(await click2cloud.current.readScreenshotReceipts())
    .find(row=>row.finishedAt&&row.plan.commandId===command),command),'native '+shortcut+' publication');
   assert(!operations.has(job.plan.operationId));operations.add(job.plan.operationId);
   assert.equal(job.state,'confirmed',JSON.stringify({code:job.code,outputs:job.outputs}));
   assert.equal(job.plan.outputs.length,1);assert.equal(job.plan.outputs[0].target.provider,provider);
   assert.equal(job.outputs[0].destination.accountId,account);
   const png=providerBytes(job,job.outputs[0]);
   assert.equal(digest(png),job.captured.sha256);
   const history=await context.newPage();
   await history.goto('chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html');
   await open(history,'History');
   await history.locator(`[data-provider="${provider}"]`).filter({hasText:job.outputs[0].filename}).waitFor({timeout:10000});
   const preview=upgradeBase?null:await checkPreview(history,job,job.outputs[0],{consent:provider==='dropbox'&&operations.size===1});
   saved.push(job);
   await shot(history,'history-'+provider+'-'+(shortcut==='Alt+Q'?'alt-q':'ctrl-shift-y'));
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
    const raw=strFromU8(files['screenshot-receipts.jsonl']).trim().split('\n').map(line=>JSON.parse(line))
     .find(row=>row.operationId===operationId);
    return {locate,raw};
   },{operationId:job.plan.operationId,outputId:job.outputs[0].outputId});
   assert.equal(exported.locate.data.confirmed,true);
   assert.equal(exported.raw.outputs[0].provider,provider);
   assert.equal(exported.raw.outputs[0].actualDestination.accountId,account);
   assert.equal(exported.raw.outputs[0].providerAcknowledged,true);
   assert.equal(exported.raw.captured.sha256,job.captured.sha256);
   assert.deepEqual(exported.raw.traceGaps,[]);
   assert.equal(fixture.cloudflare,0);
   evidence.screenshots.push({provider,bytes:png.length,sha256:job.captured.sha256,cloudflareRequests:fixture.cloudflare,
    proof:job.outputs[0].verification,visibleDefault:true,shortcut,guiFixtureLogin:true,history:true,rawExport:true,preview});
   await history.close();
   }
   assert.equal((await reviews(sw)).length,2);
   if(!upgradeBase){
    await nativeBasicSave(context,provider,'no-cloudflare');
    assert.equal(fixture.cloudflare,0);
   }
   if(provider==='dropbox'){
    fixture.loseDropboxAck=true;
    const writes=fixture.providers.dropbox.writes;
    const before=writes.length;
    await delay(650);
    await press(page,shortcuts[0][2]);
    const uncertain=await wait(async()=>(await reviews(sw)).find(job=>job.finishedAt&&!operations.has(job.plan.operationId)),
     'lost Dropbox final response');
    assert.equal(uncertain.state,'unknown');
    assert.equal(writes.length,before+1);
    const history=await context.newPage();await history.goto(appUrl);await open(history,'History');
    const id=uncertain.outputs[0].outputId;
    const card=history.locator('[data-record-id="screenshot:'+id+'"]');
    await card.getByRole('button',{name:'Check receipt',exact:true}).click();
    const recovered=await wait(async()=>(await reviews(sw)).find(job=>job.plan.operationId===uncertain.plan.operationId&&job.state==='confirmed'),
     'read-only Dropbox reconciliation');
    assert.equal(writes.length,before+1);
    assert.equal(digest(providerBytes(recovered,recovered.outputs[0])),recovered.captured.sha256);
    assert.equal(recovered.outputs[0].providerAcknowledged,null);
    await wait(async()=>/verified/i.test(await card.innerText()),'verified recovered History');
    assert.equal(fixture.cloudflare,0);
    await shot(history,'history-dropbox-reconciled');
    evidence.reconciliation={provider,verifiedBytes:true,lostAcknowledgement:true,duplicateWrites:0,cloudflareRequests:0};
   }
   const from=await installed(sw);
   await context.close();
   if(upgradeBase){
    await rm(installedPath,{recursive:true});
    await cp(extension,installedPath,{recursive:true});
   }
   context=await launch(provider,installedPath);
   if(upgradeBase){
    const extensions=await context.newPage();
    await extensions.goto('chrome://extensions/');
    const toolbar=extensions.locator('extensions-toolbar');
    const developerMode=toolbar.locator('#devMode');
    await developerMode.waitFor();
    if(await developerMode.getAttribute('aria-pressed')!=='true')await developerMode.click();
    const card=extensions.locator('extensions-item').filter({hasText:'REDOWN'});
    await card.locator('#dev-reload-button').click();
    await card.getByText(candidateVersion,{exact:true}).waitFor({timeout:10000});
    evidence.displayedVersion=candidateVersion;
    await extensions.close();
   }
   const coldWorker=await wait(async()=>{
    const sw=context.serviceWorkers().at(-1);
    const identity=await sw&&await installed(sw).catch(()=>null);
    return identity?.build?.extensionVersion===identity?.version?sw:null;
   },'current installed package');
   await worker(context,coldWorker);
   const to=evidence.installed=await installed(coldWorker);
   assert.equal(to.version_name,to.build.productVersion??to.build.extensionVersion);assert.equal(to.version,to.build.extensionVersion);
   assert.equal(to.id,from.id);
   const restarted=await context.newPage(),last=saved.at(-1),output=last.outputs[0];
   if(upgradeBase){
    assert.equal(from.version,JSON.parse(await readFile(join(upgradeBase,'manifest.json'))).version);
    assert.equal(to.version,candidateVersion);
    const retained=(await reviews(coldWorker)).find(item=>item.plan.operationId===last.plan.operationId);
    assert.deepEqual(retained,last);
    await restarted.goto(appUrl);await open(restarted,'History');
    assert(await checkPreview(restarted,retained,output,{consent:provider==='dropbox'}));
    (evidence.upgrades??=[]).push({provider,from:from.version,to:to.version,sameId:true,unchangedReceipt:true,sha256:last.captured.sha256});
   }
   assert(await openExpiredHistory(restarted,last,output));
   evidence.screenshots.findLast(item=>item.provider===provider).restartAfterCacheExpiry=true;
   if(provider==='google'){
    for(const [fault,text] of [['missingPreview','The saved file no longer exists'],['changedPreview','The file at this location has changed'],['deniedPreview','cannot read this image']]){
     fixture[fault]=output.objectId;
     await restarted.reload();await open(restarted,'History');
     const card=screenshotCard(restarted,output);
     await card.scrollIntoViewIfNeeded();
     await card.getByText(text,{exact:false}).waitFor();
     assert.match(await card.innerText(),/verified/i);
     delete fixture[fault];
    }
    evidence.previewFailures=['missing object','same-size replaced content','provider read rejected'];
   }
   if(process.env.C2C_PROVIDER_LOGOUT==='1'){
    const other=targets.find(id=>id!==provider);
    const remotesPage=await context.newPage();await remotesPage.goto(appUrl);
    await basicLogin(remotesPage,other);
    const region=remotesPage.getByRole('region',{name:accountName,exact:true});
    await region.getByRole('button',{name:'Log out',exact:true}).click();
    await region.getByRole('button',{name:'Connect',exact:true}).waitFor();
    assert.equal(await region.getByRole('button',{name:'Log out',exact:true}).count(),0);
    await context.close();context=await launch(provider,installedPath);
    const restartedWorker=await worker(context);
    const stored=await restartedWorker.evaluate(async provider=>{
     const key='redownRemoteBasicV1:auth:'+provider;
     const record=(await chrome.storage.local.get(key))[key];
     return {signedOut:record?.signedOut,connected:record?.connected,credentials:!!(record?.accessToken||record?.refreshToken)};
    },provider);
    assert.deepEqual(stored,{signedOut:true,connected:false,credentials:false});
    const healthy=await nativeBasicSave(context,other,'healthy-during-'+provider+'-logout');
    const again=await context.newPage();await again.goto(appUrl);
    const offline=again.getByRole('region',{name:accountName,exact:true});
    await offline.getByRole('button',{name:'Connect',exact:true}).waitFor();
    await basicLogin(again,provider);
    await again.close();
    const recovered=await nativeBasicSave(context,provider,'reconnected-'+provider);
    (evidence.logouts??=[]).push({provider,restarted:true,credentialsCleared:true,healthyProvider:other,healthy,recovered});
   }
   assert.equal(fixture.cloudflare,0);

  }finally{await context.close();}
 }
 if(!heldSetupOnly&&!googleRegressionBase&&process.env.C2C_BASIC_DESTINATIONS!=='1'&&process.env.C2C_SCREENSHOT_BASIC_ONLY!=='1'){
  fixture={provider:'cloudflare',cloudflare:0,providers:fixtureRows(),r2:{objects:new Map(),writes:[]}};
  let cloud=await launch('cloudflare');
  try{
   const sw=await worker(cloud);
   let latest;
   let app=await cloud.newPage();await app.goto(appUrl);
   await app.locator('#login').click();
   const signed=app.getByRole('button',{name:'Sign out'});
   await signed.waitFor({timeout:15000});
   const welcome=app.locator('#true-remote-welcome');
   await welcome.waitFor({timeout:10000});
   await welcome.getByRole('button',{name:'Close',exact:true}).click();
   await welcome.waitFor({state:'hidden'});
   await open(app,'Screenshots');
   const selector=app.locator('[data-default-target]');
   await selector.locator('option').filter({hasText:'Cloudflare R2 · Connected'}).waitFor({state:'attached'});
   assert.equal(await selector.inputValue(),'');
   assert.equal((await rules(app)).rules.length,0);
   await shot(app,'screenshots-r2-only');
   const page=cloud.pages()[0];await page.goto('https://'+site+'/r2-only');
   for(const [command,shortcut,keys] of shortcuts){
    const before=fixture.r2.writes.length;
    await press(page,keys);
    const job=await wait(async()=>(await reviews(sw)).find(item=>item.finishedAt&&item.plan.commandId===command),shortcut+' R2 publication');
    assert.equal(job.state,'confirmed',JSON.stringify(job.outputs));
    assert.equal(job.plan.outputs.length,1);
    assert.equal(job.plan.outputs[0].target.accountId,cloudAccount);
    const png=providerBytes(job,job.outputs[0]);
    assert.equal(digest(png),job.captured.sha256);
    assert.equal(fixture.r2.writes.length,before+1);
    await app.bringToFront();await open(app,'History');
    await app.locator('[data-record-id="screenshot:'+job.outputs[0].outputId+'"]').waitFor();
    const preview=await checkPreview(app,job,job.outputs[0]);latest=job;
    await shot(app,'history-r2-'+(shortcut==='Alt+Q'?'alt-q':'ctrl-shift-y'));
    await open(app,'Screenshots');
    evidence.screenshots.push({provider:'cloudflare',shortcut,bytes:png.length,sha256:job.captured.sha256,
     proof:job.outputs[0].verification,visibleDefault:true,guiFixtureLogin:true,history:true,preview});
   }
   await cloud.close();cloud=await launch('cloudflare');
   await worker(cloud);
   assert(await openExpiredHistory(await cloud.newPage(),latest,latest.outputs[0]));
   evidence.screenshots.findLast(item=>item.provider==='cloudflare').restartAfterCacheExpiry=true;
   if(process.env.C2C_HELD_CLOUDFLARE_REFRESH==='1'){
    const active=await worker(cloud);
    app=await cloud.newPage();await app.goto(appUrl);
    await basicLogin(app,'google');
    await open(app,'Screenshots');
    await app.locator('[data-default-target]').selectOption({label:'Google Drive · General Cloud'});
    await wait(async()=>(await rules(app)).defaultTarget?.provider==='google','chosen Google screenshot target');
    const savedState=await active.evaluate(async()=>{
     const {product,configs}=await click2cloud.current.read();
     return {providerDefault:product.cloudflare.defaultAccounts.length,
      exactRoute:configs.simple.destinations.some(row=>row.target.bucketName==='redown')};
    });
    assert.deepEqual(savedState,{providerDefault:1,exactRoute:true});
    await active.evaluate(()=>{
     const observed=globalThis.heldInventory={started:0,settled:false};
     const get=chrome.storage.session.get.bind(chrome.storage.session);
     const hold=new Promise(resolve=>{observed.release=resolve;});
     chrome.storage.session.get=async(key,...args)=>{
      if(key==='click2cloudOAuthAttempt'){observed.started++;await hold;}
      return get(key,...args);
     };
     observed.result=click2cloud.api.reconcile().then(result=>{observed.settled=true;return result.state;});
    });
    try{
     await wait(()=>active.evaluate(()=>globalThis.heldInventory.started>0),'held live Cloudflare refresh');
     await nativeBasicSave(cloud,'google','while-inventory-held',{configuredCloudflare:true});
     const sitePage=cloud.pages()[0];await sitePage.goto('https://'+site+'/held-cloudflare-refresh');
     const known=new Set((await reviews(active)).map(job=>job.plan.operationId));
     for(const [command,shortcut,keys] of shortcuts){
      await press(sitePage,keys);
      const job=await wait(async()=>(await reviews(active)).find(job=>job.finishedAt&&job.plan.commandId===command&&
       !known.has(job.plan.operationId)&&job.plan.outputs[0].target.provider==='google'),'Basic '+shortcut+' during held Cloudflare refresh');
      assert.equal(job.state,'confirmed');
      assert.equal(digest(providerBytes(job,job.outputs[0])),job.captured.sha256);
      known.add(job.plan.operationId);
      (evidence.heldCloudflareRefresh??={screenshots:[]}).screenshots.push({shortcut,bytes:job.captured.bytes,sha256:job.captured.sha256});
     }
     assert.equal(await active.evaluate(()=>globalThis.heldInventory.settled),false);
    }finally{await active.evaluate(()=>globalThis.heldInventory.release());}
    const recovery=await active.evaluate(()=>globalThis.heldInventory.result);
    assert(['completed','partial'].includes(recovery),recovery);
    Object.assign(evidence.heldCloudflareRefresh,{...savedState,nativeSave:true,healthyFinishedBeforeRelease:true,recovery});
   }
  }finally{await cloud.close();}

  fixture={provider:'mixed',cloudflare:0,providers:fixtureRows(),r2:{objects:new Map(),writes:[]}};
  const mixedDownloads=join(profile,'mixed-downloads');
  await mkdir(mixedDownloads);
  let context=await launch('mixed',extension,mixedDownloads),releaseR2;
  try{
   let sw=await worker(context);
   let app=await context.newPage();await app.goto(appUrl);
   await basicLogin(app,'google');
   await basicLogin(app,'dropbox');
   await basicLogin(app,'onedrive');
   // R2 uses the existing verified fixture credential shape. No live login
   // or native menu configuration is necessary for screenshot use.
   await sw.evaluate(async ({accountId,scopes})=>{
    await click2cloud.ready;
    await chrome.storage.local.set({click2cloudOAuth:{sessionId:'isolated-r2',accessToken:'disposable-fixture-token',
     expiresAt:Date.now()+3600000,scopes,scopeEvidence:'provider-returned',accounts:[{id:accountId,name:'Isolated R2 account'}],
     screenshotConnections:[{id:accountId,at:Date.now()}]}});
   },{accountId:cloudAccount,scopes:CLOUDFLARE_SCOPES});
   await open(app,'Screenshots');
   let selection=app.locator('[data-default-target]');
   await selection.locator('option').filter({hasText:'Cloudflare R2 · Connected'}).waitFor({state:'attached'});
   const choose=async(name,control=selection)=>{
    await control.selectOption({label:name+(name==='Cloudflare R2'?' · Connected':' · General Cloud')});
   };
   const native=async()=>sw.evaluate(async()=>{
    await click2cloud.ready;
    const registration=await chrome.storage.local.get('nativeRegistration');
    const current=await click2cloud.current.read();
    return {desired:registration.nativeRegistration.desired,generation:current.generation,product:current.product};
   });
   const before=await native();
   let page=context.pages()[0];await page.goto('https://'+site+'/unruled');
   let seen=new Set();
   const known=async()=>{
    for(const row of await reviews(sw))seen.add(row.plan.operationId);
   };
   const next=async(final=true)=>wait(async()=>(await reviews(sw)).find(row=>
    !seen.has(row.plan.operationId)&&(final?row.finishedAt:row.captured)),'new screenshot result');
   const verify=async(providers,{keys=shortcuts[0][2],history=true}={})=>{
    await known();
    await press(page,keys);
    const job=await next();
    assert.equal(job.state,'confirmed',JSON.stringify({code:job.code,outputs:job.outputs}));
    assert.deepEqual(job.plan.outputs.map(output=>output.target.provider),providers);
    for(const output of job.outputs)assert.equal(digest(providerBytes(job,output)),job.captured.sha256);
    if(history){
     await app.bringToFront();
     await open(app,'History');
     for(const output of job.outputs)await app.locator('[data-record-id="screenshot:'+output.outputId+'"]').waitFor();
     await open(app,'Screenshots');
    }
    return job;
   };

   assert.equal(await selection.inputValue(),'');
   const automaticCloudCalls=fixture.cloudflare;
   fixture.failCloud=true;
   await verify(['google'],{history:false});
   assert.equal(fixture.cloudflare,automaticCloudCalls);
   fixture.failCloud=false;
   await choose('Dropbox');await wait(async()=>(await rules(app)).defaultTarget?.provider==='dropbox','saved Dropbox default');
   await shot(app,'screenshots-explicit-dropbox');
   await verify(['dropbox']);
   await choose('OneDrive');await wait(async()=>(await rules(app)).defaultTarget?.provider==='onedrive','saved OneDrive default');
   assert.equal(await app.locator('[data-default-folder] fieldset').isVisible(),false);
   await choose('Cloudflare R2');
   const defaultFolders=app.locator('[data-default-folder] fieldset');
   await defaultFolders.waitFor();
   await defaultFolders.getByRole('button',{name:'Choose folders'}).click();
   await defaultFolders.getByRole('button',{name:'Isolated R2 account'}).click();
   await defaultFolders.getByRole('button',{name:'Browse redown'}).click();
   await defaultFolders.getByRole('checkbox',{name:'Evidence',exact:true}).check();
   await shot(app,'screenshots-cloudflare-directories');
   await defaultFolders.getByRole('button',{name:'Save default folder'}).click();
   await wait(async()=>(await rules(app)).defaultTarget?.provider==='cloudflare','saved R2 default');
   const historicalR2=await verify(['cloudflare'],{keys:shortcuts[1][2]});
   await choose('Google Drive');await wait(async()=>(await rules(app)).defaultTarget?.provider==='google','saved Drive default');
   assert.equal(await defaultFolders.isVisible(),false);

   const form=app.locator('#screenshot-form');
   const folder=async control=>{
    const show=control.getByRole('button',{name:'Choose folders',exact:true});
    await show.click();
    const account=control.getByRole('button',{name:'Isolated R2 account',exact:true});
    await account.click();
    const browse=control.getByRole('button',{name:'Browse redown'});
    await browse.click();
    await control.getByRole('checkbox',{name:'Evidence',exact:true}).check();
   };
   const website='https://'+site+'/rule';
   await form.getByLabel('Website scope').selectOption('url');
   await form.getByRole('textbox',{name:'Website',exact:true}).fill(website);
   await form.getByLabel('Screenshot Shortcut').selectOption(shortcuts[0][0]);
   await choose('Cloudflare R2',form.locator('[data-rule-provider]'));
   await folder(form);
   await form.getByRole('button',{name:'Save',exact:true}).click();
   let rule=await wait(async()=>(await rules(app)).rules.find(rule=>rule.websites[0]?.value===website),'saved Cloudflare-only rule');
   const ruleId=rule.ruleId;
   const edit=()=>app.locator('[data-rule-edit="'+ruleId+'"]');
   const modal=app.locator('#screenshot-editor');
   const modalProvider=modal.locator('[data-rule-provider]');
   await page.goto(website);
   await verify(['cloudflare']); // Website rule wins over explicit Google Drive.

   for(const provider of targets){
    await edit().click();
    assert.equal(await modalProvider.inputValue(),'cloudflare');
    await choose(remotes[provider],modalProvider);
    assert.equal(await modal.getByText('Cloudflare Directories',{exact:true}).filter({visible:true}).count(),0);
    await shot(app,'card-replace-with-'+provider);
    await modal.getByRole('button',{name:'Save',exact:true}).click();
    await modal.waitFor({state:'hidden'});
    rule=(await rules(app)).rules.find(item=>item.ruleId===ruleId);
    assert.equal(rule.destinations.length,1);
    assert.equal(rule.destinations[0].provider,provider);
    assert.equal(rule.shortcut,shortcuts[0][0]);
    assert.equal(rule.websites[0].value,website);
    assert.equal(rule.active,true);
    assert.equal((await rules(app)).defaultTarget.provider,'google');
    await edit().click();
    assert.match(await modalProvider.inputValue(),new RegExp(provider));
    await choose('Cloudflare R2',modalProvider);
    await modal.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal((await rules(app)).rules.find(item=>item.ruleId===ruleId).destinations[0].provider,provider);
    if(provider==='google'){
     await choose('Cloudflare R2');
     const picker=app.locator('[data-default-folder]');
     await folder(picker);
     await picker.getByRole('button',{name:'Save default folder'}).click();
     await wait(async()=>(await rules(app)).defaultTarget?.provider==='cloudflare','R2 default with Basic rule');
    }
    const requests=fixture.cloudflare;
    fixture.failCloud=true;
    const result=await verify([provider],{history:false});
    const lookup=await app.evaluate(({operationId,outputId})=>chrome.runtime.sendMessage({channel:'screenshot',
     method:'history-output',params:{operationId,outputId}}),{operationId:result.plan.operationId,outputId:result.outputs[0].outputId});
    assert.equal(lookup.data?.confirmed,true);
    assert.equal(fixture.cloudflare,requests,'Basic card capture and exact History lookup made no Cloudflare calls');
    if(provider==='google'){
     await app.bringToFront();await open(app,'History');
     await checkPreview(app,result,result.outputs[0]);
     const r2Card=screenshotCard(app,historicalR2.outputs[0]);
     await r2Card.scrollIntoViewIfNeeded();
     const failure=await wait(async()=>(await r2Card.locator('.history-preview').innerText()).trim(),'Cloudflare preview feedback');
     assert.equal(await r2Card.locator('.history-preview img').count(),0);
     assert.match(await r2Card.innerText(),/verified/i);
     evidence.mixedHistory={cloudflare:'verified save retained during preview read outage',failure,
      google:'byte-verified thumbnail and Immersive View'};
     await open(app,'Screenshots');
    }
    fixture.failCloud=false;
    if(provider==='google'){
     await choose('Google Drive');
     await wait(async()=>(await rules(app)).defaultTarget?.provider==='google','restored explicit Drive default');
     evidence.configuration.push('An explicit R2 rule overrides a Basic default, and a Basic rule overrides an explicit R2 default');
    }
    await app.bringToFront();await open(app,'History');
    await app.locator('[data-record-id="screenshot:'+result.outputs[0].outputId+'"]').waitFor();
    await open(app,'Screenshots');
    await edit().click();
    await choose('Cloudflare R2',modalProvider);
    await folder(modal);
    await shot(app,'card-cloudflare-directories');
    await modal.getByRole('button',{name:'Save',exact:true}).click();
    await modal.waitFor({state:'hidden'});
    assert.equal((await rules(app)).rules.find(item=>item.ruleId===ruleId).destinations[0].provider,'cloudflare');
   }
   evidence.configuration.push('All three card replacements, reverse switches, cancelled edits, and real publication/History with zero R2 calls on Basic routes');

   await edit().click();
   const edited=modal.locator('[data-destination-to-edit]');
   await edited.selectOption('-1');
   await choose('Google Drive',modalProvider);
   await edited.selectOption('-1');
   await choose('Dropbox',modalProvider);
   await modal.getByRole('button',{name:'Save',exact:true}).click();
   await modal.waitFor({state:'hidden'});

   fixture.holdR2=new Promise(resolve=>{releaseR2=resolve;});
   await known();
   await press(page,shortcuts[0][2]);
   await wait(()=>fixture.r2Entered,'held-open R2 PUT');
   const partial=await wait(async()=>{
    const row=await next(false);
    return row.outputs.filter(out=>out.state==='confirmed').length===2&&!row.finishedAt?row:null;
   },'both Basic completions before R2 reply');
   assert.deepEqual(partial.outputs.map(out=>out.state),['pending','confirmed','confirmed']);
   await nativeBasicSave(context,'google','r2-pending');
   await app.bringToFront();await open(app,'History');
   const histories=[];
   fixture.deniedPreview=partial.outputs[1].objectId;
   for(const output of partial.outputs.slice(1)){
    assert.equal(digest(providerBytes(partial,output)),partial.captured.sha256);
    const card=app.locator('[data-record-id="screenshot:'+output.outputId+'"]');
    await card.waitFor();
    assert.match(await card.innerText(),/verified/i);
    if(output===partial.outputs[1]){
     await card.scrollIntoViewIfNeeded();
     await card.getByText('cannot read this image',{exact:false}).waitFor();
    }else{
     await checkPreview(app,partial,output,{consent:true});
    }
    histories.push(output.outputId);
   }
   delete fixture.deniedPreview;
   await shot(app,'mixed-history-while-r2-stalled');
   releaseR2();fixture.holdR2=null;
   const terminal=await next();
   assert.deepEqual(terminal.outputs.map(out=>out.state),['blocked','confirmed','confirmed']);
   evidence.stalledR2={histories,finishedBeforeR2:false,independentBasicByteProof:true,oneDeniedAndOneImmersivePreview:true,finalStates:terminal.outputs.map(out=>out.state)};
   await open(app,'Screenshots');
   const recovered=await verify(['cloudflare','google','dropbox']);
   evidence.stalledR2.recovery={state:recovered.state,verifiedProviders:recovered.plan.outputs.map(output=>output.target.provider)};
   await edit().click();
   await choose('Dropbox',modalProvider);
   await modal.getByText(/Already assigned/).waitFor();
   await modal.getByRole('button',{name:'Save',exact:true}).click();
   await modal.waitFor({state:'hidden'});
   assert.deepEqual((await rules(app)).rules.find(item=>item.ruleId===ruleId).destinations.map(x=>x.provider),['google','dropbox']);
   await verify(['google','dropbox']);
   assert.deepEqual(await native(),before,'Screenshot preferences and publications preserve native menu identity and settings');

   await choose('Dropbox');await wait(async()=>(await rules(app)).defaultTarget?.provider==='dropbox','explicit default before restart');
   fixture.failCloud=true;
   await context.close();context=await launch('mixed',extension,mixedDownloads);sw=await worker(context);
   app=await context.newPage();await app.goto(appUrl);await open(app,'Screenshots');
   selection=app.locator('[data-default-target]');
   await selection.locator('option').filter({hasText:'Dropbox · General Cloud'}).waitFor({state:'attached'});
   assert.match(await selection.inputValue(),/dropbox/);
   assert.deepEqual((await rules(app)).rules.find(item=>item.ruleId===ruleId).destinations.map(x=>x.provider),['google','dropbox']);
   page=context.pages()[0];await page.goto('https://'+site+'/unruled');
   await verify(['dropbox']);
   await nativeBasicSave(context,'dropbox','r2-unavailable-after-restart');
   fixture.failCloud=false;
   await basicCall(app,'auth.logout',{provider:'dropbox'});
   await selection.locator('option:disabled').filter({hasText:/Dropbox.*Unavailable/}).first().waitFor({state:'attached'});
   const downloadSession=await context.browser().newBrowserCDPSession();
   await downloadSession.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:mixedDownloads});
   await downloadSession.detach();
   await sw.evaluate(()=>{
    const capture=chrome.tabs.captureVisibleTab.bind(chrome.tabs);
    chrome.tabs.captureVisibleTab=async(...args)=>{
     const result=await capture(...args);
     const bytes=await (await fetch(result)).arrayBuffer();
     globalThis.disconnectedCapture=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))]
      .map(byte=>byte.toString(16).padStart(2,'0')).join('');
     return result;
    };
   });
   const list=()=>app.evaluate(async()=>(await chrome.runtime.sendMessage({
    channel:'redown-local-downloads',method:'list',page:1
   })).data);
   const writesBefore=Object.values(fixture.providers).reduce((sum,row)=>sum+row.writes.length,0)+fixture.r2.writes.length;
   const retainedConfig=await rules(app);
   const downloadsBefore=(await list()).total;
   await known();await press(page,shortcuts[0][2]);
   const disconnected=await wait(async()=>{
    const downloads=await list();
    return downloads.total===downloadsBefore+1&&downloads.rows.find(row=>row.state==='complete');
   },'explicit disconnected Dropbox defaults to one Local download');
   const localHash=digest(await readFile(disconnected.lastLocation));
   assert.equal(localHash,await sw.evaluate(()=>globalThis.disconnectedCapture));
   assert.equal((await reviews(sw)).every(row=>seen.has(row.plan.operationId)),true);
   assert.equal(Object.values(fixture.providers).reduce((sum,row)=>sum+row.writes.length,0)+fixture.r2.writes.length,writesBefore);
   assert.deepEqual(await rules(app),retainedConfig);
   evidence.disconnectedFallback={provider:'local',state:disconnected.state,sha256:localHash,
    bytes:disconnected.bytes,remoteWrites:0,remoteReceipts:0,configurationRetained:true};
   await app.bringToFront();
   await edit().click();
   const unavailable=app.locator('#screenshot-editor [data-rule-provider] option').filter({hasText:'Dropbox · Unavailable'});
   assert.equal(await unavailable.evaluate(option=>option.disabled),true);
   await shot(app,'card-disconnected-dropbox');
   await app.locator('#screenshot-editor').getByRole('button',{name:'Cancel',exact:true}).click();
   await selection.selectOption('');
   await wait(async()=>(await rules(app)).defaultTarget===null,'Automatic restoration');
   await verify(['google']);
   await basicCall(app,'auth.logout',{provider:'google'});
   await verify(['onedrive']);
   evidence.configuration.push('Restart, Local fallback for unavailable explicit selection, disabled disconnected card choice, Automatic restoration and promotion after logout');
  }finally{releaseR2?.();await context?.close();}
 }
 }
}finally{
 await new Promise(resolve=>server.close(resolve));
 await rm(profile,{recursive:true,force:true});
 const result=JSON.stringify(evidence,null,2)+'\n';
 if(process.env.C2C_BASIC_SCREENSHOT_EVIDENCE)await writeFile(process.env.C2C_BASIC_SCREENSHOT_EVIDENCE,result);
 console.log(result);
}
