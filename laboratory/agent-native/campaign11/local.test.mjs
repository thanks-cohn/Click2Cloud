import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { dispositionFilename, outputFilename } from '../../../redown-mini/src/filename.mjs';
import { sanitizeFilename } from '../../../src/basic/lib/source.js';
import { start } from '../../../redown-mini/src/worker.mjs';
import { createOperations, journalKey } from '../../../redown-mini/src/operations.mjs';

const png = await readFile(new URL('../../../tests/fixtures/images/picture.png', import.meta.url));
const hash = value => createHash('sha256').update(value).digest('hex');
const pngUrl = 'data:image/png;base64,' + png.toString('base64');
const extensionId = 'synthetic-mini';
const id = 'test-operation';
const expected = 'ReDown-Mini/selected-test-operation-1.png';

test('filename table covers inference, alias, misleading suffix, active content and opaque types', () => {
  const partitions = [
    ['selected', 'image/png', png, 'selected-test.png'],
    [' Selected.JPEG ', 'image/jpg; charset=binary', Buffer.from([255, 216, 255]), 'Selected-test.JPEG'],
    ['selected.jpeg', 'image/png', png, 'selected-test.png'],
    ['path/CON', 'application/octet-stream', png, 'path-CON-test.png'],
    ['...', 'application/octet-stream', Buffer.from('random'), 'Download-test'],
    ['selected.note', 'application/unknown', Buffer.from('random'), 'selected-test.note'],
    ['x'.repeat(180) + '.png', 'image/png', png, 'x'.repeat(96) + '-test.png']
  ];
  for (const [name, type, bytes, expectedName] of partitions) {
    assert.equal(outputFilename(name, 'test', type, bytes), 'ReDown-Mini/' + expectedName);
  }
  assert.equal(outputFilename('selected.png.exe', 'test', 'image/png', png), 'ReDown-Mini/selected.png-test.png');
  assert.equal(outputFilename('selected', 'test', 'image/jpeg', png), 'ReDown-Mini/selected-test.png');
  assert.equal(outputFilename('selected', 'test', 'image/svg+xml', Buffer.from('<svg />')), 'ReDown-Mini/selected-test.svg');
});

test('ZIP format detection preserves Office and EPUB names without treating MIME as byte proof', () => {
  const archive = Buffer.from([80, 75, 3, 4, 0, 0, 8, 0]);
  const modernWord = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  assert.equal(sanitizeFilename('report.docx', modernWord), 'report.docx');
  assert.equal(outputFilename('report.docx', 'fixture', modernWord, archive), 'ReDown-Mini/report-fixture.docx');
  assert.equal(outputFilename('report', 'fixture', modernWord, archive), 'ReDown-Mini/report-fixture.docx');
  assert.equal(outputFilename('book.epub', 'fixture', 'application/octet-stream', archive), 'ReDown-Mini/book-fixture.epub');
  assert.equal(outputFilename('book', 'fixture', 'application/epub+zip', archive), 'ReDown-Mini/book-fixture.epub');
  assert.equal(outputFilename('bundle', 'fixture', 'application/zip', archive), 'ReDown-Mini/bundle-fixture.zip');
  assert.equal(outputFilename('a.png', 'fixture', 'image/png', archive), 'ReDown-Mini/a-fixture.zip');
});

test('readable disposition precedence, quoted separators and malformed alternatives', () => {
  for (const [input, name] of [
    [null, null],
    ['x'.repeat(8193), null],
    ['attachment; filename="ordinary.png"; filename*=UTF-8\'en\'caf%C3%A9.png', 'café.png'],
    ['attachment; filename* = UTF-8\'\'%ZZ; filename="a;b.png"', 'a;b.png'],
    ['attachment; arbitrary-token="x; filename=fake.png"; filename=real.png', 'real.png'],
    ['attachment; filename*=UTF-8\'\'%00; filename=ordinary.png', 'ordinary.png']
  ]) assert.equal(dispositionFilename(input), name);
});

function harness({ initial = {}, transform = item => item, reply = true, searches = [] } = {}) {
  const data = structuredClone(initial);
  const wire = [];
  const entries = [];
  const storage = {
    async get(key) { return { [key]: structuredClone(data[key]) }; },
    async set(update) { Object.assign(data, structuredClone(update)); }
  };
  const downloads = {
    async download(request) {
      wire.push(request);
      entries.push(transform({ id: 41, filename: 'C:\\private\\downloads\\Chrome name (1).png',
        byExtensionId: extensionId, url: request.url, state: 'complete', fileSize: png.length }));
      if (!reply) throw Error('lost Chrome acknowledgment');
      return 41;
    },
    async search(query) {
      if (searches.length) return searches.shift()(query, entries);
      return entries.filter(item => query.id !== undefined ? item.id === query.id
        : query.urlRegex ? new RegExp(query.urlRegex).test(item.url) : new RegExp(query.filenameRegex).test(item.filename))
        .slice(0, query.limit);
    }
  };
  const open = () => createOperations(storage, downloads, { extensionId, id: () => id });
  return { open, wire, entries, data };
}

const dispatch = engine => engine.run('native', 0, async () => ({ claims: [[]], name: 'selected', data: pngUrl }));

test('known Chrome ID plus exact owner, marker and source digest settles a renamed file', async () => {
  const queries = [];
  const h = harness({ searches: [(query, entries) => { queries.push(query); return entries; }] });
  const engine = h.open();
  const row = await dispatch(engine);
  await engine.reconcile();
  assert.deepEqual(queries[0], { id: 41, limit: 2 });
  assert.equal(h.wire.length, 1);
  assert.equal(h.wire[0].filename, expected);
  const [metadata, data] = h.wire[0].url.split(',');
  assert.equal(metadata, 'data:image/png;redown-mini=test-operation-1;base64');
  assert.equal(hash(Buffer.from(data, 'base64')), hash(png));
  const parsed = await fetch(h.wire[0].url);
  assert.match(parsed.headers.get('content-type'), /^image\/png(?:;|$)/u);
  assert.equal(hash(Buffer.from(await parsed.arrayBuffer())), hash(png));
  assert.equal(row.outputs[0].state, 'complete');
  const [recent] = await engine.list();
  assert.equal(recent.outputs[0].actualBasename, 'Chrome name (1).png');
  assert.equal(recent.outputs[0].evidence, 'browser-source-digest');
  assert.doesNotMatch(JSON.stringify(recent), /private|base64:/iu);
  const before = structuredClone(h.data);
  assert.equal((await engine.inspect(id))[0].candidate.markerMatches, true);
  assert.deepEqual(h.data, before);
});

test('lost ACK recovers by marker and never dispatches a duplicate', async () => {
  const h = harness({ reply: false });
  assert.equal((await dispatch(h.open())).outputs[0].state, 'complete');
  await h.open().reconcile();
  assert.equal(h.wire.length, 1);
});

test('known IDs with wrong proof, ambiguous lookup and unavailable metadata remain unresolved', async t => {
  for (const [label, transform, searches, code] of [
    ['foreign owner', item => ({ ...item, byExtensionId: 'foreign' }), [], 'DOWNLOAD_OWNER_MISMATCH'],
    ['wrong ID', item => item, [(_query, items) => [{ ...items[0], id: 90 }]], 'DOWNLOAD_ID_MISMATCH'],
    ['wrong marker', item => ({ ...item, url: item.url.replace('test-operation', 'other-operation') }), [], 'DOWNLOAD_MARKER_MISMATCH'],
    ['wrong bytes', item => ({ ...item, url: item.url.replace(/,.*$/u, ',YWJj') }), [], 'DOWNLOAD_SOURCE_MISMATCH'],
    ['no URL', item => ({ ...item, url: undefined }), [], 'DOWNLOAD_URL_UNAVAILABLE'],
    ['truncated URL', item => ({ ...item, url: item.url.slice(0, -71) }), [], 'DOWNLOAD_URL_INVALID'],
    ['search fails', item => item, [() => { throw Error('blocked'); }], 'DOWNLOAD_SEARCH_UNAVAILABLE'],
    ['absent item', item => ({ ...item, id: 900 }), [], 'DOWNLOAD_ITEM_UNAVAILABLE'],
    ['capped list', item => item, [(_query, items) => [items[0], { ...items[0] }]], 'DOWNLOAD_AMBIGUOUS']
  ]) await t.test(label, async () => {
    const h = harness({ transform, searches });
    const row = await dispatch(h.open());
    assert.equal(row.outputs[0].state, 'uncertain');
    assert.equal(row.outputs[0].code, code);
    await h.open().reconcile();
    assert.equal(h.wire.length, 1);
  });
});

test('pending survives restart, wrong observed size fails, and interrupted remains terminal', async () => {
  for (const [end, fileSize, final, code] of [
    ['complete', png.length, 'complete', null],
    ['complete', png.length + 1, 'failed', 'LOCAL_DOWNLOAD_SIZE_MISMATCH'],
    ['interrupted', -1, 'failed', 'DOWNLOAD_INTERRUPTED']
  ]) {
    const h = harness({ transform: item => ({ ...item, state: 'in_progress' }) });
    const engine = h.open();
    assert.equal((await dispatch(engine)).outputs[0].state, 'accepted');
    await engine.reconcile();
    Object.assign(h.entries[0], { state: end, fileSize });
    const restarted = h.open();
    await Promise.all([restarted.reconcile(), restarted.reconcile()]);
    const [row] = await restarted.list();
    assert.equal(row.outputs[0].state, final);
    assert.equal(row.outputs[0].code, code);
    assert.equal(h.wire.length, 1);
  }
});

test('existing V1 rows keep the exact legacy proof and never learn a marker from Chrome', async () => {
  const initial = { [journalKey]: [{ id, kind: 'native', revision: 0, outputs: [{
    id: id + '-1', index: 0, state: 'uncertain', filename: expected, downloadId: 41,
    bytes: png.length, sha256: hash(png)
  }], state: 'prepared', started: 100, updated: 100 }] };
  const h = harness({ initial });
  h.entries.push({ filename: 'C:\\Downloads\\' + expected.replace('/', '\\') + ' (1)', id: 41,
    state: 'complete', fileSize: png.length, url: pngUrl, byExtensionId: extensionId });
  await h.open().reconcile();
  assert.equal((await h.open().list())[0].outputs[0].code, 'DOWNLOAD_LEGACY_PATH_MISMATCH');
  h.entries[0].filename = h.entries[0].filename.replace(' (1)', '');
  await h.open().reconcile();
  assert.equal((await h.open().list())[0].outputs[0].state, 'complete');
  assert.equal(h.wire.length, 0);
});


test('normal worker command and native callbacks dispatch correct fixture effects', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(png, {headers:{
    'content-type':'image/png','content-disposition':'attachment; filename=expected'}}));
  function event() {
    const listeners = new Set();
    return { addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn),
      fire: (...args) => { for (const fn of listeners) fn(...args); }, count: () => listeners.size };
  }
  const fixture = harness();
  const tab = { id: 9, windowId: 2, url: 'https://fixture.test/page' };
  const calls = [];
  const io = {
    permissions: {contains:async () => true},
    runtime: { id: extensionId, getURL: path => 'chrome-extension://' + extensionId + '/' + path,
      getManifest: () => ({ version: '0.1.6' }), onInstalled: event(), onStartup: event(), onMessage: event() },
    windows: { getLastFocused: async () => ({ id: 2, focused: true }), onFocusChanged: event() },
    tabs: { query: async () => [tab], captureVisibleTab: async () => pngUrl, onActivated: event(), onUpdated: event() },
    commands: { onCommand: event() },
    contextMenus: { onClicked: event(), removeAll: callback => callback(),
      create: (spec, callback) => { calls.push(spec.id); callback(); } },
    storage: { local: {
      get: async key => ({ [key]: structuredClone(fixture.data[key]) }),
      set: async update => Object.assign(fixture.data, structuredClone(update))
    } },
    scripting: { executeScript: async request => [{
      documentId: 'doc', result: request.args ? { data: pngUrl, disposition: 'attachment; filename=expected' } : tab.url
    }] },
    downloads: { onChanged: event(),
      async download(request) {
        fixture.wire.push(request);
        const id = fixture.wire.length;
        fixture.entries.push({ id, url: request.url, filename: '/owned/' + request.filename,
          byExtensionId: extensionId, state: 'complete', fileSize: png.length });
        io.downloads.onChanged.fire({ id, state: { current: 'complete' } });
        return id;
      },
      search: async query => fixture.entries.filter(item => item.id === query.id)
    }
  };
  const { operations } = start(io);
  io.commands.onCommand.fire('unrecognized-command', tab);
  io.contextMenus.onClicked.fire({ menuItemId: 'unknown', pageUrl: tab.url }, tab);
  io.contextMenus.onClicked.fire({ menuItemId: 'redown-mini.local.0.local.redown', pageUrl: tab.url,
    srcUrl: 'https://fixture.test/no-extension' }, tab);
  io.commands.onCommand.fire('screenshot.capture.alt-q', tab);
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline) {
    const results = await operations.list();
    if (results.length === 2 && results.every(row => row.state === 'complete')) break;
    await new Promise(resolve => setTimeout(resolve, 15));
  }
  assert.deepEqual(calls, ['redown-mini.local.0.local.redown']);
  assert.equal(fixture.wire.length, 2);
  assert.deepEqual(new Set((await operations.list()).map(row => row.state)), new Set(['complete']));
  assert.deepEqual(new Set(fixture.wire.map(item => item.filename.split('/')[1].split('-')[0])), new Set(['expected', 'Screenshot']));
  assert.ok(fixture.wire.every(item => item.filename.endsWith('.png') &&
    hash(Buffer.from(item.url.split(',')[1], 'base64')) === hash(png)));
  assert.equal(io.tabs.onUpdated.count(), 0);
});
