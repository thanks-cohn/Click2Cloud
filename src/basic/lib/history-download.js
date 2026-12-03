import {DROPBOX_PREVIEW_SCOPE,identityMatches} from './auth.js';
import {incrementalSHA256} from '../../recorder/archive-stream.mjs';
import {mediaPreviewLimit} from '../../explorer/saved-media.mjs';
import {historyStageDirectory,historyStageName} from '../../queue/zip.mjs';
import {fail} from './common.js';

const checksumPattern=/^[a-f0-9]{64}$/;
const unavailable=()=>fail('DOWNLOAD_PROOF_UNAVAILABLE','This History entry lacks the saved file version needed to download it.');
const accessChanged=()=>fail('AUTH_ACCOUNT_CHANGED','Reconnect the original saved account in Remotes.');

function savedSpec(row){
 if(row?.state!=='SAVED'||row.confirmed!==true)return null;
 const {destination,publication}=row;
 return {provider:row.provider,accountId:destination?.accountId,root:row.provider==='dropbox'?destination?.namespace:destination?.rootId,
  drive:destination?.driveId,objectId:row.objectId,bytes:row.bytes,name:row.filename,
  checksum:publication?.evidence?.imageDigest,revision:publication?.acknowledgement?.rev};
}
function screenshotSpec(output){
 if(output?.confirmed!==true)return null;
 const {target,actualDestination}=output;
 return {provider:target.provider,accountId:target.accountId,root:target.rootId,drive:actualDestination?.driveId,
  objectId:output.objectId,bytes:output.bytes,name:output.key,checksum:output.checksum};
}

// Downloads use original durable content proof. Legacy receipts without it
// still support provider navigation using the Remotes action.
export function createHistoryDownloadReader({auth,adapters,readAttempt,readScreenshotOutput,getDirectory=historyStageDirectory}){
 const active=new Map();
 async function validate({id,outputId,provider,accountId,objectId}){
  const spec=outputId===undefined?savedSpec(await readAttempt(id)):screenshotSpec(await readScreenshotOutput(id,outputId));
  if(!spec||!adapters[spec.provider]||!spec.accountId||!spec.objectId||
     spec.provider!=='google'&&!spec.root||!checksumPattern.test(spec.checksum??'')||
     !Number.isSafeInteger(spec.bytes)||spec.bytes<0)throw unavailable();
  if(provider!==undefined&&(provider!==spec.provider||accountId!==spec.accountId||objectId!==spec.objectId))throw accessChanged();
  return spec;
 }
 async function dropboxIdentity(id,outputId){
  const spec=await validate({id,outputId});
  if(spec.provider!=='dropbox')throw unavailable();
  return [spec.accountId,spec.root];
 }
 async function stage(input,owner){
  const {requestId,playback}=input;
  const name=historyStageName(requestId);
  if(active.size>=2||active.has(requestId))throw fail('DOWNLOAD_BUSY','Wait for an active file read to finish.');
  const ctrl=new AbortController(),signal=AbortSignal.any([ctrl.signal,AbortSignal.timeout(120000)]);
  active.set(requestId,{ctrl,owner});
  let directory,writer,complete=false;
  try{
   const spec=await validate(input);
   if(playback&&(!/\.mp3$/i.test(spec.name??'')||spec.bytes<1||spec.bytes>mediaPreviewLimit))
    throw fail('MEDIA_TYPE_UNSUPPORTED','Inline playback is available for supported MP3 files up to 64 MiB.');
   const grant=await auth.authorization(spec.provider);
   const identity=spec.provider==='google'?[spec.accountId]:[spec.accountId,spec.root];
   if(!identityMatches(spec.provider,identity,grant.identity)||!grant.isCurrent())throw accessChanged();
   if(spec.provider==='dropbox'&&!grant.scopes?.includes(DROPBOX_PREVIEW_SCOPE))
    throw fail('PREVIEW_READ_SCOPE_MISSING','Allow Dropbox file read access to retrieve this saved file.');
   signal.throwIfAborted();
   directory=await getDirectory();
   const handle=await directory.getFileHandle(name,{create:true});
   writer=await handle.createWritable();
   const hash=incrementalSHA256();
   let received=0;
   await adapters[spec.provider].readSavedContent({
    id:spec.objectId,size:spec.bytes,drive:spec.drive,revision:spec.revision,
    token:grant.accessToken,signal,async write(bytes){
     signal.throwIfAborted();
     if(!grant.isCurrent())throw accessChanged();
     received+=bytes.byteLength;
     if(received>spec.bytes)throw fail('RESULT_CHANGED','The provider returned a different saved file.');
     hash.update(bytes);
     await writer.write(bytes);
    }
   });
   signal.throwIfAborted();
   if(!grant.isCurrent())throw accessChanged();
   if(received!==spec.bytes||hash.digest()!==spec.checksum)throw fail('RESULT_CHANGED','The saved file has changed since this receipt.');
   await writer.close();
   signal.throwIfAborted();
   if(!grant.isCurrent())throw accessChanged();
   complete=true;
   return {bytes:received,sha256:spec.checksum};
  }catch(error){
   if(error.name==='QuotaExceededError')throw fail('LOCAL_DISK_EXHAUSTED','Free local storage and try again.');
   throw error;
  }finally{
   try{await writer?.abort();}catch{}
   if(!complete)try{await directory?.removeEntry(name);}catch{}
   active.delete(requestId);
  }
 }
 function cancel(requestId,owner){
  const task=active.get(requestId);
  if(task&&task.owner===owner){task.ctrl.abort();return {cancelled:true};}
  return {cancelled:false};
 }
 return {stage,cancel,dropboxIdentity};
}
