// Isolated single-installation accounting transaction boundary.
// No global/distributed locks. Never hold a transaction during capture, upload, or network I/O.
// Store must implement transact(reducer): serialize across all local writers, atomically commit
// result.state, resolve only when durable; reject when commit is unknown. Reducer is synchronous.
// Adapter failure is not a debit or permission to dispatch. Retry/reconcile by original IDs.
import {reserveGroups,settle} from "./policy.mjs";
export function createAccounting(store){
 if(typeof store?.transact!=="function")throw Error("STORE_REQUIRED");
 return Object.freeze({
  async reserve(outputs){
   // In production dispatch explicitly selected Local independently, before this remote-only call.
   const local=outputs.filter(o=>o.provider==="local"),remote=outputs.filter(o=>o.provider!=="local");
   const locals=reserveGroups(null,local).decisions;
   if(!remote.length)return {decisions:locals};
   try{
    const result=await store.transact(state=>reserveGroups(state,remote));
    return {...result,decisions:[...locals,...result.decisions]};
   }catch{return {decisions:[...locals,...remote.map(o=>({id:o.id,code:"RESERVATION_COMMIT_UNCERTAIN"}))]}}
  },
  async settle(id,outcome){
   try{return await store.transact(state=>settle(state,id,outcome))}
   catch{return {code:"SETTLEMENT_COMMIT_UNCERTAIN"}}
  }
 });
}
// Candidate durable browser adapter: caller creates versioned IndexedDB database and object store.
// One readwrite transaction serializes all tabs/workers sharing the same store; resolve only on complete.
// No provider calls inside transaction. Existing state required; enrollment initialization is separate.
// Must qualify in installed Chrome, including worker termination and quota/storage faults.
export function indexedDbStore(db,{storeName="accounting",recordKey="ledger"}={}){
 return Object.freeze({
  transact(reduce){return new Promise((resolve,reject)=>{
   let tx,result,reason;
   try{
    tx=db.transaction(storeName,"readwrite",{durability:"strict"});
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(reason??tx.error??Error("TRANSACTION_ABORTED"));
    const store=tx.objectStore(storeName),get=store.get(recordKey);
    get.onsuccess=()=>{
     try{
      result=reduce(get.result);
      if(!result||!Object.hasOwn(result,"state"))throw Error("INVALID_REDUCER");
      if(result.state!=null)store.put(result.state,recordKey);
     }catch(e){reason=e;tx.abort()}
    };
   }catch(e){try{tx?.abort()}catch{}reject(e)}
  })}
 });
}
