export const revealDurations=Object.freeze({fade:320,retro:400});
export const revealDuration=(style,speed=1)=>(revealDurations[style]??0)/speed;

// Starts after decoding, and never owns the image, read or interactive viewer.
export function revealImage(frame,image,{style='retro',speed=style==='retro'?.25:1,signal,disposeLoading}={}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const duration=revealDuration(style,speed);
 const animations=[];
 let cover,done=false;
 const finish=()=>{
  if(done)return;
  done=true;
  for(const animation of animations)animation.cancel();
  cover?.remove();
  disposeLoading?.();
  signal?.removeEventListener('abort',finish);
  reduced.removeEventListener('change',finish);
  document.removeEventListener('visibilitychange',onVisibility);
 };
 const onVisibility=()=>{if(document.hidden)finish();};
 try{
  if(!duration||reduced.matches||document.hidden||signal?.aborted||typeof image.animate!=='function'){
   finish();return finish;
  }
  if(style==='fade'){
   disposeLoading?.freeze?.();
   animations.push(image.animate([{opacity:0},{opacity:1}],{duration,easing:'ease-out'}));
  }else{
   cover=document.createElement('div');cover.className='image-reveal';cover.setAttribute('aria-hidden','true');
   for(let i=0;i<10;i++){
    const strip=document.createElement('span');cover.append(strip);
    animations.push(strip.animate([{transform:'translateX(0)'},{transform:`translateX(${i%2?100:-100}%)`}],
     {duration:duration*.82,delay:duration*.02*i,easing:'steps(12,end)',fill:'both'}));
   }
   frame.append(cover);disposeLoading?.();
  }
  signal?.addEventListener('abort',finish,{once:true});
  reduced.addEventListener('change',finish);
  document.addEventListener('visibilitychange',onVisibility);
  void Promise.allSettled(animations.map(animation=>animation.finished)).then(finish);
 }catch{finish();}
 return finish;
}
