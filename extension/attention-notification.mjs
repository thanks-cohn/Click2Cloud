import {selectScreenshotQuote} from './screenshot-quotes.mjs';
// Reversible presentation adapter. Never owns a save, credential, timer or notification identity.
const labels=Object.freeze({google:'Google Drive',onedrive:'OneDrive',dropbox:'Dropbox',cloudflare:'Cloudflare R2'});
const codes=new Set(['AUTH_CANCELLED','AUTH_REQUIRED','AUTH_REVOKED','AUTH_SCOPE_REQUIRED','AUTH_SIGNED_OUT','REAUTH_REQUIRED','TOKEN_EXPIRED','AUTHORIZATION_REVOKED','OAUTH_CANCELLED','OAUTH_CANCELLED_OR_UNAVAILABLE','INSUFFICIENT_SCOPE','PROVIDER_AUTH_POLICY_DENIED','AUTH_SESSION_CHANGED']);
const windowBlocked='Chrome still owns the previous sign-in window.';
const windowAction='Close the previous sign-in window, then press Connect again.';
const providerPlates=Object.freeze({'Dropbox':['#ffe097',91],'Google Drive':['#b9ee71',115],'OneDrive':['#71caff',85]});
export function authorizationDetails(info,text){
 const provider=info?.provider;
 const label=Object.hasOwn(labels,provider)?labels[provider]:Object.values(labels).includes(provider)?provider:null;
 if(!label||typeof text!=='string'||!text.trim())return null;
 // AUTH_CONNECTING also represents active and retired attempts.
 if(info?.code==='AUTH_CONNECTING'){
  const exact=windowBlocked+' '+windowAction;
  if(!Object.hasOwn(providerPlates,label)||(text.trim()!==exact&&text.trim()!==label+' · '+exact))return null;
  return {title:'Still Open!',body:windowAction,provider:label,kind:'still-open'};
 }
 if(!codes.has(info?.code))return null;
 let body=text.trim();
 if(body.startsWith(label+' · '))body=body.slice(label.length+3);
 body=body.replace(/^Authorization\b/,'authorization').replace(/Reconnect\/Approve this provider/g,'Approve this provider');
 if(!body.startsWith(label)&&!(label==='Cloudflare R2'&&/^Cloudflare\b/.test(body)))body=label+' '+body;
 return {title:'Authorize to Save!',body};
}
// Match the existing structured screenshot progress identity before its digest.
function captureBody(text){
 if(typeof text!=='string')return null;
 if(text==='Saving screenshot to Local…')return text;
 if(/^Screenshot captured\. Uploading to [1-9]\d* folders?…$/.test(text))return text.slice('Screenshot captured. '.length);
 return null;
}
export function screenshotCaptureNotice(key,text,options={}){
 return typeof key==='string'&&/^screenshot:[^:]+:uploading:undefined$/.test(key)&&!options.error&&!options.authorization&&captureBody(text)!==null;
}
function presentationDetails(notice){
 if(notice?.capture===true&&!notice.error&&!notice.authorization){
  const body=captureBody(notice.text);
  if(body!==null)return {kind:'capture',title:'Screenshot Captured.',body};
 }
 return authorizationDetails(notice?.authorization,notice?.text);
}
export function screenshotAuthorization(message){
 if(!message||message.local||message.hasLocal||message.confirmed||message.recorded===false||message.storageFullDestinations?.length||!['failed','blocked','cancelled'].includes(message.state))return undefined;
 const destinations=[...new Set(message.destinations??[])];
 if(destinations.length!==1||!Object.values(labels).includes(destinations[0])||!codes.has(message.code))return undefined;
 return {provider:destinations[0],code:message.code};
}
export function cloudflareAuthorization(code,state){
 return codes.has(code)&&['failed','blocked','cancelled'].includes(state)?{provider:'cloudflare',code}:undefined;
}
export function cloudflareMessageAuthorization(value){
 const exact=['Reconnect Cloudflare or review access in Remotes.','Reconnect Cloudflare and try again.','Cloudflare needs you to sign in again. Saved destinations and setup approval are kept.','Cloudflare denied sign-in. Review access for this account, then try Log in again.','Cloudflare did not grant the required access. Update Cloudflare permissions and log in again; saved destinations remain.'];
 return exact.includes(value)?{provider:'cloudflare',code:'REAUTH_REQUIRED'}:undefined;
}
export function createAttentionPresentation(document,{enabled=true}={}){
 const mounted=new WeakMap();
 const captureQuotes=new WeakMap();
 let previousCaptureQuote;
 const assets={};
 for(const [kind,file] of [['attention','cluddy-attention.png'],['still-open','cluddy-still-open.png'],['capture','cluddy-screenshot.png']]){
  try{if(enabled){const image=document.createElement('img');image.src=new URL('./icons/'+file,import.meta.url).href;assets[kind]=image;}}catch{}
 }
 const ready=(info,text)=>{const detail=info?authorizationDetails(info,text):null;const asset=assets[detail?.kind??'attention'];return !!(enabled&&(!info||detail)&&asset?.complete&&asset.naturalWidth>0);};
 function restore(surface,text){
  const previous=mounted.get(surface);
  if(!previous)return;
  mounted.delete(surface);
  previous.content.remove();
  previous.close?.remove();
  surface.classList.remove('attention-notice');surface.classList.remove('still-open-notice');surface.classList.remove('capture-notice');
  text.hidden=false;
 }
 function paint(surface,text,notice,dismiss,onFailure=()=>{}){
  const detail=presentationDetails(notice);
  const available=()=>{const asset=assets[detail?.kind??'attention'];return !!(enabled&&detail&&asset?.complete&&asset.naturalWidth>0);};
  const previous=mounted.get(surface);
  if(previous&&detail&&previous.body===detail.body&&previous.kind===detail.kind&&previous.provider===detail.provider&&previous.key===notice.key&&available())return true;
  restore(surface,text);
  if(!detail||!available())return false;
  const stillOpen=detail.kind==='still-open',capture=detail.kind==='capture',asset=assets[detail.kind??'attention'];
  let content,close;
  try{
   const node=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;};
   content=node('div','attention-content');
   const mascot=node('div','attention-mascot');mascot.setAttribute('aria-hidden','true');
   const art=node('div','attention-art');mascot.append(art);
   if(stillOpen){
    const windows=node('div','still-open-windows');
    windows.innerHTML="<svg aria-hidden=\"true\" viewBox=\"0 0 100 100\" fill=\"none\"><g class=\"still-window back\" stroke=\"#2d2448\" stroke-width=\"2.6\" stroke-linejoin=\"round\"><rect x=\"48\" y=\"3\" width=\"43\" height=\"33\" rx=\"4\" fill=\"#a6c4fa\"/><path d=\"M48 12H91\"/><circle cx=\"54\" cy=\"8\" r=\"1\" fill=\"#fff\"/><path d=\"M81 6l4 3m0-3l-4 3\" stroke-width=\"1.2\"/></g><g class=\"still-window front\" stroke=\"#30254c\" stroke-width=\"2.6\" stroke-linejoin=\"round\"><rect x=\"64\" y=\"17\" width=\"32\" height=\"26\" rx=\"3.5\" fill=\"#fff0c1\"/><path d=\"M64 25H96\"/><circle cx=\"69\" cy=\"21\" r=\"1\" fill=\"#fff\"/><path d=\"M87 20l4 3m0-3l-4 3\" stroke-width=\"1.2\"/></g></svg>";
    art.append(windows);
   }
   if(capture){
    const flash=node('div','capture-flash');
    flash.innerHTML="<svg aria-hidden=\"true\" viewBox=\"0 0 100 100\" fill=\"none\"><g class=\"capture-spark\" fill=\"#fff8d3\" stroke=\"#e8a83a\" stroke-width=\"1.3\"><path d=\"M77 0l3 12 12 3-12 3-3 12-3-12-12-3 12-3z\"/></g></svg>";
    art.append(flash);
   }
   for(const cls of capture?['capture-cloud']:stillOpen?['still-open-cloud']:['attention-cloud-body','attention-question-mark']){
    const img=node('img',cls);img.alt='';img.width=76;img.height=80;
    img.addEventListener('error',()=>{if(mounted.get(surface)?.content===content){restore(surface,text);onFailure();}},{once:true});
    img.src=asset.src;art.append(img);
   }
   const copy=node('div','attention-copy');copy.append(node('h2','attention-title',notice.preview?'Sample · '+detail.title:detail.title));
   if(capture){
    const subtitle=node('p','attention-body capture-subtitle');
    let selected=captureQuotes.get(notice);
    if(selected===undefined){selected=selectScreenshotQuote(Math.random,undefined,previousCaptureQuote);captureQuotes.set(notice,selected);}
    previousCaptureQuote=selected;
    const quote=node('span','capture-quote',selected);
    const progress=node('span','capture-progress',detail.body==='Saving screenshot to Local…'?'Saving…':'Uploading…');
    // The existing live region retains the complete original progress message.
    quote.setAttribute('aria-hidden','true');progress.setAttribute('aria-label',detail.body);
    subtitle.append(quote,progress);copy.append(subtitle);
   }else copy.append(node('p','attention-body',detail.body));
   if(stillOpen){
    const [color,width]=providerPlates[detail.provider];
    const badge=node('div','still-open-provider');
    badge.innerHTML='<svg viewBox="0 0 '+width+' 25" width="'+width+'" height="25" role="img" aria-label="'+detail.provider+'"><rect x="0" y="0" width="'+width+'" height="25" rx="2" fill="'+color+'"/><text x="'+width/2+'" y="17" fill="#171717" font-family="system-ui" font-size="13" font-weight="bold" text-anchor="middle">'+detail.provider+'</text></svg>';
    copy.append(badge);
   }
   content.append(mascot,copy);
   if(surface.id==='action-feedback'){
    close=node('button','attention-close','×');close.type='button';close.setAttribute('aria-label',capture?'Dismiss screenshot notification':'Dismiss authorization notification');close.onclick=dismiss;
   }
   surface.classList.add('attention-notice');if(stillOpen)surface.classList.add('still-open-notice');if(capture)surface.classList.add('capture-notice');
   const style=document.defaultView.getComputedStyle(surface);
   if(style.getPropertyValue('--attention-style-ready').trim()!=='1'||stillOpen&&style.getPropertyValue('--still-open-style-ready').trim()!=='1'||capture&&style.getPropertyValue('--capture-style-ready').trim()!=='1')throw Error('ATTENTION_STYLES_UNAVAILABLE');
   surface.prepend(content);if(close)surface.append(close);
   mounted.set(surface,{content,close,body:detail.body,kind:detail.kind,provider:detail.provider,key:notice.key});
   text.hidden=true;
   return true;
  }catch{content?.remove();close?.remove();mounted.delete(surface);surface.classList.remove('attention-notice');surface.classList.remove('still-open-notice');surface.classList.remove('capture-notice');text.hidden=false;return false;}
 }
 return {ready,paint,restore};
}
