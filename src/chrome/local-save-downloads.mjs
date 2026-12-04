import {storageFull} from './storage-full.mjs';
import {acquireSource,browserSourceAccess,sanitizeFilename} from '../basic/lib/source.js';
import {passiveObservation} from '../core/boundary-observation.mjs';

export const localDownloadsChannel = 'redown-local-downloads';
export const localDownloadsPageSize = 30;
const database = 'redown-local-downloads-v1';
const pendingStates = ['preparing','dispatching','pending','unconfirmed'];
const browserError = value => /^[A-Z][A-Z_]{1,63}$/.test(value ?? '') ? value : undefined;
const markerFor = id => 'redown=' + id;
const nativeMarker = item => /^data:[^,]+;redown=([a-z0-9-]+);base64,/i.exec(item.url??'')?.[1];
const readRequest = request => new Promise((resolve,reject) => {
 request.onsuccess = () => resolve(request.result);
 request.onerror = () => reject(request.error);
});

function createStore(indexedDB) {
 let opening;
 function open() {
  if (opening) return opening;
  const request = indexedDB.open(database,1);
  let blocked=false;
  request.onupgradeneeded = () => {
   if(blocked){request.transaction.abort();return;}
   const store = request.result.createObjectStore('outputs',{keyPath:'id'});
   store.createIndex('chronology',['createdAt','id']);
   store.createIndex('downloadId','downloadId',{unique:true});
   store.createIndex('state','state');
  };
  const forget=()=>{if(opening===pending)opening=undefined;};
  const pending=new Promise((resolve,reject)=>{
   request.onblocked=()=>{blocked=true;reject(Error('LOCAL_DOWNLOAD_STORAGE_UNAVAILABLE'));};
   request.onerror=()=>{forget();reject(request.error);};
   request.onsuccess=()=>{
    const db=request.result;
    if(blocked){db.close();forget();return;}
    db.onclose=forget;
    db.onversionchange=()=>{db.close();forget();};
    resolve(db);
   };
  });
  opening=pending;
  return opening;
 }
 async function run(mode,work) {
  const tx = (await open()).transaction('outputs',mode);
  const saved = new Promise((resolve,reject) => {
   tx.oncomplete = resolve;
   tx.onabort = () => reject(tx.error ?? Error('LOCAL_DOWNLOAD_STORAGE_UNAVAILABLE'));
  });
  try {
   const value = await work(tx.objectStore('outputs'));
   await saved;
   return value;
  } catch (error) {
   try { tx.abort(); } catch {}
   await saved.catch(()=>{});
   throw error;
  }
 }
 return {
  begin: row => run('readwrite', async store => {
   const prior=await readRequest(store.get(row.id));
   if (prior) return {row:prior,created:false};
   await readRequest(store.add(row));
   return {row,created:true};
  }),
  get: id => run('readonly',store => readRequest(store.get(id))),
  byDownloadId: id => run('readonly',store => readRequest(store.index('downloadId').get(id))),
  patch: (id,update) => run('readwrite', async store => {
   const prior = await readRequest(store.get(id));
   if (!prior) return;
   const next = update(prior);
   if (!next) return {row:prior,changed:false};
   await readRequest(store.put(next));
   return {row:next,changed:true};
  }),
  async list(requestedPage) {
   return run('readonly',async store => {
    const total = await readRequest(store.count());
    const pages = Math.max(1,Math.ceil(total/localDownloadsPageSize));
    const page = Math.min(requestedPage,pages);
    const rows = [], skip = (page-1)*localDownloadsPageSize;
    await new Promise((resolve,reject) => {
     const request = store.index('chronology').openCursor(null,'prev');
     let first = true;
     request.onerror = () => reject(request.error);
     request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || rows.length === localDownloadsPageSize) { resolve(); return; }
      if (first && skip) { first = false; cursor.advance(skip); return; }
      first = false;
      rows.push(cursor.value);
      cursor.continue();
     };
    });
    return {page,pages,total,rows};
   });
  },
  unresolved: () => run('readonly',async store => (await Promise.all(pendingStates.map(state =>
   readRequest(store.index('state').getAll(state))))).flat()),
 };
}

function dataURL(id,bytes,mime) {
 let base64;
 if (typeof bytes.toBase64 === 'function') base64=bytes.toBase64();
 else {
  const chunks=[];
  for (let start=0;start<bytes.length;start+=8192) chunks.push(String.fromCharCode(...bytes.subarray(start,start+8192)));
  base64=btoa(chunks.join(''));
 }
 const type=/^[a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*$/i.test(mime)?mime:'application/octet-stream';
 return `data:${type};${markerFor(id)};base64,${base64}`;
}

export function createLocalSaveDownloads({chrome,indexedDB=globalThis.indexedDB,clock=Date.now,observe=()=>{},onVerified=()=>{},onStorageFull=()=>{},noticeSession=()=>undefined,
 acquire=(input,signal)=>acquireSource(input,{signal,includePreview:false,hasAccess:browserSourceAccess(chrome.permissions)})}) {
 const store=createStore(indexedDB), active=new Set(), downloads=chrome.downloads;
 function changed(row) {
  try { void Promise.resolve(chrome.runtime.sendMessage?.({channel:localDownloadsChannel+'-changed'})).catch(()=>{}); } catch {}
  try { void Promise.resolve(observe(row)).catch(()=>{}); } catch {}
 }
 async function patch(id,fields) {
  let newlyComplete=false,newlyFull=false;
  const result=await store.patch(id,prior=>{
   const changes=typeof fields==='function'?fields(prior):fields;
   if (!changes || Object.keys(changes).every(key=>Object.is(changes[key],prior[key]))) return;
   newlyComplete=prior.state!=='complete'&&changes.state==='complete';
   newlyFull=!storageFull('local',prior.error)&&storageFull('local',changes.error);
   return {...prior,...changes,updatedAt:clock()};
  });
  if (result?.changed) {
   changed(result.row);
   // Only the transaction that first commits Chrome's confirmed completion emits Success.
   if(newlyFull){try{void Promise.resolve(onStorageFull(result.row)).catch(()=>{});}catch{}}
   if(newlyComplete){try{void Promise.resolve(onVerified(result.row)).catch(()=>{});}catch{}}
  }
  return result?.row;
 }
 function ownership(item,id) {
  return item?.byExtensionId===chrome.runtime.id && nativeMarker(item)===id;
 }
 function nativeResult(id,item) {
  return patch(id,prior=>{
   if (prior.downloadId!==undefined && prior.downloadId!==item.id) return;
   // The current Chrome item wins over an event from an older state. A
   // recorded completion remains historical evidence even if the file moves.
   if (prior.state==='complete' || ['canceled','interrupted'].includes(prior.state) && item.state==='in_progress') return;
   const filename=item.filename?.split(/[\\/]/).at(-1);
   const sizeMismatch=item.state==='complete'&&Number.isSafeInteger(item.fileSize)&&item.fileSize>=0&&item.fileSize!==prior.bytes;
   return {downloadId:item.id,...(filename?{filename,lastLocation:item.filename}:{}),
    state:sizeMismatch?'failed':item.state==='complete'?'complete':item.state==='interrupted'?
     (item.error==='USER_CANCELED'?'canceled':'interrupted'):'pending',
    error:sizeMismatch?'LOCAL_DOWNLOAD_SIZE_MISMATCH':browserError(item.error)};
  });
 }
 async function inspect(id,downloadId) {
  const [item]=await downloads.search({id:downloadId});
  if (!ownership(item,id)) return patch(id,prior=>prior.state==='complete'||prior.state==='interrupted'||prior.state==='canceled'?undefined:
   {state:'unconfirmed',error:'CHROME_DOWNLOAD_ITEM_UNAVAILABLE'});
  return nativeResult(id,item);
 }
 async function reconcile(row) {
  if (active.has(row.id)) return;
  if (row.downloadId!==undefined) return inspect(row.id,row.downloadId);
  if (row.state==='preparing') return patch(row.id,{state:'interrupted',error:'LOCAL_SOURCE_INTERRUPTED'});
  const matches=(await downloads.search({urlRegex:`^data:[^,]+;${markerFor(row.id)};base64,`,limit:2})).filter(item=>ownership(item,row.id));
  return matches.length===1 ? nativeResult(row.id,matches[0]) :
   patch(row.id,{state:'unconfirmed',error:'CHROME_DOWNLOAD_ID_UNAVAILABLE'});
 }
 async function reconcilePending() {
  if (!downloads?.search) return;
  const rows=await store.unresolved();
  // Reconciliation only reads Chrome and never sends another download.
  for (const row of rows) await reconcile(row).catch(()=>{});
 }
 async function deliver({id=crypto.randomUUID(),operationId=id,sourceType,requestedFilename,source,onAccepted,origin}) {
  if (active.has(id)) return {state:'pending',id,operationId};
  active.add(id);
  try {
   const at=clock();
   const {row,created}=await store.begin({id,operationId,sourceType,filename:requestedFilename??'download',
    ...(Number.isInteger(origin?.windowId)?{originWindowId:origin.windowId}:{}),
    ...(Number.isInteger(origin?.tabId??origin?.id)?{originTabId:origin.tabId??origin.id}:{}),
    createdAt:at,updatedAt:at,state:'preparing'});
   if (!created) return row;
   changed(row);
   let asset;
   try {
    asset=await source();
   } catch (error) {
    return patch(id,{state:'failed',error:browserError(error.code)??'LOCAL_SOURCE_FAILED'});
   }
   const filename=sanitizeFilename(asset.filename??requestedFilename,asset.mime);
   let originSession;
   try { originSession=noticeSession(); } catch {}
   await patch(id,{state:'dispatching',filename,bytes:asset.bytes.byteLength,...(originSession?{originSession}:{})});
   passiveObservation(onAccepted);
   let downloadId;
   try {
    downloadId=await downloads.download({url:dataURL(id,asset.bytes,asset.mime),filename,conflictAction:'uniquify',saveAs:false});
   } catch {
    return patch(id,prior=>prior.downloadId===undefined?{state:'failed',error:'CHROME_DOWNLOAD_REJECTED'}:undefined);
   }
   if (!Number.isInteger(downloadId)) return patch(id,prior=>prior.downloadId===undefined?
    {state:'unconfirmed',error:'CHROME_DOWNLOAD_ID_UNAVAILABLE'}:undefined);
   const accepted=await patch(id,prior=>prior.downloadId===undefined?{downloadId,state:'pending'}:undefined);
   return inspect(id,downloadId).catch(()=>accepted);
  } finally { active.delete(id); }
 }
 downloads?.onCreated?.addListener(item=>{
  const id=item.byExtensionId===chrome.runtime.id&&nativeMarker(item);
  if (id) void nativeResult(id,item).catch(()=>{});
 });
 downloads?.onChanged?.addListener(delta=>{
  if (!delta.state && !delta.filename) return;
  void store.byDownloadId(delta.id).then(row=>row&&inspect(row.id,delta.id)).catch(()=>{});
 });
 return {list:page=>store.list(page),read:id=>store.get(id),reconcilePending,
  click(info,tab,onAccepted) {
   const sourceType=['image','video','audio'].includes(info.mediaType)?info.mediaType:info.srcUrl?'image':'link';
   return deliver({sourceType,onAccepted,origin:tab,source:()=>acquire({sourceUrl:info.srcUrl||info.linkUrl||'',hostUrl:info.pageUrl||tab?.url||''})});
  },
  saveSource({url,filename,bytes,contentType},{context,signal,onAccepted,origin}={}) {
   return deliver({sourceType:context??'link',requestedFilename:filename,onAccepted,origin,source:async()=>{
    signal?.throwIfAborted();
    return bytes?{bytes,filename,mime:contentType}:acquire({sourceUrl:url,filename},signal);
   }});
  },
  screenshot({id,operationId,bytes,filename,origin}) {
   return deliver({id,operationId,sourceType:'screenshot',requestedFilename:filename,origin,
    source:async()=>({bytes,filename,mime:'image/png'})});
  }};
}
