// Read-only projection of currently executing, authorized setup work.
export const preparationNoticeChannel='redown-preparation-notice';
export function createPreparationNotice({chrome,isClosed,allowed,confirmAllowed=allowed}){
 const operations=new Map();
 const appURL=chrome.runtime.getURL('extension/app.html');
 let lastPage;
 let serial=0,looking=false;
 const post=(promise)=>{try{void Promise.resolve(promise()).catch(()=>{});}catch{}};
 const activeTab=async()=>(await chrome.tabs.query({active:true,lastFocusedWindow:true}))[0];
 function repaint(){
  serial++;
  const message={channel:preparationNoticeChannel,refresh:true};
  if(!operations.size){
   const clear={...message,clear:true};
   if(Number.isInteger(lastPage))post(()=>chrome.tabs.sendMessage(lastPage,clear,{frameId:0}));
   lastPage=undefined;
   post(()=>chrome.runtime.sendMessage(clear));
   return;
  }
  if(looking)return;
  looking=true;
  const ticket=serial;
  post(async()=>{
   try{
    const tab=await activeTab();
    if(ticket!==serial)return;
    const next=tab?.id;
    if(Number.isInteger(lastPage)&&lastPage!==next)post(()=>chrome.tabs.sendMessage(lastPage,{...message,clear:true},{frameId:0}));
    lastPage=next;
    if(Number.isInteger(next))post(()=>chrome.tabs.sendMessage(next,message,{frameId:0}));
    post(()=>chrome.runtime.sendMessage(message));
   }finally{
    looking=false;
    if(ticket!==serial&&operations.size)repaint();
   }
  });
 }
 function begin(scope){
  if(!allowed()||operations.size>=8)return ()=>{};
  const token=crypto.randomUUID();
  operations.set(token,scope);
  repaint();
  return ()=>{if(operations.delete(token))repaint();};
 }
 async function snapshot(sender,windowId){
  if(sender.id!==chrome.runtime.id||!allowed()||!operations.size)return null;
  const ticket=serial,app=sender.url===appURL;
  const tab=await activeTab();
  if(!tab||!Number.isInteger(tab.windowId))return null;
  const closed=await isClosed(tab.windowId);
  if(app&&sender.tab?.id!==undefined){
   if(!closed||sender.tab.id!==tab.id)return null;
  }else if(app){
   if(closed||windowId!==tab.windowId)return null;
  }else if(!closed||sender.frameId!==0||sender.tab?.id!==tab.id||!/^https?:\/\//i.test(sender.url??''))return null;
  if(ticket!==serial||!allowed()||!await confirmAllowed()||ticket!==serial||!allowed())return null;
  const entry=[...operations].find(([,scope])=>scope.windowId==null||scope.windowId===tab.windowId);
  return entry?.[0]??null;
 }
 function clear(){if(operations.size){operations.clear();repaint();}}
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
