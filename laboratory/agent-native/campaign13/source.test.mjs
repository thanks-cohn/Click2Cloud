import { fixtureText } from './recording-test-helper.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {acquireSource as mini, browserSourceAccess} from '../../../redown-mini/src/source.mjs';
import {recorder,exportReport} from '../../../redown-mini/src/recorder.mjs';
import {nativeSource,byteLimit} from '../../../redown-mini/src/contract.mjs';
import {createOperations,sha256} from '../../../redown-mini/src/operations.mjs';
import {acquireSource as base} from '../../../src/basic/lib/source.js';
const {IDBFactory,IDBKeyRange}=createRequire(import.meta.url)('fake-indexeddb');
globalThis.IDBKeyRange=IDBKeyRange;
const input={sourceUrl:'https://images.test/a?size=2'};
const png=await readFile(new URL('../../../tests/fixtures/images/picture.png',import.meta.url));
const ok=()=>new Response(png,{headers:{'content-type':'image/png','content-disposition':"attachment; filename*=UTF-8''new%20name.png"}});
test('immutable media preference even on a linked image without a frame',()=>{
  assert.equal(nativeSource({srcUrl:input.sourceUrl,linkUrl:'https://other.test/'}).url,input.sourceUrl);
  assert.throws(()=>nativeSource({srcUrl:'blob:test',linkUrl:input.sourceUrl}),{code:'SOURCE_URL_UNSUPPORTED'});
});
for(const acquire of [base,mini]) test((acquire===base?'Base':'Mini')+' same transport, redirects, credentials, validation and timeouts',async()=>{
  let hops=0, permissions=0;
  const result=await acquire(input,{includePreview:false,hasAccess:async()=>++permissions,fetch:async(url,init)=>{
    assert.equal(init.credentials,'omit');
    assert.equal(init.redirect,'manual');
    assert.equal(init.referrerPolicy,'no-referrer');
    return ++hops===6?ok():new Response(null,{status:302,headers:{location:'https://cdn.test/'+hops}});
  }});
  assert.equal(permissions,6);
  assert.equal(result.mime,'image/png');
  assert.equal(result.name??result.filename,'new name.png');
  assert.deepEqual(Buffer.from(result.bytes),png);
  for(const [code,fetch] of [
    ['SOURCE_REDIRECT_UNAVAILABLE',()=>Response.redirect('https://images.test/b')],
    ['SOURCE_PRIVATE_ADDRESS',()=>Response.redirect('https://127.0.0.1')],
    ['SOURCE_REDIRECT_UNAVAILABLE',()=>Response.redirect('http://cdn.test/b')],
    ['SOURCE_HTTP_ERROR',()=>new Response('',{status:403})],
    ['SOURCE_PARTIAL_REJECTED',()=>new Response(png,{status:206})],
    ['SOURCE_LENGTH_MISMATCH',()=>new Response('abc',{headers:{'content-length':'5'}})],
    ['SOURCE_TOO_LARGE',()=>new Response('abc',{headers:{'content-length':String(byteLimit+1)}})],
    ['SOURCE_HTML_REJECTED',()=>new Response('<html>')],
    ['SOURCE_EMPTY',()=>new Response(null)],
    ['SOURCE_TIMEOUT',(_,init)=>new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason)))]
  ]) await assert.rejects(acquire(input,{fetch,timeoutMs:100}),{code});
  await assert.rejects(acquire(input,{hasAccess:async u=>u.hostname==='images.test',fetch:()=>Response.redirect('https://cdn.test/x')}),{code:'SOURCE_PERMISSION_REQUIRED'});
});
test('Chrome permission API failure vs withheld',async()=>{
  await assert.rejects(mini(input,{hasAccess:browserSourceAccess({})}),{code:'SOURCE_ACCESS_CHECK_FAILED'});
});
test('two concurrent full 32 MiB sources through the actual Local mark and digest proof',async()=>{
  const store={}, items=[];
  const ops=createOperations({get:async()=>structuredClone(store),set:async o=>Object.assign(store,structuredClone(o))},{
    async download({url,filename}){
      const id=items.length;
      items.push({url,filename,byExtensionId:'test',id,fileSize:byteLimit,state:'complete'});
      return id;
    },async search({id}){return items.filter(i=>i.id===id)}
  },{extensionId:'test'});
  const bytes=new Uint8Array(byteLimit);
  bytes[byteLimit-1]=253;
  const digest=await sha256(bytes);
  await Promise.all([0,1].map(()=>ops.run('native',1,()=>mini(input,{fetch:()=>new Response(bytes,{headers:{'content-length':String(byteLimit)}})}))));
  for (const r of await ops.list()){
    assert.equal(r.outputs[0].sha256,digest);
    assert.equal(r.outputs[0].state,'complete');
  }
  assert.equal(items.length,2);
  assert.equal(ops.capacity().peakDecodedBytes,byteLimit*2);
});
test('recorded redacted gesture and rejection survive real export',async()=>{
 const factory=new IDBFactory(), r=recorder('0.1.17',{factory});
 await r.ready;
 await r.control('start',{mode:'heavy'});
 const gestureId='gesture',operationId='operation';
 const provenance={sourceUrl:'https://a:b@cdn.test/x?q=3&token=SECRET',hostUrl:'https://frame.test/p',
   topUrl:'https://top.test/',frameUrl:'https://frame.test/p',redirects:['https://cdn.test/y?sig=SECRET']};
 r.emit('worker','input',{gestureId,kind:'native',provenance});
 r.emit('operations','attempt',{operationId,gestureId});
 r.emit('browser','acquisition',{gestureId,operationId,provenance,mechanism:'extension-fetch',stage:'headers',code:'SOURCE_HTTP_ERROR',http:403});
 r.emit('operations','terminal',{operationId,state:'rejected'});
 r.emit('worker','input',{kind:'screenshot',gestureId:'shot',provenance:{hostUrl:'https://top.test/'}});
 const s=await r.control('stop');
 const raw=await fixtureText(exportReport, s.reports[0],'json',factory);
 assert.doesNotMatch(raw,/SECRET|a:b@/);
 const {events}=JSON.parse(raw);
 const a=events.find(x=>x.phase==='acquisition');
 assert.equal(a.provenance.sourceUrl.url,'https://cdn.test/x?q=3');
 assert.equal(a.provenance.frameUrl.url,a.provenance.hostUrl.url);
 assert.equal(a.provenance.redirects[0].redacted,true);
 assert.equal(a.provenance.finalUrl.status,'unavailable');
 assert.equal(a.http,403);
 assert.equal(events.find(e=>e.gestureId==='shot').provenance.sourceUrl.status,'unavailable');
 if(process.env.REDOWN_RECORDER_TEST) await (await import('node:fs/promises')).writeFile(process.env.REDOWN_RECORDER_TEST,raw);
});
