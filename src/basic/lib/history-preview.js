import {DROPBOX_PREVIEW_SCOPE,identityMatches} from './auth.js';
import {livePreviewLimit, previewError, previewMime} from './preview.mjs';

function abortable(promise, signal) {
  signal.throwIfAborted();
  return new Promise((resolve,reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort',abort,{once:true});
    void Promise.resolve(promise).then(resolve,reject).finally(() => signal.removeEventListener('abort',abort));
  });
}

// A read is scoped to a retained, confirmed attempt and the current exact grant.
export function createHistoryPreviewReader({auth,adapters,readAttempt,readScreenshotOutput}) {
  const reads = new Map();
  function screenshotSpec(output){
    const {target,confirmed,objectId,bytes,checksum}=output??{};
    if(!confirmed||!objectId||!target?.accountId||!/^[a-f0-9]{64}$/.test(checksum??''))
      throw previewError('PREVIEW_FILE_UNAVAILABLE');
    return {provider:target.provider,objectId,size:bytes,accountId:target.accountId,
      root:target.rootId,mime:'image/png',checksum};
  }
  function checkSize(size) {
    if (!Number.isSafeInteger(size) || size < 1) throw previewError('PREVIEW_SIZE_UNKNOWN');
    if (size > livePreviewLimit) throw previewError('PREVIEW_SIZE_LIMIT');
  }
  async function dropboxScreenshotIdentity(id, outputId) {
    const spec=screenshotSpec(await readScreenshotOutput?.(id,outputId));
    if(spec.provider!=='dropbox'||!spec.root)throw previewError('PREVIEW_ACCOUNT_UNAVAILABLE');
    checkSize(spec.size);
    return [spec.accountId,spec.root];
  }
  async function read({id,outputId,provider,accountId,objectId,requestId}, owner) {
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(requestId)) throw previewError('INVALID_INPUT');
    if (reads.size >= 2 || reads.has(requestId)) throw previewError('PREVIEW_BUSY');
    const controller = new AbortController(), {signal} = controller;
    const timer = setTimeout(() => controller.abort(previewError('PREVIEW_TIMEOUT')),20000);
    reads.set(requestId,{owner,controller});
    try {
      let spec;
      if(outputId!==undefined){
        spec=screenshotSpec(await abortable(readScreenshotOutput?.(id,outputId),signal));
      }else{
        const row = await abortable(readAttempt(id),signal);
        if(row?.id!==id||row.state!=='SAVED'||row.confirmed!==true)
          throw previewError('PREVIEW_ACCOUNT_UNAVAILABLE');
        spec={provider:row.provider,objectId:row.objectId,accountId:row.destination?.accountId,
          root:row.provider==='onedrive'?row.destination?.rootId:row.destination?.namespace,
          mime:previewMime(row.mime,row.filename),size:row.bytes};
      }
      if(spec.provider!==provider||spec.objectId!==objectId||spec.accountId!==accountId||!accountId||!objectId)
        throw previewError('PREVIEW_ACCOUNT_UNAVAILABLE');
      if(!spec.mime)throw previewError('IMAGE_BYTES_INVALID');
      checkSize(spec.size);
      const identity=[accountId];
      if(provider!=='google'){
        if(!spec.root)throw previewError('PREVIEW_ACCOUNT_UNAVAILABLE');
        identity.push(spec.root);
      }
      const grant = await abortable(auth.authorization(provider),signal);
      if (!identityMatches(provider,identity,grant.identity)) throw previewError('AUTH_ACCOUNT_CHANGED');
      if (provider === 'dropbox' && !grant.scopes?.includes(DROPBOX_PREVIEW_SCOPE)) throw previewError('PREVIEW_READ_SCOPE_MISSING');
      signal.throwIfAborted();
      const {size,mime,checksum}=spec;
      const preview=await adapters[provider].readImage({id:objectId,size,mime,token:grant.accessToken,signal,
        ...(checksum?{checksum}:{})});
      signal.throwIfAborted();
      if (!grant.isCurrent()) throw previewError('AUTH_CHANGED');
      return {preview,mime};
    } finally {
      clearTimeout(timer);
      reads.delete(requestId);
    }
  }
  function cancel(requestId, owner) {
    const entry = reads.get(requestId);
    if (entry && entry.owner === owner) entry.controller.abort(previewError('PREVIEW_ABORTED'));
    return {cancelled:!!entry && entry.owner === owner};
  }
  return {read,cancel,dropboxScreenshotIdentity};
}
