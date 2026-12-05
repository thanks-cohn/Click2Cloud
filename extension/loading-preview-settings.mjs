import {mountLoadingVisual} from '../src/explorer/loading-visual.mjs';
import {revealImage} from '../src/explorer/image-reveal.mjs';
import {cloudyAppearances,speedReadout} from './loading-preferences.mjs';

export function mountLoadingPreviewSettings(section,{preferences,selection}){
 const settings=document.createElement('div');
 settings.innerHTML=`
  <div class="settings-row"><label for="cloudy-appearance">Cloudy appearance</label><select id="cloudy-appearance">${Object.entries(cloudyAppearances).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></div>
  <label class="settings-row" for="full-cloudy-animation">Full Cloudy animation <input id="full-cloudy-animation" type="checkbox" aria-describedby="cloudy-description"></label>
  <p id="cloudy-description" class="muted">Show the moving road and full Cloudy scene. Turn off for bobbing Cloudy, its spinning propeller and cycling loading dots without the landscape.</p>
  <div class="settings-row"><label for="image-reveal-style">Image reveal / transition</label><select id="image-reveal-style"><option value="retro">Retro Battle Reveal</option><option value="fade">Fade in</option><option value="instant">Instant / no transition</option></select></div>
  <label for="image-reveal-speed">Reveal speed</label>
  <div class="settings-row"><span>Slow</span><input id="image-reveal-speed" type="range" min="0.25" max="2" step="0.05" aria-describedby="image-reveal-duration"><span>Fast</span></div>
  <p id="image-reveal-duration" role="status"></p>
  <button type="button" data-save-loading-presentation>Save animation settings</button> <span data-loading-save-status role="status"></span>
  <div class="settings-row"><label for="loading-demo-context">Preview loader</label><select id="loading-demo-context"><option value="gallery">Gallery</option><option value="history">History</option></select></div>
  <div class="settings-row"><label for="loading-demo-surface">Cloudy preview surface</label><select id="loading-demo-surface"><option value="embedded">Embedded</option><option value="floating">Floating notification</option></select></div>
  <div class="loading-preview-controls"><button type="button" data-preview-loading>Preview loading</button><button type="button" data-preview-transition>Preview transition / Replay</button><button type="button" data-stop-loading>Stop preview</button></div>
  <p data-loading-demo-status role="status"></p><div class="loading-sample"></div>`;
 section.append(settings);
 const find=id=>settings.querySelector(id);
 const palette=find('#cloudy-appearance'),full=find('#full-cloudy-animation'),style=find('#image-reveal-style');
 const speed=find('#image-reveal-speed'),duration=find('#image-reveal-duration'),context=find('#loading-demo-context');
 const surface=find('#loading-demo-surface'),sample=find('.loading-sample'),status=find('[data-loading-demo-status]');
 const saveButton=find('[data-save-loading-presentation]'),saveStatus=find('[data-loading-save-status]');
 const draft=new Map();
 let saving=false;
 function previewPreferences(){
  const {speeds,...value}=preferences.value;
  const next={...value,speeds:{...speeds}};
  for(const [key,value] of draft){
   if(key==='retro'||key==='fade')next.speeds[key]=value;
   else next[key]=value;
  }
  return next;
 }
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let active,kind,closed=false;
 const later=(signal,callback,ms)=>{
  const timer=setTimeout(()=>{if(!signal.aborted)callback();},ms);
  signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
 };
 function stop(){
  active?.abort();active=kind=undefined;sample.replaceChildren();status.textContent='';
 }
 async function play(next){
  stop();
  if(closed||document.hidden||!sample.isConnected)return;
  if(!document.dispatchEvent(new Event('redown-check-notification-preview',{cancelable:true})))return;
  const job=new AbortController();active=job;kind=next;
  const {signal}=job;
  status.textContent='Local preview';
  try{
   const {appearance,full,style,speeds}=previewPreferences();
   const visual=await selection(context.value).catch(()=>({mode:'plain'}));
   if(signal.aborted)return;
   const floating=visual.mode==='cloudy'&&surface.value==='floating';
   const dispose=mountLoadingVisual(floating?document.body:sample,{...visual,appearance,full,floating,label:floating?'Preview loading':'Loading'},{observe:sample});
   signal.addEventListener('abort',dispose,{once:true});
   if(next==='transition'){
    const image=new Image();image.alt='Local image reveal sample';
    image.src=new URL('./icons/loading-preview-sample.png',import.meta.url).href;
    await image.decode();
    if(signal.aborted)return;
    sample.append(image);
    revealImage(sample,image,{style,speed:speeds[style]??1,signal,disposeLoading:dispose});
   }
   later(signal,stop,12000);
  }catch{if(!signal.aborted)stop();}
 }
 function paintSpeed(){
  const noMotion=reduce.matches||style.value==='instant';
  speed.disabled=noMotion;
  duration.textContent=noMotion?reduce.matches?'Reduced motion uses an immediate reveal.':'Instant reveal has no duration.':speedReadout(style.value,Number(speed.value));
 }
 function paint(){
  const value=previewPreferences();
  palette.value=value.appearance;full.checked=value.full;style.value=value.style;
  speed.value=value.speeds[style.value]??1;
  saveButton.disabled=saving||!draft.size;
  paintSpeed();
 }
 function playIfVisible(next){
  const rect=sample.getBoundingClientRect();
  if(rect.bottom>0&&rect.top<innerHeight)void play(next);
  else stop();
 }
 function change(key,value,next){
  const committed=preferences.value;
  if(!saving&&value===(key==='retro'||key==='fade'?committed.speeds[key]:committed[key]))draft.delete(key);
  else draft.set(key,value);
  saveStatus.textContent='';
  paint();
  playIfVisible(next);
 }
 saveButton.onclick=async()=>{
  const changes=new Map(draft);
  saving=true;paint();
  try{
   await preferences.update(current=>{
    for(const [key,value] of changes){
     if(key==='retro'||key==='fade')current.speeds[key]=value;
     else current[key]=value;
    }
    return current;
   });
   for(const [key,value] of changes)if(draft.get(key)===value)draft.delete(key);
   saveStatus.textContent=draft.size?'Saved. New edits are pending.':'Saved.';
  }catch{saveStatus.textContent='Save could not be confirmed. Your edits are available to retry.';}
  finally{saving=false;paint();}
 };
 palette.onchange=()=>change('appearance',palette.value,kind??'loading');
 full.onchange=()=>change('full',full.checked,kind??'loading');
 style.onchange=()=>change('style',style.value,'transition');
 speed.oninput=()=>{
  if(style.value!=='instant')change(style.value,Number(speed.value),'transition');
 };
 const replay=()=>{if(kind)void play(kind);};
 context.onchange=surface.onchange=replay;
 const loaderChanged=event=>{if(event.detail===context.value)playIfVisible(kind??'loading');};
 section.addEventListener('redown-loader-selection',loaderChanged);
 find('[data-preview-loading]').onclick=()=>void play('loading');
 find('[data-preview-transition]').onclick=()=>void play('transition');
 find('[data-stop-loading]').onclick=stop;
 const observer=new IntersectionObserver(entries=>{if(!entries.at(-1)?.isIntersecting)stop();});
 observer.observe(sample);
 const onVisibility=()=>{if(document.hidden)stop();};
 document.addEventListener('visibilitychange',onVisibility);
 document.addEventListener('redown-live-success',stop);
 document.addEventListener('redown-live-operation-notice',stop);
 window.addEventListener('pagehide',stop);
 reduce.addEventListener('change',paintSpeed);
 const unsubscribe=preferences.subscribe(paint);
 paint();
 return ()=>{
  closed=true;stop();observer.disconnect();unsubscribe();
  section.removeEventListener('redown-loader-selection',loaderChanged);
  document.removeEventListener('visibilitychange',onVisibility);
  document.removeEventListener('redown-live-success',stop);
  document.removeEventListener('redown-live-operation-notice',stop);
  window.removeEventListener('pagehide',stop);
  reduce.removeEventListener('change',paintSpeed);
 };
}
