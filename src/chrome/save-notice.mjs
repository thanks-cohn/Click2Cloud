import {notificationAllowed} from '../aesthetic/visual-feedback.mjs';
const notificationId = 'redown-verified-save';
const channel = 'redown-console-save';
const providers = Object.freeze({cloudflare:'Cloudflare R2',google:'Google Drive',dropbox:'Dropbox',onedrive:'OneDrive',local:'Local'});

export function createClosedShelfSaveNotice({chrome, preferences, isClosed, observe: report = () => {}}) {
  const seen = new Set(), openedWhileSuppressed = new Map();
  let sequence = 0;
  const versions = {notifications:0,storageFull:0};
  const windows = new Map();
  function observe(code) {
    try { void Promise.resolve(report(code)).catch(()=>{}); } catch {}
  }
  function clearStaleNative() {
    try { void Promise.resolve(chrome.notifications?.clear?.(notificationId)).catch(()=>{}); } catch {}
  }
  clearStaleNative();
  function queue(slot, work) {
    slot.updates = slot.updates.then(work).catch(()=>observe('CUSTOM_NOTICE_DELIVERY_FAILED'));
  }
  const openAllowed = () => preferences.value.notificationsWhileOpen !== false;
  const enabled = event => notificationAllowed(preferences,event.category,event.fallback) && event.version === versions[event.category];
  const fitsOpenShelf = event => event.storageFull || event.openAllowed && openAllowed();

  async function eligible(event) {
    const closed = await isClosed(event.windowId);
    if (!enabled(event) || event.cancelled ||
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
  function clear(notice) {
    if (!notice || notice.slot.active !== notice) return;
    notice.slot.active = undefined;
    clearTimeout(notice.expiry);
    notice.released?.();
    // An unloading old renderer must never hold up the next verified save.
    void sendCustom(notice,{stop:true}).catch(()=>{});
  }
  function suppress(notice) {
    if (!notice) return;
    notice.event.cancelled = true;
    if (notice === notice.slot.offer) void sendCustom(notice,{stop:true}).catch(()=>{});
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
      if (slot.next) slot.next.cancelled = true;
      clearTimeout(slot.pending);
      suppress(slot.offer);
      suppress(slot.active);
      windows.delete(windowId);
    }
    openedWhileSuppressed.delete(windowId);
  });
  preferences.subscribe(() => {
    for(const category of Object.keys(versions))if(!notificationAllowed(preferences,category))versions[category]++;
    if(!notificationAllowed(preferences,'notifications'))clearStaleNative();
    for(const [windowId,slot] of windows){
      if(slot.next&&!enabled(slot.next)){
        slot.next.cancelled=true;
        clearTimeout(slot.pending);
        slot.next=slot.pending=undefined;
      }
      if(slot.offer&&!enabled(slot.offer.event))suppress(slot.offer);
      if(slot.active&&!enabled(slot.active.event))suppress(slot.active);
      if(!openAllowed())void isClosed(windowId).then(closed=>{
        if(!closed&&!openAllowed())shelfOpened(windowId);
      },()=>{});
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
    if(!addressed(candidate,message,sender)||candidate.claimed!==(message.confirm===true)){
      respond(false);
      return;
    }
    // The background chose the surface immediately before sending the offer.
    // Do not put a second Chrome context lookup on the renderer's claim path.
    // The console's Cloud-to-Classic artwork fallback still presents a verified Success.
    const diagnosticFallback = message.confirm===true&&message.fallback===true&&candidate.event.category!=='notifications';
    const accepted = (!diagnosticFallback||notificationAllowed(preferences,candidate.event.category,true)) && enabled(candidate.event) && !candidate.event.cancelled &&
      (candidate.surface!=='shelf'||fitsOpenShelf(candidate.event)) && Date.now()<candidate.deliverBy;
    if (accepted) {
      candidate.claimed = true;
      if(diagnosticFallback)candidate.event.fallback=true;
    }
    respond(accepted);
  });

  async function custom(event, surface) {
    const slot = windows.get(event.windowId);
    if(!slot)return null;
    const notice = {event,slot,surface,tabId:event.tabId,windowId:event.windowId,token:crypto.randomUUID(),claimed:false,deliverBy:Date.now()+650};
    slot.offer = notice;
    let timer, result;
    try {
      result = await Promise.race([
        sendCustom(notice,{id:event.id,provider:event.provider,deliverBy:notice.deliverBy,
          position:preferences.value.notificationPosition, size:preferences.value.notificationSize,
          hover:preferences.value.notificationHover, style:preferences.value.notificationStyle,
          ...(event.storageFull?{storageFull:true}:{})}).catch(()=>undefined),
        new Promise(resolve=>{timer=setTimeout(resolve,650);})
      ]);
    } finally {
      clearTimeout(timer);
      if (slot.offer===notice) slot.offer=undefined;
    }
    if(!notice.dismissed&&(result===false || !notice.claimed && result!==true)){
      event.fallback=false;
      return null;
    }
    if (!await eligible(event)) {
      void sendCustom(notice,{stop:true}).catch(()=>{});
      return {state:'suppressed'};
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

  async function deliver(event) {
    await preferences.ready;
    if (!enabled(event) || event.cancelled || !windows.has(event.windowId)) return {state:'suppressed'};

    const attempted = new Set();
    let state;
    if(event.distinct)await windows.get(event.windowId)?.active?.release;
    while ((state = await eligible(event))) {
      const extensionSurface = state.closed?'app':'shelf';
      const surface = event.id&&Number.isInteger(event.windowId)&&chrome.runtime.sendMessage&&!attempted.has(extensionSurface)
        ? extensionSurface
        : state.closed&&event.id&&Number.isInteger(event.tabId)&&chrome.tabs.sendMessage&&!attempted.has('page')?'page':null;
      if (!surface) break;
      attempted.add(surface);
      const outcome=await custom(event,surface);
      if(outcome)return outcome;
    }
    if (state) observe('CUSTOM_NOTICE_SURFACE_UNAVAILABLE');
    return {state:state?'surface-unavailable':'suppressed'};
  }

  function submit(provider,id,distinct,origin,storageFull=false) {
    if (!Object.hasOwn(providers,provider)||typeof id!=='string'||!id||seen.has(id))
      return Promise.resolve({state:'duplicate'});
    seen.add(id);
    if (seen.size>128) seen.delete(seen.values().next().value);
    const category=storageFull?'storageFull':'notifications';
    const event = {provider,id,category,version:versions[category],openAllowed:openAllowed(),sequence:++sequence,distinct,storageFull};
    if(preferences.confirmed&&!enabled(event))return Promise.resolve({state:'suppressed'});
    return (async()=>{
      if(Number.isInteger(origin?.tabId)&&Number.isInteger(origin?.windowId)){
        const source=await chrome.tabs.get(origin.tabId).catch(()=>null);
        if(source?.windowId!==origin.windowId)return {state:'surface-unavailable'};
      }
      const query=Number.isInteger(origin?.windowId)?{active:true,windowId:origin.windowId}:{active:true,lastFocusedWindow:true};
      const tab=(await chrome.tabs?.query?.(query))?.[0];
      if (!Number.isInteger(tab?.windowId)||Number.isInteger(origin?.windowId)&&tab.windowId!==origin.windowId) {
        observe('CUSTOM_NOTICE_SURFACE_UNAVAILABLE');
        return {state:'surface-unavailable'};
      }
      await preferences.ready;
      if (!enabled(event)) return {state:'suppressed'};
      event.tabId=tab.id;
      event.windowId=tab.windowId;
      const slot=windows.get(tab.windowId)??{updates:Promise.resolve()};
      windows.set(tab.windowId,slot);
      if(distinct){
        const work=slot.updates.then(()=>deliver(event));
        slot.updates=work.catch(()=>{});
        return work;
      }
      if(event.sequence<(slot.sequence??0))return;
      slot.sequence=event.sequence;
      slot.next=event;
      if(slot.pending)return;
      slot.pending=setTimeout(()=>{
        const queued=slot.next;
        slot.next=slot.pending=undefined;
        queue(slot,()=>deliver(queued));
      },140);
    })().catch(()=>{
      observe('CUSTOM_NOTICE_DELIVERY_FAILED');
      return {state:'failed'};
    });
  }
  return {saved(provider,id,origin){void submit(provider,id,false,origin);},
    savedBatch(id,origin){return submit('cloudflare','cloudflare-upload:'+id,true,origin);},
    storageFull(provider,id,origin){return submit(provider,'storage-full:'+id,true,origin,true);},shelfOpened};
}
