import {createRouter} from './router.mjs';
import {test} from 'node:test';
async function checks(test){
 const eq=(a,b)=>{if(a!==b)throw Error(`${a} != ${b}`)};
 const req=(method,path)=>({method,path});
 await test("disabled environment",async()=>eq((await createRouter()(req("GET","/status"))).body.code,"ENVIRONMENT_DISABLED"));
 await test("checkout disabled even in sandbox",async()=>eq((await createRouter({}, {environment:"test"})(req("POST","/checkout"))).body.code,"PURCHASE_DISABLED"));
 await test("missing verifier and handler fail closed",async()=>eq((await createRouter({}, {environment:"test"})(req("GET","/status"))).body.code,"ADAPTER_NOT_CONFIGURED"));
 await test("unverified owner cannot reach handler",async()=>{let called=0;const r=createRouter({verify:{owner:()=>({verified:false})},handlers:{status:()=>{called++;return {status:200}}}},{environment:"test"});eq((await r(req("GET","/status"))).status,401);eq(called,0)});
 await test("invalid webhook cannot reach handler",async()=>{let called=0;const r=createRouter({verify:{stripe_signature:()=>null},handlers:{webhook:()=>{called++}}},{environment:"test"});eq((await r(req("POST","/stripe-webhook"))).status,401);eq(called,0)});
 await test("authenticated adapter failure is explicit unsettled",async()=>{const r=createRouter({verify:{owner:()=>({verified:true,environment:"test",kind:"owner",ownerId:"owner-fixture"})},handlers:{status:()=>{throw Error("private error")}}},{environment:"test"});eq((await r(req("GET","/status"))).body.code,"REQUEST_UNSETTLED")});
 await test("generic verified principal is not owner authorization",async()=>{const r=createRouter({verify:{owner:()=>({verified:true,environment:"test"})},handlers:{status:()=>({status:200})}},{environment:"test"});eq((await r(req("GET","/status"))).status,401)});
 await test("owner identity alone cannot refresh installation",async()=>{const r=createRouter({verify:{installation:()=>({verified:true,environment:"test",kind:"installation",ownerId:"owner-fixture"})},handlers:{refresh:()=>({status:200})}},{environment:"test"});eq((await r(req("POST","/refresh"))).status,401)});
 await test("live Stripe principal is rejected in sandbox",async()=>{const r=createRouter({verify:{stripe_signature:()=>({verified:true,environment:"test",kind:"stripe_signature",accountId:"acct-test",eventId:"evt-test",livemode:true})},handlers:{webhook:()=>({status:200})}},{environment:"test"});eq((await r(req("POST","/stripe-webhook"))).status,401)});
}
await checks(test);
