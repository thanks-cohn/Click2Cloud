import {mountCloudy} from '../src/explorer/loading-visuals/cloudy.mjs';
import {preparationNoticeChannel as channel} from '../src/chrome/preparation-notice.mjs';

export function mountPreparationReceiver({runtime=chrome.runtime,windowId=Promise.resolve(null),onFailure=()=>{}}={}){
 const doc=document;
 let job,generation=0,closed=false,reading=false,pending=false;
 const priority=new Set();
 function dispose(){
  const old=job;
  job=undefined;
  if(!old)return;
  old.visual.destroy();
  old.reduced.removeEventListener('change',old.motion);
  try{old.port?.disconnect();}catch{}
 }
 function reconcile(){
  const ticket=++generation;
  if(closed||doc.hidden||priority.size){pending=false;dispose();return;}
  if(reading){pending=true;return;}
  reading=true;
  void read(ticket).catch(()=>{onFailure();}).finally(()=>{
   reading=false;
   if(pending){pending=false;reconcile();}
  }).catch(()=>{});
 }
 async function read(ticket){
  const token=await Promise.resolve().then(async()=>runtime.sendMessage({channel,read:true,windowId:await windowId})).catch(()=>null);
  if(ticket!==generation||closed)return;
  const parent=doc.querySelector('dialog:modal')??doc.body??doc.documentElement;
  if(token&&job?.token===token&&job.visual.element?.parentElement===parent)return;
  dispose();
  if(!token)return;
  let candidate;
  const visual=mountCloudy(parent,{floating:true,immediate:true,label:'Preparing Worker',announce:true,onFailure:()=>{
   if(candidate&&job===candidate)dispose();
   onFailure();
  }});
  if(visual.element.hasAttribute('data-failed')){visual.destroy();return;}
  visual.element.dataset.preparing='';
  doc.dispatchEvent(new Event('redown-live-operation-notice'));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>visual.setReducedMotion(reduced.matches);
  candidate={token,visual,reduced,motion};
  job=candidate;
  reduced.addEventListener('change',motion);motion();visual.setPaused(false);
  if(job!==candidate)return;
  try{
   const port=candidate.port=runtime.connect({name:channel+':'+token});
   port.onDisconnect.addListener(()=>{if(job===candidate)dispose();});
  }catch{/* No port in browser fixtures. The scoped status event still disposes the notice. */}
 }
 function onMessage(message,sender){
  if(sender.id!==runtime.id||message?.channel!==channel||!message.refresh)return;
  if(message.clear){generation++;pending=false;dispose();}
  else reconcile();
 }
 function onPriority(event){
  const source=event.detail?.source??'custom-notice';
  const active=event.detail===true||event.detail?.active===true;
  if(active)priority.add(source);
  else priority.delete(source);
  void reconcile();
 }
 function blockPreview(event){if(job)event.preventDefault();}
 function close(){closed=true;generation++;pending=false;dispose();}
 doc.addEventListener('redown-priority-notice',onPriority);
 doc.addEventListener('redown-check-notification-preview',blockPreview);
 doc.addEventListener('visibilitychange',reconcile);
 doc.addEventListener('close',()=>{if(job)void reconcile();},true);
 doc.addEventListener('focusin',()=>{
  if(job&&doc.querySelector('dialog:modal')&&job.visual.element?.parentElement!==doc.querySelector('dialog:modal'))void reconcile();
 });
 runtime.onMessage.addListener(onMessage);
 window.addEventListener('pagehide',close);
 window.addEventListener('pageshow',()=>{closed=false;void reconcile();});
 void reconcile();
}
