import {wireAudioProgress} from './media-progress.mjs';
import {mountLoadingVisual} from '../src/explorer/loading-visual.mjs';
import {mediaPreviewLimit, readSavedMedia, savedMediaType} from '../src/explorer/saved-media.mjs';

const messages = {
 AUTH_REQUIRED: 'Reconnect in Remotes to play this file.',
 REAUTH_REQUIRED: 'Reconnect in Remotes to play this file.',
 TOKEN_EXPIRED: 'Reconnect in Remotes to play this file.',
 SCOPE_UNAUTHORIZED: 'This account is unavailable. Check the connection in Remotes.',
 HTTP_401: 'Reconnect in Remotes to play this file.',
 HTTP_403: 'The provider denied access to this file.',
 HTTP_404: 'This file is no longer available at its saved location.',
 HTTP_503: 'The provider is temporarily unavailable. Try again when the connection is restored.',
 RESULT_NOT_FOUND: 'This file is no longer available at its saved location.',
 RESULT_CHANGED: 'The file at this location has changed.',
 OBJECT_CHANGED: 'The file at this location has changed. Refresh the folder or choose another save.',
 OBJECT_IDENTITY_UNAVAILABLE: 'The provider did not return the identity needed to verify these bytes.',
 VERIFIED_RESULT_REQUIRED: 'The original saved file could not be verified.',
 MEDIA_EMPTY: 'This file is empty.',
 MEDIA_TYPE_UNSUPPORTED: 'Inline playback is unavailable for this file type.',
 PREVIEW_SIZE_LIMIT: `Inline playback supports files up to ${mediaPreviewLimit / 1024 / 1024} MiB. Use Download for the full file.`,
 RANGE_RESPONSE_INVALID: 'The provider returned an incomplete or invalid byte range.',
 RANGE_NOT_SUPPORTED: 'The provider did not return a usable byte range.',
 ENGINE_READ_TIMEOUT: 'The provider read timed out. Check your connection and try again.',
 RESULT_LOOKUP_FAILED: 'Could not locate the saved file. Check your connection and access in Remotes.',
 PREVIEW_READ_SCOPE_MISSING:'Use Download on this History card to authorize read access, then open playback again.',
 AUTH_ACCOUNT_CHANGED:'Reconnect the original saved account in Remotes.',
 MEDIA_READ_TIMEOUT: 'Playback preparation timed out. Try again or use Download.'
};

const audioControls=`<div data-neon-audio hidden>
 <button type="button" data-audio-toggle disabled>Play</button>
 <div class="neon-seek"><span data-audio-fill aria-hidden="true"></span>
 <input type="range" data-audio-seek aria-label="Seek audio" min="0" max="1" step="0.05" value="0" disabled></div>
 <output data-audio-time>0:00 / –:––</output>
</div>`;

export function createSavedMediaPlayer({dialog,closeDialog,api,report}) {
 let active;

 function reset(){
  const session=active;
  if(!session)return;
  active=undefined;
  session.dispose();
 }

 function open({title,key,resolve,readBlob,download,loadingVisual,navigation,history=false,initiallyImmersive=false}){
  reset();
  const video=savedMediaType({key})?.startsWith('video/');
  dialog(title,`<section class="saved-media-player" data-saved-media ${navigation?'data-gallery':''} ${video?'data-video':''} ${history?'data-history-media':''}>
   <p data-media-status role="status">Preparing playback…</p>
   <div data-media-surface>${video?'':audioControls}</div>
   ${navigation?.markup??''}
   <div class="saved-media-actions"><button type="button" data-media-resume hidden>Prepare playback</button>
   <button type="button" data-media-immersive>${video?'Expand video':'Immersive View'}</button>
   <button type="button" data-media-download disabled>Download</button></div>
   <button type="button" id="exit-immersive" data-exit-immersive aria-label="${video?'Restore video view':'Exit Immersive View'}" title="${video?'Restore video view (Esc)':'Exit Immersive View (Esc)'}">×</button>
  </section>`);
  const root=document.querySelector('[data-saved-media]'),frame=root.closest('dialog');
  const status=root.querySelector('[data-media-status]'),surface=root.querySelector('[data-media-surface]');
  const button=root.querySelector('[data-media-download]'),resume=root.querySelector('[data-media-resume]');
  const enter=root.querySelector('[data-media-immersive]'),exit=root.querySelector('[data-exit-immersive]');
  const controls=root.querySelector('[data-neon-audio]');
  let task,media,resource,visible=false,started=false;
  const session=active={dispose,exitImmersive};
  const belongs=()=>active===session&&root.isConnected&&frame.open;
  const displayed=()=>belongs()&&!document.hidden&&visible;
  const mediaError=(code,fallback='The saved file could not be read. Check your connection and try again.')=>{
   status.style.visibility='visible';
   status.setAttribute('role','alert');status.dataset.code=code;status.textContent=messages[code]??fallback;
  };
  const syncControls=()=>{
   const immersing=frame.hasAttribute('data-immersive');
   enter.hidden=immersing;
   if(controls){
    controls.hidden=!immersing;
    if(media)media.controls=!immersing;
   }
  };
  function exitImmersive(){
   if(!frame.hasAttribute('data-immersive'))return false;
   frame.removeAttribute('data-immersive');syncControls();
   enter.focus({preventScroll:true});
   return true;
  }
  enter.onclick=()=>{
   frame.setAttribute('data-immersive','');syncControls();
   exit.focus({preventScroll:true});
  };
  exit.onclick=exitImmersive;
  frame.toggleAttribute('data-immersive',initiallyImmersive);
  navigation?.bind(root);
  syncControls();
  if(initiallyImmersive&&!frame.contains(document.activeElement))exit.focus({preventScroll:true});

  function release(){
   const prior=task;
   task=undefined;
   prior?.controller.abort();
   prior?.stopLoading?.();
   if(media){
    media.pause();media.removeAttribute('src');media.load();media.remove();media=undefined;
   }
   if(prior?.url)URL.revokeObjectURL(prior.url);
   void prior?.releaseBlob?.();
   if(controls){
    controls.querySelector('[data-audio-toggle]').disabled=true;
    controls.querySelector('[data-audio-toggle]').textContent='Play';
    controls.querySelector('[data-audio-seek]').disabled=true;
    controls.querySelector('[data-audio-fill]').style.transform='scaleX(0)';
    controls.querySelector('[data-audio-time]').value='0:00 / –:––';
   }
  }
  function suspend(){
   if(!task)return;
   release();
   status.setAttribute('role','status');status.style.visibility='visible';
   status.textContent='Playback stopped when this file left view.';
   resume.hidden=false;
  }
  function onVisibility(){
   if(document.hidden)suspend();
   else if(!started&&displayed())void start();
  }
  const observer=new IntersectionObserver(entries=>{
   visible=entries.at(-1)?.isIntersecting===true;
   if(!visible)suspend();
   else if(!started&&displayed())void start();
  });
  observer.observe(surface);
  document.addEventListener('visibilitychange',onVisibility);
  function dispose(){
   release();observer.disconnect();document.removeEventListener('visibilitychange',onVisibility);
  }
  resume.onclick=()=>{if(displayed())void start();};

  button.disabled=!download||!readBlob;
  button.onclick=()=>{
   if(!download||!resource&&!readBlob)return;
   const original=resource;
   const controller=new AbortController();
   button.disabled=true;
   // The requested export owns its own lifetime even when playback is removed.
   void Promise.resolve().then(()=>download(original,controller.signal)).catch(error=>report(error.message))
    .finally(()=>{if(belongs())button.disabled=false;});
  };
  async function start(){
   if(task||!displayed())return;
   started=true;
   resume.hidden=true;
   status.setAttribute('role','status');status.style.visibility='visible';status.textContent='Preparing playback…';
   const controller=new AbortController(),deadline=AbortSignal.timeout(120000);
   const signal=AbortSignal.any([controller.signal,deadline]);
   const current=task={controller};
   const stillCurrent=()=>displayed()&&task===current&&!controller.signal.aborted;
   const read=(method,input)=>api(method,input,{quiet:true,reconnect:false,readTimeout:15000,signal});
   if(video)void Promise.resolve().then(()=>loadingVisual?.()).then(selection=>{
    if(!stillCurrent()||media)return;
    current.stopLoading=mountLoadingVisual(surface,selection??{mode:'plain'});
   }).catch(()=>{});
   try{
    let blob;
    if(readBlob){
     const prepared=await readBlob(signal);
     if(!stillCurrent()){await prepared.release?.();return;}
     current.releaseBlob=prepared.release;blob=prepared.blob;
    }else{
     const located=await resolve(read,signal);
     if(!stillCurrent())return;
     resource=located;
     button.disabled=!download;
     blob=await readSavedMedia(input=>read('readFileChunk',input),located,signal);
    }
    signal.throwIfAborted();
    if(!stillCurrent())return;
    media=document.createElement(video?'video':'audio');
    media.preload='metadata';media.setAttribute('aria-label',title);
    media.addEventListener('loadedmetadata',()=>{
     if(!stillCurrent())return;
     current.stopLoading?.();current.stopLoading=undefined;
     if(video&&navigation&&media.videoWidth&&media.videoHeight>media.videoWidth){
      root.setAttribute('data-portrait','');
      surface.style.setProperty('--portrait-ratio',media.videoWidth+' / '+media.videoHeight);
     }
     status.style.visibility='hidden';
    },{signal:controller.signal});
    media.addEventListener('error',()=>{
     if(!stillCurrent())return;
     const code=media.error?.code;
     release();
     mediaError(code===3?'MEDIA_DECODE_FAILED':'MEDIA_CODEC_OR_CONTAINER_UNSUPPORTED',
      code===3?'The browser could not decode this saved media. It may be damaged.':
      'The browser could not open this media. The format or codec may be unsupported, or the file may be damaged.');
    },{signal:controller.signal});
    media.addEventListener('play',()=>{if(!stillCurrent())suspend();},{signal:controller.signal});
    const updateProgress=controls?wireAudioProgress(media,controls,controller.signal,error=>mediaError(error.name,error.message)):null;
    syncControls();
    if(video)media.controls=true;
    surface.append(media);
    current.url=URL.createObjectURL(blob);
    media.src=current.url;
    updateProgress?.();
   }catch(error){
    if(stillCurrent()){
     release();
     mediaError(deadline.aborted?'MEDIA_READ_TIMEOUT':error.code??'FILE_READ_FAILED');
    }
   }
  }
 }

 return {open,reset,exitImmersive:()=>active?.exitImmersive(),close:()=>{if(active)closeDialog();}};
}
