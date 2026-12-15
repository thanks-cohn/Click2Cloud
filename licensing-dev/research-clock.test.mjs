import {test} from "node:test";
import {researchClock} from "./research-clock.mjs";
import {leaseTiming,renewalTiming} from "./time-policy.mjs";
function checks(test){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({actual:a,expected:b}))};
 const anchor="2027-01-31T12:00:00Z";
 const lease={issuedAt:"2027-01-31T12:00:00Z",refreshAfter:"2027-02-01T12:00:00Z",expiresAt:"2027-02-03T12:00:00Z"};
 test("exact refresh and expiry edges",()=>{let c=researchClock(anchor);c.advanceMs(86400000-1);eq(leaseTiming(lease,c.now()),"VALID");c.advanceMs(1);eq(leaseTiming(lease,c.now()),"REFRESH_DUE");c.advanceMs(172800000-1);eq(leaseTiming(lease,c.now()),"REFRESH_DUE");c.advanceMs(1);eq(leaseTiming(lease,c.now()),"EXPIRED")});
 test("server and client clocks are independent",()=>{let a=researchClock(anchor),b=researchClock(anchor);a.advanceMs(86400000);eq(leaseTiming(lease,a.now()),"REFRESH_DUE");eq(leaseTiming(lease,b.now()),"VALID")});
 test("clock rollback cannot silently renew",()=>{let c=researchClock(anchor);c.advanceMs(-1);eq(leaseTiming(lease,c.now()),"CLOCK_SUSPECT");eq(renewalTiming({anchor,periodIndex:0},c.now()),{code:"RENEWAL_DEFERRED",periodIndex:0})});
 test("month end anchor preserved",()=>{let c=researchClock(anchor);c.setAnniversary(anchor,1);eq(c.iso(),"2027-02-28T12:00:00.000Z");eq(renewalTiming({anchor,periodIndex:0},c.now()),{code:"RENEW_ONCE",periodIndex:1});c.setAnniversary(anchor,2);eq(c.iso(),"2027-03-31T12:00:00.000Z")});
 test("missed periods produce only one renewal decision",()=>{let c=researchClock(anchor);c.setAnniversary(anchor,6);eq(renewalTiming({anchor,periodIndex:0},c.now()),{code:"RENEW_ONCE",periodIndex:6});eq(renewalTiming({anchor,periodIndex:6},c.now()),{code:"CURRENT_PERIOD",periodIndex:6})});
 test("suspect future clock defers renewal",()=>{let c=researchClock(anchor);c.setAnniversary(anchor,12);eq(renewalTiming({anchor,periodIndex:0},c.now(),{clockTrusted:false}),{code:"RENEWAL_DEFERRED",periodIndex:0})});
}
checks(test);
