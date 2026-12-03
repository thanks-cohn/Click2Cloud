import assert from 'node:assert/strict';
import test from 'node:test';
import {providerStorageFull,storageFull} from '../src/chrome/storage-full.mjs';
import {createAdapters} from '../src/basic/providers/index.js';

test('storage exhaustion requires a provider-specific reason and preserves uncertainty',async()=>{
 assert(providerStorageFull('dropbox',409,'path/insufficient_space'));
 assert(providerStorageFull('google',403,{error:{errors:[{reason:'storageQuotaExceeded'}]}}));
 assert(providerStorageFull('onedrive',507,{error:{code:'quotaLimitReached'}}));
 assert(storageFull('local','FILE_NO_SPACE'));
 assert(storageFull('cloudflare','R2_INSUFFICIENT_STORAGE'));
 for(const issue of ['FILE_FAILED','NETWORK_FAILED','DISK_ERROR','WRITE_UNCONFIRMED','QUOTA_EXCEEDED'])
  for(const provider of ['local','cloudflare','google','dropbox','onedrive'])assert(!storageFull(provider,issue));
 assert(!providerStorageFull('dropbox',409,'path/conflict'));
 assert(!providerStorageFull('google',403,{error:{errors:[{reason:'rateLimitExceeded'}]}}));
 assert(!providerStorageFull('onedrive',429,{error:{code:'quotaLimitReached'}}));
 const adapters=createAdapters({fetch:async url=>{
  if(url.endsWith('/start'))return Response.json({session_id:'session'});
  if(url.endsWith('/finish'))return Response.json({error:{'.tag':'path',path:{'.tag':'insufficient_space'}}},{status:409});
  throw Error('Unexpected follow-up request');
 }});
 await assert.rejects(adapters.dropbox.upload({bytes:new Uint8Array([7]),filename:'photo.jpg',mime:'image/jpeg',token:'fixture',signal:new AbortController().signal}),
  error=>error.code==='STORAGE_FULL'&&error.uncertain===true&&error.httpStatus===409&&
   error.providerDetail.includes('path/insufficient_space')&&!error.folderRejectionEvidence);
});
