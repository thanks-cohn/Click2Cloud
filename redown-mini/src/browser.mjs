import { byteLimit, issue, nativeSource, ordinaryPage } from './contract.mjs';
import { dispositionFilename } from './filename.mjs';
import { menuProjection, screenshotOutputs } from './destinations.mjs';

export async function activeDocument(api, delivered, clearGraft = false) {
  const window = await api.windows.getLastFocused({ windowTypes: ['normal'] });
  const [tab] = window.focused ? await api.tabs.query({ active: true, windowId: window.id }) : [];
  if (!tab || !Number.isSafeInteger(tab.id) || tab.pendingUrl || !ordinaryPage(tab.url) ||
      (Number.isSafeInteger(delivered?.id) && tab.id !== delivered.id) ||
      (Number.isSafeInteger(delivered?.windowId) && tab.windowId !== delivered.windowId)) {
    throw issue('SCREENSHOT_PAGE_UNSUPPORTED');
  }
  const [report] = await api.scripting.executeScript({
    target: { tabId: tab.id }, ...(clearGraft ? {func: () => {
      const slot = globalThis.__redownMiniGraftV1 ??= {blockBefore:0};
      slot.blockBefore = Date.now();
      slot.remove?.();
      return location.href;
    }} : {func: () => location.href})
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
    async function verify(clearGraft = false) {
      const observed = await activeDocument(api, delivered, clearGraft).catch(() => null);
      watch.verify();
      if (JSON.stringify(before) !== JSON.stringify(observed)) throw issue('SCREENSHOT_DOCUMENT_CHANGED');
    }
    await verify(true);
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

// Chrome serializes this fixed function into the already authorized selected frame.
async function acquireInFrame(source, expectedFrame, sizeLimit) {
  if (location.href !== expectedFrame) return { code: 'SOURCE_DOCUMENT_CHANGED' };
  let download;
  try {
    download = await fetch(source, {
      credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    return { code: 'SOURCE_UNAVAILABLE' };
  }
  async function rejectResponse(code) {
    await download.body?.cancel().catch(() => {});
    return { code };
  }
  if (!download.ok || !download.body) return rejectResponse('SOURCE_UNAVAILABLE');
  if (download.status === 206 || download.headers.has('content-range')) return rejectResponse('SOURCE_PARTIAL_REJECTED');
  const mime = download.headers.get('content-type')?.split(';')[0].toLowerCase().trim();
  if (/html/i.test(mime)) return rejectResponse('SOURCE_HTML_REJECTED');
  const header = download.headers.get('content-length');
  const declared = header === null ? null : Number(header);
  if (declared !== null && (!Number.isSafeInteger(declared) || declared < 0)) {
    return rejectResponse('SOURCE_LENGTH_MISMATCH');
  }
  if (declared !== null && declared > sizeLimit) return rejectResponse('SOURCE_TOO_LARGE');
  const reader = download.body.getReader();
  const chunks = [];
  const prefix = new Uint8Array(4096);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size < prefix.length) prefix.set(value.subarray(0, prefix.length - size), size);
      size += value.byteLength;
      if (size > sizeLimit) {
        await reader.cancel();
        return { code: 'SOURCE_TOO_LARGE' };
      }
      chunks.push(value);
    }
    if (!size) return { code: 'SOURCE_UNAVAILABLE' };
    const encoding = prefix[0] === 255 && prefix[1] === 254 ? 'utf-16le' : 'utf-8';
    const firstText = new TextDecoder(encoding).decode(prefix.subarray(0, size)).trimStart();
    if (/^(?:<!--[\s\S]*?-->\s*)?(?:<!doctype\s+html|<(?:html|head|body|form|meta|title|script)\b)/iu.test(firstText)) {
      return { code: 'SOURCE_HTML_REJECTED' };
    }
    if (declared !== null && !download.headers.has('content-encoding') && declared !== size) {
      return { code: 'SOURCE_LENGTH_MISMATCH' };
    }
    const blob = new Blob(chunks, { type: /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/u.test(mime) ? mime : 'application/octet-stream' });
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ data: reader.result, disposition: download.headers.get('content-disposition')?.slice(0, 8193) });
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return { code: 'SOURCE_UNAVAILABLE' };
  }
}

export async function acquire(api, info, tab) {
  return acquireSelected(api, nativeSource(info), tab?.id);
}

export async function acquireSelected(api, source, tabId) {
  if (!source || !Number.isSafeInteger(tabId) || !Number.isSafeInteger(source.frameId)) throw issue('SOURCE_UNSUPPORTED');
  const target = { tabId, frameIds: [source.frameId] };
  const [report] = await api.scripting.executeScript({
    target, func: acquireInFrame, args: [source.url, source.frame, byteLimit]
  }).catch(() => []);
  if (!report?.documentId) throw issue('SOURCE_UNAVAILABLE');
  if (report.result?.code) throw issue(report.result.code);
  const [after] = await api.scripting.executeScript({ target, func: () => location.href }).catch(() => []);
  if (after?.documentId !== report.documentId || after.result !== source.frame) throw issue('SOURCE_DOCUMENT_CHANGED');
  let name = new URL(source.url).pathname.split('/').at(-1);
  try {
    name = decodeURIComponent(name);
  } catch {
    // Keep the encoded basename if the server used non-UTF-8 escapes.
  }
  return { name: dispositionFilename(report.result?.disposition) ?? name, claims: [[]], data: report.result?.data };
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
