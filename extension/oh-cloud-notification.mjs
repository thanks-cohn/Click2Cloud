// Ani-lab Revision 6 (db6604d3f25bb053f09b54792bd0ce8157cae44d). Presentation only; the Shelf owns authentication and dismissal.
export function createOhCloudPresentation(document){
 const mounted=new WeakMap();
 function restore(surface,text){
  const content=mounted.get(surface);
  if(!content)return;
  content.remove();mounted.delete(surface);
  surface.classList.remove('attention-notice','oh-cloud-notice');
  text.hidden=false;
 }
 function paint(surface,text,reconnect){
  restore(surface,text);
  const node=(tag,cls,value)=>{const el=document.createElement(tag);el.className=cls;if(value!==undefined)el.textContent=value;return el;};
  const content=node('div','oh-cloud-body');
  const art=node('div','oh-cloud-art');
  const image=node('img','oh-cloud-mascot');image.alt='';image.width=180;image.height=132;
  image.addEventListener('error',()=>{image.hidden=true;},{once:true});
  image.src=new URL('./icons/cloud-mascot-connection-lost.png',import.meta.url).href;
  art.append(image);
  const copy=node('div','oh-cloud-copy');
  const title=node('h2','oh-cloud-headline');title.setAttribute('aria-label','What in Cloudnation?!');
  let index=0;
  for(const word of ['What','in','Cloudnation?!']){
   const group=node('span','oh-cloud-word');group.setAttribute('aria-hidden','true');
   if(index)title.append(document.createTextNode(' '));
   for(const letter of word){
    const glyph=node('span','oh-cloud-letter',letter);glyph.dataset.letter=letter;glyph.style.setProperty('--i',String(index++));group.append(glyph);
   }
   title.append(group);
  }
  const sub=node('p','oh-cloud-sub','Connection interrupted.');sub.append(document.createElement('br'),document.createTextNode('Your saved locations are safe.'));
  const button=node('button','oh-cloud-reconnect','RECONNECT');button.type='button';
  button.addEventListener('click',reconnect,{once:true});
  copy.append(title,sub,button);content.append(art,copy);
  surface.classList.add('attention-notice','oh-cloud-notice');
  surface.prepend(content);mounted.set(surface,content);text.hidden=true;
  return true;
 }
 return {paint,restore};
}
