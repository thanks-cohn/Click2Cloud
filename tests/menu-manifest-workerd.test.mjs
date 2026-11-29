import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {build} from 'esbuild';import {Miniflare,createFetchMock} from 'miniflare';
import {createProvisioner,WORKER_MODULES} from '../src/cloudflare/deployment.mjs';import {createRemoteTransport} from '../src/cloudflare/transport.mjs';import {createManifestLocations} from '../src/cloudflare/manifest-locations.mjs';import {createManifestStore} from '../src/manifest/service.mjs';import {exportMenuManifest} from '../src/manifest/export.mjs';import {createEngineApi} from '../src/api/service.mjs';import {createEngine} from '../src/core/engine.mjs';import {createChromeRegistrar} from '../src/chrome/registrar.mjs';import {productState} from '../src/api/config.mjs';import {validateModeConfig} from '../src/persistence/schema.mjs';import {digest} from '../src/cloudflare/wire.mjs';import {qaFixture,qaInventory,qaRoot} from './fixtures/menu-manifest.mjs';
// Actual canonical provisioner -> signed transport -> local workerd/R2/DO;
// management API/OAuth/source and native Chrome callbacks are explicit fixtures.
test('manifest Create Yes prepares canonical Worker and independent local R2 proof, then restored Simple/Narrow/ancestor/Depth saves retain exact keys and provenance',async()=>{
 const modules=await Promise.all(WORKER_MODULES.map(async p=>[p,await readFile(new URL('../'+p,import.meta.url),'utf8')])),codeDigest=await digest(modules);
 const code=(await build({entryPoints:['src/cloudflare/worker.mjs'],bundle:true,write:false,format:'esm',platform:'browser',plugins:[{name:'fixture-source',setup(b){b.onResolve({filter:/public-egress\.mjs$/},()=>({path:fileURLToPath(new URL('./fixtures/public-egress.mjs',import.meta.url))}));}}]})).outputFiles[0].text;
 const mock=createFetchMock();mock.disableNetConnect();mock.get('https://raw.githubusercontent.com').intercept({path:'/manifest.bin'}).reply(200,'manifest-verified-bytes',{headers:{'content-length':'23','content-type':'application/octet-stream'}}).persist();
 let mf,workerBindings,bucketExists=false,posts=0,confirmations=0,savedDraft;const planStore=new Map(),ledger=new Map(),retries=new Map();let state={product:productState(),configs:Object.fromEntries(['simple','nested','depth'].map(m=>[m,validateModeConfig(m,{})])),generation:{desired:0,applied:null}};
 const authority=async()=>({sessionId:'workerd-fixture',accounts:[{id:'qa-account'}],scopes:['workers-r2.read','workers-r2.write','workers-scripts.admin','workers-scripts.edit'],scopeEvidence:'provider-returned'});
 const request=async(path,o={})=>{
  if(path.includes('/r2/buckets')){if(o.method==='POST'){posts++;bucketExists=true;return Response.json({success:true,result:{name:'click2cloud-qa'}});}if(path.includes('/objects?'))return Response.json({success:true,result:[]});return bucketExists?Response.json({success:true,result:{name:'click2cloud-qa'}}):Response.json({success:false,errors:[{code:10006,message:'The specified bucket does not exist.'}]},{status:404});}
  if(path.endsWith('/workers/subdomain'))return Response.json({success:true,result:{subdomain:'fixture'}});
  if(path.endsWith('/settings'))return workerBindings?Response.json({success:true,result:{bindings:workerBindings}}):Response.json({success:false},{status:404});
  if(o.method==='PUT'){
   const metadata=JSON.parse(await o.body.get('metadata').text());workerBindings=metadata.bindings;
   const bindings=Object.fromEntries(metadata.bindings.filter(x=>'text'in x).map(x=>[x.name,x.text]));assert.equal(bindings.BUCKET_NAME,'click2cloud-qa');assert.equal(bindings.PREFIX_SCOPE,'');
   mf=new Miniflare({modules:true,script:code,compatibilityDate:'2026-01-01',r2Buckets:['STORAGE'],durableObjects:{CLAIMS:{className:'RemoteClaims',useSQLite:true}},bindings,fetchMock:mock});await mf.ready;return Response.json({success:true,result:{}});
  }
  if(path.endsWith('/subdomain')&&o.method==='POST')return Response.json({success:true,result:{enabled:true}});
  assert.fail('Unexpected endpoint '+path);
 };
 const oauth={authority,status:async()=>({state:'CONNECTED',accounts:[{id:'qa-account'}]}),request};
 const current={read:async()=>structuredClone(state),readSetupOperation:async k=>structuredClone(ledger.get(k)),writeSetupOperation:async(k,v)=>ledger.set(k,structuredClone(v)),findRetry:async k=>retries.get(k),setDesiredGeneration:async(value,{expectedGeneration})=>{assert.equal(expectedGeneration,state.generation.desired);state.generation.desired=value;},acknowledgeGeneration:async value=>{state.generation.applied=value;},commitProduct:async o=>{assert.equal(o.expectedRevision,state.product.revision);const receipt={before:state.product.revision,after:state.product.revision+1,fingerprint:o.fingerprint};state={...state,product:{...o.product,revision:receipt.after},configs:structuredClone(o.configs)};retries.set(o.idempotencyKey,receipt);return receipt;},reserveOperation:async()=>true};
 const provisioner=createProvisioner({request,authority,readModule:async p=>modules.find(([k])=>k===p)[1],load:async k=>structuredClone(planStore.get(k)),store:async(k,v)=>planStore.set(k,structuredClone(v))});
 const remote=createRemoteTransport({oauth,lookup:provisioner.lookup,expectedCodeDigest:codeDigest,pollIntervalMs:1,fetch:async(url,o)=>mf.dispatchFetch('https://fixture.invalid'+new URL(url).pathname,o)});
 const registrar=createChromeRegistrar({chrome:{runtime:{},contextMenus:{create:(_p,cb)=>cb(),removeAll:cb=>cb()}}});
 const engine=createEngine({current,registrar,getAuthorization:async target=>({sessionId:(await authority()).sessionId,authorizedTargets:(await remote.status(target)).state==='READY'?[target]:[]}),remoteSave:remote.save});
 const locations=createManifestLocations({oauth,current,provisioner,transport:remote}),configuration=qaFixture();for(const m of ['simple','nested'])configuration.configs[m]={...configuration.configs[m],destinations:configuration.configs[m].destinations.filter(r=>r.target.bucketName==='click2cloud-qa')};configuration.configs.depth={...configuration.configs.depth,scopes:configuration.configs.depth.scopes.slice(0,1)};
 const api=createEngineApi({current,engine,oauth,manifestLocations:locations,manifestStore:createManifestStore({load:async()=>savedDraft,save:async v=>{savedDraft=structuredClone(v);}}),getInventory:async()=>{const inv=qaInventory(configuration);return {...inv,scopes:inv.scopes.slice(0,1),depthScopes:inv.depthScopes.slice(0,1)};},authorize:async()=>true,confirm:async()=>{confirmations++;return true;}}),invoke=(method,params={})=>api.invoke({version:'3+1.1',method,params},'gui');
 try{
  const staged=await invoke('previewMenuManifest',{json:JSON.stringify(exportMenuManifest(configuration))}),checked=await invoke('inspectManifestBindings',{draftId:staged.data.id}),d=checked.data;assert.equal(d.preview.creationPlan.length,1);
  const created=await invoke('provisionMenuManifest',{draftId:d.id,previewToken:d.preview.token,expectedRevision:0,idempotencyKey:'create'});assert.equal(created.state,'completed',JSON.stringify(created));assert.equal(created.data.complete,true,JSON.stringify(created));assert.equal(posts,1);assert.equal(confirmations,1);
  const ready=created.data.draft,applied=await invoke('commitMenuManifest',{draftId:ready.id,previewToken:ready.preview.token,expectedRevision:0,idempotencyKey:'apply',partial:false});assert.equal(applied.state,'completed',JSON.stringify(applied));assert.equal(applied.data.native.state,'completed');
  const spec=engine.getEvidence().desired,bucket=await mf.getR2Bucket('STORAGE');
  const selections=[spec.rows.find(r=>r.origin.mode==='simple'&&r.target?.prefix==='C2C-QA/Simple/A/'),spec.rows.find(r=>r.origin.mode==='nested'&&r.target?.prefix==='C2C-QA/Narrow/A/'&&r.role==='save'),spec.rows.find(r=>r.origin.mode==='nested'&&r.target?.prefix==='C2C-QA/'&&r.label==='Save here'),spec.rows.find(r=>r.origin.mode==='depth'&&r.target?.prefix==='C2C-QA/Depth/L1/L2/L3/L4/L5/'&&r.role==='save')];
  for(const [i,row] of selections.entries()){
   assert(row?.enabled);const filename='restored-'+i+'.bin',out=await invoke('dispatchSave',{itemId:row.id,generation:spec.generation,context:'link',source:{url:'https://raw.githubusercontent.com/manifest.bin',filename},idempotencyKey:'save-'+i});assert.equal(out.state,'completed',JSON.stringify(out));assert.equal(out.data.completion,'verified');
   const object=await bucket.get(row.target.prefix+filename);assert(object);assert.equal(await object.text(),'manifest-verified-bytes');const metadata=JSON.parse(object.customMetadata.click2cloud);assert.equal(metadata.mode,row.origin.mode==='nested'?'narrow':row.origin.mode);assert.equal(object.customMetadata.operationId,out.data.remoteOperationId);assert.equal(out.data.receipt.key,row.target.prefix+filename);
  }
 }finally{await mf?.dispose();}
});

test('portable manifest auto-mapping requires one authorized existing bucket and complete comparisons',async()=>{
 const {createManifestLocations}=await import('../src/cloudflare/manifest-locations.mjs');
 const binding={slot:'restore',provider:'cloudflare',accountHint:'old',connectionHint:'cloudflare:old',bucketName:'photos'};
 let other='missing';
 const oauth={
  authority:async()=>({sessionId:'manifest-session',accounts:[{id:'one'},{id:'two'}]}),
  request:async(path,{expectedSession})=>{
   assert.equal(expectedSession,'manifest-session');
   if(path.includes('/one/')||other==='exists')return Response.json({success:true,result:{name:'photos'}});
   if(other==='missing')return Response.json({success:false,errors:[{code:10006,message:'Bucket not found'}]},{status:404});
   return Response.json({success:false,errors:[{code:10000}]},{status:403});
  }
 };
 const locations=createManifestLocations({oauth});
 const map=async(permitted=()=>true)=>({...await locations.resolveMapping([binding],{},permitted)});
 assert.deepEqual(await map(),{restore:{accountId:'one',connectionId:'cloudflare:one'}});
 other='exists';assert.deepEqual(await map(),{});
 other='denied';assert.deepEqual(await map(),{});
 other='missing';assert.deepEqual(await map(target=>target.accountId==='one'),{});
});
