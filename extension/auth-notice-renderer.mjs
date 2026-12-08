import {createOhCloudPresentation} from './oh-cloud-notification.mjs';
import {createProviderHelloPresentation} from './provider-hello-notification.mjs';
import {createWelcomeHomePresentation} from './welcome-home-notification.mjs';

const artworkStyles={
  'connection-lost':'oh-cloud-notification.css',
  'provider-hello':'provider-hello-notification.css',
  'welcome-home':'welcome-home-notification.css'
};
const styles=new Map();
const reconnect=createOhCloudPresentation(document);
const hello=createProviderHelloPresentation(document);
const welcome=createWelcomeHomePresentation(document);

export function authNoticeStyle(kind){
  if(!Object.hasOwn(artworkStyles,kind))throw Error('AUTH_NOTICE_INVALID');
  if(!styles.has(kind)){
    const url=new URL(artworkStyles[kind],import.meta.url);
    const loading=fetch(url).then(async response=>{
      if(!response.ok)throw Error('AUTH_NOTICE_STYLES_UNAVAILABLE');
      const sheet=new CSSStyleSheet();
      await sheet.replace((await response.text()).replace(/:root(\[[^\]]+\])?/g,(_,selector)=>selector?':host('+selector+')':':host'));
      return sheet;
    }).catch(error=>{styles.delete(kind);throw error;});
    styles.set(kind,loading);
  }
  return styles.get(kind);
}

export function renderAuthNotice({kind,provider,sad,style,action,dismiss}){
  const host=document.createElement('div');
  host.dataset.redownAuthNotice=kind;
  host.dataset.aesthetic='onyx';
  host.style.cssText='all:initial!important;position:fixed!important;inset:auto 8px 12px auto!important;'+
    'width:min(422px,calc(100vw - 16px))!important;z-index:2147483647!important;pointer-events:none!important;';
  const shadow=host.attachShadow({mode:'closed'});
  shadow.adoptedStyleSheets=[style];
  const base=document.createElement('style');
  base.textContent=`
   #footer-notice{box-sizing:border-box;position:relative;display:grid;grid-template-columns:minmax(0,1fr);
    align-content:center;overflow:hidden;isolation:isolate;pointer-events:auto;font:13px system-ui;
    width:100%;height:min(max(132px,calc(min(422px,100vw - 16px) * .307 + 40px)),calc(100dvh - 24px))}
   #footer-notice button{font:inherit;min-height:28px;cursor:pointer}
   #footer-notice>button{position:absolute;top:2px;right:3px;min-width:28px;padding:0;color:var(--attention-text,#fff);
    background:none;border:0;font-size:18px}
   #footer-notice [role=status]{color:var(--attention-text,#fff);text-align:center;margin:0;font-size:12px}
   #footer-notice [role=status]:empty,[hidden]{display:none!important}`;
  const stack=document.createElement('div');stack.id='feedback-stack';
  const box=document.createElement('section');box.id='footer-notice';
  const placeholder=document.createElement('span'),detail=document.createElement('p');
  detail.setAttribute('role','status');
  const close=document.createElement('button');close.type='button';close.textContent='×';
  close.setAttribute('aria-label','Dismiss authentication notification');
  close.onclick=event=>{if(event.isTrusted)dismiss();};
  box.append(placeholder,close,detail);stack.append(box);shadow.append(base,stack);
  let connecting=false,cancelling=false;
  async function activate(event){
    if(!event.isTrusted||cancelling)return;
    if(connecting){
      cancelling=true;button.disabled=true;
      try{
        const result=await action('cancel');
        if(host.isConnected)detail.textContent=result?.state==='cancelled'
          ? result.browserMayRemain?'Sign-in cancelled here. Close any remaining browser sign-in window.':'Sign-in cancelled.'
          : 'Sign-in was already finishing. Check the connection status.';
      }catch{if(host.isConnected)detail.textContent='Chrome could not confirm cancellation. Check the sign-in window.';}
      finally{cancelling=false;button.disabled=false;}
      return;
    }
    connecting=true;button.textContent='Cancel';detail.textContent='Connecting…';
    try{
      const result=await action('connect');
      if(!host.isConnected)return;
      if(result?.state==='connected')button.hidden=true;
      detail.textContent=({
        connected:sad?'Connected. Press Alt+Q to capture a new screenshot.':'Connected. Return to the folder you were browsing.',
        cancelled:detail.textContent==='Connecting…'?'Sign-in cancelled.':detail.textContent,
        connecting:'A sign-in is already in progress. Check the existing browser window.',
        'account-changed':'The original destination belongs to a different account. Review the saved destination.',
        unavailable:'Could not connect. Check any open browser sign-in window and try again.'
      })[result?.state]??'Sign-in did not complete. Try again.';
    }catch{if(host.isConnected)detail.textContent='Sign-in was interrupted. Check the browser window and try again.';}
    finally{connecting=false;button.textContent='Reconnect';}
  }
  const failed=()=>dismiss();
  const painted=kind==='connection-lost'
    ? reconnect.paint(box,placeholder,activate,{sad,provider,onFailure:failed})
    : kind==='provider-hello'
      ? hello.paint(box,placeholder,provider,failed)
      : welcome.paint(box,placeholder,welcome.nextQuote()??'Missed Ya!',failed);
  if(!painted)return null;
  const button=box.querySelector('.oh-cloud-copy button');
  shadow.addEventListener('keydown',event=>{
    if(event.isTrusted&&event.key==='Escape'){event.stopPropagation();dismiss();}
  });
  document.documentElement.append(host);
  return host;
}
