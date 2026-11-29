// Disposable packaged Chromium, actual extension registration and signed
// Workerd/R2. Optional X11 drives Chrome's native menu on Linux.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:https';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {build} from 'esbuild';
import {createFetchMock,Miniflare} from 'miniflare';
import {chromium} from 'playwright-core';
import {CLOUDFLARE_SCOPES} from '../src/auth/cloudflare-oauth.mjs';

const extension=resolve('dist/click2cloud');
const {BUILD_INFO}=await import(pathToFileURL(join(extension,'src/build-info.mjs')));
const nativeInput=process.env.REDOWN_NATIVE_INPUT==='1';
const virgin=process.env.REDOWN_VIRGIN_ONBOARDING==='1';
const established=process.env.REDOWN_ESTABLISHED_RECOVERY;
const modes=process.env.REDOWN_RIGHT_CLICK_MODE?[process.env.REDOWN_RIGHT_CLICK_MODE]:['simple','nested','depth'];
const output=resolve('lab-local','verification');
await mkdir(output,{recursive:true});
const directory=await mkdtemp(join(output,'right-click-browser-'));
const cert=join(directory,'fixture.pem'),certKey=join(directory,'fixture-key.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=right-click-fixture.example.com',
 '-days','1','-keyout',certKey,'-out',cert],{stdio:'ignore'});
const sourceHost='right-click-fixture.example.com',sourceOrigin='https://'+sourceHost;
const accountId='0'.repeat(32),otherAccountId='1'.repeat(32);
const bucketName=virgin?'redown':'archive',prefix=virgin?'':'qa/QAleaf/';
const target={provider:'cloudflare',connectionId:'cloudflare:'+accountId,accountId,bucketName,prefix};
const apiToken='isolated-browser-fixture-token';
const receipt={status:'RUNNING',build:BUILD_INFO,evidenceLayer:nativeInput?'native-Chromium-X11-local-Workerd-R2':'packaged-Chromium-registrar-dispatch-local-Workerd-R2',
 remoteCloudflareWrites:0,...(virgin?{suite:'virgin-account-onboarding'}:established?{suite:'established-account-recovery',fault:established}:{}),scenarios:[]};
const {outputFiles}=await build({entryPoints:[join(extension,'src/cloudflare/worker.mjs')],bundle:true,write:false,format:'esm',platform:'browser',
 plugins:[{name:'local-public-source-fixture',setup(builder){
  builder.onResolve({filter:/public-egress\.mjs$/},()=>({path:fileURLToPath(new URL('../tests/fixtures/public-egress.mjs',import.meta.url))}));
 }}]});
const sha=value=>createHash('sha256').update(Buffer.from(value)).digest('hex');
const waitFor=async (check,label,timeout=12_000)=>{
 const end=Date.now()+timeout;
 do{
  const result=await check();if(result)return result;
  await delay(120);
 }while(Date.now()<end);
 throw Error('Timeout waiting for '+label);
};

let run,context;
const service=createServer({key:await readFile(certKey),cert:await readFile(cert)},async(req,res)=>{
 const address=new URL(req.url,'https://'+req.headers.host);
 const send=(body,status=200,contentType='application/json')=>res.writeHead(status,{'content-type':contentType}).end(body);
 const json=(result,status=200)=>send(JSON.stringify({success:status===200,result}),status);
 const providerError=(status,code,message)=>send(JSON.stringify({success:false,errors:[{code,message}]}),status);
 const readBody=async()=>{const chunks=[];for await(const chunk of req)chunks.push(chunk);return Buffer.concat(chunks).toString();};
 try{
  if(address.hostname===sourceHost){
   if(address.pathname==='/')return send('<title>ReDown isolated source</title><p style="margin:100px"><a href="/'+run.filename+'">Fixture source</a></p>',200,'text/html');
   if(address.pathname==='/'+run.filename)return send(run.content,200,'text/plain');
   if(run.sources?.has(address.pathname))return send(run.sources.get(address.pathname),200,'text/plain');
   return send('',404);
  }
  const deployed=run?.workers.get(address.hostname.split('.')[0]);
  if(address.hostname.endsWith('.'+(run?.subdomain??'right-click-fixture')+'.workers.dev')){
   if(!deployed)return send('',404);
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   run.workerPaths.push(address.pathname);
   if(address.pathname==='/capabilities'&&(run.capabilityOffline||run.capabilityFaults>0)){
    run.capabilityFailures=(run.capabilityFailures??0)+1;
    if(run.capabilityFaults>0)run.capabilityFaults--;
    return req.socket.destroy();
   }
   if(address.pathname==='/remote-save'){
    const {operationId,destination}=JSON.parse(Buffer.concat(chunks).toString());
    run.publications.push({operationId,prefix:destination.prefix});
   }
   const response=await deployed.mf.dispatchFetch(address.href,{method:req.method,headers:{
    authorization:req.headers.authorization,'content-type':req.headers['content-type']},body:Buffer.concat(chunks)});
   return send(await response.text(),response.status);
  }
  if(virgin&&address.hostname==='dash.cloudflare.com'&&address.pathname==='/oauth2/token'){
   const form=new URLSearchParams(await readBody()),kind=form.get('grant_type');
   if(kind==='authorization_code'){
    assert.equal(form.get('code'),'valid-fixture-code');
    assert.ok(form.get('code_verifier').length>=43);
    assert.equal(new URL(form.get('redirect_uri')).hostname,'ajppphdiamdobknpamcheohmdbdbeoal.chromiumapp.org');
    run.exchanges++;
   }else{
    assert.equal(kind,'refresh_token');
    assert.equal(form.get('refresh_token'),'fixture-refresh-token');
    run.refreshes++;
    if(run.grantRevoked)return send(JSON.stringify({error:'invalid_grant'}),400);
   }
   const scopes=run.denied?CLOUDFLARE_SCOPES.filter(scope=>scope!=='workers-r2.write'):CLOUDFLARE_SCOPES;
   return send(JSON.stringify({access_token:apiToken,refresh_token:'fixture-refresh-token',
    expires_in:run.variant==='expired'&&kind==='authorization_code'?30:3600,scope:scopes.join(' ')}));
  }
  if(virgin&&address.hostname==='dash.cloudflare.com')
   return send('<title>Cloudflare activation fixture</title>',200,'text/html');
  if(established==='oauth-refresh'&&address.hostname==='dash.cloudflare.com'&&address.pathname==='/oauth2/token'){
   const form=new URLSearchParams(await readBody());
   assert.equal(form.get('grant_type'),'refresh_token');
   assert.equal(form.get('refresh_token'),'established-refresh-fixture');
   run.refreshes=(run.refreshes??0)+1;
   const scopes=CLOUDFLARE_SCOPES.filter(scope=>!scope.startsWith('workers-scripts.'));
   return send(JSON.stringify({access_token:apiToken,expires_in:3600,scope:scopes.join(' ')}));
  }
  if(address.hostname!=='api.cloudflare.com'||req.headers.authorization!=='Bearer '+apiToken)return send('',403);
  if(virgin&&run.grantRevoked)return providerError(401,10000,'Invalid access token');
  if(virgin&&address.pathname==='/client/v4/accounts')
   return json([{id:accountId,name:'Virgin fixture account'},...(run.variant==='multiple'?[{id:otherAccountId,name:'Other fixture account'}]:[])]);
  const account='/client/v4/accounts/'+accountId,buckets=account+'/r2/buckets';
  if(address.pathname===buckets){
   if(!virgin)return json({buckets:[{name:bucketName}]});
   run.inventoryReads++;
   if(!run.active)return providerError(403,10042,'Not entitled');
   if(run.variant==='opaque'&&!run.recovered)return providerError(403,10000,'Authorization unavailable');
   if(run.variant==='transient'&&run.inventoryReads===1)return providerError(503,10001,'Temporary');
   if(req.method==='POST'){
    const input=JSON.parse(await readBody());
    assert.deepEqual(input,{name:bucketName});
    assert(!run.buckets.has(bucketName),'bucket creation was replayed');
    run.buckets.add(bucketName);
    run.bucketCreates++;
    if(run.variant==='lost-ack')return providerError(503,10001,'Acknowledgement unavailable');
    return json({name:bucketName});
   }
   return json({buckets:[...run.buckets].map(name=>({name}))});
  }
  const bucketRoute=address.pathname.startsWith(buckets+'/')?address.pathname.slice(buckets.length+1).split('/'):null;
  const [requestedBucket,...bucketSuffix]=bucketRoute??[],suffixPath=bucketSuffix.join('/');
  if(requestedBucket&&(!virgin?requestedBucket===bucketName:run.buckets.has(requestedBucket))){
   if(!suffixPath)return json({name:requestedBucket});
   if(virgin&&suffixPath==='domains/managed')return json({enabled:requestedBucket==='redown'&&run.variant.startsWith('public')});
   if(virgin&&suffixPath==='domains/custom')return json({domains:[]});
  }
  if(suffixPath==='objects'&&requestedBucket===(run.expectedBucket??bucketName)){
   const selected=address.searchParams.get('prefix')??'',delimiter=address.searchParams.get('delimiter');
   const key=(virgin?'qa/QAleaf/':prefix)+'existing.txt';
   if(!key.startsWith(selected))return json({objects:[],delimited:[]});
   const rest=key.slice(selected.length),slash=rest.indexOf('/');
   return delimiter&&slash>=0?json({objects:[],delimited:[selected+rest.slice(0,slash+1)]}):
    json({objects:[{key,size:8,etag:'fixture-etag',uploaded:'2026-11-27T00:00:00Z'}],delimited:[]});
  }
  if(established&&requestedBucket===bucketName&&bucketSuffix[0]==='objects'&&bucketSuffix.length>1){
   const key=bucketSuffix.slice(1).map(decodeURIComponent).join('/');
   const [worker]=run.workers.values(),r2=await worker.mf.getR2Bucket('STORAGE');
   if(req.method==='GET'){
    const saved=await r2.get(key);
    return saved?send(Buffer.from(await saved.arrayBuffer()),200,'image/png'):json(null,404);
   }
   assert.equal(req.method,'PUT');
   assert.equal(req.headers['if-none-match'],'*');
   if(await r2.head(key))return json(null,412);
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const png=Buffer.concat(chunks);
   await r2.put(key,png);run.screenshotWrites++;
   return json({key,size:png.length});
  }
  if(address.pathname===account+'/workers/subdomain'){
   if(!virgin)return json({subdomain:'right-click-fixture'});
   if(req.method==='PUT'){
    assert.equal(run.subdomain,null,'an existing account subdomain was overwritten');
    const {subdomain}=JSON.parse(await readBody());
    assert.match(subdomain,/^redown-[a-z0-9]{22}$/);
    run.subdomain=subdomain;
    run.subdomainCreates++;
    if(run.variant==='lost-ack')return providerError(503,10001,'Acknowledgement unavailable');
   }
   return run.subdomain?json({subdomain:run.subdomain}):providerError(404,10007,'No Workers subdomain');
  }
  const script=/\/workers\/scripts\/([^/]+)(.*)$/.exec(address.pathname);
  if(script){
   const [,name,suffix]=script;
   const retained=run.workers.get(name);
   if(suffix==='/settings')return retained?json({bindings:retained.bindings}):json(null,404);
   if(suffix==='/subdomain'&&retained){
    if(req.method==='GET')return json({enabled:retained.routeEnabled===true});
    if(req.method==='POST'){
     run.routeWrites=(run.routeWrites??0)+1;
     retained.routeEnabled=true;
     if(virgin&&run.variant==='route-lost-ack'&&run.routeWrites===1)return providerError(503,10001,'Acknowledgement unavailable');
     return json({enabled:true});
    }
   }
   if(!suffix&&req.method==='PUT'){
    const chunks=[];let bytes=0;
    for await(const chunk of req){bytes+=chunk.length;if(bytes>4*1024**2)throw Error('Fixture module request too large');chunks.push(chunk);}
    const form=await new Response(Buffer.concat(chunks),{headers:{'content-type':req.headers['content-type']}}).formData();
    const metadata=JSON.parse(await form.get('metadata').text());
    const bindings=Object.fromEntries(metadata.bindings.filter(row=>'text' in row).map(row=>[row.name,row.text]));
    assert.equal(bindings.ACCOUNT_ID,accountId);assert.equal(bindings.BUCKET_NAME,run.expectedBucket??bucketName);
    assert.equal(bindings.CODE_DIGEST,BUILD_INFO.workerCodeDigest);
    const mock=createFetchMock();mock.disableNetConnect();
    for(const [path,content] of run.sources??[['/'+run.filename,run.content]])
     mock.get(sourceOrigin).intercept({path}).reply(()=>{
      const available=!run.sourceUnavailable,body=available?content:'';
      return {statusCode:available?200:404,data:body,
       responseOptions:{headers:{'content-length':String(Buffer.byteLength(body)),'content-type':'text/plain'}}};
     }).persist();
    run.deployStarted++;
    if(run.held)await run.hold;
    const mf=new Miniflare({modules:true,script:outputFiles[0].text,compatibilityDate:'2026-01-01',r2Buckets:['STORAGE'],
     durableObjects:{CLAIMS:{className:'RemoteClaims',useSQLite:true}},bindings,fetchMock:mock});
    run.workers.set(name,{mf,bindings:metadata.bindings});
    await mf.ready;
    if(virgin&&run.variant==='lost-ack'&&run.deployStarted===1)return providerError(503,10001,'Acknowledgement unavailable');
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
 const box=await page.getByRole('link',{name:'Fixture source'}).boundingBox();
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
   return words.find(row=>Number(row[7])>offset.top&&Number(row[6])>priorLeft+20&&
    row[11].replace(/[^a-z0-9]/gi,'').toLowerCase()===normalized);
  },'native menu label '+label);
  labelsSeen.push(label);
  const [left,top,width,height]=item.slice(6,10).map(Number);
  priorLeft=left;
  input(index===labels.length?'click':'move',String(left+Math.floor(width/2)),String(top+Math.floor(height/2)));
  await delay(220);
 }
 return labelsSeen;
}

async function qualifyVirgin(variant){
 const {port}=service.address(),profile=join(directory,'profile-'+variant);
 const recoveryCase=variant.startsWith('capability-outage');
 const workerRestart=variant==='capability-outage-worker-restart';
 const restartRecovery=variant==='capability-outage-restart'||workerRestart;
 const sourceGone=variant==='capability-outage-source-gone';
 const grantRevoked=variant==='capability-outage-revoked';
 const concurrent=variant==='concurrent'||variant==='capability-outage-concurrent';
 const guidedSave=variant==='public-alternative';
 let release,shelf,sw,visibleMenu=null,interruptedSetup;
 const following='second-'+variant+'.txt';
 run={variant,filename:'first-'+variant+'.txt',content:'Virgin '+variant+' verified file\n',
  workers:new Map(),workerPaths:[],publications:[],nativeClicks:[],sidePanels:0,errors:[],deployStarted:0,
  bucketCreates:0,subdomainCreates:0,inventoryReads:0,exchanges:0,refreshes:0,subdomain:null,
  buckets:new Set(guidedSave?[bucketName,'private-saves']:variant==='unrelated'?['customer-archive']:['existing','public'].includes(variant)?[bucketName]:[]),
  expectedBucket:guidedSave?'private-saves':bucketName,
  active:!variant.startsWith('activation'),denied:variant==='permission',recovered:false,
  capabilityOffline:recoveryCase,capabilityFailures:0,
  held:true,hold:new Promise(resolve=>{release=resolve;})};
 if(guidedSave||['existing','unrelated','public'].includes(variant))run.subdomain='right-click-fixture';
 run.sources=new Map([['/'+run.filename,run.content],['/'+following,'Second save for '+variant+'\n']]);
 const open=async(profilePath=profile)=>{
  context=await chromium.launchPersistentContext(profilePath,{
   headless:!nativeInput,executablePath:process.env.C2C_CHROME_EXECUTABLE??(process.env.REDOWN_PLAYWRIGHT_CHROMIUM==='1'?chromium.executablePath():process.platform==='win32'?
    join(process.env.ProgramFiles??'C:\\Program Files','Google','Chrome','Application','chrome.exe'):'/usr/bin/chromium'),
   ignoreDefaultArgs:['--disable-extensions'],viewport:nativeInput?null:{width:900,height:650},
   args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors','--enable-unsafe-extension-debugging',
    '--window-size=1220,900','--window-position=0,0','--disable-extensions-except='+extension,'--load-extension='+extension,
    '--host-resolver-rules=MAP api.cloudflare.com 127.0.0.1:'+port+', MAP dash.cloudflare.com 127.0.0.1:'+port+
    ', MAP *.workers.dev 127.0.0.1:'+port+', MAP '+sourceHost+' 127.0.0.1:'+port+', MAP * ~NOTFOUND']
  });
  await attachWorker(context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:12000}));
 };
 const attachWorker=async worker=>{
  sw=worker;
  sw.on('console',message=>{
   if(message.text().startsWith('RightClickFixtureDelivery:'))run.nativeClicks.push(message.text().slice('RightClickFixtureDelivery:'.length));
   if(message.text()==='RightClickFixtureShelfOpened')run.sidePanels++;
  });
  await sw.evaluate(()=>{
   // Only the interactive provider page is substituted. The packaged OAuth
   // exchange, granted scopes, account verification and setup are production.
   chrome.identity.launchWebAuthFlow=async({url})=>{
    const auth=new URL(url);
    if(auth.searchParams.get('code_challenge_method')!=='S256')throw Error('EXPECTED_PKCE');
    const callback=new URL(auth.searchParams.get('redirect_uri'));
    callback.searchParams.set('state',auth.searchParams.get('state'));
    callback.searchParams.set('code','valid-fixture-code');
    return callback.href;
   };
   chrome.contextMenus.onClicked.addListener(info=>console.log('RightClickFixtureDelivery:'+info.menuItemId));
   chrome.sidePanel.onOpened?.addListener(()=>console.log('RightClickFixtureShelfOpened'));
   return click2cloud.ready;
  });
 };
 const shelfURL=()=>new URL('/extension/app.html',sw.url()).href;
 const status=()=>sw.evaluate(()=>click2cloud.api.invoke({version:'3+1.1',method:'loginStatus',params:{}},'gui')).then(result=>result.data);
 const route=kind=>sw.evaluate(({kind,bucketName})=>{
  const {desired,acknowledgedGeneration,pending}=click2cloud.registrar.inspect();
  if(pending||desired?.generation!==acknowledgedGeneration)return null;
  const row=desired.rows.find(row=>row.enabled&&(kind==='initial'?row.providerAction==='cloudflare':
   row.role==='save'&&row.target?.bucketName===bucketName&&row.target.prefix===''));
  if(!row)return null;
  const labels=[row.label];let parent=row;
  while((parent=desired.rows.find(item=>item.id===parent.parentId)))labels.unshift(parent.label);
  return {id:row.id,labels,generation:desired.generation};
 },{kind,bucketName:run.expectedBucket});
 const click=(id,filename)=>sw.evaluate(({id,url})=>click2cloud.registrar.handleClick({menuItemId:id,linkUrl:url}),
  {id,url:sourceOrigin+'/'+filename});
 const verified=()=>sw.evaluate(async()=> (await chrome.storage.local.get('lastSave')).lastSave);
 const awaitVerified=()=>waitFor(async()=>{const latest=await verified();return latest?.completion==='verified'?latest:null;},'verified native result');
 const initialBuckets=run.buckets.size;
 let interventionCount=0;
 const dismissed={activation:'Skip',permission:'Dismiss welcome'}[variant]??'Thanks!';
 try{
  await open();
  const initial=await sw.evaluate(async()=>{
   const s=await click2cloud.current.read(),data=await chrome.storage.local.get('click2cloudOAuth');
   return {configuration:!!s.product.defaultTarget,authorized:!!data.click2cloudOAuth,
     readiness:s.product.cloudflare.initialized.length,assignments:Object.values(s.configs).flatMap(c=>c.destinations??c.scopes).length,
     history:(await click2cloud.current.readRemoteResults()).length};
  });
  assert.deepEqual(initial,{configuration:false,authorized:false,readiness:0,assignments:0,history:0});
  const firstRoute=await waitFor(()=>route('initial'),'initial acknowledged Cloudflare action');
  const page=context.pages()[0]??await context.newPage();
  await page.goto(sourceOrigin+'/');
  shelf=await context.newPage();
  await shelf.goto(shelfURL());
  await shelf.getByText('Cloudflare charges may apply.',{exact:false}).waitFor();
  await shelf.getByRole('button',{name:'Connect to Cloudflare',exact:true}).click();
  await shelf.getByRole('heading',{name:'Welcome to ReDown!'}).waitFor();
  await shelf.getByRole('button',{name:dismissed,exact:true}).click();
  await shelf.getByRole('heading',{name:'Welcome to ReDown!'}).waitFor({state:'hidden'});
  if(variant==='public'){
   const blocked=await waitFor(async()=>{const data=await status();return data.initialization?.code==='INITIAL_BUCKET_PUBLIC'?data:null;},'public-bucket refusal');
   assert.equal(run.deployStarted,0);assert.equal(run.bucketCreates,0);
   assert.deepEqual(run.errors,[]);
   return {mode:'simple',variant,status:'PASS',outcome:blocked.initialization.code,initialBuckets,publicationRequests:0};
  }
  if(variant.startsWith('activation')){
   const dashboard=context.waitForEvent('page',{timeout:10_000});
   await shelf.getByRole('button',{name:'Activate R2',exact:true}).click();
   await (await dashboard).waitForURL('https://dash.cloudflare.com/**/r2/overview');
   assert.equal(run.bucketCreates,0);assert.equal(run.deployStarted,0);
   run.active=true;interventionCount++;
   if(variant==='activation'){
    await shelf.bringToFront();
    await shelf.evaluate(()=>window.dispatchEvent(new Event('focus')));
   }else await shelf.close();
  }
  if(variant==='permission'){
   assert.equal(run.bucketCreates,0);assert.equal(run.deployStarted,0);
   run.denied=false;interventionCount++;
   await shelf.getByRole('button',{name:'Reconnect',exact:true}).click();
  }
  if(variant==='opaque'){
   const paused=await waitFor(async()=>{const data=await status();return data.initialization?.code==='R2_STATUS_UNKNOWN'?data:null;},'bounded opaque denial');
   assert.equal(paused.state,'CONNECTED');assert.equal(run.inventoryReads,3);
   assert.equal(run.bucketCreates,0);assert.equal(run.deployStarted,0);
   run.recovered=true;interventionCount++;
   await shelf.getByRole('button',{name:'Check again',exact:true}).click();
  }
  if(variant==='multiple'){
   assert.equal(run.bucketCreates,0);assert.equal(run.deployStarted,0);
   const dialog=shelf.getByRole('dialog',{name:'Destinations',exact:true});
   await dialog.getByLabel('Authorized account').selectOption(accountId);
   await dialog.getByRole('button',{name:'Continue',exact:true}).click();
   interventionCount++;
  }
  if(guidedSave){
   const dialog=shelf.getByRole('dialog',{name:'Destinations',exact:true});
   const save=dialog.getByRole('button',{name:'Save',exact:true});
   await save.waitFor();
   assert.equal(await dialog.getByLabel('Private bucket').locator('option:checked').innerText(),run.expectedBucket);
   assert.equal(run.deployStarted,0);
   await save.click();
   interventionCount++;
  }
  await waitFor(()=>run.deployStarted===1,'virgin worker preparation',variant==='activation-closed'?45_000:12_000);
  if(!guidedSave&&!shelf.isClosed())await shelf.close();
  const submissions=[];
  let verifiedFilename=run.filename;
  if(guidedSave){
   run.held=false;release();
   const ready=await waitFor(()=>route('ready'),'native ready after guided Save');
   await waitFor(async()=>(await status()).initialization?.state==='completed','completed onboarding after guided Save');
   await shelf.close();
   submissions.push(click(ready.id,run.filename));
  }else if(recoveryCase){
   let restartingClick;
   {
    const active=await waitFor(()=>route('initial'),'acknowledged initial save action');
    if(nativeInput)visibleMenu=await pressNative(page,active.labels,variant);
    else{
     const first=click(active.id,run.filename);
     first.catch(()=>{});
     if(restartRecovery)restartingClick=first;
     else submissions.push(first);
     if(concurrent){
      const second=click(active.id,following);second.catch(()=>{});submissions.push(second);
     }
    }
   }
   run.held=false;release();
   interruptedSetup=await waitFor(async()=>{
    if(run.capabilityFailures<8)return null;
    return sw.evaluate(async accountId=>{
     const {current}=click2cloud;
     const {click2cloudOAuth:login}=await chrome.storage.local.get('click2cloudOAuth');
     if(login?.setupOutcome?.code!=='TRANSPORT_UNAVAILABLE')return null;
     const ptr=await current.readSetupOperation('initialization:'+accountId);
     const op=ptr&&await current.readSetupOperation(accountId+':'+ptr.idempotencyKey);
     const auth=await current.readSetupOperation('approval:'+accountId);
     const {product}=await current.read();
     return {approved:auth?.approved===true,setupKey:ptr?.idempotencyKey,stage:op?.stage,
      outcome:login.setupOutcome.code,failure:op?.firstFailure?.code??null,defaultSet:!!product.defaultTarget,
      failureDetails:op?.firstFailure?.diagnostic??null};
    },accountId);
   },'persisted worker-prepared with exhausted initial capability attempts',25_000);
   assert.equal(interruptedSetup.approved,true);
   assert.equal(interruptedSetup.stage,'worker-prepared');
   assert.equal(interruptedSetup.defaultSet,false);
   assert.equal(run.publications.length,0);
   assert.equal(run.capabilityFailures,8);
   assert.equal(run.deployStarted,1);
   if(process.env.REDOWN_EXPECT_NO_RECOVERY!=='1'){
    const preparing=await sw.evaluate(async()=>(await click2cloud.api.invoke({
     version:'3+1.1',method:'inspectCloudflare',params:{}
    },'gui')).data);
    assert.equal(preparing.status.state,'PREPARING');
    assert.equal(preparing.onboarding.checkpoint.stage,'worker-prepared');
    assert.equal(preparing.onboarding.recovery.latestOutcome.code,'TRANSPORT_UNAVAILABLE');
    assert(preparing.onboarding.recovery.nextRetryAt>0);
    interruptedSetup.preparingReported=true;
   }
   if(restartRecovery){
    if(workerRestart){
     const priorEpoch=await sw.evaluate(()=>click2cloud.registrar.inspect().epoch);
     const previouslyObserved=run.workerPaths.length;
     const cdp=await context.newCDPSession(page);
     await cdp.send('ServiceWorker.enable');
     await cdp.send('ServiceWorker.stopAllWorkers');
     await cdp.detach();
     // The actual alarm must wake the next worker.
     run.capabilityOffline=false;
     await waitFor(()=>run.workerPaths.slice(previouslyObserved).includes('/capabilities'),
      'the alarm to wake the stopped service worker',55_000);
     // Observe the replacement through the official API after the alarm has
     // already reached the Worker. The original Playwright handle can be stale.
     const observer=await context.newPage();
     await observer.goto(shelfURL());
     const api=(method,params={})=>observer.evaluate(input=>chrome.runtime.sendMessage(input),
      {channel:'engine',version:'3+1.1',method,params});
     const acknowledged=await waitFor(async()=>{
      const snapshot=(await api('inspectNativeACK')).data;
      if(!snapshot?.epoch||snapshot.epoch===priorEpoch||snapshot.pending||
       snapshot.acknowledgedGeneration!==snapshot.desired?.generation)return null;
      const row=snapshot.desired.rows.find(item=>item.role==='save'&&item.enabled&&
       item.target?.bucketName===bucketName&&item.target.prefix==='');
      return row?{row,epoch:snapshot.epoch,generation:snapshot.acknowledgedGeneration}:null;
     },'the replacement service-worker epoch and verified route',25_000);
     if(restartingClick)await assert.rejects(restartingClick);
     const {onboarding, status:readiness}=(await api('inspectCloudflare')).data;
     assert.equal(readiness.state,'READY');
     assert.equal(onboarding.checkpoint.stage,'complete');
     assert.equal(onboarding.checkpoint.firstFailure.code,'TRANSPORT_UNAVAILABLE');
     assert.equal(run.publications.length,0);
     const completed=await api('dispatchSave',{itemId:acknowledged.row.id,generation:acknowledged.generation,
      context:'link',source:{url:sourceOrigin+'/'+following,filename:following},idempotencyKey:'worker-restart-followup'});
     assert.equal(completed.data?.completion,'verified',JSON.stringify(completed).slice(0,350));
     const [worker]=run.workers.values(),r2=await worker.mf.getR2Bucket('STORAGE');
     const saved=await r2.get(following);
     assert(saved);
     const hash=sha(run.sources.get('/'+following));
     assert.equal(sha(await saved.arrayBuffer()),hash);
     assert.equal(await r2.get(run.filename),null);
     assert.equal(run.deployStarted,1);
     assert.equal(run.publications.length,1);
     return {mode:'simple',variant,status:'PASS',interruptedSetup,capabilityFailures:run.capabilityFailures,
      serviceWorkerStopped:true,distinctWorkerEpochs:true,originalClickVerified:false,
      followupPath:'scoped dispatchSave after observed Chrome acknowledgement',verifiedKey:following,sha256:hash,
      publicationRequests:run.publications.length,deployments:run.deployStarted};
    }else await context.close();
    if(restartingClick)await assert.rejects(restartingClick);
    if(!workerRestart)await open();
   }
   const holdMs=Number(process.env.REDOWN_VIRGIN_OUTAGE_HOLD_MS??0);
   if(holdMs)await delay(holdMs);
   run.sourceUnavailable=sourceGone;
   run.grantRevoked=grantRevoked;
   run.capabilityOffline=false;
   if(grantRevoked){
    await waitFor(async()=>(await status()).state==='DISCONNECTED','revoked authorization stops recovery',50_000);
    const result=(await Promise.all(submissions))[0];
    assert.notEqual(result.completion,'verified');
    assert.equal(run.publications.length,0);
    assert(!run.workerPaths.includes('/probe'));
    assert.equal(run.deployStarted,1);
    return {mode:'simple',variant,status:'PASS',interruptedSetup,refreshes:run.refreshes,
     finalConnection:'DISCONNECTED',publicationRequests:0,completed:false};
   }
   const ready=await waitFor(()=>route('ready'),'autonomous verified native registration',
    process.env.REDOWN_EXPECT_NO_RECOVERY==='1'?6000:125_000);
   const final=await sw.evaluate(async accountId=>{
    const {current}=click2cloud;
    const ptr=await current.readSetupOperation('initialization:'+accountId);
    const op=ptr&&await current.readSetupOperation(accountId+':'+ptr.idempotencyKey);
    return {setupKey:ptr.idempotencyKey,stage:op.stage,failure:op.firstFailure?.code??null};
   },accountId);
   assert.deepEqual(final,{setupKey:interruptedSetup.setupKey,stage:'complete',failure:'TRANSPORT_UNAVAILABLE'});
   await waitFor(async()=>(await status()).initialization?.state==='completed','settled onboarding state');
   const inspection=await sw.evaluate(async()=>(await click2cloud.api.invoke({
    version:'3+1.1',method:'inspectCloudflare',params:{}
   },'gui')).data);
   assert.equal(inspection.status.state,'READY');
   assert.equal(inspection.onboarding.checkpoint.firstFailure.code,'TRANSPORT_UNAVAILABLE');
   assert.equal(inspection.onboarding.checkpoint.firstFailure.diagnostic.attempts,8);
   assert.equal(inspection.onboarding.recovery.latestOutcome.code,'CLOUDFLARE_READY');
   assert.equal(inspection.onboarding.recovery.nextRetryAt,null);
   if(restartRecovery){
    assert.equal(run.publications.length,0,'the pre-admission click must not be replayed after process shutdown');
    verifiedFilename=following;
    submissions.push(click(ready.id,verifiedFilename));
   }
  }else if(variant==='restart'){
   await context.close();
   run.held=false;release();
   await waitFor(()=>run.workers.size===1,'the interrupted deployed Worker');
   await open();
   const active=await waitFor(()=>route('ready'),'resumed native registration after browser restart');
   submissions.push(click(active.id,run.filename));
  }else{
   const active=await waitFor(()=>route('initial'),'Cloudflare action while preparation is held');
   if(nativeInput)visibleMenu=await pressNative(page,active.labels,variant);
   else submissions.push(click(active.id,run.filename));
   if(concurrent)submissions.push(click(active.id,following));
   await delay(180);
   assert.equal(run.publications.length,0);
   run.held=false;release();
  }
  const dispatched=await Promise.all(submissions);
  if(sourceGone){
   const failed=dispatched[0];
   assert(failed&&['failed','blocked'].includes(failed.state),JSON.stringify(failed));
   assert.notEqual(failed.completion,'verified');
   assert.equal(run.publications.length,1);
   const [worker]=run.workers.values(),r2=await worker.mf.getR2Bucket('STORAGE');
   assert.equal(await r2.get(run.filename),null);
   assert.equal(run.deployStarted,1);
   return {mode:'simple',variant,status:'PASS',interruptedSetup,publicationRequests:run.publications.length,
    verified:false,code:failed.code,independentObjectFound:false};
  }
  for(const item of dispatched)assert.equal(item.completion,'verified',JSON.stringify(item).slice(0,400));
  const observed=await awaitVerified();
  if(nativeInput&&variant!=='restart')assert.deepEqual(run.nativeClicks,[firstRoute.id]);
  assert.equal(run.deployStarted,1);
  if(variant==='route-lost-ack')assert.equal(run.routeWrites,1);
  assert.equal(run.bucketCreates,guidedSave||variant==='existing'?0:1);
  assert.equal(run.subdomainCreates,guidedSave||['existing','unrelated'].includes(variant)?0:1);
  assert.equal(run.publications.length,concurrent?2:1);
  assert.equal(new Set(run.publications.map(row=>row.operationId)).size,run.publications.length);
  assert(run.publications.every(row=>row.prefix===''));
  const [worker]=run.workers.values(),r2=await worker.mf.getR2Bucket('STORAGE');
  const first=await r2.get(verifiedFilename),verifiedBytes=run.sources.get('/'+verifiedFilename);
  assert(first);assert.equal(sha(await first.arrayBuffer()),sha(verifiedBytes));
  if(restartRecovery)assert.equal(await r2.get(run.filename),null);
  if(concurrent){
   const concurrent=await r2.get(following);
   assert(concurrent);assert.equal(sha(await concurrent.arrayBuffer()),sha(run.sources.get('/'+following)));
  }
  const config=await sw.evaluate(()=>click2cloud.current.read());
  assert.deepEqual(config.product.defaultTarget,{...target,bucketName:run.expectedBucket});
  assert.equal(config.configs.simple.destinations.length,1);
  assert.equal((await sw.evaluate(()=>chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']}))).length,0);
  assert.equal(run.sidePanels,0);
  if(variant==='fresh'){
   await context.close();
   await open();
   const ready=await waitFor(()=>route('ready'),'native registration after browser restart');
   assert.equal((await click(ready.id,following)).completion,'verified');
   const second=await r2.get(following);assert(second);
   assert.equal(sha(await second.arrayBuffer()),sha(run.sources.get('/'+following)));
   assert.equal(run.bucketCreates,1);assert.equal(run.deployStarted,1);
  }
  let additionalMode,additionalKey;
  if(['nested','depth'].includes(variant)){
   const chosen={...target,prefix:'qa/QAleaf/'};
   const configured=await sw.evaluate(async({mode,chosen,root})=>{
    const {api,current}=click2cloud,{product}=await current.read();
    const change=mode==='depth'?{type:'setDepthDisplayBuckets',scopes:[{target:root,maxDepth:6}]}:
     {type:'createDestination',mode,target:chosen,label:'Narrow fixture'};
    return api.invoke({version:'3+1.1',method:'commitConfigChange',params:{changes:[change,
     {type:'setShowInChrome',show:{simple:false,nested:mode==='nested',depth:mode==='depth',flat:false}}],
     prepareModes:[mode],expectedRevision:product.revision,idempotencyKey:crypto.randomUUID()}},'gui');
   },{mode:variant,chosen,root:target});
   assert.equal(configured.data?.native?.state,'completed',JSON.stringify(configured).slice(0,280));
   const configuredRow=await sw.evaluate(({mode,prefix})=>click2cloud.registrar.inspect().desired.rows.find(row=>
    row.role==='save'&&row.enabled&&row.origin.mode===mode&&row.target?.prefix===prefix),{mode:variant,prefix:chosen.prefix});
   assert(configuredRow,'missing exact mode action after authorized virgin setup');
   assert.equal((await click(configuredRow.id,following)).completion,'verified');
   additionalKey=chosen.prefix+following;
   const second=await r2.get(additionalKey);
   assert(second);assert.equal(sha(await second.arrayBuffer()),sha(run.sources.get('/'+following)));
   assert.equal(run.deployStarted,1);additionalMode=variant;
  }
  if(variant==='reinstall'){
   await context.close();
   await open(profile+'-reinstall');
   const newShelf=await context.newPage();
   await newShelf.goto(shelfURL());
   await newShelf.getByRole('button',{name:'Connect to Cloudflare',exact:true}).click();
   const ready=await waitFor(()=>route('ready'),'second installation registration');
   await newShelf.close();
   assert.equal((await click(ready.id,following)).completion,'verified');
   assert.equal(run.bucketCreates,1);
   assert.equal(run.deployStarted,2,'the new installation needs its own signing key');
   assert.equal(run.subdomainCreates,1);
   assert.equal(run.workers.size,2);
   const secondR2=await [...run.workers.values()].at(-1).mf.getR2Bucket('STORAGE');
   const second=await secondR2.get(following);
   assert(second);assert.equal(sha(await second.arrayBuffer()),sha(run.sources.get('/'+following)));
   assert(await r2.get(run.filename),'the original deployment still reads its verified object');
  }
  assert.deepEqual(run.errors,[]);
  assert.equal(run.exchanges,['permission','reinstall'].includes(variant)?2:1);
  assert.equal(run.refreshes,variant==='expired'?1:0);
  if(variant==='unrelated')assert(run.buckets.has('customer-archive'));
  return {mode:'simple',variant,status:'PASS',initialBuckets,interventionsAfterConnect:interventionCount,welcomeDismissal:dismissed,
   bucketCreates:run.bucketCreates,subdomainCreates:run.subdomainCreates,deployments:run.deployStarted,
   ...(restartRecovery?{verifiedOperationId:observed.operationId}:{originalOperationId:observed.operationId}),
   verifiedKey:verifiedFilename,sha256:sha(verifiedBytes),
   publicationRequests:run.publications.length,visibleMenu,shelfOpened:false,
   ...(interruptedSetup?{interruptedSetup,restartedDuringOutage:restartRecovery,serviceWorkerStopped:workerRestart,
    originalClickVerified:!restartRecovery,capabilityFailures:run.capabilityFailures}:{}),
   ...(additionalMode?{additionalMode,additionalKey}:{})};
 }catch(error){
  const last=sw?await verified().catch(()=>null):null;
  const connection=sw?await status().catch(()=>null):null;
  return {mode:'simple',variant,status:'FAIL',code:error.code??error.name,message:error.message.slice(0,400),
   preparation:connection?.initialization,last,fixtureErrors:run.errors,deployStarted:run.deployStarted,workerPaths:run.workerPaths,
   ...(interruptedSetup?{interruptedSetup,capabilityFailures:run.capabilityFailures}:{})};
 }finally{
  release();
  await context?.close().catch(()=>{});
  for(const worker of run.workers.values())await worker.mf.dispose();
  await rm(profile,{recursive:true,force:true});
  if(variant==='reinstall')await rm(profile+'-reinstall',{recursive:true,force:true});
 }
}

try{
 if(virgin){
  const cases=['fresh','lost-ack','restart','activation','permission','multiple','transient','opaque',
   'concurrent','expired','unrelated','existing','public','nested','depth','reinstall'];
  const seed=Number(process.env.REDOWN_VIRGIN_SEED??281126),count=Number(process.env.REDOWN_VIRGIN_CASES??cases.length);
  const replay=process.env.REDOWN_VIRGIN_CASE;
  assert(Number.isSafeInteger(seed)&&seed>=0&&Number.isSafeInteger(count)&&count>0&&count<=100);
  const focusedCases=['capability-outage','capability-outage-restart','capability-outage-worker-restart','capability-outage-concurrent',
   'capability-outage-source-gone','capability-outage-revoked','activation-closed','public-alternative','route-lost-ack'];
  assert(!replay||[...cases,...focusedCases].includes(replay),'Unknown virgin scenario');
  const plan=replay?[replay]:Array.from({length:Math.ceil(count/cases.length)},(_,block)=>
   [...cases].sort((a,b)=>sha(seed+':'+block+':'+a).localeCompare(sha(seed+':'+block+':'+b)))).flat().slice(0,count);
  receipt.seed=seed;
  receipt.scenarioPlan=plan;
  for(const [index,variant] of plan.entries()){
   const result=await qualifyVirgin(variant);
   receipt.scenarios.push({case:index+1,...result});
   await writeFile(join(directory,'progress.ndjson'),receipt.scenarios.map(row=>JSON.stringify(row)).join('\n')+'\n');
   console.error((index+1)+'/'+plan.length+' '+variant+' '+result.status+(result.status==='FAIL'?' '+result.message:''));
  }
 }
 for(const mode of virgin?[]:modes){
  const {port}=service.address();
  let release;
  run={filename:'first-'+mode+'.txt',content:'First '+mode+' file via packaged extension\n',
   workers:new Map(),workerPaths:[],publications:[],nativeClicks:[],sidePanels:0,errors:[],deployStarted:0,held:true,hold:new Promise(resolve=>{release=resolve;})};
  const nextFile='returning-'+mode+'.txt',nextBytes='Exact returning '+mode+' request\n';
  if(established){run.sources=new Map([['/'+run.filename,run.content],['/'+nextFile,nextBytes]]);run.screenshotWrites=0;}
  let registration,establishedEvidence;
  try{
   const executablePath=process.env.C2C_CHROME_EXECUTABLE??(process.env.REDOWN_PLAYWRIGHT_CHROMIUM==='1'?chromium.executablePath():process.platform==='win32'?
     join(process.env.ProgramFiles??'C:\\Program Files','Google','Chrome','Application','chrome.exe'):'/usr/bin/chromium');
   const launch=bundle=>chromium.launchPersistentContext(join(directory,'profile-'+mode),{
    headless:!nativeInput,executablePath,ignoreDefaultArgs:['--disable-extensions'],
    viewport:nativeInput?null:{width:900,height:650},args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors',
     '--enable-unsafe-extension-debugging','--window-size=1220,900','--window-position=0,0',
     '--disable-extensions-except='+bundle,'--load-extension='+bundle,
     `--host-resolver-rules=MAP api.cloudflare.com 127.0.0.1:${port}, MAP dash.cloudflare.com 127.0.0.1:${port}, MAP *.right-click-fixture.workers.dev 127.0.0.1:${port}, MAP ${sourceHost} 127.0.0.1:${port}, MAP * ~NOTFOUND`]
   });
   context=await launch(process.env.REDOWN_ESTABLISHED_BASE_EXTENSION?resolve(process.env.REDOWN_ESTABLISHED_BASE_EXTENSION):extension);
   // The launch flags already load this unpacked extension. Issuing a
   // second CDP install while Chromium is still starting can create another
   // service-worker owner and invalidates the one-gesture experiment.
   let sw=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:12000});
   assert.equal(context.serviceWorkers().filter(worker=>worker.url()===sw.url()).length,1);
   sw.on('console',message=>{
    if(message.text().startsWith('RightClickFixtureDelivery:'))run.nativeClicks.push(message.text().slice('RightClickFixtureDelivery:'.length));
    if(message.text()==='RightClickFixtureShelfOpened')run.sidePanels++;
   });
   await sw.evaluate(async({accountId,apiToken,scopes})=>{
    await click2cloud.ready;
    chrome.contextMenus.onClicked.addListener(info=>console.log('RightClickFixtureDelivery:'+info.menuItemId));
    chrome.sidePanel.onOpened?.addListener(()=>console.log('RightClickFixtureShelfOpened'));
    await chrome.storage.local.set({click2cloudOAuth:{sessionId:'isolated-browser-session',accessToken:apiToken,
     expiresAt:Date.now()+3600000,scopes,scopeEvidence:'provider-returned',accounts:[{id:accountId,name:'Isolated fixture'}]}});
   },{accountId,apiToken,scopes:CLOUDFLARE_SCOPES});
   const page=context.pages()[0]??await context.newPage();
   await page.goto(sourceOrigin+'/');await page.getByRole('link',{name:'Fixture source'}).waitFor();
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
   assert.equal(run.workerPaths.length,0);
   const route=await sw.evaluate(({mode,target})=>{
    const {desired,acknowledgedGeneration,pending}=click2cloud.registrar.inspect();
    if(pending||acknowledgedGeneration!==desired.generation)return null;
    const row=desired.rows.find(item=>item.role==='save'&&item.origin.mode===mode&&
     item.target.bucketName===target.bucketName&&item.target.prefix===target.prefix);
    if(!row)return null;
    const labels=[row.label];let next=row;
    while((next=desired.rows.find(item=>item.id===next.parentId)))labels.unshift(next.label);
    return {id:row.id,labels,enabled:row.enabled,generation:desired.generation};
   },{mode,target});
   assert(route?.enabled,'Exact authorized native route must be actionable during preparation');
   let visibleMenu=null,submission;
   if(nativeInput)visibleMenu=await pressNative(page,route.labels,mode);
   else{
    submission=sw.evaluate(({id,url})=>click2cloud.registrar.handleClick({menuItemId:id,linkUrl:url}),{id:route.id,url:sourceOrigin+'/'+run.filename});
    void submission.catch(()=>{});
   }
   await delay(120);
   assert.equal(run.workerPaths.filter(path=>path==='/remote-save').length,0);
   release();
   if(submission)assert.equal((await submission).completion,'verified');
   const committed=await registration;
   assert.equal(committed.data?.native?.state,'completed',JSON.stringify({code:committed.code,native:committed.data?.native}));
   const observed=await waitFor(()=>sw.evaluate(async()=>(await chrome.storage.local.get('lastSave')).lastSave).then(value=>
    value?.completion==='verified'?value:null),'verified menu outcome');
   assert.equal(run.deployStarted,1);assert.equal(run.publications.length,1);
   if(nativeInput)assert.deepEqual(run.nativeClicks,[route.id]);
   const [worker]=run.workers.values(),r2=await worker.mf.getR2Bucket('STORAGE');
   const key=prefix+run.filename,object=await r2.get(key);
   assert(object);assert.equal(sha(await object.arrayBuffer()),sha(run.content));
   const published=(await r2.list()).objects.filter(item=>!item.key.includes('.click2cloud-readiness/'));
   assert.deepEqual(published.map(item=>item.key),[key]);
   if(established){
    let nativePartial;
    if(established==='provider-visibility'){
     nativePartial=await sw.evaluate(async id=>{
      const change=async visible=>{
       const {product}=await click2cloud.current.read();
       return click2cloud.api.invoke({version:'3+1.1',method:'commitConfigChange',params:{
        changes:[{type:'setProviderMenuVisibility',provider:'dropbox',visible}],expectedRevision:product.revision,
        idempotencyKey:crypto.randomUUID()}},'gui');
      };
      await change(false);
      const menus=chrome.contextMenus,create=menus.create.bind(menus),update=menus.update.bind(menus);
      menus.create=(properties,callback)=>{
       if(properties.title==='Dropbox')throw Error('Fixture: Dropbox registration rejected');
       return create(properties,callback);
      };
      menus.update=(itemId,properties,callback)=>{
       if(properties.title==='Dropbox')throw Error('Fixture: Dropbox registration rejected');
       return update(itemId,properties,callback);
      };
      const result=await change(true),native=click2cloud.registrar.inspect(),saved=await click2cloud.current.read();
      return {code:result.data?.native?.code,acknowledgedGeneration:native.acknowledgedGeneration,
       desiredGeneration:native.desired?.generation,enabledProviders:saved.product.providerVisibility,
       failedItems:native.acknowledgements.filter(ack=>ack.state!=='acknowledged').length,
       cloudflareItemStable:native.desired?.rows.some(row=>row.id===id&&row.enabled)};
     },route.id);
     assert.equal(nativePartial.code,'NATIVE_APPLY_INCOMPLETE');
     assert.equal(nativePartial.acknowledgedGeneration,null);
     assert.equal(nativePartial.failedItems,1);
     assert(nativePartial.cloudflareItemStable&&Object.values(nativePartial.enabledProviders).every(Boolean));
    }
    const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZkAAAAASUVORK5CYII=';
    const digest=createHash('sha256').update(JSON.stringify([target.accountId,target.bucketName])).digest('base64url');
    const before=await sw.evaluate(async({bucket,fault})=>{
     const key='remoteTransport:'+bucket;
     const data=await chrome.storage.local.get([key,'click2cloudOAuth']),plan=data[key];
     if(!plan?.verifiedTargets||!Object.keys(plan.verifiedTargets).length)throw Error('Missing verified starting plan');
     if(fault==='stale-proof'||fault==='oauth-refresh'){
      const login=fault==='oauth-refresh'?
       {...data.click2cloudOAuth,expiresAt:Date.now()-1000,refreshToken:'established-refresh-fixture'}:
       {...data.click2cloudOAuth,sessionId:'renewed-isolated-browser-session',
        scopes:data.click2cloudOAuth.scopes.filter(scope=>!scope.startsWith('workers-scripts.'))};
      await chrome.storage.local.set({[key]:{...plan,verifiedTargets:{'':{codeDigest:'stale-proof-from-prior-build'}}},
       click2cloudOAuth:login});
      await click2cloud.current.writeSetupOperation('approval:destination:'+bucket,null);
     }
     return {worker:plan.name,binding:plan.prefixScope,proofCount:Object.keys(plan.verifiedTargets).length};
    },{bucket:digest,fault:established});
    if(established==='restart'||established==='update'){
     const previousEpoch=await sw.evaluate(()=>click2cloud.registrar.inspect().epoch);
     await context.close();
     context=await launch(extension);
     sw=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker',{timeout:12000});
     await waitFor(()=>sw.evaluate(({id,previousEpoch})=>{
      const current=click2cloud.registrar.inspect();
      return current.epoch!==previousEpoch&&!current.pending&&current.acknowledgedGeneration===current.desired?.generation&&
       current.desired?.rows.some(row=>row.id===id&&row.enabled);
     },{id:route.id,previousEpoch}),'established Chrome menu after restart');
    }
    const observer=await context.newPage();
    await observer.goto(new URL('/extension/mirror.html',sw.url()).href);
    const shot=()=>observer.evaluate(async({target,png})=>{
     const [{createDirectScreenshotUpload},{createCloudflareOAuth},{screenshotDigest,screenshotFilename}]=await Promise.all([
      import(chrome.runtime.getURL('src/cloudflare/screenshot-direct-upload.mjs')),
      import(chrome.runtime.getURL('src/auth/cloudflare-oauth.mjs')),import(chrome.runtime.getURL('src/cloudflare/screenshot-wire.mjs'))]);
     const oauth=createCloudflareOAuth({chrome}),uploader=createDirectScreenshotUpload(oauth);
     const {sessionId}=await uploader.authority();
     await uploader.checkBucket(target,sessionId);
     const captureId=crypto.randomUUID(),outputId=captureId+'-1',key=target.prefix+screenshotFilename(captureId,outputId);
     const image=Uint8Array.from(atob(png),char=>char.charCodeAt(0)),checksum=await screenshotDigest(image);
     const result=await uploader.deliver({output:{outputId,key,target},captureId,image,byteLength:image.length,imageDigest:checksum,
      sessionId,trace:()=>{}});
     return {state:result.state,method:result.method,verification:result.verification,checksum,key,captureId};
    },{target,png});
    if(established==='capability-outage'){
     await delay(10_100);
     run.capabilityFaults=4;
    }
    const screenshot=await shot();
    assert.equal(screenshot.state,'confirmed');
    const screenshotObject=await r2.get(screenshot.key);
    assert(screenshotObject);assert.equal(sha(await screenshotObject.arrayBuffer()),sha(Buffer.from(png,'base64')));
    const [ordinary,parallel]=await Promise.all([
     sw.evaluate(({id,url})=>click2cloud.registrar.handleClick({menuItemId:id,linkUrl:url}),{id:route.id,url:sourceOrigin+'/'+nextFile}),
     shot()
    ]);
    await observer.close();
    const saved=await r2.get(prefix+nextFile),parallelObject=await r2.get(parallel.key);
    assert.equal(parallel.state,'confirmed');
    assert(parallelObject);assert.equal(sha(await parallelObject.arrayBuffer()),screenshot.checksum);
    establishedEvidence={fault:established,before,screenshot,parallelScreenshot:parallel,ordinary:{state:ordinary.state,code:ordinary.code,
     completion:ordinary.completion??null,operationId:ordinary.remoteOperationId??ordinary.operationId},
     independentNativeReadback:saved?sha(await saved.arrayBuffer()):null,capabilityFailures:run.capabilityFailures??0,
     screenshotWrites:run.screenshotWrites,deployments:run.deployStarted,refreshes:run.refreshes??0,
     ...(nativePartial?{nativePartial}:{}),
     ...(established==='update'||established==='restart'?{newRegistrarEpoch:true}:{})};
    assert.equal(ordinary.completion,'verified',ordinary.code);
    assert.equal(establishedEvidence.independentNativeReadback,sha(nextBytes));
    assert.equal(run.deployStarted,1);assert.equal(run.workers.size,1);
    assert.equal(run.screenshotWrites,2);assert.equal(run.publications.length,2);
    assert.equal(new Set(run.publications.map(item=>item.operationId)).size,2);
    if(established==='capability-outage')assert.equal(run.capabilityFailures,4);
    if(established==='oauth-refresh')assert.equal(run.refreshes,1);
   }
   const configuration=await sw.evaluate(()=>click2cloud.current.read());
   assert.deepEqual(Object.keys(configuration.configs).filter(key=>(configuration.configs[key].destinations??configuration.configs[key].scopes).length),[mode]);
   assert.equal(context.pages().filter(page=>page.url().includes('/extension/app.html')).length,0);
   assert.equal((await sw.evaluate(()=>chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']}))).length,0);
   assert.equal(run.sidePanels,0);
   assert.deepEqual(run.errors,[]);
   receipt.scenarios.push({mode,status:'PASS',browser:context.browser().version(),visibleMenu,menuGeneration:route.generation,
    actualAppliedGeneration:configuration.generation.applied,operationId:observed.operationId,key,sha256:sha(run.content),
    verifiedObjects:1,deployments:1,publicationRequests:run.publications.length,shelfOpened:false,...(establishedEvidence?{established:establishedEvidence}:{})});
  }catch(error){
   receipt.scenarios.push({mode,status:'FAIL',code:error.code??error.name,message:error.message.slice(0,300),fixtureErrors:run.errors,
    deployStarted:run.deployStarted,workerPaths:run.workerPaths,publications:run.publications,nativeClicks:run.nativeClicks,
    ...(establishedEvidence?{established:establishedEvidence}:{})});
  }finally{
   release();
   await context?.close();
   await registration?.catch(()=>{});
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
