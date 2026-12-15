import {test} from "node:test";
import {POOLS} from "./policy.mjs";
import {createAccounting} from "./accounting.mjs";
async function checks(test){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(JSON.stringify({actual:a,expected:b}))};
 const initial=()=>({periodId:"p1",remaining:Object.fromEntries(POOLS.map(p=>[p,10])),entries:[]});
 const output=(id,provider="google_drive")=>({id,provider,action:"right_click",destinationKey:provider+":root"});
 // In-memory serialized test double; not evidence of disk durability or browser transactions.
 function fixture(){let state=initial(),tail=Promise.resolve();return {transact(fn){const p=tail.then(()=>{let r=fn(JSON.parse(JSON.stringify(state)));state=JSON.parse(JSON.stringify(r.state));return r});tail=p.catch(()=>{});return p},snapshot:()=>JSON.parse(JSON.stringify(state))}}
 await test("100 concurrent calls through one serialized fixture admit ten",async()=>{const store=fixture(),a=createAccounting(store);const r=await Promise.all(Array.from({length:100},(_,i)=>a.reserve([output("a"+i)])));eq(r.flatMap(x=>x.decisions).filter(x=>x.code==="RESERVED").length,10)});
 await test("second coordinator recovers original reservation without redispatch",async()=>{const store=fixture(),a=createAccounting(store);await a.reserve([output("a")]);const b=createAccounting(store);eq((await b.reserve([output("a")])).decisions[0].code,"RECONCILE_EXISTING_GROUP");await b.settle("a","verified_success");eq(store.snapshot().remaining[POOLS[0]],9)});
 await test("commit uncertainty does not authorize remote and leaves Local eligible",async()=>{const a=createAccounting({transact:async()=>{throw Error("lost response")}});eq((await a.reserve([output("a"),output("b","local")])).decisions.map(d=>d.code),["LOCAL_UNGATED","RESERVATION_COMMIT_UNCERTAIN"])});
 await test("Local alone does not touch accounting store",async()=>{let n=0;const a=createAccounting({transact:async()=>{n++;throw Error("not allowed")}});eq((await a.reserve([output("a","local")])).decisions[0].code,"LOCAL_UNGATED");eq(n,0)});
 await test("same ID cannot be authorized as Local and remote",async()=>{let n=0;const a=createAccounting({transact:async()=>{n++;throw Error("unexpected")}});eq((await a.reserve([output("a"),output("a","local")])).decisions[0].code,"OUTPUT_ID_CONFLICT");eq(n,0)});
}
await checks(test);
