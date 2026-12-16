// Independent RData research domain. No Chrome, provider, network, or licensing imports.
// Not connected to the customer runtime. Inputs are already identified logical remote outputs;
// the policy for mapping gestures/multi-output plans to IDs remains an explicit integration gate.
export const CAP=10;
export const POOLS=Object.freeze(['google:right-click','google:screenshot','dropbox:right-click','dropbox:screenshot','onedrive:right-click','onedrive:screenshot']);
const bad=code=>{throw Error(code)};
// Clone canonical fields without depending on a storage representation.
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===[...keys].sort().join('|');
const copy=x=>({enrollment:x.enrollment,anchor:x.anchor,period:x.period,nextReset:x.nextReset,revision:x.revision,updated:x.updated,
 pools:Object.fromEntries(POOLS.map(k=>{const p=x.pools[k];return [k,{remaining:p.remaining,confirmed:[...p.confirmed],pending:[...p.pending],released:[...p.released]}]}))});
const id=x=>typeof x==='string'&&/^[A-Za-z0-9:_-]{1,128}$/.test(x);
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const validCount=x=>natural(x)&&x<=CAP;
const poolKey=k=>POOLS.includes(k);
const empty=()=>({remaining:CAP,confirmed:[],pending:[],released:[]});
const distinct=a=>Array.isArray(a)&&a.length<=4096&&a.every(id)&&new Set(a).size===a.length;
export function anniversary(anchor,offset){
 if(!date(anchor)||!natural(offset)||offset>12000)bad('INVALID_DATE');
 const d=new Date(anchor),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+offset);
 const end=new Date(d);end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);
 d.setUTCDate(Math.min(day,end.getUTCDate()));return d.toISOString();
}
export function currentPeriod(anchor,now){
 if(!date(anchor)||!date(now)||now<anchor)bad('CLOCK_RECOVERY_PENDING');
 const a=new Date(anchor),n=new Date(now);let i=(n.getUTCFullYear()-a.getUTCFullYear())*12+n.getUTCMonth()-a.getUTCMonth();
 if(anniversary(anchor,i)>now)i--;return i;
}
export function createEnrollment(enrollment,anchor){
 if(!id(enrollment)||!date(anchor))bad('INVALID_ENROLLMENT');
 return {enrollment,anchor,period:0,nextReset:anniversary(anchor,1),revision:0,updated:anchor,pools:Object.fromEntries(POOLS.map(k=>[k,empty()]))};
}
export function validate(record){
 if(!exact(record,['enrollment','anchor','period','nextReset','revision','updated','pools'])||!id(record.enrollment)||!date(record.anchor)||!date(record.updated)||!natural(record.period)||!natural(record.revision)||record.period>=12000||record.nextReset!==anniversary(record.anchor,record.period+1)||record.updated<anniversary(record.anchor,record.period)||record.updated>=record.nextReset||!record.pools||Object.keys(record.pools).sort().join('|')!==[...POOLS].sort().join('|'))bad('RECOVERY_PENDING');
 const all=new Set();
 for(const k of POOLS){
  const p=record.pools[k];if(!exact(p,['remaining','confirmed','pending','released'])||!validCount(p.remaining)||!distinct(p.confirmed)||!distinct(p.pending)||!distinct(p.released)||p.remaining>Math.max(0,CAP-p.confirmed.length))bad('RECOVERY_PENDING');
  for(const op of [...p.confirmed,...p.pending,...p.released]){if(all.has(op))bad('OPERATION_CONFLICT');all.add(op)}
 }
 return record;
}
function changed(record,now){
 if(!date(now)||now<record.updated||now>=record.nextReset||!natural(record.revision+1))bad('CLOCK_RECOVERY_PENDING');
 const r=copy(record);r.updated=now;r.revision++;return r;
}
export function available(record,key){
 validate(record);if(!poolKey(key))bad('POOL_UNKNOWN');
 const p=record.pools[key];return Math.max(0,p.remaining-p.pending.length);
}
function find(record,op){
 for(const key of POOLS)for(const state of ['confirmed','pending','released'])if(record.pools[key][state].includes(op))return {key,state};
 return null;
}
export function reserve(record,key,op,now){
 validate(record);if(!poolKey(key)||!id(op))bad('OPERATION_INVALID');
 const prior=find(record,op);
 if(prior){if(prior.key!==key)bad('OPERATION_CONFLICT');return {record,decision:prior.state==='pending'?'ALREADY_RESERVED':prior.state==='confirmed'?'ALREADY_CONFIRMED':'ALREADY_RELEASED'}}
 if(available(record,key)===0)return {record,decision:'DENY_FREE_EXHAUSTED'};
 const r=changed(record,now);r.pools[key].pending.push(op);validate(r);return {record:r,decision:'RESERVED'};
}
export function settle(record,key,op,outcome,now){
 validate(record);if(!poolKey(key)||!id(op)||!['verified_success','definitive_no_delivery','unknown'].includes(outcome))bad('OUTCOME_UNCLASSIFIED');
 const prior=find(record,op);if(!prior||prior.key!==key)bad('OPERATION_UNKNOWN');
 if(prior.state==='confirmed'){if(outcome==='definitive_no_delivery')bad('EVIDENCE_CONFLICT');return record}
 if(prior.state==='released'){if(outcome==='verified_success')bad('EVIDENCE_CONFLICT');return record}
 if(outcome==='unknown')return record;
 const r=changed(record,now),p=r.pools[key];p.pending=p.pending.filter(x=>x!==op);
 if(outcome==='verified_success'){p.confirmed.push(op);p.remaining=Math.max(0,p.remaining-1)}else p.released.push(op);
 return validate(r);
}
// This initial model accepts only complete, same-enrollment, same-period journals.
// Legacy baselines, conflicting schedules, inaccessible evidence and mixed accounts are not guessed.
export function reconcile(replicas){
 if(!Array.isArray(replicas)||!replicas.length||replicas.length>32)bad('RECOVERY_PENDING');
 const ids=new Set();for(const row of replicas){if(!id(row?.replicaId)||ids.has(row.replicaId)||!['local','remote'].includes(row.location))bad('RECOVERY_PENDING');ids.add(row.replicaId);validate(row.record)}
 const first=replicas[0].record;
 if(replicas.some(({record:r})=>r.enrollment!==first.enrollment||r.anchor!==first.anchor||r.period!==first.period||r.nextReset!==first.nextReset))bad('RECOVERY_PENDING');
 const total=r=>POOLS.reduce((n,k)=>n+r.pools[k].remaining,0);
 const remotes=replicas.filter(x=>x.location==='remote');
 const ranked=[...(remotes.length?remotes:replicas)].sort((a,b)=>total(a.record)-total(b.record)||b.record.nextReset.localeCompare(a.record.nextReset)||a.replicaId.localeCompare(b.replicaId));
 const result=copy(ranked[0].record);
 result.updated=replicas.map(x=>x.record.updated).sort().at(-1);result.revision=Math.max(...replicas.map(x=>x.record.revision));
 for(const k of POOLS){
  const ps=replicas.map(x=>x.record.pools[k]),union=field=>[...new Set(ps.flatMap(x=>x[field]))].sort();
  const confirmed=union('confirmed'),released=union('released');
  if(confirmed.some(x=>released.includes(x)))bad('EVIDENCE_CONFLICT');
  // Uncertain pending stays reserved. Terminal evidence wins over stale pending for the same ID.
  const pending=union('pending').filter(x=>!confirmed.includes(x)&&!released.includes(x));
  result.pools[k]={remaining:Math.max(0,Math.min(...ps.map(p=>p.remaining),CAP-confirmed.length)),confirmed,pending,released};
 }
 validate(result);return {record:result,dateSource:ranked[0].replicaId,provisional:remotes.length===0};
}
// Deliberately separate from caller's wall clock: a verified boundary is required.
// Return old-period journal so pending outcomes never debit the new period.
export function renew(record,now,{boundaryVerified=false}={}){
 validate(record);if(!date(now)||now<record.updated)bad('CLOCK_RECOVERY_PENDING');
 if(now<record.nextReset)return {record,priorPeriod:null,decision:'NOT_DUE'};
 if(boundaryVerified!==true)return {record,priorPeriod:null,decision:'HOLD_CLOCK_RECOVERY'};
 const period=currentPeriod(record.anchor,now);if(period<=record.period)bad('CLOCK_RECOVERY_PENDING');
 const next={...createEnrollment(record.enrollment,record.anchor),period,nextReset:anniversary(record.anchor,period+1),revision:record.revision+1,updated:now};
 return {record:validate(next),priorPeriod:copy(record),decision:'RENEWED'};
}
