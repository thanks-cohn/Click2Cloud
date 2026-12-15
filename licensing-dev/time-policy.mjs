// Shared pure timing policy. Accepts time from the caller; no clock override or mutable state.
import {parseUtc,anniversaryUtc,validate,POOLS} from "./policy.mjs";
export function leaseTiming({issuedAt,refreshAfter,expiresAt},now){
 const i=+parseUtc(issuedAt),r=+parseUtc(refreshAfter),e=+parseUtc(expiresAt);
 if(r-i!==86400000||e-i!==259200000||!Number.isSafeInteger(now))throw Error("LEASE_TIME_INVALID");
 if(now<i)return "CLOCK_SUSPECT";
 if(now>=e)return "EXPIRED";
 if(now>=r)return "REFRESH_DUE";
 return "VALID";
}
// Pure renewal decision: caller supplies trusted/sufficient clock evidence, keeps original anchor.
// Does not change credits or state, does not authenticate time or entitlement.
export function renewalTiming({anchor,periodIndex},now,{clockTrusted=true}={}){
 if(!Number.isSafeInteger(periodIndex)||periodIndex<0||!Number.isSafeInteger(now))throw Error("PERIOD_INVALID");
 const start=+parseUtc(anniversaryUtc(anchor,periodIndex)),next=+parseUtc(anniversaryUtc(anchor,periodIndex+1));
 if(!clockTrusted||now<start)return {code:"RENEWAL_DEFERRED",periodIndex};
 if(now<next)return {code:"CURRENT_PERIOD",periodIndex};
 const a=parseUtc(anchor),n=new Date(now);
 let index=(n.getUTCFullYear()-a.getUTCFullYear())*12+n.getUTCMonth()-a.getUTCMonth();
 if(now<+parseUtc(anniversaryUtc(anchor,index)))index--;
 return {code:"RENEW_ONCE",periodIndex:index};
}

// Atomic reducer for an already validated enrollment envelope.
// The store must commit envelope and journal together; no I/O or new enrollment here.
// A new period ID must be derived from the stable enrollment + index by the caller.
export function applyRenewal(envelope,now,{clockTrusted=true,periodIdFor}={}){
 validate(envelope.ledger);
 const decision=renewalTiming({anchor:envelope.anchor,periodIndex:envelope.periodIndex},now,{clockTrusted});
 if(decision.code!=="RENEW_ONCE")return {state:envelope,code:decision.code};
 if(typeof periodIdFor!=="function")throw Error("PERIOD_ID_FACTORY_REQUIRED");
 const periodId=periodIdFor(decision.periodIndex);
 if(periodId===envelope.ledger.periodId||envelope.ledger.entries.some(e=>e.periodId===periodId))throw Error("PERIOD_ID_COLLISION");
 const ledger={...envelope.ledger,periodId,remaining:Object.fromEntries(POOLS.map(p=>[p,10]))};
 validate(ledger);
 return {state:{...envelope,periodIndex:decision.periodIndex,ledger},code:"RENEW_ONCE"};
}
