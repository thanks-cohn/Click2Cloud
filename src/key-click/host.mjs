import {effectivePointer,pointerChannel,pointerError,pointerGestures,pointerStorageKey} from './bindings.mjs';
import {ordinaryPage,screenshotTargetKey} from '../screenshot/rules.mjs';
import {screenshotConnectionKeys} from '../screenshot/connections.mjs';
import {sourceFromClick} from '../../right2cloud-module/src/index.mjs';
import {publicSource} from '../basic/lib/source.js';

const freshnessMs = 4000;
const keys = new Set([pointerStorageKey,...screenshotConnectionKeys]);
const triggers = pointerGestures.map(item=>item.id);
const hex = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(JSON.stringify(value)))),byte=>byte.toString(16).padStart(2,'0')).join('');
const rejected = code => ({state:'blocked',code,admitted:false});
const codeOf = error => /^[A-Z][A-Z0-9_]{2,79}$/.test(error?.code??'')?error.code:'POINTER_REQUEST_FAILED';

export function createKeyClickHost({chrome,store,connections,trustedStorage,authorizeTarget,dispatch,clock=Date.now}) {
  const recent = new Map();
  let scheduled = false;
  function refresh() {
    if (scheduled) return;
    scheduled = true;
    void chrome.tabs.query({}).then(tabs => {
      for (const {id} of tabs) if (Number.isInteger(id))
        void chrome.tabs.sendMessage(id,{channel:pointerChannel,action:'refresh'},{frameId:0}).catch(()=>{});
    }).catch(()=>{}).finally(()=>{scheduled=false;});
  }
  chrome.storage.onChanged.addListener((changes,area) => {
    if (area==='local' && Object.keys(changes).some(key=>keys.has(key))) refresh();
  });
  chrome.permissions.onAdded.addListener(refresh);
  chrome.permissions.onRemoved.addListener(refresh);

  const hasAccess = url => chrome.permissions.contains({origins:[url.protocol+'//'+url.hostname+'/*']});
  async function documentFor(sender, active) {
    const tabId=sender?.tab?.id, page=ordinaryPage(sender?.url);
    if (sender?.id!==chrome.runtime.id || !Number.isInteger(tabId) || sender.frameId!==0 ||
        typeof sender.documentId!=='string' || !sender.documentId ||
        sender.documentLifecycle!=='active' || !page) pointerError('POINTER_SENDER_DENIED');
    const [frame,tab] = await Promise.all([chrome.webNavigation.getFrame({tabId,frameId:0}),chrome.tabs.get(tabId)]);
    if (frame?.documentId!==sender.documentId || frame.documentLifecycle!=='active' ||
        frame.errorOccurred || frame.url!==sender.url || tab.url!==sender.url || tab.pendingUrl ||
        tab.discarded || sender.tab.windowId!==tab.windowId ||
        active&&(!tab.active||!(await chrome.windows.get(tab.windowId)).focused))
      pointerError('POINTER_DOCUMENT_CHANGED');
    if (!await hasAccess(page)) pointerError('POINTER_SITE_ACCESS_REQUIRED');
    return {page,tab};
  }

  function connectionFor(row, available) {
    return available.find(({target,connected})=>connected===true && (row.target.provider==='cloudflare' ?
      target.provider==='cloudflare' && target.accountId===row.target.accountId :
      screenshotTargetKey(target)===screenshotTargetKey(row.target)));
  }
  const stampFor = (sender,row,connection,revision) => hex([sender.documentId,row.id,revision,
    connection.sessionId??connection.pointerLoginId??null]);
  async function effective(sender,host) {
    const record=await store.readPointer();
    if (!record.bindings.length) return {revision:record.revision,triggers:[]};
    const available=await connections();
    const choices=await Promise.all(triggers.map(async trigger=>{
      const row=effectivePointer(record.bindings,host,trigger);
      const connection=row&&connectionFor(row,available);
      return connection ? {row,connection,stamp:await stampFor(sender,row,connection,record.revision)} : null;
    }));
    return {revision:record.revision,triggers:choices.filter(Boolean)};
  }

  async function configure(row,old) {
    // Allow disabling/removing an unavailable account or a revoked site.
    if (!row?.enabled && (!row || old && row.host===old.host && row.subdomains===old.subdomains &&
        screenshotTargetKey(row.target)===screenshotTargetKey(old.target))) return;
    const [http,https]=await Promise.all(['http','https'].map(scheme=>hasAccess(new URL(scheme+'://'+row.host))));
    if (!http&&!https) pointerError('POINTER_SITE_ACCESS_REQUIRED');
    const connection=connectionFor(row,await connections());
    if (!connection) pointerError('POINTER_TARGET_UNAVAILABLE');
    await authorizeTarget(row.target,connection);
  }

  async function request(message,sender) {
    let admittedId;
    try {
      if (!['snapshot','save'].includes(message.action)) return rejected('POINTER_ACTION_INVALID');
      if (message.action==='snapshot') {
        await trustedStorage();
        const {page}=await documentFor(sender,false);
        const current=await effective(sender,page.hostname);
        return {revision:current.revision,triggers:current.triggers.map(({row,stamp})=>({trigger:row.trigger,id:row.id,stamp}))};
      }
      if (Object.keys(message).some(key=>!['channel','action','trigger','revision','bindingId','stamp',
          'sequence','occurredAt','page','source'].includes(key)) ||
          !Number.isSafeInteger(message.sequence)||message.sequence<1 ||
          !Number.isSafeInteger(message.revision)||message.revision<1 ||
          !Number.isSafeInteger(message.occurredAt) || !triggers.includes(message.trigger) ||
          typeof message.source!=='string'||message.source.length>8192 ||
          typeof message.bindingId!=='string'||message.bindingId.length!==36 ||
          !/^[a-f0-9]{64}$/.test(message.stamp??'') || message.page!==sender?.url)
        return rejected('POINTER_GESTURE_INVALID');
      const fresh = () => {
        const age=clock()-message.occurredAt;
        return age>=0 && age<=freshnessMs;
      };
      if (!fresh()) return rejected('POINTER_GESTURE_EXPIRED');
      await trustedStorage();
      const {page}=await documentFor(sender,true);
      const current=await effective(sender,page.hostname);
      const match=current.triggers.find(({row})=>row.trigger===message.trigger);
      if (current.revision!==message.revision || match?.row.id!==message.bindingId ||
          match.stamp!==message.stamp) return rejected('POINTER_BINDINGS_CHANGED');
      const {row,connection}=match;
      const source=row.target.provider==='cloudflare' ? sourceFromClick({srcUrl:message.source}) :
        {url:publicSource(message.source).href};
      if (!await hasAccess(new URL(source.url))) return rejected('POINTER_SOURCE_ACCESS_REQUIRED');
      const operationId = 'kc_'+await hex([sender.documentId,message.sequence]);
      await documentFor(sender,true);
      const latest=await effective(sender,page.hostname);
      const selected=latest.triggers.find(({row})=>row.trigger===message.trigger);
      if (latest.revision!==message.revision||selected?.stamp!==message.stamp)
        return rejected('POINTER_BINDINGS_CHANGED');
      await store.admitPointer(current.revision,()=>{
        if (!fresh()) pointerError('POINTER_GESTURE_EXPIRED');
        const time=clock();
        for (const [id,until] of recent) if (until<time) recent.delete(id);
        if (recent.has(operationId)) pointerError('POINTER_DUPLICATE');
        if (recent.size>=256) pointerError('RESOURCE_BUSY');
        recent.set(operationId,message.occurredAt+freshnessMs);
        admittedId=operationId;
      });
      // From this point the target is immutable. Transfer rechecks live provider
      // authority. It does not use a later binding as the operation's destination.
      const result=await dispatch({row,revision:current.revision,connection,operationId,source,page:page.href,tab:sender.tab});
      return {state:result.state,code:result.code,admitted:true,operationId};
    } catch (error) {
      return admittedId?{state:'failed',code:codeOf(error),admitted:true,operationId:admittedId}:rejected(codeOf(error));
    }
  }
  return {configure,request};
}
