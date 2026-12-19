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
      if(result.state!=null && result.changed!==false)store.put(result.state,recordKey);
     }catch(e){reason=e;tx.abort()}
    };
   }catch(e){try{tx?.abort()}catch{}reject(e)}
  })}
 });
}

// One transaction per local decision. No network requests inside a transaction.
export async function transact(reducer) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('redown-rdata-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('accounting');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try { return await indexedDbStore(db).transact(reducer); }
  finally { db.close(); }
}
