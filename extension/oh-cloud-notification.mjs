// Approved ani-lab donor f12cf418fae18306ceae380a4bab19b1e15084a5. Static CSS-only paths.
const drift=[["0","-17","-7","8.80","-0.00"],["10","13","7","9.35","-0.65"],["-15","-1","-7","9.90","-1.30"],["12","-10","7","10.45","-0.00"],["-3","17","-7","8.80","-0.65"],["-8","-14","7","9.35","-1.30"],["14","4","-7","9.90","-0.00"],["-13","8","7","10.45","-0.65"],["5","-16","-7","8.80","-1.30"],["6","16","7","9.35","-0.00"],["-14","-7","-7","9.90","-0.65"],["14","-5","7","10.45","-1.30"],["-8","15","-7","8.80","-0.00"],["-3","-17","7","9.35","-0.65"]];
const driftKeys=['--dx','--dy','--tilt','--drift-time','--drift-delay'];
const driftUnits=['px','px','deg','s','s'];
// Ani-lab Revision 6 (db6604d3f25bb053f09b54792bd0ce8157cae44d). Presentation only; the Shelf owns authentication and dismissal.
export function createOhCloudPresentation(document){
 const mounted=new WeakMap();
 function restore(surface,text){
  const content=mounted.get(surface);
  if(!content)return;
  content.remove();mounted.delete(surface);
  surface.classList.remove('attention-notice','oh-cloud-notice','where-did-you-go-notice','onedrive-disconnected-notice','google-drive-disconnected-notice','dropbox-disconnected-notice');
  text.hidden=false;
 }
 function paint(surface,text,reconnect,{sad=false,provider='cloudflare',onFailure=()=>{}}={}){
  restore(surface,text);
  const node=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;};
  if(provider==='google'){
   const content=node('div','oh-cloud-body google-drive-disconnected-body');
   const art=node('div','google-drive-disconnected-art');
   const image=node('img','google-drive-disconnected-mascot');image.alt='';image.width=128;image.height=128;
   // No grid, placeholder or broken-image flash while the packaged PNG loads.
   image.addEventListener('load',()=>{if(mounted.get(surface)===content)image.classList.add('is-loaded');},{once:true});
   image.addEventListener('error',()=>{if(mounted.get(surface)===content)onFailure();},{once:true});
   art.append(image);
   const copy=node('div','oh-cloud-copy');
   const title=node('h2','google-drive-disconnected-headline');
   title.append(node('span','google-drive-disconnected-provider','Google Drive'),node('span','google-drive-disconnected-sub','Disconnected'));
   const button=node('button','google-drive-disconnected-reconnect','Reconnect');button.type='button';
   button.addEventListener('click',reconnect,{once:true});
   copy.append(title,button);content.append(art,copy);
   surface.classList.add('attention-notice','google-drive-disconnected-notice');
   surface.prepend(content);mounted.set(surface,content);text.hidden=true;
   image.src=new URL('./icons/google-drive-disconnected.png',import.meta.url).href;
   return true;
  }
  if(provider==='dropbox'){
   const content=node('div','oh-cloud-body dropbox-disconnected-body');
   const art=node('div','dropbox-disconnected-art');
   const image=node('img','dropbox-disconnected-mascot');image.alt='';image.width=128;image.height=128;
   // No grid, placeholder or broken-image flash while the packaged PNG loads.
   image.addEventListener('load',()=>{if(mounted.get(surface)===content)image.classList.add('is-loaded');},{once:true});
   image.addEventListener('error',()=>{if(mounted.get(surface)===content)onFailure();},{once:true});
   art.append(image);
   const copy=node('div','oh-cloud-copy');
   const title=node('h2','dropbox-disconnected-headline');
   title.append(node('span','dropbox-disconnected-provider','Dropbox'),node('span','dropbox-disconnected-sub','Disconnected'));
   const button=node('button','dropbox-disconnected-reconnect','Reconnect');button.type='button';
   button.addEventListener('click',reconnect,{once:true});
   copy.append(title,button);content.append(art,copy);
   surface.classList.add('attention-notice','dropbox-disconnected-notice');
   surface.prepend(content);mounted.set(surface,content);text.hidden=true;
   image.src=new URL('./icons/dropbox-disconnected.png',import.meta.url).href;
   return true;
  }
  if(provider==='onedrive'){
   const content=node('div','oh-cloud-body onedrive-disconnected-body');
   const art=node('div','oh-cloud-art onedrive-drift-track');
   const image=node('img','onedrive-drift-mascot');image.alt='';image.width=128;image.height=117;
   image.addEventListener('error',()=>{if(mounted.get(surface)===content)onFailure();},{once:true});
   image.src=new URL('./icons/onedrive-drift-mascot.webp',import.meta.url).href;art.append(image);
   const copy=node('div','oh-cloud-copy');
   const title=node('h2','onedrive-disconnected-headline');
   title.append(node('span','onedrive-disconnected-provider','OneDrive'),node('span','onedrive-disconnected-sub','Disconnected'));
   const button=node('button','onedrive-disconnected-reconnect','Reconnect');button.type='button';
   button.addEventListener('click',reconnect,{once:true});
   copy.append(title,button);content.append(art,copy);
   surface.classList.add('attention-notice','onedrive-disconnected-notice');
   surface.prepend(content);mounted.set(surface,content);text.hidden=true;
   return true;
  }
  const content=node('div','oh-cloud-body');
  const art=node('div','oh-cloud-art');
  const image=node('img','oh-cloud-mascot');image.alt='';image.width=180;image.height=132;
  image.addEventListener('error',()=>{if(mounted.get(surface)===content)onFailure();},{once:true});
  image.src=new URL(sad?'./icons/cluddy-where-did-you-go.png':'./icons/cloud-mascot-connection-lost.png',import.meta.url).href;
  art.append(image);
  const copy=node('div','oh-cloud-copy');
  const title=node('h2','oh-cloud-headline');title.setAttribute('aria-label','What in Cloudnation?!');
  if(sad)title.setAttribute('aria-label','Where did you go?');
  let index=0;
  for(const word of (sad?['Where','did','you','go?']:['What','in','Cloudnation?!'])){
   const group=node('span','oh-cloud-word');group.setAttribute('aria-hidden','true');
   if(index)title.append(document.createTextNode(' '));
   for(const letter of word){
    const glyph=node('span','oh-cloud-letter',letter);glyph.dataset.letter=letter;glyph.style.setProperty('--i',String(index));
    if(sad){const values=drift[index];for(let j=0;j<driftKeys.length;j++)glyph.style.setProperty(driftKeys[j],values[j]+driftUnits[j]);}
    index++;group.append(glyph);
   }
   title.append(group);
  }
  const sub=node('p','oh-cloud-sub','Connection Interrupted');
  const button=node('button','oh-cloud-reconnect','RECONNECT');button.type='button';
  button.addEventListener('click',reconnect,{once:true});
  copy.append(title);if(!sad)copy.append(sub);copy.append(button);content.append(art,copy);
  surface.classList.add('attention-notice','oh-cloud-notice');if(sad)surface.classList.add('where-did-you-go-notice');
  surface.prepend(content);mounted.set(surface,content);text.hidden=true;
  return true;
 }
 return {paint,restore};
}
