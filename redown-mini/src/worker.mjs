import { apiVersion, createApi } from './api.mjs';
import { acquireSelected, activeDocument, capture, createMenu, watchVisibleDocument } from './browser.mjs';
import { commands, issue, nativeSource } from './contract.mjs';
import { createConfig } from './config.mjs';
import { screenshotOutputs } from './destinations.mjs';
import { createGoogle } from './google.mjs';
import { createOperations } from './operations.mjs';

const debugKey = 'redown-mini.debug.v1';

export function start(api, options = {}) {
  const manifest = api.runtime.getManifest();
  const version = manifest.version;
  const storage = api.storage.local;
  const config = createConfig(storage, { version });
  const google = options.google ?? createGoogle({ registration: manifest.oauth2, identity: api.identity, storage,
    changed: () => {
      background(project());
      void api.runtime.sendMessage?.({ event: 'redown-google-status' })?.catch(() => {});
    } });
  const operations = createOperations(storage, api.downloads, { extensionId: api.runtime.id, google });
  const menu = createMenu(api);
  const shelfUrl = api.runtime.getURL('shelf.html');
  let feedback;
  let badgeTimer;
  let nextCapture = 0;
  let captureTicket;
  const handledClicks = new WeakSet();

  async function project() {
    const { menu: row } = await config.read();
    await menu.project(row.revision, row.value, google.readiness());
    return row.revision;
  }

  function background(work) {
    work.catch(error => {
      const code = error?.code ?? 'BROWSER_BOUNDARY_UNAVAILABLE';
      if (['SAVE_QUEUE_FULL', 'JOURNAL_CAPACITY'].includes(code) && badgeTimer) return;
      console.warn('ReDown', code);
      if (['SAVE_QUEUE_FULL', 'JOURNAL_CAPACITY'].includes(code) && !feedback && api.action) {
        feedback = Promise.all([
          api.action.setBadgeText({ text: 'Busy' }),
          api.action.setTitle({ title: 'ReDown save queue full. Retry after pending saves finish.' })
        ]).finally(() => { feedback = undefined; });
        void feedback.catch(() => {});
        clearTimeout(badgeTimer);
        badgeTimer = setTimeout(() => {
          badgeTimer = undefined;
          void Promise.all([api.action.setBadgeText({ text: '' }), api.action.setTitle({ title: 'Open ReDown' })]).catch(() => {});
        }, 5000);
      }
    });
  }

  function initialize() {
    background(api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }));
    background(project());
    background(operations.reconcile());
  }

  api.runtime.onInstalled.addListener(initialize);
  api.runtime.onStartup.addListener(initialize);
  api.downloads.onChanged.addListener(delta => {
    if (!delta || delta.state || delta.filename) background(operations.reconcile());
  });

  async function snapshot(withScreenshot = false) {
    const { menu: row, screenshot } = await config.read();
    const { schemaVersion, localDownloads, googleDrive } = row.value;
    return { menu: { revision: row.revision, value: { schemaVersion, localDownloads, googleDrive } },
      readiness: google.readiness(), ...(withScreenshot && { screenshot: { revision: screenshot.revision, value: screenshot.value,
        usesProviderDefaults: screenshot.usesProviderDefaults } }) };
  }

  async function restoreGoogle() {
    try { return await google.restore?.() ?? google.readiness(); }
    catch { return {}; }
  }

  api.commands.onCommand.addListener((command, tab) => {
    if (!commands.includes(command)) return;
    const oversizedUrl = typeof tab?.url === 'string' && tab.url.length > 8192;
    const delivered = { id: tab?.id, windowId: tab?.windowId, url: oversizedUrl ? null : tab?.url };
    // Chrome cannot capture the pixels from an earlier gesture. Reject a
    // command during the capture pacing window instead of queuing its pixels.
    const ticket = !oversizedUrl && !captureTicket && Date.now() >= nextCapture ? {} : null;
    const watch = ticket ? watchVisibleDocument(api, delivered) : null;
    if (ticket) captureTicket = ticket;
    const releaseCapture = () => { if (ticket && captureTicket === ticket) captureTicket = undefined; };
    const plan = ticket ? async () => {
      const [state, gesture] = await Promise.all([snapshot(true), activeDocument(api, delivered)]);
      watch.pin(gesture);
      watch.verify();
      const targets = screenshotOutputs(state.screenshot, state.menu, gesture.url, command, state.readiness);
      const recovery = targets.some(target => target.provider === 'google' && target.code) ? restoreGoogle() : null;
      return { ...state, gesture, recovery };
    } : undefined;
    background(operations.run('screenshot', null, async state => {
      if (oversizedUrl) throw issue('SCREENSHOT_PAGE_UNSUPPORTED');
      if (!ticket) throw issue('SCREENSHOT_CAPTURE_BUSY');
      watch.verify();
      const gesture = state.gesture;
      let result;
      try {
        result = await capture(api, delivered, command, state.screenshot, state.menu, state.readiness, gesture, watch);
      } finally {
        nextCapture = Date.now() + 550;
      }
      const resolveGoogle = state.recovery ? async () => {
        const readiness = { ...await state.recovery, ...state.readiness };
        return screenshotOutputs(state.screenshot, state.menu, gesture.url, command, readiness);
      } : undefined;
      return { ...result, releaseCapture, resolveGoogle, revision: state.screenshot.revision };
    }, 'screenshot', plan).finally(() => {
      watch?.close();
      releaseCapture();
    }));
  });

  api.contextMenus.onClicked.addListener((info, tab) => {
    const item = String(info.menuItemId);
    const match = item.length <= 160 && /^redown-mini\.local\.(\d+)\.(local|google)\./u.exec(item);
    if (!match || handledClicks.has(info)) return;
    handledClicks.add(info);
    const lane = match[2];
    const tabId = tab?.id;
    let source;
    try { source = nativeSource(info); }
    catch { /* Keep only the bounded typed rejection in the queued closure. */ }
    background(operations.run('native', Number(match[1]), async state => {
      const { menu: row } = state;
      if (row.revision !== Number(match[1])) throw issue('MENU_AUTHORITY_REQUIRED');
      // A cold worker rebuilds the exact acknowledged generation. A provider
      // subtree failure cannot veto an acknowledged sibling.
      const readiness = lane === 'google' ? await restoreGoogle() : google.readiness();
      await menu.project(row.revision, row.value, readiness).catch(() => {});
      const target = menu.target(item, row.revision);
      if (!target || target.provider !== lane) throw issue('MENU_AUTHORITY_REQUIRED');
      if ((await config.read()).menu.revision !== row.revision) throw issue('MENU_AUTHORITY_REQUIRED');
      const payload = await acquireSelected(api, source, tabId);
      if ((await config.read()).menu.revision !== row.revision ||
          (lane === 'google' && google.readiness()[target.id]?.epoch !== target.authority.epoch)) {
        throw issue('MENU_AUTHORITY_REQUIRED');
      }
      return { ...payload, targets: [target], revision: row.revision };
    }, lane, snapshot));
  });

  const debug = { get: async () => (await storage.get(debugKey))[debugKey] === true,
    set: async enabled => {
      await storage.set({ [debugKey]: enabled });
      if (await debug.get() !== enabled) throw issue('DEBUG_WRITE_UNCONFIRMED');
      return { enabled };
    } };
  const dispatch = createApi({ config, menu, operations, version, extensionId: api.runtime.id, google, debug,
    shortcuts: async () => { await api.tabs.create({ url: 'chrome://extensions/shortcuts' }); return { opened: true }; },
    assignments: async () => {
      const all = await api.commands.getAll();
      return commands.map(command => ({ command, shortcut: all.find(item => item.name === command)?.shortcut || null }));
    } });

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== api.runtime.id || sender.url !== shelfUrl) return false;
    const surface = message?.surface === 'console' ? 'console' : 'shelf';
    const request = surface === 'console' ? message.request : message;
    dispatch(request, surface).then(
      value => sendResponse({ version: apiVersion, ok: true, value }),
      error => sendResponse({ version: apiVersion, ok: false,
        code: error?.code ?? 'BROWSER_BOUNDARY_UNAVAILABLE', field: error?.field ?? null })
    );
    return true;
  });

  if (google.status().state !== 'unregistered') background(restoreGoogle().then(project));
  api.identity?.onSignInChanged?.addListener(() => {
    if (google.status().state === 'connected') google.invalidate();
  });
  return { operations };
}

if (globalThis.chrome?.runtime?.id) start(globalThis.chrome);
