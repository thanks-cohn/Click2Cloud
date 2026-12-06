import {notificationAllowed} from '../aesthetic/visual-feedback.mjs';
// Read-only projection of currently executing, authorized setup work.
export const preparationNoticeChannel='redown-preparation-notice';
export function createPreparationNotice({chrome,isClosed,preferences}){
 const operations=new Map();
 const allowed=()=>notificationAllowed(preferences);
 const appURL=chrome.runtime.getURL('extension/app.html');
 let lastPage;
 let serial=0;
 const post=(promise)=>{try{void Promise.resolve(promise()).catch(()=>{});}catch{}};
 const activeTab=async()=>(await chrome.tabs.query({active:true,lastFocusedWindow:true}))[0];
 function repaint(){
  const ticket=++serial;
  post(async()=>{
   const tab=operations.size?await activeTab():null;
   if(ticket!==serial)return;
   const next=tab?.id;
   const message={channel:preparationNoticeChannel,refresh:true};
   if(Number.isInteger(lastPage)&&lastPage!==next)post(()=>chrome.tabs.sendMessage(lastPage,message,{frameId:0}));
   lastPage=next;
   if(Number.isInteger(next))post(()=>chrome.tabs.sendMessage(next,message,{frameId:0}));
   post(()=>chrome.runtime.sendMessage(message));
  });
 }
 function begin(scope){
  if(!allowed())return ()=>{};
  const token=crypto.randomUUID();
  operations.set(token,scope);
  repaint();
  return ()=>{if(operations.delete(token))repaint();};
 }
 async function snapshot(sender,windowId){
  if(sender.id!==chrome.runtime.id||!allowed()||!operations.size)return null;
  const app=sender.url===appURL;
  const tab=await activeTab();
  if(!tab||!Number.isInteger(tab.windowId))return null;
  const closed=await isClosed(tab.windowId);
  if(app&&sender.tab?.id!==undefined){
   if(!closed||sender.tab.id!==tab.id)return null;
  }else if(app){
   if(closed||windowId!==tab.windowId)return null;
  }else if(!closed||sender.frameId!==0||sender.tab?.id!==tab.id||!/^https?:\/\//i.test(sender.url??''))return null;
  if(!allowed())return null;
  const entry=[...operations].find(([,scope])=>scope.windowId==null||scope.windowId===tab.windowId);
  return entry?.[0]??null;
 }
 function clear(){if(operations.size){operations.clear();repaint();}}
 preferences.subscribe(()=>{if(!allowed())clear();});
 chrome.tabs?.onActivated?.addListener(()=>{if(operations.size)repaint();});
 chrome.tabs?.onUpdated?.addListener((id,change)=>{if(operations.size&&(change.status==='complete'||change.url))repaint();});
 chrome.windows?.onFocusChanged?.addListener(()=>{if(operations.size)repaint();});
 chrome.runtime.onConnect?.addListener(port=>{
  if(!port.name?.startsWith(preparationNoticeChannel+':'))return;
  const token=port.name.slice(preparationNoticeChannel.length+1);
  // The port provides a worker-disconnect signal, never access to setup data.
  if(!operations.has(token))port.disconnect();
 });
 return {begin,snapshot,repaint,clear};
}
