// Bundled, decorative artwork. The History card owns the reason and actions.
function legacyUnavailableImageArtwork() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 88 60');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('focusable','false');
  svg.innerHTML='<path d="M22 45a12 12 0 0 1-1-24 16 16 0 0 1 29-5 11 11 0 0 1 16 10 10 10 0 0 1-3 19Z" fill="#b09bdf"/>'+
    '<path d="M24 31q3 4 6 0m6 0q3 4 6 0" fill="none" stroke="#352d50" stroke-width="1.6" stroke-linecap="round"/>'+
    '<rect x="47" y="29" width="30" height="23" rx="5" fill="#6eb8e8"/>'+
    '<path d="M52 46l6-7 5 4 4-4 5 7" fill="none" stroke="#273b60" stroke-width="1.3" stroke-linejoin="round"/>'+
    '<path d="M64 31v-4a4 4 0 0 1 8 0v4" fill="none" stroke="#69324f" stroke-width="1.6"/>'+
    '<rect x="62" y="30" width="12" height="9" rx="2" fill="#ee7890"/>';
  return svg;
}

const providers = new Set(['onedrive','google','cloudflare','dropbox']);
// Optional packaged PNG overrides; keep the bundled SVG if no custom PNG is supplied.
const staticOverrides = Object.freeze(Object.fromEntries([...providers].map(provider=>[provider,'./artwork/reconect-static.png'])));
const sceneUrl = (provider, active) => new URL(active?'./artwork/places-between-'+provider+'-motion.svg':
  staticOverrides[provider]??'./artwork/places-between-'+provider+'.svg', import.meta.url).href;
function paintStatic(wrapper, show) {
  const existing=wrapper.querySelector('[data-static-scene]');
  if(!show){existing?.remove();return;}
  if(existing)return;
  const image=document.createElement('img');
  image.alt='';image.decoding='async';image.dataset.staticScene='';
  image.src=sceneUrl(wrapper.dataset.placesBetween,false);
  wrapper.prepend(image);
}
function paintScene(wrapper, active) {
  wrapper.querySelector('[data-motion-scene]')?.remove();
  if(!active)return;
  const image=document.createElement('img');
  image.alt='';image.decoding='async';image.dataset.motionScene='';image.hidden=true;
  image.addEventListener('load',()=>{
    if(image.parentElement!==wrapper)return;
    image.hidden=false;
    paintStatic(wrapper,false);
  },{once:true});
  image.addEventListener('error',()=>image.remove(),{once:true});
  image.src=sceneUrl(wrapper.dataset.placesBetween,true);
  wrapper.append(image);
}
export function unavailableImageArtwork(provider) {
  if (!providers.has(provider)) return legacyUnavailableImageArtwork();
  const wrapper = document.createElement('span');
  wrapper.className = 'history-unavailable-scene';
  wrapper.dataset.placesBetween = provider;
  wrapper.setAttribute('aria-hidden','true');
  // Empty black surface until scrolling or motion allocation requires artwork.
  return wrapper;
}
export function selectUnavailableSceneWindow(entries, center) {
  if (!entries.length) return [];
  const ordered = [...entries].sort((a,b)=>a.center-b.center);
  let nearest=0;
  for(let i=1;i<ordered.length;i++)
    if(Math.abs(ordered[i].center-center)<Math.abs(ordered[nearest].center-center))nearest=i;
  return ordered.slice(Math.max(0,nearest-1),nearest+2).map(entry=>entry.art);
}
export function retainUnavailableSceneWindow(entries, center, active, scrolling) {
  const visible = new Set(entries.map(entry=>entry.art));
  const next = new Set();
  // Keep existing visible motion even if another card becomes closer to center.
  for(const art of active)if(visible.has(art)&&next.size<3)next.add(art);
  // While scrolling, release departed cards but do not allocate new motion.
  if(!scrolling){
    for(const art of selectUnavailableSceneWindow(entries,center)){
      if(next.size>=3)break;
      next.add(art);
    }
  }
  return next;
}
// A single cancellable trailing timeout per History view, never per card.
export function createScrollSettleGate({onChange,schedule=setTimeout,cancel=clearTimeout,delay=250}) {
  let timer=null, scrolling=false;
  return {
    get scrolling(){return scrolling;},
    move(){
      if(timer!==null)cancel(timer);
      scrolling=true;
      onChange();
      timer=schedule(()=>{timer=null;scrolling=false;onChange();},delay);
    },
    dispose(){
      if(timer!==null)cancel(timer);
      timer=null;
      scrolling=false;
    }
  };
}
export function createUnavailableSceneBudget({signal, visible, blocked}) {
  const active = new Set();
  const settle=createScrollSettleGate({onChange:sync});
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  function release(art) {
    if(!active.delete(art))return;
    if(art.isConnected)paintScene(art,false);
    else art.replaceChildren();
  }
  function releaseSlot(slot) {
    const art=slot.querySelector('[data-places-between]');
    if(art){paintStatic(art,false);release(art);}
  }
  function sync() {
    const entries=[];
    const gallery=blocked();
    if(gallery){
      // Gallery transitions use the black CSS surface, never the scrolling PNG.
      settle.dispose();
      for(const slot of visible){
        const art=slot.querySelector('[data-places-between]');
        if(art)paintStatic(art,false);
      }
      for(const art of active)paintStatic(art,false);
    }
    if(!signal.aborted&&!document.hidden&&!gallery){
      for(const slot of visible){
        if(!slot.isConnected||!slot.parentElement?.open)continue;
        const art=slot.querySelector('[data-places-between]');
        if(!art)continue;
        const rect=art.getBoundingClientRect();
        if(rect.height>0&&rect.bottom>0&&rect.top<window.innerHeight)
          entries.push({art,center:(rect.top+rect.bottom)/2});
      }
    }
    const next=reduced.matches?new Set():retainUnavailableSceneWindow(entries,window.innerHeight/2,active,settle.scrolling);
    for(const art of active)if(!next.has(art))release(art);
    for(const {art} of entries)if(!next.has(art)&&(settle.scrolling||reduced.matches))paintStatic(art,true);
    for(const art of next)if(!active.has(art)){paintScene(art,true);active.add(art);}
  }
  const opts={signal,passive:true};
  window.addEventListener('scroll',()=>{if(blocked())sync();else settle.move();},{...opts,capture:true});
  window.addEventListener('resize',sync,opts);
  document.addEventListener('visibilitychange',sync,{signal});
  reduced.addEventListener('change',sync,{signal});
  signal.addEventListener('abort',()=>{settle.dispose();for(const art of active)release(art);},{once:true});
  return {sync,releaseSlot};
}
