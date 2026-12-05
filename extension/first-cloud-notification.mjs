import {firstCloudKey,firstCloudLabels,pendingFirstCloud} from './first-cloud-state.mjs';

// Same Shelf feedback stack and approved theme surfaces; no timeout.
export function renderFirstCloud({provider='google',onDismiss=()=>{},document=globalThis.document,preview=false}={}){
 const label=firstCloudLabels[provider];
 if(!label)return null;
 const stack=document.getElementById('feedback-stack');
 if(!stack||preview&&stack.querySelector('[data-first-cloud-live]'))return null;
 const node=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;};
 const host=node('section','attention-notice first-cloud-notice');
 if(!preview)host.setAttribute('data-first-cloud-live','');
 host.setAttribute('aria-label','First cloud connected — screenshot shortcut tutorial');
 const content=node('div','attention-content');
 const art=node('div','first-cloud-art');art.setAttribute('aria-hidden','true');
 const image=node('img','first-cloud-mascot');image.alt='';
 image.src=new URL('./icons/cluddy-first-cloud.png',import.meta.url).href;
 image.addEventListener('error',()=>{image.hidden=true;},{once:true});art.append(image);
 const copy=node('div','attention-copy');
 const keys=node('div','first-cloud-keys');keys.setAttribute('aria-label','Alt plus Q');
 const plus=node('span','first-cloud-plus','+');plus.setAttribute('aria-hidden','true');
 keys.append(node('kbd','','Alt'),plus,node('kbd','','Q'));
 const body=node('p','attention-body');
 body.append(document.createTextNode(label+' connected! Press '),node('span','first-cloud-shortcut','Alt + Q'),document.createTextNode(' in Chrome to capture a screenshot.'));
 copy.append(node('h2','attention-title','Your First Cloud!'),body,keys);
 content.append(art,copy);
 const close=node('button','first-cloud-close','×');close.type='button';close.setAttribute('aria-label','Dismiss first cloud tutorial');
 const error=node('p','first-cloud-error');error.hidden=true;error.setAttribute('role','status');copy.append(error);
 close.onclick=async()=>{
  if(close.disabled)return;close.disabled=true;
  try{await onDismiss();host.remove();}
  catch{error.textContent='Could not dismiss. Try again.';error.hidden=false;close.disabled=false;}
 };
 host.append(content,close);stack.prepend(host);
 return host;
}
export function mountFirstCloudTutorial({chrome=globalThis.chrome,document=globalThis.document}={}){
 let host,provider,revision=0;
 function sync(value){
  const next=pendingFirstCloud(value);
  if(next===provider&&host?.isConnected)return;
  host?.remove();host=undefined;provider=next;
  if(!next)return;
  // A live tutorial supersedes a sample without dismissing or writing its state.
  document.querySelector('.first-cloud-notice:not([data-first-cloud-live])')?.remove();
  host=renderFirstCloud({provider:next,document,onDismiss:async()=>{
   const saved=(await chrome.storage.local.get(firstCloudKey))[firstCloudKey];
   if(pendingFirstCloud(saved)===next)await chrome.storage.local.set({[firstCloudKey]:{state:'dismissed'}});
  }});
 }
 const changed=(changes,area)=>{
  if(area==='local'&&Object.hasOwn(changes,firstCloudKey)){revision++;sync(changes[firstCloudKey].newValue);}
 };
 chrome.storage.onChanged.addListener(changed);
 const ticket=revision;
 void chrome.storage.local.get(firstCloudKey).then(saved=>{if(revision===ticket)sync(saved[firstCloudKey]);}).catch(()=>{});
 return ()=>{revision++;chrome.storage.onChanged.removeListener(changed);host?.remove();};
}
// This module is imported by the existing Shelf Settings preview module.
if(typeof document!=='undefined'&&globalThis.chrome?.storage?.local&&document.getElementById('feedback-stack')){
 try{mountFirstCloudTutorial();}catch{}
}
