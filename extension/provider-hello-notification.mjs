// Optional presentation only. No provider calls, storage, or authentication authority.
export const providerHelloExpressions=Object.freeze({
 google:Object.freeze({name:'Google Drive',message:'Good to Go!',style:'sweet-meadow',art:'google-hello.webp',icon:'google-drive.png'}),
 dropbox:Object.freeze({name:'Dropbox',message:'Good to Go!',style:'blueberry',art:'dropbox-hello.webp',icon:'dropbox.png'}),
 onedrive:Object.freeze({name:'OneDrive',message:'Good to Go!',style:'twilight',art:'onedrive-hello.webp',icon:'onedrive.png'})
});
export function isVerifiedProviderHello(provider,status){
 return Object.hasOwn(providerHelloExpressions,provider)&&status?.provider===provider&&status.ready===true&&status.connected===true&&status.authorized===true&&status.reason==='READY';
}
export function createProviderHelloPresentation(document){
 const mounted=new WeakMap();
 function restore(surface,text){
  const body=mounted.get(surface);if(!body)return;
  mounted.delete(surface);body.remove();
  surface.classList.remove('attention-notice','provider-hello-notice');delete surface.dataset.helloStyle;text.hidden=false;
 }
 function paint(surface,text,provider,onFailure=()=>{}){
  restore(surface,text);
  if(!Object.hasOwn(providerHelloExpressions,provider))return false;
  const e=providerHelloExpressions[provider];
  const node=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;};
  const body=node('div','provider-hello-body'),art=node('img','provider-hello-art'),copy=node('div','provider-hello-copy'),title=node('h2','provider-hello-title',e.message),tag=node('div','provider-hello-tag'),icon=node('img','provider-hello-icon');
  art.alt=icon.alt='';art.width=art.height=96;icon.width=icon.height=24;
  for(const image of [art,icon]){
   image.addEventListener('load',()=>{if(mounted.get(surface)===body)image.classList.add('is-loaded');},{once:true});
   image.addEventListener('error',()=>{if(mounted.get(surface)===body)onFailure();},{once:true});
  }
  tag.append(icon,node('span','provider-hello-name',e.name));copy.append(title,tag);body.append(art,copy);
  surface.classList.add('attention-notice','provider-hello-notice');surface.dataset.helloStyle=e.style;surface.prepend(body);mounted.set(surface,body);text.hidden=true;
  art.src=new URL('./icons/'+e.art,import.meta.url).href;icon.src=new URL('./icons/'+e.icon,import.meta.url).href;
  return true;
 }
 return {paint,restore};
}
