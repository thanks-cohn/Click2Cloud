(() => {
  if (window !== window.top || typeof globalThis.chrome?.runtime?.onMessage?.addListener !== 'function' ||
      typeof chrome.runtime.getURL !== 'function') return;
  const providers = {
    dropbox:['Dropbox','#ffe097',91],
    google:['Google Drive','#b9ee71',115],
    onedrive:['OneDrive','#71caff',85],
    cloudflare:['Cloudflare R2','#ffb85d',125],
    local:['Local','#cbd8ef',63]
  };
  const duration = 10000;
  const channel = 'redown-console-save';
  const seen = new Set(), stopped = new Set();
  const assets = {classic:chrome.runtime.getURL('extension/icons/redown-console-r.png'),cloud:chrome.runtime.getURL('extension/icons/success-cloud-mascot.png'),storageFull:chrome.runtime.getURL('extension/icons/storage-full.png'),upload:chrome.runtime.getURL('extension/icons/wow.png')};
  const isApp = location.protocol === 'chrome-extension:' && location.pathname === '/extension/app.html';
  const imageReady = new Map();
  let current,authCurrent;
  let authRenderer;
  let preparationModule;
  if(!isApp)chrome.runtime.onMessage.addListener((message,sender)=>{
    if(sender.id!==chrome.runtime.id||message?.channel!=='redown-preparation-notice'||!message.refresh||message.clear)return;
    preparationModule??=import(chrome.runtime.getURL('extension/preparation-notice.mjs')).then(module=>{
      module.mountPreparationReceiver();
      if(current||authCurrent)document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:true}));
    }).catch(()=>{preparationModule=undefined;});
  });
  let appTarget;
  const target = isApp ? Promise.all([chrome.windows.getCurrent(),chrome.tabs.getCurrent()])
    .then(([window,tab])=>appTarget={windowId:tab?.windowId??window.id,tabId:tab?.id,surface:tab?'app':'shelf'})
    .catch(()=>null) : null;

  function loadArtwork(style) {
    const asset=assets[style];
    if (imageReady.has(style)) return imageReady.get(style);
    const image = new Image();
    let timeout;
    const ready = new Promise(resolve => {
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      timeout = setTimeout(() => resolve(false),350);
      image.src = asset;
    }).then(loaded => {
      clearTimeout(timeout);
      image.onload = image.onerror = null;
      if (!loaded) imageReady.delete(style);
      return loaded;
    });
    imageReady.set(style,ready);
    return ready;
  }

  function reveal({id,provider,token,position,size,hover,windowId,port,preview=false,style='classic'}) {
    if(!preview){
      current?.();
      if(isApp)document.dispatchEvent(new Event('redown-live-success'));
    }else if(current)return false;
    let previewCurrent=true;
    const cloud=style==='cloud', upload=style==='upload';
    const asset=assets[upload?'upload':cloud?'cloud':'classic'];
    const [name,color,width] = providers[provider];
    const noticeWidth = {small:253,standard:338,large:422}[size] ?? 422;
    const placement = position==='center'
      ? 'inset:50% 0 auto!important;margin-inline:auto!important;transform:translateY(-50%)!important;'
      : 'inset:auto 8px 12px auto!important;';
    const host = document.createElement('div');
    host.style.cssText = 'all:initial!important;position:fixed!important;'+placement+
      'width:min('+noticeWidth+'px,calc(100vw - 16px))!important;z-index:'+(isApp?'var(--redown-success-layer,2147483647)':'2147483647')+'!important;pointer-events:none!important;';
    if(preview)host.setAttribute('data-notification-sample','');
    if(isApp&&!preview){
      host.setAttribute('data-redown-success-host','');
      // Both Shelf presenters read the same committed position and size.
      host.style.setProperty('inset','var(--redown-notice-inset,auto 8px 12px auto)','important');
      host.style.setProperty('margin','var(--redown-notice-margin,0)','important');
      host.style.setProperty('transform','var(--redown-notice-transform,none)','important');
      host.style.setProperty('width','var(--redown-notice-width,min(422px,calc(100vw - 16px)))','important');
      host.style.setProperty('height','var(--redown-notice-height,169px)','important');
      host.style.setProperty('visibility','var(--redown-success-visibility,visible)','important');
    }
    const shadow = host.attachShadow({mode:'closed'});
    const reward = document.createElement('div');
    reward.style.cssText = 'position:relative;box-sizing:border-box;padding:16px 16px 12px;background:#080808;border-radius:12px;perspective:650px;color:#eee;font:16px system-ui;';
    reward.style.pointerEvents = 'auto';
    if(isApp&&!preview){reward.style.height='100%';reward.style.display='flex';reward.style.flexDirection='column';reward.style.justifyContent='center';reward.style.overflow='hidden';}
    if(cloud){
      reward.style.background='radial-gradient(ellipse at 48% 105%,#eefbff 0%,#b2e6ff 13%,#65b9f5 30%,#417fce 48%,#243a83 68%,#101432 87%,#080d24 100%)';
      reward.style.isolation='isolate';
      const atmosphere=document.createElement('div');
      atmosphere.setAttribute('aria-hidden','true');
      atmosphere.style.cssText='position:absolute;inset:0;border-radius:10px;overflow:hidden;pointer-events:none;z-index:-1;background:radial-gradient(ellipse at 20% 86%,#f4fcff99 0%,transparent 32%),radial-gradient(ellipse at 69% 94%,#ffffff99 0%,transparent 35%),radial-gradient(ellipse at 50% 42%,#91c6ff44,transparent 62%),linear-gradient(90deg,#05091d88,transparent 24%,transparent 76%,#05091d88)';
      reward.append(atmosphere);
      reward.style.border='2px solid #14dfff';
      reward.style.boxShadow='0 0 0 1px #0045ff,0 0 7px #38eaff,0 0 18px #0066ff88,inset 0 0 16px #060d4288,inset 0 1px 0 #dcfcff';
    }
    if(upload){
      const scenery='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 110" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid slice"><g fill="#f6fbff" opacity=".85"><path d="M0 19h12V11h19V5h21v8h14v6h12v7H0zM250 20h13V12h20V4h23v9h20v8h14v8h-90z"/><path d="M110 14h3v-4h4v4h4v4h-4v4h-4v-4h-3zM218 24h4v-4h4v4h4v4h-4v4h-4v-4h-4z"/></g><path fill="#8cc7b8" d="M0 88h20v-8h30v-8h28v8h20v8h38v-8h28v-8h30v8h28v8h44v-8h22v-8h32v8h20v30H0z"/><path fill="#bfd49c" d="M0 99h35v-5h42v5h38v-5h35v5h54v-5h35v5h22v11H0z"/></svg>';
      reward.style.background='url("data:image/svg+xml,'+encodeURIComponent(scenery)+'") center/cover,linear-gradient(#bce5fb,#fff0b5)';
      reward.style.border='2px solid #6fafd2';reward.style.boxShadow='0 0 0 1px #d8f2ff,0 5px #496c83,0 10px 22px #0006';
      reward.style.color='#243c65';reward.style.containerType='inline-size';reward.style.minHeight='108px';reward.style.overflow='hidden';
      reward.style.padding='8px 20px 8px 8px';
    }
    if(!upload&&size==='small')reward.style.padding='10px 10px 7px';
    if(!upload&&size==='standard')reward.style.padding='13px 13px 10px';
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label','Dismiss save notification');
    close.textContent = '×';
    close.style.cssText = 'position:absolute;inset:0 0 auto auto;width:32px;height:32px;border:0;background:transparent;color:#aaa;font:18px system-ui;cursor:pointer;z-index:5;pointer-events:auto;';
    const visual = document.createElement('div');
    visual.setAttribute('role','status');
    visual.innerHTML = `<svg viewBox="0 0 365 112" width="100%" style="display:block;overflow:visible" role="img" aria-label="Success! ${name}">
      <image x="4" y="5" width="101" height="102" />
      <g transform="translate(112,15)"><text x="0" y="42" textLength="235" lengthAdjust="spacingAndGlyphs" font-family="Arial Black, Impact, Arial, sans-serif" font-weight="1000" font-size="43" fill="#ffe097">SUCCESS!</text></g>
      <g><rect x="112" y="77" width="${width}" height="25" rx="2" fill="${color}"/><text x="${112+width/2}" y="94" fill="#171717" font-family="system-ui" font-size="13" font-weight="bold" text-anchor="middle">${name}</text></g>
    </svg>`;
    if(upload){
      close.style.color='#364b85';close.setAttribute('aria-label','Dismiss upload notification');
      visual.style.cssText='display:grid;grid-template-columns:minmax(0,30%) minmax(0,1fr);gap:9px;align-items:center;min-width:0;text-align:center';
      visual.innerHTML='<img alt="" width="92" height="92" style="display:block;width:100%;height:auto;max-width:92px;max-height:92px;object-fit:contain;justify-self:center"><div style="min-width:0"><h2 style="font:900 clamp(19px,8cqi,29px)/1.1 Arial Black,Arial,sans-serif;color:#ffdd83;-webkit-text-stroke:2px #364b85;paint-order:stroke fill;text-shadow:0 2px #364b85;letter-spacing:-.04em;margin:0 0 7px;text-wrap:balance">That\'s ALOT!</h2><div data-upload-tag style="font:800 13px system-ui,sans-serif;color:#243c65">Files uploaded!</div></div>';
    }
    if(cloud){
      const svg=visual.querySelector('svg');
      const ns='http://www.w3.org/2000/svg';
      const stars=document.createElementNS(ns,'g');
      stars.setAttribute('aria-hidden','true');
      // Faceted gold and icy-blue stars, placed away from the headline.
      const positions=[[12,11,5,'gold'],[91,10,7,'ice'],[104,94,5,'gold'],[350,9,5,'ice'],[358,68,4,'gold'],[7,91,3,'ice'],[57,5,2,'ice'],[297,98,3,'gold'],[339,103,2,'ice']];
      const defs=document.createElementNS(ns,'defs');
      defs.innerHTML='<linearGradient id="star-gold" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fffde3"/><stop offset=".45" stop-color="#ffe65b"/><stop offset="1" stop-color="#ff9b28"/></linearGradient><linearGradient id="star-ice" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".48" stop-color="#a5faff"/><stop offset="1" stop-color="#428aff"/></linearGradient><linearGradient id="success-face" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffddb"/><stop offset=".35" stop-color="#fff4a4"/><stop offset="1" stop-color="#ffd44a"/></linearGradient>';
      svg.prepend(defs);
      for(const [x,y,r,tint] of positions){
        const group=document.createElementNS(ns,'g');
        group.setAttribute('transform','translate('+x+' '+y+')');
        const star=document.createElementNS(ns,'path');
        const points=Array.from({length:10},(_,i)=>{const angle=-Math.PI/2+i*Math.PI/5;const radius=i%2?r*.46:r;return [Math.cos(angle)*radius,Math.sin(angle)*radius].map(n=>n.toFixed(2)).join(',');}).join(' ');
        star.setAttribute('d','M'+points.replaceAll(' ',' L')+' Z');
        star.setAttribute('fill','url(#star-'+tint+')');
        star.setAttribute('stroke',tint==='gold'?'#fff5ba':'#dbffff');
        star.setAttribute('stroke-width','.45');
        star.style.filter='drop-shadow(0 0 '+(r>4?'2.5':'1.2')+'px '+(tint==='gold'?'#ffd557':'#7efaff')+')';
        star.style.transformBox='fill-box';
        star.style.transformOrigin='center';
        group.append(star);stars.append(group);
      }
      svg.insertBefore(stars,svg.querySelector('image'));
      const face=svg.querySelector('text');
      const title=face.parentElement;
      // Keep the original right-column translation on a stationary outer group.
      // Animate an inner group instead: CSS transforms override SVG transform attributes.
      const animatedTitle=document.createElementNS(ns,'g');
      animatedTitle.setAttribute('data-cloud-title','');
      title.append(animatedTitle);
      animatedTitle.append(face);
      face.setAttribute('fill','url(#success-face)');
      face.setAttribute('stroke','#16ef48');
      face.setAttribute('stroke-width','3.5');
      face.setAttribute('paint-order','stroke');
      face.setAttribute('stroke-linejoin','round');
      for(let depth=7;depth>=1;depth--){
        const layer=face.cloneNode(true);
        layer.setAttribute('x',String(depth*.65));
        layer.setAttribute('y',String(42+depth*.65));
        layer.setAttribute('fill','#0343ca');
        layer.setAttribute('stroke',depth===7?'#071f70':'#075bfa');
        layer.setAttribute('stroke-width','3.5');
        animatedTitle.insertBefore(layer,face);
      }
      const rim=face.cloneNode(true);
      rim.setAttribute('fill','#00b84b');
      rim.setAttribute('stroke','#087bff');
      rim.setAttribute('stroke-width','6');
      animatedTitle.insertBefore(rim,face);

    }
    const logo = visual.querySelector(upload?'img':'image');
    logo.setAttribute(upload?'src':'href',asset);
    const word = visual.querySelector(upload?'h2':cloud?'[data-cloud-title]':'text'), tag = upload?visual.querySelector('[data-upload-tag]'):visual.querySelector('rect').parentElement;
    for (const element of [logo,word,tag]) element.style.transformBox = 'fill-box';
    logo.style.transformOrigin = word.style.transformOrigin = 'center';
    tag.style.transformOrigin = 'left center';
    const track = document.createElement('div'), timer = document.createElement('div');
    track.style.cssText = 'height:2px;background:#343434;margin-top:8px';
    timer.style.cssText = 'height:2px;background:#ffe097;transform-origin:left';
    track.append(timer);
    if(isApp)track.style.flexShrink='0';
    if(cloud){visual.style.position='relative';track.style.position='relative';timer.style.background='linear-gradient(90deg,#00e54d,#39dfff,#fff1a3)';close.style.color='#e8faff';}
    reward.append(close,visual);if(!upload)reward.append(track);
    shadow.append(reward);
    (isApp&&document.querySelector('dialog:modal')||document.documentElement).append(host);

    const animations = [];
    const play = (element,frames,settings) => animations.push(element.animate(frames,settings));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const expiresAt = Date.now()+duration;
    function dispose() {
      if (preview ? !previewCurrent : current !== dispose) return;
      previewCurrent=false;
      clearTimeout(expiry);
      for (const animation of animations) animation.cancel();
      host.remove();
      if(!preview){current=undefined;try{port?.disconnect();}catch{}document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:false}));}
      document.removeEventListener('visibilitychange',checkExpiry);
    }
    function checkExpiry(){if(Date.now()>=expiresAt)dispose();}
    if(!preview){current=dispose;document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:true}));}
    dispose.id = id;
    dispose.token = token;
    const expiry = setTimeout(dispose,duration);
    function dismiss(){
      dispose();
      if(!preview)void chrome.runtime.sendMessage({channel,dismiss:true,token,windowId}).catch(()=>{});
    }
    close.onclick = event => {event.stopPropagation();dismiss();};
    close.onkeydown = event => {
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss();}
    };
    if(hover!==false&&matchMedia('(any-hover: hover)').matches){
      // Layout may dispatch pointerenter when the notice appears under a
      // stationary pointer. Dismiss on actual pointer movement over the notice.
      reward.addEventListener('pointermove',event=>{
        if(event.isTrusted&&event.pointerType!=='touch'&&(event.movementX||event.movementY))dismiss();
      });
    }
    document.addEventListener('visibilitychange',checkExpiry);
    try {
      if (!reduced) {
        if(upload){
          play(reward,[{opacity:0,transform:'translate(12px,16px) scale(.85)'},{opacity:1,transform:'translate(-2px,-3px) scale(1.015)',offset:.65},{opacity:1,transform:'none'}],{duration:420,fill:'both',easing:'cubic-bezier(.18,.82,.3,1)'});
          play(logo,[{transform:'scale(.85)'},{transform:'translateY(-6px) scale(1.05)',offset:.36},{transform:'translateY(2px) scale(.97)',offset:.65},{transform:'none'}],{delay:100,duration:680,fill:'both'});
        }else if(cloud){
          play(logo,[{opacity:0,transform:'translateY(14px) scale(.3) rotate(-12deg)'},{opacity:1,transform:'translateY(-10px) scale(1.12) rotate(5deg)',offset:.58},{opacity:1,transform:'translateY(3px) scale(.97)',offset:.8},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:900,fill:'both',easing:'cubic-bezier(.2,.75,.25,1)'});
          const stars=visual.querySelectorAll('g[aria-hidden=true] path');
          for(const [index,star] of [...stars].entries()){
            const period=2200+Math.random()*3100;
            const phase=-(index*317+Math.random()*1100);
            play(star,[{opacity:.44,transform:'scale(.85)'},{opacity:.62,transform:'scale(.96)',offset:.28},{opacity:1,transform:'scale(1.16)',offset:.47},{opacity:.72,transform:'scale(1)',offset:.65},{opacity:.44,transform:'scale(.85)'}],{duration:period,delay:phase,iterations:Infinity,easing:'ease-in-out'});
          }
        }else play(logo,[
          {opacity:0,transform:'perspective(500px) rotateY(-85deg) rotateZ(-28deg) scale(.3)'},
          {opacity:1,transform:'perspective(500px) rotateY(-55deg) rotateZ(-12deg) scale(.8)',offset:.35},
          {opacity:1,transform:'perspective(500px) rotateY(8deg) rotateZ(2deg) scale(1.06)',offset:.85},
          {opacity:1,transform:'perspective(500px) rotateY(0deg) rotateZ(0deg) scale(1)'}
        ],{duration:900,fill:'both',easing:'cubic-bezier(.2,.65,.25,1)'});
        if(cloud)play(word,[{opacity:0,transform:'scale(.82)'},{opacity:.4,transform:'scale(.94)',offset:.35},{opacity:1,transform:'scale(1)'}],{delay:650,duration:650,fill:'both',easing:'ease-out'});
        else if(!upload)play(word,[{opacity:0,transform:'scale(.82)',letterSpacing:'3px'},
          {opacity:.4,transform:'scale(.94)',letterSpacing:'1px',offset:.35},
          {opacity:1,transform:'scale(1)',letterSpacing:'0px'}],{delay:650,duration:650,fill:'both',easing:'ease-out'});
        play(tag,[{opacity:0,clipPath:'inset(0 100% 0 0)'},{opacity:1,clipPath:'inset(0 0 0 0)'}],{delay:1250,duration:240,fill:'both'});
        if(!upload)play(reward,[{opacity:1},{opacity:0}],{delay:9200,duration:800,fill:'forwards',easing:'ease-in-out'});
      }
      if(!upload)play(timer,[{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration,fill:'forwards'});
    } catch {
      dispose();
      return false;
    }
    if(preview)return dispose;
    seen.add(id);
    if (seen.size>128) seen.delete(seen.values().next().value);
    // A genuinely presented newer Success retires only the preceding capture.
    if(isApp)document.dispatchEvent(new Event('redown-success-presented'));
    return true;
  }

  function stop(token) {
    stopped.add(token);
    if(stopped.size>128)stopped.delete(stopped.values().next().value);
    if(current?.token===token)current();
    if(authCurrent?.token===token)authCurrent();
  }
  function watch(token) {
    const port=chrome.runtime.connect?.({name:channel+':'+token});
    port?.onDisconnect.addListener(()=>stop(token));
    return port;
  }

  chrome.runtime.onMessage.addListener((message,sender,respond) => {
    if (message?.channel !== channel || sender.id !== chrome.runtime.id) return;
    if (message.stop && typeof message.token==='string') {
      stop(message.token);
      return;
    }
    const {id,provider,deliverBy,token} = message;
    if (typeof id !== 'string' || !id || !Object.hasOwn(providers,provider) ||
        typeof token!=='string'||!token||!Number.isFinite(deliverBy) || Date.now() >= deliverBy || document.hidden) return;
    if(!isApp&&(message.surface!=='page'||document.fullscreenElement||document.querySelector(':modal')))return;
    const matches = appTarget => appTarget && message.surface===appTarget.surface &&
      message.windowId===appTarget.windowId&&(appTarget.tabId===undefined||message.tabId===appTarget.tabId);
    if (isApp && appTarget && !matches(appTarget)) return;
    void (async () => {
      // A newly opened app can receive its first offer while Chrome is still
      // resolving its tab/window identity. A non-target document never ACKs.
      if (isApp && !matches(await target)) return;

      if (stopped.has(token)||document.hidden||Date.now()>=deliverBy) return false;
      if (seen.has(id)) return 'duplicate';
      // Claim while the addressed document is ready to receive the offer.
      // Artwork decoding and painting are acknowledged separately.
      const auth=message.auth===true;
      const request=options=>chrome.runtime.sendMessage({channel,token,windowId:message.windowId,...(auth?{auth}:{}),...options});
      const claim=options=>request({claim:true,...options});
      if(!await claim())return false;
      if(auth){
        if(authCurrent||current||document.fullscreenElement||document.querySelector(':modal'))return false;
        if(message.authKind!=='connection-lost'&&isApp&&document.querySelector('#true-remote-welcome,[data-first-cloud-live]'))return false;
        authRenderer??=import(chrome.runtime.getURL('extension/auth-notice-renderer.mjs')).catch(error=>{authRenderer=undefined;throw error;});
        const renderer=await authRenderer,kind=message.authKind;
        const style=await renderer.authNoticeStyle(kind);
        if(stopped.has(token)||document.hidden||!await claim({confirm:true})||
           stopped.has(token)||document.hidden||Date.now()>=deliverBy)return false;
        const port=watch(token);
        let host,timer;
        function dispose(){
          if(authCurrent!==dispose)return;
          authCurrent=undefined;clearTimeout(timer);host?.remove();
          try{port?.disconnect();}catch{}
          document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:{source:'auth-notice',active:false}}));
        }
        authCurrent=dispose;dispose.token=token;
        try{host=renderer.renderAuthNotice({kind,provider,sad:message.sad,style,action:authAction=>request({authAction}),
          dismiss:()=>{void request({dismiss:true}).catch(()=>{});dispose();}});}
        catch{dispose();return false;}
        if(!host){dispose();return false;}
        if(kind!=='connection-lost')timer=setTimeout(dispose,duration);
        document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:{source:'auth-notice',active:true}}));
        seen.add(id);
        if(seen.size>128)seen.delete(seen.values().next().value);
        return true;
      }
      if(message.storageFull===true){
        if(!await loadArtwork('storageFull'))return false;
        const {renderStorageFull}=await import(chrome.runtime.getURL('extension/storage-full-notification.mjs'));
        if(stopped.has(token)||document.hidden||!await claim({confirm:true})||
          stopped.has(token)||document.hidden||Date.now()>=deliverBy)return false;
        const port=watch(token);
        current?.();
        if(isApp)document.dispatchEvent(new Event('redown-live-operation-notice'));
        const host=renderStorageFull({preview:false,onDismiss:()=>{
          dispose();
          void chrome.runtime.sendMessage({channel,dismiss:true,token,windowId:message.windowId}).catch(()=>{});
        }});
        const dispose=()=>{
          clearTimeout(expiry);host.remove();try{port?.disconnect();}catch{}
          if(current===dispose){current=undefined;document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:false}));}
        };
        dispose.token=token;
        current=dispose;
        const expiry=setTimeout(dispose,duration);
        document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:true}));
        seen.add(id);
        if(seen.size>128)seen.delete(seen.values().next().value);
        return true;
      }
      const style=message.uploadBatch===true?'upload':message.style==='cloud'?'cloud':'classic';
      if(stopped.has(token)||document.hidden||!await loadArtwork(style))return false;
      if(stopped.has(token)||document.hidden||!await claim({confirm:true})||
        stopped.has(token)||document.hidden||Date.now()>=deliverBy)return false;
      if(seen.has(id))return 'duplicate';
      const port=watch(token);
      let shown=false;
      try{shown=reveal({...message,style,port});return shown;}
      finally{if(!shown)try{port?.disconnect();}catch{}}
    })().then(result=>{if(result!==undefined)respond(result);},()=>respond(false));
    return true;
  });
  if(isApp)document.addEventListener('redown-check-notification-preview',event=>{if(current)event.preventDefault();});
  if(isApp)document.addEventListener('redown-preview-success',event=>{
    const detail=event.detail;
    if(!detail||typeof detail!=='object'||!Object.hasOwn(providers,detail.provider))return;
    detail.dispose=reveal({provider:detail.provider,position:detail.position,size:detail.size,hover:detail.hover,style:detail.style,preview:true});
  });
  window.addEventListener('pagehide',()=>{current?.();authCurrent?.();});
})();
