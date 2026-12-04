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
  const assets = {classic:chrome.runtime.getURL('extension/icons/redown-console-r.png'),cloud:chrome.runtime.getURL('extension/icons/success-cloud-mascot.png')};
  const isApp = location.protocol === 'chrome-extension:' && location.pathname === '/extension/app.html';
  const imageReady = new Map();
  let current;
  let preparationModule;
  if(!isApp)chrome.runtime.onMessage.addListener((message,sender)=>{
    if(sender.id!==chrome.runtime.id||message?.channel!=='redown-preparation-notice'||!message.refresh)return;
    preparationModule??=import(chrome.runtime.getURL('extension/preparation-notice.mjs')).then(module=>{
      module.mountPreparationReceiver();
      if(current)document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:true}));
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

  function reveal({id,provider,token,position,size,hover,windowId,preview=false,style='classic'}) {
    if(!preview){
      current?.();
      if(isApp)document.dispatchEvent(new Event('redown-live-success'));
    }else if(current)return false;
    let previewCurrent=true;
    const cloud=style==='cloud';
    const asset=assets[cloud?'cloud':'classic'];
    const [name,color,width] = providers[provider];
    const noticeWidth = {small:253,standard:338,large:422}[size] ?? 422;
    const placement = position==='center'
      ? 'inset:50% 0 auto!important;margin-inline:auto!important;transform:translateY(-50%)!important;'
      : 'inset:auto 8px 12px auto!important;';
    const host = document.createElement('div');
    host.style.cssText = 'all:initial!important;position:fixed!important;'+placement+
      'width:min('+noticeWidth+'px,calc(100vw - 16px))!important;z-index:2147483647!important;pointer-events:none!important;';
    const shadow = host.attachShadow({mode:'closed'});
    const reward = document.createElement('div');
    reward.style.cssText = 'position:relative;box-sizing:border-box;padding:16px 16px 12px;background:#080808;border-radius:12px;perspective:650px;color:#eee;font:16px system-ui;';
    reward.style.pointerEvents = 'auto';
    let atmosphere,paperDrift;
    if(cloud){
      reward.style.background='#42683b';
      reward.style.isolation='isolate';
      reward.style.borderRadius='16px';
      reward.style.border='3px solid #f8d273';
      reward.style.boxShadow='0 0 0 1px #a66c26,0 0 8px #ffc65688,0 0 16px #e4b74840,inset 0 0 7px #f9e3a84d,0 6px 20px #0003';
      atmosphere=document.createElement('div');
      atmosphere.setAttribute('aria-hidden','true');
      atmosphere.setAttribute('data-success-paper','');
      atmosphere.style.cssText='position:absolute;inset:0;border-radius:13px;overflow:hidden;pointer-events:none;z-index:-1';
      const paper="<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"840\" height=\"320\" viewBox=\"0 0 840 320\" preserveAspectRatio=\"xMidYMid slice\">\n<defs><pattern id=\"success-fibers\" width=\"13\" height=\"11\" patternUnits=\"userSpaceOnUse\"><path d=\"M1 2l2 .6M8 7l2 -.6M4 10l1 -.5\" stroke=\"#fff6df\" stroke-opacity=\".09\" stroke-width=\"1\" stroke-linecap=\"round\"/><path d=\"M10 2l1 1M2 6l2 .4\" stroke=\"#283815\" stroke-opacity=\".12\" stroke-width=\"1\" stroke-linecap=\"round\"/></pattern></defs>\n<path fill=\"#42683b\" d=\"M0 0h840v320H0z\"/>\n<path fill=\"#294f35\" d=\"M0 74Q72 24 145 55T287 60Q333 36 397 62T538 58Q616 20 690 56T840 38V320H0z\"/>\n<path fill=\"#527940\" d=\"M0 67Q72 17 145 48T287 53Q333 29 397 55T538 51Q616 13 690 49T840 31V320H0z\"/>\n<path fill=\"#294d37\" d=\"M0 170Q59 111 128 145Q185 92 260 145Q321 112 382 157Q464 115 531 152Q606 122 670 156Q756 111 840 144V320H0z\"/>\n<path fill=\"#3c683e\" d=\"M0 163Q59 104 128 138Q185 85 260 138Q321 105 382 150Q464 108 531 145Q606 115 670 149Q756 104 840 137V320H0z\"/>\n<path fill=\"#214332\" d=\"M0 258Q72 212 147 248Q217 202 297 248Q374 216 445 254Q528 219 602 250Q670 219 741 252Q792 226 840 242V320H0z\"/>\n<path fill=\"#31583a\" d=\"M0 251Q72 205 147 241Q217 195 297 241Q374 209 445 247Q528 212 602 243Q670 212 741 245Q792 219 840 235V320H0z\"/>\n<path fill=\"url(#success-fibers)\" d=\"M0 0h840v320H0z\"/>\n</svg>";
      atmosphere.innerHTML=paper;
      atmosphere.firstElementChild.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block';
      paperDrift=document.createElement('div');
      paperDrift.setAttribute('data-success-paper-drift','');
      paperDrift.style.cssText='position:absolute;inset:-12%;opacity:.24;transform-origin:center';
      paperDrift.innerHTML=paper.replaceAll('success-fibers','success-fibers-drift');
      paperDrift.firstElementChild.style.cssText='width:100%;height:100%;display:block';
      atmosphere.append(paperDrift);
    }
    if(size==='small')reward.style.padding='10px 10px 7px';
    if(size==='standard')reward.style.padding='13px 13px 10px';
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
    if(cloud){
      const svg=visual.querySelector('svg');
      const ns='http://www.w3.org/2000/svg';
      const stars=document.createElementNS(ns,'g');
      stars.setAttribute('aria-hidden','true');
      // Warm cut-paper stars, placed away from the headline.
      const positions=[[12,11,5,'gold'],[91,10,7,'ice'],[104,94,5,'gold'],[350,9,5,'ice'],[358,68,4,'gold'],[7,91,3,'ice'],[57,5,2,'ice'],[297,98,3,'gold'],[339,103,2,'ice']];
      const defs=document.createElementNS(ns,'defs');
      defs.innerHTML='<linearGradient id="star-gold" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fff5cf"/><stop offset="1" stop-color="#ffe696"/></linearGradient><linearGradient id="star-ice" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff5cf"/><stop offset="1" stop-color="#d0edaa"/></linearGradient>';
      svg.prepend(defs);
      for(const [x,y,r,tint] of positions){
        const group=document.createElementNS(ns,'g');
        group.setAttribute('transform','translate('+x+' '+y+')');
        const star=document.createElementNS(ns,'path');
        const points=Array.from({length:10},(_,i)=>{const angle=-Math.PI/2+i*Math.PI/5;const radius=i%2?r*.46:r;return [Math.cos(angle)*radius,Math.sin(angle)*radius].map(n=>n.toFixed(2)).join(',');}).join(' ');
        star.setAttribute('d','M'+points.replaceAll(' ',' L')+' Z');
        star.setAttribute('fill','url(#star-'+tint+')');
        star.setAttribute('stroke','#936a28');
        star.setAttribute('stroke-width','.7');
        star.style.filter='drop-shadow(0 1px 1px #294d3755)';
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
      face.setAttribute('font-family','Arial Black, Arial, sans-serif');
      face.setAttribute('letter-spacing','-1.5');
      face.setAttribute('text-anchor','middle');
      face.setAttribute('x','117');
      face.setAttribute('textLength','225');
      face.setAttribute('fill','#ffe075');
      face.setAttribute('stroke','#fff0a4');
      face.setAttribute('stroke-width','1.3');
      face.setAttribute('paint-order','stroke');
      face.setAttribute('stroke-linejoin','round');
      for(let depth=3;depth>=1;depth--){
        const layer=face.cloneNode(true);
        layer.setAttribute('x',String(117+depth*1.65));
        layer.setAttribute('y',String(42+depth*1.65));
        layer.setAttribute('fill','#274c38');
        layer.setAttribute('stroke','#274c38');
        layer.setAttribute('stroke-width','4');
        animatedTitle.insertBefore(layer,face);
      }
      const rim=face.cloneNode(true);
      rim.setAttribute('fill','#fff3b2');
      rim.setAttribute('stroke','#b5782b');
      rim.setAttribute('stroke-width','5');
      animatedTitle.insertBefore(rim,face);
      // Retain the existing provider group and entrance animation, but give it
      // the approved understated destination copy and small paper checkmark.
      const providerRect=svg.querySelector('rect');
      const providerText=providerRect.nextElementSibling;
      const label=provider==='local'?'Saved locally':'Saved to '+name;
      providerRect.setAttribute('width','235');
      providerRect.setAttribute('fill','transparent');
      providerText.textContent=label;
      providerText.setAttribute('x','239');
      providerText.setAttribute('y','91');
      providerText.setAttribute('fill','#fff6df');
      providerText.setAttribute('font-weight','600');
      providerText.style.textShadow='0 1px 2px #173d2b99';
      const checkX=239-label.length*3.35-11;
      const check=document.createElementNS(ns,'circle');
      check.setAttribute('cx',String(checkX));check.setAttribute('cy','86');
      check.setAttribute('r','7');check.setAttribute('fill','#c5e9a3');
      const tick=document.createElementNS(ns,'path');
      tick.setAttribute('d','M'+(checkX-3)+' 86l2 2 4-5');
      tick.setAttribute('fill','none');tick.setAttribute('stroke','#244b35');
      tick.setAttribute('stroke-width','1.6');tick.setAttribute('stroke-linecap','round');tick.setAttribute('stroke-linejoin','round');
      providerRect.parentElement.append(check,tick);

    }
    const logo = visual.querySelector('image');
    logo.setAttribute('href',asset);
    const word = cloud?visual.querySelector('[data-cloud-title]'):visual.querySelector('text'), tag = visual.querySelector('rect').parentElement;
    for (const element of [logo,word,tag]) element.style.transformBox = 'fill-box';
    logo.style.transformOrigin = word.style.transformOrigin = 'center';
    tag.style.transformOrigin = 'left center';
    const track = document.createElement('div'), timer = document.createElement('div');
    track.style.cssText = 'height:2px;background:#343434;margin-top:8px';
    timer.style.cssText = 'height:2px;background:#ffe097;transform-origin:left';
    track.append(timer);
    if(cloud){visual.style.position='relative';track.style.position='relative';track.style.background='#182d2355';track.style.borderRadius='2px';timer.style.background='linear-gradient(90deg,#c1e68c,#ffe08e)';timer.style.borderRadius='2px';close.style.color='#fff6dc';}
    reward.append(close,visual,track);
    if(atmosphere)reward.append(atmosphere);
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
      if(!preview){current=undefined;document.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:false}));}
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
        if(cloud){
          play(paperDrift,[{transform:'none'},{transform:'translate(7%,4%) scale(1.12)'}],{duration:28000,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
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
        else play(word,[{opacity:0,transform:'scale(.82)',letterSpacing:'3px'},
          {opacity:.4,transform:'scale(.94)',letterSpacing:'1px',offset:.35},
          {opacity:1,transform:'scale(1)',letterSpacing:'0px'}],{delay:650,duration:650,fill:'both',easing:'ease-out'});
        play(tag,[{opacity:0,clipPath:'inset(0 100% 0 0)'},{opacity:1,clipPath:'inset(0 0 0 0)'}],{delay:1250,duration:240,fill:'both'});
        play(reward,[{opacity:1},{opacity:0}],{delay:9200,duration:800,fill:'forwards',easing:'ease-in-out'});
      }
      play(timer,[{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration,fill:'forwards'});
    } catch {
      dispose();
      return false;
    }
    if(preview)return dispose;
    seen.add(id);
    if (seen.size>128) seen.delete(seen.values().next().value);
    return true;
  }

  chrome.runtime.onMessage.addListener((message,sender,respond) => {
    if (message?.channel !== channel || sender.id !== chrome.runtime.id) return;
    if (message.stop && typeof message.token==='string') {
      stopped.add(message.token);
      if(stopped.size>128)stopped.delete(stopped.values().next().value);
      if(current?.token===message.token)current();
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
      if (seen.has(id)) return true;
      // Claim while the addressed document is ready to receive the offer.
      // Artwork decoding and painting are acknowledged separately.
      if(!await chrome.runtime.sendMessage({channel,claim:true,token,windowId:message.windowId}))return false;
      if(message.storageFull===true){
        const {renderStorageFull}=await import(chrome.runtime.getURL('extension/storage-full-notification.mjs'));
        if(stopped.has(token)||document.hidden)return false;
        current?.();
        if(isApp)document.dispatchEvent(new Event('redown-live-operation-notice'));
        const host=renderStorageFull({preview:false,onDismiss:()=>{
          dispose();
          void chrome.runtime.sendMessage({channel,dismiss:true,token,windowId:message.windowId}).catch(()=>{});
        }});
        const dispose=()=>{
          clearTimeout(expiry);host.remove();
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
      let style=message.style==='cloud'?'cloud':'classic';
      if(stopped.has(token)||document.hidden)return false;
      const fallback=style==='cloud'?loadArtwork('classic'):null;
      if(!await loadArtwork(style)){
        if(!fallback||!await fallback)return false;
        style='classic';
      }
      if(stopped.has(token)||document.hidden)return false;
      return seen.has(id) || reveal({...message,style});
    })().then(result=>{if(result!==undefined)respond(result);},()=>respond(false));
    return true;
  });
  if(isApp)document.addEventListener('redown-check-notification-preview',event=>{if(current)event.preventDefault();});
  if(isApp)document.addEventListener('redown-preview-success',event=>{
    const detail=event.detail;
    if(!detail||typeof detail!=='object'||!Object.hasOwn(providers,detail.provider))return;
    detail.dispose=reveal({provider:detail.provider,position:detail.position,size:detail.size,hover:detail.hover,style:detail.style,preview:true});
  });
  window.addEventListener('pagehide',()=>current?.());
})();
