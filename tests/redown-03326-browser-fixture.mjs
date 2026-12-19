// Only fixture boundaries: Chrome callbacks, OAuth/management API and source
// network. Actual Shelf/background, API, IDB, Worker, DO and R2 code execute.
import assert from 'node:assert/strict';import {Miniflare,createFetchMock} from 'miniflare';import {build} from 'esbuild';import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';import{join,resolve}from'node:path';import{tmpdir}from'node:os';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
import {playbackSources,runPlayback} from './saved-media-browser-fixture.mjs';
import {digest} from '../src/cloudflare/wire.mjs';
import {configureBurst,createBurstPlan,createProviderBoundary,runBurst} from './native-menu-burst-fixture.mjs';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export async function createWorkflowFixture({runtimeRoot='.'}={}){
 const packagedMetadata=await readFile(resolve(runtimeRoot,'src/build-info.mjs'),'utf8');
 const backgroundAdmission=!!process.env.C2C_BOOT_NATIVE_NOTICE||packagedMetadata.includes('0.3.32.7');
 const code=(await build({entryPoints:[resolve(runtimeRoot,'src/cloudflare/worker.mjs')],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',plugins:[{name:'source-network-fixture',setup(b){b.onResolve({filter:/public-egress\.mjs$/},()=>({path:fileURLToPath(new URL('./fixtures/public-egress.mjs',import.meta.url))}));}}]})).outputFiles[0].text;
 const originSource='https://raw.githubusercontent.com';
 const sources={
  'picture.png':{type:'image/png',bytes:await readFile('tests/fixtures/images/picture.png'),context:'image'},
  'loading.mp4':{type:'video/mp4',bytes:await readFile('tests/fixtures/images/loading.mp4'),context:'video'},
  'clip.webm':{type:'video/webm',bytes:await readFile('tests/fixtures/images/clip.webm'),context:'video'},
  'ordinary.txt':{type:'text/plain',bytes:Buffer.from('Ordinary file from a signed redirect\n'),context:'link'},
  'parallel.txt':{type:'text/plain',bytes:Buffer.from('Independent save during playback preparation\n'),context:'link'},
  ...await playbackSources()
 };
 const mock=createFetchMock();mock.disableNetConnect();
 for(const [filename,source] of Object.entries(sources))mock.get(originSource).intercept({path:'/'+filename})
  .reply(200,source.bytes,{headers:{'content-type':source.type,'content-length':String(source.bytes.length)}}).persist();
 mock.get(originSource).intercept({path:'/redirect?signature=controlled&filename=ordinary.txt'}).reply(302,'',{headers:{location:originSource+'/ordinary.txt'}}).persist();
 let mf,bindings,buckets,uploads,creates,remoteSaves,holdDeployment,releaseDeployment,capabilitiesUnavailable,publicRedown,probeRequests,r2Inactive,loseProbeReply,r2Unavailable,subdomain,subdomainCreates;
 const receipts=[],playback=[],bursts=[],renameAudits=[];
 const basicBoundary=createProviderBoundary();
 let burst;
 let playbackMode,renameAudit,workerRequestCount,rangedReads,readFault,releaseRead;
 const readControl={
  set(fault){releaseRead?.();releaseRead=undefined;readFault=fault;},
  async waitForRange(count){
   const cutoff=Date.now()+15000;
   while(rangedReads<count&&Date.now()<cutoff)await new Promise(resolve=>setTimeout(resolve,25));
   assert(rangedReads>=count,'The fixture never received the expected Range request');
  }
 };
 async function readR2Object(req,res,path){
  const key=path.split('/objects/')[1].split('/').map(decodeURIComponent).join('/');
  const store=await mf.getR2Bucket('STORAGE'),object=await store.get(key);
  if(!object){json(res,{success:false},404);return;}
  if(req.headers['if-match']&&req.headers['if-match']!==object.httpEtag){json(res,{success:false},412);return;}
  const bytes=Buffer.from(await object.arrayBuffer());
  const match=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range??'');
  if(readFault==='full'||!match){res.writeHead(200,{etag:object.httpEtag,'content-length':bytes.length});res.end(bytes);return;}
  rangedReads++;
  if(readFault==='hold')await new Promise(resolve=>{releaseRead=resolve;});
  const denied={offline:503,expired:401,denied:403}[readFault];
  if(denied){json(res,{success:false},denied);return;}
  const start=Number(match[1]),last=Math.min(Number(match[2]),bytes.length-1);
  if(start>last){res.writeHead(416,{etag:object.httpEtag,'content-range':'bytes */'+bytes.length});res.end();return;}
  const body=bytes.subarray(start,last+1);
  res.writeHead(206,{etag:object.httpEtag,'content-range':`bytes ${start}-${last}/${bytes.length}`});
  res.end(readFault==='partial'?body.subarray(0,Math.max(0,body.length-3)):body);
 }
 async function listR2Objects(req,res,remote){
  const store=await mf?.getR2Bucket('STORAGE');
  if(!store){json(res,{success:true,result:{objects:[],delimited:[]}});return;}
  const prefix=remote.searchParams.get('prefix')??'',delimiter=remote.searchParams.get('delimiter')??'';
  const listing=await store.list({prefix,...(delimiter?{delimiter}:{})});
  const objects=listing.objects.map(({key,size,etag,version,uploaded})=>({key,size,etag,version,uploaded}));
  const delimited=new Set(listing.delimitedPrefixes);
  for(const folder of ['qa/','qa/leaf/'])if(delimiter&&folder.startsWith(prefix)&&folder!==prefix){
   const immediate=folder.slice(prefix.length).split('/')[0]+'/';
   delimited.add(prefix+immediate);
  }
  json(res,{success:true,result:{objects,delimited:[...delimited]}});
 }
 async function reset(scenario){
  await mf?.dispose();mf=null;bindings=[];uploads=0;creates=0;remoteSaves=0;probeRequests=0;
  burst=scenario.startsWith('burst-')?await createBurstPlan(scenario,Number(process.env.C2C_BURST_SEED??271127),Number(process.env.C2C_BURST_COUNT??10)):null;
  if(burst){
   basicBoundary.reset(burst);
   for(const item of burst.files.values()){
    if(item.provider!=='cloudflare')continue;
    const intercepted=mock.get(originSource).intercept({path:'/'+item.filename});
    if(item.fault==='deny')intercepted.reply(403,'Fixture denied source');
    else{
     const response=intercepted.reply(200,item.bytes,{headers:{'content-type':item.type,'content-length':String(item.bytes.length)}});
     if(item.fault==='hold')response.delay(1500);
    }
   }
  }
  playbackMode=scenario.startsWith('playback-')?scenario.slice('playback-'.length):null;
  renameAudit=scenario==='rename-audit';
  workerRequestCount=0;rangedReads=0;readControl.set(null);
  subdomain=scenario==='virgin-subdomain'?null:'fixture';subdomainCreates=0;
  publicRedown=scenario==='public';capabilitiesUnavailable=scenario==='recovery';
  r2Inactive=scenario==='activation';loseProbeReply=scenario==='lost-probe';r2Unavailable=['r2-recovery','notification-recovery'].includes(scenario);
  buckets=new Set(publicRedown?['redown','private-alternative']:scenario==='existing'?['redown']:[]);
  holdDeployment=['x','skip','start','escape','concurrent','cold-save'].includes(scenario)?new Promise(ok=>{releaseDeployment=ok;}):null;
 }
 const json=(res,data,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data));};
 async function handle(req,res){const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith('/fixture-'))return false;
  try{
   if(u.pathname==='/fixture-basic'){await basicBoundary.handle(req,res,u.searchParams.get('path'));return true;}
   if(u.pathname==='/fixture-object'){const key=u.searchParams.get('key'),b=await mf.getR2Bucket('STORAGE'),obj=await b.get(key),bytes=obj?Buffer.from(await obj.arrayBuffer()):null;json(res,{exists:!!obj,size:bytes?.length,sha256:bytes?sha256(bytes):null,expected:bytes?.equals(sources[u.searchParams.get('filename')]?.bytes??Buffer.alloc(0)),metadata:obj?.customMetadata?.click2cloud?JSON.parse(obj.customMetadata.click2cloud):null});return true;}
   const remote=new URL(u.searchParams.get('path')),request=new Request('http://local'+u.pathname,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:req,duplex:'half'}:{})});
   if(u.pathname==='/fixture-worker'){
    workerRequestCount++;
    if(remote.pathname==='/capabilities'&&capabilitiesUnavailable){res.writeHead(503);res.end('Fixture capability unavailable');return true;}
    if(remote.pathname==='/remote-save')remoteSaves++;
    if(remote.pathname==='/probe')probeRequests++;
    const r=await mf.dispatchFetch('https://worker.fixture.workers.dev'+remote.pathname,{method:req.method,headers:request.headers,body:await request.text()});
    if(loseProbeReply&&remote.pathname==='/probe'){
     loseProbeReply=false;await r.arrayBuffer();res.writeHead(503);res.end('Fixture lost probe response');return true;
    }
    res.writeHead(r.status,{'content-type':'application/json'});res.end(Buffer.from(await r.arrayBuffer()));return true;
   }
   const path=remote.pathname.replace('/client/v4','');
   if(path.endsWith('/r2/buckets')&&req.method==='POST'){buckets.add('redown');creates++;json(res,{success:true,result:{name:'redown'}});}
   else if(path.endsWith('/r2/buckets')){
    if(r2Unavailable)json(res,{success:false,errors:[{message:'Fixture temporary R2 outage'}]},503);
    else if(r2Inactive)json(res,{success:false,errors:[{message:'R2 is not enabled'}]},400);
    else json(res,{success:true,result:{buckets:[...buckets].map(name=>({name}))}});
   }
   else if(path.endsWith('/domains/managed'))json(res,{success:true,result:{enabled:publicRedown&&path.includes('/redown/')}});
   else if(path.endsWith('/domains/custom'))json(res,{success:true,result:{domains:[]}});
   else if((playbackMode||burst||renameAudit)&&path.includes('/r2/buckets/')&&path.includes('/objects/'))await readR2Object(req,res,path);
   else if((playbackMode||burst||renameAudit)&&path.endsWith('/objects'))await listR2Objects(req,res,remote);
   else if(path.endsWith('/objects'))json(res,{success:true,result:{objects:[{key:'qa/leaf/sample.txt',size:8,etag:'fixture'}],delimited:[]}});
   else if([...buckets].some(name=>path.endsWith('/r2/buckets/'+name)))json(res,{success:true,result:{name:path.split('/').at(-1)}});
   else if(path.endsWith('/workers/subdomain')){
    if(req.method==='PUT'){
     assert.equal(subdomain,null,'existing subdomain cannot be overwritten');
     subdomain=(await request.json()).subdomain;subdomainCreates++;
     assert.match(subdomain,/^redown-[a-z0-9]+$/);
     json(res,{success:true,result:{subdomain}});
    }else if(subdomain)json(res,{success:true,result:{subdomain}});
    else json(res,{success:false,errors:[{code:10007}]},404);
   }
   else if(path.endsWith('/settings'))json(res,{success:true,result:{bindings}});
   else if(path.endsWith('/subdomain'))json(res,{success:true,result:{enabled:true}});
   else if(req.method==='PUT'&&path.includes('/workers/scripts/')){const form=await request.formData(),meta=JSON.parse(await form.get('metadata').text());bindings=meta.bindings;uploads++;if(holdDeployment)await holdDeployment;const vars=Object.fromEntries(bindings.filter(b=>['plain_text','secret_text'].includes(b.type)).map(b=>[b.name,b.text]));await mf?.dispose();mf=new Miniflare({modules:true,script:code,compatibilityDate:'2026-01-01',r2Buckets:['STORAGE'],durableObjects:{CLAIMS:{className:'RemoteClaims',useSQLite:true}},bindings:vars,fetchMock:mock});await mf.ready;json(res,{success:true,result:{id:'fixture'}});}
   else json(res,{success:false,errors:[{code:99999}]},404);
  }catch(e){console.error('Fixture provider boundary',u.pathname,e.message);json(res,{success:false,code:'FIXTURE_BOUNDARY_FAILED'},500);}return true;
 }
 async function waitFor(page, predicate, label, timeout=20000){
  const until=Date.now()+timeout;
  while(Date.now()<until){
   const result=await page.evaluate(predicate);
   if(result)return result;
   await page.waitForTimeout(75);
  }
  throw Error('Timed out waiting for '+label);
 }
 async function run({launch,install,origin,results,evidence}){
  const nativeNotice=process.env.C2C_BOOT_NATIVE_NOTICE;
  const chosen=process.env.C2C_RECONSTRUCTION_CASES?.split(',')??['x','skip','start','open','absent','concurrent','ready','existing','public','activation','recovery','r2-recovery','cold-save','lost-probe'];
  for(const scenario of chosen){
   await reset(scenario);
   const profile=await mkdtemp(join(tmpdir(),'redown-welcome-'+scenario+'-'));
   let context=await launch(profile),page;
   const openShelf=async()=>{
    await install(context);
    if(scenario==='absent')await context.route('**/extension/true-remote-welcome.mjs',route=>route.fulfill({contentType:'text/javascript',body:'export const createTrueRemoteWelcome = () => () => {};'}));
    page=await context.newPage();
    await page.goto(origin+'/extension/app.html?case=workflow'+(burst?'&audit=native':'')+(scenario==='absent'?'&welcome=absent':''));
    await page.locator('#main .remotes-page').waitFor();
    await page.waitForFunction(()=>bootFixture.hostReady);
   };
   try{
    await openShelf();
    const runMenuBurst=async()=>{
     if(mf&&burst.mode!=='simple')await (await mf.getR2Bucket('STORAGE')).put('qa/leaf/.fixture-listing.txt','Nested folder inventory fixture');
     await configureBurst(page,burst);
     const openBackground=async()=>{
      await install(context);
      await context.route('**/tests/native-menu-burst-blank.html?*',route=>route.fulfill({
       contentType:'text/html',body:'<!doctype html><title>Native menu test host</title>'
      }));
      const background=await context.newPage();
      await background.goto(origin+'/tests/native-menu-burst-blank.html?case=workflow&audit=native');
      await background.waitForFunction(()=>bootFixture.hostReady);
      return background;
     };
     await page.close();page=await openBackground();
     const result=await runBurst({page,plan:burst,boundary:basicBoundary,remoteRequests:()=>remoteSaves,
      readCloud:async key=>(await page.request.get(origin+'/fixture-object?'+new URLSearchParams({key}))).json(),
      restart:async()=>{
       await context.close();
       context=await launch(profile);page=await openBackground();return page;
      }});
     page=result.page;const evidence={scenario,...result.evidence};bursts.push(evidence);
     console.log(JSON.stringify(evidence));
    };
    if(burst&&!burst.providers.includes('cloudflare')){await runMenuBurst();continue;}
    const welcome=page.getByRole('dialog',{name:'Welcome to True Remote.'});
    const getNative=()=>waitFor(page,async()=>{
     const state=await click2cloud.current.read(),native=click2cloud.registrar.inspect();
     if(native.pending||!native.acknowledgedGeneration||native.acknowledgedGeneration!==native.desired?.generation||native.desired.modeRevision!==state.product.revision)return null;
     return native.desired.rows.some(row=>row.role==='save'&&row.target?.bucketName==='redown')?native.desired:null;
    },'current native acknowledgement');
    async function nativeClick(spec,filename){
     const row=spec.rows.find(item=>item.role==='save'&&item.target?.bucketName==='redown');
     const source=sources[filename];
     const url=originSource+'/'+(filename==='ordinary.txt'?'redirect?signature=controlled&filename=ordinary.txt':filename);
     await page.evaluate(({id,url,mediaType})=>bootFixture.nativeClick({menuItemId:id,
       ...(mediaType==='link'?{linkUrl:url}:{srcUrl:url,mediaType})},{id:1}),{id:row.id,url,mediaType:source.context});
    }
    assert.equal(uploads,0);
    const initialization=async()=>{
     await page.waitForFunction(()=>bootFixture.loginResponse);
     return backgroundAdmission
      ?waitFor(page,()=>bootFixture.notices.at(-1),'background initialization result',35000)
      :page.evaluate(()=>bootFixture.loginResponse.data.initialization);
    };
    await page.locator('#login').click();
    let nativeNoticeProof;
    if(scenario==='notification-recovery'){
     assert(['on','off','master-off'].includes(nativeNotice));
     let terminal=await initialization();
     assert(terminal.retrying);
     for(let attempt=2;terminal.retrying&&attempt<=5;attempt++){
      await page.evaluate(()=>bootFixture.fireAlarm('cloudflare-initialization'));
      await page.waitForFunction(count=>bootFixture.notices.length>=count,attempt);
      terminal=await page.evaluate(()=>bootFixture.notices.at(-1));
     }
     assert.equal(terminal.retrying,false);
     assert.equal(uploads,0);assert.equal(probeRequests,0);assert.equal(remoteSaves,0);
     {
      const id='cloudflare-initialization',preference='aestheticVisualFeedbackV1';
      if(nativeNotice==='on')await waitFor(page,()=>bootFixture.nativeNotifications.created.includes('cloudflare-initialization'),'native notice creation');
      nativeNoticeProof=await page.evaluate(async ({id,mode,preference})=>{
       const notifications=bootFixture.nativeNotifications;
       const count=notifications.created.filter(value=>value===id).length;
       const wake=(await chrome.storage.local.get('cloudflareInitializationRetry')).cloudflareInitializationRetry;
       const alarm=await chrome.alarms.get(id);
       const clearsBefore=notifications.cleared.filter(value=>value===id).length;
       if(mode==='on')await chrome.storage.local.set({[preference]:{debugPopups:false}});
       return {mode,count,cleared:notifications.cleared.filter(value=>value===id).length-clearsBefore,
        stopped:wake?.stopped,code:wake?.stopCode,alarm:!!alarm};
      },{id,mode:nativeNotice,preference});
      assert.deepEqual(nativeNoticeProof,{mode:nativeNotice,count:nativeNotice==='on'?1:0,
       cleared:nativeNotice==='on'?1:0,stopped:true,code:terminal.code,alarm:false});
     }
     r2Unavailable=false;
     const recovered=await page.evaluate(()=>chrome.runtime.sendMessage({channel:'engine',version:'3+1.1',
      method:'initializeCloudflare',params:{resume:true,accountId:'fixture-account'}}));
     assert.equal(recovered.state,'completed',JSON.stringify(recovered));
     await waitFor(page,()=>click2cloud.current.read().then(value=>value.product.cloudflare.initialized.includes('fixture-account')),'Worker recovered through existing action');
     const configured=await page.evaluate(async()=>{
      const state=await click2cloud.current.read();
      if(state.product.defaultTarget)return {state:'completed'};
      const target={provider:'cloudflare',accountId:'fixture-account',connectionId:'cloudflare:fixture-account',bucketName:'redown',prefix:''};
      const exists=state.configs.simple.destinations.some(item=>item.target?.bucketName==='redown'&&item.target?.prefix==='');
      const changes=exists?[]:[{type:'createDestination',mode:'simple',target}];
      changes.push({type:'makeDefault',target});
      return click2cloud.api.invoke({version:'3+1.1',method:'commitConfigChange',params:{
       expectedRevision:state.product.revision,idempotencyKey:'notification-fixture-explicit-default',
       prepareModes:['simple'],changes
      }},'gui');
     });
     assert.equal(configured.state,'completed',JSON.stringify(configured));
    }else if(scenario==='public'){
     const declined=await initialization();
     assert.equal(declined.code,'INITIAL_BUCKET_PUBLIC');
     assert.equal(await page.evaluate(()=>click2cloud.current.read().then(s=>s.product.defaultTarget)),null);
     assert.equal(creates,0);assert.equal(uploads,0);
     const chosen=await page.evaluate(async()=>{
      const s=await click2cloud.current.read();
      const target={provider:'cloudflare',connectionId:'cloudflare:fixture-account',
       accountId:'fixture-account',bucketName:'redown',prefix:''};
      return click2cloud.api.invoke({version:'3+1.1',method:'commitConfigChange',params:{
       expectedRevision:s.product.revision,idempotencyKey:'explicit-public-choice',prepareModes:['simple'],changes:[
        {type:'createDestination',mode:'simple',target},{type:'makeDefault',target}]
      }},'gui');
     });
     assert.equal(chosen.state,'completed',JSON.stringify(chosen));
    }else if(scenario==='activation'){
     const declined=await initialization();
     assert.equal(declined.code,'R2_CONFIRMED_INACTIVE');
     assert.equal(creates,0);assert.equal(uploads,0);
     r2Inactive=false;
     await page.evaluate(()=>bootFixture.fireAlarm('cloudflare-initialization'));
     await welcome.waitFor();
     await waitFor(page,()=>click2cloud.current.read().then(s=>s.product.cloudflare.initialized.includes('fixture-account')),'reactivated R2 preparation');
    }else if(!['absent','r2-recovery'].includes(scenario)){
     await welcome.waitFor();
     assert.equal(await page.evaluate(()=>click2cloud.current.read().then(s=>s.product.defaultTarget.prefix)), '');
     if(holdDeployment){
      assert.equal(await page.evaluate(()=>click2cloud.current.read().then(s=>s.product.cloudflare.initialized.length)),0);
      assert.equal(probeRequests,0);
     }
     if(scenario==='ready')assert.equal((await initialization()).state,'completed');
     const action=playbackMode||burst||renameAudit?'Start Saving':{x:'Close',skip:'Skip',start:'Start Saving',ready:'Start Saving','cold-save':'Start Saving'}[scenario];
     if(action)await welcome.getByRole('button',{name:action,exact:true}).click();
     if(scenario==='escape')await page.keyboard.press('Escape');
     if(scenario==='concurrent')await welcome.evaluate(dialog=>{const [close,skip,start]=dialog.querySelectorAll('button');close.click();skip.click();start.click();});
     if(holdDeployment){
      if(backgroundAdmission){
       await page.waitForFunction(()=>bootFixture.requests.filter(method=>method==='initializeCloudflare').length===1);
       assert.equal(await page.evaluate(()=>bootFixture.loginResponse?.data?.initialization?.code),'CLOUDFLARE_PREPARING');
      }else assert.equal(await page.evaluate(()=>bootFixture.requests.filter(method=>method==='initializeCloudflare').length),0);
      if(scenario==='cold-save'){
       await nativeClick(await getNative(),'loading.mp4');
       assert.equal(remoteSaves,0);
      }
      releaseDeployment();
     }
    }
    await page.waitForFunction(()=>bootFixture.loginResponse,{},{timeout:35000});
    if(['recovery','r2-recovery'].includes(scenario)){
     const interrupted=await initialization();
     assert.equal(interrupted.stage,scenario==='recovery'?'worker-capability':'r2-readiness');
     assert.equal(probeRequests,0);if(scenario==='r2-recovery')assert.equal(creates,0);
     assert(await page.evaluate(()=>chrome.alarms.get('cloudflare-initialization')));
     await context.close();context=await launch(profile);await openShelf();
     capabilitiesUnavailable=false;r2Unavailable=false;
     await page.evaluate(()=>bootFixture.fireAlarm('cloudflare-initialization'));
     await waitFor(page,()=>click2cloud.current.read().then(s=>s.product.cloudflare.initialized.includes('fixture-account')),'recovered authorization');
     assert(!await page.evaluate(()=>bootFixture.requests.includes('initializeCloudflare')));
    }else if(!['public','activation','notification-recovery'].includes(scenario)){
     const prepared=await initialization();
     assert.equal(prepared.state,'completed',JSON.stringify(prepared));
    }
    if(scenario==='ready'){
     await page.getByRole('button',{name:'Sign out',exact:true}).click();
     await page.evaluate(()=>{bootFixture.loginResponse=null;});
     await page.locator('#login').click();
     await page.waitForFunction(()=>bootFixture.loginResponse);
     assert.equal(await welcome.count(),0);assert.equal(uploads,1);assert.equal(probeRequests,1);
    }
    if(scenario==='open')assert(await welcome.isVisible());
    if(scenario==='absent')assert.equal(await welcome.count(),0);
    if(scenario==='absent')assert.equal(await welcome.count(),0);
    const config=await page.evaluate(()=>click2cloud.current.read());
    assert.deepEqual(config.product.defaultTarget,{provider:'cloudflare',connectionId:'cloudflare:fixture-account',accountId:'fixture-account',bucketName:'redown',prefix:''});
    assert.equal(config.configs.simple.destinations.length,1);
    if(burst){await runMenuBurst();continue;}
    if(renameAudit){
     const key='qa/leaf/picture.png',newKey='qa/leaf/never-written.png';
     const store=await mf.getR2Bucket('STORAGE'),data=sources['picture.png'].bytes;
     const original=await store.put(key,data,{httpMetadata:{contentType:'image/png'}});
     await page.getByRole('button',{name:'File Explorer',exact:true}).click();
     const filePane=page.locator('#files');
     await filePane.getByText('qa',{exact:true}).dblclick();
     await filePane.getByText('leaf',{exact:true}).dblclick();
     const row=page.locator('#files [data-index]').filter({hasText:'picture.png'});
     await row.click({button:'right'});
     await page.locator('#context').getByRole('menuitem',{name:'Rename',exact:true}).click();
     const dialog=page.getByRole('dialog',{name:'Rename',exact:true});
     await dialog.getByLabel('New name').fill('never-written');
     const planKey='remoteTransport:'+await digest(['fixture-account','redown']);
     const connected=await page.evaluate(async storageKey=>{
      const retained=(await chrome.storage.local.get(storageKey))[storageKey];
      if(retained?.state!=='ready')throw Error('Fixture did not retain a ready Worker plan');
      await chrome.storage.local.remove(storageKey);
      return (await chrome.runtime.sendMessage({channel:'engine',version:'3+1.1',method:'loginStatus',params:{}})).data.state;
     },planKey);
     const before=workerRequestCount;
     await dialog.getByRole('button',{name:'Save',exact:true}).click();
     const message='This bucket has no ready file connection. Review this bucket in Remotes.';
     await dialog.getByText(message,{exact:true}).waitFor();
     const response=await page.evaluate(()=>bootFixture.responses.findLast(row=>row.request.method==='fileAction').response);
     assert.equal(connected,'CONNECTED');
     assert.equal(response.code,'WORKER_SETUP_REQUIRED');
     assert.equal(workerRequestCount-before,0);
     const after=await store.get(key);
     assert.equal(after.version,original.version);
     assert.equal(sha256(Buffer.from(await after.arrayBuffer())),sha256(data));
     assert.equal(await store.head(newKey),null);
     const proof={scenario,status:'REPRODUCED',fault:'removed exact ready plan in disposable fixture',
      connection:connected,key,issueCode:response.code,message,workerRequests:workerRequestCount-before,
      oldObjectSameVersion:true,reopenedSha256:sha256(data),newObjectExists:false};
     renameAudits.push(proof);console.log(JSON.stringify(proof));
     continue;
    }
    if(playbackMode){
     assert(['simple','nested','depth'].includes(playbackMode),'Unknown playback mode '+playbackMode);
     const prefix=playbackMode==='simple'?'':'qa/leaf/';
     if(playbackMode!=='simple'){
      await (await mf.getR2Bucket('STORAGE')).put(prefix+'.fixture-listing.txt','Nested folder inventory fixture');
      const configured=await page.evaluate(async ({mode,prefix})=>{
       const state=await click2cloud.current.read(),root=state.product.defaultTarget;
       const changes=[{type:'setShowInChrome',show:{simple:false,nested:mode==='nested',depth:mode==='depth',flat:false}}];
       if(mode==='nested'){
        const target={...root,prefix};
        const listed=await click2cloud.api.invoke({version:'3+1.1',method:'listFolders',params:{source:target}},'gui');
        if(listed.state!=='completed')throw Error('Could not establish test folder inventory '+listed.code);
        changes.push({type:'createDestination',mode:'nested',target,label:'Playback folder'});
       }
       else changes.push({type:'setDepthDisplayBuckets',scopes:[{target:root,maxDepth:5}]});
       return click2cloud.api.invoke({version:'3+1.1',method:'commitConfigChange',params:{
        changes,expectedRevision:state.product.revision,idempotencyKey:'playback-'+mode
       }},'gui');
      },{mode:playbackMode,prefix});
      assert.equal(configured.state,'completed',JSON.stringify(configured));
     }
     const playable=['pattern.mp4','pattern.webm','tone.mp3','pattern.m4v'];
     const files=playbackMode==='simple'?[...playable,'tone.wav','tone.m4a','damaged.mp4','picture.png','ordinary.txt','unsupported.ogg']:playable;
     const spec=await getNative(),row=spec.rows.find(item=>item.role==='save'&&item.origin.mode===playbackMode&&item.target?.prefix===prefix);
     assert(row?.enabled,JSON.stringify(spec.rows.map(item=>[item.label,item.origin?.mode,item.target?.prefix,item.actionKind])));
     const playbackReceipt=await runPlayback({
      page,files,mode:playbackMode,prefix,readFault:readControl.set,
      counts:()=>({rangedReads,waitForRange:readControl.waitForRange}),
      save:async filename=>{
       await nativeClick({...spec,rows:[row]},filename);
       const until=Date.now()+20000;
       while(Date.now()<until){
        const result=await page.evaluate(async key=>(await click2cloud.current.readRemoteResults())
         .find(item=>item.kind==='save'&&item.state==='verified'&&item.receipt?.key===key),prefix+filename);
        if(result)return result;
        await page.waitForTimeout(75);
       }
       throw Error('Timed out waiting for verified save '+filename);
      },
      readback:async (result,filename)=>(await page.request.get(origin+'/fixture-object?'+new URLSearchParams({key:result.receipt.key,filename}))).json(),
      replace:async key=>(await mf.getR2Bucket('STORAGE')).put(key,'controlled replacement')
     });
     assert.equal(remoteSaves,files.length+(playbackMode==='simple'?1:0));
     assert.equal(uploads,1);
     const proof={scenario,status:'PASS',generation:spec.generation,publications:remoteSaves,rangedReads,...playbackReceipt};
     playback.push(proof);console.log(JSON.stringify(proof));
     continue;
    }
    const spec=await getNative();
    if(scenario!=='notification-recovery')assert.equal(spec.rows.filter(item=>item.parentId===null).length,4);
    const filename={x:'loading.mp4',skip:'clip.webm',start:'picture.png',absent:'ordinary.txt','cold-save':'loading.mp4'}[scenario]??'picture.png';
    if(scenario!=='cold-save')await nativeClick(spec,filename);
    let saved;
    try{saved=await waitFor(page,async()=>{
      const all=await click2cloud.current.readRemoteResults();
      return all.find(item=>item.kind==='save'&&item.state==='verified')??null;
    },'verified first customer save');}
    catch(error){
     const diagnostic=await page.evaluate(async()=>({lastSave:(await chrome.storage.local.get('lastSave')).lastSave,records:await click2cloud.current.readRemoteResults()}));
     throw Error(JSON.stringify(diagnostic),{cause:error});
    }
    const readback=await (await page.request.get(origin+'/fixture-object?'+new URLSearchParams({key:saved.receipt.key,filename}))).json();
    assert(readback.expected);assert.equal(readback.size,saved.receipt.size);
    assert.equal(saved.receipt.key,filename);assert.equal(remoteSaves,1);assert.equal(uploads,1);assert.equal(probeRequests,1);
    assert.equal(creates,['public','existing'].includes(scenario)?0:1);
    if(nativeNoticeProof){
     const authorization=await page.evaluate(async()=> (await click2cloud.api.invoke({version:'3+1.1',method:'loginStatus',params:{}},'gui')).data.state);
     assert.equal(authorization,'CONNECTED');
     results.push({gate:'native-setup-notice-presentation-only',state:'PASS',...nativeNoticeProof,authorization,
      uploads,probeRequests,remoteSaves,verifiedReadback:readback.expected});
    }
    const accounting=await waitFor(page,async()=>{
      const {createHistoryStore}=await import('/src/queue/store.mjs');
      bootFixture.historyObserver??=createHistoryStore();
      const history=await bootFixture.historyObserver.page();
      if(history.total!==1||history.items[0]?.status!=='verified'||bootFixture.badgeText!=='1')return null;
      return {historyCount:history.total,operationId:history.items[0].sourceRecordId,badge:bootFixture.badgeText};
    },'one History entry and one badge increment');
    assert.equal(accounting.operationId,saved.operationId);
    assert.equal(subdomainCreates,scenario==='virgin-subdomain'?1:0);
    const welcomeResumeCalls=await page.evaluate(()=>bootFixture.requests.filter(method=>method==='initializeCloudflare').length);
    const proof={scenario,status:'PASS',accounting,subdomainCreates,welcomeResumeCalls,key:saved.receipt.key,bytes:readback.size,sha256:readback.sha256,operationId:saved.operationId,
     generation:spec.generation,bucketCreates:creates,workerDeployments:uploads,workerProbes:probeRequests,publications:remoteSaves};
    receipts.push(proof);
    if(scenario==='open')await page.screenshot({path:join(evidence,'welcome-to-true-remote.png')});
    console.log(JSON.stringify(proof));
   }catch(error){
    const view=await page?.evaluate(()=>({
     view:document.querySelector('#shell')?.dataset.view,
     current:document.querySelector('#main')?.innerText.slice(0,1600),
     requests:bootFixture.responses.slice(-16).map(({request,response})=>[request.method,response.code,response.state])
    })).catch(()=>null);
    await writeFile(join(evidence,`workflow-${scenario}-failure.json`),JSON.stringify({error:String(error.stack),uploads,creates,remoteSaves,probeRequests,view},null,2));
    throw error;
   }finally{basicBoundary.held()?.resolve();readControl.set(null);releaseDeployment?.();await context.close();await rm(profile,{recursive:true,force:true});}
  }
  const evidenceClass='REAL_APP_BACKGROUND_IDB_WORKERD_R2_DO; FIXTURE_CHROME_OAUTH_MANAGEMENT_SOURCE; NOT_LIVE_OR_INSTALLED';
  if(receipts.length)results.push({gate:'first-login-welcome-and-readback',state:'PASS',operations:receipts,evidenceClass});
  if(playback.length)results.push({gate:'saved-media-browser-playback',state:'PASS',operations:playback,evidenceClass});
  if(renameAudits.length)results.push({gate:'rename-readiness-audit',state:'REPRODUCED',operations:renameAudits,evidenceClass});
  if(bursts.length)results.push({gate:'native-menu-burst-audit',state:'PASS',operations:bursts,
   evidenceClass:'PRODUCTION_BACKGROUND_PROVIDERS_AND_DURABLE_STATE_WITH_TEST_CHROME_CALLBACKS; OS_RENDERING_NOT_TESTED'});
 }

 return{handle,run,dispose:()=>mf?.dispose()};
}
