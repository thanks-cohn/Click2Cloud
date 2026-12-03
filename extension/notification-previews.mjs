import {renderWelcome} from './welcome-notification.mjs';
import {renderStorageFull} from './storage-full-notification.mjs';
let dispose;
export function mountNotificationPreviews(parent,preference,successSettings,feedback){
 const section=document.createElement('section');
 section.className='card';
 section.innerHTML='<h2>Notifications</h2><p class="muted">Preview the notification animations. These are samples only and do not perform any saves or change your settings.</p>'+[['welcome','Welcome!'],['success-classic','Success! · Classic R'],['success-cloud','Success! · Cloud Celebration'],['storage-full','Storage Full!']].map(([id,label])=>'<div class="settings-row"><span>'+label+'</span><button type="button" data-preview="'+id+'">Preview</button></div>').join('');
 for(const button of section.querySelectorAll('[data-preview]'))button.onclick=()=>{
  dispose?.();dispose=undefined;
  if(button.dataset.preview.startsWith('success-')){
   const p=preference.value;
   const detail={provider:'google',style:button.dataset.preview==='success-cloud'?'cloud':'classic',position:p.notificationPosition,size:p.notificationSize,hover:p.notificationHover};
   document.dispatchEvent(new CustomEvent('redown-preview-success',{detail}));
   if(typeof detail.dispose==='function')dispose=detail.dispose;
  }else{
   const host=button.dataset.preview==='welcome'?renderWelcome():renderStorageFull();
   dispose=()=>host.remove();
  }
 };
 if(successSettings)section.insertBefore(successSettings,section.querySelector('.settings-row'));
 if(feedback)section.append(feedback);
 parent.after(section);
}
window.addEventListener('pagehide',()=>dispose?.());
