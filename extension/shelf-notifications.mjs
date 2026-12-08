import {notificationEligible} from '../src/aesthetic/visual-feedback.mjs';
import {createAttentionPresentation,authorizationDetails,screenshotCaptureNotice} from './attention-notification.mjs';
import {createOhCloudPresentation} from './oh-cloud-notification.mjs';
import {createWelcomeHomePresentation} from './welcome-home-notification.mjs';
import {createProviderHelloPresentation,providerHelloExpressions} from './provider-hello-notification.mjs';
const LIMIT = 128;
const SESSION_KEY = 'redownShelfNoticeIdsV1';
export const shelfNoticeText = text => String(text??'').replace(/(?:\s*·\s*)?Review the current panel or History for details\./g,'').trim();

export function createTransientNotice({paint, seen = new Set(), remember = () => {}, clock = Date.now, captureHoldMs=0, onCaptureComplete=()=>{}}) {
  let current;
  function clear() {
    if (!current) return;
    clearTimeout(current.timer);
    current = null;
    paint(null);
  }
  function retireCapture(notice,completed=false){
    if(current!==notice||!notice?.capture||notice.error)return;
    if(completed&&!notice.completed){notice.completed=true;onCaptureComplete(notice);}
    const remaining=notice.holdUntil-clock();
    if(remaining<=0){clear();return;}
    clearTimeout(notice.timer);
    notice.expiresAt=notice.holdUntil;
    notice.timer=setTimeout(()=>{if(current===notice)clear();},remaining);
  }
  function show(text, {error = false, key = null, explorer = false, authorization, capture=false, category, kind, preview=false, duration = error ? 9000 : 5000, reconnect=false,sadReconnect=false,reconnectProvider='cloudflare',helloProvider} = {}) {
    if (!text || (key !== null && seen.has(key))) return;
    record(key);
    clearTimeout(current?.timer);
    const notice = {text, error, explorer, key, category, kind, preview, expiresAt:reconnect?Infinity:clock()+duration,reconnect,sadReconnect,reconnectProvider,helloProvider,...(authorization?{authorization}:{}),...(capture?{capture:true,holdUntil:clock()+captureHoldMs}:{})};
    current = notice;
    const dismiss = () => { if (current === notice) clear(); };
    if(!reconnect)notice.timer = setTimeout(dismiss,capture?Math.max(duration,captureHoldMs):duration);
    if(paint(notice)===false){clear();return;}
    return dismiss;
  }
  function record(key){
    if(key===null||seen.has(key))return;
    seen.add(key);
    while(seen.size>LIMIT)seen.delete(seen.values().next().value);
    remember(seen);
  }
  return {show,record,clear,get current(){return current;},clearCapture(){retireCapture(current);}, interruptCapture(){if(current?.capture)clear();},
    hoverDismiss(){if(!current?.capture||clock()>=current.holdUntil)clear();},
    clearMatching(key){if(key!==null&&current?.key===key){if(current.capture&&!current.error)retireCapture(current,true);else clear();}},
    expire(){if(current&&clock()>=current.expiresAt)clear();}};
}

// The tab session remembers only bounded digests of display identities.
// A reloaded Shelf can suppress a replay without restoring a notice or its text.
function noticeId(key) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

export function createShelfNotifications(document,{preferences,attentionEnabled=true,onReconnect,onOneDriveReconnect,onGoogleDriveReconnect,onDropboxReconnect,onFailure=()=>{}}={}) {
  const presenter=createAttentionPresentation(document,{enabled:attentionEnabled});
  const ohCloud=createOhCloudPresentation(document);
  const welcomeHome=createWelcomeHomePresentation(document);
  const providerHello=createProviderHelloPresentation(document);
  const banner = document.getElementById('action-feedback');
  const message = document.getElementById('action-feedback-text');
  const live = document.getElementById('action-feedback-live');
  const footer = document.getElementById('footer-notice');
  const footerText = document.getElementById('footer-notice-text');
  const window = document.defaultView;
  let seen = new Set();
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(SESSION_KEY));
    if (Array.isArray(stored)) seen = new Set(stored.slice(-LIMIT).filter(id => /^[a-z0-9]{1,7}$/.test(id)));
  } catch { /* Session storage is optional in an extension document. */ }
  const remember = keys => {
      try { window.sessionStorage.setItem(SESSION_KEY, JSON.stringify([...keys])); } catch {}
  };
  const allowed=kind=>notificationEligible(preferences,kind);
  let prioritizingError=false;
  function paint(surface,text,notice,controller){
    text.textContent=notice?.text??'';
    const onBrandFailure=()=>{
      if(controller().current!==notice)return;
      onFailure();
      controller().clear();
    };
    let branded;
    welcomeHome.restore(surface,text);
    providerHello.restore(surface,text);
    if(notice?.kind==='provider-hello'){
      presenter.restore(surface,text);ohCloud.restore(surface,text);
      branded=providerHello.paint(surface,text,notice.helloProvider,onBrandFailure);
    }else if(notice?.kind==='welcome-home'){
      presenter.restore(surface,text);ohCloud.restore(surface,text);
      branded=welcomeHome.paint(surface,text,notice.text,onBrandFailure);
    }else if(notice?.reconnect){
      presenter.restore(surface,text);
      branded=ohCloud.paint(surface,text,()=>{
        if(controller().current!==notice)return;
        controller().clear();
        if(notice.reconnectProvider==='onedrive'){if(!notice.preview)onOneDriveReconnect?.();}
        else if(notice.reconnectProvider==='google'){if(!notice.preview)onGoogleDriveReconnect?.();}
        else if(notice.reconnectProvider==='dropbox'){if(!notice.preview)onDropboxReconnect?.();}
        else if(!notice.preview)onReconnect?.();
      },{sad:notice.sadReconnect===true,provider:notice.reconnectProvider,onFailure:onBrandFailure});
    }else{
      ohCloud.restore(surface,text);
      branded=presenter.paint(surface,text,notice,()=>controller().clear(),onBrandFailure);
    }
    if(notice){
      notice.branded=branded;
      if(!notice.preview&&!branded&&notice.kind!=='shelf-diagnostic'&&notice.kind!=='configuration-saved'){
        onFailure();
        return false;
      }
    }
    surface.hidden=!notice;
    if(notice?.preview){
      surface.setAttribute('data-notification-sample','');
      if(!branded)text.textContent='Sample · '+notice.text;
    }
    else surface.removeAttribute('data-notification-sample');
    if(notice)live.textContent=notice.preview?'Sample · '+notice.text:notice.text;
    return true;
  }
  const notices = createTransientNotice({seen,remember,captureHoldMs:3000,
    onCaptureComplete(){
      message.textContent=live.textContent='Screenshot saved.';
      const progress=banner.querySelector('.capture-progress');
      if(progress){progress.textContent='Saved.';progress.setAttribute('aria-label','Screenshot saved.');}
    },
    paint(notice) {
      if(!paint(banner,message,notice,()=>notices))return false;
      banner.classList.toggle('explorer-mini-toast', notice?.explorer === true);
      banner.classList.toggle('notice-error', notice?.error === true);
      if(!notice)live.textContent='';
      const error=notice?.error===true&&!notice.preview;
      if(prioritizingError!==error){
        prioritizingError=error;
        if(typeof window.CustomEvent==='function')
          document.dispatchEvent(new window.CustomEvent('redown-priority-notice',{detail:{source:'shelf-error',active:error}}));
      }
    },
  });
  const footerNotices = createTransientNotice({seen,remember,paint(notice){
    if(!notice&&live.textContent===footerText.textContent)live.textContent='';
    if(!paint(footer,footerText,notice,()=>footerNotices))return false;
    if(notice?.branded&&!notice.preview&&notice.kind==='authorize-to-save')notices.interruptCapture();
  }});
  preferences.subscribe(()=>{
    for(const controller of [notices,footerNotices]){
      const notice=controller.current;
      if(notice&&!notice.preview&&!allowed(notice.kind))controller.clear();
    }
  });
  function show(controller,text,{key=null,preview=false,onlyIfBranded=false,kind,...options}={}){
    try{
      const visible=shelfNoticeText(text);
      if(!visible||document.hidden)return;
      const capture=options.capture===true||screenshotCaptureNotice(key,visible,options);
      const detail=authorizationDetails(options.authorization,visible);
      kind??=capture?'screenshot-captured':detail?.kind==='still-open'?'still-open':detail?'authorize-to-save':'shelf-diagnostic';
      const identity=preview||key===null?null:noticeId(key);
      if(!preview&&!allowed(kind)){
        controller.record(identity);
        return;
      }
      if(onlyIfBranded&&(!detail||!presenter.ready(options.authorization,visible)))return;
      if(!preview)document.dispatchEvent(new window.Event('redown-live-operation-notice'));
      return controller.show(visible,{...options,capture,kind,key:identity,preview});
    }catch{
      try{controller.clear();}catch{}
      onFailure();
    }
  }
  // Keep error and unrelated feedback intact; only retire the capture progress.
  document.addEventListener('redown-success-presented',notices.clearCapture);
  footer.querySelector('button').onclick=footerNotices.clear;
  banner.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') notices.hoverDismiss(); });
  window.addEventListener('pagehide', notices.clear);
  window.addEventListener('pagehide', footerNotices.clear);
  window.addEventListener('focus',footerNotices.expire);
  document.addEventListener('visibilitychange', () => {
    footerNotices.expire();
    if (document.hidden){notices.clear();if(footerNotices.current?.reconnect||footerNotices.current?.kind==='provider-hello')footerNotices.clear();}
  });
  return {
    show(text,options){return show(notices,text,options);},
    showProviderHello(provider){
      if(!Object.hasOwn(providerHelloExpressions,provider)||!allowed('provider-hello'))return;
      // Do not displace existing operational feedback or an unrelated reconnect notice.
      if(notices.current||footerNotices.current)return;
      return show(footerNotices,providerHelloExpressions[provider].name+' · '+providerHelloExpressions[provider].message,{kind:'provider-hello',helloProvider:provider,duration:10000});
    },
    showWelcomeHome(){
      if(!allowed('welcome-home'))return;
      const quote=welcomeHome.nextQuote();
      if(!quote){onFailure();return;}
      return show(footerNotices,quote,{kind:'welcome-home',duration:10000});
    },
    showUnavailableReconnect(text,key=null){if(typeof onReconnect==='function')return show(footerNotices,text,{key,kind:'connection-lost',reconnect:true,sadReconnect:true});},
    showReconnect(text){if(typeof onReconnect==='function')return show(footerNotices,text,{kind:'connection-lost',reconnect:true,onlyIfBranded:false});},
    showOneDriveReconnect(text,key=null){if(typeof onOneDriveReconnect==='function')return show(footerNotices,text,{key,kind:'connection-lost',reconnect:true,reconnectProvider:'onedrive'});},
    showGoogleDriveReconnect(text,key=null){if(typeof onGoogleDriveReconnect==='function')return show(footerNotices,text,{key,kind:'connection-lost',reconnect:true,reconnectProvider:'google'});},
    showDropboxReconnect(text,key=null){if(typeof onDropboxReconnect==='function')return show(footerNotices,text,{key,kind:'connection-lost',reconnect:true,reconnectProvider:'dropbox'});},
    clearReconnect(provider='cloudflare'){if(footerNotices.current?.reconnect&&footerNotices.current.reconnectProvider===provider)footerNotices.clear();},
    showFooter(text,key=null,options){return show(footerNotices,text,{...options,duration:10000,key:key===null?null:'footer:'+key});},
    preview(text,{footer:useFooter=false,...options}={}){
      if([notices,footerNotices].some(controller=>controller.current&&!controller.current.preview))return;
      return show(useFooter?footerNotices:notices,text,{...options,preview:true});
    },
    clearMatching(key){if(key)notices.clearMatching(noticeId(key));},
    clear(){notices.clear();footerNotices.clear();},
  };
}
