export const IMAGE_APPEARANCE_PREFERENCE_KEY='aestheticImageAppearanceV1';
export const defaultImageAppearance='ps2-era';

const ease='cubic-bezier(0.16,1,0.3,1)';
const presets=new Map([
  ['ps2-era',{name:'PS2 Era',duration:400,from:{opacity:0,scale:'0.97',filter:'brightness(1.2)'},
    to:{opacity:1,scale:'1',filter:'brightness(1)'}}],
  ['soft-fade',{name:'Soft Fade',duration:200,from:{opacity:0},to:{opacity:1}}],
  ['gentle-rise',{name:'Gentle Rise',duration:250,from:{opacity:0,translate:'0 5px'},to:{opacity:1,translate:'0 0'}}],
  ['soft-zoom',{name:'Soft Zoom',duration:250,from:{opacity:0,scale:'0.96'},to:{opacity:1,scale:'1'}}],
  ['instant',{name:'Instant',duration:0}]
]);

export const listImageAppearances=()=>[...presets].map(([id,{name}])=>({id,name}));
export const hasImageAppearance=id=>presets.has(id);

export function createImageReveal(root){
  let motion;
  const lastSource=new WeakMap(),active=new Map(),seen=new Set();
  const maxActive=6, maxSeen=512;
  try{
    motion=root?.ownerDocument?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
    motion?.addEventListener?.('change',()=>{
      if(motion.matches)for(const animation of active.values())animation.cancel();
    });
  }catch{return ()=>{};}
  return function reveal(image,id,recordKey){
    // Rendering already succeeded. Missing motion support, preferences or
    // animations leave the element at its normal visible style.
    try {
      if(!image?.isConnected||image.hidden||!image.complete||!image.naturalWidth||!image.currentSrc||
          lastSource.get(image)===image.currentSrc) return;
      lastSource.set(image,image.currentSrc);
      if(recordKey){
        if(seen.has(recordKey))return;
        if(seen.size>=maxSeen)seen.delete(seen.values().next().value);
        seen.add(recordKey);
      }
      active.get(image)?.cancel();
      const preset=presets.get(id);
      if(!preset?.duration||motion?.matches||active.size>=maxActive)return;
      const animation=image.animate([preset.from,preset.to],{duration:preset.duration,easing:ease,fill:'none'});
      active.set(image,animation);
      const release=()=>{if(active.get(image)===animation)active.delete(image);};
      void animation.finished.then(release,release);
    }catch{/* The reveal is optional. Image readiness and visibility belong to its renderer. */}
  };
}
