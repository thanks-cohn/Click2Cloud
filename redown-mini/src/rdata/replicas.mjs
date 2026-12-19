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

export async function driveReplica(key,parent,send) {
  const files = '/drive/v3/files';
  const params = new URLSearchParams({q:"'"+parent+"' in parents and name='rdata.json' and trashed=false",
    fields:'nextPageToken,incompleteSearch,files(id,appProperties,version,parents,size)',pageSize:'2'});
  const list = await send(files+'?'+params);
  const time = timestamp(list);
  const page = await list.json();
  check(!page.nextPageToken && !page.incompleteSearch && page.files.length <= 1);
  const item = page.files[0];
  let bytes, etag;
  if (item) {
    check(item.appProperties?.redownLedger==='v1' && /^[\w-]+$/.test(item.id) && item.size<=MAX_BYTES);
    const meta = await send(files+'/'+item.id+'?fields=id,version,parents,appProperties,trashed');
    etag = meta.headers.get('etag');
    const file = await meta.json();
    check(file.version===item.version && !file.trashed && file.parents?.includes(parent));
    bytes = await read(await send(files+'/'+item.id+'?alt=media'));
    check(bytes.length===Number(item.size));
  }
  return {key,id:item?.id,time,bytes,async write(body) {
    if (item) {
      check(etag);
      await send('/upload'+files+'/'+item.id+'?uploadType=media',{method:'PATCH',body,
        headers:{'Content-Type':'application/json','If-Match':etag}});
      return item.id;
    }
    const boundary = crypto.randomUUID();
    const metadata = JSON.stringify({name,parents:[parent],appProperties:{redownLedger:'v1'}});
    const part = '--'+boundary+'\r\nContent-Type: application/json\r\n\r\n';
    const result = await send('/upload'+files+'?uploadType=multipart',{method:'POST',
      headers:{'Content-Type':'multipart/related; boundary='+boundary},
      body:new Blob([part,metadata,'\r\n',part,body,'\r\n--'+boundary+'--\r\n'])});
    const {id} = await result.json();
    check(id);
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
