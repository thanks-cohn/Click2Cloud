export const STORAGE_FULL='STORAGE_FULL';
const local=new Set(['FILE_NO_SPACE','LOCAL_DISK_EXHAUSTED']);
const r2=new Set([STORAGE_FULL,'R2_INSUFFICIENT_STORAGE','INSUFFICIENT_STORAGE']);

// Only provider-originated, structured storage errors qualify.
export function storageFull(provider,code){
 if(provider==='local')return local.has(code);
 if(provider==='cloudflare')return r2.has(code);
 return ['google','onedrive','dropbox'].includes(provider)&&code===STORAGE_FULL;
}
export function providerStorageFull(provider,status,detail){
 if(provider==='dropbox')return status===409&&detail==='path/insufficient_space';
 if(provider==='google')return status===403&&Array.isArray(detail?.error?.errors)&&
  detail.error.errors.some(error=>error?.reason==='storageQuotaExceeded');
 if(provider==='onedrive')return status===507&&['quotaLimitReached','insufficientStorage'].includes(detail?.error?.code);
 return false;
}
