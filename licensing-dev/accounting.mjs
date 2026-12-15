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
   // Validate the full plan before separating paths, so a colliding ID cannot
   // be authorized once as Local and once as remote. No ledger needed for preflight.
   const preflight=reserveGroups(null,outputs).decisions;
   if(!preflight.some(d=>d.code==="LEDGER_RECOVERY_REQUIRED"))return {decisions:preflight};
   try{return await store.transact(state=>reserveGroups(state,outputs))}
   catch{return {decisions:preflight.map(d=>d.code==="LEDGER_RECOVERY_REQUIRED"?{...d,code:"RESERVATION_COMMIT_UNCERTAIN"}:d)}}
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
