/* Ordinary explorer semantics. No dependency on the archived file engine. */
// R2 REST JSON carries a bare opaque tag; HTTP carries the quoted strong tag.
// Weak validators cannot protect an If-Match read and must not be strengthened.
export function objectETag(value) {
  if(typeof value!=='string')throw Object.assign(Error('OBJECT_IDENTITY_UNAVAILABLE'),{code:'OBJECT_IDENTITY_UNAVAILABLE'});
  let tag=value.trim();if(/^W\//i.test(tag))throw Object.assign(Error('OBJECT_IDENTITY_UNAVAILABLE'),{code:'OBJECT_IDENTITY_UNAVAILABLE'});if(tag.startsWith('"')&&tag.endsWith('"'))tag=tag.slice(1,-1);
  if(!tag||/["\x00-\x20\x7f]/.test(tag))throw Object.assign(Error('OBJECT_IDENTITY_UNAVAILABLE'),{code:'OBJECT_IDENTITY_UNAVAILABLE'});
  return tag;
}
export function location(value) {
  if (!value || typeof value.accountId !== 'string' || !value.accountId || typeof value.bucketName !== 'string' || !value.bucketName) throw Error('Choose a cloud account and bucket first.');
  return {accountId:value.accountId,bucketName:value.bucketName,accountName:value.accountName || '',prefix:prefix(value.prefix || '')};
}
export function key(value) {
  if (typeof value !== 'string' || !value || value.includes('\0') || value.includes('\\') || new TextEncoder().encode(value).length > 1024 || value.split('/').some(s=>s==='.'||s==='..')) throw Error('Invalid object path.');
  return value;
}
export function prefix(value) { return value ? (key(value).endsWith('/') ? value : value+'/') : ''; }
export function name(value) {
  key(value);if(value!==value.trim())throw Error('Leading or trailing spaces in new names are not supported by the existing provider route.');if(value.includes('/') || !value.trim())throw Error('Enter one file or folder name, without slashes.');return value;
}
export function numberedFilename(leaf,index) {
  const dot=leaf.lastIndexOf('.'),stem=dot>0?leaf.slice(0,dot):leaf,extension=dot>0?leaf.slice(dot):'';
  const existing=/^(.*) \(([1-9]\d*)\)$/.exec(stem);
  const next=existing?Number(existing[2])+index:NaN;
  return Number.isSafeInteger(next)?existing[1]+' ('+next+')'+extension:stem+' ('+index+')'+extension;
}
export function entry(value) { return {key:key(value.key),folder:value.folder===true,displayName:value.displayName}; }
// Match the existing signed Worker's keep policy without accepting a receipt
// for another path or operation. The Worker owns conditional publication.
export function matchesUploadReceipt(receipt,requestedKey,size,operationId,keepBoth=false) {
  if(!receipt||receipt.operationId!==operationId||!operationId||receipt.size!==size||!receipt.etag||!receipt.version)return false;
  if(receipt.key===requestedKey)return true;
  if(!keepBoth)return false;
  const start=requestedKey.lastIndexOf('/')+1,leaf=requestedKey.slice(start),dot=leaf.lastIndexOf('.');
  const split=dot>0?start+dot:requestedKey.length;
  return receipt.key===requestedKey.slice(0,split)+'-'+operationId+requestedKey.slice(split);
}
const methods=['readChunk','listRaw','readStream','connectionStatus','connect','disconnect','accounts','buckets','list','stat','upload','download','mkdir','copy','move','rename','delete','remoteIngest','preview','publicUrls','createBucket','profiles','prepareBucket','transferHistory','archiveEntries','archiveEntryUrl','extractArchiveEntry','inspect'];
export function createFileApi(adapter) {
  let preferences={},policy=null;
  const api={version:1,crossBucketCopy:adapter.crossBucketCopy===true,conditionalPracticeMutations:adapter.conditionalPracticeMutations===true,practiceMutations:Object.freeze({...adapter.practiceMutations}),capabilities:Object.freeze(methods.filter(method=>typeof adapter[method]==='function')),
    setPolicy(value){policy=value;},
    getPreferences(){return {...preferences};},
    getDefaults(){return {...adapter.configuration?.defaults};},
    setPreferences(value={}){if(!adapter.configuration)throw Error('This adapter has no runtime preferences.');preferences=adapter.configuration.validate(value);return {...preferences};},
    async run(operation,input={},options={}) {
    const id=options.operationId??crypto.randomUUID();
    if(!methods.includes(operation)||typeof adapter[operation]!=='function')return {id,state:'failed',error:'This operation is not implemented.'};
    try {
      if(['mkdir','copy','move','rename','delete'].includes(operation))options={...options,operationId:id};
      const {testItCorrelation,...providerOptions}=options;options=providerOptions;
      options=adapter.configuration?adapter.configuration.resolve(operation,preferences,options):options;
      if(testItCorrelation)options={...options,testItCorrelation};
      const onProgress=options.onProgress;options={...options,onProgress:event=>{try{onProgress?.(event);}catch{/* Presentation cannot change a provider outcome. */}}};
      options.signal?.throwIfAborted();options.onProgress({id,operation,phase:'started'});
      const execute=()=>adapter[operation](input,options);
      const data=await (policy?policy.run(operation,input,options,execute):execute());
      const partial=Boolean(data?.errors?.length || data?.conflicts?.length || data?.partialMove);
      const state=data?.state || (partial?'partial':'completed');
      options.onProgress?.({id,operation,phase:state});return {id,state,data};
    } catch(error) {
      // Unknown writes must be reconciled, never automatically replayed.
      return {id,state:error.uncertain?'uncertain':error.name==='AbortError'?'cancelled':'failed',error:error.message || 'Operation failed.',code:error.code,recoveryKey:error.recoveryKey,...(error.errorPhase?{errorPhase:error.errorPhase}:{}),...(Number.isSafeInteger(error.retryAfterMs)?{retryAfterMs:error.retryAfterMs}:{})};
    }
  },async batch(operation,items,options={}) {
    const concurrency=options.batchConcurrency??preferences.batchConcurrency??adapter.configuration?.defaults.batchConcurrency??1;
    if(!Number.isSafeInteger(concurrency)||concurrency<1)throw Error('batchConcurrency must be a positive safe integer.');
    const results=[];let next=0,halted=false;
    const {batchConcurrency:_,...itemOptions}=options;
    async function worker(){
      while(next<items.length&&!halted&&!options.signal?.aborted){
        const index=next++;
        try{options.onProgress?.({operation,phase:'item',index,total:items.length});}catch{/* Presentation only. */}
        const result=await api.run(operation,items[index],{...itemOptions,...(options.operationId?{operationId:options.operationId+'_'+index}:{})});results[index]=result;
        if(result.state==='uncertain')halted=true;
      }
    }
    await Promise.all(Array.from({length:Math.min(concurrency,items.length)},()=>worker()));
    return {state:results.length<items.length?'partial':results.some(r=>!['completed','started'].includes(r.state))?'partial':'completed',results,total:items.length,processed:results.length};
  }};
  return Object.freeze(api);
}
