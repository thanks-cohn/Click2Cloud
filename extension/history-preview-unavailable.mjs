// The History card owns the status and actions. This frame shows black or one provider scene.
const providers = new Set(['onedrive','google','cloudflare','dropbox']);

export function unavailableImageArtwork(provider) {
  const wrapper = document.createElement('span');
  wrapper.className = 'history-unavailable-scene';
  wrapper.dataset.placesBetween = providers.has(provider)?provider:'';
  wrapper.setAttribute('aria-hidden','true');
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
export function createUnavailableSceneBudget({signal,visible,blocked,scrollArea,onScroll}) {
  const active=new Map();
  const failed=new WeakSet();
  const settle=createScrollSettleGate({onChange:()=>{if(!settle.scrolling)sync();}});
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  function release(art){
    const image=active.get(art);
    if(!image)return;
    active.delete(art);
    image.onload=image.onerror=null;
    image.removeAttribute('src');
    image.remove();
  }
  function releaseSlot(slot){
    const art=slot.querySelector('[data-places-between]');
    if(!art)return;
    failed.delete(art);
    release(art);
  }
  function mount(art){
    const image=document.createElement('img');
    image.alt='';image.decoding='async';image.dataset.motionScene='';image.hidden=true;
    image.onload=()=>{
      if(active.get(art)!==image)return;
      if(muted()||!visible.has(art)||!art.isConnected||!art.closest('details')?.open){release(art);return;}
      image.hidden=false;
    };
    image.onerror=()=>{
      if(active.get(art)!==image)return;
      failed.add(art);
      release(art);
      sync();
    };
    active.set(art,image);
    art.append(image);
    image.src=new URL('./artwork/places-between-'+art.dataset.placesBetween+'-motion.svg',import.meta.url).href;
  }
  function muted(){return signal.aborted||document.hidden||reduced.matches||blocked();}
  function sync(){
    if(muted()){
      settle.dispose();
      for(const art of active.keys())release(art);
      return;
    }
    if(!visible.size&&!active.size)return;
    const frame=scrollArea?.getBoundingClientRect();
    const top=Math.max(0,frame?frame.top+scrollArea.clientTop:0);
    const left=Math.max(0,frame?frame.left+scrollArea.clientLeft:0);
    const bottom=Math.min(window.innerHeight,frame?frame.top+scrollArea.clientTop+scrollArea.clientHeight:window.innerHeight);
    const right=Math.min(window.innerWidth,frame?frame.left+scrollArea.clientLeft+scrollArea.clientWidth:window.innerWidth);
    const entries=[];
    for(const art of visible){
      if(!art.isConnected||!art.closest('details')?.open||!providers.has(art.dataset.placesBetween)||failed.has(art))continue;
      const rect=art.getBoundingClientRect();
      const start=Math.max(rect.top,top),end=Math.min(rect.bottom,bottom);
      if(end>start&&Math.min(rect.right,right)>Math.max(rect.left,left))entries.push({art,center:(start+end)/2});
    }
    const next=retainUnavailableSceneWindow(entries,(top+bottom)/2,active.keys(),settle.scrolling);
    for(const art of active.keys())if(!next.has(art))release(art);
    for(const art of next)if(!active.has(art))mount(art);
  }
  function pause(){if(!muted())settle.move();}
  const opts={signal,passive:true};
  (scrollArea??window).addEventListener('scroll',()=>{onScroll?.();pause();},opts);
  window.addEventListener('resize',sync,opts);
  document.addEventListener('visibilitychange',sync,{signal});
  reduced.addEventListener('change',sync,{signal});
  signal.addEventListener('abort',sync,{once:true});
  return {sync,pause,releaseSlot};
}
