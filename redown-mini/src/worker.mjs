import { controller } from './rdata/controller.mjs';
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
  // Reuse TLS Date on ordinary provider responses, including Dropbox-only
  // installations. No clock probe, extra scope or Dropbox ledger request.
  let serverTime;
  async function providerRequest(url, options) {
    const response = await fetch(url,options);
    if (response.ok && ['www.googleapis.com','api.dropboxapi.com','content.dropboxapi.com','graph.microsoft.com'].includes(new URL(url).hostname)) {
      const stamp = Date.parse(response.headers.get('date'));
      if (Number.isFinite(stamp)) serverTime = {stamp,received:performance.now()};
    }
    return response;
  }
  const verifiedTime = () => serverTime && new Date(serverTime.stamp + performance.now() - serverTime.received).toISOString();
  const google = options.google ?? createGoogle({ registration: manifest.oauth2, identity: api.identity, storage, emit, request:providerRequest,
    changed: () => {
      background(project());
      queueMicrotask(connectionChanged);
      void api.runtime.sendMessage?.({ event: 'redown-google-status' })?.catch(() => {});
    } });
  const dropbox = options.dropbox ?? createDropbox({identity:api.identity, extensionId:api.runtime.id, storage, emit, request:providerRequest,
    changed: () => {
      background(project());
      queueMicrotask(connectionChanged);
      void api.runtime.sendMessage?.({event:'redown-dropbox-status'})?.catch(() => {});
    }});
  const onedrive = options.onedrive ?? createOneDrive({identity:api.identity, extensionId:api.runtime.id, storage, emit, request:providerRequest,
    changed: () => {
      background(project());
      queueMicrotask(connectionChanged);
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
    feedback.notify(event, started);
    void api.runtime.sendMessage?.({ event: 'redown-outcome', detail: event, started })?.catch(() => {});
  }
  let connections = '';
  function connectionChanged() {
    const next = JSON.stringify(combined());
    if (connections !== next) allowance?.schedule();
    connections = next;
  }
  const allowance = api === globalThis.chrome ? controller({storage,verifiedTime,providers:[google,onedrive],
    report:({stage,code})=>console.warn('ReDown RData',stage,code)}) : options.allowance;
  if (allowance) {
    api.alarms.onAlarm.addListener(a => {
      if (a.name === 'rdata-sync') allowance.schedule();
    });
    api.alarms.get('rdata-sync').then(a => {
      if (!a) api.alarms.create('rdata-sync',{periodInMinutes:15});
    });
    api.storage.onChanged.addListener(c => {
      if (c.premiumRevision || c.privateContext) allowance.schedule();
    });
    allowance.schedule();
  }
  const operations = createOperations(storage, api.downloads, { allowance, extensionId: api.runtime.id, google, dropbox, onedrive, outcome, emit });
  const menu = createMenu(api);
  const shelfUrl = api.runtime.getURL('shelf.html');
  let nextCapture = 0;
  let captureTicket;
  const handledClicks = new WeakSet();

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
    background(operations.reconcile().then(()=>allowance?.schedule()));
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
    const gestureId = crypto.randomUUID();
    emit('worker','input',{kind:'screenshot',stage:command,gestureId,mechanism:'visible-tab',
      sourceKind:'document',provenance:{topUrl:tab?.url,hostUrl:tab?.url}});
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
    }, 'screenshot', plan, gestureId);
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
    const gestureId = crypto.randomUUID();
    const selected = {srcUrl:info.srcUrl, linkUrl:info.linkUrl};
    const provenance = {sourceUrl:info.srcUrl || info.linkUrl, hostUrl:info.frameUrl || info.pageUrl || tab?.url,
      topUrl:info.pageUrl || tab?.url, frameUrl:info.frameUrl};
    const input = {kind:'native',provider:lane,revision:Number(match[1]),gestureId,
      mechanism:'extension-fetch',provenance,sourceKind:info.srcUrl ? info.mediaType ?? 'media' : 'link'};
    emit('worker','input',input);
    const received=performance.now();
    background(rates.run(async()=>{
      if (!rates.allow('native',received)) {
        emit('worker','denied',{gestureId,stage:'admission',code:'USER_RATE_LIMIT'});
        throw issue('USER_RATE_LIMIT');
      }
      return operations.run('native', Number(match[1]), async (state,operationId) => {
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
      const trace = {stage:'selection'};
      const startedAt = Date.now();
      let payload;
      try {
        payload = await acquireSelected(api, nativeSource(selected), trace);
      } catch (error) {
        error.sourceStage = trace.stage;
        emit('browser','acquisition',{...input,operationId,startedAt,stage:trace.stage,http:trace.http,
          state:'failed',code:error.code,provenance:{...provenance,...trace}});
        throw error;
      }
      emit('browser','acquisition',{...input,operationId,startedAt,stage:trace.stage,http:trace.http,
        state:'acquired',bytes:payload.bytes.length,mime:payload.mime,provenance:{...provenance,...trace}});
      if ((await config.read()).menu.revision !== row.revision ||
          (lane === 'dropbox' && dropbox.readiness()['dropbox-root']?.epoch !== target.authority.epoch) ||
          (lane === 'onedrive' && onedrive.readiness()['onedrive-root']?.epoch !== target.authority.epoch) ||
          (lane === 'google' && google.readiness()['general-cloud']?.epoch !== target.authority.epoch)) {
        throw issue('MENU_AUTHORITY_REQUIRED');
      }
      return { ...payload, targets: [target], revision: row.revision };
    }, lane, snapshot, gestureId);
    }), true);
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
    if (sender.id === api.runtime.id && [shelfUrl,shelfUrl+'?diagnostics',api.runtime.getURL('remaining.html')].includes(sender.url) && message?.channel === 'remaining') {
      allowance.snapshot().then(sendResponse,()=>sendResponse(null));
      return true;
    }
    if (sender.id !== api.runtime.id || ![shelfUrl,shelfUrl+'?diagnostics'].includes(sender.url)) return false;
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

// Isolated licensing maintenance. Never participates in a save decision.
import {premium} from './premium.mjs'
globalThis.chrome?.alarms?.onAlarm.addListener(alarm=>{
 if(alarm.name==='premium-maintenance')premium('tick').catch(()=>{})
})
globalThis.chrome?.alarms?.get('premium-maintenance').then(a=>{if(!a) chrome.alarms.create('premium-maintenance',{periodInMinutes:1})}).catch(()=>{})
