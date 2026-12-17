import { fixtureText } from './recording-test-helper.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { exportReport } from '../../../redown-mini/src/recorder.mjs';
import { writeFile } from 'node:fs/promises';
import { start } from '../../../redown-mini/src/worker.mjs';
import { apiVersion } from '../../../redown-mini/src/api.mjs';

const fixture = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]);
const source = 'data:image/png;base64,' + fixture.toString('base64');
const tab = { id: 1, windowId: 2, url: 'https://fixture.test/' };
const testMenu = await readFile(new URL('../campaign12/fixtures/menu-all.json', import.meta.url), 'utf8');
const testScreenshot = await readFile(
  new URL('../campaign12/fixtures/screenshot-all.json', import.meta.url),
  'utf8',
);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function event() {
  const listeners = new Set();
  return {
    addListener: (listener) => listeners.add(listener),
    removeListener: (listener) => listeners.delete(listener),
    emit: (...args) => {
      for (const listener of listeners) listener(...args);
    },
  };
}

const { IDBFactory, IDBKeyRange } = createRequire(import.meta.url)('fake-indexeddb');
globalThis.IDBKeyRange = IDBKeyRange;
async function rig(arm, mode) {
  const rows = new Map(),
    received = [],
    downloaded = [],
    storage = {};
  let connected = true;
  let captures = 0;
  let sourceFetches = 0;
  let restoreGate;
  let publishGate;
  const readiness = () =>
    connected
      ? Object.fromEntries(
          ['general-cloud', 'redown-folder'].map((name) => [
            name,
            { parentId: 'parent-' + name, accountId: 'fixture-drive-actor', epoch: 'test-epoch' },
          ]),
        )
      : {};
  const google = {
    status: () => ({ state: connected ? 'connected' : 'disconnected', folderReady: connected }),
    readiness,
    async restore() {
      if (restoreGate) await restoreGate;
      return readiness();
    },
    connect: async () => {
      connected = true;
    },
    disconnect: async () => {
      connected = false;
    },
    async publish(output, bytes, checkpoint) {
      assert.equal(bytes.length, fixture.length);
      await checkpoint({ providerStage: 'submitted' });
      if (publishGate) await publishGate;
      received.push(output.position);
      return { objectId: output.id, evidence: 'provider-checksum' };
    },
  };
  const api = {
    runtime: {
      id: 'fixture',
      getURL: (path) => 'chrome-extension://fixture/' + path,
      getManifest: () => ({ version: '0.1.10' }),
      onMessage: event(),
      onInstalled: event(),
      onStartup: event(),
    },
    storage: {
      local: {
        get: async (key) => ({ [key]: structuredClone(storage[key]) }),
        set: async (update) => Object.assign(storage, structuredClone(update)),
      },
    },
    sidePanel: { setPanelBehavior: async () => {} },
    commands: { onCommand: event(), getAll: async () => [] },
    windows: { getLastFocused: async () => ({ focused: true, id: 2 }), onFocusChanged: event() },
    tabs: {
      query: async () => [tab],
      captureVisibleTab: async () => {
        captures++;
        return 'data:image/png;base64,' + Buffer.from([...fixture.subarray(0, 8), captures]).toString('base64');
      },
      onActivated: event(),
      onUpdated: event(),
    },
    scripting: {
      executeScript: async (info) => {
        if (info.args) sourceFetches++;
        return [{ documentId: 'fixture-document', result: info.args ? { data: source } : tab.url }];
      },
    },
    contextMenus: {
      onClicked: event(),
      removeAll(done) {
        rows.clear();
        done();
      },
      create(spec, done) {
        rows.set(spec.id, spec);
        done();
      },
    },
    downloads: {
      onChanged: event(),
      async download(request) {
        const id = downloaded.length + 1;
        downloaded.push({
          id,
          byExtensionId: 'fixture',
          state: 'complete',
          fileSize: fixture.length,
          filename: '/fixture-root/' + request.filename,
          url: request.url,
        });
        api.downloads.onChanged.emit({ id, state: { current: 'complete' } });
        return id;
      },
      async search({ id }) {
        return downloaded.filter((entry) => entry.id === id);
      },
    },
  };
  const factory = new IDBFactory();
  const { operations, recordings } = start(api, { google, recording: { factory } });
  await recordings.control('start', { mode });
  const ask = (operation, params = {}) =>
    new Promise((resolve, reject) => {
      api.runtime.onMessage.emit(
        { operation, params, version: apiVersion },
        { id: 'fixture', url: 'chrome-extension://fixture/shelf.html' },
        (response) =>
          response.ok ? resolve(response.value) : reject(Object.assign(Error(response.code), response)),
      );
    });
  async function apply(kind, text) {
    const preview = await ask('manifest.preview', { kind, text });
    await ask('manifest.apply', { kind, target: preview.id, revision: preview.revision, confirmed: true });
  }
  if (typeof arm === 'number') {
    const positions = ['general', 'redown', 'general-cloud', 'redown-folder'];
    const expected = positions.filter((x, i) => arm & (1 << i));
    for (const [i, id] of positions.entries()) {
      const kind = 'screenshot';
      await ask('destinations.set', {
        kind,
        id,
        enabled: expected.includes(id),
        provider: i < 2 ? 'local' : 'google',
        revision: (await ask('status')).config.screenshot.revision,
        confirmed: true,
      });
    }
    api.commands.onCommand.emit('screenshot.capture.alt-q', tab);
    for (let i = 0; i < 500; i++) {
      await sleep(10);
      if (!Object.values(operations.capacity().pending).some(Boolean)) break;
    }
    const [row] = await operations.list();
    assert.equal(captures, Number(Boolean(arm)));
    assert.deepEqual(
      row.outputs.map((o) => o.position),
      expected,
    );
    if (!arm) assert.equal(row.code, 'SCREENSHOT_DESTINATION_DISABLED');
    else {
      assert.equal(row.state, 'complete');
      assert.equal(new Set(row.outputs.map((o) => o.sha256)).size, 1);
      assert.equal(downloaded.length + received.length, expected.length);
    }
    const { current } = await recordings.control('stop');
    assert.equal(current.gaps, 0);
    return {
      id: 'fanout-' + arm,
      mask: arm,
      expected,
      captures,
      observed: row.outputs.map((o) => o.position),
      operationState: row.state,
      code: row.code,
      status: 'PASS',
      mode,
    };
  }
  await apply('menu', testMenu);
  await apply('screenshot', testScreenshot);
  const trigger = () => api.commands.onCommand.emit('screenshot.capture.alt-q', tab);
  for (let i = 0; i < 5; i++) trigger();
  const begin = performance.now();
  await sleep(30000);
  const elapsed = performance.now() - begin;
  const snapshot = () => ({
    captures,
    local: downloaded.length,
    drive: received.length,
    rows: structuredClone(storage['redown-mini.operations.v1']).map((r) => ({
      id: r.id,
      code: r.code,
      outputs: r.outputs.map((o) => o.id),
    })),
  });
  const before = snapshot();
  if (arm === 'refresh') await ask('operations.reconcile');
  if (arm === 'next') trigger();
  await sleep(1000);
  const after = snapshot();
  const { current } = await recordings.control('stop');
  const data = JSON.parse(await fixtureText(exportReport, current, 'json', factory));
  assert.equal(before.captures, 1);
  assert.equal(before.rows.filter((r) => r.code === 'SCREENSHOT_CAPTURE_BUSY').length, 3);
  assert.equal(data.events.filter((e) => e.phase === 'rejection' && e.code === 'SAVE_QUEUE_FULL').length, 1);
  assert.equal(after.local, arm === 'next' ? 4 : 2);
  assert.equal(after.drive, after.local);
  assert.equal(new Set(data.events.filter((e) => e.sha256).map((e) => e.sha256)).size, after.captures);
  await writeFile(process.argv[2] + '/' + arm + '.json', JSON.stringify(data));
  return { arm, mode, elapsed, before, after, sessionState: current.state };
}
if (process.argv[2] === '--matrix') {
  const rows = [];
  for (let i = 0; i < 16; i++) rows.push(await rig(i, i % 2 ? 'heavy' : 'light'));
  console.log(JSON.stringify(rows, null, 2));
} else
  console.log(
    JSON.stringify(
      await Promise.all([rig('quiet', 'light'), rig('next', 'heavy'), rig('refresh', 'heavy')]),
      null,
      2,
    ),
  );
