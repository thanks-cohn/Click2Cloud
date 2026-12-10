import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {IDBFactory} from 'fake-indexeddb';
import {createLocalSaveDownloads} from '../src/chrome/local-save-downloads.mjs';
import {createBasicScreenshotTransport} from '../src/basic/lib/screenshot.js';
import {createAdapters} from '../src/basic/providers/index.js';

const {fixture, vectors} = JSON.parse(readFileSync(new URL('campaign-ix-vectors.json', import.meta.url)));
const bytes = new Uint8Array(readFileSync(new URL('../' + fixture.path, import.meta.url)));
const hash = value => createHash('sha256').update(value).digest('hex');
const json = body => new Response(JSON.stringify(body));
assert.equal(hash(bytes), fixture.sha256);

async function readOwner(indexedDB, id) {
  const request = indexedDB.open('redown-local-downloads-v1', 1);
  const db = await new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => request.transaction.abort();
  });
  try {
    return await new Promise((resolve, reject) => {
      const read = db.transaction('outputs').objectStore('outputs').get(id);
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
  } finally {
    db.close();
  }
}

async function local(vector, route) {
  const indexedDB = new IDBFactory(), requests = [], verified = [], items = [];
  const handedOff = Promise.withResolvers(), ack = Promise.withResolvers();
  const chrome = {runtime: {id: 'fixture-extension'}, downloads: {
    download(input) {
      requests.push(input);
      handedOff.resolve(input);
      return ack.promise;
    },
    async search({id, urlRegex, limit}) {
      return (id === undefined ? items.filter(item => new RegExp(urlRegex).test(item.url))
        : items.filter(item => item.id === id)).slice(0, limit);
    },
  }};
  const open = () => createLocalSaveDownloads({chrome, indexedDB, clock: () => fixture.clock,
    onVerified: row => verified.push(row.id), acquire: async ({sourceUrl, hostUrl}) => {
      assert.deepEqual([sourceUrl, hostUrl], ['https://child.example.test/link.png', fixture.site]);
      return {bytes, filename: 'fixture.png', mime: 'image/png'};
    }});
  const before = open();
  const inflight = route === 'screenshot'
    ? before.screenshot({id: fixture.captureId, operationId: fixture.captureId, bytes, filename: 'fixture.png'})
    : before.click({linkUrl: 'https://child.example.test/link.png', pageUrl: fixture.site}, {id: 3, windowId: 2});
  const submitted = await handedOff.promise;
  const id = /;redown=([a-z0-9-]+);base64,/.exec(submitted.url)?.[1];
  assert.ok(id);
  const staged = await readOwner(indexedDB, id);
  assert.deepEqual([staged.state, staged.downloadId, staged.bytes, staged.sourceType],
    ['dispatching', undefined, bytes.length, route === 'screenshot' ? 'screenshot' : 'link']);
  const wireDigest = hash(Buffer.from(submitted.url.split(',')[1], 'base64'));
  assert.equal(wireDigest, fixture.sha256);
  const item = {id: 7, url: submitted.url, byExtensionId: 'fixture-extension',
    state: 'complete', fileSize: bytes.length, filename: '/disposable/fixture.png'};
  if (vector.id !== 'IX-LOCAL-NONE') items.push({...item});
  if (vector.id === 'IX-LOCAL-MANY') items.push({...item, id: 8});
  if (vector.id === 'IX-LOCAL-OTHER') items[0].byExtensionId = 'other-extension';
  if (vector.id === 'IX-LOCAL-LENGTH') items[0].fileSize--;
  const restarted = open();
  async function observe() {
    await restarted.reconcilePending();
    const row = await readOwner(indexedDB, id);
    return [row.state, row.error ?? null, requests.length, verified.length];
  }
  const observed = await observe();
  let later;
  if (vector.later) {
    items.push(item);
    later = await observe();
  }
  const row = await readOwner(indexedDB, id);
  const ownedId = ['complete','failed'].includes(row.state) ? 7 : null;
  assert.equal(row.downloadId ?? null, ownedId);
  // Release the original adapter call after taking the restart observations.
  ack.resolve(undefined);
  await inflight;
  return {observed, later, route, wireDigest, originalOperationBound: row.operationId === id, ownedId};
}

async function google(vector) {
  const accountId = 'fixture-account', captureId = fixture.captureId;
  const key = 'Screenshot-' + captureId + '-1.png';
  const output = {outputId: captureId + '-1', key, target: {provider: 'google', accountId, location: 'general-cloud'}};
  const lost = ['IX-GOOGLE-LOST','IX-GOOGLE-MANY'].includes(vector.id);
  const calls = [], checkpoints = [];
  const object = {id: 'opaque-file-id', name: key, size: String(bytes.length), trashed: false};
  let proofBytes, submittedBytes, stored = {};
  const adapters = createAdapters({fetch: async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.origin, 'https://www.googleapis.com');
    const method = options.method ?? 'GET';
    if (parsed.searchParams.get('uploadType') === 'resumable') {
      assert.equal(method, 'POST');
      assert.deepEqual(JSON.parse(options.body), {name: key, mimeType: 'image/png', parents: ['root']});
      calls.push('session');
      return new Response('', {headers: {location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=fixture'}});
    }
    if (parsed.searchParams.get('upload_id') === 'fixture') {
      assert.equal(method, 'PUT');
      assert.equal(stored.commitStarted, true);
      assert.equal(stored.safeRetry, false);
      assert.equal(options.headers['Content-Range'], 'bytes 0-' + (bytes.length - 1) + '/' + bytes.length);
      submittedBytes = new Uint8Array(options.body);
      assert.equal(hash(submittedBytes), fixture.sha256);
      calls.push('write');
      if (lost) throw new Error('synthetic lost reply');
      return json({id: object.id});
    }
    assert.equal(method, 'GET');
    if (parsed.searchParams.has('q')) {
      assert.equal(parsed.searchParams.get('q'), "'root' in parents and trashed = false and name = '" + key + "'");
      calls.push('list');
      return json({files: vector.id === 'IX-GOOGLE-MANY' ? [object, {...object, id: 'second-file'}] : [object]});
    }
    assert.equal(parsed.pathname, '/drive/v3/files/' + object.id);
    if (parsed.searchParams.get('alt') === 'media') {
      calls.push('readback');
      proofBytes = new Uint8Array(submittedBytes);
      if (vector.id === 'IX-GOOGLE-WRONG') proofBytes[0] ^= 1;
      return new Response(proofBytes);
    }
    calls.push('metadata');
    assert.equal(stored.acknowledgement?.id, object.id);
    return json(object);
  }});
  const transport = () => createBasicScreenshotTransport({
    screenshotAuthorization: async () => ({identity: [vector.id === 'IX-GOOGLE-CHANGED' ? 'another-fixture-account' : accountId],
      accessToken: 'synthetic-only', isCurrent: () => true}),
  }, adapters);
  const persist = async delta => {
    checkpoints.push(delta.commitStarted === true ? 'commit-fence' : 'acknowledgement');
    stored = {...stored, ...delta};
  };
  const describe = row => [row.state, row.code, calls.filter(call => call === 'write').length, row.verification ?? null];
  const input = {output, captureId, byteLength: bytes.length, imageDigest: fixture.sha256, trace() {}, persist};
  const observed = describe(await transport().deliver({...input, bytes}));
  const later = vector.later
    ? describe(await transport().deliver({...input, retry: true, prior: structuredClone(stored)})) : undefined;
  return {observed, later, calls, checkpoints, proofDigest: proofBytes ? hash(proofBytes) : null};
}

const rows = [];
for (const vector of vectors) {
  const routes = vector.id.startsWith('IX-LOCAL') ? ['screenshot','right-click'] : ['google-screenshot'];
  for (const route of routes) {
    const result = route === 'google-screenshot' ? await google(vector) : await local(vector, route);
    const pass = JSON.stringify([result.observed, result.later]) === JSON.stringify([vector.expected, vector.later]);
    rows.push({id: vector.id, route, pass, ...result});
  }
}
console.log(JSON.stringify(rows));
if (rows.some(row => !row.pass)) process.exitCode = 1;
