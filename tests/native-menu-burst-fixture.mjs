// External HTTP and Chrome observation fixtures. The background, provider
// adapters, registrar, R2 Worker and durable stores remain production code.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {dropboxHash} from '../src/basic/providers/index.js';

export const burstProviders = ['google','onedrive','dropbox','cloudflare'];
const providerMenu = {google:'google-drive',onedrive:'onedrive',dropbox:'dropbox',cloudflare:'cloudflare'};
const sourceOrigin = 'https://raw.githubusercontent.com';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const root = 'burst-root';
const account = provider => 'burst-'+provider;
const json = (res, value, status=200, headers={}) => {
 res.writeHead(status,{'content-type':'application/json',...headers});res.end(JSON.stringify(value));
};
const body = async req => {
 const chunks = [];
 for await (const chunk of req) chunks.push(chunk);
 return Buffer.concat(chunks);
};

export async function createBurstPlan(scenario, seed, count) {
 assert(Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff,'C2C_BURST_SEED must be a uint32');
 assert([10,25,50].includes(count),'C2C_BURST_COUNT must be 10, 25, or 50');
 const audit = /^burst-(google|onedrive|dropbox|cloudflare|mixed)(?:-(simple|nested|depth))?$/.exec(scenario);
 assert(audit,'Unrecognized native burst scenario: '+scenario);
 const [,selection,mode='simple'] = audit;
 const providers=selection==='mixed'?burstProviders:[selection];
 const png=await readFile('tests/fixtures/images/picture.png');
 const mp4=await readFile('tests/fixtures/saved-media/pattern.mp4');
 let next=seed;
 const number=()=>{next=(Math.imul(next,1664525)+1013904223)>>>0;return next;};
 const order=[...providers].map(provider=>({provider,value:number()})).sort((a,b)=>a.value-b.value).map(item=>item.provider);
 const files=new Map();
 for(let i=0;i<count;i++){
  const provider=order[i%order.length], variant=number()%3;
  const [ext,type,context]=[['png','image/png','image'],['txt','text/plain','link'],['mp4','video/mp4','video']][variant];
  const filename=`burst-${seed}-${String(i).padStart(2,'0')}.${ext}`;
  const bytes=variant===0?png:variant===2?mp4:Buffer.from('Seed '+seed+' case '+i+'\n');
  files.set(filename,{filename,provider,type,context,bytes,sha256:digest(bytes),fault:i===2?'deny':i===1?'hold':null});
 }
 return {scenario,seed,count,mode,providers,files};
}

export function createProviderBoundary() {
 let plan, objectSequence=0, grants, objects, sessions, held;
 function reset(next) {
  held?.resolve();
  plan=next;grants=0;objectSequence=0;objects=new Map();sessions=new Map();held=null;
 }
 function publish(session, extra={}) {
  assert(!session.published,'Duplicate provider publication');
  session.published=true;
  const value={...session,...extra};
  objects.set(value.id,value);
  return value;
 }
 function session(provider, filename, prefix='') {
  const id=prefix+provider+'-'+(++objectSequence);
  const value={id,filename,provider,bytes:null};
  sessions.set(id,value);
  return value;
 }
 async function handle(req,res,path) {
  const remote=new URL(path), pathname=remote.pathname, method=req.method;
  const content=()=>body(req);
  if(remote.origin===sourceOrigin){
   const item=plan.files.get(pathname.slice(1));
   assert(item,'Unexpected test source');
   if(item.fault==='deny'){res.writeHead(403);res.end('Boundary denied');return;}
   if(item.fault==='hold'){
    let resolve;
    const gate=new Promise(done=>{resolve=done;});
    held={filename:item.filename,resolve};
    await gate;
   }
   res.writeHead(200,{'content-type':item.type,'content-length':item.bytes.length});res.end(item.bytes);return;
  }
  if(pathname.endsWith('/token')){
   grants++;
   const provider=remote.hostname.includes('dropbox')?'dropbox':'onedrive';
   json(res,{access_token:'fixture-'+provider,refresh_token:'fixture-refresh-'+provider,expires_in:3600,
    scope:provider==='dropbox'?'account_info.read files.metadata.read files.content.write':'Files.ReadWrite User.Read offline_access'});return;
  }
  if(pathname==='/drive/v3/about'){json(res,{user:{permissionId:account('google')}});return;}
  if(pathname==='/v1.0/me'){json(res,{id:account('onedrive')});return;}
  if(pathname==='/v1.0/me/drive/root'){json(res,{id:root});return;}
  if(pathname==='/2/users/get_current_account'){json(res,{account_id:account('dropbox'),root_info:{home_namespace_id:'100'}});return;}
  if(pathname==='/2/files/list_folder'){json(res,{entries:[],has_more:false});return;}
  if(pathname==='/upload/drive/v3/files'&&method==='POST'){
   const {name}=JSON.parse(await content()), value=session('google',name);
   json(res,{},200,{location:`https://www.googleapis.com/upload/drive/v3/files?upload_id=${value.id}`});return;
  }
  if(pathname==='/upload/drive/v3/files'&&method==='PUT'){
   const value=sessions.get(remote.searchParams.get('upload_id'));
   value.bytes=await content();publish(value);
   json(res,{id:value.id});return;
  }
  if(pathname.startsWith('/drive/v3/files/')){
   const value=objects.get(decodeURIComponent(pathname.split('/').at(-1)));
   assert(value);
   json(res,{id:value.id,name:value.filename,size:String(value.bytes.length),trashed:false,sha256Checksum:digest(value.bytes)});return;
  }
  if(pathname.endsWith('/upload_session/start')){
   const value=session('dropbox',null,'id:');
   value.bytes=await content();json(res,{session_id:value.id});return;
  }
  if(pathname.endsWith('/upload_session/finish')){
   const {cursor,commit}=JSON.parse(req.headers['dropbox-api-arg']);
   const value=sessions.get(cursor.session_id);
   value.filename=commit.path.slice(1);
   const remainder=await content();
   value.bytes=Buffer.concat([value.bytes,remainder]);
   value.metadata={'.tag':'file',id:value.id,rev:'fixture-revision',name:value.filename,path_display:commit.path,
    size:value.bytes.length,content_hash:await dropboxHash(value.bytes)};
   publish(value);json(res,value.metadata);return;
  }
  if(pathname.endsWith('/files/get_metadata')){
   const {path:id}=JSON.parse(await content());
   assert(objects.has(id));json(res,objects.get(id).metadata);return;
  }
  if(pathname.endsWith('/createUploadSession')){
   const name=decodeURIComponent(pathname.match(/:([^:]+):\/createUploadSession$/)[1].slice(1));
   const value=session('onedrive',name);
   json(res,{uploadUrl:'https://tenant.sharepoint.com/upload?id='+value.id});return;
  }
  if(remote.hostname==='tenant.sharepoint.com'&&pathname==='/upload'&&method==='PUT'){
   const value=sessions.get(remote.searchParams.get('id'));
   assert(!req.headers.authorization,'Opaque upload URL must receive no bearer token');
   value.bytes=await content();publish(value);
   json(res,{id:value.id,name:value.filename},201);return;
  }
  if(pathname.startsWith('/v1.0/me/drive/items/')){
   const value=objects.get(decodeURIComponent(pathname.split('/').at(-1)));
   assert(value);json(res,{id:value.id,name:value.filename,size:value.bytes.length,parentReference:{id:root},
    file:{hashes:{sha256Hash:digest(value.bytes)}}});return;
  }
  throw Error('Unrecognized Basic fixture endpoint '+pathname);
 }
 function proof(id) {
  const row=objects.get(id);
  if(!row)return null;
  return {provider:row.provider,filename:row.filename,bytes:row.bytes.length,sha256:digest(row.bytes)};
 }
 return {reset,handle,proof,held:()=>held,grants:()=>grants,publications:()=>objects.size};
}

const browserCall = (page,method,params={}) => page.evaluate(({method,params})=>
 chrome.runtime.sendMessage({channel:'engine',version:'3+1.1',method,params}),{method,params});
const basicCall = async (page,op,input={}) => {
 const result=await page.evaluate(({op,input})=>chrome.runtime.sendMessage({channel:'redown-basic-v1',api:1,op,input}),{op,input});
 assert.equal(result?.ok,true,JSON.stringify(result));
 return result.value;
};
async function until(fn,label){
 const cutoff=Date.now()+20000;
 while(Date.now()<cutoff){
  const result=await fn();
  if(result)return result;
  await new Promise(resolve=>setTimeout(resolve,60));
 }
 throw Error('Timed out waiting for '+label);
}

export async function configureBurst(page, plan){
 const {defaultTarget:rootTarget,revision}=await page.evaluate(()=>click2cloud.current.read().then(current=>current.product));
 const changes=burstProviders.map(provider=>({type:'setProviderMenuVisibility',provider:providerMenu[provider],visible:plan.providers.includes(provider)}));
 if(plan.providers.includes('cloudflare')&&plan.mode!=='simple'){
  changes.push({type:'setShowInChrome',show:{simple:false,nested:plan.mode==='nested',depth:plan.mode==='depth',flat:false}});
  if(plan.mode==='nested'){
   const target={...rootTarget,prefix:'qa/leaf/'};
   const listed=await browserCall(page,'listFolders',{source:target});
   assert.equal(listed.state,'completed',JSON.stringify(listed));
   changes.push({type:'createDestination',mode:'nested',label:'Audit nested',target});
  }
  else changes.push({type:'setDepthDisplayBuckets',scopes:[{target:rootTarget,maxDepth:5}]});
 }
 const result=await browserCall(page,'commitConfigChange',{changes,expectedRevision:revision,idempotencyKey:'native-burst-'+plan.scenario});
 assert.equal(result.state,'completed',JSON.stringify(result));
 for(const provider of plan.providers.filter(provider=>provider!=='cloudflare')){
  const grant=await basicCall(page,'auth.connect',{provider});
  assert(grant.ready,JSON.stringify(grant));
 }
}

async function inspectMenu(page, label) {
 return until(async()=>{
  const result=await page.evaluate(()=>{
   const r=click2cloud.registrar.inspect();
   return {epoch:r.epoch,desired:r.desired?.generation,ack:r.acknowledgedGeneration,
    pending:r.pending,outcome:r.lastOutcome?.state,rows:r.desired?.rows??[],
    observed:bootFixture.inspectNative(),renderingObserved:false};
  });
  return !result.pending&&result.ack&&result.ack===result.desired&&result.outcome==='completed'?result:null;
 },label);
}

export async function runBurst({page,plan,boundary,readCloud,restart,remoteRequests}){
 const rows=new Map(),snapshots=[],epochs=[];
 const prefix=plan.mode==='simple'?'':'qa/leaf/';
 const items=[...plan.files.values()];
 async function observe(label){
  const snapshot=await inspectMenu(page,label);
  for(const provider of burstProviders){
   const row=snapshot.rows.find(item=>provider==='cloudflare'?
    item.role==='save'&&item.origin?.mode===plan.mode&&item.target?.prefix===prefix:
    item.role==='provider-action'&&item.providerAction===providerMenu[provider]);
   if(!plan.providers.includes(provider)){assert(!row,'Unexpected enabled provider '+provider);continue;}
   assert(row?.enabled&&row.visible,`${label}: missing ${provider} action`);
   const installed=snapshot.observed.rows.find(item=>item.id===row.id);
   assert.equal(installed?.visible??true,true);
   assert.equal(installed?.enabled,true,`${label}: ${provider} has no fixture Chrome row`);
   for(const context of ['image','link','video'])assert(installed.contexts.includes(context));
   rows.set(provider,row.id);
  }
  const relevant=[...rows.values()];
  assert.equal(new Set(relevant).size,plan.providers.length);
  snapshots.push({label,epoch:snapshot.epoch,generation:snapshot.desired,callbackCount:snapshot.observed.events.length,
   chromeErrors:snapshot.observed.events.filter(event=>event.error).map(event=>event.error),eligibleRows:relevant});
  return snapshot;
 }
 const first=await observe('cold background with Shelf closed');
 assert.equal(await page.locator('#shell').count(),0);
 const siteCount=await page.evaluate(async()=>{
  const store=await chrome.storage.local.get(null);
  return Object.keys(store).filter(key=>/contextual.*sites|enabled.*websites/i.test(key)).length;
 });
 assert.equal(siteCount,0);
 const prompts=()=>page.evaluate(()=>bootFixture.burstPrompts());
 let openingPrompts=await prompts();
 function deliver(item){
  const url=sourceOrigin+'/'+item.filename, id=rows.get(item.provider);
  return page.evaluate(({id,url,context})=>bootFixture.invokeNative(id,context,url),{id,url,context:item.context});
 }
 const basicExpected=items.filter(item=>item.provider!=='cloudflare');
 const cloudExpected=items.filter(item=>item.provider==='cloudflare');
 async function terminal(subset){
  return until(async()=>{
   const basic=subset.some(item=>item.provider!=='cloudflare')?(await basicCall(page,'history.list',{page:1,pageSize:100})).items:[];
   const cloud=subset.some(item=>item.provider==='cloudflare')?await page.evaluate(()=>click2cloud.current.readRemoteResults()):[];
   const outcomes=new Map();
   for(const item of subset){
    const value=item.provider==='cloudflare'?
     cloud.find(row=>row.kind==='save'&&(row.receipt?.key===prefix+item.filename||row.attemptedFilename===item.filename)&&
      ['verified','blocked','failed','uncertain'].includes(row.state)):
     basic.find(row=>row.sourceUrl===sourceOrigin+'/'+item.filename&&['SAVED','FAILED','UNCERTAIN'].includes(row.state));
    if(!value)return null;
    outcomes.set(item.filename,value);
   }
   return outcomes;
  },'terminal provider receipts for '+subset.map(item=>item.filename).join(', '));
 }
 await deliver(items[0]);
 await terminal([items[0]]);
 await observe('first verified serial transfer');

 const beforeHeld=remoteRequests();
 await deliver(items[1]);
 if(items[1].provider==='cloudflare')await until(()=>remoteRequests()>beforeHeld,'pending Cloudflare request');
 else await until(()=>boundary.held()?.filename===items[1].filename,'pending Basic source read');
 await observe('while transfer remained pending');
 await deliver(items[2]);
 await terminal([items[2]]);
 await observe('after source failure, while eligible rows remain');
 boundary.held()?.resolve();
 await terminal(items.slice(0,3));

 const serialEnd=Math.floor(items.length/2), concurrentBatch=2;
 for(const item of items.slice(3,serialEnd)){
  await deliver(item);
  await terminal([item]);
  await observe('next eligible context after '+item.filename);
 }
 const serial=await observe('after serial burst');
 assert.deepEqual(await prompts(),openingPrompts);
 assert.equal(serial.observed.events.length,first.observed.events.length,'Provider transfers reconfigured the fixture Chrome menu');
 epochs.push({epoch:serial.epoch,events:serial.observed.events,dispatches:serial.observed.dispatches});
 const priorPage=page;
 page=await restart();
 assert(priorPage.isClosed());
 const restarted=await observe('browser restarted and reconciled with Shelf closed');
 assert.notEqual(restarted.epoch,serial.epoch);
 assert.equal(restarted.desired,serial.desired);
 openingPrompts=await prompts();
 for(let offset=serialEnd;offset<items.length;offset+=concurrentBatch){
  const batch=items.slice(offset,offset+concurrentBatch);
  await Promise.all(batch.map(deliver));
  await terminal(batch);
  await observe('after '+batch.length+' concurrent callbacks');
 }
 const expected=await terminal(items), proof=[];
 for(const item of items){
  const result=expected.get(item.filename);
  if(item.fault==='deny'){
   assert.equal(result.state,item.provider==='cloudflare'?'blocked':'FAILED',JSON.stringify(result));
   assert.equal(result.code,item.provider==='cloudflare'?'SOURCE_UNAVAILABLE':'SOURCE_HTTP_ERROR');
   const noObject=item.provider==='cloudflare'?!((await readCloud(prefix+item.filename)).exists):!result.objectId;
   assert(noObject);
   proof.push({provider:item.provider,context:item.context,filename:item.filename,state:'expected denial',code:result.code});
   continue;
  }
  assert.equal(result.state,item.provider==='cloudflare'?'verified':'SAVED');
  const saved=item.provider==='cloudflare'?await readCloud(prefix+item.filename):boundary.proof(result.objectId);
  assert.equal(saved.sha256,item.sha256);
  if(item.provider==='cloudflare'){
   assert.equal(result.receipt.key,prefix+item.filename);
   assert.equal(saved.size,item.bytes.length);
   assert.equal(result.receipt.destination.bucketName,'redown');
  }else{
   assert(result.confirmed);
   assert.equal(result.destination.accountId,account(item.provider));
   assert.equal(saved.filename,item.filename);
   assert.equal(saved.bytes,item.bytes.length);
  }
  proof.push({provider:item.provider,context:item.context,filename:item.filename,state:'verified',
   key:item.provider==='cloudflare'?result.receipt.key:result.objectId,sha256:saved.sha256,bytes:item.bytes.length});
 }
 assert.equal(boundary.publications(),basicExpected.filter(item=>item.fault!=='deny').length);
 assert.equal(remoteRequests(),cloudExpected.length);
 assert.deepEqual(await prompts(),openingPrompts);
 const connectionBefore=await observe('after all delivered callbacks');
 assert.equal(connectionBefore.observed.events.length,restarted.observed.events.length,'Provider transfers reconfigured the fixture Chrome menu');
 if(plan.providers.includes('cloudflare')){
  const signout=await browserCall(page,'disconnect');
  assert.equal(signout.state,'completed');
  const change=await inspectMenu(page,'Chrome acknowledgement after Cloudflare disconnect');
  for(const provider of plan.providers.filter(provider=>provider!=='cloudflare')){
   assert(change.observed.rows.some(row=>row.id===rows.get(provider)&&row.enabled));
  }
  snapshots.push({label:'Cloudflare disconnected after burst',epoch:change.epoch,generation:change.desired,
   callbackCount:change.observed.events.length,chromeErrors:change.observed.events.filter(event=>event.error).map(event=>event.error),
   eligibleRows:change.observed.rows.filter(row=>row.enabled).map(row=>row.id)});
  epochs.push({epoch:change.epoch,events:change.observed.events,dispatches:change.observed.dispatches});
 }else{
  epochs.push({epoch:connectionBefore.epoch,events:connectionBefore.observed.events,dispatches:connectionBefore.observed.dispatches});
 }
 return {page,evidence:{seed:plan.seed,count:plan.count,mode:plan.mode,providers:plan.providers,
  status:'PASS',nativeRendering:'NOT_TESTED',sourceFailure:true,serialEnd,concurrentBatch,siteCount,
  upgradesOrManualRepairs:0,additionalPrompts:0,firstEpoch:first.epoch,lastEpoch:connectionBefore.epoch,
  results:proof,snapshots,epochs}};
}
