import {filename,keyFor,equal} from '../../right2cloud-module/src/common.mjs';
import {fail} from './wire.mjs';
const validKey=key=>{if(typeof key!=='string'||!key||new TextEncoder().encode(key).length>1024)fail('FILE_KEY_INVALID');const parts=key.replace(/\/$/,'').split('/');for(const p of parts)filename(p);return key;};
const within=(key,prefix)=>key.startsWith(prefix?prefix+'/':'');
export function validateFileIntent(i,cap){
 if(!['mkdir','copy','move','rename','delete'].includes(i?.action)||!/^[a-zA-Z0-9_-]{16,128}$/.test(i.operationId??'')||!equal(i.destination,cap.destination))fail('FILE_INTENT_INVALID');
 const cross=cap.sourceBucket!==undefined;
 if(i.sourceBucket!==cap.sourceBucket||cross&&(!cap.sourceStorage||!['copy','move'].includes(i.action)||cap.destination.prefix))fail('FILE_SCOPE_MISMATCH');
 for(const p of [i.sourcePrefix,i.destinationPrefix])if(typeof p!=='string'||(p.endsWith('/')||cap.destination.prefix&&!within(p+'/',cap.destination.prefix)))fail('FILE_SCOPE_MISMATCH');
 for(const p of [i.sourcePrefix,i.destinationPrefix])if(p)validKey(p);
 if(i.action==='mkdir'){filename(i.name);keyFor({prefix:[i.sourcePrefix,i.name].filter(Boolean).join('/')},'.redown');}
 else{validKey(i.entry?.key);if(i.entry.folder!==i.entry.key.endsWith('/'))fail('FILE_KEY_INVALID');if(typeof i.entry.folder!=='boolean'||!within(i.entry.key,i.sourcePrefix)||!within(i.entry.key,cap.destination.prefix))fail('FILE_SCOPE_MISMATCH');if(i.action==='rename')filename(i.name);}
 if(!['keep','skip','replace'].includes(i.conflict)&&!(i.action==='mkdir'&&i.conflict==='numbered'))fail('FILE_CONFLICT_POLICY_INVALID');
 if(i.action==='mkdir'&&i.conflict==='numbered'&&(i.name.trim()!==i.name||!i.name.trim()||/^(?:\.redown(?:$|-)|(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$))/i.test(i.name)||i.name.endsWith('.')))fail('FILENAME_INVALID');
}
// Same authenticated Durable Object/R2 owner as remote saves. Per-object journal
// rows avoid unbounded folder arrays and R2 listing is completed before deletes.
export async function runFileIntent(i,cap,{journal,readJournal,alive,progress}){
 const d=cap.storage,s=cap.sourceStorage??d,cross=s!==d,base=i.entry?.key,folder=i.entry?.folder;let count=0,completed=0,skipped=0,receipt;
 const active=async()=>{if(!await alive())fail('AUTHORIZATION_REVOKED');};
 await active();
 if(i.action==='mkdir'){
  const numbered=i.conflict==='numbered';
  for(let index=0;index<(numbered?1000:1);index++){
   const leaf=index?i.name+' ('+index+')':i.name;
   const candidate=[i.sourcePrefix,leaf].filter(Boolean).join('/');
   const key=keyFor({prefix:candidate},'.redown');
   // The marker has conditional create. The prefix as a whole cannot be
   // reserved atomically against other applications writing into the bucket.
   if(numbered){
    if(await s.head(candidate))continue;
    let cursor,occupied=false;
    do{
     const page=await s.list({prefix:candidate+'/',cursor,limit:1});
     occupied=page.objects.length>0;
     if(page.truncated&&(!page.cursor||page.cursor===cursor))fail('FOLDER_LIST_UNCONFIRMED');
     cursor=page.truncated?page.cursor:undefined;
    }while(!occupied&&cursor);
    if(occupied||await s.head(candidate))continue;
   }else if(await s.head(key))return {state:'completed',code:'FOLDER_ALREADY_EXISTS',completed:0,targetPrefix:candidate+'/'};
   await active();
   const put=await s.put(key,new Uint8Array(),{onlyIf:new Headers({'If-None-Match':'*'}),customMetadata:{operationId:i.operationId,folder:'true'}});
   if(!put&&numbered)continue;
   const head=await s.head(key);
   if(!put||!head||head.version!==put.version||head.size!==0||head.customMetadata?.operationId!==i.operationId)fail('FOLDER_CREATE_UNCONFIRMED');
   if(numbered){
    const listing=await s.list({prefix:candidate+'/',limit:2});
    if(listing.truncated||listing.objects.length!==1||listing.objects[0].key!==key||await s.head(candidate))
     fail('FOLDER_CREATE_UNCONFIRMED');
   }
   return {state:'completed',code:'FOLDER_VERIFIED',completed:1,targetPrefix:candidate+'/'};
  }
  fail('FOLDER_NAME_ALLOCATION_LIMIT');
 }
 if(folder){let cursor;do{await active();const page=await s.list({prefix:base,cursor,limit:1000});for(const o of page.objects)await journal(count++,{key:o.key,version:o.version,etag:o.etag,size:o.size});cursor=page.truncated?page.cursor:undefined;}while(cursor);}
 else{const o=await s.head(base);if(!o)fail('FILE_NOT_FOUND');await journal(count++,{key:base,version:o.version,etag:o.etag,size:o.size});}
 if(!count&&i.action!=='delete')fail('FILE_NOT_FOUND');
 let destinationBase;
 if(i.action!=='delete'){
  const leaf=i.action==='rename'?i.name:base.replace(/\/$/,'').split('/').pop(),parent=i.action==='rename'?base.replace(/\/$/,'').split('/').slice(0,-1).join('/'):i.destinationPrefix;
  destinationBase=[parent,leaf].filter(Boolean).join('/');
  if(!cross&&folder&&destinationBase!==base.replace(/\/$/,'')&&within(destinationBase+'/',base.replace(/\/$/,'')))fail('FOLDER_DESCENDANT_DESTINATION');
  const same=!cross&&destinationBase===(folder?base.replace(/\/$/,''):base);
  if(same&&i.action!=='copy')fail('FILE_SAME_DESTINATION');
  if(i.conflict==='keep'&&(same||await d.head(destinationBase)||folder&&(await d.list({prefix:destinationBase+'/',limit:1})).objects.length)){
   const dot=folder?-1:leaf.lastIndexOf('.'),stem=dot>0?leaf.slice(0,dot):leaf,ext=dot>0?leaf.slice(dot):'';destinationBase=[parent,stem+'-'+i.operationId+ext].filter(Boolean).join('/');
  }
 }
 // Copy and independently verify every destination before deleting ANY source.
if(i.action!=='delete')for(let n=0;n<count;n++){
  if((await readJournal(n)).size>5*1024*1024*1024)fail('R2_SINGLE_PUT_LIMIT');
 }
 for(let n=0;n<count;n++){
  await active();const expected=await readJournal(n),o=await s.get(expected.key);
  if(!o||o.version!==expected.version||o.etag!==expected.etag||o.size!==expected.size)fail('FILE_SOURCE_CHANGED');
  if(i.action==='delete'){await o.body.cancel();continue;}
  const key=validKey(destinationBase+(folder?'/'+expected.key.slice(base.length):'')),existing=await d.head(key);
  if(existing&&i.conflict==='skip'){await o.body.cancel();skipped++;await journal(n,{...expected,skipped:true});continue;}
  const options={onlyIf:new Headers(existing&&i.conflict==='replace'?{'If-Match':existing.httpEtag}:{'If-None-Match':'*'}),httpMetadata:o.httpMetadata,customMetadata:{...o.customMetadata,operationId:i.operationId}};
  const fixed=new FixedLengthStream(expected.size),pipe=o.body.pipeTo(fixed.writable);const writing=d.put(key,fixed.readable,options);const [put]=await Promise.all([writing,pipe]);const head=await d.head(key);
  if(!put)fail('FILE_CONFLICT');if(!head||head.version!==put.version||head.etag!==put.etag||head.size!==expected.size||head.customMetadata?.operationId!==i.operationId)fail('FILE_COPY_UNCONFIRMED');
  await journal(n,{...expected,destinationKey:key,destinationVersion:head.version});completed++;await progress({stage:'file-copy',bytes:completed});
  if(!folder)receipt={operationId:i.operationId,key,size:head.size,etag:head.etag,version:head.version,destination:{...cap.destination,prefix:key.split('/').slice(0,-1).join('/')}};
 }
 if(['move','rename'].includes(i.action))for(let n=0;n<count;n++){
  await active();const expected=await readJournal(n);if(expected.skipped)continue;
  const head=await d.head(expected.destinationKey);
  if(!head||head.version!==expected.destinationVersion||head.size!==expected.size||head.customMetadata?.operationId!==i.operationId)fail('FILE_COPY_UNCONFIRMED');
 }
 if(['move','rename','delete'].includes(i.action))for(let n=0;n<count;n++){
  await active();const expected=await readJournal(n);if(expected.skipped)continue;
  const h=await s.head(expected.key);if(!h||h.version!==expected.version||h.etag!==expected.etag)fail('FILE_SOURCE_CHANGED');
  // R2 has no conditional DELETE: this is checked, verified, non-atomic movement.
  // A different dashboard/client can race this final check; never claim atomicity.
  await s.delete(expected.key);if(await s.head(expected.key))fail('FILE_DELETE_UNCONFIRMED');if(i.action==='delete')completed++;
 }
 return {state:skipped?'partial':'completed',code:skipped?'FILES_SKIPPED':'FILE_ACTION_VERIFIED',completed,skipped,...(receipt?{receipt}:{}),verification:'independent-r2-head-version-size',atomicDelete:false};
}
