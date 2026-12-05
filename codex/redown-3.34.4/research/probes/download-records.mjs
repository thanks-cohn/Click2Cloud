// Disposable design model. No production data, transfer, or user paths.
const pageSize=40;
const terminalStates=new Set(['complete','failed','cancelled','interrupted','partial','uncertain']);

export class ProbeRecords {
 #rows=new Map();
 #sequence=0;
 #recordedAt=0;
 constructor(snapshot=[]){
  for(const row of snapshot){
   this.#rows.set(row.id,structuredClone(row));
   this.#sequence=Math.max(this.#sequence,row.sequence);
   this.#recordedAt=Math.max(this.#recordedAt,row.recordedAt);
  }
 }
 put(attempt,facts,now,{rejectWrite=false}={}){
  if(!attempt?.owned||!terminalStates.has(facts?.outcome))return null;
  if(rejectWrite)throw Error('FIXTURE_RECORD_WRITE_FAILED');
  const old=this.#rows.get(attempt.id);
  if(old)return old;
  const recordedAt=this.#recordedAt=Math.max(this.#recordedAt,now);
  const row={id:attempt.id,source:attempt.source,sequence:++this.#sequence,recordedAt,
   ...(facts.nativeId!=null?{nativeId:facts.nativeId}:{}),
   ...(facts.completedAt!=null?{completedAt:facts.completedAt}:{}),
   ...(facts.filename?{filename:facts.filename}:{}),
   ...(facts.path?{path:facts.path}:{}),
   outcome:facts.outcome};
  this.#rows.set(row.id,row);
  return row;
 }
 // Reference oracle. The installed IndexedDB probe below measures bounded
 // cursor cost independently of this in-memory sort.
 page({before=Infinity,source}={}){
  const eligible=[...this.#rows.values()].filter(row=>row.sequence<before&&(!source||row.source===source))
   .sort((a,b)=>b.recordedAt-a.recordedAt||b.sequence-a.sequence);
  const items=eligible.slice(0,pageSize);
  return {items,next:eligible.length>pageSize?items.at(-1).sequence:null};
 }
 snapshot(){return structuredClone([...this.#rows.values()]);}
}

export async function indexedPageProbe(factory){
 const request=req=>new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
 const opening=factory.open('redown-research-downloads-disposable',1);
 opening.onupgradeneeded=()=>{
  const store=opening.result.createObjectStore('records',{keyPath:'id'});
  store.createIndex('newest',['recordedAt','sequence']);
  store.createIndex('source',['source','recordedAt','sequence']);
 };
 const db=await request(opening);
 async function write(rows){
  const tx=db.transaction('records','readwrite'),store=tx.objectStore('records');
  const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
  store.clear();
  for(const row of rows)store.put(row);
  await done;
 }
 async function page({before,source}={}){
  const index=db.transaction('records').objectStore('records').index(source?'source':'newest');
  const lower=source?[source,0,0]:[0,0];
  const upper=source?[source,...(before??[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER])]:
   (before??[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER]);
  const cursor=index.openCursor(IDBKeyRange.bound(lower,upper,false,!!before),'prev');
  const rows=[]; let visits=0;
  const next=await new Promise((resolve,reject)=>{
   cursor.onerror=()=>reject(cursor.error);
   cursor.onsuccess=()=>{
    const entry=cursor.result;
    if(!entry)return resolve(null);
    visits++;
    if(rows.length===pageSize)return resolve(rows.at(-1).key);
    rows.push({key:source?entry.key.slice(1):entry.key,id:entry.value.id});
    entry.continue();
   };
  });
  return {ids:rows.map(row=>row.id),next,visits};
 }
 try{
  const counters=[];
  for(const count of [0,1,39,40,41,80,81]){
   const rows=Array.from({length:count},(_,i)=>({id:'fixture-'+i,recordedAt:17,sequence:i+1,source:i%2?'history':'direct'}));
   await write(rows);
   const pages=[];
   let next;
   do{
    const result=await page({before:next});
    pages.push(result);
    next=result.next;
   }while(next);
   const reversed=rows.map(row=>row.id).reverse();
   if(JSON.stringify(pages.flatMap(entry=>entry.ids))!==JSON.stringify(reversed)||pages.some(entry=>entry.visits>41))
    throw Error('Indexed keyset violated its ordering or visit bound');
   const filtered=await page({source:'history'});
   if(filtered.ids.join()!==rows.filter(row=>row.source==='history').reverse().slice(0,40).map(row=>row.id).join())
    throw Error('Independent source filter mismatch');
   if(count===81){
    await write([...rows,{id:'new-arrival',recordedAt:18,sequence:82,source:'history'}]);
    const after=await page({before:pages[0].next});
    if(after.ids.join()!==pages[1].ids.join())throw Error('New arrival displaced existing page');
   }
   counters.push({records:count,pages:pages.map(entry=>entry.ids.length),maxCursorVisits:Math.max(...pages.map(entry=>entry.visits)),
    firstFilteredPage:filtered.ids.length});
  }
  return counters;
 }finally{db.close();}
}

export const sharedEvidenceExport=row=>({source:row.source,outcome:row.outcome,
 ...(row.nativeId===undefined?{}:{nativeIdPresent:true}),pathKnown:!!row.path,filenameKnown:!!row.filename});
