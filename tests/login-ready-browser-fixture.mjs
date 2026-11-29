// Only fixture boundaries: Chrome callbacks, OAuth/management API and source
// network. Actual Shelf/background, API, IDB, Worker, DO and R2 code execute.
import assert from 'node:assert/strict';import {Miniflare,createFetchMock} from 'miniflare';import {build} from 'esbuild';import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';import{join}from'node:path';import{tmpdir}from'node:os';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
export async function createWorkflowFixture(){
 const code=(await build({entryPoints:['src/cloudflare/worker.mjs'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',plugins:[{name:'source-network-fixture',setup(b){b.onResolve({filter:/public-egress\.mjs$/},()=>({path:fileURLToPath(new URL('./fixtures/public-egress.mjs',import.meta.url))}));}}]})).outputFiles[0].text;
 const originSource='https://raw.githubusercontent.com';
 const sources={
  'picture.png':{type:'image/png',bytes:await readFile('tests/fixtures/images/picture.png'),context:'image'},
  'loading.mp4':{type:'video/mp4',bytes:await readFile('tests/fixtures/images/loading.mp4'),context:'video'},
  'clip.webm':{type:'video/webm',bytes:await readFile('tests/fixtures/images/clip.webm'),context:'video'},
  'ordinary.txt':{type:'text/plain',bytes:Buffer.from('Ordinary file from a signed redirect\n'),context:'link'}
 };
 const mock=createFetchMock();mock.disableNetConnect();
 for(const [filename,source] of Object.entries(sources))mock.get(originSource).intercept({path:'/'+filename})
  .reply(200,source.bytes,{headers:{'content-type':source.type,'content-length':String(source.bytes.length)}}).persist();
 mock.get(originSource).intercept({path:'/redirect?signature=controlled&filename=ordinary.txt'}).reply(302,'',{headers:{location:originSource+'/ordinary.txt'}}).persist();
 let mf,bindings,buckets,uploads,creates,remoteSaves,holdDeployment,releaseDeployment,capabilitiesUnavailable,publicRedown,probeRequests,r2Inactive,loseProbeReply,r2Unavailable;
 const receipts=[];
 async function reset(scenario){
  await mf?.dispose();mf=null;bindings=[];uploads=0;creates=0;remoteSaves=0;probeRequests=0;
  publicRedown=scenario==='public';capabilitiesUnavailable=scenario==='recovery';
  r2Inactive=scenario==='activation';loseProbeReply=scenario==='lost-probe';r2Unavailable=scenario==='r2-recovery';
  buckets=new Set(publicRedown?['redown','private-alternative']:scenario==='existing'?['redown']:[]);
  holdDeployment=['x','skip','start','concurrent','cold-save'].includes(scenario)?new Promise(ok=>{releaseDeployment=ok;}):null;
 }
 const json=(res,data,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data));};
 async function handle(req,res){const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith('/fixture-'))return false;
  try{
   if(u.pathname==='/fixture-object'){const key=u.searchParams.get('key'),b=await mf.getR2Bucket('STORAGE'),obj=await b.get(key),bytes=obj?Buffer.from(await obj.arrayBuffer()):null;json(res,{exists:!!obj,size:bytes?.length,sha256:bytes?createHash('sha256').update(bytes).digest('hex'):null,expected:bytes?.equals(sources[u.searchParams.get('filename')]?.bytes??Buffer.alloc(0)),metadata:obj?.customMetadata?.click2cloud?JSON.parse(obj.customMetadata.click2cloud):null});return true;}
   const remote=new URL(u.searchParams.get('path')),request=new Request('http://local'+u.pathname,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:req,duplex:'half'}:{})});
   if(u.pathname==='/fixture-worker'){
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
   else if(path.endsWith('/objects'))json(res,{success:true,result:{objects:[{key:'qa/leaf/sample.txt',size:8,etag:'fixture'}],delimited:[]}});
   else if([...buckets].some(name=>path.endsWith('/r2/buckets/'+name)))json(res,{success:true,result:{name:path.split('/').at(-1)}});
   else if(path.endsWith('/workers/subdomain'))json(res,{success:true,result:{subdomain:'fixture'}});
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
  const chosen=process.env.C2C_RECONSTRUCTION_CASES?.split(',')??['x','skip','start','open','absent','concurrent','ready','existing','public','activation','recovery','r2-recovery','cold-save','lost-probe'];
  for(const scenario of chosen){
   await reset(scenario);
   const profile=await mkdtemp(join(tmpdir(),'redown-welcome-'+scenario+'-'));
   let context=await launch(profile),page;
   const openShelf=async()=>{
    await install(context);
    if(scenario==='absent')await context.route('**/extension/true-remote-welcome.mjs',route=>route.fulfill({contentType:'text/javascript',body:'export const createTrueRemoteWelcome = () => () => {};'}));
    page=await context.newPage();
    await page.goto(origin+'/extension/app.html?case=workflow');
    await page.getByRole('heading',{name:'All Your Clouds. One Place.'}).waitFor();
    await page.waitForFunction(()=>bootFixture.hostReady);
   };
   try{
    await openShelf();
    const welcome=page.getByRole('dialog',{name:'Welcome to True Remote.'});
    const getNative=()=>waitFor(page,async()=>{
     const state=await click2cloud.current.read(),native=click2cloud.registrar.inspect();
     if(native.pending||!native.acknowledgedGeneration||native.acknowledgedGeneration!==native.desired?.generation||native.desired.modeRevision!==state.product.revision)return null;
     return native.desired.rows.some(row=>row.role==='save'&&row.target?.bucketName==='redown')?native.desired:null;
    },'current native acknowledgement');
    async function nativeClick(spec,filename){
     const row=spec.rows.find(item=>item.role==='save'&&item.target?.bucketName==='redown');
     const source=sources[filename],link=source.context==='link';
     const url=originSource+'/'+(link?'redirect?signature=controlled&filename=ordinary.txt':filename);
     await page.evaluate(({id,url,mediaType})=>bootFixture.nativeClick({menuItemId:id,
       ...(mediaType==='link'?{linkUrl:url}:{srcUrl:url,mediaType})},{id:1}),{id:row.id,url,mediaType:source.context});
    }
    assert.equal(uploads,0);
    await page.getByRole('button',{name:'Log in',exact:true}).click();
    if(scenario==='public'){
     const guide=page.getByRole('dialog',{name:'Manage Destinations'});
     await guide.waitFor();
     await guide.getByRole('option',{name:'redown · Public'}).waitFor({state:'attached'});
     assert.equal(await guide.getByLabel('Cloudflare bucket').inputValue(),'private-alternative');
     assert.equal(creates,0);assert.equal(uploads,0);
     await guide.getByLabel('Cloudflare bucket').selectOption('redown');
     await guide.getByText('Files in this bucket may be publicly readable.').waitFor();
     await guide.getByRole('button',{name:'Save',exact:true}).click();
     await guide.waitFor({state:'hidden'});
    }else if(scenario==='activation'){
     const activate=page.getByRole('button',{name:'Check R2 and continue'});
     await activate.waitFor();assert.equal(uploads,0);r2Inactive=false;
     await activate.click();await welcome.waitFor();
    }else if(!['absent','r2-recovery'].includes(scenario)){
     await welcome.waitFor();
     assert.equal(await page.evaluate(()=>click2cloud.current.read().then(s=>s.product.defaultTarget.prefix)), '');
     if(holdDeployment){
      assert.equal(await page.evaluate(()=>click2cloud.current.read().then(s=>s.product.cloudflare.initialized.length)),0);
      assert.equal(probeRequests,0);
     }
     if(scenario==='ready')await page.waitForFunction(()=>bootFixture.loginResponse?.data?.initialization?.state==='completed');
     const action={x:'Close',skip:'Skip',start:'Start Saving',ready:'Start Saving','cold-save':'Start Saving'}[scenario];
     if(action)await welcome.getByRole('button',{name:action,exact:true}).click();
     if(scenario==='concurrent')await welcome.evaluate(dialog=>{const [close,skip,start]=dialog.querySelectorAll('button');close.click();skip.click();start.click();});
     if(holdDeployment){
      await page.waitForFunction(()=>bootFixture.requests.includes('initializeCloudflare'));
      assert.equal(await page.evaluate(()=>bootFixture.requests.filter(method=>method==='initializeCloudflare').length),1);
      if(scenario==='cold-save'){
       await nativeClick(await getNative(),'loading.mp4');
       assert.equal(remoteSaves,0);
      }
      releaseDeployment();
     }
    }
    await page.waitForFunction(()=>bootFixture.loginResponse,{},{timeout:35000});
    if(['recovery','r2-recovery'].includes(scenario)){
     const interrupted=await page.evaluate(()=>bootFixture.loginResponse.data.initialization);
     assert.equal(interrupted.stage,scenario==='recovery'?'worker-capability':'r2-readiness');
     assert.equal(probeRequests,0);if(scenario==='r2-recovery')assert.equal(creates,0);
     assert(await page.evaluate(()=>chrome.alarms.get('cloudflare-initialization')));
     await context.close();context=await launch(profile);await openShelf();
     capabilitiesUnavailable=false;r2Unavailable=false;
     await page.evaluate(()=>bootFixture.fireAlarm('cloudflare-initialization'));
     await waitFor(page,()=>click2cloud.current.read().then(s=>s.product.cloudflare.initialized.includes('fixture-account')),'recovered authorization');
     assert(!await page.evaluate(()=>bootFixture.requests.includes('initializeCloudflare')));
    }else if(!['public','activation'].includes(scenario)){
     const response=await page.evaluate(()=>bootFixture.loginResponse);
     assert.equal(response.data.initialization.state,'completed',JSON.stringify(response.data.initialization));
    }
    if(scenario==='ready'){
     await page.waitForFunction(()=>bootFixture.responses.some(row=>row.request.method==='initializeCloudflare'));
     await page.getByRole('button',{name:'Sign out',exact:true}).click();
     await page.evaluate(()=>{bootFixture.loginResponse=null;});
     await page.locator('#login').click();
     await page.waitForFunction(()=>bootFixture.loginResponse);
     assert.equal(await welcome.count(),0);assert.equal(uploads,1);assert.equal(probeRequests,1);
    }
    if(scenario==='open')assert(await welcome.isVisible());
    if(scenario==='absent')assert.equal(await welcome.count(),0);
    const config=await page.evaluate(()=>click2cloud.current.read());
    assert.deepEqual(config.product.defaultTarget,{provider:'cloudflare',connectionId:'cloudflare:fixture-account',accountId:'fixture-account',bucketName:'redown',prefix:''});
    assert.equal(config.configs.simple.destinations.length,1);
    const spec=await getNative();
    assert.equal(spec.rows.filter(item=>item.parentId===null).length,4);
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
    const proof={scenario,status:'PASS',key:saved.receipt.key,bytes:readback.size,sha256:readback.sha256,operationId:saved.operationId,
     generation:spec.generation,bucketCreates:creates,workerDeployments:uploads,workerProbes:probeRequests,publications:remoteSaves};
    receipts.push(proof);
    if(scenario==='open')await page.screenshot({path:join(evidence,'welcome-to-true-remote.png')});
    console.log(JSON.stringify(proof));
   }catch(error){
    await writeFile(join(evidence,`workflow-${scenario}-failure.json`),JSON.stringify({error:String(error.stack),uploads,creates,remoteSaves,probeRequests},null,2));
    throw error;
   }finally{releaseDeployment?.();await context.close();await rm(profile,{recursive:true,force:true});}
  }
  results.push({gate:'first-login-welcome-and-readback',state:'PASS',operations:receipts,
   evidenceClass:'REAL_APP_BACKGROUND_IDB_WORKERD_R2_DO; FIXTURE_CHROME_OAUTH_MANAGEMENT_SOURCE; NOT_LIVE_OR_INSTALLED'});
 }

 return{handle,run,dispose:()=>mf?.dispose()};
}
