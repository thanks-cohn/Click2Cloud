// Replays identical positive and negative media sources through each revision's
// native source parser, registrar, engine, signed transport and bundled Worker.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {createFetchMock, Miniflare} from 'miniflare';
import 'fake-indexeddb/auto';

const root = fileURLToPath(new URL('../', import.meta.url));
const revisions = process.argv.slice(2);
const established=process.env.C2C_ESTABLISHED_116==='1';
const packagedRoot=process.env.C2C_REPLAY_BUILD;
const sources = {
  'picture.png': {type:'image/png', bytes:await readFile(join(root,'tests/fixtures/images/picture.png')), context:'image'},
  'loading.mp4': {type:'video/mp4', bytes:await readFile(join(root,'tests/fixtures/images/loading.mp4')), context:'video'},
  'clip.webm': {type:'video/webm', bytes:await readFile(join(root,'tests/fixtures/images/clip.webm')), context:'video'},
  'ordinary.txt': {type:'text/plain', bytes:Buffer.from('A permitted file through an ordinary redirect.\n'), context:'link'},
};
const extraMedia = process.env.C2C_REPLAY_MDN_MP4;
if (extraMedia) sources['flower.mp4'] = {type:'video/mp4', bytes:await readFile(extraMedia), context:'video'};
const referenceMedia = process.env.C2C_REPLAY_REFERENCE_MEDIA;
if (referenceMedia) {
  for (const filename of ['clip.mp4','sample.mp4','sample.webm']) {
    sources[filename] = {type:filename.endsWith('.webm')?'video/webm':'video/mp4',
      bytes:await readFile(join(referenceMedia,filename)),context:'video'};
  }
}
const sourceOrigin = 'https://raw.githubusercontent.com';
const accountId = 'replay-fixture';
const target = {provider:'cloudflare', connectionId:'cloudflare:'+accountId, accountId, bucketName:'controlled-media', prefix:'qa/leaf/'};
const sha = value => createHash('sha256').update(Buffer.from(value)).digest('hex');

async function run(revision, checkout) {
  const load = path => import(pathToFileURL(join(checkout,path)));
  const [{createChromeRegistrar},{createEngine},{createCurrentStore},{applyConfigChanges},{createRemoteTransport},
    {digest, PROTOCOL},{WORKER_MODULES},{sourceFromClick}] = await Promise.all([
    'src/chrome/registrar.mjs','src/core/engine.mjs','src/persistence/current-store.mjs','src/api/config.mjs',
    'src/cloudflare/transport.mjs','src/cloudflare/wire.mjs','src/cloudflare/deployment.mjs','right2cloud-module/src/index.mjs'
  ].map(load));
  const modules = await Promise.all(WORKER_MODULES.map(async path => [path,await readFile(join(checkout,path),'utf8')]));
  const workerDigest = await digest(modules);
  const {outputFiles} = await build({entryPoints:[join(checkout,'src/cloudflare/worker.mjs')],bundle:true,write:false,
    format:'esm',platform:'browser',plugins:[{name:'fixture-https-egress',setup(builder){
      builder.onResolve({filter:/public-egress\.mjs$/},()=>({path:join(root,'tests/fixtures/public-egress.mjs')}));
    }}]});
  const mock = createFetchMock();
  mock.disableNetConnect();
  for (const [filename, source] of Object.entries(sources)) {
    mock.get(sourceOrigin).intercept({path:'/'+filename}).reply(200,source.bytes,{headers:{
      'content-length':String(source.bytes.length),'content-type':source.type}}).persist();
  }
  mock.get(sourceOrigin).intercept({path:'/redirect?signature=fixture&filename=ordinary.txt'}).reply(302,'',{headers:{location:sourceOrigin+'/ordinary.txt'}}).persist();
  mock.get(sourceOrigin).intercept({path:'/denied.mp4'}).reply(403,'Forbidden').persist();
  const original = sources['loading.mp4'].bytes;
  mock.get(sourceOrigin).intercept({path:'/partial.mp4'}).reply(206,original.subarray(0,1000),{headers:{
    'content-type':'video/mp4','content-length':'1000','content-range':`bytes 0-999/${original.length}`}}).persist();
  mock.get(sourceOrigin).intercept({path:'/full-range.mp4'}).reply(206,original,{headers:{
    'content-type':'video/mp4','content-length':String(original.length),'content-range':`bytes 0-${original.length-1}/${original.length}`}}).persist();
  const sessionId = 'historical-media-fixture';
  const secret = 'a'.repeat(64);
  const oauth = {authority:async()=>({sessionId,accounts:[{id:accountId}]})};
  const targets=established?Array.from({length:4},(_,index)=>({
    ...target,bucketName:'established-'+(index+1)
  })):[target];
  const runtimes=new Map(),plans=new Map();
  for(const destination of targets){
    const {bucketName}=destination;
    const url='https://'+bucketName+'.fixture.workers.dev';
    const runtime=new Miniflare({modules:true,script:outputFiles[0].text,compatibilityDate:'2026-01-01',
      r2Buckets:['STORAGE'],durableObjects:{CLAIMS:{className:'RemoteClaims',useSQLite:true}},fetchMock:mock,
      bindings:{SIGNING_KEY:secret,CODE_DIGEST:workerDigest,ACCOUNT_ID:accountId,BUCKET_NAME:bucketName,PREFIX_SCOPE:''}});
    runtimes.set(new URL(url).hostname,runtime);
    plans.set(bucketName,{state:'ready',secret,protocol:PROTOCOL,accountId,bucketName,prefixScope:'',
      url,codeDigest:workerDigest,verifiedTargets:{'':{sessionId,codeDigest:workerDigest}}});
  }
  const current = createCurrentStore({dbName:'media-replay-'+revision});
  const report = {revision,workerDigest,cases:[],evidenceClass:'production registrar, signed transport, local Workerd and independent R2 readback'};
  const transport = createRemoteTransport({oauth,lookup:async destination=>plans.get(destination.bucketName),
    expectedCodeDigest:workerDigest,pollIntervalMs:10,
    fetch:(url,options)=>runtimes.get(new URL(url).hostname).dispatchFetch(url,options),
    verifyAuthority:async destination=>plans.has(destination.bucketName)});
  let engine;
  const authorize = async candidate=>({sessionId,authorizedTargets:candidate?[candidate]:[]});
  const registrar = createChromeRegistrar({chrome:{runtime:{},contextMenus:{create:(_row,callback)=>callback(),update:(_id,_patch,callback)=>callback(),remove:(_id,callback)=>callback(),removeAll:callback=>callback()}},
    dispatchOwnsAuthorization:true,dispatch:(_row,{info,generation})=>engine.save({itemId:info.menuItemId,generation,
      context:info.mediaType??'link',source:sourceFromClick(info)})});
  engine = createEngine({current,registrar,providerSetupActions:true,getAuthorization:authorize,remoteSave:transport.save});
  try {
    if(established){
      const inventories=targets.map(destination=>({target:{...destination,prefix:''},
        folders:['qa/',...Array.from({length:29},(_,index)=>'qa/target-'+String(index+1).padStart(2,'0')+'/')],
        authorized:true,workerReady:true,complete:true}));
      const offsetByMode={simple:1,nested:11,depth:21};
      const countByMode={simple:10,nested:10,depth:9};
      for(const [mode,count] of Object.entries(countByMode)){
        const state=await current.read();
        const changes=[{type:'setShowInChrome',show:{simple:mode==='simple',nested:mode==='nested',depth:mode==='depth',flat:false}}];
        const selections=inventories.flatMap(scope=>scope.folders.slice(offsetByMode[mode],offsetByMode[mode]+count)
          .map(prefix=>({...scope.target,prefix})));
        if(mode==='depth')changes.push({type:'setDepthDisplayBuckets',scopes:inventories.map(scope=>({target:scope.target,maxDepth:3}))});
        else changes.push(...selections.map(target=>({type:'createDestination',mode,target})));
        const next=applyConfigChanges(state,changes);
        await current.commitProduct({...next,expectedRevision:state.product.revision,idempotencyKey:mode,fingerprint:mode});
        const spec=await engine.compile({mode:'composite',inventory:{scopes:inventories,depthScopes:inventories}});
        assert.equal((await engine.apply(spec)).state,'completed');
        const bytes=sources['ordinary.txt'].bytes;
        for(const target of selections){
          const row=spec.rows.find(item=>item.role==='save'&&item.origin.mode===mode&&
            item.target?.bucketName===target.bucketName&&item.target.prefix===target.prefix);
          assert(row?.enabled,JSON.stringify({mode,target}));
          const result=await registrar.handleClick({menuItemId:row.id,linkUrl:sourceOrigin+'/ordinary.txt'});
          assert.equal(result.completion,'verified',JSON.stringify({mode,target,code:result.code}));
          const bucket=await runtimes.get(new URL(plans.get(target.bucketName).url).hostname).getR2Bucket('STORAGE');
          const key=target.prefix+'ordinary.txt',object=await bucket.get(key);
          assert.equal(result.receipt.key,key);
          assert.equal(result.receipt.destination.bucketName,target.bucketName);
          assert.equal(object?.size,bytes.length);
          const reopened=sha(await object.arrayBuffer());
          assert.equal(reopened,sha(bytes));
          report.cases.push({mode,bucket:target.bucketName,key,sha256:reopened,bytes:object.size,operationId:result.receipt.operationId});
        }
      }
      assert.equal(report.cases.length,116);
      assert.equal(new Set(report.cases.map(saved=>saved.operationId)).size,116);
      for(const runtime of runtimes.values()){
        const objects=(await runtime.getR2Bucket('STORAGE').then(bucket=>bucket.list())).objects;
        assert.equal(objects.length,29);
      }
      console.log(JSON.stringify(report));
      return;
    }
    const bucket = await [...runtimes.values()][0].getR2Bucket('STORAGE');
    for (const mode of ['simple','nested','depth']) {
      const state = await current.read();
      const changes = [{type:'setShowInChrome',show:{simple:mode==='simple',nested:mode==='nested',depth:mode==='depth',flat:false}}];
      if (mode==='depth') changes.push({type:'setDepthDisplayBuckets',scopes:[{target:{...target,prefix:''},maxDepth:10}]});
      else changes.push({type:'createDestination',mode,target,label:'Media files'});
      const next = applyConfigChanges(state,changes);
      await current.commitProduct({...next,expectedRevision:state.product.revision,idempotencyKey:mode,fingerprint:mode});
      const scope = {target:{...target,prefix:''},folders:['qa/','qa/leaf/'],authorized:true,workerReady:true,complete:true};
      const spec = await engine.compile({mode:'composite',inventory:{scopes:[scope],depthScopes:[scope]}});
      assert.equal((await engine.apply(spec)).state,'completed');
      const row = spec.rows.find(item=>item.role==='save'&&item.origin.mode===mode&&item.target?.prefix===target.prefix);
      assert(row?.enabled,`${revision} ${mode} route`);
      async function gesture(path,context) {
        const url = sourceOrigin+path;
        return registrar.handleClick({menuItemId:row.id,pageUrl:sourceOrigin+'/index.html',
          ...(context==='link'?{linkUrl:url}:{srcUrl:url,mediaType:context})});
      }
      for (const [filename, source] of Object.entries(sources)) {
        const path = filename==='ordinary.txt'?'/redirect?signature=fixture&filename=ordinary.txt':'/'+filename;
        const result = await gesture(path,source.context);
        assert.equal(result.completion,'verified',JSON.stringify({revision,mode,filename,code:result.code,diagnostic:result.diagnostic}));
        const receipt = result.receipt;
        const object = await bucket.get(receipt.key);
        assert.equal(receipt.key, target.prefix+filename);
        assert.equal(object?.httpMetadata?.contentType,source.type);
        assert.equal(sha(await object.arrayBuffer()),sha(source.bytes));
        const metadata = JSON.parse(object.customMetadata.click2cloud);
        assert.equal(metadata.mode,mode==='nested'?'narrow':mode);
        report.cases.push({mode,filename,result:'verified',key:receipt.key,bytes:receipt.size,sha256:sha(source.bytes),generation:spec.generation});
        await bucket.delete(receipt.key);
      }
      if (mode!=='simple') continue;
      if (process.env.C2C_REPLAY_LARGE==='1') {
        const filename='reconstruction-large.bin',size=100*1024*1024;
        const result=await gesture('/'+filename,'link');
        assert.equal(result.completion,'verified',JSON.stringify({code:result.code,diagnostic:result.diagnostic}));
        const object=await bucket.get(target.prefix+filename);
        assert.equal(object?.size,size);
        const actual=createHash('sha256'),expected=createHash('sha256'),chunk=Buffer.alloc(65536,37);
        for await (const bytes of object.body) actual.update(bytes);
        for (let offset=0;offset<size;offset+=chunk.length) expected.update(chunk);
        const sha256=actual.digest('hex');
        assert.equal(sha256,expected.digest('hex'));
        report.cases.push({mode,filename,result:'verified',key:result.receipt.key,bytes:size,sha256,generation:spec.generation});
      }
      for (const [filename, expectation] of [['denied.mp4','blocked'],['partial.mp4',revision==='working-tree'||packagedRoot?'blocked':'observe'],['full-range.mp4','verified']]) {
        const result = await gesture('/'+filename,'video');
        const object = await bucket.get(target.prefix+filename);
        if (expectation==='blocked') {
          assert.equal(result.completion,undefined);assert.equal(object,null);
          assert.equal(result.diagnostic.httpStatus,filename==='partial.mp4'?206:403);
        }
        if (expectation==='verified') { assert.equal(result.completion,'verified'); assert.equal(sha(await object.arrayBuffer()),sha(original)); }
        report.cases.push({mode,filename,result:result.completion??result.state,code:result.code,
          httpStatus:result.diagnostic?.httpStatus??null,sourceStage:result.diagnostic?.sourceStage??null,bytes:object?.size??0});
      }
    }
  } finally {
    registrar.close();
    await Promise.all([...[...runtimes.values()].map(runtime=>runtime.dispose()),current.close()]);
  }
  console.log(JSON.stringify(report));
}

if (!revisions.length) {
  const checkout=packagedRoot?resolve(packagedRoot):root;
  const buildInfo=packagedRoot?(await import(pathToFileURL(join(checkout,'src/build-info.mjs')))).BUILD_INFO:null;
  await run(buildInfo?.revision??'working-tree',checkout);
}
for (const revision of revisions) {
  const commit = execFileSync('git',['rev-parse','--verify',`${revision}^{commit}`],{cwd:root,encoding:'utf8'}).trim();
  const folder = await mkdtemp(join(tmpdir(),'redown-replay-'));
  try {
    const archive = join(folder,'source.tar');
    await writeFile(archive,execFileSync('git',['archive',commit,'src','right2cloud-module'],{cwd:root,maxBuffer:32*1024**2}));
    execFileSync('tar',['-xf',archive,'-C',folder]);
    await run(commit,resolve(folder));
  } finally { await rm(folder,{recursive:true,force:true}); }
}
