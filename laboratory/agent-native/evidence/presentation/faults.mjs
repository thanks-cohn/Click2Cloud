// Actual worker listeners and operation journal, synthetic Chrome and service boundaries.
import { start } from '../../../../redown-mini/src/worker.mjs';
import { discover, preview, preflight, signal, trace } from '../../../../redown-mini/src/presentation.mjs';
import { presenter } from '../../../../redown-mini/src/notifications.mjs';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
const bytes = await readFile(new URL('../../../../tests/fixtures/images/picture.png', import.meta.url));
const digest = createHash('sha256').update(bytes).digest('hex');
const url = 'data:image/png;base64,' + bytes.toString('base64');
const event = () => {
  const subs = new Set();
  return {
    addListener: (fn) => subs.add(fn),
    removeListener: (fn) => subs.delete(fn),
    emit(...args) {
      for (const fn of subs) fn(...args);
    },
  };
};
const tab = { id: 1, windowId: 2, url: 'https://fixture.test/' };
const destinations = { google: 'general-cloud', dropbox: 'dropbox-root', onedrive: 'onedrive-root' };
for (const mode of ['default', 'muted', 'mixed', 'held', 'throw', 'reject', 'missing']) {
  const disk = {},
    menus = new Map(),
    local = [],
    remote = [],
    calls = [],
    renders = [],
    startTime = performance.now();
  let release;
  const stalled = new Promise((done) => {
    release = done;
  });
  let prefs = discover().defaults;
  if (mode === 'muted') prefs = preflight(prefs, { action: 'mute' }).next;
  const consume = () => {
    renders.push('paint');
    if (mode === 'throw') throw Error('renderer');
    if (mode === 'held') return stalled;
    if (mode === 'reject') return Promise.reject(Error('renderer'));
  };
  const api = {
    runtime: {
      id: 'fixture',
      getURL: (p) => 'chrome-extension://fixture/' + p,
      getManifest: () => ({ version: '0.1.16' }),
      onStartup: event(),
      onInstalled: event(),
      onMessage: event(),
      async sendMessage(m) {
        if (!m.detail) return;
        calls.push(m.detail);
        if (mode === 'missing') throw Error('no listener');
        if (mode === 'mixed')
          prefs = preflight(prefs, {
            action: 'set',
            context: 'open',
            id: 'pending',
            value: !prefs.open.pending,
          }).next;
        const s = signal(m.detail, m.started);
        preview(s, prefs, 'open', { mode: 'Dynamic' }, consume, () => stalled);
        if (mode === 'held') return stalled;
      },
    },
    commands: { onCommand: event(), getAll: async () => [] },
    storage: {
      local: {
        get: async (k) => ({ [k]: structuredClone(disk[k]) }),
        set: async (patch) => Object.assign(disk, structuredClone(patch)),
      },
    },
    sidePanel: { setPanelBehavior: async () => {} },
    contextMenus: {
      onClicked: event(),
      create(spec, done) {
        menus.set(spec.id, spec);
        done();
      },
      removeAll(done) {
        menus.clear();
        done();
      },
    },
    tabs: {
      query: async () => [tab],
      captureVisibleTab: async () => url,
      onActivated: event(),
      onUpdated: event(),
    },
    windows: { getLastFocused: async () => ({ focused: true, id: 2 }), onFocusChanged: event() },
    scripting: {
      executeScript: async (info) => [{ documentId: 'test', result: info.args ? { data: url } : tab.url }],
    },
    downloads: {
      onChanged: event(),
      async download(req) {
        const id = local.length + 1;
        local.push({
          ...req,
          id,
          state: 'complete',
          filename: '/root/' + req.filename,
          fileSize: bytes.length,
          byExtensionId: 'fixture',
        });
        return id;
      },
      async search({ id }) {
        return local.filter((o) => o.id === id);
      },
    },
    action: {
      async setTitle() {
        if (mode === 'held') return stalled;
      },
      async setBadgeText() {},
    },
  };
  const services = Object.fromEntries(
    Object.entries(destinations).map(([provider, id]) => {
      const readiness = () => ({
        [id]: { epoch: 'test', parentId: 'root', driveId: 'drive', accountId: 'actor', namespaceId: 'home' },
      });
      return [
        provider,
        {
          readiness,
          restore: async () => readiness(),
          status: () => ({ state: 'connected', folderReady: true }),
          async publish(o, b, checkpoint) {
            assert.deepEqual(Buffer.from(b), bytes);
            await checkpoint({ providerStage: 'submitted' });
            remote.push(o.id);
            return { objectId: o.id, evidence: 'provider-checksum' };
          },
        },
      ];
    }),
  );
  const { operations } = start(api, services);
  const ask = (operation, params = {}) =>
    new Promise((ok, fail) =>
      api.runtime.onMessage.emit(
        { operation, params, version: 1 },
        { id: 'fixture', url: api.runtime.getURL('shelf.html') },
        (r) => (r.ok ? ok(r.value) : fail(Error(r.code))),
      ),
    );
  for (const [provider, id] of Object.entries({ ...destinations, local: 'general' }))
    for (const kind of ['menu', 'screenshot']) {
      const { revision, choiceRevision } = (await ask('status')).config[kind];
      await ask('destinations.set', {
        provider,
        id,
        kind,
        enabled: true,
        confirmed: true,
        revision,
        ...(kind === 'screenshot' ? { choiceRevision } : {}),
      });
    }
  const config = structuredClone(disk['redown-mini.config.v1']);
  const ids = Object.entries({ ...destinations, local: 'general' }).map(([provider, id]) =>
    [...menus.keys()].find((k) => (k + '.').includes('.' + provider + '.' + id + '.')),
  );
  assert.ok(ids.every(Boolean), JSON.stringify([...menus.keys()]));
  const click = (menuItemId) =>
    api.contextMenus.onClicked.emit(
      { menuItemId, mediaType: 'image', pageUrl: tab.url, srcUrl: tab.url + 'image.png' },
      tab,
    );
  ids.forEach(click);
  api.commands.onCommand.emit('screenshot.capture.alt-q', tab);
  async function until(n) {
    const deadline = performance.now() + 4000;
    while (performance.now() < deadline) {
      const all = await operations.list();
      if (all.length === n && !Object.values(operations.capacity().pending).some(Boolean)) return all;
      await sleep(5);
    }
    throw Error('operation blocked ' + mode);
  }
  await until(5);
  click(ids[0]);
  const result = await until(6);
  assert.ok(
    result.every((r) => r.state === 'complete' && r.outputs.every((o) => o.sha256 === digest)),
    JSON.stringify(result.map((r) => [r.state, r.code, r.outputs.map((o) => o.code)])),
  );
  assert.equal(remote.length, 7);
  assert.equal(new Set(remote).size, 7);
  assert.equal(local.length, 3);
  assert.deepEqual(disk['redown-mini.config.v1'], config);
  assert.equal(calls.filter((e) => e.state === 'complete').length, 6);
  assert.equal(renders.length === 0, mode === 'muted' || mode === 'missing');
  console.log(
    JSON.stringify({
      mode,
      ms: Math.round(performance.now() - startTime),
      capacity: operations.capacity(),
      signals: calls.length,
      renders: renders.length,
      digest,
      receipts: result.map((r) => [
        r.id,
        r.kind,
        r.outputs.map((o) => [o.id, o.provider, o.position, o.bytes, o.state]),
      ]),
    }),
  );
  release();
}
