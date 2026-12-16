import {test} from 'node:test';
import * as a from './accounting.mjs';
import * as story from './story-codec.mjs';
import {createCoordinator} from './replica-coordinator.mjs';
import {createMemoryReplica} from './memory-replica.mjs';
import * as d from './delivery-gate.mjs';
const text={encode:s=>new TextEncoder().encode(s),decode:b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b)};
const cases=async(a,story,co,mem,d,text)=>{
 const passed=[],codec=story.createStoryRegistry({text});
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]))};const test=async(n,f)=>{await f();passed.push(n)};
 const anchor='2027-01-01T00:00:00.000Z',now='2027-01-02T00:00:00.000Z',k=a.POOLS[0],out=(id='op')=>({provider:'google',kind:'native',outputId:id,authorityBound:true});
 const success={kind:'provider_success',verified:true,durable:true},noDelivery={kind:'before_submission',verified:true,durable:true};
 async function setup(){
  const auth={mode:'free',generation:'g1',bindings:{local:'l',google:'g'}};
  const adapters={local:mem({binding:'l'}),google:mem({binding:'g'})};
  const coord=co({adapters,codec,authority:async()=>auth});await coord.enroll('fixture',anchor);
  const tickets=new Map(),control={mode:'free_ready',fail:false,time:now,classifications:0};
  const gate=d.createDeliveryGate({classify:async()=>{control.classifications++;return control.mode},coordinator:coord,saveTicket:async(id,t)=>{if(control.fail)throw Error('disk');tickets.set(id,t)},readTicket:async id=>tickets.get(id),clock:()=>control.time});
  const counts=async()=>{const v=await coord.inspect();return [v.record.pools[k].remaining,a.available(v.record,k)]};
  const calls=()=>Object.values(adapters).reduce((n,x)=>n+x.calls.length,0);
  return {auth,adapters,coord,tickets,control,gate,counts,calls};
 }
 await test('Local and verified Premium never touch RData; unknown Premium denied',async()=>{const x=await setup(),before=x.calls();eq((await x.gate.admit({provider:'local'})).status,'ALLOW_LOCAL');eq(x.control.classifications,0);x.control.mode='premium_valid';eq((await x.gate.admit(out())).status,'ALLOW_PREMIUM');eq((await x.gate.complete(out(),success)).status,'PREMIUM_EXEMPT');x.control.mode='premium_expired_unknown';eq((await x.gate.admit(out())).allow,false);eq(x.calls(),before)});
 await test('Bound output and native/screenshot pool mapping required',async()=>{const x=await setup();eq(d.poolFor('google','native'),k);eq(d.poolFor('dropbox','screenshot'),'dropbox:screenshot');eq((await x.gate.admit({...out(),authorityBound:false})).allow,false);eq((await x.gate.admit({...out(),kind:'unknown'})).allow,false)});
 await test('Durable reservation in both replicas precedes permission; duplicate cannot redispatch',async()=>{const x=await setup();eq((await x.gate.admit(out())).allow,true);eq(x.tickets.has('op'),true);for(const ad of Object.values(x.adapters))eq(codec.decode(ad.peek().bytes).record.pools[k].pending,['op']);eq(await x.counts(),[10,9]);eq((await x.gate.admit(out())).status,'ALREADY_RESERVED')});
 await test('Verified success commits once; replay cannot debit twice',async()=>{const x=await setup();await x.gate.admit(out());eq((await x.gate.complete(out(),success)).status,'SYNC_VERIFIED');eq(await x.counts(),[9,9]);await x.gate.complete(out(),success);eq(await x.counts(),[9,9]);eq((await x.gate.admit(out())).status,'ALREADY_CONFIRMED')});
 await test('Generic failed receipt, timeout and unverified success leave pending; proven no delivery releases',async()=>{const x=await setup();await x.gate.admit(out());for(const e of [{kind:'failed'},{kind:'timeout'},{kind:'provider_success',verified:true}]){await x.gate.complete(out(),e);eq(await x.counts(),[10,9])}await x.gate.complete(out(),noDelivery);eq(await x.counts(),[10,10]);eq((await x.gate.admit(out())).status,'ALREADY_RELEASED')});
 await test('Ticket persistence failure holds reservation and refuses dispatch',async()=>{const x=await setup();x.control.fail=true;eq((await x.gate.admit(out())).status,'HOLD_TICKET_UNCONFIRMED');eq(await x.counts(),[10,9]);eq((await x.gate.complete(out(),success)).status,'HOLD_TICKET_UNKNOWN')});
 await test('Partial replica reservation write refuses dispatch; next attempt not re-uploaded',async()=>{const x=await setup();x.adapters.google.faults.put='conflict';eq((await x.gate.admit(out())).status,'HOLD_WRITE_UNCONFIRMED');eq(x.tickets.size,0);delete x.adapters.google.faults.put;eq((await x.gate.admit(out())).status,'ALREADY_RESERVED')});
 await test('Single coordinator parallel admissions cap at ten',async()=>{const x=await setup();const results=await Promise.all(Array.from({length:20},(_,i)=>x.gate.admit(out('op'+i))));eq(results.filter(x=>x.allow).length,10);eq(await x.counts(),[10,0])});
 await test('Original scope required for settlement after account or entitlement transition',async()=>{const x=await setup();await x.gate.admit(out());x.auth.generation='g2';eq((await x.gate.complete(out(),success)).status,'HOLD_ORIGINAL_SCOPE');x.control.mode='premium_valid';const before=x.calls();eq((await x.gate.complete(out(),success)).status,'PREMIUM_EXEMPT');eq(x.calls(),before)});
 await test('Monthly boundary never debits new period or invents a renewal',async()=>{const x=await setup();await x.gate.admit(out());x.control.time='2027-02-01T00:00:00.000Z';eq((await x.gate.complete(out(),success)).status,'HOLD_CLOCK_RECOVERY');eq((await x.gate.admit(out('new'))).status,'HOLD_CLOCK_RECOVERY')});
 await test('Settlement replication conflict is separate from delivered proof; retry converges',async()=>{const x=await setup();await x.gate.admit(out());x.adapters.google.faults.put='conflict';eq((await x.gate.complete(out(),success)).status,'HOLD_WRITE_UNCONFIRMED');delete x.adapters.google.faults.put;eq((await x.gate.complete(out(),success)).status,'SYNC_VERIFIED');eq(await x.counts(),[9,9])});
 return passed;
};
test('research delivery gate',async t=>{for(const name of await cases(a,story,createCoordinator,createMemoryReplica,d,text))t.diagnostic(name)});
