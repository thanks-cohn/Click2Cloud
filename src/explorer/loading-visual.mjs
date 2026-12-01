import {mountMath} from './loading-visuals/math.mjs';
import {mountHarmonic} from './loading-visuals/harmonic.mjs';
import {mountMedia} from './loading-visuals/media.mjs';

const artwork = {math:mountMath,harmonic:mountHarmonic};

// One visual lifecycle inside the viewer's pre-sized frame. It never reads objects.
export function mountLoadingVisual(container,selection={mode:'math'},{fallbackMode='math'}={}){
 let visual,closed=false,inView=true;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),root=document.createElement('div');
 root.className='loading-visual';root.setAttribute('aria-hidden','true');container.prepend(root);
 const sync=()=>{visual?.setPaused(document.hidden||!inView);visual?.setReducedMotion(reduced.matches);};
 const builtin=mode=>{
  const mount=Object.hasOwn(artwork,mode)?artwork[mode]:null;
  visual=mount?.(root);
  root.dataset.kind=mode;
 };
 function fallback(){
  if(closed)return;
  visual?.destroy();root.replaceChildren();
  builtin(fallbackMode);
  root.dataset.kind=fallbackMode+'-fallback';
  sync();
 }
 if(selection.mode==='media'){
  if(selection.blob instanceof Blob){root.dataset.kind='media';visual=mountMedia(root,selection.blob,{onError:fallback});}
  else fallback();
 }else builtin(selection.mode);
 const observer=new IntersectionObserver(entries=>{inView=entries.at(-1)?.isIntersecting??true;sync();});
 observer.observe(container);document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);sync();
 return ()=>{if(closed)return;closed=true;observer.disconnect();document.removeEventListener('visibilitychange',sync);reduced.removeEventListener('change',sync);visual?.destroy();root.remove();};
}
