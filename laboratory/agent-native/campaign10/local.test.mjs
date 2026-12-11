import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { start } from '../../../redown-mini/src/worker.mjs';
import { createConfig, configKey } from '../../../redown-mini/src/config.mjs';
import { createOperations, journalKey } from '../../../redown-mini/src/operations.mjs';
import { equalData, screenshotPlan, screenshotManifest } from '../../../redown-mini/src/contract.mjs';

const readJSON = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const catalog = await readJSON('./vectors.json');
const fixtures = await readJSON('../campaign8/scenarios.json');
const png = await readFile(new URL('../../../' + fixtures.sourceByteOracle.fixture, import.meta.url));
const wire = 'data:image/png;base64,' + png.toString('base64');
const { version } = await readJSON('../../../redown-mini/src/manifest.json');
const extensionId = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const shelf = { id: extensionId, url: 'chrome-extension://' + extensionId + '/shelf.html' };
const command = 'screenshot.capture.alt-q';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bytesOnWire = url => Buffer.from(url.split(',')[1], 'base64');
const sameSize = Buffer.from(png);
sameSize[sameSize.length - 1] ^= 1;
assert.equal(hash(png), fixtures.sourceByteOracle.sha256);

function memory() {
  const data = {};
  return {
    data,
    get: async key => ({ [key]: structuredClone(data[key]) }),
    set: async values => Object.assign(data, structuredClone(values))
  };
}

function event() {
  const listeners = new Set();
  return {
    addListener: listener => listeners.add(listener),
    removeListener: listener => listeners.delete(listener),
    fire: (...args) => [...listeners].map(listener => listener(...args)).at(-1)
  };
}

function fileOracle(result, receipt, expectedCount) {
  assert.equal(result.length, expectedCount, 'exact effect count');
  assert.ok(receipt, 'durable receipt required');
  assert.equal(receipt.outputs.length, expectedCount);
  for (const [index, input] of result.entries()) {
    const output = receipt.outputs[index];
    assert.match(input.filename, /^ReDown-Mini\/.*-[0-9a-f-]{36}-[1-4]\.png$/u);
    assert.equal(output.filename, input.filename, 'target must match receipt');
    assert.equal(hash(bytesOnWire(input.url)), fixtures.sourceByteOracle.sha256, 'independent wire digest');
    assert.equal(output.sha256, fixtures.sourceByteOracle.sha256, 'recorded digest');
    assert.equal(output.bytes, png.length);
    assert.equal(input.conflictAction, 'uniquify');
  }
}

async function settle(condition) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const value = await condition();
    if (value) return value;
    await delay(5);
  }
  throw Error('Timed out waiting for fixture settlement');
}

function browser(lane = '') {
  const storage = memory(), downloads = [], items = [];
  const tab = { id: 3, windowId: 2, url: catalog.site };
  const info = { menuItemId: 'redown-mini.local.0', pageUrl: tab.url, linkUrl: 'https://child.example.test/fixture.png' };
  let captureCalls = 0, acquireCalls = 0, menu, sequence = 0;
  const createItem = (input, overrides = {}) => ({
    id: ++sequence, filename: '/isolated/' + input.filename, byExtensionId: extensionId,
    url: input.url, state: 'complete', fileSize: png.length, ...overrides
  });
  const api = {
    runtime: {
      id: extensionId, getManifest: () => ({ version }),
      getURL: name => 'chrome-extension://' + extensionId + '/' + name,
      onMessage: event(), onInstalled: event(), onStartup: event()
    },
    contextMenus: {
      onClicked: event(), removeAll: done => { menu = null; done(); },
      create: (parameters, ack) => { menu = parameters; ack(); }
    },
    commands: { onCommand: event(), getAll: async () => [] },
    sidePanel: { setPanelBehavior: async () => {} },
    windows: { onFocusChanged: event(), getLastFocused: async () => ({ focused: true, id: 2 }) },
    tabs: {
      onActivated: event(), onUpdated: event(),
      query: async () => [tab],
      captureVisibleTab: async (id, options) => {
        assert.deepEqual([id, options], [2, { format: 'png' }]);
        captureCalls++;
        if (lane === 'ABA') {
          api.tabs.onActivated.fire({ windowId: 2, tabId: 4 });
          api.tabs.onActivated.fire({ windowId: 2, tabId: 3 });
        }
        return wire;
      }
    },
    scripting: {
      executeScript: async request => {
        assert.equal(request.target.tabId, tab.id);
        const [source, frame, bound] = request.args ?? [];
        if (source) {
          acquireCalls++;
          assert.equal(frame, tab.url);
          assert.equal(source, info.srcUrl || info.linkUrl);
          assert.ok(bound <= 12 * 1024 * 1024);
          return [{ documentId: 'original-document', result: { data: wire } }];
        }
        return [{ documentId: lane === 'X-SS-STALE' && captureCalls ? 'another-document' : 'original-document',
          result: tab.url }];
      }
    },
    storage: { local: storage },
    downloads: {
      onChanged: event(),
      download: async input => {
        downloads.push(input);
        const row = storage.data[journalKey].at(-1);
        assert.ok(row.outputs.some(output => output.filename === input.filename && output.state === 'submitted'),
          'reopen durable intent before simulated external acceptance');
        if (lane !== 'X-NONE') items.push(createItem(input, {
          ...(lane === 'X-OTHER' ? { byExtensionId: 'foreign' } : {}),
          ...(lane === 'X-LENGTH' ? { fileSize: png.length + 1 } : {})
        }));
        if (lane === 'X-MANY') items.push(createItem(input));
        if (['X-ONE','X-NONE','X-OTHER','X-MANY','X-LENGTH'].includes(lane)) throw Error('lost browser reply');
        return items.at(-1).id;
      },
      search: async ({ filenameRegex, limit }) => items.filter(item => new RegExp(filenameRegex).test(item.filename)).slice(0, limit)
    }
  };
  return {
    api, storage, tab, info, downloads, items, createItem,
    counts: () => ({ captureCalls, acquireCalls }),
    menu: () => menu,
    send: (message, sender = shelf) => new Promise(resolve => {
      if (api.runtime.onMessage.fire(message, sender, resolve) === false) resolve(null);
    })
  };
}

for (const vector of catalog.vectors) {
  for (const route of vector.routes) {
    test(`${vector.id}/${route}`, async () => {
      const fixture = browser(vector.id);
      const engine = start(fixture.api);
      if (vector.id === 'X-SS-EMPTY') {
        const draft = await fixture.send({ kind: 'screenshot', action: 'preview', text: '{"schemaVersion":1,"rules":[]}' });
        await fixture.send({ kind: 'screenshot', action: 'commit', target: draft.value.id, revision: 0 });
      }
      if (route === 'screenshot') fixture.api.commands.onCommand.fire(command, fixture.tab);
      else {
        if (vector.id === 'X-RC-PAGE') delete fixture.info.linkUrl;
        if (vector.id === 'X-RC-STALE') fixture.info.menuItemId = 'redown-mini.local.99';
        fixture.api.contextMenus.onClicked.fire(fixture.info, fixture.tab);
      }
      const expected = vector.expected;
      const receipt = await settle(async () => {
        const [row] = await engine.operations.list();
        const state = row?.outputs[0]?.state ?? row?.state;
        return ['complete', 'uncertain', 'failed', 'rejected'].includes(state) && row;
      });
      if (expected.code) assert.equal(receipt.code, expected.code);
      if (expected.state) assert.equal(receipt.outputs[0]?.state, expected.state);
      if (expected.captureCalls !== undefined) assert.equal(fixture.counts().captureCalls, expected.captureCalls);
      if (['X-NONE','X-OTHER','X-MANY','X-ONE'].includes(vector.id)) assert.equal(fixture.items.length,
        { 'X-NONE': 0, 'X-OTHER': 1, 'X-MANY': 2, 'X-ONE': 1 }[vector.id]);
      fileOracle(fixture.downloads, receipt, expected.submissions);
      await delay(5);
      if (expected.later) fixture.items.push(fixture.createItem(fixture.downloads[0]));
      const recycled = createOperations(fixture.storage, fixture.api.downloads, { extensionId });
      await recycled.reconcile();
      const [reopened] = await recycled.list();
      assert.equal(reopened.id, receipt.id);
      if (expected.later) assert.equal(reopened.outputs[0].state, expected.later);
      assert.equal(fixture.downloads.length, expected.submissions, 'restart never resubmits');
    });
  }
}

for (const [kind, source] of Object.entries({ screenshot: fixtures.screenshotManifest, menu: fixtures.menuManifest })) {
  test(`X-${kind === 'screenshot' ? 'SSM' : 'MM'}-LOCAL`, async () => {
    const f = browser();
    start(f.api);
    const first = await f.send({ action: 'status' });
    assert.equal(first.value.config[kind].revision, 0);
    assert.equal(first.value.menuReady, true);
    assert.deepEqual(f.menu().contexts, ['image', 'link', 'video', 'audio']);
    assert.equal(await f.send({ action: 'status' }, { ...shelf, url: 'https://host.test/' }), null);
    const { value: preview } = await f.send({ kind, action: 'preview', text: JSON.stringify(source) });
    const reopened = newConfig(f.storage);
    assert.equal((await reopened.read())[kind].revision, 0);
    const { value: applied } = await f.send({ kind, action: 'commit', target: preview.id, revision: 0 });
    assert.equal(applied.after, 1);
    const result = await f.send({ kind, action: 'export' });
    const exported = JSON.parse(result.value.text);
    if (kind === 'screenshot') assert.deepEqual(exported.rules, source.rules);
    else assert.deepEqual(exported, { ...source, exportedProductVersion: version });
    assert.equal((await reopened.read())[kind].revision, 1);
    const replayed = await f.send({ kind, action: 'commit', target: preview.id, revision: 0 });
    assert.deepEqual(replayed.value, applied);
    assert.equal(f.downloads.length, 0);
  });
}

const newConfig = storage => createConfig(storage, { version });

test('X-MM-UNDO, stale B leaves successful A preimage', async () => {
  const store = memory();
  const config = newConfig(store);
  const change = async () => {
    const manifest = structuredClone(fixtures.menuManifest);
    manifest.preferences.show.flat = true;
    return config.applyAction({ kind: 'menu', action: 'preview', text: JSON.stringify(manifest) });
  };
  const a = await change();
  await config.applyAction({ kind: 'menu', action: 'commit', target: a.id, revision: 0 });
  const b = await change();
  const before = structuredClone(store.data[configKey]);
  await assert.rejects(config.applyAction({ kind: 'menu', action: 'commit', target: b.id, revision: 0 }),
    { code: 'CONFIG_REVISION_CHANGED' });
  assert.deepEqual(store.data[configKey], before);
  await config.applyAction({ kind: 'menu', action: 'undo', target: a.id, revision: 1 });
  assert.equal((await newConfig(store).read()).menu.value.preferences.show.flat, false);
});

test('X-MANIFEST-REMOTE, mixed target or rich Menu cannot freeze a draft', async () => {
  const store = memory();
  const config = newConfig(store);
  const manifest = structuredClone(fixtures.screenshotManifest);
  manifest.rules[0].destinations.push({ provider: 'dropbox', accountId: 'fixture' });
  await assert.rejects(config.applyAction({ kind: 'screenshot', action: 'preview', text: JSON.stringify(manifest) }),
    { code: 'PROVIDER_UNSUPPORTED' });
  const menu = { ...fixtures.menuManifest, bindings: [{ slot: 'x' }] };
  await assert.rejects(config.applyAction({ kind: 'menu', action: 'preview', text: JSON.stringify(menu) }),
    { code: 'MENU_SCOPE_UNSUPPORTED' });
  assert.deepEqual(store.data, {});
});

test('rule partition, retired Automatic, absent shortcut and dedup multiplicity', () => {
  const base = fixtures.screenshotManifest.rules[0];
  const rules = [base, { ...base, websites: [{ kind: 'domain', value: 'EXAMPLE.TEST.' }] },
    { ...base, websites: [{ kind: 'url', value: catalog.site }], shortcut: command },
    { ...base, shortcut: 'screenshot.capture.ctrl-shift-y' }];
  const config = screenshotManifest('\uFEFF' + JSON.stringify({ schemaVersion: 1, automaticRule: 0, rules }));
  assert.deepEqual(screenshotPlan(config, 1, catalog.site, command), [[1, 2]]);
  assert.deepEqual(screenshotPlan({ ...config, dedup: false }, 1, catalog.site, command), [[1], [2]]);
  assert.throws(() => screenshotPlan(config, 1, 'https://wrongexample.test/', command), { code: 'SCREENSHOT_NO_MATCHING_RULES' });
  assert.throws(() => screenshotManifest(JSON.stringify({ schemaVersion: 1, rules, activeCardLimit: 1 })),
    { code: 'SCREENSHOT_CARD_LIMIT_EXCEEDED' });
});

test('independent oracle rejects wrong expected result, corruption, duplicate, absent receipt or target drift', async () => {
  const f = browser();
  const engine = start(f.api);
  f.info.srcUrl = 'https://child.example.test/selected.png';
  f.api.contextMenus.onClicked.fire(f.info, f.tab);
  const row = await settle(async () => (await engine.operations.list()).find(row => row.state === 'complete'));
  const [effect] = f.downloads;
  fileOracle([effect], row, 1);
  assert.throws(() => fileOracle([effect], row, 0));
  assert.throws(() => fileOracle([], row, 1));
  assert.throws(() => fileOracle([effect, effect], row, 1));
  assert.throws(() => fileOracle([effect], null, 1));
  assert.throws(() => fileOracle([{ ...effect, filename: effect.filename.replace('selected', 'wrong') }], row, 1));
  assert.throws(() => fileOracle([{ ...effect, url: 'data:image/png;base64,' + sameSize.toString('base64') }], row, 1));
});

test('tab activation ABA fences screenshot with matching final document', async () => {
  const f = browser('ABA');
  const engine = start(f.api);
  f.api.commands.onCommand.fire(command, f.tab);
  const row = await settle(async () => (await engine.operations.list()).find(item => item.state === 'rejected'));
  assert.equal(row.code, 'SCREENSHOT_DOCUMENT_CHANGED');
  assert.equal(f.counts().captureCalls, 1);
  fileOracle(f.downloads, row, 0);
});

test('native fixed reader rejects redirect, excess body and stale frame before a Local request', async () => {
  const f = browser();
  const engine = start(f.api);
  let fixtureResponse;
  let actualReads = 0;
  const task = f.api.scripting.executeScript;
  f.api.scripting.executeScript = async request => {
    if (!request.args) return task(request);
    const originalLocation = globalThis.location;
    const originalFetch = globalThis.fetch;
    globalThis.location = { href: fixtureResponse === 'stale' ? f.tab.url + '/changed' : f.tab.url };
    globalThis.fetch = async (url, options) => {
      actualReads++;
      assert.equal(url, f.info.linkUrl);
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'error');
      if (fixtureResponse === 'redirect') throw Error('redirect rejected by browser');
      return new Response(new Uint8Array(12 * 1024 * 1024 + 1));
    };
    try {
      return [{ documentId: 'original-document', result: await request.func(...request.args) }];
    } finally {
      globalThis.location = originalLocation;
      globalThis.fetch = originalFetch;
    }
  };
  for (const [fixture, code] of [['redirect', 'SOURCE_UNAVAILABLE'], ['oversize', 'SOURCE_TOO_LARGE'],
    ['stale', 'SOURCE_DOCUMENT_CHANGED']]) {
    fixtureResponse = fixture;
    f.api.contextMenus.onClicked.fire(f.info, f.tab);
    const row = await settle(async () => (await engine.operations.list()).find(entry => entry.code === code));
    fileOracle(f.downloads, row, 0);
  }
  assert.equal(actualReads, 2);
});

test('update preserves existing menu, screenshot revision and Undo while stamping current export', async () => {
  const store = memory();
  const earlier = createConfig(store, { version: '0.1.0' });
  const menu = structuredClone(fixtures.menuManifest);
  menu.preferences.show.flat = true;
  const pending = await earlier.applyAction({ kind: 'menu', action: 'preview', text: JSON.stringify(menu) });
  await earlier.applyAction({ kind: 'menu', action: 'commit', target: pending.id, revision: 0 });
  const updated = newConfig(store);
  assert.equal((await updated.read()).screenshot.revision, 0);
  assert.equal((await updated.read()).menu.value.preferences.show.flat, true);
  const result = await updated.applyAction({ kind: 'menu', action: 'export' });
  assert.equal(JSON.parse(result.text).exportedProductVersion, version);
  await updated.applyAction({ kind: 'menu', action: 'undo', target: pending.id, revision: 1 });
  assert.equal((await updated.read()).menu.value.preferences.show.flat, false);
});

test('X-STORAGE-ORDER, semantic Chrome storage readback preserves manifests and saves', async () => {
  function sortedObjects(value) {
    if (Array.isArray(value)) return value.map(sortedObjects);
    if (value && typeof value === 'object') return Object.fromEntries(
      Object.keys(value).sort().map(key => [key, sortedObjects(value[key])])
    );
    return value;
  }
  const f = browser();
  const get = f.storage.get;
  f.storage.get = async key => sortedObjects(await get(key));
  const engine = start(f.api);
  const data = structuredClone(fixtures.screenshotManifest);
  data.rules.push({ ...data.rules[0], name: 'Another rule' });
  const preview = await f.send({ kind: 'screenshot', action: 'preview', text: JSON.stringify(data) });
  assert.equal(preview.ok, true);
  const applied = await f.send({ kind: 'screenshot', action: 'commit', target: preview.value.id, revision: 0 });
  assert.equal(applied.ok, true);
  assert.deepEqual((await newConfig(f.storage).read()).screenshot.value.rules.map(rule => rule.name),
    ['Example Local', 'Another rule']);
  f.api.commands.onCommand.fire(command, f.tab);
  const [row] = await settle(async () => {
    const rows = await engine.operations.list();
    return rows[0]?.state === 'complete' && rows;
  });
  fileOracle(f.downloads, row, 1);
});

test('structured readback keeps exact values, key set and ordered arrays', () => {
  assert.equal(equalData({ proof: 'sha256', target: ['first', 'second'] },
    { target: ['first', 'second'], proof: 'sha256' }), true);
  assert.equal(equalData({ proof: 'sha256' }, { proof: 'wrong' }), false);
  assert.equal(equalData({ proof: 'sha256' }, {}), false);
  assert.equal(equalData({ target: ['first', 'second'] }, { target: ['second', 'first'] }), false);
});
