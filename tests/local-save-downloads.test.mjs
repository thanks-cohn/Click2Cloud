import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb';
import {createLocalSaveDownloads} from '../src/chrome/local-save-downloads.mjs';
import {localSaveReceipt} from '../src/queue/receipts.mjs';
import {createHistoryStore} from '../src/queue/store.mjs';

globalThis.IDBKeyRange=IDBKeyRange;
const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,42]);
const event=()=>{let fn;return {addListener:value=>{fn=value;},emit:value=>fn?.(value)};};
const until=async predicate=>{
 for(let attempt=0;attempt<100;attempt++){
  const value=await predicate();
  if(value)return value;
  await new Promise(resolve=>setTimeout(resolve,1));
 }
 assert.fail('Expected state was not written');
};
function fixture(){
 const indexedDB=new IDBFactory(), items=new Map(), requests=[], observed=[], verified=[];
 let timestamp=1900000000000, downloadId=0;
 const options={};
 function create(){
  const chrome={runtime:{id:'extension',sendMessage:async()=>{}}, downloads:{onCreated:event(),onChanged:event(),
   async download(input){
    if(options.reject)throw Error('Browser refused request');
    requests.push(input);
    assert.deepEqual(Buffer.from(input.url.split(',')[1],'base64'),Buffer.from(bytes));
    const id=++downloadId;
    const item={id,url:input.url,byExtensionId:'extension',state:options.state??'in_progress',filename:'/downloads/'+input.filename};
    items.set(id,item);
    if(options.beforeAck)return options.beforeAck(id);
    return id;
   },
   async search({id,urlRegex}){return id===undefined?[...items.values()].filter(row=>new RegExp(urlRegex).test(row.url)):
    items.has(id)?[{...items.get(id)}]:[];}
  }};
  const service=createLocalSaveDownloads({chrome,indexedDB,clock:()=>++timestamp,observe:row=>observed.push(row),onVerified:row=>verified.push(row),
   acquire:async input=>{
    if(!input.sourceUrl)throw Object.assign(Error(),{code:'SOURCE_MISSING'});
    return {bytes,filename:'from-source.png',mime:'image/png'};
   }});
  return {service,chrome};
 }
 return {indexedDB,create,items,requests,observed,verified,options};
}

const save=(service,id=crypto.randomUUID())=>service.screenshot({id,operationId:id,bytes,filename:'capture.png'});

test('Local records paginate at 30/31/60/61, persist across reopening, and exclude unrelated downloads',async()=>{
 const f=fixture();f.options.state='complete';
 const {service,chrome}=f.create();
 assert.deepEqual(await service.list(1),{page:1,pages:1,total:0,rows:[]});
 const expected=[];
 for(let index=1;index<=61;index++){
  expected.unshift((await save(service)).id);
  if(![30,31,60,61].includes(index))continue;
  const pages=Math.ceil(index/30), first=await service.list(1), last=await service.list(pages);
  assert.equal(first.total,index);
  assert.equal(first.pages,pages);
  assert.equal(first.rows.length,30);
  assert.deepEqual(last.rows.map(row=>row.id),expected.slice((pages-1)*30));
 }
 chrome.downloads.onCreated.emit({id:99,url:'https://somewhere.example/download',byExtensionId:'other',state:'complete'});
 const restarted=f.create().service;
 assert.deepEqual((await restarted.list(2)).rows.map(row=>row.id),expected.slice(30,60));
 assert.deepEqual((await restarted.list(100)).rows.map(row=>row.id),expected.slice(60));
 assert.equal((await restarted.list(1)).total,61);
});

test('Chrome acceptance is pending and native completion, interruption and cancellation update one owned record',async()=>{
 const f=fixture(), {service,chrome}=f.create();
 const row=await service.click({srcUrl:'https://fixture.example/image.png'},{},()=>{});
 assert.equal(row.state,'pending');assert.equal(row.sourceType,'image');assert.equal(row.lastLocation,'/downloads/from-source.png');
 const fsa=f.items.get(row.downloadId);
 fsa.state='complete';
 chrome.downloads.onChanged.emit({id:row.downloadId,state:{current:'complete'}});
 await until(async()=> (await service.read(row.id)).state==='complete');
 chrome.downloads.onChanged.emit({id:row.downloadId,state:{current:'complete'}});
 assert.equal((await service.list(1)).total,1);
 const receipt=localSaveReceipt(await service.read(row.id))[0];
 assert.equal(receipt.proofLevel,'chrome-download-complete');
 assert.equal(receipt.includeHistory,false);
 const history=createHistoryStore({indexedDB:f.indexedDB});
 await history.reconcile([receipt]);
 assert.equal((await history.page({})).items.length,0);

 const canceled=await save(service), interrupted=await save(service);
 Object.assign(f.items.get(canceled.downloadId),{state:'interrupted',error:'USER_CANCELED'});
 Object.assign(f.items.get(interrupted.downloadId),{state:'interrupted',error:'NETWORK_FAILED'});
 const restart=f.create().service;
 await restart.reconcilePending();
 assert.equal((await restart.read(canceled.id)).state,'canceled');
 assert.equal((await restart.read(interrupted.id)).state,'interrupted');
 assert.equal(f.requests.length,3);
});

test('a worker restart before the download ID acknowledgment reconciles original ownership without another dispatch',async()=>{
 const f=fixture(), previous=f.create().service;
 const wait=Promise.withResolvers(), entered=Promise.withResolvers();
 f.options.state='complete';
 f.options.beforeAck=id=>{entered.resolve(id);return wait.promise;};
 const id=crypto.randomUUID(), running=save(previous,id);
 const nativeId=await entered.promise;
 assert.equal((await previous.read(id)).state,'dispatching');
 const restart=f.create().service;
 await restart.reconcilePending();
 const completed=await restart.read(id);
 assert.equal(completed.downloadId,nativeId);assert.equal(completed.state,'complete');
 assert.equal((await save(restart,id)).downloadId,nativeId);
 wait.resolve(nativeId);
 assert.equal((await running).state,'complete');
 assert.equal(f.requests.length,1);
});

test('source or Chrome dispatch failure settles locally with no manufactured completion',async()=>{
 const f=fixture(), {service}=f.create();
 const missing=await service.click({},{});
 assert.equal(missing.state,'failed'); assert.equal(missing.error,'SOURCE_MISSING');
 f.options.reject=true;
 const refused=await save(service);
 assert.equal(refused.state,'failed');assert.equal(refused.error,'CHROME_DOWNLOAD_REJECTED');
 assert.equal(refused.downloadId,undefined);
 assert.equal(f.requests.length,0);
});

test('Chrome completion evidence with a mismatched file length is a failed Local output',async()=>{
 const f=fixture(), {service,chrome}=f.create();
 const row=await save(service);
 Object.assign(f.items.get(row.downloadId),{state:'complete',fileSize:bytes.length-1});
 chrome.downloads.onChanged.emit({id:row.downloadId,state:{current:'complete'}});
 const result=await until(async()=>{const rowNow=await service.read(row.id);return rowNow.state==='failed'&&rowNow;});
 assert.equal(result.error,'LOCAL_DOWNLOAD_SIZE_MISMATCH');
});

test('Local Success is emitted once on committed native completion, including delayed screenshots and right-click saves',async()=>{
 const f=fixture(),{service,chrome}=f.create();
 const shot=await service.screenshot({id:crypto.randomUUID(),bytes,filename:'capture.png',origin:{windowId:17}});
 const click=await service.click({srcUrl:'https://fixture.example/image.png'},{windowId:23});
 assert.equal(shot.state,'pending');assert.equal(click.state,'pending');assert.equal(f.verified.length,0);
 for(const row of [shot,click]){
  Object.assign(f.items.get(row.downloadId),{state:'complete',fileSize:bytes.length});
  chrome.downloads.onChanged.emit({id:row.downloadId,state:{current:'complete'}});
  chrome.downloads.onChanged.emit({id:row.downloadId,state:{current:'complete'}});
 }
 await until(()=>f.verified.length===2);
 assert.deepEqual(f.verified.map(r=>[r.id,r.originWindowId]).sort(),[[shot.id,17],[click.id,23]].sort());
 await f.create().service.reconcilePending();
 assert.equal(f.verified.length,2);
 const bad=await save(service);
 Object.assign(f.items.get(bad.downloadId),{state:'complete',fileSize:bytes.length-1});
 chrome.downloads.onChanged.emit({id:bad.downloadId,state:{current:'complete'}});
 await until(async()=> (await service.read(bad.id)).state==='failed');
 assert.equal(f.verified.length,2);
 f.options.state='complete';
 const immediate=await save(service);
 assert.equal(immediate.state,'complete');
 assert.equal(f.verified.filter(r=>r.id===immediate.id).length,1);
});

test('A delayed Local completion recovered after worker restart emits one Success, not another download',async()=>{
 const f=fixture(),{service}=f.create();
 const row=await save(service);
 assert.equal(f.verified.length,0);
 Object.assign(f.items.get(row.downloadId),{state:'complete',fileSize:bytes.length});
 const recovered=f.create().service;
 await recovered.reconcilePending();
 await recovered.reconcilePending();
 assert.equal(f.requests.length,1);
 assert.equal(f.verified.length,1);
 assert.equal(f.verified[0].id,row.id);
});

test('A reused Chrome download ID cannot confirm a Local save without its ownership marker',async()=>{
 const f=fixture(), {service}=f.create();
 const row=await service.click({srcUrl:'https://fixture.example/image.png'},{windowId:2,id:3});
 assert.equal(row.originTabId,3);
 assert.equal(row.originWindowId,2);
 Object.assign(f.items.get(row.downloadId),{url:'https://fixture.example/other.png',state:'complete'});
 const restarted=f.create().service;
 await restarted.reconcilePending();
 assert.equal((await restarted.read(row.id)).state,'unconfirmed');
 assert.deepEqual(f.verified,[]);
 assert.equal(f.requests.length,1);
});
