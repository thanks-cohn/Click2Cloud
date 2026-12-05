import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {createAdapters} from '../src/basic/providers/index.js';
import {createHistoryDownloadReader} from '../src/basic/lib/history-download.js';
import {basicDownloadAvailable} from '../extension/basic-history-download.mjs';
import {basicReceipt} from '../src/queue/receipts.mjs';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function staging(){
 const files=new Map();
 return {files,async getFileHandle(name){
  const chunks=[];
  return {async createWritable(){
   return {async write(chunk){chunks.push(Buffer.from(chunk));},async close(){files.set(name,Buffer.concat(chunks));},async abort(){}};
  }};
 },async removeEntry(name){files.delete(name);}};
}
function receipt(provider,bytes){
 return {id:'attempt-verified',state:'SAVED',confirmed:true,provider,objectId:'id:object',
  filename:'record.bin',bytes:bytes.length,destination:{accountId:'account',namespace:'root',rootId:'root',driveId:'drive'},
  publication:{evidence:{imageDigest:sha(bytes)},acknowledgement:{rev:'original'}}};
}
const fixtures=[
 ['google','https://www.googleapis.com/drive/v3/files/id%3Aobject?alt=media'],
 ['onedrive','https://graph.microsoft.com/v1.0/drives/drive/items/id%3Aobject/content'],
 ['dropbox','https://content.dropboxapi.com/2/files/download'],
];
for(const [provider,url] of fixtures){
 test(provider+' History commits exact saved bytes without a preview or playback prerequisite',async()=>{
  const bytes=Buffer.alloc(5*1024*1024+21,71);
  const row=receipt(provider,bytes),directory=staging();
  let requested=0,wrong=false,changed=false,current=true;
  const adapters=createAdapters({fetch:async(target,options)=>{
   requested++;
   assert.equal(target,url);
   assert.equal(options.headers.Authorization,'Bearer fixture');
   assert.equal(new URL(target).searchParams.has('access_token'),false);
   assert.equal(options.credentials,'omit');
   if(provider==='dropbox')assert.deepEqual(JSON.parse(options.headers['Dropbox-API-Arg']),{path:row.objectId});
   const contents=new Uint8Array(bytes);
   if(changed)contents[2]=0;
   const headers=provider==='dropbox'?{'Dropbox-API-Result':JSON.stringify({id:row.objectId,size:bytes.length,rev:'original'})}:{};
   return new Response(new ReadableStream({start(controller){
    for(let start=0;start<contents.length;start+=65536)controller.enqueue(contents.subarray(start,start+65536));
    controller.close();
   }}),{headers});
  }});
  const reader=createHistoryDownloadReader({adapters,readAttempt:async()=>row,
   getDirectory:async()=>directory,auth:{async authorization(){
    return {identity:[wrong?'other':'account',...(provider==='google'?[]:['root'])],accessToken:'fixture',scopes:['files.content.read'],isCurrent:()=>current};
   }}});
  const input={id:row.id,provider,objectId:row.objectId,accountId:'account',requestId:crypto.randomUUID()};
  const verified=await reader.stage(input,'owner');
  assert.equal(verified.bytes,bytes.length);
  assert.equal(verified.sha256,sha(bytes));
  assert.deepEqual([...directory.files.values()][0],bytes);
  const [record]=basicReceipt(row);
  assert.equal(basicDownloadAvailable(record),true);
  assert.equal(basicDownloadAvailable({...record,checksum:null}),false);
  changed=true;
  await assert.rejects(reader.stage({...input,requestId:crypto.randomUUID()},'owner'),{code:'RESULT_CHANGED'});
  changed=false;wrong=true;
  await assert.rejects(reader.stage({...input,requestId:crypto.randomUUID()},'owner'),{code:'AUTH_ACCOUNT_CHANGED'});
  wrong=false;current=false;
  await assert.rejects(reader.stage({...input,requestId:crypto.randomUUID()},'owner'),{code:'AUTH_ACCOUNT_CHANGED'});
  assert.equal(requested,2);
  assert.equal(directory.files.size,1);
 });
}

test('cancellation is scoped and removes an incomplete staging file',async()=>{
 const bytes=Buffer.from([7,8,9]),row=receipt('google',bytes),directory=staging();
 let started;
 const chunk=new Promise(resolve=>{started=resolve;});
 const reader=createHistoryDownloadReader({
  adapters:{google:{async readSavedContent({signal,write}){
   await write(bytes.subarray(0,1));started();
   await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  }}},readAttempt:async()=>row,getDirectory:async()=>directory,
  auth:{authorization:async()=>({identity:['account'],accessToken:'fixture',isCurrent:()=>true})}
 });
 const input={id:row.id,provider:'google',objectId:row.objectId,accountId:'account',requestId:crypto.randomUUID()};
 const pending=reader.stage(input,'owner');
 await chunk;
 assert.deepEqual(reader.cancel(input.requestId,'unrelated'),{cancelled:false});
 assert.deepEqual(reader.cancel(input.requestId,'owner'),{cancelled:true});
 await assert.rejects(pending,{name:'AbortError'});
 assert.equal(directory.files.size,0);
});
