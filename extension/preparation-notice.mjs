import {mountCloudy} from '../src/explorer/loading-visuals/cloudy.mjs';
import {preparationNoticeChannel as channel} from '../src/chrome/preparation-notice.mjs';

export function mountPreparationReceiver({runtime=chrome.runtime,windowId=Promise.resolve(null)}={}){
 const doc=document;
 let job,generation=0,closed=false;
 const priority=new Set();
 function dispose(){
  const old=job;
  job=undefined;
  if(!old)return;
  old.visual.destroy();
  doc.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:{source:'worker-preparation',active:false}}));
  old.reduced.removeEventListener('change',old.motion);
  try{old.port?.disconnect();}catch{}
 }
 async function reconcile(){
  const ticket=++generation;
  if(closed||doc.hidden||priority.size){dispose();return;}
  const token=await Promise.resolve().then(async()=>runtime.sendMessage({channel,read:true,windowId:await windowId})).catch(()=>null);
  if(ticket!==generation||closed)return;
  const parent=doc.querySelector('dialog:modal')??doc.body??doc.documentElement;
  if(token&&job?.token===token&&job.visual.element?.parentElement===parent)return;
  dispose();
  if(!token)return;
  let visual;
  try{
   visual=mountCloudy(parent,{floating:true,immediate:true,label:'Preparing Worker',announce:true});
   visual.element.dataset.preparing='';
  }catch{
   const label=doc.createElement('div');
   label.className='preparing-worker-fallback';label.setAttribute('role','status');
   label.style.cssText='position:fixed;bottom:18px;right:18px;width:min(253px,calc(100vw - 36px));aspect-ratio:2/1;display:grid;place-items:end center;padding-bottom:6px;background:#000;color:#fff;z-index:2147482999;pointer-events:none;box-sizing:border-box';
   label.textContent='Loading...';
   label.setAttribute('aria-label','Preparing Worker');
   parent.append(label);
   visual={element:label,destroy:()=>label.remove(),setPaused(){},setReducedMotion(){}};
  }
  doc.dispatchEvent(new Event('redown-live-operation-notice'));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const motion=()=>visual.setReducedMotion(reduced.matches);
  const candidate={token,visual,reduced,motion};
  job=candidate;
  doc.dispatchEvent(new CustomEvent('redown-priority-notice',{detail:{source:'worker-preparation',active:true}}));
  reduced.addEventListener('change',motion);motion();visual.setPaused(false);
  try{
   const port=candidate.port=runtime.connect({name:channel+':'+token});
   port.onDisconnect.addListener(()=>{if(job===candidate)dispose();});
  }catch{/* No port in browser fixtures. The scoped status event still disposes the notice. */}
 }
 function onMessage(message,sender){
  if(sender.id===runtime.id&&message?.channel===channel&&message.refresh)void reconcile();
 }
 function onPriority(event){
  const source=event.detail?.source??'custom-notice';
  if(source==='worker-preparation')return;
  const active=event.detail===true||event.detail?.active===true;
  if(active)priority.add(source);
  else priority.delete(source);
  void reconcile();
 }
 function blockPreview(event){if(job)event.preventDefault();}
 function close(){closed=true;generation++;dispose();}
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
