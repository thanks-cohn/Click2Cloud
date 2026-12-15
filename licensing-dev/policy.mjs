// Pure development starter, NOT integrated. Caller must serialize and durably persist before effects.
// Merge requires caller-validated same enrollment/period and complete journals.
// Entitlement/payment inputs must be independently authenticated. No live I/O.
export const POOLS=["google_drive.right_click","google_drive.screenshot","dropbox.right_click","dropbox.screenshot","onedrive.right_click","onedrive.screenshot"];
function requireRule(ok,code){if(!ok)throw Error(code)}

function validId(id){return typeof id==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(id)}

export function poolOf(provider,action){if(provider==="local")return null;const p=provider+"."+action;requireRule(POOLS.includes(p),"UNCLASSIFIED_REMOTE");return p}

export function validate(s){
 requireRule(s&&validId(s.periodId)&&s.remaining&&Array.isArray(s.entries),"LEDGER_INVALID");
 requireRule(Object.keys(s.remaining).length===6&&POOLS.every(p=>Number.isInteger(s.remaining[p])&&s.remaining[p]>=0&&s.remaining[p]<=10),"COUNTS_INVALID");
 const ids=new Set();for(const e of s.entries){requireRule(e&&validId(e.id)&&validId(e.periodId)&&POOLS.includes(e.pool)&&["reserved","confirmed","released"].includes(e.status)&&!ids.has(e.id),"ENTRY_INVALID");ids.add(e.id)}
 for(const p of POOLS)requireRule(s.entries.filter(e=>e.periodId===s.periodId&&e.pool===p&&e.status==="reserved").length<=s.remaining[p],"RESERVATION_OVERFLOW");
}

export function reserveGroups(state,outputs){
 validate(state);requireRule(Array.isArray(outputs),"PLAN_INVALID");
 const next=JSON.parse(JSON.stringify(state)),decisions=[],groups=new Map(),seen=new Map();
 for(const o of outputs){
  requireRule(o&&validId(o.id),"OUTPUT_ID_INVALID");let p;try{p=poolOf(o.provider,o.action)}catch{p="unknown"}
  if(seen.has(o.id)){requireRule(seen.get(o.id)===p,"OUTPUT_ID_CONFLICT");continue}seen.set(o.id,p);
  if(p===null||p==="unknown"){decisions.push({id:o.id,code:p===null?"LOCAL_UNGATED":"UNCLASSIFIED_REMOTE"});continue}
  if(!groups.has(p))groups.set(p,[]);groups.get(p).push(o.id);
 }
 for(const [pool,ids] of groups){
  const existing=ids.map(id=>next.entries.find(e=>e.id===id));
  const held=next.entries.filter(e=>e.pool===pool&&e.periodId===next.periodId&&e.status==="reserved").length;
  const code=existing.some(Boolean)?"RECONCILE_EXISTING_GROUP":ids.length>next.remaining[pool]-held?"GROUP_QUOTA_EXHAUSTED":"RESERVED";
  for(const id of ids){if(code==="RESERVED")next.entries.push({id,pool,periodId:next.periodId,status:"reserved"});decisions.push({id,pool,code})}
 }
 validate(next);return {state:next,decisions};
}

export function settle(state,id,result){
 validate(state);requireRule(["verified_success","definite_failure","ambiguous"].includes(result),"OUTCOME_INVALID");
 const next=JSON.parse(JSON.stringify(state)),e=next.entries.find(e=>e.id===id);requireRule(e,"RESERVATION_NOT_FOUND");
 if(e.status!=="reserved"){requireRule(result===(e.status==="confirmed"?"verified_success":"definite_failure"),"SETTLEMENT_CONFLICT");return {state:next,code:"ALREADY_SETTLED"}}
 if(result==="ambiguous")return {state:next,code:"RESERVATION_RETAINED"};
 e.status=result==="verified_success"?"confirmed":"released";
 if(e.status==="confirmed"&&e.periodId===next.periodId)next.remaining[e.pool]--;
 validate(next);return {state:next,code:e.status==="confirmed"?"CONFIRMED":"RELEASED"};
}

export function mergeCompletePool(replicas){
 requireRule(Array.isArray(replicas)&&replicas.length>0,"EVIDENCE_REQUIRED");const ids=new Set();let min=10;
 for(const r of replicas){requireRule(r&&Array.isArray(r.confirmedIds)&&Number.isInteger(r.remaining)&&r.remaining>=0&&r.remaining<=10,"REPLICA_INVALID");requireRule(r.confirmedIds.every(validId)&&new Set(r.confirmedIds).size===r.confirmedIds.length,"REPLICA_IDS_INVALID");min=Math.min(min,r.remaining);for(const id of r.confirmedIds)ids.add(id)}
 return {remaining:Math.max(0,Math.min(min,10-ids.size)),confirmedIds:[...ids].sort()};
}

export function anniversaryUtc(anchor,months){
 const d=new Date(anchor);requireRule(typeof anchor==="string"&&Number.isFinite(+d)&&Number.isSafeInteger(months)&&months>=0&&months<=12000,"DATE_INVALID");const r=new Date(+d),day=d.getUTCDate();r.setUTCDate(1);r.setUTCMonth(r.getUTCMonth()+months);const last=new Date(+r);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);r.setUTCDate(Math.min(day,last.getUTCDate()));return r.toISOString();
}

export function entitlementDecision(provider,status){if(provider==="local")return "LOCAL_UNGATED";requireRule(["google_drive","dropbox","onedrive"].includes(provider),"UNCLASSIFIED_REMOTE");if(status==="verified_premium")return "PREMIUM_BYPASS_RDATA";if(status==="conclusive_free")return "CHECK_RDATA";return "HOLD_REMOTE"}

export function paymentTransition(status){if(status==="partial_refund")return {license:"no_change",free:"no_change",review:true};if(["full_refund","lost_dispute"].includes(status))return {license:"revoke",free:"zero_until_anniversary"};if(status==="open_dispute")return {license:"suspend_new_leases",free:"hold"};return {license:"no_change",free:"no_change"}}
