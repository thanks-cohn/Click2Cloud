import assert from 'node:assert/strict';
import test from 'node:test';
import {providerStorageFull,storageFull} from '../src/chrome/storage-full.mjs';
import {createAdapters} from '../src/basic/providers/index.js';
import {createBasicScreenshotTransport} from '../src/basic/lib/screenshot.js';
import {screenshotStorageFailures} from '../src/screenshot/storage-notices.mjs';
import {screenshotFeedback} from '../extension/screenshot-page.mjs';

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

test('screenshot quota evidence survives post-commit uncertainty and joins by output ID',async()=>{
 const captureId='12345678-1234-4234-8234-123456789abc',outputId=captureId+'-1';
 const target={provider:'dropbox',accountId:'account',rootId:'namespace'};
 const plan={outputs:[{outputId,target},{outputId:captureId+'-2',target:{provider:'google'}}]};
 for(const [tag,expected] of [['insufficient_space','STORAGE_FULL'],['conflict','DROPBOX_UPLOAD_CONFLICT']]){
  let writes=0;
  const adapters=createAdapters({fetch:async url=>{
   if(url.endsWith('/start'))return Response.json({session_id:'session'});
   if(url.endsWith('/finish')){writes++;return Response.json({error:{'.tag':'path',path:{'.tag':tag}}},{status:409});}
   throw Error('Unexpected request');
  }});
  const transport=createBasicScreenshotTransport({authorization:async()=>({identity:['account','namespace'],accessToken:'fixture',isCurrent:()=>true})},adapters);
  const events=[];
  const output=await transport.deliver({output:{outputId,target,key:'Screenshot-'+captureId+'-1.png'},captureId,bytes:new Uint8Array([7]),prior:{},trace:(...args)=>events.push(args),persist:async()=>{}});
  assert.equal(output.code,expected);
  assert.equal(output.httpStatus,409);
  assert.equal(output.state,'unknown');
  assert.equal(output.safeRetry,false);
  assert.equal(writes,1);
  assert(events.some(([stage,,detail])=>stage==='BASIC_UPLOAD_RESULT'&&detail.httpStatus===409));
  const job={plan,outputs:[{outputId:captureId+'-2',state:'confirmed'},output]};
  assert.deepEqual(screenshotStorageFailures(job),tag==='insufficient_space'?[{provider:'dropbox',outputId}]:[]);
 }
 assert.deepEqual(screenshotStorageFailures({plan,outputs:[{outputId:'unbound',state:'unknown',code:'STORAGE_FULL'}]}),[]);
 assert.match(screenshotFeedback({state:'unknown',recorded:true,storageFullDestinations:['Dropbox']}),/Storage Full: Dropbox/);
 assert.match(screenshotFeedback({state:'partial',recorded:true,confirmed:1,total:2,storageFullDestinations:['Dropbox']}),/Saved to 1 of 2/);
 assert.match(screenshotFeedback({state:'unknown',recorded:false,storageFullDestinations:['Dropbox']}),/could not be added to History/);
});

test('Local disk-full notices remain owned by the download handler',()=>{
 const outputId='local-output';
 assert.deepEqual(screenshotStorageFailures({plan:{outputs:[{outputId,target:{provider:'local'}}]},outputs:[{outputId,state:'failed',code:'FILE_NO_SPACE'}]}),[]);
});
