import {mountMath} from './loading-visuals/math.mjs';
import {mountHarmonic} from './loading-visuals/harmonic.mjs';
import {mountMedia} from './loading-visuals/media.mjs';
import {mountCloudy} from './loading-visuals/cloudy.mjs';

const artwork={math:mountMath,harmonic:mountHarmonic,cloudy:mountCloudy};

// The viewer owns this pre-sized surface and the read independently.
export function mountLoadingVisual(container,selection={mode:'math'},{observe=container}={}){
 let visual,observer,closed=false,frozen=false,inView=false,failed=false,mounting=true;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),root=document.createElement('div');
 root.className='loading-visual';root.dataset.kind=selection.mode;
 root.setAttribute('aria-hidden','true');container.prepend(root);
 const destroy=()=>{try{visual?.destroy();}catch{}};
 function fallback(){
  if(closed||failed)return;
  failed=true;
  if(!mounting)destroy();
  root.dataset.kind='static-fallback';
  root.textContent='Loading...';
 }
 function sync(){
  if(failed||closed)return;
  try{
   visual?.setReducedMotion(reduced.matches);
   visual?.setPaused(frozen||document.hidden||!inView);
  }catch{fallback();}
 }
 try{
  if(selection.mode==='media'){
   if(selection.blob instanceof Blob)visual=mountMedia(root,selection.blob,{onError:fallback});
   else fallback();
  }else if(selection.mode==='plain')root.textContent='Loading...';
  else if(Object.hasOwn(artwork,selection.mode))visual=artwork[selection.mode](root,{...selection,onError:fallback});
  else fallback();
 }catch{fallback();}
 mounting=false;
 if(failed)destroy();
 observer=new IntersectionObserver(entries=>{inView=entries.at(-1)?.isIntersecting===true;sync();});
 observer.observe(observe);
 document.addEventListener('visibilitychange',sync);
 reduced.addEventListener('change',sync);
 sync();
 const dispose=()=>{
  if(closed)return;
  closed=true;observer.disconnect();
  document.removeEventListener('visibilitychange',sync);
  reduced.removeEventListener('change',sync);
  destroy();root.remove();
 };
 dispose.freeze=()=>{frozen=true;sync();};
 return dispose;
}
