// Isolated pure policy starter. Not integrated or security-qualified.
// Caller supplies authenticated state, canonical immutable destinationKey (provider/account/target identity), and durable serialized commits before dispatch.
// Do not call this from the Local or verified-premium fast path. Over-reserved pools deny new admission but retain existing reservations; late verified success clamps at zero.
export const POOLS=Object.freeze(["google_drive.right_click","google_drive.screenshot","dropbox.right_click","dropbox.screenshot","onedrive.right_click","onedrive.screenshot"]);
function rule(ok,code){if(!ok)throw Error(code)}

function id(s){return typeof s==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(s)}

function key(s){return typeof s==="string"&&s.length>0&&s.length<=512&&!/[\u0000-\u001f]/.test(s)}

function clone(s){return JSON.parse(JSON.stringify(s))}

export function poolOf(provider,action){if(provider==="local")return null;const p=provider+"."+action;rule(POOLS.includes(p),"UNCLASSIFIED_REMOTE");return p}

export function validate(s){
 rule(s&&id(s.periodId)&&s.remaining&&Array.isArray(s.entries),"LEDGER_INVALID");
 rule(Object.keys(s.remaining).length===6&&POOLS.every(p=>Number.isInteger(s.remaining[p])&&s.remaining[p]>=0&&s.remaining[p]<=10),"COUNTS_INVALID");
 const ids=new Set();
 for(const e of s.entries){rule(e&&id(e.id)&&id(e.periodId)&&POOLS.includes(e.pool)&&key(e.destinationKey)&&["reserved","confirmed","released"].includes(e.status)&&!ids.has(e.id),"ENTRY_INVALID");ids.add(e.id)}
 for(const p of POOLS){const confirmed=s.entries.filter(e=>e.periodId===s.periodId&&e.pool===p&&e.status==="confirmed").length;rule(s.remaining[p]<=Math.max(0,10-confirmed),"CONFIRMED_COUNT_INCONSISTENT")}
}

export function available(s,p){return Math.max(0,s.remaining[p]-s.entries.filter(e=>e.periodId===s.periodId&&e.pool===p&&e.status==="reserved").length)}

export function reserveGroups(state,outputs){
 rule(Array.isArray(outputs),"PLAN_INVALID");
 const decisions=[],seen=new Map(),groups=new Map(),conflicts=new Set(),badPools=new Set();
 for(const o of outputs){
  rule(o&&id(o.id),"OUTPUT_ID_INVALID");
  let p;try{p=poolOf(o.provider,o.action)}catch{p="unknown"}
  rule(key(o.destinationKey),"DESTINATION_ID_INVALID");
  const prior=seen.get(o.id);
  if(prior){if(prior.pool!==p||prior.destinationKey!==o.destinationKey){conflicts.add(o.id);badPools.add(prior.pool);badPools.add(p)}continue}
  seen.set(o.id,{...o,pool:p});
 }
 let next=null,ledgerError=null;
 const hasRemote=[...seen.values()].some(o=>POOLS.includes(o.pool));
 if(hasRemote){try{validate(state);next=clone(state)}catch(e){ledgerError=e.message}}
 for(const o of seen.values()){
  if(conflicts.has(o.id)){decisions.push({id:o.id,code:"OUTPUT_ID_CONFLICT"});continue}
  if(o.pool===null||o.pool==="unknown"){decisions.push({id:o.id,code:o.pool===null?"LOCAL_UNGATED":"UNCLASSIFIED_REMOTE"});continue}
  if(!groups.has(o.pool))groups.set(o.pool,[]);
  groups.get(o.pool).push(o);
 }
 for(const [pool,items] of groups){
  const existing=next?items.map(o=>next.entries.find(e=>e.id===o.id)):[];
  const conflict=badPools.has(pool)||existing.some((e,i)=>e&&(e.pool!==pool||e.destinationKey!==items[i].destinationKey));
  const code=conflict?"OUTPUT_ID_CONFLICT":ledgerError?"LEDGER_RECOVERY_REQUIRED":existing.some(Boolean)?"RECONCILE_EXISTING_GROUP":items.length>available(next,pool)?"GROUP_QUOTA_EXHAUSTED":"RESERVED";
  for(const o of items){if(code==="RESERVED")next.entries.push({id:o.id,pool,destinationKey:o.destinationKey,periodId:next.periodId,status:"reserved"});decisions.push({id:o.id,pool,code})}
 }
 if(next)validate(next);
 return {state:next??state,decisions,...(ledgerError?{ledgerError}:{})};
}

export function settle(state,outputId,result){
 validate(state);rule(["verified_success","definite_failure","ambiguous"].includes(result),"OUTCOME_INVALID");
 const next=clone(state),e=next.entries.find(e=>e.id===outputId);rule(e,"RESERVATION_NOT_FOUND");
 if(e.status!=="reserved"){
  if(result==="ambiguous")return {state:next,code:"STALE_OBSERVATION_IGNORED"};
  return {state:next,code:result===(e.status==="confirmed"?"verified_success":"definite_failure")?"ALREADY_SETTLED":"SETTLEMENT_CONFLICT_REVIEW"};
 }
 if(result==="ambiguous")return {state:next,code:"RESERVATION_RETAINED"};
 e.status=result==="verified_success"?"confirmed":"released";
 if(e.status==="confirmed"&&e.periodId===next.periodId)next.remaining[e.pool]=Math.max(0,next.remaining[e.pool]-1);
 validate(next);return {state:next,code:e.status==="confirmed"?"CONFIRMED":"RELEASED"};
}

export function mergeCompletePool(replicas){
 rule(Array.isArray(replicas)&&replicas.length>0,"EVIDENCE_REQUIRED");const ids=new Set();let min=10;
 for(const r of replicas){
  rule(r&&Array.isArray(r.confirmedIds)&&Number.isInteger(r.remaining)&&r.remaining>=0&&r.remaining<=10,"REPLICA_INVALID");
  rule(r.confirmedIds.every(id)&&new Set(r.confirmedIds).size===r.confirmedIds.length,"REPLICA_IDS_INVALID");
  rule(r.remaining<=Math.max(0,10-r.confirmedIds.length),"REPLICA_COUNT_INCONSISTENT");
  min=Math.min(min,r.remaining);for(const v of r.confirmedIds)ids.add(v)
 }
 return {remaining:Math.max(0,Math.min(min,10-ids.size)),confirmedIds:[...ids].sort()};
}

export function parseUtc(anchor){
 rule(typeof anchor==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(anchor),"DATE_INVALID");
 const normalized=anchor.includes(".")?anchor:anchor.replace("Z",".000Z"),d=new Date(anchor);
 rule(Number.isFinite(+d)&&d.toISOString()===normalized,"DATE_INVALID");return d;
}

export function anniversaryUtc(anchor,months){
 const d=parseUtc(anchor);rule(Number.isSafeInteger(months)&&months>=0&&months<=12000,"MONTH_INVALID");
 const r=new Date(+d),day=d.getUTCDate();r.setUTCDate(1);r.setUTCMonth(r.getUTCMonth()+months);
 const last=new Date(+r);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);r.setUTCDate(Math.min(day,last.getUTCDate()));return r.toISOString()
}

export function entitlementDecision(provider,status){if(provider==="local")return "LOCAL_UNGATED";rule(["google_drive","dropbox","onedrive"].includes(provider),"UNCLASSIFIED_REMOTE");if(status==="verified_premium")return "PREMIUM_BYPASS_RDATA";if(status==="conclusive_free")return "CHECK_RDATA";return "HOLD_REMOTE"}

export function paymentTransition(status){
 if(status==="partial_refund")return {license:"no_change",free:"no_change",review:true};
 if(["full_refund","lost_dispute"].includes(status))return {license:"revoke",free:"zero_until_anniversary"};
 if(status==="open_dispute")return {license:"suspend_new_leases",free:"hold"};
 if(["invalid_event","mismatched_event","unknown_event"].includes(status))return {license:"no_change",free:"no_change",review:true,code:"PAYMENT_EVIDENCE_REJECTED"};
 return {license:"no_change",free:"no_change",review:true,code:"PAYMENT_STATE_RECONCILE"};
}
