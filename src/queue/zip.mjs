import {incrementalSHA256} from '../recorder/archive-stream.mjs';
import {zipWriter} from '../explorer/download-archive.mjs';

const encoder = new TextEncoder();
export function createHistoryZip(write, signal) {
  const archive = zipWriter(write,signal);
  return {
    async entry(filename, chunks) {
      const hash=incrementalSHA256();
      let peakChunkBytes=0;
      const result=await archive.add(filename,async send=>{
        for await(const chunk of chunks){
          const bytes=typeof chunk==='string'?encoder.encode(chunk):chunk;
          hash.update(bytes);
          peakChunkBytes=Math.max(peakChunkBytes,bytes.length);
          await send(bytes);
        }
      });
      return {filename,bytes:result.size,sha256:hash.digest(),peakChunkBytes};
    },
    finish:archive.finish
  };
}

export async function historyStageDirectory(){
 const root=await navigator.storage.getDirectory();
 return root.getDirectoryHandle('redown-history-transfer',{create:true});
}
export function historyStageName(id){
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id??''))throw Object.assign(Error('INVALID_INPUT'),{code:'INVALID_INPUT'});
 return 'basic-'+id;
}

// The file returned by OPFS is disk backed. A lock keeps another Shelf from
// reclaiming a staged download while it is still being written or transferred.
export async function withHistoryDownload(filename, write, {signal, download} = {}) {
  return navigator.locks.request('redown-history-file-export', {signal}, async () => {
    const directory = await historyStageDirectory();
    const staging = 'transfer';
    const handle = await directory.getFileHandle(staging, {create:true});
    const writer = await handle.createWritable();
    let url;
    try {
      const receipt = await write(bytes => writer.write(bytes));
      signal?.throwIfAborted();
      await writer.close();
      const file = await handle.getFile();
      if (receipt.bytes !== file.size) throw Error('HISTORY_DOWNLOAD_SIZE_MISMATCH');
      // An untyped OPFS File is treated as text by Chromium and can have its
      // requested suffix rewritten. A typed slice retains the file-backed bytes.
      url = URL.createObjectURL(file.slice(0,file.size,'application/octet-stream'));
      if (download) await download(url, filename);
      else await saveDownload(url, filename, signal);
      return receipt;
    } finally {
      if (url) URL.revokeObjectURL(url);
      await writer.abort().catch(() => {});
      await directory.removeEntry(staging).catch(() => {});
    }
  });
}

export async function saveDownload(url, filename, signal, expectedBytes) {
  signal?.throwIfAborted();
  const id = await chrome.downloads.download({url, filename, conflictAction:'uniquify'});
  await new Promise((resolve, reject) => {
    function finish(error) {
      chrome.downloads.onChanged.removeListener(onChange);
      signal?.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve();
    }
    function abort() {
      void chrome.downloads.cancel(id).catch(() => {});
      finish(signal.reason);
    }
    async function check(state,error){
      if(state==='interrupted')
        finish(Error(expectedBytes!==undefined&&error==='FILE_NO_SPACE'?'LOCAL_DISK_EXHAUSTED':'HISTORY_DOWNLOAD_INTERRUPTED'));
      else if(state==='complete'){
        if(expectedBytes!==undefined){
          const [item]=await chrome.downloads.search({id});
          if(Number.isSafeInteger(item?.fileSize)&&item.fileSize>=0&&item.fileSize!==expectedBytes){
            finish(Error('HISTORY_DOWNLOAD_SIZE_MISMATCH'));return;
          }
        }
        finish();
      }
    }
    function onChange(delta) {
      if (delta.id === id && delta.state) void check(delta.state.current,delta.error?.current).catch(finish);
    }
    chrome.downloads.onChanged.addListener(onChange);
    signal?.addEventListener('abort', abort, {once:true});
    if (signal?.aborted) abort();
    void chrome.downloads.search({id}).then(([item]) => {
      if (item) void check(item.state,item.error).catch(finish);
      else finish(Error('HISTORY_DOWNLOAD_UNAVAILABLE'));
    }, finish);
  });
}
