import {screenshotPreference,screenshotCommands} from '../../src/screenshot/rules.mjs';
import {screenshotConnectionKeys,screenshotProviderLabel} from '../../src/screenshot/connections.mjs';
import {chromeCommandBindings,openChromeShortcuts} from '../../src/chrome/command-bindings.mjs';
import {showConfirmation} from './confirmation.mjs';

export function mountScreenshotIntroduction({chrome,feedback}){
 const document=globalThis.document;
 const host=document.createElement('div');
 host.className='cluddy-notice';
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./notice.css',import.meta.url).href;
 document.head.append(css);
 document.body.append(host);
 const modal=document.createElement('dialog');
 modal.className='notice invite';modal.setAttribute('aria-labelledby','cluddy-title');modal.setAttribute('aria-describedby','cluddy-copy');
 modal.innerHTML=`<button type="button" class="close" aria-label="Dismiss invitation">×</button>
 <img alt="" width="142" height="104"><h2 id="cluddy-title"></h2><p id="cluddy-copy"></p>
 <div class="actions"><button type="button" data-no autofocus>No</button><button type="button" class="yes">Yes</button></div>`;
 modal.querySelector('img').src=new URL('./cloudy-chibi.png',import.meta.url).href;
 host.append(modal);
 const priority=new Set();
 let pending,confirmation,busy=false,failed=false,generation=0,expiry,liveUntil=0,wake;
 const send=async(action,fields)=>{
  const response=await chrome.runtime.sendMessage({channel:'redown-screenshot-intro',action,...fields});
  if(!response?.ok)throw Object.assign(Error(),{code:response?.code});
  return response.data;
 };
 const blocked=()=>document.hidden||priority.size||Date.now()<liveUntil||
  [...document.querySelectorAll('dialog[open]')].some(dialog=>dialog!==modal);
 function close(release){
  clearTimeout(expiry);
  if(release&&pending)void send('release').catch(()=>{});
  pending=undefined;
  if(modal.open)modal.close();
 }
 function refresh(){void reconcile();}
 async function reconcile(){
  const ticket=++generation;
  if(blocked()){
   close(!busy);confirmation?.();return;
  }
  if(failed||busy||confirmation)return;
  if(!document.hasFocus())return;
  try{
   const next=await send('present');
   if(ticket!==generation||failed||busy||blocked())return;
   if(!next){close(false);return;}
   if(pending?.id===next.id&&modal.open)return;
   close(false);pending=next;
   modal.querySelector('h2').textContent='Switch to '+next.label+'?';
   modal.querySelector('#cluddy-copy').textContent='Save future screenshots directly to '+next.label+(next.accountLabel?' ('+next.accountLabel+')':'')+
    '? Current destination: '+(screenshotProviderLabel(next.from)??'Local')+'. Yes is optional.';
   modal.showModal();
   expiry=setTimeout(()=>void decide('dismiss'),55000);
   document.dispatchEvent(new Event('redown-live-operation-notice'));
  }catch{
   failed=true;close(true);void send('fault').catch(()=>{});
  }
 }
 async function decide(decision){
  if(!pending||busy)return;
  busy=true;
  const {id,revision}=pending;
  for(const button of modal.querySelectorAll('button'))button.disabled=true;
  try{
   const {accepted}=await send('decide',{id,revision,decision});
   close(false);
   if(accepted&&!blocked()){
    const commands=await chromeCommandBindings(chrome).catch(()=>new Map());
    const bindings=screenshotCommands.map(id=>commands.get(id)).filter(Boolean);
    if(!blocked()&&!failed)confirmation=showConfirmation(host,{
     provider:screenshotProviderLabel(accepted.provider),local:accepted.from==='local',bindings,
     openShortcuts:()=>void openChromeShortcuts(chrome),
     onClose(){confirmation=undefined;refresh();}
    });
   }
  }catch(error){
   close(false);
   if(!['SCREENSHOT_INVITATION_STALE','SCREENSHOT_DESTINATION_UNAVAILABLE','SCOPE_UNAUTHORIZED'].includes(error.code))failed=true;
   const message=error.code==='SCREENSHOT_COMMIT_UNCONFIRMED'?'Could not verify the screenshot destination. Check the saved default in Screenshots.':
    failed?'The invitation could not be saved. You can choose a destination in Screenshots.':
     'The invitation is no longer available. Your previous choice was kept.';
   feedback(message,{attention:true});
  }finally{
   busy=false;
   for(const button of modal.querySelectorAll('button'))button.disabled=false;
   refresh();
  }
 }
 for(const [selector,decision] of [['.yes','yes'],['[data-no]','no'],['.close','dismiss']])
  modal.querySelector(selector).onclick=event=>{if(event.isTrusted)void decide(decision);};
 modal.addEventListener('cancel',event=>{event.preventDefault();if(event.isTrusted)void decide('dismiss');});
 document.addEventListener('redown-priority-notice',event=>{
  const source=event.detail?.source??'custom-notice';
  if(event.detail===true||event.detail?.active)priority.add(source);
  else priority.delete(source);
  refresh();
 });
 document.addEventListener('redown-live-success',()=>{
  liveUntil=Date.now()+5500;clearTimeout(wake);wake=setTimeout(refresh,5500);refresh();
 });
 document.addEventListener('redown-check-notification-preview',event=>{if(modal.open||confirmation)event.preventDefault();});
 document.addEventListener('visibilitychange',refresh);
 window.addEventListener('focus',refresh);
 window.addEventListener('pagehide',()=>{close(true);confirmation?.();clearTimeout(wake);});
 new MutationObserver(records=>{if(records.some(record=>record.target!==modal))refresh();})
  .observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 chrome.storage.onChanged?.addListener((changes,area)=>{
  if(area==='local'&&[screenshotPreference,...screenshotConnectionKeys,'redownScreenshotFreshV1'].some(key=>changes[key]))refresh();
 });
 chrome.runtime.onMessage.addListener(message=>{
  if(['redown-screenshot-intro-changed','cloudflare-initialization-result','redown-basic-status','connection-changed'].includes(message?.channel))refresh();
 });
 css.onload=refresh;
 css.onerror=()=>{failed=true;close(true);};
}
