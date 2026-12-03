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
  <div class="settings-row"><label for="loading-demo-context">Preview loader</label><select id="loading-demo-context"><option value="gallery">Gallery</option><option value="history">History</option></select></div>
  <div class="settings-row"><label for="loading-demo-surface">Cloudy preview surface</label><select id="loading-demo-surface"><option value="embedded">Embedded</option><option value="floating">Floating notification</option></select></div>
  <div class="loading-preview-controls"><button type="button" data-preview-loading>Preview loading</button><button type="button" data-preview-transition>Preview transition / Replay</button><button type="button" data-stop-loading>Stop preview</button></div>
  <p data-loading-demo-status role="status"></p><div class="loading-sample"></div>`;
 section.append(settings);
 const find=id=>settings.querySelector(id);
 const palette=find('#cloudy-appearance'),full=find('#full-cloudy-animation'),style=find('#image-reveal-style');
 const speed=find('#image-reveal-speed'),duration=find('#image-reveal-duration'),context=find('#loading-demo-context');
 const surface=find('#loading-demo-surface'),sample=find('.loading-sample'),status=find('[data-loading-demo-status]');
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
   const visual=await selection(context.value);
   if(signal.aborted)return;
   const floating=visual.mode==='cloudy'&&surface.value==='floating';
   const dispose=mountLoadingVisual(floating?document.body:sample,{...visual,floating,label:floating?'Preview loading':'Loading'},{observe:sample});
   signal.addEventListener('abort',dispose,{once:true});
   if(next==='transition'){
    const image=new Image();image.alt='Local image reveal sample';
    image.src=new URL('./icons/loading-preview-sample.png',import.meta.url).href;
    const delay=reduce.matches?0:750;
    later(signal,()=>void image.decode().then(()=>{
     if(signal.aborted)return;
     sample.append(image);
     revealImage(sample,image,{...preferences.reveal(),signal,disposeLoading:dispose});
    }).catch(()=>{if(!signal.aborted)stop();}),delay);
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
  const value=preferences.value;
  palette.value=value.appearance;full.checked=value.full;style.value=value.style;
  speed.value=value.speeds[style.value]??1;
  paintSpeed();
 }
 async function save(change,replay){
  try{
   await preferences.update(change);paint();
   if(replay&&!closed&&(kind||replay==='transition'))void play(kind??'transition');
  }catch{status.textContent='Could not save this preference.';paint();}
 }
 palette.onchange=()=>void save(value=>({...value,appearance:palette.value}),true);
 full.onchange=()=>void save(value=>({...value,full:full.checked}),true);
 style.onchange=()=>void save(value=>({...value,style:style.value}),true);
 speed.oninput=paintSpeed;
 speed.onchange=()=>{
  const selected=style.value,multiplier=Number(speed.value);
  void save(value=>({...value,speeds:{...value.speeds,[selected]:multiplier}}),'transition');
 };
 const replay=()=>{if(kind)void play(kind);};
 context.onchange=surface.onchange=replay;
 section.addEventListener('redown-loader-selection',replay);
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
 paint();
 return ()=>{
  closed=true;stop();observer.disconnect();
  section.removeEventListener('redown-loader-selection',replay);
  document.removeEventListener('visibilitychange',onVisibility);
  document.removeEventListener('redown-live-success',stop);
  document.removeEventListener('redown-live-operation-notice',stop);
  window.removeEventListener('pagehide',stop);
  reduce.removeEventListener('change',paintSpeed);
 };
}
