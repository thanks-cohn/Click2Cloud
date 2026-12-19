import {MAX_BYTES} from './codec.mjs';

const check = ok => { if (!ok) throw Error('REPLICA_UNVERIFIED'); };
const name = 'rdata.json';
const timestamp = response => new Date(Date.parse(response.headers.get('date'))).toISOString();

async function read(response) {
  check(response.ok && Number(response.headers.get('content-length')) <= MAX_BYTES);
  const reader = response.body.getReader();
  const bytes = new Uint8Array(MAX_BYTES);
  let length = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) return bytes.slice(0,length);
      check(length + value.length <= MAX_BYTES);
      bytes.set(value,length);
      length += value.length;
    }
  } finally { await reader.cancel().catch(()=>{}); }
}

// V3 does not expose a File.etag field. When its response lacks a strong
// validator, obtain the documented V2 File.etag for the *same version* and
// use V2's media update endpoint. Never fall back to an unconditional write.
const strongTag = tag => typeof tag === 'string' && /^"[^"\r\n]+"$/.test(tag);
const driveId = id => typeof id === 'string' && /^[\w-]+$/.test(id);
const numeric = value => typeof value === 'string' && /^\d+$/.test(value);
async function driveJson(response) {
  check(response.ok);
  return response.json();
}

export async function driveReplica(key,parent,send) {
  check(driveId(parent));
  const files = '/drive/v3/files';
  const params = new URLSearchParams({q:"'"+parent+"' in parents and name='rdata.json' and trashed=false",
    spaces:'drive',corpora:'user',
    fields:'nextPageToken,incompleteSearch,files(id,appProperties,version,parents,size)',pageSize:'2'});
  async function discover() {
    const response = await send(files+'?'+params);
    const page = await driveJson(response);
    check(Array.isArray(page.files) && !page.nextPageToken && !page.incompleteSearch && page.files.length <= 1);
    return {response,item:page.files[0]};
  }
  const {response:list,item} = await discover();
  const time = timestamp(list);
  let bytes, etag;
  function owned(file) {
    return file.id===item.id && file.name===name && file.version===item.version &&
      file.trashed===false && file.parents?.length===1 && file.parents[0]===parent &&
      file.appProperties?.redownLedger==='v1' && file.size===item.size;
  }
  async function metadata() {
    const meta = await send(files+'/'+item.id+'?fields=id,name,version,parents,appProperties,trashed,size');
    check(owned(await driveJson(meta)));
    return meta;
  }
  if (item) {
    check(item.appProperties?.redownLedger==='v1' && driveId(item.id) &&
      numeric(item.version) && numeric(item.size) && Number(item.size)<=MAX_BYTES &&
      item.parents?.length===1 && item.parents[0]===parent);
    const meta = await metadata();
    etag = meta.headers.get('etag');
    bytes = await read(await send(files+'/'+item.id+'?alt=media'));
    check(bytes.length===Number(item.size));
    // A download between two versions must not be treated as the listed one.
    await metadata();
  }
  return {key,id:item?.id,time,bytes,async write(body) {
    check(body instanceof Uint8Array && body.length>0 && body.length<=MAX_BYTES);
    // A changed/duplicated file or new candidate since discovery is not writable.
    const latest = (await discover()).item;
    if (item) {
      check(latest?.id===item.id && latest.version===item.version);
      const fresh = await metadata();
      let path, method, validator;
      if (strongTag(etag) && fresh.headers.get('etag')===etag) {
        path='/upload'+files+'/'+item.id+'?uploadType=media';
        method='PATCH';
        validator=etag;
      } else {
        // Explicit V2 metadata, not a guessed tag derived from a V3 version.
        const v2 = '/drive/v2/files/'+item.id;
        const old = await driveJson(await send(v2+'?fields=id,etag,version'));
        check(old.id===item.id && old.version===item.version && strongTag(old.etag));
        path='/upload'+v2+'?uploadType=media&newRevision=true';
        method='PUT';
        validator=old.etag;
      }
      const written = await send(path,{method,body,
        headers:{'Content-Type':'application/json','If-Match':validator}});
      check(written.ok);
      return item.id;
    }
    check(!latest);
    const boundary = crypto.randomUUID();
    const newMetadata = JSON.stringify({name,parents:[parent],appProperties:{redownLedger:'v1'}});
    const part = '--'+boundary+'\r\nContent-Type: application/json\r\n\r\n';
    const result = await send('/upload'+files+'?uploadType=multipart',{method:'POST',
      headers:{'Content-Type':'multipart/related; boundary='+boundary},
      body:new Blob([part,newMetadata,'\r\n',part,body,'\r\n--'+boundary+'--\r\n'])});
    const {id} = await driveJson(result);
    check(driveId(id));
    return id;
  }};
}

export async function graphReplica(key,parent,drive,app,call,download,upload,replace) {
  const path = encodeURIComponent(parent)+':/'+name;
  const response = await call(path);
  const time = timestamp(response);
  const item = await response.json();
  if (response.status===404 && item.error?.code==='itemNotFound')
    return {key,time,write:upload};
  check(response.ok && item.file && !item.remoteItem && !item.deleted && item.name===name &&
    item.parentReference?.driveId===drive && item.parentReference.id===parent &&
    item.createdBy?.application?.id===app && item.eTag && item.id && item.size<=MAX_BYTES);
  const bytes = await read(await download(item['@microsoft.graph.downloadUrl']));
  check(bytes.length===item.size);
  return {key,time,bytes,id:item.id,write:body=>replace(item.id,item.eTag,body)};
}
