import {renderWelcome} from './welcome-notification.mjs';
import {renderStorageFull} from './storage-full-notification.mjs';
let dispose;
export function mountNotificationPreviews(parent,preference){
 const section=document.createElement('section');
 section.className='card';
 section.innerHTML='<h2>Notifications</h2><p class="muted">Preview the notification animations. These are samples only and do not perform any saves or change your settings.</p>'+[['welcome','Welcome!'],['success','Success!'],['storage-full','Storage Full!']].map(([id,label])=>'<div class="settings-row"><span>'+label+'</span><button type="button" data-preview="'+id+'">Preview</button></div>').join('');
 for(const button of section.querySelectorAll('[data-preview]'))button.onclick=()=>{
  dispose?.();dispose=undefined;
  if(button.dataset.preview==='success'){
   const p=preference.value;
   const detail={provider:'google',position:p.notificationPosition,size:p.notificationSize,hover:p.notificationHover};
   document.dispatchEvent(new CustomEvent('redown-preview-success',{detail}));
   if(typeof detail.dispose==='function')dispose=detail.dispose;
  }else{
   const host=button.dataset.preview==='welcome'?renderWelcome():renderStorageFull();
   dispose=()=>host.remove();
  }
 };
 parent.after(section);
}
window.addEventListener('pagehide',()=>dispose?.());
