import {test} from 'node:test';
import * as a from './accounting.mjs';
import * as story from './story-codec.mjs';
import {createCoordinator} from './replica-coordinator.mjs';
import {createMemoryReplica} from './memory-replica.mjs';
const text={encode:s=>new TextEncoder().encode(s),decode:b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)};
const cases=async(a,story,co,mem,text)=>{
 const codec=story.createStoryRegistry({text}),passed=[];
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error('mismatch '+JSON.stringify([a,b]))};const test=async(n,f)=>{await f();passed.push(n)};const reject=async(f,code)=>{try{await f()}catch(e){eq(e.code??e.message,code);return}throw Error('expected '+code)};
 const anchor='2027-01-01T00:00:00.000Z',now='2027-01-02T00:00:00.000Z',r=a.createEnrollment('fixture',anchor);
 const spent=(op,k=a.POOLS[0])=>a.settle(a.reserve(r,k,op,now).record,k,op,'verified_success',now);
 const entry=(record,owned=true)=>({owned,id:'item-fixture',version:'v0',bytes:codec.encode(record)});
 function setup(entries={local:null,google:null},mode='free'){
  const bindings=Object.fromEntries(Object.keys(entries).map(k=>[k,k+'-binding']));
  const adapters=Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,mem({binding:bindings[k],entry:v})]));
  const auth={mode,generation:'g1',bindings};
  const coordinator=co({adapters,codec,authority:async()=>auth});
  return {adapters,auth,coordinator};
 }
 const writes=x=>Object.values(x.adapters).reduce((n,a)=>n+a.calls.filter(x=>x==='put'||x==='remove').length,0);
 await test('Confirmed absence enrolls once in all four approved slots',async()=>{const x=setup({local:null,google:null,dropbox:null,onedrive:null});eq((await x.coordinator.inspect()).status,'CONFIRMED_ABSENT');eq((await x.coordinator.enroll('fixture',anchor)).status,'SYNC_VERIFIED');eq(writes(x),4);eq((await x.coordinator.enroll('different',anchor)).status,'READY');eq(writes(x),4);for(const ad of Object.values(x.adapters))eq(codec.decode(ad.peek().bytes).record,r)});
 await test('Local-only absence does not enroll a remote allowance',async()=>{const x=setup({local:null});eq((await x.coordinator.enroll('fixture',anchor)).status,'HOLD_NO_REMOTE');eq(writes(x),0)});
 await test('Reinstallation recovers surviving cloud record and syncs local',async()=>{const x=setup({local:null,google:entry(spent('one'))});const v=await x.coordinator.sync();eq(v.status,'SYNC_VERIFIED');eq(a.available(v.record,a.POOLS[0]),9);eq(writes(x),1)});
 await test('Concurrent evidence merges distinct save IDs and lowest count',async()=>{const x=setup({local:entry(spent('one')),google:entry(spent('two')),dropbox:entry(r)});const v=await x.coordinator.sync();eq(v.status,'SYNC_VERIFIED');eq(a.available(v.record,a.POOLS[0]),8);for(const ad of Object.values(x.adapters))eq(codec.decode(ad.peek().bytes).record,v.record)});
 await test('Inaccessible expected slot holds but preserves surviving evidence',async()=>{const x=setup({local:entry(spent('one')),google:null});x.adapters.google.faults.metadata='unavailable';const v=await x.coordinator.sync();eq(v.status,'HOLD_RECOVERY');eq(a.available(v.record,a.POOLS[0]),9);eq(writes(x),0)});
 await test('Unrelated same-name file and duplicate metadata protected',async()=>{const x=setup({local:null,google:entry(r,false)});eq((await x.coordinator.enroll('fixture',anchor)).status,'HOLD_RECOVERY');eq(x.adapters.google.calls.includes('read'),false);eq(writes(x),0);x.adapters.google.faults.duplicate=true;eq((await x.coordinator.sync()).status,'HOLD_RECOVERY');eq(writes(x),0)});
 await test('Unknown/malformed content and incompatible enrollments held without rewrite',async()=>{for(const e of [{owned:true,id:'item',version:'v0',bytes:text.encode('{')},{owned:true,id:'item',version:'v0',bytes:text.encode('unrelated')},entry(a.createEnrollment('other',anchor))]){const x=setup({local:entry(r),google:e});eq((await x.coordinator.sync()).status,'HOLD_RECOVERY');eq(writes(x),0)}});
 await test('Lost acknowledgement is recovered by readback, never blind retry',async()=>{const x=setup();x.adapters.google.faults.put='lost';const v=await x.coordinator.enroll('fixture',anchor);eq(v.status,'SYNC_VERIFIED');eq(v.results[1].ack,'ACK_LOST');eq(x.adapters.google.calls.filter(x=>x==='put').length,1)});
 await test('Conditional conflict holds after partial write; next sync recovers',async()=>{const x=setup();x.adapters.google.faults.put='conflict';const v=await x.coordinator.enroll('fixture',anchor);eq(v.status,'HOLD_WRITE_UNCONFIRMED');eq(x.adapters.local.peek()!==null,true);eq(x.adapters.google.peek(),null);delete x.adapters.google.faults.put;eq((await x.coordinator.sync()).status,'SYNC_VERIFIED');eq(x.adapters.google.calls.filter(x=>x==='put').length,2)});
 await test('Account switch during read aborts before any write',async()=>{const x=setup({local:entry(r),google:entry(r)});const old=x.adapters.google.read;x.adapters.google.read=async(...args)=>{const b=await old(...args);x.auth.bindings.google='new-account';return b};await reject(()=>x.coordinator.sync(),'RDATA_MODE_CHANGED');eq(writes(x),0)});
 await test('Premium transition during free scan prevents later free writes',async()=>{const x=setup({local:entry(r),google:entry(r)});const old=x.adapters.local.read;x.adapters.local.read=async(...args)=>{const b=await old(...args);x.auth.mode='premium';x.auth.generation='g2';return b};await reject(()=>x.coordinator.sync(),'RDATA_MODE_CHANGED');eq(writes(x),0);eq(x.adapters.google.calls.length,0)});
 await test('Premium metadata-only cleanup protects unowned items and lost deletion ACK',async()=>{const x=setup({local:entry(r),google:entry(r),dropbox:entry(r,false),onedrive:null},'premium');x.adapters.google.faults.remove='lost';await reject(()=>x.coordinator.inspect(),'RDATA_MODE_CHANGED');const v=await x.coordinator.cleanupPremium();eq(v.status,'CLEANUP_PENDING');eq(v.results.map(x=>x.status),['removed','removed','protected','absent']);eq(x.adapters.dropbox.peek().owned,false);for(const ad of Object.values(x.adapters)){eq(ad.calls.includes('read'),false);eq(ad.calls.includes('put'),false)}});
 await test('Premium deletion conflict is held without touching replacement',async()=>{const x=setup({local:entry(r),google:entry(r)},'premium');x.adapters.google.faults.remove='conflict';eq((await x.coordinator.cleanupPremium()).status,'CLEANUP_PENDING');eq(x.adapters.google.peek()!==null,true);eq(x.adapters.google.calls.includes('read'),false)});
 await test('Single coordinator serializes simultaneous enrollment requests',async()=>{const x=setup();const result=await Promise.all([x.coordinator.enroll('fixture',anchor),x.coordinator.enroll('other',anchor)]);eq(result.map(v=>v.status),['SYNC_VERIFIED','READY']);eq(writes(x),2)});
 return passed;
};
test('isolated replica coordinator',async t=>{for(const name of await cases(a,story,createCoordinator,createMemoryReplica,text))t.diagnostic(name)});
