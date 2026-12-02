// Disposable packaged Chromium, actual extension registration and signed
// Workerd/R2. Optional X11 drives Chrome's native menu on Linux.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cp,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:https';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {build} from 'esbuild';
import {createFetchMock,Miniflare} from 'miniflare';
import {chromium} from 'playwright-core';
import {AUTH_SCOPES} from '../src/basic/lib/auth.js';
import {openInstalledShelf} from './installed-shelf-fixture.mjs';
import {keyClick} from './test-key-click-journey.mjs';
import {testInstalledImageAppearance} from './test-image-appearance-installed.mjs';
import {CLOUDFLARE_SCOPES} from '../src/auth/cloudflare-oauth.mjs';

const extension=resolve(process.env.C2C_RIGHT_CLICK_PACKAGE_ROOT??'dist/click2cloud');
const upgradeRoot=process.env.C2C_RIGHT_CLICK_UPGRADE_ROOT&&resolve(process.env.C2C_RIGHT_CLICK_UPGRADE_ROOT);
const {BUILD_INFO}=await import(pathToFileURL(join(extension,'src/build-info.mjs')));
const upgradeBuild=upgradeRoot&&(await import(pathToFileURL(join(upgradeRoot,'src/build-info.mjs')))).BUILD_INFO;
const keyClickR2=process.env.REDOWN_KEY_CLICK_R2==='1';
const imageAppearance=keyClickR2&&process.env.REDOWN_IMAGE_APPEARANCE==='1';
const nativeInput=process.env.REDOWN_NATIVE_INPUT==='1';
const checkSetupNotice=process.env.REDOWN_SETUP_NOTICE_CHECK==='1';
const preparationTrigger=process.env.REDOWN_PREPARATION_TRIGGER;
const preparationFault=process.env.REDOWN_PREPARATION_FAULT;
const receiptObservation=process.env.REDOWN_RECEIPT_OBSERVATION;
const closedShelfNegative=process.env.REDOWN_CLOSED_SHELF_NEGATIVE;
if(preparationTrigger)assert(['login','close','x','skip','start','restart'].includes(preparationTrigger));
const repeatNative=nativeInput&&process.env.REDOWN_REPEAT_NATIVE==='1';
const cancelNative=nativeInput&&process.env.REDOWN_CANCEL_NATIVE==='1';
const modes=process.env.REDOWN_RIGHT_CLICK_MODE?[process.env.REDOWN_RIGHT_CLICK_MODE]:['simple','nested','depth'];
const virgin=modes[0]==='virgin';
const basicFirst=(process.env.REDOWN_BASIC_FIRST??'').split(',').filter(Boolean);
const basicNames={google:'Google Drive',onedrive:'OneDrive',dropbox:'Dropbox'};
const otherBuckets=virgin&&process.env.REDOWN_R2_INVENTORY==='populated';
const baselineBlock=otherBuckets&&process.env.REDOWN_EXPECT_BASELINE_BLOCK==='1';
const inventoryCase=process.env.REDOWN_R2_INVENTORY;
const existingRedown=virgin&&['private','public','public-custom','domain-unavailable'].includes(inventoryCase);
const baselinePublicBlock=inventoryCase==='public'&&BUILD_INFO.extensionVersion==='0.3.32.9';
const publicRedown=virgin&&['public','public-custom'].includes(inventoryCase);
const imageFirst=keyClickR2||virgin&&process.env.REDOWN_FIRST_IMAGE==='1';
const image=imageAppearance?await readFile(new URL('../tests/fixtures/images/picture.png',import.meta.url)):Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
const basicHosts=['www.googleapis.com','api.dropboxapi.com','graph.microsoft.com','login.microsoftonline.com'];
const sourceShape=page=>imageFirst?page.getByRole('img',{name:'Fixture source'}):page.getByRole('link',{name:'Fixture source'});
const restart=virgin&&process.env.REDOWN_VIRGIN_RESTART==='1';
const lostProbe=virgin&&process.env.REDOWN_VIRGIN_LOST_PROBE==='1';
const output=resolve(process.env.C2C_RIGHT_CLICK_EVIDENCE??'lab-local/verification');
await mkdir(output,{recursive:true});
const directory=await mkdtemp(join(output,'right-click-browser-'));
const cert=join(directory,'fixture.pem'),certKey=join(directory,'fixture-key.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=right-click-fixture.example.com',
 '-days','1','-keyout',certKey,'-out',cert],{stdio:'ignore'});
const sourceHost='right-click-fixture.example.com',sourceOrigin='https://'+sourceHost;
const accountId='0'.repeat(32),bucketName=virgin?'redown':'archive',prefix=virgin?'':'qa/QAleaf/';
const target={provider:'cloudflare',connectionId:'cloudflare:'+accountId,accountId,bucketName,prefix};
const apiToken='isolated-browser-fixture-token';
const receipt={status:'RUNNING',build:BUILD_INFO,evidenceLayer:keyClickR2?
 (process.env.REDOWN_KEY_CLICK_XTEST==='1'?'packaged-Chrome-XTest-pointer-local-Workerd-R2':'packaged-Chrome-CDP-pointer-local-Workerd-R2'):nativeInput?'native-Chromium-X11-local-Workerd-R2':'packaged-Chromium-registrar-dispatch-local-Workerd-R2',
 remoteCloudflareWrites:0,scenarios:[]};
const {outputFiles}=await build({entryPoints:[join(extension,'src/cloudflare/worker.mjs')],bundle:true,write:false,format:'esm',platform:'browser',
 plugins:[{name:'local-public-source-fixture',setup(builder){
  builder.onResolve({filter:/public-egress\.mjs$/},()=>({path:fileURLToPath(new URL('../tests/fixtures/public-egress.mjs',import.meta.url))}));
 }}]});
const sha=value=>createHash('sha256').update(Buffer.from(value)).digest('hex');
const waitFor=async (check,label,attempts=100)=>{
 for(let attempt=0;attempt<attempts;attempt++){
  const result=await check();if(result)return result;
  await delay(120);
 }
 throw Error('Timeout waiting for '+label);
};

let run,context;
const service=createServer({key:await readFile(certKey),cert:await readFile(cert)},async(req,res)=>{
 const address=new URL(req.url,'https://'+req.headers.host);
 const send=(body,status=200,contentType='application/json')=>res.writeHead(status,{'content-type':contentType}).end(body);
 const json=(result,status=200)=>send(JSON.stringify({success:status===200,result}),status);
 try{
  if(address.hostname===sourceHost){
   if(address.pathname==='/')return send('<title>ReDown isolated source</title><p style="margin:100px">'+
    (imageFirst?'<img src="/'+run.filename+'" width="180" height="180" alt="Fixture source">':
     '<a href="/'+run.filename+'">Fixture source</a>')+'</p>',200,'text/html');
   if(address.pathname==='/'+run.filename||repeatNative&&/^\/repeat-\d+\.txt$/.test(address.pathname))
    return send(run.content,200,imageFirst?'image/png':'text/plain');
   return send('',404);
  }
  const deployed=run?.workers.get(address.hostname.split('.')[0]);
  if(address.hostname.endsWith('.right-click-fixture.workers.dev')){
   if(!deployed)return send('',404);
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   run.workerPaths.push(address.pathname);
   let publication;
   if(address.pathname==='/remote-save'){
    const {operationId,destination,source}=JSON.parse(Buffer.concat(chunks).toString());
    publication={operationId,prefix:destination.prefix,...(repeatNative?{filename:new URL(source.url).pathname.slice(1)}:{})};
    run.publications.push(publication);
    if(run.burst)await run.burst;
   }
   const response=await deployed.mf.dispatchFetch(address.href,{method:req.method,headers:{
    authorization:req.headers.authorization,'content-type':req.headers['content-type']},body:Buffer.concat(chunks)});
   const body=await response.text();
   if(repeatNative&&publication){
    const {state,code}=JSON.parse(body);
    Object.assign(publication,{state,code});
   }
   if(receiptObservation&&publication&&!run.saveReplyLost){
    run.saveReplyLost=true;
    return send('Fixture lost the original save response',503,'text/plain');
   }
   if(receiptObservation&&address.pathname==='/operation'&&run.saveReplyLost){
    run.operationReads=(run.operationReads??0)+1;
    if(!run.allowReceiptRead)return send('Fixture held remote receipt confirmation',503,'text/plain');
   }
   if(lostProbe&&address.pathname==='/probe'&&!run.probeReplyLost){
    run.probeReplyLost=true;
    return send('Controlled response loss after Worker received the probe',503,'text/plain');
   }
   return send(body,response.status);
  }
  if(virgin&&address.hostname==='dash.cloudflare.com'){
   if(address.pathname==='/oauth2/auth'){
    assert.equal(address.searchParams.get('code_challenge_method'),'S256');
    const callback=new URL(address.searchParams.get('redirect_uri'));
    assert.equal(callback.hostname,'ajppphdiamdobknpamcheohmdbdbeoal.chromiumapp.org');
    callback.searchParams.set('state',address.searchParams.get('state'));
    callback.searchParams.set('code','controlled-fixture-code');
    run.oauthCallbacks++;
    return res.writeHead(302,{location:callback.href}).end();
   }
   if(address.pathname==='/oauth2/token'&&req.method==='POST'){
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const form=new URLSearchParams(Buffer.concat(chunks).toString());
    assert.equal(form.get('code'),'controlled-fixture-code');
    assert(form.get('code_verifier'));
    return send(JSON.stringify({access_token:apiToken,expires_in:3600,scope:CLOUDFLARE_SCOPES.join(' ')}));
   }
  }
  if(basicHosts.includes(address.hostname)){
   const path=address.pathname;
   if(path.endsWith('/about'))return send(JSON.stringify({user:{permissionId:'basic-fixture'}}));
   if(path.endsWith('/list_folder'))return send(JSON.stringify({entries:[],has_more:false}));
   if(path.endsWith('/get_current_account'))return send(JSON.stringify({account_id:'basic-fixture',root_info:{home_namespace_id:'2345678'}}));
   if(path==='/v1.0/me')return send(JSON.stringify({id:'basic-fixture'}));
   if(path.endsWith('/drive/root'))return send(JSON.stringify({id:'2345678'}));
   if(path.endsWith('/oauth2/token')||path.endsWith('/oauth2/v2.0/token')){
    const provider=address.hostname.includes('dropbox')?'dropbox':'onedrive';
    return send(JSON.stringify({access_token:'disposable-basic-token',refresh_token:'disposable-refresh-token',
     expires_in:3600,scope:AUTH_SCOPES[provider].join(' ')}));
   }
   return send('',404);
  }
  if(address.hostname!=='api.cloudflare.com'||req.headers.authorization!=='Bearer '+apiToken)return send('',403);
  const account='/client/v4/accounts/'+accountId,buckets=account+'/r2/buckets';
  if(address.pathname==='/client/v4/accounts')return json([{id:accountId,name:'Isolated fixture'}]);
  if(address.pathname===buckets&&req.method==='POST'&&virgin){
   assert.equal(run.bucketExists,false);
   run.bucketExists=true;run.bucketCreates++;
   return json({name:bucketName});
  }
  if(address.pathname===buckets)return json({buckets:[...(run.bucketExists?[{name:bucketName}]:[]),
   ...(otherBuckets?[{name:'existing-bucket'}]:[])]});
  if(address.pathname===buckets+'/'+bucketName)return run.bucketExists?json({name:bucketName}):json(null,404);
  if(address.pathname.startsWith(buckets+'/'+bucketName+'/domains/')){
   run.domainCalls.push(req.method);
   if(inventoryCase==='domain-unavailable')return json(null,403);
   if(address.pathname.endsWith('/managed'))return json({enabled:publicRedown&&inventoryCase!=='public-custom'});
   if(address.pathname.endsWith('/custom'))return json({domains:inventoryCase==='public-custom'?
    [{domain:'isolated-public.example',enabled:true}]:[]});
  }
  const objectPath=buckets+'/'+bucketName+'/objects';
  if(imageAppearance&&run.workers.size&&req.method==='GET'&&
     (address.pathname===objectPath||address.pathname.startsWith(objectPath+'/'))){
   const [worker]=run.workers.values(),storage=await worker.mf.getR2Bucket('STORAGE');
   if(address.pathname===objectPath){
    const selected=address.searchParams.get('prefix')??'',delimiter=address.searchParams.get('delimiter')??undefined;
    const result=await storage.list({prefix:selected,delimiter});
    return json({objects:result.objects.map(object=>({key:object.key,size:object.size,etag:object.etag,
      version:object.version,uploaded:object.uploaded})),delimited:result.delimitedPrefixes});
   }
   const key=address.pathname.slice(objectPath.length+1).split('/').map(decodeURIComponent).join('/');
   const object=await storage.get(key);
   if(!object)return json(null,404);
   if(req.headers['if-match']&&req.headers['if-match']!==object.httpEtag)return json(null,412);
   const bytes=Buffer.from(await object.arrayBuffer()),range=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range??'');
   const headers={'content-type':object.httpMetadata?.contentType??'application/octet-stream',etag:object.httpEtag};
   if(!range)return res.writeHead(200,{...headers,'content-length':bytes.length}).end(bytes);
   const start=Number(range[1]),end=Math.min(Number(range[2]),bytes.length-1);
   if(start>end)return json(null,416);
   return res.writeHead(206,{...headers,'content-length':end-start+1,
    'content-range':'bytes '+start+'-'+end+'/'+bytes.length}).end(bytes.subarray(start,end+1));
  }
  if(address.pathname===buckets+'/'+bucketName+'/objects'){
   const selected=address.searchParams.get('prefix')??'',delimiter=address.searchParams.get('delimiter');
   const key=prefix+'existing.txt';
   if(!key.startsWith(selected))return json({objects:[],delimited:[]});
   const rest=key.slice(selected.length),slash=rest.indexOf('/');
   return delimiter&&slash>=0?json({objects:[],delimited:[selected+rest.slice(0,slash+1)]}):
    json({objects:[{key,size:8,etag:'fixture-etag',uploaded:'2026-11-27T00:00:00Z'}],delimited:[]});
  }
  if(address.pathname===account+'/workers/subdomain')return json({subdomain:'right-click-fixture'});
  const script=/\/workers\/scripts\/([^/]+)(.*)$/.exec(address.pathname);
  if(script){
   const [,name,suffix]=script;
   const retained=run.workers.get(name);
   if(suffix==='/settings')return retained?json({bindings:retained.bindings}):json(null,404);
   if(suffix==='/subdomain'&&req.method==='POST'&&retained)return json({enabled:true});
   if(!suffix&&req.method==='PUT'){
    const chunks=[];let bytes=0;
    for await(const chunk of req){bytes+=chunk.length;if(bytes>4*1024**2)throw Error('Fixture module request too large');chunks.push(chunk);}
    const form=await new Response(Buffer.concat(chunks),{headers:{'content-type':req.headers['content-type']}}).formData();
    const metadata=JSON.parse(await form.get('metadata').text());
    const bindings=Object.fromEntries(metadata.bindings.filter(row=>'text' in row).map(row=>[row.name,row.text]));
    assert.equal(bindings.ACCOUNT_ID,accountId);assert.equal(bindings.BUCKET_NAME,bucketName);
    assert.equal(bindings.CODE_DIGEST,BUILD_INFO.workerCodeDigest);
    const mock=createFetchMock();mock.disableNetConnect();
    const sourceHeaders={headers:{'content-length':String(Buffer.byteLength(run.content)),'content-type':imageFirst?'image/png':'text/plain'}};
    mock.get(sourceOrigin).intercept({path:'/'+run.filename}).reply(200,run.content,sourceHeaders).persist();
    if(upgradeRoot)mock.get(sourceOrigin).intercept({path:'/upgrade-'+run.filename})
      .reply(200,run.content,{headers:{...sourceHeaders.headers,'content-disposition':'inline; filename="upgrade-'+run.filename+'"'}}).persist();
    if(repeatNative)mock.get(sourceOrigin).intercept({path:/^\/repeat-\d+\.txt$/})
      .reply(200,run.content,sourceHeaders).delay(2000).persist();
    run.deployStarted++;
    if(run.held)await run.hold;
    const mf=new Miniflare({modules:true,script:outputFiles[0].text,compatibilityDate:'2026-01-01',r2Buckets:['STORAGE'],
     durableObjects:{CLAIMS:{className:'RemoteClaims',useSQLite:true}},bindings,fetchMock:mock});
    run.workers.set(name,{mf,bindings:metadata.bindings});
    await mf.ready;
    return json({});
   }
  }
  return json(null,404);
 }catch(error){run?.errors.push({stage:'provider-fixture',code:error.code??error.name});return send('',500);}
});
await new Promise(resolve=>service.listen(0,'127.0.0.1',resolve));
const input=(...args)=>execFileSync(process.env.REDOWN_LAB_PYTHON??'python3',['tests/fixtures/screenshot-x11.py',...args]);

async function pressNative(page,labels,mode){
 await page.bringToFront();
 input('focus');
 const box=await sourceShape(page).boundingBox();
 const offset=await page.evaluate(()=>({top:screenY+outerHeight-innerHeight,left:screenX}));
 const x=Math.round(offset.left+box.x+box.width/2),y=Math.round(offset.top+box.y+box.height/2);
 input('click',String(x),String(y),'3');
 const labelsSeen=[];let priorLeft=-1;
 for(const [index,label] of ['REDOWN',...labels].entries()){
  const normalized=label.replace(/[^a-z0-9]/gi,'').toLowerCase();
  let words=[];
  const item=await waitFor(async()=>{
   const path=join(directory,mode+'-'+index+'.png');
   execFileSync('import',['-window','root',path]);
   const tsv=execFileSync('tesseract',[path,'stdout','--psm','11','tsv'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
   words=tsv.trim().split('\n').slice(1).map(line=>line.split('\t')).filter(row=>row[11]?.trim());
   return words.find(row=>{
    const left=Number(row[6]);
    const nearMenu=index===0?left>=x&&left<x+250:left>priorLeft+20&&left<priorLeft+430;
    return nearMenu&&Number(row[7])>offset.top&&row[11].replace(/[^a-z0-9]/gi,'').toLowerCase()===normalized;
   });
  },'native menu label '+label);
  labelsSeen.push(label);
  const [left,top,width,height]=item.slice(6,10).map(Number);
  priorLeft=left;
  input(index===labels.length?'click':'move',String(left+Math.floor(width/2)),String(top+Math.floor(height/2)));
  await delay(220);
 }
 return labelsSeen;
}

try{
 for(const mode of modes){
  const {port}=service.address();
  let release;
  run={filename:'first-'+mode+(imageFirst?'.png':'.txt'),content:imageFirst?image:'First '+mode+' file via packaged extension\n',
   workers:new Map(),workerPaths:[],domainCalls:[],publications:[],nativeClicks:[],sidePanels:0,errors:[],deployStarted:0,oauthCallbacks:0,
   bucketExists:!virgin||existingRedown,bucketCreates:0,held:true,hold:new Promise(resolve=>{release=resolve;})};
  let registration;
  try{
   const installedPath=upgradeRoot?join(directory,'installed-'+mode):extension;
   if(upgradeRoot)await cp(extension,installedPath,{recursive:true});
   const executablePath=process.env.C2C_CHROME_EXECUTABLE??(process.env.REDOWN_PLAYWRIGHT_CHROMIUM==='1'?chromium.executablePath():process.platform==='win32'?
     join(process.env.ProgramFiles??'C:\\Program Files','Google','Chrome','Application','chrome.exe'):'/usr/bin/chromium');
   const launch=()=>chromium.launchPersistentContext(join(directory,'profile-'+mode),{
    headless:!nativeInput,executablePath,ignoreDefaultArgs:['--disable-extensions'],
    viewport:nativeInput?null:{width:900,height:650},args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors',
     '--enable-unsafe-extension-debugging','--window-size=1220,900','--window-position=0,0',
     '--disable-extensions-except='+installedPath,'--load-extension='+installedPath,
     '--host-resolver-rules='+['api.cloudflare.com','dash.cloudflare.com','*.right-click-fixture.workers.dev',sourceHost,...basicHosts]
      .map(host=>'MAP '+host+' 127.0.0.1:'+port).join(', ')+', MAP * ~NOTFOUND']
   });
   context=await launch();
   // The launch flags already load this unpacked extension. Issuing a
   // second CDP install while Chromium is still starting can create another
   // service-worker owner and invalidates the one-gesture experiment.
   let sw=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:12000});
   assert.equal(context.serviceWorkers().filter(worker=>worker.url()===sw.url()).length,1);
   sw.on('console',message=>{
    if(message.text().startsWith('RightClickFixtureDelivery:'))run.nativeClicks.push(message.text().slice('RightClickFixtureDelivery:'.length));
    if(message.text()==='RightClickFixtureShelfOpened')run.sidePanels++;
   });
   await sw.evaluate(async({accountId,apiToken,scopes,virgin,repeatNative,checkSetupNotice})=>{
    await click2cloud.ready;
    if(repeatNative){
     const counts=globalThis.fixtureNativeMutations={create:0,update:0,remove:0,removeAll:0};
     for(const method of Object.keys(counts)){
      const original=chrome.contextMenus[method];
      chrome.contextMenus[method]=function(...args){counts[method]++;return original.apply(this,args);};
     }
    }
    if(checkSetupNotice){
     const create=chrome.notifications.create.bind(chrome.notifications);
     globalThis.fixtureSetupNotices=[];
     chrome.notifications.create=(id,options,...args)=>{
      if(id==='cloudflare-initialization'){
       globalThis.fixtureSetupNotices.push(options.title);
       return Promise.reject(Error('Isolated notification surface failure'));
      }
      return create(id,options,...args);
     };
    }
    chrome.contextMenus.onClicked.addListener(info=>console.log('RightClickFixtureDelivery:'+info.menuItemId));
    chrome.sidePanel.onOpened?.addListener(()=>console.log('RightClickFixtureShelfOpened'));
    if(!virgin)await chrome.storage.local.set({click2cloudOAuth:{sessionId:'isolated-browser-session',accessToken:apiToken,
     expiresAt:Date.now()+3600000,scopes,scopeEvidence:'provider-returned',accounts:[{id:accountId,name:'Isolated fixture'}]}});
   },{accountId,apiToken,scopes:CLOUDFLARE_SCOPES,virgin,repeatNative,checkSetupNotice});
   let page=context.pages()[0]??await context.newPage();
   await page.goto(sourceOrigin+'/');await sourceShape(page).waitFor();
   let loginAt,menuAt,acceptedAt,clickedAt,recoveredPublic;
   const reloadVersion=async()=>{
    const extensions=await context.newPage();
    await extensions.goto('chrome://extensions/');
    const developerMode=extensions.locator('extensions-toolbar #devMode');
    if(await developerMode.getAttribute('aria-pressed')!=='true')await developerMode.click();
    const card=extensions.locator('extensions-item').filter({hasText:'REDOWN'});
    const displayed=card.getByText(upgradeBuild.extensionVersion,{exact:true});
    await card.locator('#dev-reload-button').click();
    await displayed.waitFor();
    await extensions.close();
   };
   const replaceInstalledPackage=async()=>{
    await context.close();
    await rm(installedPath,{recursive:true});
    await cp(upgradeRoot,installedPath,{recursive:true});
    context=await launch();
    await reloadVersion();
    sw=context.serviceWorkers().at(-1)??await context.waitForEvent('serviceworker',{timeout:12000});
    sw.on('console',message=>{
     if(message.text().startsWith('RightClickFixtureDelivery:'))run.nativeClicks.push(message.text().slice('RightClickFixtureDelivery:'.length));
    });
   };
   if(virgin&&preparationTrigger){
    const shelf=await openInstalledShelf(context);
    run.preparationTimeline=[];
    const observe=async event=>{
     const snapshot=await sw.evaluate(async accountId=>{
      const {data}=await click2cloud.api.invoke({version:'3+1.1',method:'loginStatus',params:{}},'gui');
      const pointer=await click2cloud.current.readSetupOperation('initialization:'+accountId);
      const approval=await click2cloud.current.readSetupOperation('approval:'+accountId);
      const session=(await chrome.storage.local.get('click2cloudOAuth')).click2cloudOAuth;
      const wake=(await chrome.storage.local.get('cloudflareInitializationRetry')).cloudflareInitializationRetry;
      return {authorization:data.state,consent:session?.setupConsent?.prepare===true,approval:approval?.approved===true,
       setupId:pointer?.idempotencyKey??null,wakeAttempt:wake?.attempt??null,wakeStopped:wake?.stopped===true,
       nativeClosed:globalThis.fixtureShelfClosed??0};
     },accountId);
     run.preparationTimeline.push({event,elapsedMs:Date.now()-loginAt,...snapshot});
     return snapshot;
    };
    await sw.evaluate(({accountId,preparationFault})=>{
     globalThis.fixtureShelfClosed=0;
     chrome.sidePanel.onClosed.addListener(info=>{
      if(info.path.replace(/^\//,'')==='extension/app.html')globalThis.fixtureShelfClosed++;
     });
     globalThis.fixturePreparationFault=preparationFault;
     const put=IDBObjectStore.prototype.put;
     IDBObjectStore.prototype.put=function(row,...rest){
      if(globalThis.fixturePreparationFault==='admission'&&row?.id==='setup:initialization:'+accountId)
       throw Object.assign(Error('Fixture interrupted before admission commit'),{code:'FIXTURE_ADMISSION_INTERRUPTED'});
      return put.call(this,row,...rest);
     };
     const create=chrome.alarms.create.bind(chrome.alarms);
     chrome.alarms.create=(name,...rest)=>{
      if(globalThis.fixturePreparationFault==='wake'&&name==='cloudflare-initialization')
       return Promise.reject(Error('Fixture interrupted before alarm creation'));
      return create(name,...rest);
     };
    },{accountId,preparationFault});
    await waitFor(()=>shelf.evaluate(()=>!!document.querySelector('#login:not([disabled])')),'genuine Shelf login control');
    loginAt=Date.now();
    await shelf.evaluate(()=>document.querySelector('#login').click());
    await waitFor(()=>shelf.evaluate(()=>document.querySelector('#true-remote-welcome')?.open),'unmodified Welcome presentation');
    await waitFor(()=>shelf.evaluate(()=>document.querySelector('#status')?.textContent.includes('Cloudflare connected')),'login returned while Welcome is open');
    run.loginReturned=true;
    run.loginStatusWhileHeld='Cloudflare connected (genuine Shelf)';
    const before=await observe('verified login with Welcome open');
    assert.equal(before.authorization,'CONNECTED');
    if(preparationFault){
     assert.equal(before.consent,true);
     assert.equal(run.deployStarted,0);
     assert.equal(!!before.setupId,preparationFault==='wake');
     assert.equal(before.approval,preparationFault==='wake');
     await sw.evaluate(()=>{globalThis.fixturePreparationFault=null;});
    }
    if(closedShelfNegative==='unrelated-window'){
     await sw.evaluate(async()=>{
      const unrelated=await chrome.windows.create({url:'about:blank',focused:false});
      await chrome.windows.remove(unrelated.id);
     });
     const unrelated=await observe('unrelated browser window closed');
     assert.equal(unrelated.setupId,null);
     assert.equal(unrelated.nativeClosed,0);
     assert.equal(run.deployStarted,0);
    }
    if(closedShelfNegative==='exhausted'){
     await sw.evaluate(async()=>{
      const key='cloudflareInitializationRetry';
      const wake=(await chrome.storage.local.get(key))[key];
      await chrome.storage.local.set({[key]:{...wake,attempt:5,stopped:true,stopCode:'TRANSIENT_API_FAILURE'}});
      await chrome.alarms.clear('cloudflare-initialization');
     });
     await shelf.close();
     await waitFor(()=>sw.evaluate(()=>globalThis.fixtureShelfClosed===1),'first real close');
     const reopened=await openInstalledShelf(context);
     await reopened.close();
     await waitFor(()=>sw.evaluate(()=>globalThis.fixtureShelfClosed===2),'second real close');
     const stopped=await observe('two real Shelf closures with an exhausted wake');
     assert.equal(stopped.setupId,before.setupId);
     assert.equal(stopped.wakeAttempt,5);
     assert.equal(stopped.wakeStopped,true);
     assert.equal(run.deployStarted,0);
     receipt.scenarios.push({mode,status:'PASS',closedShelfNegative,preparationTimeline:run.preparationTimeline,
      deployments:0,publicationRequests:0});
     continue;
    }
    if(preparationTrigger==='close'){
     await shelf.close();
     await waitFor(()=>sw.evaluate(()=>globalThis.fixtureShelfClosed===1),'real Chrome sidePanel.onClosed');
    }else if(preparationTrigger==='restart'){
     await context.close();context=await launch();
     sw=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:12000});
     await sw.evaluate(()=>chrome.contextMenus.onClicked.addListener(info=>console.log('RightClickFixtureDelivery:'+info.menuItemId)));
     sw.on('console',message=>{
      if(message.text().startsWith('RightClickFixtureDelivery:'))run.nativeClicks.push(message.text().slice('RightClickFixtureDelivery:'.length));
     });
     page=context.pages()[0]??await context.newPage();
     await page.goto(sourceOrigin+'/');
    }else if(preparationTrigger!=='login'){
     await shelf.evaluate(label=>{
      const buttons=[...document.querySelectorAll('#true-remote-welcome button')];
      buttons.find(button=>button.textContent.trim()===label||button.getAttribute('aria-label')===label).click();
     },{x:'Close',skip:'Skip',start:'Start Saving'}[preparationTrigger]);
     assert(!(await shelf.evaluate(()=>!!document.querySelector('#true-remote-welcome'))));
    }
    await waitFor(()=>run.deployStarted===1,'held provider deployment after the selected trigger');
    const after=await observe(preparationTrigger);
    assert(after.setupId&&after.approval&&after.wakeAttempt>0);
    if(before.setupId)assert.equal(after.setupId,before.setupId);
    if(preparationTrigger==='login'){
     assert(await shelf.evaluate(()=>document.querySelector('#true-remote-welcome')?.open));
     run.welcomeOpenAtSave=true;
    }
   }else if(virgin){
    const shelf=await context.newPage();
    await shelf.goto('chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html');
    if(baselineBlock)await shelf.evaluate(()=>chrome.runtime.onMessage.addListener(message=>{
     if(message.channel==='cloudflare-initialization-result')globalThis.fixtureInitialization=message.result;
    }));
    const screenshotState=()=>shelf.evaluate(async()=>(await chrome.runtime.sendMessage({channel:'screenshot',method:'read'})).data);
    const basicSessions=()=>shelf.evaluate(async()=>{
     const values=await chrome.storage.local.get(null);
     return Object.fromEntries(Object.entries(values).filter(([key])=>key.startsWith('redownRemoteBasicV1:auth:'))
      .map(([key,value])=>[key,value.identity]));
    });
    let screenshotBefore,basicBefore;
    if(basicFirst.length){
     await sw.evaluate(()=>{
      const original=chrome.identity.launchWebAuthFlow.bind(chrome.identity);
      chrome.identity.getAuthToken=async({scopes})=>({token:'disposable-basic-token',grantedScopes:scopes});
      chrome.identity.launchWebAuthFlow=async options=>{
       const url=new URL(options.url);
       if(url.hostname==='dash.cloudflare.com')return original(options);
       const callback=new URL(url.searchParams.get('redirect_uri'));
       callback.searchParams.set('code','basic-fixture-code');
       callback.searchParams.set('state',url.searchParams.get('state'));
       return callback.href;
      };
     });
     for(const provider of basicFirst){
      const card=shelf.getByRole('region',{name:basicNames[provider],exact:true});
      await card.getByRole('button',{name:'Connect',exact:true}).click();
      await card.getByRole('button',{name:'Connected',exact:true}).waitFor();
     }
     if(!await shelf.locator('header nav [data-view=screenshot]').count())await shelf.locator('#header-more').click();
     await shelf.locator('header [data-view=screenshot]').click();
     await shelf.locator('[data-default-target]').selectOption({label:basicNames[basicFirst[0]]+' · Connected'});
     screenshotBefore=await waitFor(async()=>{
      const config=await screenshotState();
      return config.defaultTarget?.provider===basicFirst[0]?config:null;
     },'pre-existing screenshot assignment');
     await shelf.locator('header [data-view="remotes"]').click();
     basicBefore=await basicSessions();
    }
    await shelf.locator('#login').click();
    if(baselineBlock){
     assert.equal(BUILD_INFO.extensionVersion,'0.3.32.7');
     const observed=await waitFor(()=>shelf.evaluate(()=>globalThis.fixtureInitialization),'Base V2 setup result');
     assert.equal(observed.code,'CHOOSE_DESTINATION');
     assert.equal(run.oauthCallbacks,1);assert.equal(run.deployStarted,0);assert.equal(run.bucketCreates,0);
     const state=await sw.evaluate(()=>click2cloud.current.read());
     assert.equal(state.product.defaultTarget,null);
     assert.equal(state.configs.simple.destinations.length,0);
     receipt.scenarios.push({mode,status:'PASS',observedBaselineBlock:observed.code,oauthCallbacks:1,bucketCreates:0,deployments:0});
     continue;
    }
    if(baselinePublicBlock){
     await shelf.getByText(/bucket is public/i).first().waitFor({timeout:15000});
     assert.equal(run.deployStarted,0);assert.equal(run.bucketCreates,0);
     const blocked=await sw.evaluate(()=>click2cloud.current.read());
     assert(!blocked.product.cloudflare.defaultAccounts.includes(accountId));
     assert(!blocked.configs.simple.destinations.length);
     if(!upgradeRoot){
      receipt.scenarios.push({mode,status:'PASS',publicRedownBlocked:true,oauthCallbacks:run.oauthCallbacks,bucketCreates:0,deployments:0});
      continue;
     }
     const stopped=await waitFor(()=>sw.evaluate(async()=>{
      const {cloudflareInitializationRetry}=await chrome.storage.local.get('cloudflareInitializationRetry');
      return cloudflareInitializationRetry?.stopped===true;
     }),'legacy public setup stopped');
     assert(stopped);
     const earlierDomainCalls=run.domainCalls.length;
     await replaceInstalledPackage();
     page=context.pages()[0]??await context.newPage();
     await page.goto(sourceOrigin+'/');
     await waitFor(async()=>{
      if(run.deployStarted===1)return true;
      run.upgradeBoot=await sw.evaluate(async accountId=>{
       const {cloudflareInitializationRetry:wake}=await chrome.storage.local.get('cloudflareInitializationRetry');
       const {data:status}=await click2cloud.api.invoke({version:'3+1.1',method:'loginStatus',params:{}},'gui');
       const {data}=await click2cloud.api.invoke({version:'3+1.1',method:'describeCapabilities',params:{}},'gui');
       const state=await click2cloud.current.read();
       const pointer=await click2cloud.current.readSetupOperation('initialization:'+accountId);
       const saved=pointer&&await click2cloud.current.readSetupOperation(accountId+':'+pointer.idempotencyKey);
       return {version:chrome.runtime.getManifest().version,runtime:data?.build?.extensionVersion,auth:status?.state,
        pending:state.product.cloudflare.pending.includes(accountId),remembered:state.product.cloudflare.defaultAccounts.includes(accountId),
        wake:wake&&{stopped:wake.stopped??false,attempt:wake.attempt,stopCode:wake.stopCode??null},stage:saved?.stage??null};
      },accountId).catch(()=>null);
     },'automatic upgraded background preparation');
     await sw.evaluate(()=>chrome.contextMenus.onClicked.addListener(info=>console.log('RightClickFixtureDelivery:'+info.menuItemId)));
     assert.equal(run.oauthCallbacks,1);
     assert.equal(run.domainCalls.length,earlierDomainCalls);
     const installed=await sw.evaluate(async()=>{
      const version=chrome.runtime.getManifest().version;
      const {data}=await click2cloud.api.invoke({version:'3+1.1',method:'describeCapabilities',params:{}},'gui');
      return {version,build:data.build};
     });
     assert.equal(installed.version,upgradeBuild.extensionVersion);
     assert.deepEqual(installed.build,upgradeBuild);
     recoveredPublic={initialFailure:'INITIAL_BUCKET_PUBLIC',initialStopped:true,noManualLogin:true,noNewDomainReads:true,build:upgradeBuild};
     run.loginReturned=true;
     loginAt=Date.now();
    }else{
    const welcome=shelf.getByRole('dialog',{name:'Welcome to True Remote.'});
    await welcome.waitFor({timeout:15000});
    await waitFor(()=>run.deployStarted===1,'held provider deployment');
    assert.equal((await sw.evaluate(()=>click2cloud.api.invoke({version:'3+1.1',method:'loginStatus',params:{}},'gui'))).data.state,'CONNECTED');
    run.loginStatusWhileHeld=(await shelf.locator('#status').textContent()).trim();
    run.loginReturned=/Cloudflare connected/i.test(run.loginStatusWhileHeld);
    loginAt=Date.now();
    assert(await welcome.isVisible());
    if(basicFirst.length){
     assert.deepEqual(await basicSessions(),basicBefore);
     assert.deepEqual(await screenshotState(),screenshotBefore);
    }
    await shelf.close();
    assert(shelf.isClosed());
    assert.equal(context.pages().filter(item=>item.url().endsWith('/extension/app.html')).length,0);
    assert.equal((await sw.evaluate(()=>chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']}))).length,0);
    }
   }else{
    registration=sw.evaluate(async({mode,target})=>{
     const {api,current}=click2cloud,{product}=await current.read();
     const changes=[{type:'setShowInChrome',show:{simple:mode==='simple',nested:mode==='nested',depth:mode==='depth',flat:false}}];
     if(mode==='depth')changes.push({type:'setDepthDisplayBuckets',scopes:[{target:{...target,prefix:''},maxDepth:6}]});
     else changes.push({type:'createDestination',mode,target,label:mode==='simple'?'QASimple':'QANarrow'});
     return api.invoke({version:'3+1.1',method:'commitConfigChange',
      params:{changes,prepareModes:[mode],expectedRevision:product.revision,idempotencyKey:crypto.randomUUID()}},'gui');
    },{mode,target});
    void registration.catch(()=>{});
    await waitFor(()=>run.deployStarted===1,'held provider deployment');
   }
   assert.equal(run.workerPaths.length,0);
   const route=await waitFor(()=>sw.evaluate(({mode,target})=>{
    const {desired,acknowledgedGeneration,pending}=click2cloud.registrar.inspect();
    if(!desired||pending||acknowledgedGeneration!==desired.generation)return null;
    const row=desired.rows.find(item=>item.role==='save'&&item.origin.mode===mode&&
     item.target.bucketName===target.bucketName&&item.target.prefix===target.prefix);
    if(!row)return null;
    const labels=[row.label];let next=row;
    while((next=desired.rows.find(item=>item.id===next.parentId)))labels.unshift(next.label);
    return {id:row.id,labels,enabled:row.enabled,generation:desired.generation};
   },{mode:virgin?'simple':mode,target}),'exact acknowledged native route');
   menuAt=Date.now();
   assert(route?.enabled,'Exact authorized native route must be actionable during preparation');
   if(keyClickR2){
    release();
    if(registration)assert.equal((await registration).data?.native?.state,'completed');
    await waitFor(()=>sw.evaluate(async target=>{
     const response=await click2cloud.api.invoke({version:'3+1.1',method:'checkCloudflareR2',params:{target}},'gui');
     return response.data?.worker?.state==='READY';
    },target).catch(()=>false),'ready exact fixture Worker',125);
    const app=await context.newPage();
    await app.goto('chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html');
    if(!await app.locator('header nav [data-view="key-click"]').count())await app.locator('#header-more').click();
    await app.locator('header [data-view="key-click"]').click();
    await app.getByRole('button',{name:'Add binding'}).click();
    const form=app.locator('.screenshot-page form');
    const gesture=virgin?'Alt+Click':'Ctrl+Shift+Click';
    await form.getByLabel('Gesture').selectOption(gesture);
    await form.getByLabel('Website',{exact:true}).fill(sourceHost);
    await form.getByLabel('Destination provider').selectOption('cloudflare');
    await form.getByRole('button',{name:'Choose folders'}).click();
    await form.getByRole('button',{name:'Isolated fixture',exact:true}).click();
    if(prefix){
     await form.getByRole('button',{name:'Browse '+bucketName,exact:true}).click();
     await form.getByRole('button',{name:'Browse qa',exact:true}).click();
     await form.getByRole('checkbox',{name:'QAleaf',exact:true}).check();
    }else await form.getByRole('checkbox',{name:bucketName,exact:true}).check();
    await form.getByRole('button',{name:'Save',exact:true}).click();
    await form.waitFor({state:'detached',timeout:10000});
    await app.close();
    await keyClick(page,sourceShape(page),gesture);
    const id=await waitFor(()=>run.publications.find(item=>item.operationId.startsWith('kc_'))?.operationId,
     'actual Key + Click publication');
    const verified=await waitFor(()=>sw.evaluate(async id=>{
     const row=await click2cloud.current.readRemoteResult(id);
     return row?.state==='verified'?row:null;
    },id),'independently verified Key + Click receipt');
    const [worker]=run.workers.values(),r2=await worker.mf.getR2Bucket('STORAGE');
    const key=prefix+run.filename,object=await r2.get(key);
    assert(object);assert.equal(sha(await object.arrayBuffer()),sha(run.content));
    assert.equal(verified.receipt.key,key);
    assert.equal(verified.receipt.destination.accountId,accountId);
    assert.equal(verified.saveMode,'key-click');
    assert.equal(run.publications.length,1);
    assert.deepEqual(run.nativeClicks,[]);
    assert.deepEqual(run.errors,[]);
    receipt.scenarios.push({mode,status:'PASS',gesture,publicationRequests:1,operationId:id,
     target:{accountId,bucketName,prefix},key,bytes:object.size,sha256:sha(run.content),
     workerDeployments:run.deployStarted,receiptState:verified.state,proof:verified.proofKind,shelfClosed:true});
    if(imageAppearance)
     receipt.imageAppearance=await testInstalledImageAppearance({context,sw,key,bytes:run.content,r2,target,directory,
      baseline:process.env.REDOWN_IMAGE_APPEARANCE_BASELINE==='1'});
    continue;
   }
   let visibleMenu=null,submission;
   clickedAt=Date.now();
   if(nativeInput)visibleMenu=await pressNative(page,route.labels,mode);
   else{
    submission=sw.evaluate(({id,url})=>click2cloud.registrar.handleClick({menuItemId:id,linkUrl:url}),{id:route.id,url:sourceOrigin+'/'+run.filename});
    void submission.catch(()=>{});
   }
   let originalOperationId;
   if(virgin){
    originalOperationId=await waitFor(()=>sw.evaluate(async()=>{
     const stored=await click2cloud.current.readCloudflareSaves?.();
     const pending=stored?.find(row=>row.stage==='preparing');
     if(pending)return pending.operationId;
     return (await click2cloud.current.readRemoteResults()).find(row=>row.kind==='save'&&row.state==='pending')?.operationId;
    }),'original save accepted with preparation held');
    acceptedAt=Date.now();
    run.acceptedOperation=originalOperationId;
   }
   assert.equal(run.workerPaths.filter(path=>path==='/remote-save').length,0);
   if(checkSetupNotice){
    const notices=await sw.evaluate(()=>globalThis.fixtureSetupNotices);
    assert.deepEqual(notices,['Getting ready…']);
   }
   if(restart){
    await context.close();
    release();
    await waitFor(()=>run.workers.size===1,'retained deployment after browser exit');
    context=await launch();
    sw=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:12000});
    page=context.pages()[0]??await context.newPage();
    await page.goto(sourceOrigin+'/');
   }else release();
   if(submission&&!restart)assert.equal((await submission).completion,'verified');
   if(registration){
    const committed=await registration;
    assert.equal(committed.data?.native?.state,'completed',JSON.stringify({code:committed.code,native:committed.data?.native}));
   }
   let observedReceipt;
   if(receiptObservation){
    const [deployed]=await waitFor(()=>run.workers.size&&[...run.workers.values()],'fixture deployment');
    const bucket=await deployed.mf.getR2Bucket('STORAGE');
    const savedObject=await waitFor(()=>bucket.get(prefix+run.filename),'independent publication before receipt inspection');
    assert.equal(sha(await savedObject.arrayBuffer()),sha(run.content));
    const prior=await waitFor(()=>sw.evaluate(async id=>{
     const row=await click2cloud.current.readRemoteResult(id);
     return row?.state==='uncertain'?{state:row.state,code:row.code,remotePending:row.remotePending===true}:null;
    },originalOperationId),'uncertain local receipt before inspection');
    const priorOperationReads=run.operationReads??0;
    let queue;
    if(receiptObservation==='manual'){
     queue=await context.newPage();
     await queue.goto('chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html');
     await queue.locator('header [data-view=queue]').click();
     const check=queue.getByRole('button',{name:'Check receipt',exact:true});
     await check.waitFor();
     run.allowReceiptRead=true;
     await check.click();
     await queue.getByText('Saved file verified.',{exact:true}).waitFor();
     await queue.close();
    }else run.allowReceiptRead=true;
    observedReceipt={mode:receiptObservation,originalReplyLost:run.saveReplyLost,
     publicationBeforeInspection:true,prior,priorOperationReads};
   }
   const observed=await waitFor(()=>sw.evaluate(async(id)=>{
    if(id){
     const result=await click2cloud.current.readRemoteResult(id);
     return result?.state==='verified'?result:null;
    }
    const result=(await chrome.storage.local.get('lastSave')).lastSave;
    return result?.completion==='verified'?result:null;
   },originalOperationId),'verified menu outcome',restart||receiptObservation?650:140);
   if(virgin){
    if(BUILD_INFO.extensionVersion==='3.34.1')assert.deepEqual(run.domainCalls,[]);
    assert.equal(run.oauthCallbacks,1);
    assert.equal(run.bucketCreates,existingRedown?0:1);
    assert.equal(observed.operationId,originalOperationId);
   }
   if(lostProbe){
    assert(run.probeReplyLost);
    assert.equal(run.workerPaths.filter(path=>path==='/probe').length,1);
    assert(run.workerPaths.includes('/probe-status'));
   }
   assert.equal(run.deployStarted,1);assert.equal(run.publications.length,1);
   if(nativeInput)assert.deepEqual(run.nativeClicks,[route.id]);
   const [worker]=run.workers.values(),r2=await worker.mf.getR2Bucket('STORAGE');
   const key=prefix+run.filename,object=await r2.get(key);
   assert(object);assert.equal(sha(await object.arrayBuffer()),sha(run.content));
   const published=(await r2.list()).objects.filter(item=>!item.key.includes('.click2cloud-readiness/'));
   assert.deepEqual(published.map(item=>item.key),[key]);
   const configuration=await sw.evaluate(()=>click2cloud.current.read());
   assert.deepEqual(Object.keys(configuration.configs).filter(key=>(configuration.configs[key].destinations??configuration.configs[key].scopes).length),[virgin?'simple':mode]);
   if(virgin){
    if(BUILD_INFO.extensionVersion==='0.3.32.7')assert.deepEqual(configuration.product.defaultTarget,target);
    else{
     assert.equal(configuration.product.defaultTarget,null);
     assert(configuration.product.cloudflare.defaultAccounts.includes(accountId));
    }
   }
   const expectedAppTabs=['login','x','skip','start'].includes(preparationTrigger)?1:0;
   assert.equal(context.pages().filter(page=>page.url().includes('/extension/app.html')).length,expectedAppTabs);
   if(!preparationTrigger){
    assert.equal((await sw.evaluate(()=>chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']}))).length,0);
    assert.equal(run.sidePanels,0);
   }else{
    const expectedOpen=['login','x','skip','start'].includes(preparationTrigger)?1:0;
    assert.equal((await sw.evaluate(()=>chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']}))).length,expectedOpen);
    if(expectedOpen)assert.equal(run.sidePanels,1);
   }
   assert.deepEqual(run.errors,[]);
   const bytes=object.size;
   let cancelledLogin;
   if(cancelNative&&!virgin){
    const dropboxId=await sw.evaluate(()=>{
     const {desired}=click2cloud.registrar.inspect();
     globalThis.fixtureLoginWindows=0;
     chrome.identity.launchWebAuthFlow=async()=>{
      globalThis.fixtureLoginWindows++;
      throw Error('The user did not approve access.');
     };
     return desired.rows.find(row=>row.providerAction==='dropbox').id;
    });
    const cancelledMenu=await pressNative(page,['Dropbox'],mode+'-cancelled-login');
    const cancelled=await waitFor(()=>sw.evaluate(async()=>{
     const result=(await chrome.storage.local.get('lastSave')).lastSave;
     return result?.code==='AUTH_CANCELLED'?result:null;
    }),'the cancelled Dropbox consent outcome');
    assert.equal(await sw.evaluate(()=>globalThis.fixtureLoginWindows),1);
    assert.deepEqual(cancelledMenu,['REDOWN','Dropbox']);
    assert.equal(run.nativeClicks.at(-1),dropboxId);
    assert.equal(run.publications.length,1);
    assert.deepEqual(await pressNative(page,route.labels,mode+'-after-cancel'),visibleMenu);
    await waitFor(()=>run.publications.length===2,'the unrelated valid R2 route after cancelled consent');
    assert.equal(run.nativeClicks.at(-1),route.id);
    const valid=await waitFor(()=>sw.evaluate(async()=>{
     const result=(await chrome.storage.local.get('lastSave')).lastSave;
     return result?.completion==='verified'?result:null;
    }),'verified R2 receipt after cancelled consent');
    assert.notEqual(valid.operationId,observed.operationId);
    cancelledLogin={provider:'dropbox',code:cancelled.code,visibleMenu:cancelledMenu,
     verifiedTarget:key,verifiedAfterCancellation:true};
   }
   let repeated;
   if(repeatNative&&!virgin){
    const nativeState=async()=>sw.evaluate(()=>{
     const {desired,acknowledgedGeneration}=click2cloud.registrar.inspect();
     return {plan:{desired,acknowledgedGeneration},mutations:globalThis.fixtureNativeMutations};
    });
    const before=await nativeState();
    const previousFile=run.filename;
    let releaseBurst;
    const submit=async number=>{
     const name='repeat-'+number+'.txt';
     await page.getByRole('link',{name:'Fixture source'}).evaluate((link,href)=>{link.href='/'+href;},name);
     assert.deepEqual(await pressNative(page,route.labels,`${mode}-repeat-${number}`),visibleMenu);
     return name;
    };
    const waitFile=async filename=>waitFor(async()=>{
     const saved=await r2.get(prefix+filename);
     return saved&&sha(await saved.arrayBuffer())===sha(run.content);
    },'independent R2 bytes for '+filename);
    try{
     for(let number=1;number<=5;number++)await waitFile(await submit(number));
     run.burst=new Promise(resolve=>{releaseBurst=resolve;});
     const overlapping=[];
     for(let number=6;number<=15;number++)overlapping.push(await submit(number));
     await waitFor(()=>run.publications.length===16,'all overlapping provider writes admitted');
     releaseBurst();
     run.burst=null;
     const burst=run.publications.slice(6);
     await waitFor(()=>burst.every(item=>item.state),'all overlapping provider replies');
     for(const item of burst){
      assert(overlapping.includes(item.filename));
      if(item.state==='blocked'){
       assert.equal(item.code,'RESOURCE_BUSY');
       assert.equal(await r2.get(prefix+item.filename),null);
      }else await waitFile(item.filename);
     }
     const blocked=burst.filter(item=>item.code==='RESOURCE_BUSY').length;
     assert(blocked>0&&blocked<10,'The burst must actually exercise capacity while a healthy route still saves.');
     assert(run.nativeClicks.every(id=>id===route.id));
     assert.equal(run.nativeClicks.length,16);
     assert.equal(new Set(run.publications.map(item=>item.operationId)).size,16);
     const after=await nativeState();
     assert.deepEqual(after,before);
     repeated={sequential:5,overlapping:10,verifiedOverlapping:10-blocked,busyOverlapping:blocked,
      allExactTargets:true,deliveredClicks:run.nativeClicks.length,
      publicationRequests:run.publications.length,menuPlanSha256:sha(JSON.stringify(after.plan)),
      observedMutationsBefore:before.mutations,observedMutationsAfter:after.mutations};
    }finally{releaseBurst?.();run.burst=null;run.filename=previousFile;}
   }
   run.verifiedProof={operationId:observed.operationId,key,bytes,sha256:sha(run.content)};
   let setupNotice;
   if(checkSetupNotice){
    setupNotice=await waitFor(()=>sw.evaluate(async()=>{
     if(!globalThis.fixtureSetupNotices.includes('Ready to save'))return null;
     const native=click2cloud.registrar.inspect();
     const current=await click2cloud.current.read();
     return {titles:globalThis.fixtureSetupNotices,desired:current.generation.desired,
      acknowledged:native.acknowledgedGeneration,notificationRejected:true};
    }),'ready feedback after Worker and native ACK');
    assert.equal(setupNotice.desired,setupNotice.acknowledged);
   }
   if(virgin)assert.equal(run.loginReturned,true,'Login response waited on held Worker provisioning');
   let upgrade;
   if(upgradeRoot&&!recoveredPublic){
    await replaceInstalledPackage();
    const migrated=await waitFor(async()=>{
     const current=context.serviceWorkers().at(-1);
     return current?.evaluate(async ({accountId,operationId,version})=>{
      const state=await click2cloud.current.read();
      const {data}=await click2cloud.api.invoke({version:'3+1.1',method:'describeCapabilities',params:{}},'gui');
      if(data.build.extensionVersion!==version||!state.product.cloudflare.defaultAccounts?.includes(accountId)||
         state.product.cloudflare.pending.includes(accountId))return null;
      const ready=click2cloud.registrar.inspect();
      if(ready.pending||ready.acknowledgedGeneration!==ready.desired?.generation)return null;
      const route=ready.desired.rows.find(row=>row.role==='save'&&row.target?.bucketName==='redown'&&row.target.prefix==='');
      if(!route)return null;
      const labels=[route.label];let next=route;
      while((next=ready.desired.rows.find(row=>row.id===next.parentId)))labels.unshift(next.label);
      return {state,build:data.build,route:{id:route.id,labels,generation:ready.acknowledgedGeneration},result:await click2cloud.current.readRemoteResult(operationId)};
     },{accountId,operationId:observed.operationId,version:upgradeBuild.extensionVersion}).catch(()=>null);
    },'in-place provider default migration');
    assert.deepEqual(migrated.state.configs,configuration.configs);
    assert.deepEqual(migrated.state.product.defaultTarget,configuration.product.defaultTarget);
    assert.equal(migrated.result?.state,'verified');
    assert.equal(run.deployStarted,1);assert.equal(run.bucketCreates,1);
    assert.equal(run.publications.length,1);
    assert.equal(run.workerPaths.filter(path=>path==='/probe').length,1);
    const oldWorker=[...run.workers.keys()][0],previousFile=run.filename;
    run.filename='upgrade-'+previousFile;
    const upgradedPage=context.pages()[0]??await context.newPage();
    await upgradedPage.goto(sourceOrigin+'/');
    const upgradedMenu=nativeInput?await pressNative(upgradedPage,migrated.route.labels,mode):null;
    if(!nativeInput)await sw.evaluate(({id,url})=>click2cloud.registrar.handleClick({menuItemId:id,linkUrl:url}),
      {id:migrated.route.id,url:sourceOrigin+'/'+run.filename});
    const saved=await waitFor(()=>sw.evaluate(async id=>(await click2cloud.current.readRemoteResults())
     .find(row=>row.kind==='save'&&row.state==='verified'&&row.operationId!==id),observed.operationId),'verified post-upgrade save');
    const upgradedKey=saved.receipt.key,upgradedObject=await r2.get(upgradedKey);
    assert.equal(upgradedKey,run.filename);
    assert.equal(sha(await upgradedObject.arrayBuffer()),sha(run.content));
    const meta=await sw.evaluate(({target,key})=>click2cloud.api.invoke({version:'3+1.1',method:'fileMetadata',
     params:{source:target,key}},'gui'),{target,key:upgradedKey});
    assert.equal(meta.state,'completed',JSON.stringify({code:meta.code}));
    assert.equal(run.publications.length,2);
    assert.deepEqual([...run.workers.keys()],[oldWorker]);
    assert.equal(run.deployStarted,1);
    assert.equal(run.workerPaths.filter(path=>path==='/probe').length,1);
    assert.equal(run.bucketCreates,1);
    upgrade={build:migrated.build,routePreserved:true,legacyRoutingDefaultPreserved:true,verifiedReceiptPreserved:true,
     legacyWorker:{name:oldWorker,digest:BUILD_INFO.workerCodeDigest},postUpgradeSave:{operationId:saved.operationId,
      key:upgradedKey,bytes:upgradedObject.size,sha256:sha(run.content),visibleMenu:upgradedMenu,fileMetadata:true},
     extraBucketCreates:0,extraWorkerDeployments:0,extraProbeWrites:0};
   }
   receipt.scenarios.push({mode,status:'PASS',browser:context.browser().version(),visibleMenu,menuGeneration:route.generation,
    actualAppliedGeneration:configuration.generation.applied,...run.verifiedProof,
    verifiedObjects:1,deployments:1,publicationRequests:1,shelfOpened:!!preparationTrigger,
    ...(observedReceipt?{receiptObservation:{...observedReceipt,afterState:observed.state,
      finalOperationReads:run.operationReads??0}}:{}),
    ...(preparationTrigger?{preparationTrigger,preparationFault:preparationFault??null,
      preparationTimeline:run.preparationTimeline,welcomeOpenAtSave:!!run.welcomeOpenAtSave}:{} ),...(repeated?{repeated}:{}),...(cancelledLogin?{cancelledLogin}:{}),...(upgrade?{upgrade}:{}),...(recoveredPublic?{recoveredPublic}:{}),...(setupNotice?{setupNotice}:{}),
    ...(virgin?{shelfDestroyedWithWelcomeUntouched:!preparationTrigger||preparationTrigger==='close',backgroundRestarted:restart,oauthCallbacks:run.oauthCallbacks,
     loginOrder:[...basicFirst,'cloudflare'],userScreenshotAssignmentRetained:basicFirst.length>0,
     bucketCreates:run.bucketCreates,domainCalls:run.domainCalls,inventoryCase:inventoryCase??'empty',sourceKind:imageFirst?'image':'link',
     loginToMenuMs:menuAt-loginAt,gestureToAdmissionMs:acceptedAt-clickedAt,admissionThroughVerificationMs:Date.now()-acceptedAt,
     lostProbeReply:!!run.probeReplyLost,probeWrites:run.workerPaths.filter(path=>path==='/probe').length}:{})});
  }catch(error){
   receipt.scenarios.push({mode,status:'FAIL',code:error.code??error.name,message:error.message.slice(0,300),fixtureErrors:run.errors,
    preparationTimeline:run.preparationTimeline,loginReturned:run.loginReturned,loginStatusWhileHeld:run.loginStatusWhileHeld,verifiedProof:run.verifiedProof,acceptedOperation:run.acceptedOperation,deployStarted:run.deployStarted,workerPaths:run.workerPaths,publications:run.publications,nativeClicks:run.nativeClicks,upgradeBoot:run.upgradeBoot});
  }finally{
   release();
   await context?.close();
   await registration?.catch(()=>{});
   if(upgradeRoot)await rm(join(directory,'installed-'+mode),{recursive:true,force:true});
   for(const worker of run.workers.values())await worker.mf.dispose();
   await rm(join(directory,'profile-'+mode),{recursive:true,force:true});
  }
 }
 receipt.status=receipt.scenarios.every(item=>item.status==='PASS')?'PASS':'FAIL';
 process.exitCode=receipt.status==='PASS'?0:1;
}finally{
 await new Promise(resolve=>service.close(resolve));
 await Promise.all([rm(cert,{force:true}),rm(certKey,{force:true})]);
 await writeFile(join(directory,'summary.json'),JSON.stringify(receipt,null,2)+'\n');
 console.log(JSON.stringify({...receipt,receipt:join(directory,'summary.json')},null,2));
}
