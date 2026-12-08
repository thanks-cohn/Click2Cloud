import {notificationEligible} from '../aesthetic/visual-feedback.mjs';
const notificationId = 'redown-verified-save';
const channel = 'redown-console-save';
const pendingLimit=8;
const deliveryTimeoutMs=650;
const deliveryTimedOut=Symbol('delivery timed out');
const deliveryFailed=Symbol('delivery failed');
const providers = Object.freeze({cloudflare:'Cloudflare R2',google:'Google Drive',dropbox:'Dropbox',onedrive:'OneDrive',local:'Local'});

export function createClosedShelfSaveNotice({chrome, preferences, isClosed, observe: report = () => {}}) {
  const seen = new Set(), openedWhileSuppressed = new Map();
  let sequence = 0, pendingOffers=0, pendingDeliveries=0, overloadReported=false;
  const versions = {'verified-save':0,'storage-full':0};
  const windows = new Map();
  function observe(code) {
    try { void Promise.resolve(report(code)).catch(()=>{}); } catch {}
  }
  function overload() {
    if(!overloadReported){
      overloadReported=true;
      observe('CUSTOM_NOTICE_OVERLOAD');
    }
    return {state:'suppressed-overload'};
  }
  function clearStaleNative() {
    try { void Promise.resolve(chrome.notifications?.clear?.(notificationId)).catch(()=>{}); } catch {}
  }
  clearStaleNative();
  function queue(slot,event) {
    slot.updates = slot.updates.then(()=>deliver(event,slot)).then(event.settle,()=>{
      observe('CUSTOM_NOTICE_DELIVERY_FAILED');
      event.settle({state:'failed'});
    });
  }
  const openAllowed = () => preferences.value.notificationsWhileOpen !== false;
  const enabled = event => notificationEligible(preferences,event.type) && event.version === versions[event.type];
  const fitsOpenShelf = event => event.storageFull || event.openAllowed && openAllowed();

  async function eligible(event,slot) {
    if (!enabled(event) || windows.get(event.windowId)!==slot) return null;
    const closed = await isClosed(event.windowId);
    if (!enabled(event) || event.cancelled || windows.get(event.windowId)!==slot ||
        !event.storageFull && (openedWhileSuppressed.get(event.windowId) ?? 0) > event.sequence ||
        !closed && !fitsOpenShelf(event)) return null;
    return {closed};
  }
  function sendCustom(notice, message) {
    const payload = {channel,id:notice.event.id,token:notice.token,surface:notice.surface,
      windowId:notice.windowId,tabId:notice.tabId,...message};
    return notice.surface==='page'
      ? chrome.tabs.sendMessage(notice.tabId,payload,{frameId:0})
      : chrome.runtime.sendMessage(payload);
  }
  function stop(notice) {
    if (notice.stopped) return;
    notice.stopped=true;
    try{notice.port?.disconnect();}catch{}
    try { void Promise.resolve(sendCustom(notice,{stop:true})).catch(()=>{}); } catch {}
  }
  function clear(notice) {
    if (!notice || notice.slot.active !== notice) return;
    notice.slot.active = undefined;
    clearTimeout(notice.expiry);
    notice.released?.();
    // An unloading old renderer must never hold up the next verified save.
    stop(notice);
  }
  function suppress(notice) {
    if (!notice) return;
    notice.event.cancelled = true;
    if (notice === notice.slot.offer) stop(notice);
    clear(notice);
  }
  function shelfOpened(windowId) {
    if (openAllowed()) return;
    openedWhileSuppressed.set(windowId,++sequence);
    const slot = windows.get(windowId);
    if(!slot?.offer?.event.storageFull)suppress(slot?.offer);
    if(!slot?.active?.event.storageFull)suppress(slot?.active);
  }
  chrome.windows?.onRemoved?.addListener(windowId=>{
    const slot = windows.get(windowId);
    if (slot) {
      slot.next?.settle({state:'suppressed'});
      clearTimeout(slot.pending);
      suppress(slot.offer);
      suppress(slot.active);
      windows.delete(windowId);
    }
    openedWhileSuppressed.delete(windowId);
  });
  preferences.subscribe(() => {
    for(const type of Object.keys(versions))if(!notificationEligible(preferences,type))versions[type]++;
    if(!notificationEligible(preferences,'verified-save'))clearStaleNative();
    for(const [windowId,slot] of windows){
      if(slot.next&&!enabled(slot.next)){
        slot.next.settle({state:'suppressed'});
        clearTimeout(slot.pending);
        slot.next=slot.pending=undefined;
      }
      if(slot.offer&&!enabled(slot.offer.event))suppress(slot.offer);
      if(slot.active&&!enabled(slot.active.event))suppress(slot.active);
      if(!openAllowed()&&(slot.offer?.surface==='shelf'||slot.active?.surface==='shelf'))shelfOpened(windowId);
    }
  });

  function addressed(notice,message,sender){
    if(!notice||notice.token!==message.token)return false;
    return notice.surface==='page'
      ? sender.tab?.id===notice.tabId&&sender.tab?.windowId===notice.windowId&&sender.frameId===0
      : sender.url===chrome.runtime.getURL('extension/app.html')&&
        (notice.surface==='app'?sender.tab?.id===notice.tabId:!sender.tab);
  }
  // Claim precedes rendering. A late reply from a renderer that already
  // claimed delivery cannot cause a second notice on another surface.
  chrome.runtime.onMessage?.addListener((message,sender,respond)=>{
    if(sender.id!==chrome.runtime.id||message?.channel!==channel)return;
    const slot=windows.get(message.windowId??sender.tab?.windowId);
    if(message.dismiss===true){
      const shown=slot?.active??slot?.offer;
      if(addressed(shown,message,sender)){
        shown.dismissed=true;
        clear(shown);
      }
      return;
    }
    if(message.claim!==true)return;
    const candidate=slot?.offer;
    if(!addressed(candidate,message,sender)||candidate.claimed!==(message.confirm===true)||candidate.confirmed){
      respond(false);
      return;
    }
    // Re-read the committed key just before the final render claim. Browser
    // change events can lag the write and a failed read cannot authorize paint.
    const confirm=message.confirm===true;
    const grant=()=>{
      const accepted = slot?.offer===candidate&&!candidate.confirmed&&candidate.claimed===confirm&&
        enabled(candidate.event)&&!candidate.event.cancelled&&!candidate.stopped&&
        (candidate.surface!=='shelf'||fitsOpenShelf(candidate.event))&&Date.now()<candidate.deliverBy;
      if(accepted){candidate.claimed=true;candidate.confirmed=confirm;}
      respond(accepted);
    };
    if(!confirm){grant();return;}
    void preferences.read().then(grant,()=>respond(false));
    return true;
  });
  chrome.runtime.onConnect?.addListener(port=>{
    if(!port.name?.startsWith(channel+':'))return;
    const token=port.name.slice(channel.length+1);
    const sender=port.sender;
    const slot=windows.get(sender?.tab?.windowId??Number(token.split(':',1)[0]));
    const candidate=[slot?.offer,slot?.active].find(notice=>notice?.token===token);
    if(sender?.id!==chrome.runtime.id||!candidate?.confirmed||candidate.stopped||
       candidate.port||!addressed(candidate,{token},sender)){
      port.disconnect();return;
    }
    candidate.port=port;
    port.onDisconnect.addListener(()=>{
      if(candidate.port===port){candidate.port=undefined;clear(candidate);}
    });
  });

  async function custom(event, slot, surface) {
    if(pendingDeliveries>=pendingLimit)return overload();
    const notice = {event,slot,surface,tabId:event.tabId,windowId:event.windowId,token:event.windowId+':'+crypto.randomUUID(),claimed:false,deliverBy:Date.now()+deliveryTimeoutMs};
    slot.offer = notice;
    pendingDeliveries++;
    let timer,result;
    try {
      const delivery=Promise.resolve().then(()=>sendCustom(notice,{provider:event.provider,deliverBy:notice.deliverBy,
        position:preferences.value.notificationPosition, size:preferences.value.notificationSize,
        hover:preferences.value.notificationHover, style:preferences.value.notificationStyle,
        ...(event.storageFull?{storageFull:true}:{}), ...(event.uploadBatch?{uploadBatch:true}:{})})).catch(error=>{
          // An absent extension tab is normal surface discovery on closed Shelf.
          return /receiving end does not exist/i.test(error?.message??'')?undefined:deliveryFailed;
        }).finally(()=>{pendingDeliveries--;});
      result=await Promise.race([delivery,new Promise(resolve=>{timer=setTimeout(()=>resolve(deliveryTimedOut),deliveryTimeoutMs);})]);
      if(!enabled(event)||event.cancelled||windows.get(event.windowId)!==slot){
        stop(notice);
        return {state:'suppressed'};
      }
      if (result==='duplicate') return {state:'duplicate'};
      if (!notice.dismissed&&result!==true){
        if(!notice.claimed&&(result===false||result===undefined))return null;
        if(result!==deliveryTimedOut||!notice.claimed){
          stop(notice);
          observe('CUSTOM_NOTICE_DELIVERY_FAILED');
          return {state:'failed'};
        }
      }
      if (!await eligible(event,slot)||!enabled(event)||event.cancelled) {
        stop(notice);
        return {state:'suppressed'};
      }
    } finally {
      clearTimeout(timer);
      if (slot.offer===notice) slot.offer=undefined;
    }
    if(notice.dismissed){
      observe('CUSTOM_NOTICE_RENDERED');
      return {state:'rendered',surface,observedAt:Date.now()};
    }
    clear(slot.active);
    slot.active = notice;
    notice.release = new Promise(resolve=>{notice.released=resolve;});
    notice.expiry = setTimeout(()=>clear(notice),10000);
    observe(result===true?'CUSTOM_NOTICE_RENDERED':'CUSTOM_NOTICE_ACK_UNCONFIRMED');
    return {state:result===true?'rendered':'ack-unconfirmed',surface,observedAt:Date.now()};
  }

  async function deliver(event,slot) {
    if (!enabled(event) || event.cancelled || windows.get(event.windowId)!==slot) return {state:'suppressed'};

    const attempted = new Set();
    let state;
    if(event.distinct)await slot.active?.release;
    while ((state = await eligible(event,slot))) {
      const extensionSurface = state.closed?'app':'shelf';
      const surface = chrome.runtime.sendMessage&&!attempted.has(extensionSurface)
        ? extensionSurface
        : state.closed&&Number.isInteger(event.tabId)&&chrome.tabs.sendMessage&&!attempted.has('page')?'page':null;
      if (!surface) break;
      attempted.add(surface);
      const outcome=await custom(event,slot,surface);
      if(outcome)return outcome;
    }
    if (state) observe('CUSTOM_NOTICE_SURFACE_UNAVAILABLE');
    return {state:state?'surface-unavailable':'suppressed'};
  }

  async function locate(event, origin) {
    if(Number.isInteger(origin?.tabId)&&Number.isInteger(origin?.windowId)){
      const source=await chrome.tabs.get(origin.tabId).catch(()=>null);
      if(source?.windowId!==origin.windowId)return event.settle({state:'surface-unavailable'});
    }
    if(!enabled(event))return event.settle({state:'suppressed'});
    const query=Number.isInteger(origin?.windowId)?{active:true,windowId:origin.windowId}:{active:true,lastFocusedWindow:true};
    const tab=(await chrome.tabs?.query?.(query))?.[0];
    if (!Number.isInteger(tab?.windowId) || Number.isInteger(origin?.windowId)&&tab.windowId!==origin.windowId) {
      observe('CUSTOM_NOTICE_SURFACE_UNAVAILABLE');
      return event.settle({state:'surface-unavailable'});
    }
    if (!enabled(event)) return event.settle({state:'suppressed'});
    event.tabId=tab.id;
    event.windowId=tab.windowId;
    const slot=windows.get(tab.windowId)??{updates:Promise.resolve()};
    windows.set(tab.windowId,slot);
    if(event.distinct)return queue(slot,event);
    if(event.sequence<(slot.sequence??0))return event.settle({state:'coalesced'});
    slot.sequence=event.sequence;
    slot.next?.settle({state:'coalesced'});
    slot.next=event;
    if(slot.pending)return;
    slot.pending=setTimeout(()=>{
      const queued=slot.next;
      slot.next=slot.pending=undefined;
      queue(slot,queued);
    },140);
  }

  /**
   * @param {{type:'verified-save'|'storage-full', provider:keyof typeof providers,
   *   id:string, distinct?:boolean, uploadBatch?:boolean, origin?:{tabId?:number,windowId?:number}}} input
   */
  function offer(input) {
    const {type,provider,id,distinct=false,origin,uploadBatch=false}=input??{};
    if(!Object.hasOwn(versions,type)||!Object.hasOwn(providers,provider)||typeof id!=='string'||!id)
      return {state:'invalid'};
    if(seen.has(id))return {state:'duplicate'};
    seen.add(id);
    if(seen.size>128)seen.delete(seen.values().next().value);
    if(!notificationEligible(preferences,type))return {state:'suppressed'};
    if(pendingOffers>=pendingLimit)return overload();
    if(pendingDeliveries<pendingLimit)overloadReported=false;
    pendingOffers++;
    const {promise:completion,resolve}=Promise.withResolvers();
    const event={type,provider,id,version:versions[type],openAllowed:openAllowed(),sequence:++sequence,
      distinct,uploadBatch:uploadBatch===true&&type==='verified-save',storageFull:type==='storage-full',settle(outcome){pendingOffers--;resolve(outcome);}};
    void locate(event,origin).catch(()=>{
      observe('CUSTOM_NOTICE_DELIVERY_FAILED');
      event.settle({state:'failed'});
    });
    return {state:'admitted',completion};
  }
  function completion(input){
    const result=offer(input);
    return result.completion??Promise.resolve(result);
  }
  return {offer,
    saved(provider,id,origin){offer({type:'verified-save',provider,id,origin});},
    savedBatch(id,origin){return completion({type:'verified-save',provider:'cloudflare',id:'cloudflare-upload:'+id,distinct:true,uploadBatch:true,origin});},
    storageFull(provider,id,origin){return completion({type:'storage-full',provider,id:'storage-full:'+id,distinct:true,origin});},
    shelfOpened};
}

// One native diagnostic occurrence can be in flight. The fixed Chrome ID owns visible replacement.
export function createInitializationNotice({chrome,preferences,observe=()=>{}}){
  const id='cloudflare-initialization';
  let version=0,pending=false;
  const permitted=()=>notificationEligible(preferences,'initialization-paused');
  function clear(){
    try {void Promise.resolve(chrome.notifications?.clear?.(id)).catch(()=>{});}catch{}
  }
  clear();
  preferences.subscribe(()=>{
    if(permitted())return;
    version++;
    clear();
  });
  function show(title,message){
    if(!permitted())return {state:'suppressed'};
    if(pending||!chrome.notifications?.create)return {state:pending?'suppressed-overload':'surface-unavailable'};
    pending=true;
    const ticket=version;
    void Promise.resolve().then(()=>{
      return preferences.read().then(()=>{if(ticket===version&&permitted())return chrome.notifications.create(id,{type:'basic',
        iconUrl:chrome.runtime.getURL('extension/icons/redown-success-48.png'),title,message});});
    }).catch(()=>observe('CUSTOM_NOTICE_DELIVERY_FAILED')).finally(()=>{
      pending=false;
      if(ticket!==version)clear();
    }).catch(()=>{});
    return {state:'admitted'};
  }
  return {show};
}
