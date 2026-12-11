import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { createApi, apiVersion } from '../../../redown-mini/src/api.mjs';
import { createMenu } from '../../../redown-mini/src/browser.mjs';
import { createConfig } from '../../../redown-mini/src/config.mjs';
import { defaultLocalDownloads, menuProjection, relativePath, screenshotOutputs } from '../../../redown-mini/src/destinations.mjs';
import { createOperations, journalKey } from '../../../redown-mini/src/operations.mjs';
import { compareManifests, convertManifest, inspectManifest, recombineManifest } from '../../../redown-mini/src/portable.mjs';

const fixture = name => readFile(new URL('fixtures/' + name + '.json', import.meta.url), 'utf8');
const calls = ['local:general', 'local:redown', 'google:general-cloud', 'google:redown-folder'];
const ready = Object.fromEntries(['general-cloud', 'redown-folder'].map((id, i) =>
  [id, { accountId: 'fixture-drive-actor', parentId: 'parent-' + i, epoch: 'fixture-epoch' }]));
const leaves = nodes => nodes.flatMap(node => node.children ? leaves(node.children) : [node.provider + ':' + node.id]);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function storage() {
  const data = {};
  return { data, async get(key) { return { [key]: structuredClone(data[key]) }; },
    async set(update) { Object.assign(data, structuredClone(update)); } };
}

const menuAll = JSON.parse(await fixture('menu-all'));
const screenshotAll = JSON.parse(await fixture('screenshot-all'));
const screenshotLocalText = await fixture('screenshot-local');

test('all 16 selections and all four independent Drive readiness masks order and group the same leaves', () => {
  for (let mask = 0; mask < 16; mask++) for (let readiness = 0; readiness < 4; readiness++) {
    const value = structuredClone(menuAll);
    const positions = [...value.localDownloads.positions, ...value.googleDrive.positions];
    positions.forEach((row, index) => { row.enabled = Boolean(mask & (1 << index)); });
    const session = Object.fromEntries(Object.entries(ready).filter(([,], index) => readiness & (1 << index)));
    const expected = calls.filter((_, index) => Boolean(mask & (1 << index)) &&
      (index < 2 || Boolean(readiness & (1 << (index - 2)))));
    const tree = menuProjection(value, session);
    assert.deepEqual(leaves(tree), expected, `mask ${mask} readiness ${readiness}`);
    if (expected.length > 1) {
      assert.equal(tree[0].title, 'ReDown');
      const groups = tree[0].children.filter(row => row.children);
      assert.equal(groups.length, Number(expected.filter(row => row.startsWith('local:')).length === 2) +
        Number(expected.filter(row => row.startsWith('google:')).length === 2));
    } else assert.equal(tree.length, expected.length);
  }
});

test('beginner screenshot follows individual and mixed checkbox intent, reports unavailable, exports and returns to defaults on Undo', async () => {
  const disk = storage();
  const config = createConfig(disk, { version: '0.1.8' });
  let session = {};
  let preparations = 0;
  const google = {
    readiness: () => session,
    status: () => ({ state: session['general-cloud'] ? 'connected' : 'disconnected', folderReady: Boolean(session['redown-folder']) }),
    async connect() { session = { 'general-cloud': ready['general-cloud'] }; },
    async prepareFolder() { preparations++; session = ready; }
  };
  const dispatch = createApi({ config, google, menu: { project: async () => {}, ready: () => true },
    assignments: async () => [], operations: { list: async () => [] }, version: '0.1.8' });
  const call = (operation, params = {}) => dispatch({ version: apiVersion, operation, params }, 'shelf');
  const explain = () => call('rules.explain', { url: 'https://fixture.test/', command: 'screenshot.capture.alt-q' });
  const selected = async () => (await explain()).outputs.map(row => row.provider + ':' + row.id);
  async function set(position, enabled) {
    const [provider, id] = position.split(':');
    const revision = (await config.read()).menu.revision;
    return call('destinations.set', { provider, id, enabled, revision, confirmed: true });
  }
  assert.deepEqual(await selected(), [calls[1]]);
  await set(calls[1], false);
  await assert.rejects(explain, { code: 'SCREENSHOT_DESTINATION_DISABLED' });
  await set(calls[0], true);
  assert.deepEqual(await selected(), [calls[0]]);
  await set(calls[0], false);
  await call('google.connect', { confirmed: true });
  assert.equal(preparations, 0);
  await set(calls[2], true);
  assert.deepEqual(await selected(), [calls[2]]);
  await set(calls[2], false);
  await set(calls[3], true);
  assert.equal(preparations, 1);
  assert.deepEqual(await selected(), [calls[3]]);
  assert.equal((await explain()).outputs[0].code, undefined);
  for (const position of calls.slice(0, 3)) await set(position, true);
  assert.deepEqual(await selected(), calls);
  const exported = await call('manifest.export', { kind: 'screenshot', view: 'effective' });
  const value = inspectManifest('screenshot', exported.text).value;
  assert.equal(value.rules[0].destinations.length, 4);
  assert.deepEqual(value.rules[0].destinations.slice(2).map(row => row.accountId), ['fixture-drive-actor', 'fixture-drive-actor']);
  session = {};
  assert.deepEqual((await explain()).outputs.map(row => row.code ?? null),
    [null, null, 'GOOGLE_DESTINATION_UNAVAILABLE', 'GOOGLE_DESTINATION_UNAVAILABLE']);
  assert.deepEqual((await call('manifest.export', { kind: 'screenshot' })).omitted, ['general-cloud', 'redown-folder']);
  const explicit = JSON.parse(screenshotLocalText);
  explicit.rules[0].destinations = [{ provider: 'local', positionId: 'general' }];
  const text = JSON.stringify(explicit);
  const preview = await call('manifest.preview', { kind: 'screenshot', text });
  await call('manifest.apply', { kind: 'screenshot', revision: preview.revision, target: preview.id, confirmed: true });
  assert.deepEqual(await selected(), [calls[0]]);
  assert.equal((await call('manifest.export', { kind: 'screenshot' })).text, text);
  await call('manifest.undo', { kind: 'screenshot', revision: 1, target: preview.id, confirmed: true });
  await set(calls[1], false);
  assert.deepEqual(await selected(), [calls[0], calls[2], calls[3]]);
});

test('serial Native ACK, Google subtree rejection, stale revision and zero actions', async () => {
  const wire = [];
  const api = { runtime: {}, contextMenus: {
    removeAll: done => { wire.length = 0; done(); },
    create: (spec, done) => {
      wire.push(spec);
      if (spec.title === 'Google Drive') api.runtime.lastError = {};
      done();
      delete api.runtime.lastError;
    }
  } };
  const menu = createMenu(api);
  await assert.rejects(menu.project(1, menuAll, ready), { code: 'MENU_PARTIAL_ACK' });
  assert.deepEqual(wire.map(row => row.title), ['ReDown', 'Local', 'General Downloads', 'ReDown Folder', 'Google Drive']);
  assert.equal(menu.target(wire[2].id, 1).path, '');
  assert.equal(menu.target(wire[3].id, 1).path, 'ReDown');
  assert.equal(menu.target(wire[4].id, 1), null);
  assert.equal(menu.target(wire[2].id, 2), null);
  const empty = structuredClone(menuAll);
  empty.localDownloads.positions.forEach(row => { row.enabled = false; });
  await menu.project(2, empty, {});
  assert.deepEqual(wire, []);
  assert.equal(menu.ready(2), false);
});

test('portable projection has deterministic hashes and rejects conflicts or missing references', async () => {
  for (const kind of ['menu', 'screenshot']) for (const variant of ['local', 'all']) {
    const original = await fixture(kind + '-' + variant);
    const export1 = await convertManifest(kind, original);
    const export2 = await convertManifest(kind, JSON.stringify(JSON.parse(original)));
    assert.deepEqual(export1, export2);
    assert.equal(JSON.parse(export1.projection).schemaVersion, 1);
    assert.equal(inspectManifest(kind, export1.projection).value?.schemaVersion ?? 1, 1);
    const merged = await recombineManifest(kind, export1.projection, export1.extraction);
    assert.equal(compareManifests(kind, original, merged.text).equal, true);
    const tampered = JSON.parse(export1.projection);
    if (kind === 'menu') tampered.exportedProductVersion = '0.1.8';
    else tampered.dedup = false;
    await assert.rejects(recombineManifest(kind, JSON.stringify(tampered), export1.extraction),
      { code: 'MANIFEST_CONVERSION_CONFLICT' });
  }
  const invalid = structuredClone(screenshotAll);
  invalid.rules[0].destinations[0].positionId = 'missing';
  assert.throws(() => inspectManifest('screenshot', JSON.stringify(invalid)), { code: 'MANIFEST_INVALID' });
});

test('path limits preserve deep portable intent and reject traversal, aliases and cross-platform hazards', () => {
  const deep = Array.from({ length: 21 }, (_, i) => 'p' + i).join('/');
  assert.equal(relativePath(deep), deep);
  for (const path of ['/', 'C:/a', '../x', 'a//b', 'a\\b', 'x/./y', 'CON.txt', 'x:stream', 'x%2fy', 'x. ', 'x\u202ey', 'z'.repeat(181)]) {
    assert.throws(() => relativePath(path), { code: 'DESTINATION_INVALID' });
  }
  const document = structuredClone(menuAll);
  document.localDownloads.positions.push({ id: 'deep', path: deep, label: 'Future position', enabled: true });
  assert.deepEqual(inspectManifest('menu', JSON.stringify(document)).inactive, ['$.localDownloads.positions.deep']);
  assert.deepEqual(leaves(menuProjection(document)), calls.slice(0, 2));
  document.localDownloads.positions.push({ id: 'duplicate', path: deep.toUpperCase(), label: 'Alias', enabled: true });
  assert.throws(() => inspectManifest('menu', JSON.stringify(document)), { code: 'MANIFEST_INVALID' });
});

test('both typed Manifest lifecycles persist exact active and Undo across restart and second apply', async () => {
  const disk = storage();
  const config = () => createConfig(disk, { version: '0.1.7' });
  let debug = false;
  const access = () => createApi({ config: config(), menu: { project: async () => {}, ready: () => true },
    assignments: async () => [], operations: { list: async () => [] },
    debug: { get: async () => debug, set: async enabled => { debug = enabled; } }, version: '0.1.7' });
  let dispatch = access();
  const call = (operation, params = {}, surface) => dispatch({ version: apiVersion, operation, params }, surface);
  for (const kind of ['menu', 'screenshot']) {
    const first = await fixture(kind + '-local');
    const second = await fixture(kind + '-all');
    const draft = await call('manifest.preview', { kind, text: first });
    await assert.rejects(call('manifest.apply', { kind, revision: 1, confirmed: true, target: draft.id }),
      { code: 'CONFIG_REVISION_CHANGED' });
    const applied = await call('manifest.apply', { kind, revision: 0, confirmed: true, target: draft.id });
    const staged = await call('manifest.preview', { kind, text: second });
    dispatch = access();
    await call('manifest.apply', { kind, revision: applied.after, confirmed: true, target: staged.id });
    assert.equal((await call('manifest.export', { kind })).text, second);
    const repeat = await call('manifest.preview', { kind, text: second });
    assert.equal((await call('manifest.apply', { kind, revision: 2, confirmed: true, target: repeat.id })).unchanged, true);
    await call('manifest.undo', { kind, revision: 2, confirmed: true, target: staged.id });
    assert.equal((await call('manifest.export', { kind })).text, first);
  }
  await assert.rejects(call('help', {}, 'console'), { code: 'COMMAND_UNAVAILABLE' });
  await call('debug.set', { confirmed: true, enabled: true });
  assert.deepEqual((await call('help', {}, 'console')).map(row => row.id), ['help', 'status', 'operations.list', 'diagnostics']);
  await assert.rejects(call('manifest.export', { kind: 'screenshot' }, 'console'), { code: 'COMMAND_UNAVAILABLE' });
  await call('debug.set', { confirmed: true, enabled: false });
  await assert.rejects(call('status', {}, 'console'), { code: 'COMMAND_UNAVAILABLE' });
});

function operationsFixture(google) {
  const disk = storage();
  const observed = [];
  const downloads = {
    async download(request) {
      const id = observed.length + 1;
      observed.push({ request, id, filename: '/fixture/' + request.filename, byExtensionId: 'fixture-extension',
        state: 'complete', fileSize: Buffer.from(request.url.split(',')[1], 'base64').length, url: request.url });
      return id;
    },
    async search({ id }) { return observed.filter(row => row.id === id); }
  };
  const open = () => createOperations(disk, downloads, { extensionId: 'fixture-extension', google });
  return { open, disk, observed, operations: open() };
}

const packet = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1]);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const payload = (position, bytes = packet) => ({ claims: [[]], targets: [position],
  data: 'data:image/png;base64,' + bytes.toString('base64'), name: 'fixture.png' });
const positions = Object.fromEntries(menuProjection(menuAll, ready)[0].children.flatMap(node => node.children.map(row => [row.id, row])));

for (const total of [100, 500]) test(`${total} rapid four-choice gestures account for every single-output acceptance or rejection`, async t => {
  const started = performance.now();
  const published = [];
  const h = operationsFixture({
    async publish(output, bytes, checkpoint) {
      await sleep(2);
      assert.equal(output.sha256, digest(bytes));
      await checkpoint({ providerStage: 'submitted' });
      published.push(output);
      return { objectId: output.id, evidence: 'provider-checksum' };
    }
  });
  const keys = ['general', 'redown', 'general-cloud', 'redown-folder'];
  const large = Buffer.concat([packet, Buffer.alloc(1024 * 1024)]);
  const send = index => {
    const target = positions[keys[index % 4]];
    return h.operations.run('native', 1, async () => {
      await sleep(1);
      return payload(target, index % 9 === 0 ? large : packet);
    }, target.provider);
  };
  const results = await Promise.allSettled(Array.from({ length: total }, (_, index) => send(index)));
  const accepted = results.filter(result => result.status === 'fulfilled');
  const rejected = results.filter(result => result.status === 'rejected');
  assert.equal(accepted.length + rejected.length, total);
  assert.ok(accepted.length >= 12);
  assert.ok(rejected.every(row => row.reason.code === 'SAVE_QUEUE_FULL'));
  assert.equal(h.observed.length + published.length, accepted.length);
  const ids = accepted.map(({ value }) => {
    assert.equal(value.outputs.length, 1);
    assert.equal(value.outputs[0].state, 'complete');
    return value.outputs[0].id;
  });
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(h.observed.every(row => row.request.conflictAction === 'uniquify'));
  assert.ok(h.observed.some(row => row.request.filename.startsWith('ReDown/')));
  assert.ok(h.observed.some(row => !row.request.filename.includes('/')));
  const counters = h.operations.capacity();
  assert.equal(counters.accepted, accepted.length);
  assert.equal(counters.settledOnReturn, accepted.length);
  assert.equal(counters.rejected, rejected.length);
  assert.ok(counters.highWater <= 36);
  t.diagnostic(JSON.stringify({ total, ...counters, local: h.observed.length, google: published.length,
    milliseconds: Math.round(performance.now() - started), maxRssKiB: process.resourceUsage().maxRSS }));
});

test('mixed screenshot acquires once and Local settles before failing Google outputs', async () => {
  const started = [];
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const h = operationsFixture({
    async publish(output, _bytes, checkpoint) {
      await checkpoint({ providerStage: 'submitted' });
      started.push(output.id);
      await wait;
      throw Object.assign(Error(), { code: 'GOOGLE_QUOTA' });
    },
    async reconcile() { throw Object.assign(Error(), { code: 'GOOGLE_EVIDENCE_UNAVAILABLE' }); }
  });
  const shoot = async manifest => {
    const targets = screenshotOutputs({ value: manifest, revision: 2 }, { value: menuAll },
      'https://fixture.test/page', 'screenshot.capture.alt-q', ready);
    return h.operations.run('screenshot', 2, async () => ({ ...payload(targets[0]), claims: targets.map(row => row.contributors), targets }));
  };
  const pending = shoot(screenshotAll);
  try {
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline && (h.observed.length < 2 || !started.length)) await sleep(3);
    assert.equal(h.observed.length, 2);
    const local = await h.operations.run('native', 1, async () => payload(positions.redown));
    assert.equal(local.outputs[0].state, 'complete');
    assert.equal(h.disk.data[journalKey][0].outputs.filter(row => row.state === 'complete').length, 2);
  } finally { release(); }
  const mixed = await pending;
  assert.deepEqual(mixed.outputs.map(row => row.state), ['complete', 'complete', 'uncertain', 'uncertain']);
  assert.equal(started.length, 2);
  await h.open().reconcile(true);
  assert.equal(started.length, 2);
  assert.equal(h.observed.length, 3);
  const local = JSON.parse(screenshotLocalText);
  assert.equal((await shoot(local)).outputs.length, 2);
});

test('an unsettled prior draft and failed follow-up Apply leave the earlier Undo intact', async () => {
  const disk = storage();
  const config = createConfig(disk, { version: '0.1.7' });
  const first = await config.applyAction({ kind: 'menu', action: 'preview', text: await fixture('menu-local'), portable: true });
  await config.applyAction({ kind: 'menu', portable: true, action: 'commit', target: first.id, revision: 0 });
  const rich = structuredClone(menuAll);
  rich.preferences.theme = 'light';
  const second = await config.applyAction({ kind: 'menu', action: 'preview', text: JSON.stringify(rich), portable: true });
  await assert.rejects(config.applyAction({ kind: 'menu', action: 'commit', target: second.id, revision: 1, portable: true }),
    { code: 'MANIFEST_PARTIAL_CONFIRMATION_REQUIRED' });
  await assert.rejects(config.applyAction({ kind: 'menu', action: 'preview', text: await fixture('menu-all'), portable: true,
    preserveDraft: true }), { code: 'PREVIEW_ALREADY_STAGED' });
  assert.equal((await config.read()).menu.undo.id, first.id);
  await config.applyAction({ kind: 'menu', action: 'undo', target: first.id, revision: 1, portable: true });
  assert.deepEqual((await config.read()).menu.value.localDownloads ?? defaultLocalDownloads(), defaultLocalDownloads());
});

test('startup settles a durable pre-effect interruption without acquiring or dispatching another asset', async () => {
  const h = operationsFixture({});
  const now = Date.now();
  h.disk.data[journalKey] = [{ id: 'queued-before-interruption', kind: 'native', lane: 'local', revision: 3,
    started: now, updated: now, state: 'preparing', code: null, outputs: [] }];
  await h.open().reconcile();
  assert.deepEqual(h.observed, []);
  const [row] = await h.open().list();
  assert.equal(row.state, 'failed');
  assert.equal(row.code, 'INTERRUPTED_BEFORE_SUBMIT');
});

test('reconciliation cannot replace a newer rejection using an older preparing snapshot', async () => {
  const disk = storage();
  const now = Date.now();
  disk.data[journalKey] = [{ id: 'older-uncertain', kind: 'native', revision: 0, started: now, updated: now,
    state: 'prepared', code: null, outputs: [{ id: 'older-uncertain-1', index: 0, filename: 'ReDown-Mini/fixture.png',
      sha256: digest(packet), bytes: packet.length, state: 'submitted', downloadId: 87, proofVersion: 1 }] }];
  const searchStarted = Promise.withResolvers();
  const searchMayFinish = Promise.withResolvers();
  const sourceMayReject = Promise.withResolvers();
  const sourceStarted = Promise.withResolvers();
  const engine = createOperations(disk, {
    async search() { searchStarted.resolve(); await searchMayFinish.promise; return []; },
    async download() { assert.fail('no source means no download'); }
  }, { extensionId: 'fixture-extension', id: () => 'newly-rejected' });
  const save = engine.run('native', 0, async () => {
    sourceStarted.resolve();
    await sourceMayReject.promise;
    throw Object.assign(Error(), { code: 'SOURCE_UNSUPPORTED' });
  });
  await sourceStarted.promise;
  const scan = engine.reconcile();
  await searchStarted.promise;
  try {
    sourceMayReject.resolve();
    assert.equal((await save).code, 'SOURCE_UNSUPPORTED');
  } finally {
    searchMayFinish.resolve();
    await scan;
  }
  assert.equal((await engine.list()).find(row => row.id === 'newly-rejected').code, 'SOURCE_UNSUPPORTED');
});
