// Parser-blocking script in the Shelf head, before the body is painted.
(() => {
 const root=document.documentElement,cacheKey='redownShelfColorModeV1';
 let aestheticReady=false,colorReady=false,released=false,timer;
 // This is only a last-known visual preference; configuration remains authoritative.
 try{
  const cached=localStorage.getItem(cacheKey);
  if(cached==='light'||cached==='dark')root.dataset.theme=cached;
  const hint=JSON.parse(localStorage.getItem('redownShelfPaintV1'));
  const token=value=>typeof value==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(value);
  if(hint?.theme===root.dataset.theme&&token(hint.id)&&/^#[\da-f]{6}$/i.test(hint.background)){
   root.dataset.aesthetic=hint.id==='onyx-arcade'?'onyx':hint.id;
   if(hint.id==='onyx-arcade')root.dataset.aestheticVariant=hint.id;
   if(token(hint.finish))root.dataset.onyxFinish=hint.finish;
   if(token(hint.style))root.dataset.nostalgiaStyle=hint.style;
   root.style.setProperty('--shelf-first-paint',hint.background);
  }
 }catch{}
 root.dataset.aestheticPending='';
 function release(){
  if(released)return;
  released=true;clearTimeout(timer);delete root.dataset.aestheticPending;
  root.style.removeProperty('--shelf-first-paint');
  document.removeEventListener('redown-aesthetic-ready',aesthetic);
  document.removeEventListener('redown-color-mode-ready',color);
 }
 function check(){if(aestheticReady&&colorReady)release();}
 function aesthetic(){aestheticReady=true;check();}
 function color(){colorReady=true;check();}
 document.addEventListener('redown-aesthetic-ready',aesthetic);
 document.addEventListener('redown-color-mode-ready',color);
 // The guard never depends on provider authentication, network, or engine readiness.
 // Fail open on unavailable local preferences/configuration, using the cached mode.
 timer=setTimeout(release,1200);
})();
