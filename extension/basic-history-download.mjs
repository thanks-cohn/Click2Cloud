import {historyStageDirectory,historyStageName,saveDownload} from '../src/queue/zip.mjs';

const request=(op,input)=>chrome.runtime.sendMessage({api:1,channel:'redown-basic-v1',op,input});
function inputFor(record){
 return {id:record.sourceRecordId,provider:record.provider,accountId:record.destination?.account,
  objectId:record.providerObjectId,...(record.kind==='screenshot'?{outputId:record.deliveryId}:{})};
}
function valueOf(reply){
 if(reply?.ok!==true)throw Object.assign(Error(reply?.error?.message??'The provider file is unavailable.'),{code:reply?.error?.code});
 return reply.value;
}
export const basicHistoryProvider=provider=>['google','onedrive','dropbox'].includes(provider);
export function basicDownloadAvailable(record){
 const {provider,accountId,objectId,outputId}=inputFor(record);
 const root=provider==='google'||(provider==='dropbox'?record.destination?.namespace:record.destination?.drive);
 return basicHistoryProvider(provider)&&record.status==='verified'&&!!accountId&&!!objectId&&!!root&&
  !!record.sourceRecordId&&(record.kind!=='screenshot'||!!outputId)&&Number.isSafeInteger(record.bytes)&&
  record.bytes>=0&&/^[a-f0-9]{64}$/.test(record.checksum??'');
}
export async function openBasicDestination(provider){
 const result=valueOf(await request('providers.goTo',{provider}));
 if(result.opened!==true)throw Error('Provider destination could not be opened.');
}
export async function authorizeBasicDownload(record){
 const {id,outputId}=inputFor(record);
 const result=valueOf(await request('auth.reconnect',{provider:'dropbox',downloadId:id,...(outputId?{outputId}:{})}));
 if(result.ready!==true)throw Error('Dropbox file access is unavailable.');
}
export async function stageBasicHistoryFile(record,signal,extras={}){
 signal.throwIfAborted();
 const directory=await historyStageDirectory();
 const requestId=crypto.randomUUID(),name=historyStageName(requestId);
 const release=()=>directory.removeEntry(name).catch(()=>{});
 const cancel=()=>void request('history.cancelDownload',{requestId}).catch(()=>{});
 signal.addEventListener('abort',cancel,{once:true});
 window.addEventListener('pagehide',cancel,{once:true});
 let done=false;
 try{
  signal.throwIfAborted();
  const result=valueOf(await request('history.stageDownload',{...inputFor(record),requestId,...extras}));
  signal.throwIfAborted();
  const file=await (await directory.getFileHandle(name)).getFile();
  if(result.bytes!==record.bytes||result.sha256!==record.checksum||file.size!==result.bytes)
   throw Object.assign(Error('The saved file changed.'),{code:'RESULT_CHANGED'});
  done=true;
  return {file,release};
 }finally{
  signal.removeEventListener('abort',cancel);
  window.removeEventListener('pagehide',cancel);
  if(!done)await release();
 }
}
export async function downloadBasicHistoryFile(record,filename,signal){
 return navigator.locks.request('redown-history-file-export',{signal},async()=>{
  const {file,release}=await stageBasicHistoryFile(record,signal);
  let url;
  try{
   url=URL.createObjectURL(file.slice(0,file.size,'application/octet-stream'));
   await saveDownload(url,filename,signal,file.size);
  }finally{
   if(url)URL.revokeObjectURL(url);
   await release();
  }
 });
}
