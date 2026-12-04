import assert from 'node:assert/strict';
import test from 'node:test';
import {explorerMediaObject, historyMediaObject, mediaPreviewLimit, readSavedMedia, savedMediaType} from '../src/explorer/saved-media.mjs';

const source = {provider:'cloudflare', accountId:'sample', connectionId:'cloudflare:sample', bucketName:'private', prefix:'qa/'};
const key = 'qa/pattern.mp4', etag = 'original', size = 65545;
const signal = new AbortController().signal;
const resource = {source, key, etag, size};
const stats = {...resource, version:'first-version', folder:false};
const completed = data => ({state:'completed', data});
const ranges = ({offset, length}) => completed({
 offset, etag, total:size, bytes:Array.from({length:Math.min(length,size-offset)}, (_,i)=>(offset+i)%256),
 done:offset+length>=size
});

test('saved media recognizes only advertised media types and excludes folders', () => {
 for (const [ext, type] of [['MP4','video/mp4'],['m4v','video/mp4'],['webm','video/webm'],['mp3','audio/mpeg'],['png',null],['txt',null],['wav','audio/wav'],['m4a','audio/mp4'],['ogg',null]]) {
  assert.equal(savedMediaType({key:'qa/example.'+ext}),type);
 }
 assert.equal(savedMediaType({key:'name.mp4',folder:true}),null);
 assert.equal(savedMediaType({key:'name.mp4?source=remote'}),null);
});

test('Explorer resolves an authorized exact object and refuses stale listing proof', async () => {
 const api = async (method, input) => {
  assert.equal(method,'fileMetadata');
  assert.deepEqual(input,{source,key});
  return completed({object:stats});
 };
 assert.deepEqual(await explorerMediaObject(api,source,{key,etag:'"original"',size},signal),{...resource,displayName:undefined});
 for (const entry of [{key,etag:'new'},{key,size:size-1},{key,version:'old-version'}]) {
  await assert.rejects(explorerMediaObject(api,source,entry,signal),{code:'OBJECT_CHANGED'});
 }
 await assert.rejects(explorerMediaObject(async()=>completed({object:null}),source,{key},signal),{code:'RESULT_NOT_FOUND'});
});

test('History keeps the receipt ETag for every range and rejects a different account, key, or unverified result', async () => {
 const card={provider:'cloudflare',status:'verified',sourceRecordId:'save-1',bytes:size,etag,
  destination:{account:source.accountId,connection:source.connectionId,bucket:source.bucketName,key}};
 let record = {state:'verified',operationId:'save-1',receipt:{key,etag,size,destination:source}};
 let target = source, highlightKey = key;
 const api = async (method, input) => {
  assert.equal(method,'inspectRemoteHistory');
  assert.deepEqual(input,{operationIds:['save-1'],customer:true});
  return [record];
 };
 const locate=async item=>{
  assert.equal(item.sourceRecordId,'save-1');
  return {source:target,key:highlightKey,size,etag};
 };
 const read=()=>historyMediaObject(api,card,signal,locate);
 assert.deepEqual(await read(),resource);
 highlightKey = 'qa/other.mp4';
 await assert.rejects(read(),{code:'RESULT_CHANGED'});
 highlightKey = key;
 target = {...source,bucketName:'lookalike'};
 await assert.rejects(read(),{code:'RESULT_CHANGED'});
 target=source;
 record={...record,receipt:{...record.receipt,etag:'changed'}};
 await assert.rejects(read(),{code:'RESULT_CHANGED'});
 record = {...record,state:'uncertain'};
 await assert.rejects(read(),{code:'VERIFIED_RESULT_REQUIRED'});
});

test('ordered bounded ranges reconstruct every byte and never follow a source URL', async () => {
 const offsets = [];
 const blob = await readSavedMedia(async input => {
  assert.equal(input.source,source);
  assert.equal(input.key,key);
  assert.equal(input.etag,etag);
  offsets.push(input.offset);
  return ranges(input);
 },resource,signal);
 assert.deepEqual(offsets,[0,65536]);
 assert.equal(blob.type,'video/mp4');
 assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),Uint8Array.from({length:size},(_,i)=>i%256));
});

test('incomplete, replaced or missing range identity cannot create playable bytes', async () => {
 for (const [override,code] of [
  [{bytes:[0]},'RANGE_RESPONSE_INVALID'],
  [{done:true},'RANGE_RESPONSE_INVALID'],
  [{total:size+1},'OBJECT_CHANGED'],
  [{etag:'replacement'},'OBJECT_CHANGED'],
  [{etag:undefined},'RANGE_RESPONSE_INVALID'],
  [{etag:'W/"weak"'},'OBJECT_IDENTITY_UNAVAILABLE']
 ]) {
  const read = async input => {
   const part = ranges(input);
   return completed({...part.data,...override});
  };
  await assert.rejects(readSavedMedia(read,resource,signal),{code});
 }
 for (const code of ['HTTP_401','HTTP_403','HTTP_404','TOKEN_EXPIRED','ENGINE_READ_TIMEOUT']) {
  await assert.rejects(readSavedMedia(async()=>({state:'failed',code}),resource,signal),{code});
 }
});

test('size, weak identity, unsupported media and cancellation stop requests at their earliest boundary', async () => {
 const unused = async () => assert.fail('read called without valid media authority');
 for (const [entry,code] of [
  [{size:0},'MEDIA_EMPTY'],[{size:mediaPreviewLimit+1},'PREVIEW_SIZE_LIMIT'],
  [{etag:'W/"old"'},'OBJECT_IDENTITY_UNAVAILABLE'],[{key:'qa/archive.zip'},'MEDIA_TYPE_UNSUPPORTED']
 ]) {
  await assert.rejects(readSavedMedia(unused,{...resource,...entry},signal),{code});
 }
 const abort = new AbortController();
 let reads = 0;
 const pending = readSavedMedia(async input => {
  reads++;
  abort.abort();
  return ranges(input);
 },resource,abort.signal);
 await assert.rejects(pending,{name:'AbortError'});
 assert.equal(reads,1);
});
