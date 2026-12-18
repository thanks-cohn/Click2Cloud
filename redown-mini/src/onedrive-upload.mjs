import {graphReplica} from './rdata/replicas.mjs';
// Base V4 src/basic/providers/index.js, adapted to Mini's durable operation stages.
import { byteLimit, issue } from './contract.mjs';
import { sha256 } from './operations.mjs';
const GRAPH = 'https://graph.microsoft.com/v1.0/';
const ONEDRIVE_CHUNK = 16 * 320 * 1024;
const hosts = ['1drv.com','sharepoint.com','onedrive.com','sharepoint-df.com','my.microsoftpersonalcontent.com'];
const stop = code => { throw issue(code); };
export const validId = id => typeof id === 'string' && /^[\w!.-]{1,512}$/u.test(id) && !/^\.+$/u.test(id);

export function microsoftUploadURL(value) {
  let u;
  try { u = new URL(value); } catch { stop('ONEDRIVE_ENDPOINT_INVALID'); }
  if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash ||
      !hosts.some(host => u.hostname === host || u.hostname.endsWith('.'+host))) stop('ONEDRIVE_ENDPOINT_INVALID');
  return u.href;
}

function onedriveName(name, requested) {
  if (name === requested) return true;
  const at = requested.lastIndexOf('.');
  const base = at > 0 ? requested.slice(0, at) : requested;
  const ext = at > 0 ? requested.slice(at) : '';
  return typeof name === 'string' && name.startsWith(base) && name.endsWith(ext) &&
    /^(?: \(\d+\)|[ _-]\d+)$/u.test(name.slice(base.length,name.length-ext.length));
}

function failure(status) {
  return issue(({401:'ONEDRIVE_TOKEN_EXPIRED',403:'PROVIDER_PERMISSION',404:'ONEDRIVE_NOT_FOUND',
    409:'ONEDRIVE_CONFLICT',429:'PROVIDER_RATE_LIMIT',507:'ONEDRIVE_STORAGE_FULL'})[status] ??
    (status >= 500 ? 'ONEDRIVE_SERVICE' : 'ONEDRIVE_REJECTED'));
}
async function json(response) {
  if (!response.ok) throw failure(response.status);
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== 'object') stop('ONEDRIVE_RESPONSE_INVALID');
  return data;
}

async function readback(response, size, digest) {
  const length = response.headers.get('content-length');
  if (response.status !== 200 || !response.body || (length !== null && Number(length) !== size)) {
    await response.body?.cancel().catch(()=>{});
    stop('ONEDRIVE_READBACK_UNAVAILABLE');
  }
  const bytes = new Uint8Array(size);
  const reader = response.body.getReader();
  let count = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      if (count + value.length > size) stop('ONEDRIVE_BYTES_MISMATCH');
      bytes.set(value,count);
      count += value.length;
    }
  } catch (error) {
    stop(error.code === 'ONEDRIVE_BYTES_MISMATCH' ? error.code : 'ONEDRIVE_READBACK_UNAVAILABLE');
  } finally { void reader.cancel().catch(()=>{}); }
  if (count !== size || await sha256(bytes) !== digest) stop('ONEDRIVE_BYTES_MISMATCH');
}

export function createGraph({request,emit}) {
  // Labels are constants. Neither Graph paths nor signed URLs enter recording.
  async function send(api,url,options,guard = () => {}) {
    for (let attempt=1;;attempt++) {
      guard();
      let r;
      try {
        r = await request(url,{...options,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
          cache:'no-store',signal:AbortSignal.timeout(25000)});
      } catch { stop('ONEDRIVE_NETWORK'); }
      emit('onedrive','api',{provider:'onedrive',api,http:r.status});
      if (options.method !== 'GET' || attempt >= 3 || ![429,500,502,503,504].includes(r.status)) return r;
      void r.body?.cancel().catch(()=>{});
      const delay = Number(r.headers.get('Retry-After') ?? attempt);
      if (!(delay >= 0 && delay <= 2)) throw failure(r.status);
      await new Promise(resolve => setTimeout(resolve,delay*1000));
    }
  }
  function graph(api,path,token,guard,body) {
    return send(api,GRAPH+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,
      ...(body && {'Content-Type':'application/json'})},...(body && {body:JSON.stringify(body)})},guard);
  }
  async function probe(token) {
    const user = await json(await graph('user','me?$select=id,displayName,mail,userPrincipalName',token));
    const drive = await json(await graph('drive','me/drive?$select=id',token));
    if (!validId(drive.id)) stop('ONEDRIVE_ROOT_UNAVAILABLE');
    const root = await json(await graph('root','drives/'+encodeURIComponent(drive.id)+'/root?$select=id,folder,deleted,remoteItem,parentReference',token));
    return {user,drive,root};
  }
  function session({accessToken,driveId,rootId},guard,renew) {
    const items = 'drives/'+encodeURIComponent(driveId)+'/items/';
    async function call(api,path,body) {
      let r = await graph(api,items+path,accessToken,guard,body);
      if (r.status === 401) {
        accessToken = await renew(accessToken);
        r = await graph(api,items+path,accessToken,guard,body);
      }
      return r;
    }
    function folder(item) {
      if (!validId(item.id) || item.id === rootId || !item.folder || item.remoteItem || item.deleted || item.name?.toLowerCase() !== 'redown' ||
          item.parentReference?.driveId !== driveId || item.parentReference.id !== rootId) stop('REDOWN_FOLDER_UNVERIFIED');
      return {id:item.id};
    }
    async function findFolder() {
      const r = await call('folder.find',encodeURIComponent(rootId)+':/redown');
      if (r.status === 404) {
        const error = await r.json().catch(() => null);
        if (error?.error?.code === 'itemNotFound') return null;
        stop('REDOWN_FOLDER_UNVERIFIED');
      }
      return folder(await json(r));
    }
    async function createFolder() {
      return folder(await json(await call('folder.create',encodeURIComponent(rootId)+'/children',
        {name:'redown',folder:{},'@microsoft.graph.conflictBehavior':'fail'})));
    }
    async function upload(bytes,filename,parentId,beforeCommit,conflict='rename') {
      if (!bytes.length || bytes.length > byteLimit || !validId(parentId)) stop('BYTES_INVALID');
      const session = await json(await call('session.create',
        encodeURIComponent(parentId)+':/'+encodeURIComponent(filename)+':/createUploadSession',
        {item:{'@microsoft.graph.conflictBehavior':conflict,name:filename}}));
      const endpoint = microsoftUploadURL(session.uploadUrl);
      for (let offset=0;offset<bytes.length;offset+=ONEDRIVE_CHUNK) {
        const end = Math.min(offset+ONEDRIVE_CHUNK,bytes.length);
        const last = end === bytes.length;
        if (Date.parse(session.expirationDateTime) <= Date.now()) stop('ONEDRIVE_SESSION_EXPIRED');
        if (last) await beforeCommit();
        const r = await send(last?'upload.final':'upload.fragment',endpoint,{method:'PUT',
          headers:{'Content-Range':'bytes '+offset+'-'+(end-1)+'/'+bytes.length},
          body:bytes.subarray(offset,end)},guard);
        if (!r.ok) {
          const error = [404,410].includes(r.status) ? issue('ONEDRIVE_SESSION_EXPIRED') : failure(r.status);
          error.definitive = [400,401,403,409,413,429,507].includes(r.status);
          throw error;
        }
        const result = await json(r);
        if (last) {
          if (![200,201].includes(r.status) || !validId(result.id) || !onedriveName(result.name,filename) ||
              result.size !== bytes.length || result.parentReference?.id !== parentId ||
              result.parentReference.driveId !== driveId) stop('ONEDRIVE_RECEIPT_UNCERTAIN');
          return {id:result.id,name:result.name,rev:result.eTag ?? null};
        }
        if (result.expirationDateTime) session.expirationDateTime = result.expirationDateTime;
        const ranges = result.nextExpectedRanges;
        if (r.status !== 202 || !Array.isArray(ranges) || ranges.length !== 1 ||
            ![end+'-',end+'-'+(bytes.length-1)].includes(ranges[0])) stop('ONEDRIVE_RANGE_UNCERTAIN');
      }
    }
    async function prove(output,parentId,ack) {
      const {filename,bytes,sha256:digest} = output;
      if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > byteLimit || !validId(parentId) ||
          (ack && !validId(ack.id))) stop('ONEDRIVE_PROOF_UNCERTAIN');
      const path = ack ? encodeURIComponent(ack.id) : encodeURIComponent(parentId)+':/'+encodeURIComponent(filename);
      async function metadata(path,expected) {
        const item = await json(await call('item.metadata',path));
        if (!item.file || item.remoteItem || item.deleted || !validId(item.id) || item.size !== bytes ||
            typeof item.eTag !== 'string' || !item.eTag || item.parentReference?.id !== parentId ||
            item.parentReference.driveId !== driveId || !onedriveName(item.name,filename) ||
            (expected ? item.id !== expected.id || item.name !== expected.name ||
              (expected.rev && expected.rev !== item.eTag) : item.name !== filename)) stop('ONEDRIVE_PROOF_UNCERTAIN');
        return item;
      }
      let item = await metadata(path,ack);
      const expected = {id:item.id,name:item.name,rev:item.eTag};
      const id = encodeURIComponent(item.id);
      for (let attempt=0;;attempt++) {
        const url = microsoftUploadURL(item['@microsoft.graph.downloadUrl']);
        const response = await send('item.readback',url,{method:'GET'},guard);
        if (response.status === 429) throw failure(response.status);
        if (attempt === 0 && [401,403,404,410].includes(response.status)) {
          void response.body?.cancel().catch(()=>{});
          item = await metadata(id,expected);
          continue;
        }
        await readback(response,bytes,digest);
        break;
      }
      await metadata(id,expected);
      return {objectId:item.id,rev:item.eTag,observedBasename:item.name,observedSize:item.size,
        targetMatches:true,evidence:'provider-content-readback'};
    }
    async function replica(parent,app,free) {
      await free();
      return graphReplica('onedrive:'+driveId,parent,driveId,app,
        path=>call('ledger.find',path),
        async url=>{
          await free();
          return send('ledger.read',microsoftUploadURL(url),{method:'GET'},guard);
        },
        async bytes=>{
          await free();
          return (await upload(bytes,'rdata.json',parent,free,'fail')).id;
        },
        async (id,tag,body)=>{
          await free();
          if (!validId(id) || (await findFolder())?.id!==parent) stop('REDOWN_FOLDER_UNVERIFIED');
          await free();
          const r = await send('ledger.write',GRAPH+items+encodeURIComponent(id)+'/content',
            {method:'PUT',headers:{Authorization:'Bearer '+accessToken,'If-Match':tag,'Content-Type':'application/json'},body},guard);
          if ((await json(r)).id!==id) stop('ONEDRIVE_RESPONSE_INVALID');
          return id;
        });
    }
    return {replica,findFolder,createFolder,upload,prove};
  }
  return {probe,session};
}
