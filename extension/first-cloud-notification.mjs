import {notificationEligible} from '../src/aesthetic/visual-feedback.mjs';
import {firstCloudKey,firstCloudLabels,pendingFirstCloud} from './first-cloud-state.mjs';

// Same Shelf feedback stack and approved theme surfaces; no timeout.
export function renderFirstCloud({provider='google',onDismiss=()=>{},onFailure=()=>{},document=globalThis.document,preview=false}={}){
 const label=firstCloudLabels[provider];
 if(!label)return null;
 const stack=document.getElementById('feedback-stack');
 if(!stack||preview&&stack.querySelector('[data-first-cloud-live]'))return null;
 const node=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;};
 const host=node('section','attention-notice first-cloud-notice');
 if(!preview)host.setAttribute('data-first-cloud-live','');
 else host.dataset.notificationSample='';
 host.setAttribute('aria-label','First cloud connected — screenshot shortcut tutorial');
 const content=node('div','attention-content');
 const art=node('div','first-cloud-art');art.setAttribute('aria-hidden','true');
 const image=node('img','first-cloud-mascot');image.alt='';
 image.src=new URL('./icons/cluddy-first-cloud.png',import.meta.url).href;
 image.addEventListener('error',()=>{if(host.isConnected){host.remove();onFailure();}},{once:true});art.append(image);
 const copy=node('div','attention-copy');
 const keys=node('div','first-cloud-keys');keys.setAttribute('aria-label','Alt plus Q');
 const plus=node('span','first-cloud-plus','+');plus.setAttribute('aria-hidden','true');
 keys.append(node('kbd','','Alt'),plus,node('kbd','','Q'));
 const body=node('p','attention-body');
 body.append(document.createTextNode(label+' connected! Press '),node('span','first-cloud-shortcut','Alt + Q'),document.createTextNode(' in Chrome to capture a screenshot.'));
 copy.append(node('h2','attention-title',preview?'Sample · Your First Cloud!':'Your First Cloud!'),body,keys);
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
export function mountFirstCloudTutorial({chrome=globalThis.chrome,document=globalThis.document,preferences}={}){
 let host,provider,revision=0,pending;
 async function dismiss(next){
  const saved=(await chrome.storage.local.get(firstCloudKey))[firstCloudKey];
  if(pendingFirstCloud(saved)===next)await chrome.storage.local.set({[firstCloudKey]:{state:'dismissed'}});
 }
 function sync(){
  const next=pendingFirstCloud(pending);
  const allowed=notificationEligible(preferences,'first-cloud');
  if(allowed&&next===provider&&host?.isConnected)return;
  host?.remove();host=undefined;provider=next;
  if(!next||!preferences.confirmed)return;
  if(!allowed){
   pending=undefined;
   void dismiss(next).catch(()=>{});
   return;
  }
  // A live tutorial supersedes a sample without dismissing or writing its state.
  document.querySelector('.first-cloud-notice:not([data-first-cloud-live])')?.remove();
  host=renderFirstCloud({provider:next,document,onDismiss:()=>dismiss(next),onFailure:()=>{
   pending=undefined;
   void dismiss(next).catch(()=>{});
  }});
 }
 const changed=(changes,area)=>{
  if(area==='local'&&Object.hasOwn(changes,firstCloudKey)){revision++;pending=changes[firstCloudKey].newValue;sync();}
 };
 chrome.storage.onChanged?.addListener(changed);
 const unsubscribe=preferences.subscribe(sync);
 const ticket=revision;
 void chrome.storage.local.get(firstCloudKey).then(saved=>{if(revision===ticket){pending=saved[firstCloudKey];sync();}}).catch(()=>{});
 return ()=>{revision++;unsubscribe();chrome.storage.onChanged?.removeListener(changed);host?.remove();};
}
