import { anniversary,currentPeriod,reconcileCompletePool,admission,settleReservation } from "./accounting.mjs";
function runReferenceTests(){
 let count=0;
 function eq(actual,expected){if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error("Mismatch: "+JSON.stringify({actual,expected}));count++;}
 function rejects(fn){let failed=false;try{fn();}catch{failed=true;}if(!failed)throw Error("Expected rejection");count++;}
 eq(anniversary("2027-01-31T09:45:10.000Z",1),"2027-02-28T09:45:10.000Z");
 eq(anniversary("2027-01-31T09:45:10.000Z",2),"2027-03-31T09:45:10.000Z");
 eq(anniversary("2028-01-31T00:00:00.000Z",1),"2028-02-29T00:00:00.000Z");
 eq(currentPeriod("2027-01-31T00:00:00.000Z","2027-04-30T00:00:00.000Z").index,3);
 eq(currentPeriod("2027-01-31T09:00:00.000Z","2027-02-28T08:59:59.000Z").index,0);
 rejects(()=>currentPeriod("2027-01-31T00:00:00.000Z","2027-01-30T00:00:00.000Z"));
 for(const cap of [0,1,5,10,20,50]){
  for(let used=0;used<=cap;used++){const ids=Array.from({length:used},(_,i)=>"id-"+i);eq(reconcileCompletePool(cap,[{remaining:cap-used,complete:true,confirmed_ids:ids},{remaining:cap-used,complete:true,confirmed_ids:ids}]).remaining,cap-used);}
 }
 eq(reconcileCompletePool(10,[{remaining:9,complete:true,confirmed_ids:["a"]},{remaining:9,complete:true,confirmed_ids:["b"]}]),{remaining:8,confirmed_ids:["a","b"]});
 eq(reconcileCompletePool(20,[{remaining:7,complete:true,confirmed_ids:["a"]}]).remaining,7);
 rejects(()=>reconcileCompletePool(10,[{remaining:8,complete:false,confirmed_ids:[]}]));
 rejects(()=>reconcileCompletePool(10,[{remaining:11,complete:true,confirmed_ids:[]}]));
 for(const s of ["premium_valid","premium_expired_unknown","free_recovery_pending","premium_retired_or_suspended","free_ready","unknown"])eq(admission("local",s,0),"ALLOW_LOCAL");
 eq(admission("remote","premium_valid",0),"ALLOW_PREMIUM");
 eq(admission("remote","premium_expired_unknown",10),"HOLD_PREMIUM_VERIFICATION");
 eq(admission("remote","free_recovery_pending",10),"HOLD_RDATA_RECOVERY");
 eq(admission("remote","free_ready",0),"DENY_FREE_EXHAUSTED");
 eq(admission("remote","free_ready",1),"RESERVE_FREE");
 eq(settleReservation("reserved","unknown"),"reserved");
 eq(settleReservation("reserved","verified_success"),"confirmed");
 eq(settleReservation("reserved","definitive_no_delivery"),"released");
 eq(settleReservation("confirmed","verified_success"),"confirmed");
 rejects(()=>settleReservation("released","verified_success"));
 return count;
}
console.log(JSON.stringify({reference_assertions_passed:runReferenceTests()}));
