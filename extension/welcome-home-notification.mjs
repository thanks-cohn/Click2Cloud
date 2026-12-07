// Presentation only. Existing Shelf owns lifetime and preferences.
import quotesData from './welcome-home-quotes.json' with {type:'json'};
// Reuse the existing per-account onboarding marker. Unknown first-use state is not a returning greeting.
export function returningTrueRemoteGreeting(result,readSeen,firstWelcome=false){
 if(firstWelcome||result?.state!=='CONNECTED'||!Array.isArray(result.accounts)||!result.accounts.length)return false;
 try{return result.accounts.every(account=>typeof account?.id==='string'&&account.id.length>0&&!!readSeen(account.id));}
 catch{return false;}
}
export function createWelcomeHomePresentation(document,{quotes=quotesData?.quotes}={}){
 const mounted=new WeakMap();let previous;
 function nextQuote(){
  if(!Array.isArray(quotes))return;
  const choices=quotes.filter(quote=>typeof quote==='string'&&quote.trim()&&quote!==previous);
  previous=choices[Math.floor(Math.random()*choices.length)]??previous;
  return previous;
 }
 function restore(surface,text){const content=mounted.get(surface);if(!content)return;content.remove();mounted.delete(surface);surface.classList.remove('attention-notice','welcome-home-notice');text.hidden=false;}
 function paint(surface,text,quote,onFailure=()=>{}){restore(surface,text);const node=(tag,cls)=>{const el=document.createElement(tag);el.className=cls;return el;};const body=node('div','welcome-home-body'),image=node('img','welcome-home-mascot'),title=node('h2','welcome-home-headline');image.alt='';image.src=new URL('./icons/welcome-home-cluddy.png',import.meta.url).href;image.addEventListener('error',()=>{if(mounted.get(surface)===body)onFailure();},{once:true});title.setAttribute('aria-label',quote);let i=0;for(const word of quote.split(/\s+/)){const group=node('span','welcome-home-word');group.setAttribute('aria-hidden','true');for(const letter of word){const glyph=node('span','welcome-home-letter');glyph.textContent=letter;glyph.style.setProperty('--i',String(i++));group.append(glyph);}title.append(group);}if(quote.length>19)title.classList.add('welcome-home-long');body.append(image,title);surface.classList.add('attention-notice','welcome-home-notice');surface.prepend(body);mounted.set(surface,body);text.hidden=true;return true;}
 return {nextQuote,restore,paint};
}
