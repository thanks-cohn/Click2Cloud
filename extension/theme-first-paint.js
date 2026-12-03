// Parser-blocking local visual hints. Chrome storage remains authoritative.
(() => {
 const root=document.documentElement;
 root.dataset.aestheticPending='';
 root.dataset.aesthetic='onyx';root.dataset.onyxFinish='onyx';
 try{
  const color=localStorage.getItem('redownShelfColorModeV1');
  if(color==='light'||color==='dark')root.dataset.theme=color;
  const cached=JSON.parse(localStorage.getItem('redownShelfAppearanceV1'));
  if(['onyx','minimal','standard','nostalgia','frames','chrome'].includes(cached?.id)){
   root.dataset.aesthetic=cached.id;
   if(['onyx','platinum','gunmetal','obsidian','azure'].includes(cached.finish))root.dataset.onyxFinish=cached.finish;
  }
 }catch{}
 function release(){
  clearTimeout(timer);delete root.dataset.aestheticPending;
  document.removeEventListener('redown-aesthetic-ready',release);
 }
 document.addEventListener('redown-aesthetic-ready',release);
 const timer=setTimeout(release,1200);
})();
