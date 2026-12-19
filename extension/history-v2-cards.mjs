import {authorizeBasicDownload,basicDownloadAvailable,basicHistoryProvider,downloadBasicHistoryFile,openBasicDestination,stageBasicHistoryFile} from './basic-history-download.mjs';
import {revealImage} from '../src/explorer/image-reveal.mjs';
import {basicLocationLabel} from '../src/basic/lib/destinations.js';
import {historyMediaObject,mediaPreviewLimit,savedMediaType} from '../src/explorer/saved-media.mjs';
import {hashBlob,incrementalSHA256} from '../src/recorder/archive-stream.mjs';
import {createImageReader,isImage,readPreviewBytes} from '../src/explorer/image-preview.mjs';
import {mountLoadingVisual} from '../src/explorer/loading-visual.mjs';
import {unavailableImageArtwork,createUnavailableSceneBudget} from './history-preview-unavailable.mjs';
import {withHistoryDownload} from '../src/queue/zip.mjs';
import {safeHistoryURL} from '../src/history/model.mjs';
import {wireHistoryDestinationUrls} from './history-destination-urls.mjs';
import {wireMediaSingularity} from './media-singularity.mjs';
import {wireImmersiveView} from './immersive-view.mjs';
import {authorizeDropboxHistoryPreview,basicImageMime,loadBasicHistoryImage} from './basic-history-preview.mjs';
import {createScreenshotRetryCache} from '../src/screenshot/retry-cache.mjs';
import {storageFull} from '../src/chrome/storage-full.mjs';
import {hasHistoryV2Value,historyV2FieldLabels,historyV2FieldVisible,historyV2Providers,normalizeHistoryV2View} from './history-v2-preferences.mjs';

export const historyPreset = Object.freeze({
  full:Object.freeze({showSourceUrl:true,showHostUrl:true,showRemoteUrl:true,showFileSize:true,showVerification:true,showAdvancedDetails:true}),
  compact:Object.freeze({showSourceUrl:false,showHostUrl:false,showRemoteUrl:false,showFileSize:false,showVerification:false,showAdvancedDetails:false})
});
export const providerName = value => value==='local'?'Local':Object.hasOwn(historyV2Providers,value) ? historyV2Providers[value] : 'N/A';
export const queueStatus = value => ({
  working:'Working',waiting:'Pending',uploading:'Uploading',verifying:'Verifying',verified:'Verified',cancelling:'Cancelling',
  uploaded:'Uploaded · verification unavailable',failed:'Failed',blocked:'Blocked',uncertain:'Outcome uncertain',
  'needs-login':'Needs login',cancelled:'Cancelled',partial:'Partial'
})[value] ?? 'N/A';
const savedLocation = destination => [
  destination?.location ? basicLocationLabel(destination.location) : destination?.bucket,
  destination?.key ?? destination?.path ?? destination?.folder
].filter(Boolean).join(' / ');
export const historyLocation = destination => savedLocation(destination) || 'N/A';

const node = (tag,text,className) => {
  const value = document.createElement(tag);
  if (text != null) value.textContent = text;
  if (className) value.className = className;
  return value;
};
function action(label, run) {
  const button = node('button',label);
  button.type = 'button';
  button.onclick = run;
  return button;
}
const date = (at,timezone) => Number.isFinite(at) ? new Date(at).toLocaleString(undefined,{timeZone:timezone}) : null;
const errorMessage = (error, fallback) => ({
  RESULT_NOT_FOUND:'The saved file no longer exists at this location.',
  RESULT_CHANGED:'The file at this location has changed.',
  OBJECT_CHANGED:'The file changed during transfer.',
  SCOPE_UNAUTHORIZED:'This account is not authorized. Check Remotes.',
  AUTH_REQUIRED:'Reconnect Cloudflare in Remotes.',
  RECONNECT_REQUIRED:'Reconnect Cloudflare in Remotes.',
  R2_BUCKET_ACCESS_DENIED:'This account does not have permission to read the saved bucket.',
  RESULT_LOOKUP_FAILED:'The file could not be verified. Check access in Remotes.',
  INSUFFICIENT_PERMISSION:'This account does not have permission to read the file.',
  HISTORY_DOWNLOAD_INTERRUPTED:'Chrome interrupted the file download.',
  HISTORY_DOWNLOAD_SIZE_MISMATCH:'Chrome reported a different completed file size.',
  AUTH_ACCOUNT_CHANGED:'Reconnect the original saved account in Remotes.',
  AUTH_CHANGED:'The provider connection changed. Check Remotes before downloading.',
  PROVIDER_AUTH_REVOKED:'Reconnect the saved account in Remotes.',
  PROVIDER_PERMISSION:'The saved provider account does not have access to this file.',
  DOWNLOAD_PROOF_UNAVAILABLE:'This receipt does not establish an exact downloadable file.',
  PREVIEW_READ_SCOPE_MISSING:'Dropbox needs permission to read the saved file.',
  PREVIEW_PROVIDER_UNAVAILABLE:'The provider could not return this file. Check Remotes and try again.',
  LOCAL_DISK_EXHAUSTED:'Free local storage before downloading.'
})[error.code ?? error.message] ?? (error.name==='AbortError'?'Cancelled.':fallback);
const previewReconnect=new Set(['AUTH_REQUIRED','AUTH_SIGNED_OUT','AUTH_REVOKED','PROVIDER_AUTH_REVOKED','RECONNECT_REQUIRED','REAUTH_REQUIRED']);
export function historyPreviewReconnectLabel(provider,code){
  return previewReconnect.has(code)&&Object.hasOwn(historyV2Providers,provider)
    ? 'Log Back Into '+historyV2Providers[provider] : '';
}
const previewAccessGuidance=new Map([
  ['AUTH_ACCOUNT_CHANGED','Switch to the saved account.'],
  ['WRONG_ACCOUNT','Switch to the saved account.'],
  ['AUTH_SCOPE_REQUIRED','File access permission required.'],
  ['PROVIDER_PERMISSION','The saved account lacks access.'],
  ['SCOPE_UNAUTHORIZED','The saved account lacks access.'],
  ['R2_BUCKET_ACCESS_DENIED','The saved account lacks access.'],
  ['INSUFFICIENT_PERMISSION','The saved account lacks access.'],
]);
const previewMessage = error => ({
  AUTH_SIGNED_OUT:'Preview unavailable · Reconnect the saved account in Remotes.',
  REAUTH_REQUIRED:'Preview unavailable · Reconnect the saved account in Remotes.',
  AUTH_REQUIRED:'Sign in to the saved provider account in Remotes to preview this file.',
  AUTH_ACCOUNT_CHANGED:'The saved file belongs to another account or drive.',
  WRONG_ACCOUNT:'The saved file belongs to another account or drive.',
  AUTH_CHANGED:'The provider connection changed. Open the preview again.',
  AUTH_CANCELLED:'Dropbox authorization was cancelled.',
  AUTH_REVOKED:'Reconnect the saved provider account in Remotes.',
  AUTH_SCOPE_REQUIRED:'The saved provider authorization lacks the necessary file access.',
  PROVIDER_AUTH_REVOKED:'Reconnect the saved provider account in Remotes.',
  PROVIDER_PERMISSION:'The saved provider account cannot read this image.',
  PREVIEW_READ_SCOPE_MISSING:'Allow Dropbox file-read access to preview this saved image.',
  PREVIEW_RECORD_UNAVAILABLE:'The original confirmed image record is unavailable.',
  PREVIEW_ACCOUNT_UNAVAILABLE:'No verified account binding is available for a live preview.',
  PREVIEW_FILE_UNAVAILABLE:'The receipt does not identify an exact image and version.',
  PREVIEW_SIZE_UNKNOWN:'The saved image size is unavailable.',
  PREVIEW_SIZE_LIMIT:'This image exceeds the preview size limit.',
  PREVIEW_DIMENSIONS_LIMIT:'This image exceeds the preview dimension limit.',
  IMAGE_BYTES_INVALID:'The image bytes could not be validated.',
  IMAGE_HEADER_UNAVAILABLE:'The image dimensions could not be read safely.',
  PREVIEW_TIMEOUT:'The preview took too long. Try opening it again.',
  PREVIEW_BUSY:'Other images are loading. Try opening this preview again.',
  IMAGE_DECODE_FAILED:'Image decode failed.'
})[error.code ?? error.message] ?? errorMessage(error,'Preview unavailable. The history record is retained.');
const filename = name => {
  let safe = String(name ?? '').replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g,'_').replace(/^[.\s]+|[.\s]+$/g,'').slice(0,180);
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(safe)) safe = '_'+safe;
  return safe || 'saved-file';
};
const retainedScreenshot = record => record.kind==='screenshot'&&record.status!=='verified'&&
  record.retryExpiresAt>Date.now()&&/^[a-f\d]{64}$/.test(record.checksum??'')&&
  /^[a-f\d-]{36}$/i.test(record.sourceRecordId);
const graphemes=new Intl.Segmenter(undefined,{granularity:'grapheme'});
function paintCloudflareLocation(location,full,file){
  location.title=full;
  location.tabIndex=0;
  location.setAttribute('role','group');
  location.setAttribute('aria-label',full);
  const end=Array.from(graphemes.segment(file??''),part=>part.segment).slice(-20).join('');
  if(!end||!full.endsWith(end)){
    location.textContent=full;
    location.classList.remove('history-cloudflare-location');
    return;
  }
  location.classList.add('history-cloudflare-location');
  const start=node('span',full.slice(0,-end.length),'history-path-start');
  const tail=node('span',null,'history-path-end');
  start.setAttribute('aria-hidden','true');tail.setAttribute('aria-hidden','true');
  tail.append(node('span',end));location.replaceChildren(start,tail);
}
function previewRetry(record,error,feedback,retry,isCurrent){
  const code=error.code??error.message;
  const consent=record.provider==='dropbox'&&code==='PREVIEW_READ_SCOPE_MISSING';
  if(!consent&&!['PREVIEW_BUSY','PREVIEW_TIMEOUT','AUTH_CHANGED','ENGINE_READ_TIMEOUT','TRANSIENT_API_FAILURE','NETWORK_UNAVAILABLE'].includes(code))return null;
  const button=action(consent?'Allow Dropbox image previews':'Retry preview',async()=>{
    if(button.disabled||!isCurrent())return;
    button.disabled=true;
    try{
      if(consent)await authorizeDropboxHistoryPreview(record);
      if(isCurrent())retry();
    }catch(error){if(isCurrent())feedback.textContent=previewMessage(error);}
    finally{button.disabled=false;}
  });
  return button;
}

export function createHistoryCards({api,screenshotRequest,goTo,canRead,playMedia,signal,preferences,isFirstPage,visibility,rename,renameError,selectFolderRepresentative,onGalleryClosed,loadingVisual,revealPreference,scrollArea,anchorContent,receiptFeedback=new Map()}) {
  const rows = [], names = new Map(), thumbnails = new WeakMap(), previews = new Map(), visible = new Set(), pending = new Map(), metadata = [];
  const visibleArtwork=new Set();
  const reader = createImageReader(read,{maxBytes:12*1024*1024,maxEntries:2});
  const retryCache=createScreenshotRetryCache();
  const flags = historyPreset[preferences.preset] ?? historyPreset.full;
  let view = visibility ?? normalizeHistoryV2View();
  const deniedProviders=new Set();
  const reveals=new WeakMap();
  let previewDialog, previewAbort, previewUrl, immersive, imageIndex, originalFocus;
  // The browser clamps scrollTop at the tail after a disclosure shrinks. Keep
  // only the missing space for one disclosure and release it above that bound.
  let disclosureAnchor,reserve=0;
  function setReserve(size){
    if(size===reserve)return;
    reserve=size;
    if(size)anchorContent.style.paddingBlockEnd=size+'px';
    else anchorContent.style.removeProperty('padding-block-end');
  }
  const maxScroll=()=>scrollArea.scrollHeight-scrollArea.clientHeight;
  function releaseUnusedReserve(){
    if(reserve&&scrollArea.scrollTop<=maxScroll()-reserve)setReserve(0);
  }
  function restoreDisclosureAnchor(container){
    if(disclosureAnchor?.container!==container)return;
    const {card,top,height,scroll}=disclosureAnchor;
    disclosureAnchor=undefined;
    const rect=card.getBoundingClientRect(),limit=maxScroll(),current=scrollArea.scrollTop;
    const delta=rect.height-height;
    const clamp=value=>Math.max(0,Math.min(value,limit));
    // A different scroll position can belong to a wheel, touch or key input
    // between click and toggle. Accept only native clamping or anchoring.
    if(Math.abs(current-clamp(scroll))>1&&Math.abs(current-clamp(scroll+delta))>1)return;
    const target=Math.max(0,current+rect.top-top);
    const natural=Math.max(0,limit-reserve);
    const maximum=Math.max(reserve,Math.ceil(-delta));
    setReserve(Math.min(maximum,Math.max(0,Math.ceil(target-natural))));
    const next=Math.min(target,maxScroll());
    if(Math.abs(scrollArea.scrollTop-next)>0.5)scrollArea.scrollTop=next;
  }
  const unavailableScenes=createUnavailableSceneBudget({signal,visible:visibleArtwork,scrollArea,blocked:()=>!!previewDialog,
    onScroll:releaseUnusedReserve});
  async function read(params,signal) {
    return api('readFileChunk',params,{quiet:true,reconnect:false,readTimeout:25000,signal});
  }
  async function locate(record,signal) {
    const operationId = record.sourceRecordId;
    if(record.renamed){
      const {account,connection,bucket,key}=record.destination;
      return {source:{provider:'cloudflare',accountId:account,connectionId:connection,bucketName:bucket,
        prefix:key.slice(0,key.lastIndexOf('/')+1)},key,size:record.bytes,etag:record.etag,checksum:record.checksum};
    }
    if (record.kind === 'screenshot') {
      const result = await screenshotRequest('history-output',{operationId,outputId:record.deliveryId});
      if (!result.object) throw Error(result.code ?? 'RESULT_LOOKUP_FAILED');
      return {source:result.target,key:result.object.key,size:result.object.size,etag:result.object.etag,checksum:result.checksum};
    }
    const result = await api('openRemoteResult',{operationId},{quiet:true,reconnect:false,readTimeout:20000,signal});
    return {source:result.target,key:result.highlightKey,size:record.bytes,etag:record.etag};
  }
  function downloadReason(record) {
    if (record.status!=='verified')return 'No verified downloadable file recorded.';
    if (!record.destination?.key)return 'No exact file location was recorded.';
    if(!record.etag&&!(record.kind==='screenshot'&&record.checksum))return 'The receipt has no stable file version for download.';
    if (canRead(record) === false) return 'Reconnect the saved account in Remotes to download.';
    return '';
  }
  async function loadPreview(record,limit,signal,concurrency) {
    if (record.provider !== 'cloudflare') return loadBasicHistoryImage(record,signal);
    if(retainedScreenshot(record)){
      const blob=await retryCache.preview(record.sourceRecordId,limit);
      signal.throwIfAborted();
      if(!blob||await hashBlob(blob,signal)!==record.checksum)throw Error('PREVIEW_FILE_UNAVAILABLE');
      return {blob,retained:true};
    }
    if(record.status!=='verified')throw Error('PREVIEW_FILE_UNAVAILABLE');
    if (!record.destination?.key || (!record.etag && !(record.kind === 'screenshot' && record.checksum))) {
      throw Error('PREVIEW_FILE_UNAVAILABLE');
    }
    if (canRead(record) === false) throw Error('RECONNECT_REQUIRED');
    const object = await locate(record,signal);
    signal.throwIfAborted();
    if (!object.key) throw Error('RESULT_LOOKUP_FAILED');
    const result = await reader.load(object.source,object,{limit,signal,concurrency});
    if (object.checksum && await hashBlob(result.blob,signal) !== object.checksum) throw Error('RESULT_CHANGED');
    return result;
  }
  async function download(record,signal,resolved) {
    const object = resolved ?? await locate(record,signal);
    signal.throwIfAborted();
    if ((!object.etag&&!object.checksum)||!Number.isSafeInteger(object.size)) throw Error('RESULT_LOOKUP_FAILED');
    return withHistoryDownload(filename(record.filename),async write => {
      const hash=object.checksum?incrementalSHA256():null;
      const onChunk=async bytes=>{hash?.update(bytes);await write(bytes);};
      const {total,done} = await readPreviewBytes(
        params=>api('readFileChunk',params,{quiet:true,reconnect:false,readTimeout:25000,signal}),
        object,{limit:Number.MAX_SAFE_INTEGER,concurrency:1,onChunk,signal});
      if (!done||total!==object.size||hash&&hash.digest()!==object.checksum) throw Error('RESULT_CHANGED');
      return {bytes:total};
    },{signal});
  }

  const editable=record=>rename&&record.provider==='cloudflare'&&record.kind!=='screenshot'&&record.status==='verified'&&
    !!record.destination?.key&&!!record.etag&&canRead(record);
  const editing=new Set(), unconfirmed=new Set();
  function nameControl(holding,record,feedback){
    holding.replaceChildren();
    if(!editable(record)||unconfirmed.has(record.recordId)){
      holding.textContent=record.filename??'N/A';
      return;
    }
    const label=action(record.filename??'N/A',()=>{
      if(editing.has(record.recordId))return;
      const input=node('input');
      input.type='text';input.value=record.filename;input.setAttribute('aria-label','Filename');
      holding.replaceChildren(input);
      input.focus();
      input.select();
      input.onkeydown=async event=>{
        if(event.isComposing||!['Escape','Enter'].includes(event.key))return;
        event.preventDefault();event.stopPropagation();
        if(editing.has(record.recordId))return;
        if(event.key==='Escape'){holding.replaceChildren(label);label.focus();return;}
        editing.add(record.recordId);input.readOnly=true;
        try{
          Object.assign(record,await rename(record,input.value));
          if(record.renamed){
            const card=names.get(record.recordId)?.[0].closest('article');
            if(card){
              const object=card.querySelector('[data-provider-object]');
              if(object)object.textContent=record.providerObjectId;
              const thumbnail=card.querySelector('[data-history-preview-image]');
              if(thumbnail){
                thumbnail.alt=record.filename;
                thumbnail.closest('button')?.setAttribute('aria-label','Preview '+record.filename);
              }
              card.querySelector('[data-download]')?.setAttribute('aria-label','Download '+record.filename);
            }
            for(const update of metadata)update();
          }
          if(names.has(record.recordId))nameControl(...names.get(record.recordId));
          if(previewDialog&&rows[imageIndex]===record){
            nameControl(previewDialog.querySelector('h2'),record,previewDialog.querySelector('[role=status]'));
            previewDialog.querySelector('img').alt=record.filename;
          }
          feedback.textContent='';
        }catch(error){
          if(error.outcome==='uncertain'||error.code==='FILE_RENAME_UNCONFIRMED')unconfirmed.add(record.recordId);
          feedback.textContent=renameError?.(error)??'Could not rename this file. Check access and try again.';
        }finally{
          editing.delete(record.recordId);
          if(holding.contains(input))nameControl(holding,record,feedback);
          holding.querySelector('button')?.focus();
        }
      };
    });
    label.className='history-filename';
    label.title='Rename '+record.filename;
    holding.append(label);
  }

  function closeGallery() {
    const wasOpen=!!previewDialog;
    previewAbort?.abort();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = undefined;
    immersive?.dispose();
    if (previewDialog?.open) previewDialog.close();
    previewDialog?.remove();
    previewDialog = undefined;
    originalFocus?.focus({preventScroll:true});
    originalFocus = undefined;
    if (!signal.aborted){
      if(wasOpen)unavailableScenes.pause();
      pump();
      if(wasOpen)onGalleryClosed?.();
    }
  }
  async function showImage(index,thumbnail) {
    const record = rows[index];
    if (!previewDialog || !record) return;
    imageIndex=index;
    previewAbort?.abort();
    previewAbort = new AbortController();
    const local = previewAbort.signal, dialog = previewDialog;
    const image = dialog.querySelector('img'), feedback = dialog.querySelector('[role=status]');
    dialog.querySelector('[data-gallery-preview-retry]')?.remove();
    image.hidden=true;
    dialog.removeAttribute('data-retained-preview');
    dialog.removeAttribute('data-preview-unavailable');
    const reconnectLabel=dialog.querySelector('[data-history-preview-reconnect]');
    reconnectLabel.textContent='';reconnectLabel.hidden=true;
    feedback.classList.remove('history-unavailable-access-detail');
    image.onload=image.onerror=null;
    image.removeAttribute('src');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl=undefined;
    nameControl(dialog.querySelector('h2'),record,feedback);
    immersive.loading();
    dialog.querySelector('[data-prev]').disabled=index===0;
    dialog.querySelector('[data-next]').disabled=index===rows.length-1;
    feedback.replaceChildren(node('span','Loading image…','history-image-caption'));
    const frame=image.parentElement;
    let stopArtwork,loading=true;
    function cancelArtwork(){stopArtwork?.();stopArtwork=undefined;}
    local.addEventListener('abort',cancelArtwork,{once:true});
    if(!thumbnail)void Promise.resolve().then(()=>loadingVisual?.()).then(selection=>{
      if(!loading||local.aborted)return;
      stopArtwork=mountLoadingVisual(frame,selection??{mode:'harmonic'});
    }).catch(()=>{});
    try {
      const loaded=thumbnail??await loadPreview(record,12*1024*1024,local,2);
      local.throwIfAborted();
      const url=URL.createObjectURL(loaded.blob);
      previewUrl=url;
      dialog.toggleAttribute('data-retained-preview',loaded.retained===true);
      image.alt=record.filename;
      image.src=url;
      try{await image.decode();}catch{throw Error('IMAGE_DECODE_FAILED');}
      local.throwIfAborted();
      loading=false;
      image.hidden=false;immersive.ready();
      const caption=loaded.retained?'':loaded.label??'';
      if(caption==='Live image from the provider')feedback.replaceChildren(node('span',caption,'history-image-caption'));
      else feedback.textContent=caption;
      if(!thumbnail)revealImage(frame,image,{...revealPreference?.(),signal:local,disposeLoading:stopArtwork});
      else cancelArtwork();
    } catch(error) {
      loading=false;cancelArtwork();
      if(!local.aborted){
        if(previewUrl)URL.revokeObjectURL(previewUrl);
        previewUrl=undefined;image.removeAttribute('src');
        immersive.unavailable();feedback.textContent=previewMessage(error);
        const code=error.code??error.message;
        const consentRequired=code==='PREVIEW_READ_SCOPE_MISSING';
        reconnectLabel.textContent=historyPreviewReconnectLabel(record.provider,code);
        reconnectLabel.hidden=!reconnectLabel.textContent;
        dialog.setAttribute('data-preview-unavailable','');
        feedback.classList.toggle('history-unavailable-access-detail',
          previewReconnect.has(code)||previewAccessGuidance.has(code)||consentRequired);
        const retry=consentRequired?null:previewRetry(record,error,feedback,()=>void showImage(index),()=>!local.aborted);
        if(retry){retry.dataset.galleryPreviewRetry='';dialog.querySelector('.gallery-actions').prepend(retry);}
      }
    }
  }
  function gallery(record,trigger) {
    if (previewDialog) closeGallery();
    for (const controller of pending.values()) controller.abort();
    originalFocus=trigger;
    const dialog=node('dialog');
    dialog.className='queue-image-dialog';
    dialog.dataset.filePreview='';
    dialog.setAttribute('aria-label','History image preview');
    dialog.innerHTML='<div class="dialog-head"><h2 data-preview-title></h2><button type="button" data-close>Close</button></div>'+
      '<div class="dialog-body gallery-body"><p role="status"></p><div class="image-frame"><img class="preview" alt="" hidden><span class="history-preview-unavailable-message"><span>Preview Unavailable</span><span data-history-preview-reconnect hidden></span></span></div>'+
      '<div class="gallery-controls"><button type="button" data-prev aria-label="Previous image">←</button><button type="button" data-next aria-label="Next image">→</button></div></div>'+
      '<div class="dialog-foot gallery-actions"><button type="button" data-enter-immersive disabled>Immersive View</button></div>'+
      '<button type="button" data-exit-immersive aria-label="Exit Immersive View">×</button>'+
      '<div class="immersive-controls"><label>Zoom <input type="range" min="100" max="400" value="100" disabled></label><output>100%</output><button type="button" disabled>Fit</button></div>';
    document.body.append(dialog);
    previewDialog=dialog;
    unavailableScenes.sync();
    immersive=wireImmersiveView(dialog);
    dialog.querySelector('[data-close]').onclick=closeGallery;
    dialog.querySelector('[data-prev]').onclick=()=>void showImage(imageIndex-1);
    dialog.querySelector('[data-next]').onclick=()=>void showImage(imageIndex+1);
    dialog.oncancel=event=>{event.preventDefault();if(!immersive.escape())closeGallery();};
    dialog.onkeydown=event=>{
      if(event.target instanceof HTMLInputElement&&event.target.type!=='range')return;
      if(immersive.handleKey(event)){event.preventDefault();return;}
      if(event.target instanceof HTMLInputElement)return;
      if(['ArrowLeft','ArrowRight'].includes(event.key)){
        event.preventDefault();void showImage(imageIndex+(event.key==='ArrowLeft'?-1:1));
      }
    };
    dialog.showModal();
    void showImage(rows.indexOf(record),thumbnails.get(record));
  }
  function releasePreview(slot) {
    unavailableScenes.releaseSlot(slot);
    pending.get(slot)?.abort();
    reveals.get(slot)?.();reveals.delete(slot);
    const image = slot.querySelector('[data-history-preview-image]');
    if (image) {
      URL.revokeObjectURL(image.src);
      thumbnails.delete(previews.get(slot));
      slot.replaceChildren();
    }
  }
  function removeUnavailableArtwork(slot){
    const art=slot.querySelector('[data-places-between]');
    if(!art)return;
    observer.unobserve(art);
    visibleArtwork.delete(art);
    unavailableScenes.releaseSlot(slot);
  }
  async function decodePreview(blob, filename, signal) {
    signal.throwIfAborted();
    const image = new Image();
    const url = URL.createObjectURL(blob);
    image.alt = filename;
    image.decoding = 'async';
    image.dataset.historyPreviewImage = '';
    let cancel;
    const aborted = new Promise((_,reject)=>{
      cancel = () => {
        image.removeAttribute('src');
        reject(signal.reason);
      };
    });
    signal.addEventListener('abort',cancel,{once:true});
    try {
      image.src = url;
      await Promise.race([image.decode(),aborted]);
      signal.throwIfAborted();
      return image;
    } catch (error) {
      URL.revokeObjectURL(url);
      signal.throwIfAborted();
      throw Object.assign(Error('IMAGE_DECODE_FAILED'),{cause:error});
    } finally {
      signal.removeEventListener('abort',cancel);
    }
  }
  function paintUnavailable(slot,error){
    const code=error.code??error.message;
    const record=previews.get(slot);
    const feedback=node('span',previewMessage(error));
    const group=node('div',null,'history-preview-status');
    group.setAttribute('role','status');
    const provider=historyV2Providers[record?.provider];
    const guidance=previewReconnect.has(code)?`Log in to ${provider??'your cloud account'}`:previewAccessGuidance.get(code);
    let art;
    if(guidance){
      group.classList.add('history-preview-unavailable');
      art=unavailableImageArtwork(record?.provider);
      group.append(art);
      const caption=node('span','See You Soon','history-unavailable-login-title');
      caption.setAttribute('aria-hidden','true');
      group.append(caption);
      group.append(node('span',guidance,'history-unavailable-login-subtitle'));
      group.title=feedback.textContent;
      feedback.classList.add('history-unavailable-access-detail');
      slot.dataset.accessUnavailable='';
    }
    group.append(feedback);
    const retry=previewRetry(record,error,feedback,()=>{
      delete slot.dataset.failed;
      delete slot.dataset.accessUnavailable;
      removeUnavailableArtwork(slot);
      slot.replaceChildren();
      pump();
    },()=>!signal.aborted&&slot.isConnected);
    if(retry)group.append(retry);
    removeUnavailableArtwork(slot);
    slot.replaceChildren(group);
    slot.dataset.failed='true';
    if(art?.dataset.placesBetween)observer.observe(art);
  }
  function cloudflareAccessMissing(record){
    return record.provider==='cloudflare'&&!retainedScreenshot(record)&&canRead(record)===false;
  }
  function invalidatePreviewAccess(provider,affected=()=>true,denied=false){
    if(denied)deniedProviders.add(provider);
    else deniedProviders.delete(provider);
    for(const [slot,record] of previews){
      if(record.provider!==provider||!affected(record)||retainedScreenshot(record)||thumbnails.get(record)?.retained)continue;
      releasePreview(slot);
      removeUnavailableArtwork(slot);
      delete slot.dataset.failed;
      delete slot.dataset.accessUnavailable;
      slot.replaceChildren();
      if(cloudflareAccessMissing(record)&&slot.parentElement?.open)
        paintUnavailable(slot,Error('RECONNECT_REQUIRED'));
    }
    if(provider==='cloudflare')reader.clear();
    const current=rows[imageIndex];
    if(previewDialog&&current?.provider===provider&&affected(current)&&
       !retainedScreenshot(current)&&!previewDialog.hasAttribute('data-retained-preview'))
      void showImage(imageIndex);
    pump();
  }
  const observer = new IntersectionObserver(entries=>{
    let previewChanged=false;
    for(const entry of entries){
      const target=entry.target;
      const intersects=target.isConnected&&entry.isIntersecting&&entry.intersectionRect.width>0&&entry.intersectionRect.height>0;
      if(!previews.has(target)){
        if(intersects)visibleArtwork.add(target);
        else visibleArtwork.delete(target);
        continue;
      }
      previewChanged=true;
      if(intersects)visible.add(target);
      else {
        visible.delete(target);
        releasePreview(target);
      }
    }
    if(previewChanged)pump();
    else unavailableScenes.sync();
  },{root:scrollArea??null,threshold:[0,0.001]});
  async function folderPreview(folder,signal){
    const selected=folder.folderUpload.representative;
    const candidates=selected?[selected]:folder.folderUpload.candidates??[];
    for(const candidate of candidates){
      signal.throwIfAborted();
      const record={...folder,kind:'save',status:'verified',sourceRecordId:candidate.operationId,
        filename:candidate.key.split('/').at(-1),bytes:candidate.size,etag:candidate.etag,version:candidate.version,
        destination:{...folder.destination,key:candidate.key}};
      let url;
      try{
        const result=await loadPreview(record,4*1024*1024,signal,1);
        signal.throwIfAborted();
        const image=await decodePreview(result.blob,record.filename,signal);
        url=image.src;
        signal.throwIfAborted();
        const chosen=selected??await selectFolderRepresentative(folder.recordId,candidate.operationId);
        signal.throwIfAborted();
        if(chosen?.operationId===candidate.operationId){url=null;return image;}
        if(chosen)return folderPreview({...folder,folderUpload:{...folder.folderUpload,representative:chosen}},signal);
      }catch(error){
        if(signal.aborted)throw error;
        if(canRead(record)===false)break;
      }finally{
        // Successful decoding hands its own URL to releasePreview.
        if(url)URL.revokeObjectURL(url);
      }
    }
    return null;
  }
  function pump() {
    unavailableScenes.sync();
    if (signal.aborted || previewDialog) return;
    for(const slot of visible){
      if(pending.size>=2)break;
      if(slot.dataset.failed || slot.querySelector('[data-history-preview-image]') || pending.has(slot) || !slot.parentElement.open)continue;
      const record=previews.get(slot);
      if(cloudflareAccessMissing(record)){
        paintUnavailable(slot,Error('RECONNECT_REQUIRED'));
        continue;
      }
      const ctrl=new AbortController();
      pending.set(slot,ctrl);
      const loading=node('span','Loading image…','history-preview-status');
      loading.setAttribute('role','status');
      loading.dataset.previewLoading='';
      slot.replaceChildren(loading);
      let stopArtwork;
      if(!deniedProviders.has(record.provider)){
        void Promise.resolve().then(()=>loadingVisual?.()??{mode:'harmonic'}).then(selection=>{
          if(ctrl.signal.aborted||!loading.isConnected||!slot.parentElement?.open||!visible.has(slot))return;
          stopArtwork=mountLoadingVisual(slot,selection,{fallbackMode:'harmonic'});
        }).catch(()=>{});
      }
      const abortArtwork=()=>stopArtwork?.();
      ctrl.signal.addEventListener('abort',abortArtwork,{once:true});
      void (async()=>{
        try{
          if(slot.dataset.folderRepresentative==='true'){
            const image=await folderPreview(record,ctrl.signal);
            if(ctrl.signal.aborted){if(image)URL.revokeObjectURL(image.src);return;}
            if(image)slot.replaceChildren(image);
            else{slot.textContent='Folder';slot.dataset.failed='true';}
            return;
          }
          const result=await loadPreview(record,4*1024*1024,ctrl.signal,1);
          ctrl.signal.throwIfAborted();
          const image=await decodePreview(result.blob,record.filename,ctrl.signal);
          if(ctrl.signal.aborted){URL.revokeObjectURL(image.src);return;}
          const open=action('',()=>gallery(record,open));
          open.className='history-thumbnail';open.setAttribute('aria-label','Preview '+record.filename);
          open.append(image);
          loading.remove();slot.append(open);
          reveals.set(slot,revealImage(slot,image,{...revealPreference?.(),disposeLoading:stopArtwork}));
          stopArtwork=undefined;
          thumbnails.set(record,result);
        }catch(error){
          if(!ctrl.signal.aborted){
            if(record.provider==='cloudflare'&&record.destination?.key&&error.message==='PREVIEW_SIZE_LIMIT'){
              const open=action(previewMessage(error),()=>gallery(record,open));
              open.className='history-thumbnail';
              open.setAttribute('aria-label','Open image '+record.filename);
              slot.replaceChildren(open);
              slot.dataset.failed='true';
            }else paintUnavailable(slot,error);
          }
        }finally{
          ctrl.signal.removeEventListener('abort',abortArtwork);
          stopArtwork?.();
          loading.remove();
          pending.delete(slot);
          if(!signal.aborted)pump();
        }
      })();
    }
  }
  signal.addEventListener('abort',()=>{
    observer.disconnect();
    setReserve(0);disclosureAnchor=undefined;
    for(const slot of previews.keys())releasePreview(slot);
    visible.clear();
    visibleArtwork.clear();
    reader.clear();
    closeGallery();
  },{once:true});

  function setVisibility(next) {
    view = next;
    for (const update of metadata) update();
  }

  function observeThumbnail(container,slot,record){
    previews.set(slot,record);
    container.append(slot);
    observer.observe(slot);
    if(scrollArea&&anchorContent)container.firstElementChild.addEventListener('click',event=>{
      if(event.defaultPrevented)return;
      const card=container.closest('[data-record-id]');
      const {top,height}=card.getBoundingClientRect();
      disclosureAnchor={container,card,top,height,scroll:scrollArea.scrollTop};
    },{signal});
    let open=container.open;
    container.addEventListener('toggle',()=>{
      if(open!==container.open)unavailableScenes.pause();
      open=container.open;
      restoreDisclosureAnchor(container);
      if(open){
        if(!slot.hasAttribute('data-access-unavailable'))delete slot.dataset.failed;
        pump();
      }else{
        releasePreview(slot);
        unavailableScenes.sync();
      }
    });
  }

  function renderFolder(record){
    const article=node('article',null,'card queue-history-card folder-upload-history');
    article.dataset.recordId=record.recordId;
    article.dataset.provider=record.provider;
    const summary=node('div',null,'queue-card-summary');
    const total=record.folderUpload.total;
    const count=total.toLocaleString()+(total===1?' file':' files');
    summary.append(node('strong',record.filename),node('p',count+' · '+providerName(record.provider),'queue-location'));
    const state=node('span',queueStatus(record.status),'queue-card-status');
    state.dataset.outcome=record.status;
    const top=node('div',null,'queue-card-header');
    top.append(summary,state);
    article.append(top);
    const details=node('details');
    details.append(node('summary','Details'),node('p',count),node('p',savedLocation(record.destination)),
      node('time',date(record.requestedAt,preferences.timezone)));
    article.append(details);
    const representative=record.folderUpload.representative;
    const media=node('details');
    media.append(node('summary','Media'));
    media.open=preferences.previews==='all'||preferences.previews==='first'&&isFirstPage;
    if(representative||record.folderUpload.candidates?.length){
      const slot=node('div',null,'history-preview history-preview-frame');
      slot.dataset.folderRepresentative='true';
      observeThumbnail(media,slot,record);
    }else{
      const fallback=node('span','Folder','muted');media.append(fallback);
    }
    article.append(media);
    return article;
  }

  function render(record) {
    if(record.kind==='folder-upload')return renderFolder(record);
    const article=node('article',null,'card queue-history-card');
    article.dataset.recordId=record.recordId;
    article.dataset.provider=record.provider;
    const top=node('div',null,'queue-card-header');
    const heading=node('strong',record.filename ?? 'N/A');
    const summary=node('div',null,'queue-card-summary');
    const timestamp=date(record.terminalAt ?? record.requestedAt,preferences.timezone);
    const when=node('time',null,'history-card-timestamp');
    const at=record.terminalAt ?? record.requestedAt;
    if(Number.isFinite(at)){
      const value=new Date(at);
      when.dateTime=value.toISOString();
      when.append(node('span',value.toLocaleDateString('en-US',{timeZone:preferences.timezone,month:'numeric',day:'numeric',year:'numeric'})),
        node('span',value.toLocaleTimeString('en-US',{timeZone:preferences.timezone,hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true})));
    }else when.textContent='N/A';
    const basic=record.provider!=='cloudflare', compact=basic&&preferences.preset==='compact';
    summary.append(heading);
    const label=node('span',record.kind==='screenshot'&&storageFull(record.provider,record.code)?'Storage Full':queueStatus(record.status),'queue-badge');
    label.dataset.outcome=record.status;
    const location=node('p',null,'queue-location');
    if(!basic)summary.append(location);
    const status=node('div',null,'queue-card-status');
    status.append(when,label);
    top.append(summary,status);
    const provider=providerName(record.provider);
    const updateSummary=()=>{
      when.hidden=compact||view.hideNA&&!timestamp;
      const path=savedLocation(record.destination);
      const full=!compact&&(path||!view.hideNA) ? `${provider} · ${path||'N/A'}` :
       record.destination?.location ? provider+' · '+basicLocationLabel(record.destination.location) : provider;
      if(basic)location.textContent=full;
      else paintCloudflareLocation(location,full,(record.destination?.key??record.destination?.folder)?.split('/').filter(Boolean).at(-1));
    };
    metadata.push(updateSummary);
    updateSummary();
    article.append(top);
    if(basic)article.append(location);
    const actions=node('div',null,'queue-actions');
    const feedback=node('p',null,'queue-feedback');
    feedback.setAttribute('role','status');
    names.set(record.recordId,[heading,record,feedback]);nameControl(heading,record,feedback);
    const unavailable=basic?'':downloadReason(record);
    if(!basic&&!unavailable||basicDownloadAvailable(record)){
    const downloadFile=action('Download',()=>{
      const controller=new AbortController();
      actions.querySelector('[data-download-authorize]')?.remove();
      downloadFile.disabled=true;
      feedback.textContent='Downloading saved file…';
      const cancel=action('Cancel download',()=>controller.abort());
      actions.append(cancel);
      const save=basic?downloadBasicHistoryFile(record,filename(record.filename),controller.signal):download(record,controller.signal);
      void save.then(()=>{feedback.textContent='Download complete.';},error=>{
        feedback.textContent=errorMessage(error,'Download failed. Check the connection and saved file.');
        if(record.provider!=='dropbox'||error.code!=='PREVIEW_READ_SCOPE_MISSING')return;
        const authorize=action('Allow Dropbox file-read access',async()=>{
          authorize.disabled=true;
          try{await authorizeBasicDownload(record);authorize.remove();feedback.textContent='File access authorized. Choose Download to retrieve the file.';}
          catch{feedback.textContent='Dropbox file access could not be authorized. Check Remotes.';}
          finally{authorize.disabled=false;}
        });
        authorize.dataset.downloadAuthorize='';
        actions.append(authorize);
      })
        .finally(()=>{downloadFile.disabled=false;cancel.remove();});
    });
    downloadFile.dataset.download='';
    downloadFile.setAttribute('aria-label','Download '+(record.filename ?? 'saved file'));
    actions.append(downloadFile);
    }
    if(record.status==='verified'&&(basicHistoryProvider(record.provider)||!basic&&record.destination?.key&&canRead(record)!==false)) {
      const go=action('GO TO',async()=>{
        go.disabled=true;
        try{await (basic?openBasicDestination(record.provider):goTo(record));}catch(error){feedback.textContent=errorMessage(error,'Saved location is unavailable.');}
        finally{go.disabled=false;}
      });
      go.dataset.go='';
      actions.append(go);
    }
    let receipt;
    if(record.kind==='screenshot'&&record.deliveryId){
      receipt=node('details',null,'history-receipt');
      receipt.append(node('summary','Receipt'));
      const fields=node('dl',null,'queue-record-fields');
      const field=(title,value)=>fields.append(node('dt',title),node('dd',value??'Not recorded'));
      field('Capture',record.bytes>0?'Captured':'Not recorded');
      field('Provider',providerName(record.provider));
      field('Destination',savedLocation(record.destination)||'Not recorded');
      field('Delivery',queueStatus(record.status));
      if(record.httpStatus!=null)field('HTTP status',String(record.httpStatus));
      if(record.code)field('Error',record.code);
      if(record.failureStage)field('Stage',record.failureStage);
      if(record.proofLevel)field('Verification',record.proofLevel);
      receipt.append(fields);
      if(storageFull(record.provider,record.code))receipt.append(node('p','Free up storage or choose another destination. Check an uncertain delivery before retrying.'));
      const resultText=node('p',null,'queue-feedback');
      resultText.setAttribute('role','status');
      receipt.append(resultText);
      // Shared by successive History renders, not persisted as a receipt.
      // Opening the disclosure itself never calls the provider.
      const state=receiptFeedback.get(record.recordId)??{busy:false,text:''};
      let check;
      const paint=()=>{
        resultText.textContent=state.text;
        if(check)check.disabled=state.busy;
      };
      state.paint=paint;
      signal?.addEventListener('abort',()=>{if(state.paint===paint)delete state.paint;},{once:true});
      if(record.status!=='verified'){
        check=action('Verify with provider',async()=>{
          if(state.busy)return;
          state.busy=true;state.text='Checking the original publication…';
          receiptFeedback.set(record.recordId,state);
          while(receiptFeedback.size>200){
            const oldest=[...receiptFeedback].find(([id,value])=>id!==record.recordId&&!value.busy);
            if(!oldest)break;
            receiptFeedback.delete(oldest[0]);
          }
          state.paint?.();
          try{
            const result=await screenshotRequest('reconcile',{operationId:record.sourceRecordId});
            const output=result?.outputs?.find(item=>item.outputId===record.deliveryId);
            state.text=output?.state==='confirmed'?'This screenshot was verified.':
              'The original publication could not be proven. No new upload was requested.';
          }catch(error){state.text=errorMessage(error,'Could not verify the screenshot. Check Remotes.');}
          finally{state.busy=false;state.paint?.();}
        });
        receipt.append(check);
      }
      paint();
    }
    if(playMedia&&!basic&&record.kind!=='screenshot'&&record.status==='verified'&&record.etag&&
      savedMediaType({key:record.destination?.key})){
      const play=action('Play',()=>playMedia({
        title:record.filename,key:record.destination.key,
        resolve:(read,signal)=>historyMediaObject(read,record,signal,locate),
        download:(object,signal)=>download(record,signal,object)
      }));
      play.setAttribute('aria-label','Play '+record.filename);
      play.disabled=canRead(record)===false;
      actions.append(play);
    }
    if(playMedia&&basicDownloadAvailable(record)&&/\.mp3$/i.test(record.filename??'')&&
       record.bytes>0&&record.bytes<=mediaPreviewLimit){
      const play=action('Play',()=>playMedia({title:record.filename,key:record.filename,
        readBlob:async signal=>{
          const {file,release}=await stageBasicHistoryFile(record,signal,{playback:true});
          return {blob:file.slice(0,file.size,'audio/mpeg'),release};
        },
        download:(_,signal)=>downloadBasicHistoryFile(record,filename(record.filename),signal)
      }));
      play.setAttribute('aria-label','Play '+record.filename);
      actions.append(play);
    }
    const previewable=basic ? !!basicImageMime(record) :
      retainedScreenshot(record)||record.status==='verified'&&isImage({key:record.destination?.key ?? record.filename ?? ''});
    if(previewable)rows.push(record);
    const details=node('details');
    const disclosure=(title,open)=>{
      const detail=node('details');detail.open=open;detail.append(node('summary',title));
      return detail;
    };
    function thumbnail(container){
      const slot=node('div',null,'history-preview history-preview-frame');
      observeThumbnail(container,slot,record);
    }
    if(!basic&&previewable){
      const media=disclosure('Media',preferences.previews==='all'||preferences.previews==='first'&&isFirstPage);
      thumbnail(media);article.append(media);
      if(actions.childElementCount===2)wireMediaSingularity(media,actions,signal);
    }
    if(actions.childElementCount)article.append(actions);
    article.append(feedback);
    if(receipt)article.append(receipt);
    if(basic){
      const imagePref=preferences.basicPreviews??'all';
      if(previewable){
        const image=disclosure('Image',imagePref==='all'||imagePref==='first'&&isFirstPage);
        thumbnail(image);article.append(image);
        if(actions.childElementCount===2&&actions.querySelector('[data-download]')&&actions.querySelector('[data-go]'))
          wireMediaSingularity(image,actions,signal);
      }
      const host=safeHistoryURL(record.hostUrl);
      if(host)article.append(node('p',new URL(host).hostname,'queue-location'));
    }
    const urls=disclosure('URLs',false);
    urls.className='history-urls';
    if(!basic){
      const publicURL=safeHistoryURL(record.publicUrl);
      const screenshotURLs=record.kind==='screenshot'&&record.deliveryId&&record.destination?.bucket;
      if(screenshotURLs||publicURL){
        const publicURLs=node('section',null,'history-url-group');
        publicURLs.append(node('strong','Public URLs'));
        if(screenshotURLs){
          const holder=node('div');holder.dataset.destinationUrls='';
          publicURLs.append(holder);
        }else{
          const link=node('a',publicURL,'history-record-url');
          link.href=publicURL;link.title=publicURL;link.target='_blank';link.rel='noreferrer noopener';publicURLs.append(link);
        }
        let refreshPublicUrls;
        const update=()=>{
          const hidden=!historyV2FieldVisible(view,record.provider,'publicUrl',true);
          if(publicURLs.hidden===hidden)return;
          publicURLs.hidden=hidden;
          refreshPublicUrls?.();
        };
        metadata.push(update);update();
        urls.append(publicURLs);
        if(screenshotURLs)refreshPublicUrls=wireHistoryDestinationUrls(urls,{request:screenshotRequest,
          params:{operationId:record.sourceRecordId,outputId:record.deliveryId},
          location:{bucketName:record.destination.bucket},confirmed:record.status==='verified',
          isVisible:()=>!publicURLs.hidden});
      }
    }
    if(record.origin!=='manual-local'&&record.saveMode!=='local-upload')for(const [field,label] of [['hostUrl','Host URL'],['sourceUrl','Source URL']]){
      const href=safeHistoryURL(record[field]);
      const section=node('section',null,'history-url-group');
      section.dataset.urlField=field;
      section.append(node('strong',label));
      if(href){
        const link=node('a',href,'history-record-url');
        link.href=href;link.title=href;link.target='_blank';link.rel='noopener noreferrer';
        link.addEventListener('click',event=>event.stopPropagation());
        section.append(link);
      }else section.append(node('p','N/A'));
      urls.append(section);
    }
    urls.dataset.historyUrl='urls';
    if(urls.childElementCount>1)article.append(urls);
    urls.open=preferences.hostUrlDefault==='expanded'||preferences.sourceUrlDefault==='expanded';
    if(basic||flags.showAdvancedDetails) {
      details.append(node('summary','Details'));
      if(basic||flags.showAdvancedDetails){
        const list=node('dl',null,'queue-record-fields');
        const tracked = [];
        function track(field,available,...elements) {
          tracked.push({field,available,elements});
        }
        function field(key,value,url=false,label=historyV2FieldLabels[key]){
          if((record.origin==='manual-local'||record.saveMode==='local-upload')&&
             ['hostTitle','hostUrl','sourceUrl','originalUrl'].includes(key))return;
          const term=node('dt',label);
          const item=node('dd');
          if(key==='objectId')item.dataset.providerObject='';
          const href=url ? safeHistoryURL(value) : null;
          if(href){
            const link=node('a',href);
            link.href=href;link.target='_blank';link.rel='noreferrer noopener';item.append(link);
          }else item.textContent=(url?null:value) ?? 'N/A';
          list.append(term,item);
          track(key,url ? !!href : hasHistoryV2Value(value),term,item);
        }
        if(!basic)field('originalFilename',record.originalFilename);
        field('requested',date(record.requestedAt,preferences.timezone));
        field('completed',date(record.terminalAt,preferences.timezone));
        field('mime',record.mime);
        if(basic||flags.showFileSize)field('bytes',record.bytes);
        if(basic||flags.showVerification)field('proof',record.proofLevel);
        field('objectId',record.providerObjectId);
        if(!basic){
          field('saveMethod',record.method ?? record.saveMode);
          field('hostTitle',record.hostTitle);
          if(flags.showSourceUrl)field('originalUrl',record.originalUrl,true);
          if(flags.showRemoteUrl)field('remoteUrl',record.remoteUrl,true,'Remote URL');
        }
        if(basic)field('error',record.code,false,'Error');
        details.append(list);
        if(record.metadata){
          const data=node('pre',JSON.stringify(record.metadata,null,2));
          details.append(data);
          track('metadata',true,data);
        }
        const update = () => {
          for (const {field,available,elements} of tracked) {
            const visible = historyV2FieldVisible(view,record.provider,field,available);
            for (const element of elements) element.hidden = !visible;
          }
          list.hidden = !list.querySelector('dt:not([hidden])');
        };
        metadata.push(update);
        update();
      }
      article.append(details);
    }
    if(!basic&&!['verified','cancelled'].includes(record.status)){
      const error=disclosure('Error',false);
      if(record.code)error.append(node('p',record.code));
      error.append(node('p',record.status==='uncertain'||record.status==='uploaded'?
        'Check the receipt or the destination before retrying.':'Check the saved location and connection in Remotes before retrying.'));
      article.append(error);
    }
    return article;
  }
  return {render,setVisibility,invalidatePreviewAccess,get previewOpen(){return !!previewDialog;}};
}
