// Isolated fixture content script. It emits counts only and never saves.
{
  const counts={clicks:0,direct:0,held:0,rejected:0,untrusted:0,frame:window===top?'top':'child'};
  let alt=false;
  const publish=()=>document.documentElement?.setAttribute('data-research-observation',JSON.stringify(counts));
  addEventListener('keydown',event=>{
    if(event.isTrusted&&event.code==='AltLeft'&&!event.repeat&&!event.isComposing&&!event.getModifierState('AltGraph'))
      alt=true;
  });
  addEventListener('keyup',event=>{if(event.code==='AltLeft')alt=false;});
  const reset=()=>{alt=false;};
  addEventListener('blur',reset);
  addEventListener('pagehide',reset);
  document.addEventListener('visibilitychange',reset);
  document.addEventListener('click',event=>{
    if(!event.isTrusted){counts.untrusted++;publish();return;}
    counts.clicks++;
    const path=event.composedPath();
    const image=path.find(item=>item instanceof HTMLImageElement);
    const edit=path.some(item=>item instanceof Element&&item.matches('input,select,textarea,[contenteditable]'));
    if(window!==top||event.button!==0||event.defaultPrevented||!image||edit||
       !/^https?:/.test(image.currentSrc)||event.getModifierState('AltGraph')||event.shiftKey||event.ctrlKey||event.metaKey){
      counts.rejected++;publish();return;
    }
    if(event.altKey){counts.direct++;event.preventDefault();}
    if(alt)counts.held++;
    publish();
  },true);
  addEventListener('DOMContentLoaded',publish,{once:true});
}
