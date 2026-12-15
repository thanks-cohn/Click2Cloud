import { observation } from './observation.mjs';
import { policies } from './policy.mjs';
import { navigation } from './navigation.mjs';
import { recorder } from './recorder.mjs';
import { apiVersion, createApi } from './api.mjs';
import { acquireSelected, activeDocument, capture, createMenu, watchVisibleDocument } from './browser.mjs';
import { commands, issue, nativeSource } from './contract.mjs';
import { createConfig } from './config.mjs';
import { screenshotOutputs, wantsFolder } from './destinations.mjs';
import { createDropbox } from './dropbox.mjs';
import { createOneDrive } from './onedrive.mjs';
import { createGoogle } from './google.mjs';
import { presenter } from './notifications.mjs';
import { createOperations } from './operations.mjs';

// Graft 3: optional isolated-world artwork, no operational dependency.
async function viewportArtwork(encoded, context, expires, expectedUrl) {
  const key = 'redown-mini.presentation.v1', slot = '__redownMiniViewportArtworkV1';
  const allowed = p => p?.version === 1 && Number.isSafeInteger(p.revision) &&
    ['master','consumer','severity.success','fixed-native-success'].every(k => p[context]?.[k] === true);
  if (document.hidden || location.href !== expectedUrl || Date.now() >= expires) return 'ART_DOCUMENT_CHANGED';
  globalThis[slot]?.();
  let host, timer, cancelled = false;
  const changed = (changes, area) => { if (area === 'local' && changes[key]) clear(); };
  function clear() {
    cancelled = true;
    host?.remove();
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', clear);
    removeEventListener('pagehide', clear);
    chrome.storage.onChanged.removeListener(changed);
    if (globalThis[slot] === clear) delete globalThis[slot];
  }
  globalThis[slot] = clear;
  try {
    chrome.storage.onChanged.addListener(changed);
    document.addEventListener('visibilitychange', clear);
    addEventListener('pagehide', clear, {once:true});
    timer = setTimeout(clear, Math.max(0, expires-Date.now()));
    if (!allowed((await chrome.storage.local.get(key))[key]) || cancelled) { clear(); return 'ART_GATE_OFF'; }
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], {type:'image/png'}));
    try {
      if (cancelled || document.hidden || location.href !== expectedUrl || Date.now() >= expires ||
          !allowed((await chrome.storage.local.get(key))[key]) || cancelled) { clear(); return 'ART_PAINT_CANCELLED'; }
      host = document.createElement('div');
      host.setAttribute('aria-hidden','true');
      host.style.cssText = 'all:initial!important;position:fixed!important;right:12px!important;bottom:12px!important;width:64px!important;height:64px!important;z-index:2147483647!important;pointer-events:none!important;display:block!important;';
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      canvas.style.cssText = 'width:64px;height:64px;display:block;pointer-events:none;';
      const scale = Math.min(128/bitmap.width,128/bitmap.height);
      const width = bitmap.width*scale, height = bitmap.height*scale;
      canvas.getContext('2d').drawImage(bitmap,(128-width)/2,(128-height)/2,width,height);
      host.attachShadow({mode:'closed'}).append(canvas);
      document.documentElement.append(host);
      return 'ART_PAINTED';
    } finally { bitmap.close(); }
  } catch { clear(); return 'ART_RENDER_FAILED'; }
}

const debugKey = 'redown-mini.debug.v1';

export function start(api, options = {}) {
  const manifest = api.runtime.getManifest();
  const version = manifest.version;
  const recordings = recorder(version, {changed:()=>{
    void api.runtime.sendMessage?.({event:'redown-reports'})?.catch(()=>{});
  }, ...options.recording});
  const { emit } = recordings;
  const consoleWindow = observation(api, recordings);
  const nav = navigation(api,emit);
  const storage = api.storage.local;
  const rates = policies(storage,emit);
  const config = createConfig(storage, { version });
  const google = options.google ?? createGoogle({ registration: manifest.oauth2, identity: api.identity, storage, emit,
    changed: () => {
      background(project());
      void api.runtime.sendMessage?.({ event: 'redown-google-status' })?.catch(() => {});
    } });
  const dropbox = options.dropbox ?? createDropbox({identity:api.identity, extensionId:api.runtime.id, storage, emit,
    changed: () => {
      background(project());
      void api.runtime.sendMessage?.({event:'redown-dropbox-status'})?.catch(() => {});
    }});
  const onedrive = options.onedrive ?? createOneDrive({identity:api.identity, extensionId:api.runtime.id, storage, emit,
    changed: () => {
      background(project());
      void api.runtime.sendMessage?.({event:'redown-onedrive-status'})?.catch(() => {});
    }});
  const combined = () => ({...google.readiness(),...dropbox.readiness(),...onedrive.readiness()});
  function badge(text, title) {
    if (!api.action) return;
    void Promise.all([api.action.setBadgeText({ text }), api.action.setTitle({ title })]).catch(() => {});
  }
  const feedback = presenter(row => {
    badge({ success: 'OK', warning: '?', error: '!', info: '…' }[row.severity], row.message);
  }, () => badge('', 'Open ReDown'));
  function outcome(event, started = Date.now()) {
    emit('worker','notification',{kind:event.type,state:event.state,code:event.code,operationId:event.operationId});
    // Independent optional observer: neither the badge nor runtime broadcast
    // may prevent it from seeing the already verified outcome.
    try {
      if (event?.type === 'save' && event.state === 'complete' && event.kind === 'native')
        artDiagnostic('ART_OUTCOME_ENTER',event.operationId);
      observeArtworkOutcome(event);
    } catch { artDiagnostic('ART_OBSERVER_FAILED',event?.operationId); }
    feedback.notify(event, started);
    void api.runtime.sendMessage?.({ event: 'redown-outcome', detail: event, started })?.catch(() => {});
  }
  const operations = createOperations(storage, api.downloads, { extensionId: api.runtime.id, google, dropbox, onedrive, outcome, emit });
  const menu = createMenu(api);
  const shelfUrl = api.runtime.getURL('shelf.html');
  let nextCapture = 0;
  let captureTicket;
  const handledClicks = new WeakSet();
  let artworkEpoch = 0, artworkRequest;
  function clearArtworkRequest(request = artworkRequest) {
    if (!request) return;
    if (artworkRequest === request) artworkRequest = undefined;
    clearTimeout(request.timer);
    try { request.watch?.close(); } catch {}
  }
  function observeArtworkOutcome(event) {
    if (event?.type !== 'save' || event.kind !== 'native' || event.state !== 'complete') return;
    const request = artworkRequest;
    if (!request || request.operationId !== event.operationId) {
      artDiagnostic('ART_OUTCOME_UNBOUND',event.operationId);
      return;
    }
    artworkRequest = undefined;
    clearTimeout(request.timer);
    artDiagnostic('ART_OUTCOME_BOUND',event.operationId);
    void offerArtwork(event,request.origin,request.watch,request.epoch,request.began)
      .catch(() => artDiagnostic('ART_CALLBACK_FAILED',event.operationId))
      .finally(() => clearArtworkRequest(request)).catch(() => {});
  }
  function artDiagnostic(code, operationId, context) {
    try { emit('worker','render',{stage:'artwork.'+(context || 'delivery'),code,operationId}); } catch {}
    try { console.info('ReDown artwork',code); } catch {}
  }
  async function offerArtwork(event, origin, watch, epoch, began) {
    const report = (code, context) => artDiagnostic(code,event?.operationId,context);
    // Consume the authoritative existing outcome; never reinterpret journal rows.
    if (event?.type !== 'save' || event.kind !== 'native' || event.state !== 'complete') return report('ART_NOT_COMPLETE');
    if (epoch !== artworkEpoch || Date.now()-began > 30000) return report('ART_STALE');
    const pinned = await origin;
    if (!pinned) return report('ART_ORIGIN_UNAVAILABLE');
    let stage = 'ART_DOCUMENT_CHANGED';
    try {
      watch.verify();
      const current = await activeDocument(api,{id:pinned.tabId,windowId:pinned.windowId,url:pinned.url});
      if (current.documentId !== pinned.documentId || current.url !== pinned.url) return report(stage);
      stage = 'ART_CONTEXT_UNAVAILABLE';
      const contextFor = async () => {
        const shelves = (await api.runtime.getContexts({contextTypes:['SIDE_PANEL']}))
          .filter(c => c.documentUrl === shelfUrl);
        if (shelves.some(c => c.windowId === pinned.windowId)) return 'open';
        if (shelves.some(c => !Number.isSafeInteger(c.windowId) || c.windowId < 0)) return null;
        return 'closed';
      };
      const context = await contextFor();
      if (!context) return report(stage);
      stage = 'ART_PREFERENCES_UNAVAILABLE';
      const key = 'redown-mini.presentation.v1', p = (await storage.get(key))[key];
      if (p?.version !== 1 || !Number.isSafeInteger(p.revision) ||
          !['master','consumer','severity.success','fixed-native-success'].every(k => p[context]?.[k] === true))
        return report('ART_GATE_OFF',context);
      stage = 'ART_ASSET_UNAVAILABLE';
      const response = await fetch(api.runtime.getURL('redown-cluddy-outline-lab/originals/success-cloud-mascot.png'));
      if (!response.ok) return report(stage,context);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!bytes.length || bytes.length > 4*1024*1024) return report(stage,context);
      let binary = '';
      for (let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
      stage = 'ART_CONTEXT_UNAVAILABLE';
      const latestContext = await contextFor();
      if (epoch !== artworkEpoch || Date.now()-began > 30000 || context !== latestContext) return report('ART_STALE',context);
      stage = 'ART_DOCUMENT_CHANGED';
      watch.verify();
      stage = 'ART_INJECTION_FAILED';
      const [result] = await api.scripting.executeScript({
        target:{tabId:pinned.tabId,documentIds:[pinned.documentId]},
        func:viewportArtwork,args:[btoa(binary),context,Date.now()+3000,pinned.url]
      });
      const code = result?.result;
      report(['ART_PAINTED','ART_DOCUMENT_CHANGED','ART_GATE_OFF','ART_PAINT_CANCELLED','ART_RENDER_FAILED'].includes(code) ? code : 'ART_INJECTION_UNCONFIRMED',context);
    } catch { report(stage); }
  }

  async function project() {
    const { menu: row } = await config.read();
    await menu.project(row.revision, row.value, combined());
    return row.revision;
  }

  function background(work, save = false) {
    const started = Date.now();
    work.catch(error => {
      const code = error?.code ?? 'BROWSER_BOUNDARY_UNAVAILABLE';
      console.warn('ReDown', code);
      if (code==='USER_RATE_LIMIT') emit('worker','rejection',{code});
      if (save) outcome({ type: 'admission', code }, started);
    });
  }

  function initialize() {
    background(api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }));
    background(project());
    background(operations.reconcile());
  }

  api.runtime.onInstalled.addListener(initialize);
  api.runtime.onStartup.addListener(initialize);
  const exportIds = new Set();
  api.downloads.onCreated?.addListener(item=>{
    if (item.byExtensionId!==api.runtime.id || !item.url?.startsWith('blob:'+api.runtime.getURL(''))) return;
    if (exportIds.size>=64) exportIds.delete(exportIds.values().next().value);
    exportIds.add(item.id);
  });
  api.downloads.onChanged.addListener(delta => {
    if (exportIds.has(delta?.id)) return;
    if (!delta || delta.state || delta.filename) background(operations.reconcile());
  });

  async function snapshot(withScreenshot = false) {
    const { menu: row, screenshot } = await config.read();
    const { schemaVersion, localDownloads, googleDrive, dropbox, onedrive } = row.value;
    return { menu: { revision: row.revision, value: { schemaVersion, localDownloads, googleDrive, dropbox, onedrive } },
      readiness: combined(), ...(withScreenshot && { screenshot }) };
  }

  async function restoreGoogle(prepare = false) {
    try {
      const readiness = await google.restore?.() ?? google.readiness();
      if (prepare && readiness['general-cloud'] && !readiness['redown-folder'] && wantsFolder(await config.read(), readiness)) {
        await google.prepareFolder();
      }
    } catch { /* Retain General Cloud if only the optional folder failed. */ }
    return google.readiness();
  }

  async function restoreDropbox(prepare = false) {
    try {
      const readiness = await dropbox.restore();
      if (prepare && readiness['dropbox-root'] && !readiness['dropbox-folder'] &&
          wantsFolder(await config.read(), readiness, 'dropbox')) await dropbox.prepareFolder();
    } catch { /* The account and folder have separate status on the Shelf. */ }
    return dropbox.readiness();
  }

  async function restoreOneDrive(prepare = false) {
    try {
      const readiness = await onedrive.restore();
      if (prepare && readiness['onedrive-root'] && !readiness['onedrive-folder'] &&
          wantsFolder(await config.read(), readiness, 'onedrive')) await onedrive.prepareFolder();
    } catch { /* The account and folder have separate status on the Shelf. */ }
    return onedrive.readiness();
  }

  api.commands.onCommand.addListener((command, tab) => {
    if (command === 'open.settings') return nav.open(tab?.windowId);
    if (!commands.includes(command)) return;
    artworkEpoch++;
    clearArtworkRequest();
    emit('worker','input',{kind:'screenshot',stage:command});
    const received=performance.now();
    const oversizedUrl = typeof tab?.url === 'string' && tab.url.length > 8192;
    const delivered = { id: tab?.id, windowId: tab?.windowId, url: oversizedUrl ? null : tab?.url };
    // Chrome cannot capture the pixels from an earlier gesture. Reject a
    // command during the capture pacing window instead of queuing its pixels.
    const ticket = !oversizedUrl && !captureTicket && Date.now() >= nextCapture ? {} : null;
    emit('worker','ticket',{state:ticket?'granted':'rejected',remainingMs:Math.max(0,nextCapture-Date.now())});
    const watch = ticket ? watchVisibleDocument(api, delivered) : null;
    if (ticket) captureTicket = ticket;
    const releaseCapture = () => { if (ticket && captureTicket === ticket) { captureTicket = undefined; emit('worker','ticket',{state:'released'}); } };
    const plan = ticket ? async () => {
      const [state, gesture] = await Promise.all([snapshot(true), activeDocument(api, delivered)]);
      watch.pin(gesture);
      watch.verify();
      const targets = screenshotOutputs(state.screenshot, gesture.url, command, state.readiness);
      emit('worker','snapshot',{revision:state.screenshot.revision,outputs:targets.length});
      const needed = new Set(targets.filter(t => t.code).map(t => t.provider));
      const recovery = needed.size ? Promise.all([needed.has('google') && restoreGoogle(),
        needed.has('dropbox') && restoreDropbox(), needed.has('onedrive') && restoreOneDrive()]).then(()=>combined()) : null;
      return { ...state, gesture, recovery };
    } : undefined;
    background(rates.run(async()=>{
      if (!rates.allow('screenshot',received)) throw issue('USER_RATE_LIMIT');
      return operations.run('screenshot', null, async (state,operationId) => {
      if (oversizedUrl) throw issue('SCREENSHOT_PAGE_UNSUPPORTED');
      if (!ticket) throw issue('SCREENSHOT_CAPTURE_BUSY');
      watch.verify();
      const gesture = state.gesture;
      let result;
      try {
        result = await capture(api, delivered, command, state.screenshot, state.readiness, gesture, watch,
          (phase,data)=>emit('browser',phase,{...data,operationId}));
      } finally {
        nextCapture = Date.now() + 550;
      }
      const resolveCloud = state.recovery ? async () => {
        const readiness = { ...await state.recovery, ...state.readiness };
        return screenshotOutputs(state.screenshot, gesture.url, command, readiness);
      } : undefined;
      return { ...result, releaseCapture, resolveCloud, revision: state.screenshot.revision };
    }, 'screenshot', plan);
    }).finally(() => {
      watch?.close();
      releaseCapture();
    }), true);
  });

  api.contextMenus.onClicked.addListener((info, tab) => {
    const item = String(info.menuItemId);
    const match = item.length <= 160 && /^redown-mini\.local\.(\d+)\.(local|google|dropbox|onedrive)\./u.exec(item);
    if (!match || handledClicks.has(info)) return;
    handledClicks.add(info);
    const lane = match[2];
    emit('worker','input',{kind:'native',provider:lane,revision:Number(match[1])});
    const tabId = tab?.id;
    let source;
    try { source = nativeSource(info); }
    catch { /* Keep only the bounded typed rejection in the queued closure. */ }
    const received=performance.now();
    clearArtworkRequest();
    const epoch = ++artworkEpoch, began = Date.now();
    artDiagnostic('ART_GESTURE');
    let artworkWatch, origin, request;
    try {
      if (Number.isSafeInteger(tab?.id) && Number.isSafeInteger(tab?.windowId) && /^https?:\/\//i.test(tab?.url ?? '')) {
        const delivered = {id:tab.id,windowId:tab.windowId,url:tab.url};
        artworkWatch = watchVisibleDocument(api, delivered);
        origin = activeDocument(api, delivered).then(p => { artworkWatch.pin(p); artworkWatch.verify(); return p; }).catch(() => null);
      }
    } catch { try { artworkWatch?.close(); } catch {} artworkWatch = null; }
    try {
      if (artworkWatch && origin) {
        request = {watch:artworkWatch,origin,epoch,began};
        request.timer = setTimeout(() => clearArtworkRequest(request),30000);
        artworkRequest = request;
      } else artDiagnostic('ART_ORIGIN_UNAVAILABLE');
    } catch { try { artworkWatch?.close(); } catch {} }
    const work = rates.run(async()=>{
      if (!rates.allow('native',received)) throw issue('USER_RATE_LIMIT');
      return operations.run('native', Number(match[1]), async (state, operationId) => {
      try {
        if (request && artworkRequest === request) {
          request.operationId = operationId;
          artDiagnostic('ART_OPERATION_BOUND',operationId);
        }
      } catch { /* optional artwork only */ }
      const { menu: row } = state;
      if (row.revision !== Number(match[1])) throw issue('MENU_AUTHORITY_REQUIRED');
      // A cold worker rebuilds the exact acknowledged generation. A provider
      // subtree failure cannot veto an acknowledged sibling.
      if (lane === 'google') await restoreGoogle();
      if (lane === 'dropbox') await restoreDropbox();
      if (lane === 'onedrive') await restoreOneDrive();
      const readiness = combined();
      await menu.project(row.revision, row.value, readiness).catch(() => {});
      const target = menu.target(item, row.revision);
      if (!target || target.provider !== lane) throw issue('MENU_AUTHORITY_REQUIRED');
      if ((await config.read()).menu.revision !== row.revision) throw issue('MENU_AUTHORITY_REQUIRED');
      const payload = await acquireSelected(api, source, tabId);
      if ((await config.read()).menu.revision !== row.revision ||
          (lane === 'dropbox' && dropbox.readiness()['dropbox-root']?.epoch !== target.authority.epoch) ||
          (lane === 'onedrive' && onedrive.readiness()['onedrive-root']?.epoch !== target.authority.epoch) ||
          (lane === 'google' && google.readiness()['general-cloud']?.epoch !== target.authority.epoch)) {
        throw issue('MENU_AUTHORITY_REQUIRED');
      }
      return { ...payload, targets: [target], revision: row.revision };
    }, lane, snapshot);
    });
    background(work, true);
    // The confirmed outcome consumes the request; a failed operation never paints.
    if (request) void work.catch(() => clearArtworkRequest(request));
  });

  const debug = { get: async () => (await storage.get(debugKey))[debugKey] === true,
    set: async enabled => {
      await storage.set({ [debugKey]: enabled });
      if (await debug.get() !== enabled) throw issue('DEBUG_WRITE_UNCONFIRMED');
      return { enabled };
    } };
  const dispatch = createApi({ config, menu, operations, version, extensionId: api.runtime.id, google, dropbox, onedrive, debug,
    shortcuts: async () => { await api.tabs.create({ url: 'chrome://extensions/shortcuts' }); return { opened: true }; },
    assignments: async () => {
      const all = await api.commands.getAll();
      return commands.map(command => ({ command, shortcut: all.find(item => item.name === command)?.shortcut || null }));
    } });

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id === api.runtime.id && sender.url === consoleWindow.url && message?.channel === 'mini-observation') {
      consoleWindow.sync(message.mode ? 'mode' : 'status',message,sender)
        .then(value=>sendResponse({value}),()=>sendResponse({error:'CONSOLE_UNAVAILABLE'}));
      return true;
    }
    if (sender.id !== api.runtime.id || sender.url !== shelfUrl) return false;
    if (message?.channel === 'mini-settings-v1') {
      (async()=>{
        const {action,options={}}=message;
        if (['console.open','console.raise','console.restore','console.minimize','console.state'].includes(action))
          return consoleWindow.sync(action.slice(8), options);
        if (action==='rates') { await rates.ready; return rates.values; }
        if (action==='rates.set') return rates.set(options.kind,options.value);
        if (action==='navigate') return nav.take(options.windowId);
        if (action==='binding') return (await api.commands.getAll()).find(c=>c.name==='open.settings')?.shortcut || 'Unassigned';
        if (action==='render') { emit('shelf','render',{stage:options.stage}); return; }
        if (!['status','start','stop','forget'].includes(action) || !(await debug.get())) throw Error('DEBUG_REQUIRED');
        let state=null;
        if ((action==='start' && options.mode==='heavy') || action==='stop') {
          const saved=await config.read().catch(()=>null);
          const auth=google.status();
          state={observedAt:Date.now(),menuRevision:saved?.menu.revision??null,
            screenshotRevision:saved?.screenshot.revision??null,google:auth.state,folderReady:auth.folderReady,
            policies:structuredClone(rates.values),capacity:operations.capacity()};
        }
        return recordings.control(action,options,state);
      })().then(value=>sendResponse({value}),error=>sendResponse({error:
        /^[A-Z_]+$/.test(error?.message)?error.message:'RECORDING_UNAVAILABLE'}));
      return true;
    }
    const surface = message?.surface === 'console' ? 'console' : 'shelf';
    const request = surface === 'console' ? message.request : message;
    dispatch(request, surface).then(
      value => {
        if (/\.(set|apply|undo)$/.test(request?.operation)) emit('shelf','settings',{stage:request.operation,state:'confirmed'});
        sendResponse({ version: apiVersion, ok: true, value });
      },
      error => sendResponse({ version: apiVersion, ok: false,
        code: error?.code ?? 'BROWSER_BOUNDARY_UNAVAILABLE', field: error?.field ?? null })
    );
    return true;
  });

  background(restoreDropbox(true).then(() => Promise.all([project(), operations.reconcile(true)])));
  background(restoreOneDrive(true).then(() => Promise.all([project(), operations.reconcile(true)])));
  if (google.status().state !== 'unregistered') {
    background(restoreGoogle(true).then(() => Promise.all([project(), operations.reconcile(true)])));
  }
  api.identity?.onSignInChanged?.addListener(() => {
    if (google.status().state === 'connected') {
      google.invalidate();
      background(restoreGoogle(true).then(project));
    }
  });
  return { operations, recordings };
}

if (globalThis.chrome?.runtime?.id) start(globalThis.chrome);
