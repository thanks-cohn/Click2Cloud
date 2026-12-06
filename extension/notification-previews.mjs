import {renderWelcome} from './welcome-notification.mjs';
import {renderFirstCloud} from './first-cloud-notification.mjs';
import {renderStorageFull} from './storage-full-notification.mjs';
export function mountNotificationPreviews(parent,preference,successSettings,feedback,notifications){
 let dispose;
 function clearPreview(){
  dispose?.();
  dispose=undefined;
 }
 const section=document.createElement('section');
 section.className='card';
 section.innerHTML='<h2>Notifications</h2><p class="muted">Preview the notification animations. These are samples only and do not perform any saves or change your settings.</p>'+[['welcome','Welcome!'],['success-classic','Success! · Classic R'],['success-cloud','Success! · Cloud Celebration'],['storage-full','Storage Full!'],...(notifications?[['attention-google','Authorize to Save! · Google Drive'],['attention-onedrive','Authorize to Save! · OneDrive'],['attention-dropbox','Authorize to Save! · Dropbox'],['attention-cloudflare','Authorize to Save! · Cloudflare R2'],['still-open-dropbox','Still Open! · Dropbox'],['still-open-google','Still Open! · Google Drive'],['still-open-onedrive','Still Open! · OneDrive'],['screenshot-capture','Screenshot Captured!'],['first-cloud','Your First Cloud!']]:[])].map(([id,label])=>'<div class="settings-row"><span>'+label+'</span><button type="button" data-preview="'+id+'">Preview</button></div>').join('');
 for(const button of section.querySelectorAll('[data-preview]'))button.onclick=()=>{
  if(!document.dispatchEvent(new Event('redown-check-notification-preview',{cancelable:true})))return;
  clearPreview();
  if(button.dataset.preview==='first-cloud'){
   const host=renderFirstCloud({preview:true});dispose=()=>host?.remove();
  }else if(button.dataset.preview==='screenshot-capture'){
   dispose=notifications.preview('Screenshot captured. Uploading to 1 folder…',{capture:true});
  }else if(button.dataset.preview.startsWith('still-open-')){
   const provider=button.dataset.preview.slice('still-open-'.length);
   dispose=notifications.preview('Chrome still owns the previous sign-in window. Close the previous sign-in window, then press Connect again.',{footer:true,authorization:{provider,code:'AUTH_CONNECTING'}});
  }else if(button.dataset.preview.startsWith('attention-')){
   const provider=button.dataset.preview.slice('attention-'.length);
   dispose=notifications.preview('Authorization was cancelled or declined. Approve this provider, then retry the save.',{error:true,authorization:{provider,code:'AUTH_CANCELLED'}});
  }else if(button.dataset.preview.startsWith('success-')){
   const p=preference.value;
   const detail={provider:'google',style:button.dataset.preview==='success-cloud'?'cloud':'classic',position:p.notificationPosition,size:p.notificationSize,hover:p.notificationHover};
   document.dispatchEvent(new CustomEvent('redown-preview-success',{detail}));
   if(typeof detail.dispose==='function')dispose=detail.dispose;
  }else{
   const host=button.dataset.preview==='welcome'?renderWelcome({preview:true}):renderStorageFull();
   dispose=()=>host.remove();
  }
 };
 for(const fieldset of successSettings)section.insertBefore(fieldset,section.querySelector(':scope > .settings-row'));
 if(feedback)section.append(feedback);
 parent.after(section);
 document.addEventListener('redown-live-success',clearPreview);
 document.addEventListener('redown-live-operation-notice',clearPreview);
 window.addEventListener('pagehide',clearPreview);
 return ()=>{
  clearPreview();
  document.removeEventListener('redown-live-success',clearPreview);
  document.removeEventListener('redown-live-operation-notice',clearPreview);
  window.removeEventListener('pagehide',clearPreview);
 };
}
