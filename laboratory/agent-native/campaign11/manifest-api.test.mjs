import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { apiVersion, commandRequest, help, runOffline, validateRequest } from '../../../redown-mini/src/api.mjs';
import { configKey, createConfig } from '../../../redown-mini/src/config.mjs';
import { initialMenu } from '../../../redown-mini/src/contract.mjs';
import { inspectManifest } from '../../../redown-mini/src/portable.mjs';
import { start } from '../../../redown-mini/src/worker.mjs';
import { parseScreenshotManifest, screenshotManifestJson } from '../../../src/screenshot/rules.mjs';
import { parseManifest } from '../../../src/manifest/schema.mjs';
import { createManifestPreferences } from '../../../src/manifest/local-preferences.mjs';
import { exportMenuManifest } from '../../../src/manifest/export.mjs';

const local = { schemaVersion: 1, rules: [{ name: 'Local snapshots', active: true, websites: [],
  destinations: [{ provider: 'local' }] }] };
const shot = structuredClone(local);
shot.rules[0].destinations.push({ provider: 'onedrive', accountId: 'example-account',
  rootId: 'example-drive', location: 'general-cloud' });
const menu = initialMenu('3.35.21');
menu.bindings.push({ slot: 'bucket-1', provider: 'cloudflare', accountHint: 'example',
  connectionHint: 'cloudflare:example', bucketName: 'fixtures' });
menu.simple.push({ id: 'first', presentationId: 'prior-local-ID', target: { slot: 'bucket-1', prefix: 'f/' },
  label: 'Fixtures', quick: true, levels: { 'f/': { hidden: true } } });
menu.narrow.push({ id: 'second', target: { slot: 'bucket-1', prefix: 'f/' }, visibilityMode: 'custom' });
menu.depth.push({ target: { slot: 'bucket-1', prefix: '' }, maxDepth: 4 });
menu.preferences.defaultTarget = menu.simple[0].target;
menu.preferences.theme = 'light';

function constEvent() {
  const callbacks = [];
  return { addListener: fn => callbacks.push(fn), removeListener: fn => callbacks.splice(callbacks.indexOf(fn), 1), callbacks };
}

function harness(seed = {}) {
  const data = structuredClone(seed);
  let writes = 0;
  let downloadSearches = 0;
  let menuWrites = 0;
  let rejectWrite = false;
  const storage = {
    get: async key => ({ [key]: structuredClone(data[key]) }),
    async set(update) {
      if (rejectWrite) throw Error('disk unavailable');
      writes++;
      Object.assign(data, structuredClone(update));
    }
  };
  const id = 'synthetic-mini';
  const url = 'chrome-extension://synthetic-mini/shelf.html';
  const make = () => ({
    runtime: { id, getManifest: () => ({ version: '0.1.6' }), getURL: () => url,
      onMessage: constEvent(), onInstalled: constEvent(), onStartup: constEvent() },
    storage: { local: storage },
    commands: { onCommand: constEvent(), getAll: async () => [{ name: 'screenshot.capture.alt-q', shortcut: 'Alt+Q' }] },
    contextMenus: { onClicked: constEvent(), create(_, callback) { menuWrites++; callback(); },
      removeAll(callback) { menuWrites++; callback(); } },
    downloads: { onChanged: constEvent(), search: async () => { downloadSearches++; return []; } }
  });
  function open() {
    const api = make();
    start(api);
    const [handler] = api.runtime.onMessage.callbacks;
    return { handler, request(operation, params = {}) {
      return new Promise(resolve => {
        assert.equal(handler({ version: apiVersion, operation, params }, { id, url }, resolve), true);
      });
    } };
  }
  return { open, data, storage, fail: () => { rejectWrite = true; },
    effects: () => ({ writes, downloadSearches, menuWrites }) };
}

test('Regular parses both formats before and after Mini rich-intent stage and exact export', async t => {
  const { request } = harness().open();
  const shotsFromRegular = screenshotManifestJson(parseScreenshotManifest(JSON.stringify(shot)), { bounded: true });
  for (const [kind, text, parse] of [
    ['screenshot', '\uFEFF' + shotsFromRegular, parseScreenshotManifest],
    ['menu', JSON.stringify(parseManifest(JSON.stringify(menu))), parseManifest]
  ]) await t.test(kind, async () => {
    assert.doesNotThrow(() => parse(text));
    const checked = await request('manifest.validate', { kind, text });
    assert.equal(checked.ok, true);
    assert.equal(checked.value.ready, false);
    const preview = (await request('manifest.preview', { kind, text })).value;
    const blocked = await request('manifest.apply', { kind, target: preview.id, confirmed: true, revision: preview.revision });
    assert.equal(blocked.code, 'MANIFEST_ACTIVATION_UNAVAILABLE');
    const exported = (await request('manifest.export', { kind, view: 'staged' })).value;
    assert.equal(exported.text, text);
    assert.doesNotThrow(() => parse(exported.text));
    assert.equal((await request('status')).value.config[kind].revision, 0);
  });
});

test('Regular fresh Local-only Menu export previews and applies with inactive default metadata retained', async () => {
  const value = exportMenuManifest({
    product: { localRouting: true },
    configs: { simple: { destinations: [] }, nested: { destinations: [] }, depth: { scopes: [] } }
  });
  const text = JSON.stringify(value);
  const h = harness();
  const { request } = h.open();
  const { value: preview } = await request('manifest.preview', { kind: 'menu', text });
  assert.equal(preview.ready, true);
  assert.ok(preview.inactive.includes('$.preferences.recovery'));
  assert.equal(h.effects().menuWrites, 0);
  const params = { kind: 'menu', target: preview.id, revision: 0, confirmed: true };
  const applied = await request('manifest.apply', params);
  assert.equal(applied.value.menuReady, true);
  assert.equal(h.effects().menuWrites, 2);
  const noSecondWrite = h.effects();
  assert.equal((await request('manifest.apply', params)).value.after, 1);
  assert.deepEqual(h.effects(), noSecondWrite);
  assert.equal((await request('manifest.export', { kind: 'menu' })).value.text, text);
  assert.doesNotThrow(() => parseManifest(text));
});

test('Regular default full preference snapshot is portable; customized intent stays staged', async () => {
  const original = createManifestPreferences({
    storage: { get: async () => ({}), getKeys: async () => [] },
    current: { readHistoryPreferences: async () => ({ range: 'all', previews: 'all', timezone: 'UTC' }) },
    queue: { queuePolicy: async () => ({ normalMinutes: 60, errorMinutes: 60, keepErrors: false }), policy: async () => ({ cap: null }) },
    shortcuts: { read: async () => ({ 'explorer.resetPanelSplit': 'Ctrl+Shift+F9',
      'explorer.focusSearch': 'Ctrl+Shift+F7', 'file.refreshExplorer': null }) }
  });
  const preferences = await original.read();
  assert.equal(Object.keys(preferences).length, 16);
  const raw = exportMenuManifest({ product: { localRouting: true },
    configs: { simple: {}, nested: {}, depth: {} } }, undefined, preferences);
  const { request } = harness().open();
  const text = JSON.stringify(raw);
  const available = await request('manifest.validate', { kind: 'menu', text });
  assert.equal(available.value.ready, true);
  assert.equal(available.value.inactive.filter(path => path.startsWith('$.preferences.localPreferences.')).length, 16);
  raw.preferences.localPreferences.palette.id = 'ocean-blue';
  raw.preferences.localPreferences.historyFields.providers.google = { proof: false };
  raw.preferences.localPreferences.queue.normalMinutes = null;
  const customized = JSON.stringify(raw);
  assert.doesNotThrow(() => parseManifest(customized));
  const preview = (await request('manifest.preview', { kind: 'menu', text: customized })).value;
  assert.deepEqual(new Set(preview.unavailable), new Set(['$.preferences.localPreferences.palette',
    '$.preferences.localPreferences.historyFields', '$.preferences.localPreferences.queue']));
  assert.equal((await request('manifest.export', { kind: 'menu', view: 'staged' })).value.text, customized);
  raw.preferences.localPreferences.historyFields.providers.google.proof = true;
  assert.throws(() => parseManifest(JSON.stringify(raw)));
  assert.equal((await request('manifest.validate', { kind: 'menu', text: JSON.stringify(raw) })).field,
    '$.preferences.localPreferences.historyFields');
});

test('Screenshot preview, confirmation, semantic no-op, discard, restart and Undo preserve state', async () => {
  const h = harness();
  const { request } = h.open();
  const text = JSON.stringify(local);
  const p = (await request('manifest.preview', { kind: 'screenshot', text })).value;
  const params = { kind: 'screenshot', target: p.id, revision: 0, confirmed: true };
  assert.equal((await request('manifest.apply', { ...params, confirmed: false })).code, 'INVALID_REQUEST');
  assert.equal((await request('manifest.apply', params)).value.after, 1);
  const { request: again } = h.open();
  const p2 = (await again('manifest.preview', { kind: 'screenshot', text: JSON.stringify(local, null, 2) })).value;
  assert.equal((await again('manifest.apply', { ...params, target: p2.id })).code, 'CONFIG_REVISION_CHANGED');
  const noChange = await again('manifest.apply', { ...params, target: p2.id, revision: 1 });
  assert.equal(noChange.value.unchanged, true);
  assert.equal((await again('status')).value.config.screenshot.undo, p.id);
  const { value: staged } = await again('manifest.preview', { kind: 'screenshot', text });
  assert.equal((await again('manifest.discard', { kind: 'screenshot', target: staged.id, revision: 1 })).ok, true);
  assert.equal((await again('manifest.export', { kind: 'screenshot', view: 'staged' })).code, 'PREVIEW_UNAVAILABLE');
  assert.equal((await again('manifest.undo', { ...params, revision: 1 })).value.after, 2);
  const active = (await again('manifest.export', { kind: 'screenshot' })).value.text;
  assert.equal(parseScreenshotManifest(active).rules[0].name, 'Default Screenshots');
});

test('exact preview content is fenced and storage failure preserves a pending draft', async () => {
  const h = harness();
  const { request } = h.open();
  const { value: preview } = await request('manifest.preview', { kind: 'screenshot', text: JSON.stringify(local) });
  const params = { kind: 'screenshot', target: preview.id, revision: 0, confirmed: true };
  const config = h.data[configKey];
  const previous = config.screenshot.preview.intent;
  config.screenshot.preview.intent = '{ "schemaVersion": 1, "rules": [] }';
  assert.equal((await request('manifest.apply', params)).code, 'PREVIEW_UNAVAILABLE');
  config.screenshot.preview.intent = previous;
  h.fail();
  assert.equal((await request('manifest.apply', params)).code, 'CONFIG_WRITE_UNAVAILABLE');
  assert.equal((await request('status')).value.config.screenshot.preview.id, preview.id);
});

test('V1 existing config and Undo remain usable by the typed v1 API on restart', async () => {
  const h = harness();
  const v1 = createConfig(h.storage, { version: '0.1.2' });
  const draft = await v1.applyAction({ kind: 'screenshot', action: 'preview', text: JSON.stringify(local) });
  await v1.applyAction({ kind: 'screenshot', action: 'commit', target: draft.id, revision: 0 });
  const v2 = h.open();
  assert.equal((await v2.request('status')).value.config.screenshot.revision, 1);
  assert.equal((await v2.request('manifest.undo', { kind: 'screenshot',
    target: draft.id, revision: 1, confirmed: true })).value.after, 2);
});

test('manifest paths identify invalid data, reject pollution and preserve BOM policy', () => {
  for (const [kind, input, code, path] of [
    ['menu', '\uFEFF' + JSON.stringify(menu), 'MANIFEST_INVALID', '$'],
    ['menu', '{"__proto__":{}, "schemaVersion":1}', 'MANIFEST_INVALID', '$'],
    ['menu', JSON.stringify({ ...menu, schemaVersion: 2 }), 'MANIFEST_VERSION_UNSUPPORTED', '$.schemaVersion'],
    ['menu', JSON.stringify({ ...menu, simple: [{ ...menu.simple[0], target: { slot: 'missing', prefix: '' } }] }),
      'MANIFEST_INVALID', '$.simple[0].target.slot'],
    ['menu', JSON.stringify({ ...menu, simple: [{ ...menu.simple[0], target: { slot: 'bucket-1', prefix: 'f' } }] }),
      'MANIFEST_INVALID', '$.simple[0].target.prefix'],
    ['screenshot', JSON.stringify({ ...local, activeCardLimit: 5 }), 'MANIFEST_INVALID', '$.activeCardLimit'],
    ['screenshot', JSON.stringify({ ...local, extra: 'no' }), 'MANIFEST_INVALID', '$.extra']
  ]) assert.throws(() => inspectManifest(kind, input), { code, field: path });
});

test('one installed registry fences sender and input, and read operations leave state alone', async () => {
  const h = harness();
  const { request, handler } = h.open();
  const message = { version: 1, operation: 'status', params: {} };
  for (const sender of [
    { id: 'synthetic-mini', url: 'https://example.test' },
    { id: 'foreign', url: 'chrome-extension://synthetic-mini/shelf.html' }
  ]) assert.equal(handler(message, sender, () => assert.fail('unauthorized response')), false);
  assert.equal((await request('status')).value.menuReady, false);
  assert.equal((await request('operations.list')).ok, true);
  assert.equal((await request('connections.list')).value[0].provider, 'local');
  assert.equal((await request('diagnostics', { operationId: 'missing' })).code, 'OPERATION_UNAVAILABLE');
  assert.deepEqual(h.effects(), { writes: 0, downloadSearches: 0, menuWrites: 0 });
  for (const [command, code] of [
    ['status {"extra":true}', 'INVALID_REQUEST'],
    ['status {"__proto__":true}', 'INVALID_REQUEST'],
    ['status []', 'INVALID_REQUEST'],
    ['status ; touch file', 'COMMAND_INVALID'],
    ['unknown', 'OPERATION_UNSUPPORTED'],
    ['settings.set {"name":"screenshot.dedup","value":1,"revision":0}', 'INVALID_REQUEST']
  ]) assert.throws(() => commandRequest(command), { code });
  assert.throws(() => runOffline(commandRequest('status')), { code: 'INSTALLED_OPERATION_REQUIRED' });
  assert.deepEqual((await request('help')).value, runOffline(commandRequest('help')));
  assert.equal(new Set(help().map(row => row.id)).size, help().length);
  assert.throws(() => validateRequest({ version: 2, operation: 'help', params: {} }), { code: 'INVALID_REQUEST' });
});

test('console settings stage the existing authoring surface and keep virgin Local behavior', async () => {
  const { request } = harness().open();
  const requestData = commandRequest('settings.set {"name":"screenshot.dedup","value":false,"revision":0}');
  const { value: preview } = await request(requestData.operation, requestData.params);
  assert.equal(preview.ready, true);
  assert.equal((await request('settings.set', requestData.params)).code, 'PREVIEW_ALREADY_STAGED');
  assert.equal((await request('settings.get', { name: 'screenshot.dedup' })).value.value, true);
  const apply = { kind: 'screenshot', target: preview.id, revision: 0, confirmed: true };
  assert.equal((await request('manifest.apply', apply)).value.after, 1);
  assert.equal((await request('settings.get', { name: 'screenshot.dedup' })).value.value, false);
  const plan = await request('rules.explain', { url: 'https://local-fixture.test/', command: 'screenshot.capture.alt-q' });
  assert.deepEqual(plan.value.claims, [[0]]);
  assert.equal((await request('rules.list')).value.rules.length, 1);
});

test('offline CLI validates a real checked-in fixture and rejects installed commands', async () => {
  const cli = new URL('../../../redown-mini/cli.mjs', import.meta.url);
  const fixture = new URL('../campaign8/scenarios.json', import.meta.url);
  const input = JSON.parse(await readFile(fixture));
  const command = 'manifest.validate ' + JSON.stringify({ kind: 'screenshot', text: JSON.stringify(input.screenshotManifest) });
  const result = spawnSync(process.execPath, [cli.pathname, command], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).value.ready, true);
  const denied = spawnSync(process.execPath, [cli.pathname, 'operations.reconcile'], { encoding: 'utf8' });
  assert.equal(denied.status, 1);
  assert.equal(JSON.parse(denied.stderr).code, 'INSTALLED_OPERATION_REQUIRED');
});
