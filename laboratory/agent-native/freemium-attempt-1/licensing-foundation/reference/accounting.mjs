// Pure research/reference model only; NOT runtime, storage, crypto, or provider implementation.
export function anniversary(anchor, offset) {
 const a=new Date(anchor);
 if(!Number.isSafeInteger(offset)||offset<0||offset>12000||!Number.isFinite(a.getTime()))throw Error("INVALID_DATE");
 const d=new Date(a);const day=a.getUTCDate();
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+offset);
 const end=new Date(d);end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);
 d.setUTCDate(Math.min(day,end.getUTCDate()));
 return d.toISOString();
}

export function currentPeriod(anchor, now) {
 const a=new Date(anchor),n=new Date(now);
 if(!Number.isFinite(a.getTime())||!Number.isFinite(n.getTime())||n<a)throw Error("CLOCK_RECOVERY_PENDING");
 let i=(n.getUTCFullYear()-a.getUTCFullYear())*12+n.getUTCMonth()-a.getUTCMonth();
 if(Date.parse(anniversary(anchor,i))>n.getTime())i--;
 return {index:i,start:anniversary(anchor,i),next:anniversary(anchor,i+1)};
}

export function reconcileCompletePool(cap, replicas) {
 if(!Number.isSafeInteger(cap)||cap<0||!Array.isArray(replicas)||replicas.length===0)throw Error("RECOVERY_PENDING");
 const ids=new Set();let min=cap;
 for(const row of replicas){
  if(row.complete!==true||!Number.isSafeInteger(row.remaining)||row.remaining<0||row.remaining>cap||!Array.isArray(row.confirmed_ids))throw Error("RECOVERY_PENDING");
  for(const id of row.confirmed_ids){if(typeof id!=="string"||!id||id.length>128)throw Error("RECOVERY_PENDING");ids.add(id);}
  min=Math.min(min,row.remaining);
 }
 return {remaining:Math.max(0,Math.min(min,cap-ids.size)),confirmed_ids:[...ids].sort()};
}

export function admission(destination, entitlement, available) {
 if(destination==="local")return "ALLOW_LOCAL";
 if(destination!=="remote")throw Error("DESTINATION_UNCLASSIFIED");
 if(entitlement==="premium_valid")return "ALLOW_PREMIUM";
 if(entitlement==="premium_expired_unknown")return "HOLD_PREMIUM_VERIFICATION";
 if(entitlement==="free_recovery_pending")return "HOLD_RDATA_RECOVERY";
 if(entitlement==="premium_retired_or_suspended")return "HOLD_PREMIUM_RECOVERY";
 if(entitlement!=="free_ready")return "HOLD_UNCLASSIFIED_ENTITLEMENT";
 if(!Number.isSafeInteger(available)||available<0)throw Error("RECOVERY_PENDING");
 return available>0?"RESERVE_FREE":"DENY_FREE_EXHAUSTED";
}

export function settleReservation(state,outcome) {
 if(!["reserved","confirmed","released"].includes(state))throw Error("RESERVATION_INVALID");
 if(!["verified_success","definitive_no_delivery","unknown"].includes(outcome))throw Error("OUTCOME_UNCLASSIFIED");
 if(state==="confirmed") {if(outcome==="definitive_no_delivery")throw Error("EVIDENCE_CONFLICT");return "confirmed";}
 if(state==="released") {if(outcome==="verified_success")throw Error("EVIDENCE_CONFLICT");return "released";}
 return outcome==="verified_success"?"confirmed":outcome==="definitive_no_delivery"?"released":"reserved";
}
