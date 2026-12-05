// Reversible presentation adapter. Never owns a save, credential, timer or notification identity.
const labels=Object.freeze({google:'Google Drive',onedrive:'OneDrive',dropbox:'Dropbox',cloudflare:'Cloudflare R2'});
const codes=new Set(['AUTH_CANCELLED','AUTH_REQUIRED','AUTH_REVOKED','AUTH_SCOPE_REQUIRED','AUTH_SIGNED_OUT','REAUTH_REQUIRED','TOKEN_EXPIRED','AUTHORIZATION_REVOKED','OAUTH_CANCELLED','OAUTH_CANCELLED_OR_UNAVAILABLE','INSUFFICIENT_SCOPE','PROVIDER_AUTH_POLICY_DENIED','AUTH_SESSION_CHANGED']);
export function authorizationDetails(info,text){
 const provider=info?.provider;
 const label=Object.hasOwn(labels,provider)?labels[provider]:Object.values(labels).includes(provider)?provider:null;
 if(!label||!codes.has(info?.code)||typeof text!=='string'||!text.trim())return null;
 let body=text.trim();
 if(body.startsWith(label+' · '))body=body.slice(label.length+3);
 body=body.replace(/^Authorization\b/,'authorization').replace(/Reconnect\/Approve this provider/g,'Approve this provider');
 if(!body.startsWith(label)&&!(label==='Cloudflare R2'&&/^Cloudflare\b/.test(body)))body=label+' '+body;
 return {title:'Authorize to Save!',body};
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
 let asset;
 try{if(enabled){asset=document.createElement('img');asset.src=new URL('./icons/cluddy-attention.png',import.meta.url).href;}}catch{}
 const ready=()=>!!(enabled&&asset?.complete&&asset.naturalWidth>0);
 function restore(surface,text){
  const previous=mounted.get(surface);
  if(!previous)return;
  mounted.delete(surface);
  previous.content.remove();
  previous.close?.remove();
  surface.classList.remove('attention-notice');
  text.hidden=false;
 }
 function paint(surface,text,notice,dismiss){
  const detail=authorizationDetails(notice?.authorization,notice?.text);
  const previous=mounted.get(surface);
  if(previous&&detail&&previous.body===detail.body&&previous.key===notice.key&&ready())return true;
  restore(surface,text);
  if(!detail||!ready())return false;
  let content,close;
  try{
   const node=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;};
   content=node('div','attention-content');
   const mascot=node('div','attention-mascot');mascot.setAttribute('aria-hidden','true');
   const art=node('div','attention-art');mascot.append(art);
   for(const cls of ['attention-cloud-body','attention-question-mark']){
    const img=node('img',cls);img.alt='';img.width=76;img.height=80;
    img.addEventListener('error',()=>{if(mounted.get(surface)?.content===content)restore(surface,text);},{once:true});
    img.src=asset.src;art.append(img);
   }
   const copy=node('div','attention-copy');copy.append(node('h2','attention-title',detail.title),node('p','attention-body',detail.body));
   content.append(mascot,copy);
   if(surface.id==='action-feedback'){
    close=node('button','attention-close','×');close.type='button';close.setAttribute('aria-label','Dismiss authorization notification');close.onclick=dismiss;
   }
   surface.classList.add('attention-notice');
   if(document.defaultView.getComputedStyle(surface).getPropertyValue('--attention-style-ready').trim()!=='1')throw Error('ATTENTION_STYLES_UNAVAILABLE');
   surface.prepend(content);if(close)surface.append(close);
   mounted.set(surface,{content,close,body:detail.body,key:notice.key});
   text.hidden=true;
   return true;
  }catch{content?.remove();close?.remove();mounted.delete(surface);surface.classList.remove('attention-notice');text.hidden=false;return false;}
 }
 return {ready,paint,restore};
}
