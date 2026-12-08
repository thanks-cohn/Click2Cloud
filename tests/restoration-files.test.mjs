import test from 'node:test';import assert from 'node:assert/strict';import {build} from 'esbuild';import {Miniflare} from 'miniflare';
import {createRemoteTransport} from '../src/cloudflare/transport.mjs';import {remoteDestination,PROTOCOL} from '../src/cloudflare/wire.mjs';
import {createFileTransport} from '../src/cloudflare/file-transport.mjs';import {createClick2CloudFileApi} from '../src/explorer/index.mjs';
import {createEngineApi} from '../src/api/service.mjs';import {createVerifiedBucket} from '../src/cloudflare/inventory.mjs';
import {productState} from '../src/api/config.mjs';
const target={provider:'cloudflare',connectionId:'cloudflare:a',accountId:'a',bucketName:'bucket',prefix:'root/'};
test('actual workerd/R2 through canonical File API: folder, copy, keep-both, rename, folder move, delete, idempotence and scope',async()=>{
 const code=(await build({entryPoints:['src/cloudflare/worker.mjs'],bundle:true,write:false,format:'esm',platform:'browser'})).outputFiles[0].text;
 const mf=new Miniflare({modules:true,script:code,compatibilityDate:'2026-01-01',r2Buckets:['STORAGE'],durableObjects:{CLAIMS:{className:'RemoteClaims',useSQLite:true}},bindings:{SIGNING_KEY:'synthetic-files-only',ACCOUNT_ID:'a',BUCKET_NAME:'bucket',PREFIX_SCOPE:'root'}});
 try{
 const url=(await mf.ready).origin,bucket=await mf.getR2Bucket('STORAGE');await bucket.put('root/a.txt','abc',{customMetadata:{original:'preserved'}});await bucket.put('outside/private.txt','private');
 const oauth={status:async()=>({state:'CONNECTED',accounts:[{id:'a'}]}),authority:async()=>({sessionId:'s',accounts:[{id:'a'}]})};
 const remote=createRemoteTransport({oauth,lookup:async()=>({state:'ready',protocol:PROTOCOL,accountId:'a',bucketName:'bucket',url:'https://file.fixture.workers.dev',secret:'synthetic-files-only'}),fetch:(u,o)=>mf.dispatchFetch(url+new URL(u).pathname,o),pollIntervalMs:5});
 const send=createFileTransport({remote}),fileApi=createClick2CloudFileApi({send,http:{request:async()=>{},boundedFetch:fetch}}),records=new Map(),operations=new Set();
 const current={read:async()=>({product:productState(),configs:{simple:{destinations:[]},nested:{destinations:[]},depth:{scopes:[]}}}),reserveOperation:async id=>{if(operations.has(id))return false;operations.add(id);return true;},recordRemoteResult:async v=>records.set(v.operationId,v)};
 let authorized=true,confirmed=true;const api=createEngineApi({engine:{},current,oauth,fileApi,authorize:async()=>authorized,confirm:async()=>confirmed});
 const call=async(action,p={})=>api.invoke({version:'3+1.1',method:'fileAction',params:{action,source:target,idempotencyKey:crypto.randomUUID(),...p}},'gui');
 let r=await call('mkdir',{name:'dest'});assert.equal(r.state,'completed',JSON.stringify(r));assert(await bucket.head('root/dest/.redown'));
 const old=await bucket.head('root/dest/.redown');
 assert.equal((await call('mkdir',{name:'dest'})).data.data.code,'FOLDER_ALREADY_EXISTS');
 await bucket.put('root/Projects','existing file');
 await bucket.put('root/Projects (1)/unrelated.txt','existing prefix');
 const allocation={name:'Projects',conflict:'numbered'};
 const allocations=await Promise.all([call('mkdir',allocation),call('mkdir',allocation)]);
 assert.deepEqual(allocations.map(row=>row.data?.data?.targetPrefix).sort(),['root/Projects (2)/','root/Projects (3)/']);
 for(const row of allocations){
  const result=row.data.data;
  assert.equal(result.code,'FOLDER_VERIFIED');
  const marker=await bucket.get(result.targetPrefix+'.redown');
  assert.equal((await marker.arrayBuffer()).byteLength,0);
  assert.equal(marker.customMetadata.folder,'true');
  assert.equal(marker.customMetadata.operationId,result.operationId);
 }
 assert.equal((await bucket.head('root/dest/.redown')).version,old.version);
 assert.equal(await (await bucket.get('root/Projects')).text(),'existing file');
 assert.equal(await (await bucket.get('root/Projects (1)/unrelated.txt')).text(),'existing prefix');
 assert.equal((await call('mkdir',{name:'.redown',conflict:'numbered'})).code,'FILENAME_INVALID');
 assert.equal((await call('mkdir',{name:'CON',conflict:'numbered'})).code,'FILENAME_INVALID');

 r=await call('copy',{entry:{key:'root/a.txt',folder:false},destination:{...target,prefix:'root/dest/'}});assert.equal(r.state,'completed',JSON.stringify(r));assert.equal(await (await bucket.get('root/dest/a.txt')).text(),'abc');assert.equal((await bucket.head('root/dest/a.txt')).customMetadata.original,'preserved');
 r=await call('copy',{entry:{key:'root/a.txt',folder:false},destination:{...target,prefix:'root/dest/'}});assert.equal(r.state,'completed',JSON.stringify(r));assert.equal((await bucket.list({prefix:'root/dest/a'})).objects.length,2);
 r=await call('copy',{entry:{key:'root/a.txt',folder:false},destination:{...target,prefix:'root/dest/'},conflict:'replace'});assert.equal(r.state,'completed',JSON.stringify(r));assert.equal(await (await bucket.get('root/dest/a.txt')).text(),'abc');
 r=await call('rename',{entry:{key:'root/dest/a.txt',folder:false},name:'b.txt',source:{...target,prefix:'root/dest/'}});assert.equal(r.state,'completed',JSON.stringify(r));assert.equal(await bucket.head('root/dest/a.txt'),null);assert.equal(await (await bucket.get('root/dest/b.txt')).text(),'abc');
 r=await call('move',{entry:{key:'root/dest/',folder:true},destination:{...target,prefix:'root/moved/'}});assert.equal(r.state,'completed',JSON.stringify(r));assert.equal((await bucket.list({prefix:'root/dest/'})).objects.length,0);assert.equal(await (await bucket.get('root/moved/dest/b.txt')).text(),'abc');
 r=await call('delete',{entry:{key:'root/moved/',folder:true}});assert.equal(r.state,'completed',JSON.stringify(r));assert.equal((await bucket.list({prefix:'root/moved/'})).objects.length,0);
 assert.equal((await call('copy',{entry:{key:'outside/private.txt',folder:false},destination:target})).code,'SOURCE_SCOPE_MISMATCH');
 confirmed=false;assert.equal((await call('delete',{entry:{key:'root/a.txt',folder:false}})).code,'CONFIRMATION_REQUIRED');confirmed=true;authorized=false;assert.equal((await call('delete',{entry:{key:'root/a.txt',folder:false}})).code,'PERMISSION_DENIED');authorized=true;
 const idempotencyKey='same-delete',params={entry:{key:'root/a.txt',folder:false},idempotencyKey};assert.equal((await call('delete',params)).state,'completed');assert.equal((await call('delete',params)).code,'FILE_RETRY_REQUIRES_INSPECTION');assert.equal(await (await bucket.get('outside/private.txt')).text(),'private');
 const forbidden={operationId:crypto.randomUUID(),action:'mkdir',sourcePrefix:'',destinationPrefix:'',name:'escape',conflict:'keep',destination:remoteDestination(target)};assert.equal((await remote.files({target,intent:forbidden})).code,'FILE_SCOPE_MISMATCH');assert.equal(await bucket.head('escape/.redown'),null);
 }finally{await mf.dispose();}
});

test('cross-bucket copy and folder move stream through independently bound R2 stores',async()=>{
 const code=(await build({entryPoints:['src/cloudflare/worker.mjs'],bundle:true,write:false,format:'esm',platform:'browser'})).outputFiles[0].text;
 const mf=new Miniflare({modules:true,script:code,compatibilityDate:'2026-01-01',r2Buckets:['STORAGE','SOURCE_STORAGE'],
  durableObjects:{CLAIMS:{className:'RemoteClaims',useSQLite:true}},bindings:{
   SIGNING_KEY:'synthetic-cross-bucket-only',ACCOUNT_ID:'a',BUCKET_NAME:'archive',PREFIX_SCOPE:'',SOURCE_BUCKET_NAME:'bucket',CODE_DIGEST:'test-build'}});
 try{
  await mf.ready;
  const src=await mf.getR2Bucket('SOURCE_STORAGE'),dst=await mf.getR2Bucket('STORAGE');
  const destination={...target,bucketName:'archive',prefix:'receiving/'};
  await src.put('root/source.txt','cross-bucket bytes',{customMetadata:{original:'preserved'}});
  await src.put('root/dir/.redown','');await src.put('root/dir/nested/a.txt','nested');
  await dst.put('receiving/source.txt','old object');
  const approved=[];
  const oauth={status:async()=>({state:'CONNECTED',accounts:[{id:'a'}]}),authority:async()=>({sessionId:'s',accounts:[{id:'a'}]})};
  const remote=createRemoteTransport({oauth,expectedCodeDigest:'test-build',pollIntervalMs:5,
   lookup:async(t,sourceBucket)=>t.bucketName==='archive'&&sourceBucket==='bucket'?{state:'ready',protocol:PROTOCOL,
    accountId:'a',bucketName:'archive',sourceBucket,codeDigest:'test-build',url:'https://pair.fixture.workers.dev',secret:'synthetic-cross-bucket-only'}:null,
   verifyAuthority:async t=>{approved.push(t.bucketName);return true;},fetch:(url,options)=>mf.dispatchFetch(url,options)});
  const fileApi=createClick2CloudFileApi({send:createFileTransport({remote}),http:{request:async()=>assert.fail('no browser bytes'),boundedFetch:fetch}});
  const api=createEngineApi({engine:{},current:{reserveOperation:async()=>true,read:async()=>assert.fail('No menu configuration needed')},
   fileApi,oauth,authorize:async()=>true,confirm:async()=>true});
  const call=(action,entry,extra={})=>api.invoke({version:'3+1.1',method:'fileAction',params:{action,entry,source:target,destination,
   idempotencyKey:crypto.randomUUID(),...extra}},'gui');
  const result=await call('copy',{key:'root/source.txt',folder:false});assert.equal(result.state,'completed',JSON.stringify(result));
  const key=result.data.data.receipt.key;
  assert.equal(await (await dst.get(key)).text(),'cross-bucket bytes');
  assert.equal(await (await dst.head(key)).customMetadata.original,'preserved');
  assert.equal(await (await dst.get('receiving/source.txt')).text(),'old object');
  assert(await src.head('root/source.txt'));
  const moved=await call('move',{key:'root/dir/',folder:true});assert.equal(moved.state,'completed',JSON.stringify(moved));
  assert.equal(await (await dst.get('receiving/dir/nested/a.txt')).text(),'nested');
  assert(await dst.head('receiving/dir/.redown'));assert.equal((await src.list({prefix:'root/dir/'})).objects.length,0);
  assert.deepEqual(new Set(approved),new Set(['archive','bucket']));
  const wrong=await call('copy',{key:'root/source.txt',folder:false},{destination:{...destination,bucketName:'unbound'}});
  assert.equal(wrong.code,'WORKER_SETUP_REQUIRED');
  const anonymous=await mf.dispatchFetch('https://pair.fixture.workers.dev/files',{method:'POST',body:'{}'});
  assert.equal(anonymous.status,403);
 }finally{await mf.dispose();}
});

test('Create Bucket reads back the exact authorized name after a lost reply and does not replay POST',async()=>{
 const calls=[];let exists=false;
 const oauth={authority:async()=>({accounts:[{id:'a'}],scopes:['workers-r2.write']}),
  request:async(path,options={})=>{
   const method=options.method??'GET';calls.push([method,path]);
   if(method==='POST'){assert.deepEqual(JSON.parse(options.body),{name:'new-bucket'});exists=true;throw Error('reply lost');}
   return exists?Response.json({success:true,result:{name:'new-bucket'}}):Response.json({success:false},{status:404});
  }};
 assert.equal((await createVerifiedBucket(oauth,{accountId:'a',name:'new-bucket'})).code,'BUCKET_VERIFIED');
 assert.equal((await createVerifiedBucket(oauth,{accountId:'a',name:'new-bucket'})).code,'BUCKET_ALREADY_EXISTS');
 assert.deepEqual(calls,[['GET','/accounts/a/r2/buckets/new-bucket'],['POST','/accounts/a/r2/buckets'],
  ['GET','/accounts/a/r2/buckets/new-bucket'],['GET','/accounts/a/r2/buckets/new-bucket']]);
 await assert.rejects(createVerifiedBucket(oauth,{accountId:'wrong',name:'new-bucket'}),{code:'INSUFFICIENT_SCOPE'});
});

test('Make Default leaves the existing destination untouched if exact readiness is denied',async()=>{
 const next={...target,prefix:'new/'};
 const current={read:async()=>({product:productState({defaultTarget:target}),
  configs:{simple:{destinations:[]},nested:{destinations:[]},depth:{scopes:[]}}}),
  findRetry:async()=>null,commitProduct:async()=>assert.fail('default must not be committed')};
 const api=createEngineApi({engine:{},current,authorize:async()=>true,confirm:async()=>true,
  getInventory:async()=>({scopes:[{target,authorized:true,folders:['new/']}]}),
  prepareFileWorker:async selected=>{assert.deepEqual(selected,next);throw Object.assign(Error(),{code:'INSUFFICIENT_SCOPE'});}});
 const reply=await api.invoke({version:'3+1.1',method:'commitConfigChange',params:{
  changes:[{type:'makeDefault',target:next}],expectedRevision:0,idempotencyKey:'change-default'}},'gui');
 assert.equal(reply.code,'INSUFFICIENT_SCOPE');
 assert.deepEqual((await current.read()).product.defaultTarget,target);
});

test('local files and nested folder uploads use production signed commits and independently preserve R2 inventory and bytes',async()=>{
 const {createHash}=await import('node:crypto');
 const {localUploadKey,planLocalUpload}=await import('../src/chrome/local-upload-plan.mjs');
 const code=(await build({entryPoints:['src/cloudflare/worker.mjs'],bundle:true,write:false,format:'esm',platform:'browser'})).outputFiles[0].text;
 const secret='synthetic-local-uploads-only';
 const mf=new Miniflare({modules:true,script:code,compatibilityDate:'2026-01-01',r2Buckets:['STORAGE'],
  durableObjects:{CLAIMS:{className:'RemoteClaims',useSQLite:true}},
  bindings:{SIGNING_KEY:secret,ACCOUNT_ID:'a',BUCKET_NAME:'bucket',PREFIX_SCOPE:'root'}});
 try{
  const url=(await mf.ready).origin,bucket=await mf.getR2Bucket('STORAGE');
  const destination={...target,prefix:'root/Chosen target/'};
  const oauth={authority:async()=>({sessionId:'upload-session',accounts:[{id:'a'}]})};
  let putCount=0,interruptCommit=false,raceKey;
  const remote=createRemoteTransport({oauth,lookup:async()=>({state:'ready',protocol:PROTOCOL,accountId:'a',bucketName:'bucket',
   url:'https://uploads.fixture.workers.dev',secret}),fetch:(u,o)=>mf.dispatchFetch(url+new URL(u).pathname,o),pollIntervalMs:5});
  const execute=createFileTransport({remote});
  oauth.request=async(path,options={})=>{
   const request=new URL(path,'https://r2.fixture.invalid'), encoded=request.pathname.split('/objects/')[1];
   if(options.method==='PUT'){
    assert(options.body instanceof File);
    putCount++;await bucket.put(decodeURIComponent(encoded),await options.body.arrayBuffer());return Response.json({success:true});
   }
   if(encoded){
    const object=await bucket.get(decodeURIComponent(encoded));
    return new Response(object?.body,{status:object?200:404});
   }
   const {objects}=await bucket.list({prefix:request.searchParams.get('prefix')??''});
   return Response.json({success:true,result:{objects}});
  };
  const api=createClick2CloudFileApi({send:async(...args)=>{
   if(raceKey){await bucket.put(raceKey,'external writer');raceKey=null;}
   const result=await execute(...args);
   if(interruptCommit)throw Error('Fixture dropped final response after remote commit');
   return result;
  },http:{boundedFetch:fetch,request:oauth.request}});
  function file(name,bytes,relative){
   return Object.defineProperty(new File([bytes],name),'webkitRelativePath',{value:relative});
  }
  const bytes=new Uint8Array(2*1024*1024);for(let i=0;i<bytes.length;i++)bytes[i]=i%251;
  const files=[file('readme.txt','fixture file',''),file('empty.txt','','旅行/empty.txt'),
   file('file.bin',bytes,'旅行/A/file.bin'),file('file.bin','distinct','旅行/B/file.bin')];
  await planLocalUpload({source:destination,files:files.slice(1),mode:'folder'});
  const expected=new Map([['root/Chosen target/readme.txt',Buffer.from('fixture file')],
   ['root/Chosen target/旅行/empty.txt',Buffer.alloc(0)],['root/Chosen target/旅行/A/file.bin',Buffer.from(bytes)],
   ['root/Chosen target/旅行/B/file.bin',Buffer.from('distinct')]]);
  let index=0;
  for(const [key] of expected){
   const item=files[index++],mode=item.webkitRelativePath?'folder':'files';
   assert.equal(localUploadKey(destination,item,item.webkitRelativePath||item.name,mode),key);
   const operationId=crypto.randomUUID(),result=await api.run('upload',{source:destination,file:item,key,
    stagingPrefix:'root/.redown-beta-uploads/',conflict:mode==='folder'?'skip':'keep'},{operationId});
   assert.equal(result.state,'completed',JSON.stringify(result));
   assert.equal(result.data.receipt.operationId,operationId);
   assert.equal(result.data.receipt.key,key);
  }
  assert.equal((await api.run('upload',{source:destination,file:files[2],key:'root/Chosen target/旅行/A/file.bin',
   stagingPrefix:'root/.redown-beta-uploads/',conflict:'skip'})).state,'partial');
  assert.equal(putCount,4);
  interruptCommit=true;
  const operationId=crypto.randomUUID(),key='root/Chosen target/recovered.txt',original=file('recovered.txt','recovered','');
  const interrupted=await api.run('upload',{source:destination,file:original,key,stagingPrefix:'root/.redown-beta-uploads/'},{operationId});
  assert.equal(interrupted.state,'uncertain');
  const observed=await remote.inspectOperation(target,operationId);
  assert.equal(observed.receipt.key,key);
  assert.equal(observed.receipt.operationId,operationId);
  expected.set(key,Buffer.from('recovered'));
  assert.equal(putCount,5);
  assert.deepEqual((await bucket.list()).objects.map(object=>object.key).sort(),[...expected.keys()].sort());
  for(const [key,wanted] of expected)assert.deepEqual(Buffer.from(await (await bucket.get(key)).arrayBuffer()),wanted);

  interruptCommit=false;
  const parent=destination.prefix+'旅行/A/',requested=parent+'report.txt';
  await bucket.put(requested,'original');await bucket.put(parent+'report (1).txt','previous copy');
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
  for(let index=2;index<5;index++){
   const final=parent+`report (${index}).txt`,operationId=crypto.randomUUID(),content='fresh copy '+index;
   let allocated;
   const result=await api.run('upload',{source:destination,file:file('report.txt',content),key:requested,
    stagingPrefix:'root/.redown-beta-uploads/',conflict:'numbered',recordAllocation:async key=>{allocated=key;}},{operationId});
   assert.equal(result.state,'completed',JSON.stringify(result));
   assert.equal(allocated,final);
   assert.equal(result.data.receipt.key,final);
   assert.equal(result.data.receipt.operationId,operationId);
   assert.equal(digest(Buffer.from(await (await bucket.get(final)).arrayBuffer())),digest(content));
  }
  assert.equal(await (await bucket.get(requested)).text(),'original');
  assert.equal(await (await bucket.get(parent+'report (1).txt')).text(),'previous copy');
  const occupied=parent+'report (5).txt';raceKey=occupied;
  const raced=await api.run('upload',{source:destination,file:file('report.txt','must not overwrite'),key:requested,
   stagingPrefix:'root/.redown-beta-uploads/',conflict:'numbered',recordAllocation:async key=>assert.equal(key,occupied)});
  assert.equal(raced.state,'partial',JSON.stringify(raced));
  assert.equal(await (await bucket.get(occupied)).text(),'external writer');
  assert.equal(await bucket.get(parent+'report (6).txt'),null);
  const resumed=await api.run('upload',{source:destination,file:file('report.txt','retry'),key:requested,
   stagingPrefix:'root/.redown-beta-uploads/',conflict:'numbered',allocatedKey:occupied,
   recordAllocation:async()=>assert.fail('A retry cannot allocate another name')});
  assert.equal(resumed.state,'partial');
  assert.equal(await bucket.get(parent+'report (6).txt'),null);

  await import('fake-indexeddb/auto');
  const {createCurrentStore}=await import('../src/persistence/current-store.mjs');
  const {createLocalUploadService,uploadReadScopes}=await import('../src/chrome/local-upload-service.mjs');
  const current=createCurrentStore({dbName:'numbered-uploads'});
  oauth.authority=async()=>({sessionId:'upload-session',accounts:[{id:'a'}],scopes:uploadReadScopes});
  const service=createLocalUploadService({assertConnected:()=>{},oauth,remote,current,
   runFileUpload:(input,options)=>service.run(input,options),executeFileMessage:execute});
  try{
   const local=file('report.txt','original customer bytes','旅行/A/report.txt');
   const item={relativePath:local.webkitRelativePath,key:requested,name:local.name,size:local.size};
   const ticket=crypto.randomUUID(),batchId=crypto.randomUUID();
   const batch={id:batchId,target:destination,sessionId:'upload-session',stagingPrefix:'root/.redown-beta-uploads/'};
   const result=await service.dispatchStored({staged:{file:local,lastModified:local.lastModified,...item},
    item,ticket,batchId,index:0,mode:'folder'},batch,new AbortController());
   assert.equal(result.state,'completed',JSON.stringify(result));
   const saved=await current.readRemoteResult(ticket);
   assert.equal(saved.localUpload.key,requested);
   assert.equal(saved.localUpload.allocatedKey,parent+'report (6).txt');
   assert.equal(result.receipt.key,saved.localUpload.allocatedKey);
   assert.equal(digest(Buffer.from(await (await bucket.get(result.receipt.key)).arrayBuffer())),digest('original customer bytes'));
  }finally{await current.close();}
 }finally{await mf.dispose();}
});
