import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { start } from '../../../redown-mini/src/worker.mjs';
import { apiVersion } from '../../../redown-mini/src/api.mjs';

const fixture = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]);
const source = 'data:image/png;base64,' + fixture.toString('base64');
const tab = { id: 1, windowId: 2, url: 'https://fixture.test/' };
const testMenu = await readFile(new URL('fixtures/menu-all.json', import.meta.url), 'utf8');
const testScreenshot = await readFile(new URL('fixtures/screenshot-all.json', import.meta.url), 'utf8');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function event() {
  const listeners = new Set();
  return { addListener: listener => listeners.add(listener), removeListener: listener => listeners.delete(listener),
    emit: (...args) => { for (const listener of listeners) listener(...args); } };
}

test('actual worker listener delivers each native choice once and separates replay, screenshots and logout', async t => {
  const rows = new Map(), received = [], downloaded = [], storage = {};
  let connected = true;
  let captures = 0;
  let sourceFetches = 0;
  let restoreGate;
  let publishGate;
  const readiness = () => connected ? Object.fromEntries(['general-cloud', 'redown-folder'].map(name =>
    [name, { parentId: 'parent-' + name, accountId: 'fixture-drive-actor', epoch: 'test-epoch' }])) : {};
  const google = { status: () => ({ state: connected ? 'connected' : 'disconnected', folderReady: connected }), readiness,
    async restore() { if (restoreGate) await restoreGate; return readiness(); },
    connect: async () => { connected = true; }, disconnect: async () => { connected = false; },
    async publish(output, bytes, checkpoint) {
      assert.deepEqual(Buffer.from(bytes), fixture);
      await checkpoint({ providerStage: 'submitted' });
      if (publishGate) await publishGate;
      received.push(output.position);
      return { objectId: output.id, evidence: 'provider-checksum' };
    } };
  t.mock.method(globalThis, 'fetch', async () => {
    sourceFetches++;
    return new Response(fixture, {headers:{'content-type':'image/png'}});
  });
  const api = {
    permissions: {contains:async () => true},
    runtime: { id: 'fixture', getURL: path => 'chrome-extension://fixture/' + path,
      getManifest: () => ({ version: '0.1.7' }), onMessage: event(), onInstalled: event(), onStartup: event() },
    storage: { local: { get: async key => ({ [key]: structuredClone(storage[key]) }),
      set: async update => Object.assign(storage, structuredClone(update)) } },
    sidePanel: { setPanelBehavior: async () => {} },
    commands: { onCommand: event(), getAll: async () => [] },
    windows: { getLastFocused: async () => ({ focused: true, id: 2 }), onFocusChanged: event() },
    tabs: { query: async () => [tab], captureVisibleTab: async () => { captures++; return source; },
      onActivated: event(), onUpdated: event() },
    scripting: { executeScript: async info => {
      assert.equal(info.args, undefined);
      return [{ documentId: 'fixture-document', result: info.args ? { data: source } : tab.url }];
    } },
    contextMenus: { onClicked: event(), removeAll(done) { rows.clear(); done(); },
      create(spec, done) { rows.set(spec.id, spec); done(); } },
    downloads: { onChanged: event(), async download(request) {
      const id = downloaded.length + 1;
      downloaded.push({ id, byExtensionId: 'fixture', state: 'complete', fileSize: fixture.length,
        filename: '/fixture-root/' + request.filename, url: request.url });
      api.downloads.onChanged.emit({ id, state: { current: 'complete' } });
      return id;
    },
    async search({ id }) { return downloaded.filter(entry => entry.id === id); } }
  };
  const { operations } = start(api, { google });
  const ask = (operation, params = {}) => new Promise((resolve, reject) => {
    api.runtime.onMessage.emit({ operation, params, version: apiVersion },
      { id: 'fixture', url: 'chrome-extension://fixture/shelf.html' }, response =>
        response.ok ? resolve(response.value) : reject(Object.assign(Error(response.code), response)));
  });
  async function apply(kind, text) {
    const preview = await ask('manifest.preview', { kind, text });
    await ask('manifest.apply', { kind, target: preview.id, revision: preview.revision, confirmed: true });
  }
  await apply('menu', testMenu);
  await apply('screenshot', testScreenshot);
  const selection = [...rows.keys()].filter(id => /\.(local|google)\.(general|redown)/u.test(id));
  assert.equal(selection.length, 4);
  const gesture = menuItemId => ({ menuItemId, mediaType: 'image', pageUrl: tab.url, srcUrl: tab.url + 'asset.png' });
  const first = gesture(selection[0]);
  api.contextMenus.onClicked.emit(first, tab);
  api.contextMenus.onClicked.emit(first, tab);
  for (const id of selection.slice(1)) api.contextMenus.onClicked.emit(gesture(id), tab);
  async function awaitEffects(local, cloud) {
    const deadline = Date.now() + 4500;
    while (Date.now() < deadline && (downloaded.length < local || received.length < cloud ||
      Object.values(operations.capacity().pending).some(Boolean))) await sleep(4);
    assert.equal(downloaded.length, local);
    assert.equal(received.length, cloud);
  }
  await awaitEffects(2, 2);
  assert.equal(sourceFetches, 4);
  api.commands.onCommand.emit('screenshot.capture.alt-q', tab);
  await awaitEffects(4, 4);
  assert.equal(captures, 1);
  assert.equal(sourceFetches, 4);
  api.commands.onCommand.emit('screenshot.capture.ctrl-shift-y', tab);
  await awaitEffects(4, 4);
  assert.equal(captures, 1);
  assert.equal((await operations.list())[0].code, 'SCREENSHOT_CAPTURE_BUSY');
  await sleep(570);
  api.commands.onCommand.emit('screenshot.capture.ctrl-shift-y', tab);
  await awaitEffects(6, 6);
  assert.equal(captures, 2);
  assert.equal(sourceFetches, 4);
  await ask('google.disconnect', { confirmed: true });
  assert.equal([...rows.keys()].filter(id => /\.google\./u.test(id)).length, 0);
  api.contextMenus.onClicked.emit(gesture(selection.at(-1)), tab);
  api.contextMenus.onClicked.emit(gesture(selection[0]), tab);
  await awaitEffects(7, 6);
  assert.equal(sourceFetches, 5);
  const paths = downloaded.map(entry => entry.filename);
  assert.equal(paths.filter(path => path.includes('/ReDown/')).length, 3);
  assert.equal(new Set(paths).size, paths.length);
  api.contextMenus.onClicked.emit({ ...gesture(selection[0]), srcUrl: 'https://fixture.test/' + 'a'.repeat(8192) }, tab);
  api.commands.onCommand.emit('screenshot.capture.alt-q', { ...tab, url: 'https://fixture.test/' + 'a'.repeat(8192) });
  await awaitEffects(8, 6);
  assert.equal(sourceFetches, 6);
  assert.equal(captures, 2);
  const codes = (await operations.list()).slice(0, 2).map(row => row.code);
  assert.deepEqual(codes.sort(), ['SCREENSHOT_PAGE_UNSUPPORTED', null]);

  await ask('google.connect', { confirmed: true });
  const screenshot = (await ask('status')).config.screenshot;
  await ask('manifest.undo', { kind: 'screenshot', revision: screenshot.revision, target: screenshot.undo, confirmed: true });
  assert.equal((await ask('status')).config.screenshot.providerDefaults, true);
  for (const [provider, id] of [['local', 'general'], ['google', 'general-cloud'], ['google', 'redown-folder']]) {
    await ask('destinations.set', { kind: 'screenshot', provider, id, enabled: true, revision: screenshot.revision + 1, confirmed: true });
  }
  connected = false;
  let restored, published;
  restoreGate = new Promise(resolve => { restored = () => { connected = true; resolve(); }; });
  publishGate = new Promise(resolve => { published = resolve; });
  api.contextMenus.onClicked.emit(gesture(selection.at(-1)), tab);
  api.contextMenus.onClicked.emit(gesture(selection[0]), tab);
  await sleep(570);
  api.commands.onCommand.emit('screenshot.capture.alt-q', tab);
  const deadline = Date.now() + 4000;
  while (downloaded.length < 11 && Date.now() < deadline) await sleep(5);
  assert.equal(downloaded.length, 11, 'Local native and both Local screenshot writes occur before passive Google restore');
  assert.equal(received.length, 6);
  restored();
  await sleep(570);
  api.commands.onCommand.emit('screenshot.capture.ctrl-shift-y', tab);
  while (downloaded.length < 13 && Date.now() < deadline) await sleep(5);
  assert.equal(downloaded.length, 13, 'another visible-tab capture delivers Local while the earlier Drive PUTs are stalled');
  assert.equal(received.length, 6);
  published();
  await awaitEffects(13, 11);
  assert.equal(captures, 4);

});
