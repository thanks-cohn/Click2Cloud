import { issue, nativeSource, ordinaryPage } from './contract.mjs';
import { acquireSource, browserSourceAccess, manualFetch } from './source.mjs';
import { menuProjection, screenshotOutputs } from './destinations.mjs';

export async function activeDocument(api, delivered) {
  const window = await api.windows.getLastFocused({ windowTypes: ['normal'] });
  const [tab] = window.focused ? await api.tabs.query({ active: true, windowId: window.id }) : [];
  if (!tab || !Number.isSafeInteger(tab.id) || tab.pendingUrl || !ordinaryPage(tab.url) ||
      (Number.isSafeInteger(delivered?.id) && tab.id !== delivered.id) ||
      (Number.isSafeInteger(delivered?.windowId) && tab.windowId !== delivered.windowId)) {
    throw issue('SCREENSHOT_PAGE_UNSUPPORTED');
  }
  const [report] = await api.scripting.executeScript({
    target: { tabId: tab.id }, func: () => location.href
  }).catch(() => []);
  if (!report?.documentId || report.result !== tab.url || (delivered?.url && delivered.url !== tab.url)) {
    throw issue('SCREENSHOT_DOCUMENT_CHANGED');
  }
  return { tabId: tab.id, windowId: window.id, documentId: report.documentId, url: tab.url };
}

// Same watch-and-corroborate lifetime as Regular's visible-tab source,
// using activeTab plus scripting for document ID instead of webNavigation.
export function watchVisibleDocument(api, delivered) {
  let tabId = delivered?.id;
  let windowId = delivered?.windowId;
  let changed = false;
  const watching = [
    [api.windows.onFocusChanged, id => { if (id !== windowId) changed = true; }],
    [api.tabs.onActivated, entry => {
      if ((!Number.isSafeInteger(windowId) || entry.windowId === windowId) && entry.tabId !== tabId) changed = true;
    }],
    [api.tabs.onUpdated, (id, change) => {
      if ((!Number.isSafeInteger(tabId) || id === tabId) && (change.url !== undefined || change.status === 'loading' || change.discarded)) changed = true;
    }],
    [api.tabs.onRemoved, id => { if (id === tabId) changed = true; }],
    [api.tabs.onReplaced, (_added, removed) => { if (removed === tabId) changed = true; }]
  ];
  for (const [event, listener] of watching) event?.addListener(listener);
  return {
    pin(document) { tabId = document.tabId; windowId = document.windowId; },
    verify() { if (changed) throw issue('SCREENSHOT_DOCUMENT_CHANGED'); },
    close() { for (const [event, listener] of watching) event?.removeListener(listener); }
  };
}

export async function capture(api, delivered, command, config, readiness = {}, gestureDocument, gestureWatch, observe = () => {}) {
  const watch = gestureWatch ?? watchVisibleDocument(api, delivered);
  try {
    const before = gestureDocument ?? await activeDocument(api, delivered);
    watch.pin(before);
    const targets = screenshotOutputs(config, before.url, command, readiness);
    const claims = targets.map(target => target.contributors);
    async function verify() {
      const observed = await activeDocument(api, delivered).catch(() => null);
      watch.verify();
      if (JSON.stringify(before) !== JSON.stringify(observed)) throw issue('SCREENSHOT_DOCUMENT_CHANGED');
    }
    await verify();
    const startedAt = Date.now();
    observe('capture.begin',{api:'tabs.captureVisibleTab'});
    const data = await api.tabs.captureVisibleTab(before.windowId, { format: 'png' })
      .catch(() => {
        observe('api',{api:'tabs.captureVisibleTab',startedAt,state:'failed',code:'CAPTURE_UNAVAILABLE'});
        throw issue('CAPTURE_UNAVAILABLE');
      });
    observe('api',{api:'tabs.captureVisibleTab',startedAt,state:'returned'});
    await verify();
    return { data, claims, name: 'Screenshot.png', targets };
  } finally {
    watch.close();
  }
}

export async function acquire(api, info) {
  return acquireSelected(api, nativeSource(info));
}

export async function acquireSelected(api, source, trace = {}) {
  if (!source) throw issue('SOURCE_UNSUPPORTED');
  // Chrome 116+ extension API activity while waiting for network I/O.
  const pulse = setInterval(() => api.runtime?.getPlatformInfo?.()?.catch(() => {}), 20000);
  try {
    return await acquireSource({ sourceUrl: source.url }, {
      fetch: manualFetch(api), hasAccess: browserSourceAccess(api.permissions), trace
    });
  } finally {
    clearInterval(pulse);
  }
}

export function menuId(revision) {
  return 'redown-mini.local.' + revision;
}

export function createMenu(api) {
  let acknowledged = new Map();
  let generation;
  let pending = Promise.resolve();

  function acknowledge(invoke) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(issue('MENU_ACK_TIMEOUT')), 2500);
      try {
        invoke(() => {
          clearTimeout(timer);
          if (api.runtime.lastError) reject(issue('MENU_UNAVAILABLE'));
          else resolve();
        });
      } catch (error) {
        clearTimeout(timer);
        reject(error);
      }
    });
  }

  const signatureOf = (revision, value, readiness) =>
    JSON.stringify([revision, value.localDownloads ?? null, value.googleDrive ?? null, value.dropbox ?? null, value.onedrive ?? null, readiness]);
  function project(revision, value = {}, readiness = {}) {
    const signature = signatureOf(revision, value, readiness);
    const work = pending.then(async () => {
      if (generation === signature) return;
      acknowledged = new Map();
      generation = undefined;
      await acknowledge(done => api.contextMenus.removeAll(done));
      const tree = menuProjection(value, readiness);
      let failed = false;
      async function create(node, parentId) {
        const id = node.provider ? menuId(revision) + '.' + node.provider + '.' + node.id +
          (node.authority ? '.' + node.authority.epoch : '') : menuId(revision) + '.' + node.id;
        try {
          await acknowledge(done => api.contextMenus.create({
            id, title: node.title, ...(parentId && { parentId }),
            contexts: ['image', 'link', 'video', 'audio'],
            documentUrlPatterns: ['http://*/*', 'https://*/*']
          }, done));
        } catch { failed = true; return; }
        if (node.provider) acknowledged.set(id, { revision, target: node });
        for (const child of node.children ?? []) await create(child, id);
      }
      for (const node of tree) await create(node);
      if (failed) throw issue('MENU_PARTIAL_ACK');
      generation = signature;
    });
    pending = work.catch(() => {});
    return work;
  }

  const target = (id, revision) => acknowledged.get(id)?.revision === revision ? acknowledged.get(id).target : null;
  // Only a complete generation (including an acknowledged empty tree) is
  // a topology witness. Never expose provider authorities on the Shelf.
  function topology(revision, value, readiness) {
    if (generation !== signatureOf(revision, value, readiness)) return null;
    return [...acknowledged.values()].map(row => row.target.id);
  }
  return { project, target, topology, ready: revision => [...acknowledged.values()].some(row => row.revision === revision),
    admits: (id, revision) => Boolean(target(id, revision)) };
}
