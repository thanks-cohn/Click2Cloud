// RESEARCH ONLY. Never import into redown-mini/src or production Edge Functions.
// Both sides receive independent clocks; tests may advance them together or separately.
// No global Date patching, network endpoint, browser command, or customer preference.
import {parseUtc,anniversaryUtc} from "./policy.mjs";
export function researchClock(initialUtc){
 let instant=+parseUtc(initialUtc);
 return Object.freeze({
  now:()=>instant,
  iso:()=>new Date(instant).toISOString(),
  set:utc=>(instant=+parseUtc(utc)),
  advanceMs:ms=>{if(!Number.isSafeInteger(ms)||!Number.isSafeInteger(instant+ms)||!Number.isFinite(+new Date(instant+ms)))throw Error("CLOCK_RANGE_INVALID");return instant+=ms},
  // Calendar advance from an explicit original anchor, avoiding cumulative month-end drift.
  setAnniversary:(anchor,months)=>(instant=+parseUtc(anniversaryUtc(anchor,months)))
 });
}
