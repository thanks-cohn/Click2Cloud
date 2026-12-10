import { byteLimit, issue, nativeSource, ordinaryPage, screenshotPlan } from './contract.mjs';

export async function activeDocument(api, delivered) {
  const window = await api.windows.getLastFocused({ windowTypes: ['normal'] });
  const [tab] = window.focused ? await api.tabs.query({ active: true, windowId: window.id }) : [];
  if (!tab || tab.id !== delivered?.id || tab.windowId !== delivered.windowId || !ordinaryPage(tab.url)) {
    throw issue('SCREENSHOT_PAGE_UNSUPPORTED');
  }
  const [report] = await api.scripting.executeScript({
    target: { tabId: tab.id }, func: () => location.href
  }).catch(() => []);
  if (!report?.documentId || report.result !== tab.url || (delivered.url && delivered.url !== tab.url)) {
    throw issue('SCREENSHOT_DOCUMENT_CHANGED');
  }
  return { tabId: tab.id, windowId: window.id, documentId: report.documentId, url: tab.url };
}

export async function capture(api, delivered, command, config) {
  const before = await activeDocument(api, delivered);
  const claims = screenshotPlan(config.value, config.revision, before.url, command);
  let data;
  try {
    data = await api.tabs.captureVisibleTab(before.windowId, { format: 'png' });
  } catch {
    throw issue('CAPTURE_UNAVAILABLE');
  }
  const after = await activeDocument(api, delivered).catch(() => null);
  if (JSON.stringify(before) !== JSON.stringify(after)) throw issue('SCREENSHOT_DOCUMENT_CHANGED');
  return { data, claims, name: 'Screenshot.png' };
}

// Chrome serializes this fixed function into the already authorized selected frame.
async function acquireInFrame(source, expectedFrame, sizeLimit) {
  if (location.href !== expectedFrame) return { code: 'SOURCE_DOCUMENT_CHANGED' };
  let download;
  try {
    download = await fetch(source, {
      credentials: 'omit', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    return { code: 'SOURCE_UNAVAILABLE' };
  }
  if (!download.ok || !download.body) return { code: 'SOURCE_UNAVAILABLE' };
  const reader = download.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > sizeLimit) {
        await reader.cancel();
        return { code: 'SOURCE_TOO_LARGE' };
      }
      chunks.push(value);
    }
    if (!size) return { code: 'SOURCE_UNAVAILABLE' };
    const mime = download.headers.get('content-type')?.split(';')[0].toLowerCase().trim();
    const blob = new Blob(chunks, { type: /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/u.test(mime) ? mime : 'application/octet-stream' });
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ data: reader.result });
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return { code: 'SOURCE_UNAVAILABLE' };
  }
}

export async function acquire(api, info, tab) {
  const source = nativeSource(info);
  if (!Number.isSafeInteger(tab?.id) || !Number.isSafeInteger(source.frameId)) throw issue('SOURCE_UNSUPPORTED');
  const target = { tabId: tab.id, frameIds: [source.frameId] };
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
  return { name, claims: [[]], data: report.result?.data };
}

export function menuId(revision) {
  return 'redown-mini.local.' + revision;
}

export function createMenu(api) {
  let acknowledged = null;
  let pending = Promise.resolve();

  function project(revision) {
    const work = pending.then(async () => {
      const id = menuId(revision);
      if (acknowledged === id) return;
      acknowledged = null;
      await api.contextMenus.removeAll();
      await new Promise((resolve, reject) => {
        api.contextMenus.create({
          id, title: 'Save to Local with ReDown-Mini',
          contexts: ['image', 'link', 'video', 'audio'],
          documentUrlPatterns: ['http://*/*', 'https://*/*']
        }, () => api.runtime.lastError ? reject(issue('MENU_UNAVAILABLE')) : resolve());
      });
      acknowledged = id;
    });
    pending = work.catch(() => {});
    return work;
  }

  function admits(id, revision) {
    return id === menuId(revision) && id === acknowledged;
  }

  return { project, admits };
}
