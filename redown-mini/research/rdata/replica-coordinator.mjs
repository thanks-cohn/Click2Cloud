// Research only. Adapter methods must bind the expected account, managed parent,
// exact object identity and conditional revision. No provider SDK or runtime imports.
import {reconcile,createEnrollment,validate,reserve,settle} from './accounting.mjs';
import {storagePlan} from './storage-policy.mjs';
const equal=(a,b)=>a instanceof Uint8Array&&b instanceof Uint8Array&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const failure=code=>Object.assign(Error(code),{code});
const safeCode=e=>['CONFLICT','AUTH_CHANGED','UNAVAILABLE','ACK_LOST','UNOWNED','RDATA_MODE_CHANGED'].includes(e?.code)?e.code:'UNAVAILABLE';
const validMeta=m=>m?.status==='owned'&&typeof m.id==='string'&&m.id.length>0&&typeof m.version==='string'&&m.version.length>0;
const sameMeta=(a,b)=>validMeta(a)&&validMeta(b)&&a.id===b.id&&a.version===b.version;
// Binding is opaque trusted adapter context, not an account ID stored in RData.
export function createCoordinator({adapters,codec,authority}){
 const slots=storagePlan(Object.keys(adapters).filter(k=>k!=='local')).map(x=>x.provider);
 if(slots.some(k=>!adapters[k]||!['metadata','read','put','remove'].every(m=>typeof adapters[k][m]==='function')))throw failure('RDATA_ADAPTER_INVALID');
 let tail=Promise.resolve();
 function serial(work){const next=tail.then(work);tail=next.catch(()=>{});return next}
 async function scope(mode){
  const a=await authority();
  if(a?.mode!==mode||typeof a.generation!=='string'||!a.generation||!a.bindings||slots.some(k=>typeof a.bindings[k]!=='string'||!a.bindings[k]))throw failure('RDATA_MODE_CHANGED');
  return {mode,generation:a.generation,bindings:Object.fromEntries(slots.map(k=>[k,a.bindings[k]]))};
 }
 async function guard(pin){
  const now=await scope(pin.mode);
  if(now.generation!==pin.generation||slots.some(k=>now.bindings[k]!==pin.bindings[k]))throw failure('RDATA_MODE_CHANGED');
 }
 async function meta(k,pin){
  await guard(pin);const m=await adapters[k].metadata(pin.bindings[k]);await guard(pin);
  if(m?.status==='absent'||m?.status==='unowned'||m?.status==='conflict'||validMeta(m))return m;
  return {status:'unavailable'};
 }
 async function inspectOne(k,pin){
  try{
   const m=await meta(k,pin);
   if(!validMeta(m))return {slot:k,status:m.status};
   await guard(pin);const bytes=await adapters[k].read(pin.bindings[k],m);await guard(pin);
   const after=await meta(k,pin);
   if(!sameMeta(m,after))return {slot:k,status:'conflict'};
   const decoded=codec.detect(bytes);
   if(decoded.status!=='valid')return {slot:k,status:decoded.status,code:decoded.code};
   return {slot:k,status:'valid',record:decoded.record,meta:m,bytes};
  }catch(e){if(e?.code==='RDATA_MODE_CHANGED')throw e;return {slot:k,status:'unavailable',code:safeCode(e)}}
 }
 async function scan(pin){
  const rows=[];
  for(const k of slots)rows.push(await inspectOne(k,pin));
  const valid=rows.filter(r=>r.status==='valid');
  let merged=null,conflict=null;
  if(valid.length)try{merged=reconcile(valid.map(r=>({replicaId:r.slot,location:r.slot==='local'?'local':'remote',record:r.record}))).record}catch(e){conflict=e.message}
  const blockers=rows.filter(r=>!['valid','absent'].includes(r.status)).map(r=>({slot:r.slot,status:r.status,code:r.code}));
  if(conflict)blockers.push({slot:'all',status:'conflict',code:conflict});
  return {rows,merged,blockers};
 }
 // No newly minted credits if any expected location cannot be inspected.
 // Surviving evidence is returned, but sufficiency for writes must be separately
 // approved when evidence is incomplete. No optimistic fresh enrollment.
 function view(s){return {status:s.blockers.length?'HOLD_RECOVERY':s.merged?'READY': 'CONFIRMED_ABSENT',record:s.merged,slots:s.rows.map(({slot,status,code})=>({slot,status,...(code&&{code})})),blockers:s.blockers}}
 async function publish(pin,s,record){
  validate(record);const bytes=codec.encode(record);const results=[];
  // Local first. Stop on the first unconfirmed write: partial success remains evidence.
  for(const row of s.rows){
   const k=row.slot;
   await guard(pin);
   if(row.status==='valid'&&equal(row.bytes,bytes)){results.push({slot:k,status:'unchanged'});continue}
   const expected=row.status==='absent'?{status:'absent'}:row.meta;
   let error=null;
   try{await adapters[k].put(pin.bindings[k],expected,bytes)}catch(e){error=safeCode(e)}
   await guard(pin);
   // Lost ACK is not an invitation to blindly write again. Read back the exact slot.
   const verified=await inspectOne(k,pin);
   if(verified.status==='valid'&&equal(verified.bytes,bytes)){
    results.push({slot:k,status:'verified',...(error&&{ack:error})});continue;
   }
   results.push({slot:k,status:'unconfirmed',code:error??'READBACK_MISMATCH'});
   return {status:'HOLD_WRITE_UNCONFIRMED',record,results};
  }
  return {status:'SYNC_VERIFIED',record,results};
 }
 function inspect(){return serial(async()=>view(await scan(await scope('free'))))}
 function sync(){return serial(async()=>{const pin=await scope('free'),s=await scan(pin);if(s.blockers.length||!s.merged)return view(s);return publish(pin,s,s.merged)})}
 function enroll(enrollment,anchor){return serial(async()=>{
  const pin=await scope('free'),s=await scan(pin);
  if(s.blockers.length||s.merged)return view(s);
  // Local-only evidence cannot qualify a remote free enrollment.
  if(slots.length<2)return {...view(s),status:'HOLD_NO_REMOTE'};
  return publish(pin,s,createEnrollment(enrollment,anchor));
 })}
 // An admission is for a caller-supplied logical output ID, not a gesture policy.
 // The runtime must bind actual output authority before calling. Tickets are private
 // local transaction context; never put account bindings into cloud ledger bytes.
 function reserveOutput({pool,outputId,now}){return serial(async()=>{
  const pin=await scope('free'),s=await scan(pin);
  if(s.blockers.length||!s.merged)return {...view(s),allow:false};
  if(slots.length<2||!slots.includes(pool?.split(':')[0]))return {allow:false,status:'HOLD_NO_REMOTE'};
  if(now<s.merged.updated||now>=s.merged.nextReset)return {allow:false,status:'HOLD_CLOCK_RECOVERY'};
  const next=reserve(s.merged,pool,outputId,now);
  if(next.decision!=='RESERVED')return {allow:false,status:next.decision};
  const synced=await publish(pin,s,next.record);
  if(synced.status!=='SYNC_VERIFIED')return {...synced,allow:false};
  await guard(pin);
  return {allow:true,status:'RESERVED',ticket:{pool,outputId,enrollment:next.record.enrollment,period:next.record.period,pin}};
 })}
 function settleOutput({ticket,outcome,now}){return serial(async()=>{
  // Caller owns the durable ticket and authoritative delivery evidence. A ticket
  // from a different scope or period never debits this record.
  const pin=await scope('free');
  if(!ticket?.pin||ticket.pin.mode!=='free'||ticket.pin.generation!==pin.generation||slots.some(k=>ticket.pin.bindings?.[k]!==pin.bindings[k]))return {status:'HOLD_ORIGINAL_SCOPE'};
  const s=await scan(pin);
  if(s.blockers.length||!s.merged)return view(s);
  if(s.merged.enrollment!==ticket.enrollment||s.merged.period!==ticket.period)return {status:'HOLD_ORIGINAL_PERIOD'};
  if(now<s.merged.updated||now>=s.merged.nextReset)return {status:'HOLD_CLOCK_RECOVERY'};
  const record=settle(s.merged,ticket.pool,ticket.outputId,outcome,now);
  // Even an idempotent terminal settlement may require completing a partial replica write.
  const synced=await publish(pin,s,record);
  return {...synced,settlement:outcome};
 })}
 // Premium inspection is metadata-only; no decoding, no content reads, no writes
 // of free ledger bytes. Caller must use a generation fence shared with admission.
 function cleanupPremium(){return serial(async()=>{
  const pin=await scope('premium'),results=[];
  for(const k of slots){
   try{
    const m=await meta(k,pin);
    if(m.status==='absent'){results.push({slot:k,status:'absent'});continue}
    if(!validMeta(m)){results.push({slot:k,status:'protected',reason:m.status});continue}
    await guard(pin);
    let error=null;try{await adapters[k].remove(pin.bindings[k],m)}catch(e){error=safeCode(e)}
    const after=await meta(k,pin);
    results.push({slot:k,status:after.status==='absent'?'removed':'cleanup_pending',...(error&&{code:error})});
   }catch(e){if(e?.code==='RDATA_MODE_CHANGED')throw e;results.push({slot:k,status:'cleanup_pending',code:safeCode(e)})}
  }
  return {status:results.every(r=>['removed','absent'].includes(r.status))?'CLEANUP_VERIFIED':'CLEANUP_PENDING',results};
 })}
 return {inspect,sync,enroll,cleanupPremium,reserveOutput,settleOutput};
}
