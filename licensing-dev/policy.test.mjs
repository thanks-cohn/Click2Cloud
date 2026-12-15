import {POOLS,reserveGroups,settle,mergeCompletePool,anniversaryUtc,entitlementDecision,paymentTransition} from './policy.mjs';
import {test} from 'node:test';
function checks(test){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({actual:a,expected:b}))};
 const init=()=>({periodId:"period-1",remaining:Object.fromEntries(POOLS.map(p=>[p,10])),entries:[]});
 const out=(id,provider="google_drive",action="right_click")=>({id,provider,action});
 test("distinct outputs debit separately; duplicate IDs dedup",()=>{let r=reserveGroups(init(),[out("a"),out("a"),out("b")]);eq(r.decisions.length,2);let s=settle(r.state,"a","verified_success").state;s=settle(s,"b","verified_success").state;eq(s.remaining[POOLS[0]],8)});
 test("group denial does not block Local and Dropbox",()=>{let s=init();s.remaining[POOLS[0]]=1;let r=reserveGroups(s,[out("a"),out("b"),out("c","local"),out("d","dropbox")]);eq(r.decisions.map(d=>d.code).sort(),["GROUP_QUOTA_EXHAUSTED","GROUP_QUOTA_EXHAUSTED","LOCAL_UNGATED","RESERVED"].sort());eq(r.state.entries.length,1)});
 test("old period settlement cannot debit new period",()=>{let s=reserveGroups(init(),[out("a")]).state;s.periodId="period-2";eq(settle(s,"a","verified_success").state.remaining[POOLS[0]],10)});
 test("ambiguous survives JSON round trip; failure releases once",()=>{let s=reserveGroups(init(),[out("a")]).state;s=JSON.parse(JSON.stringify(s));let r=settle(s,"a","ambiguous");eq(r.state.entries[0].status,"reserved");r=settle(r.state,"a","definite_failure");eq(settle(r.state,"a","definite_failure").code,"ALREADY_SETTLED");eq(r.state.remaining[POOLS[0]],10)});
 test("replay never redispatches; debit idempotent",()=>{let s=reserveGroups(init(),[out("a")]).state;eq(reserveGroups(s,[out("a")]).decisions[0].code,"RECONCILE_EXISTING_GROUP");s=settle(s,"a","verified_success").state;eq(settle(s,"a","verified_success").state.remaining[POOLS[0]],9)});
 test("100 serialized requests authorize at most ten",()=>{let s=init(),n=0;for(let i=0;i<100;i++){let r=reserveGroups(s,[out("a"+i)]);s=r.state;n+=r.decisions[0].code==="RESERVED"?1:0}eq(n,10)});
 test("complete pool merge unique union",()=>{eq(mergeCompletePool([{remaining:8,confirmedIds:["a","b"]},{remaining:8,confirmedIds:["b","c"]}]),{remaining:7,confirmedIds:["a","b","c"]})});
 test("UTC month-end clamp and leap year",()=>{eq(anniversaryUtc("2027-01-31T12:00:00Z",1),"2027-02-28T12:00:00.000Z");eq(anniversaryUtc("2027-01-31T12:00:00Z",2),"2027-03-31T12:00:00.000Z");eq(anniversaryUtc("2028-01-31T12:00:00Z",1),"2028-02-29T12:00:00.000Z")});
 test("entitlement priority",()=>{eq(entitlementDecision("local","expired"),"LOCAL_UNGATED");eq(entitlementDecision("onedrive","verified_premium"),"PREMIUM_BYPASS_RDATA");eq(entitlementDecision("dropbox","expired"),"HOLD_REMOTE")});
 test("partial refund retains premium; full refund and lost dispute revoke",()=>{eq(paymentTransition("partial_refund"),{license:"no_change",free:"no_change",review:true});eq(paymentTransition("lost_dispute"),paymentTransition("full_refund"));eq(paymentTransition("invalid_event"),{license:"no_change",free:"no_change"})});
}
checks(test);
