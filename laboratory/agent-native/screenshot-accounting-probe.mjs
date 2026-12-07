// Trace the existing screenshot, download and accounting owners with isolated synthetic ports.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const runtime = resolve(process.argv[2] ?? '.');
const pin = '6107d8e55616c37c2c842c9dc07ffff0812cddba';
const git = (...args) => execFileSync('git', args, { cwd: runtime, encoding: 'utf8' }).trim();
assert.equal(git('rev-parse', 'HEAD'), pin);
assert.equal(git('status', '--porcelain', '--untracked-files=all'), '');
const load = path => import(pathToFileURL(join(runtime, path)).href);
createRequire(join(runtime, 'package.json'))('fake-indexeddb/auto');
const { BUILD_INFO } = await load('dist/click2cloud/src/build-info.mjs');
assert.equal(BUILD_INFO.revision, pin);
const { createScreenshotBackground } = await load('extension/screenshot-background.mjs');
const { createLocalSaveDownloads } = await load('src/chrome/local-save-downloads.mjs');
const { createCurrentStore } = await load('src/persistence/current-store.mjs');
const { createHistoryStore } = await load('src/queue/store.mjs');
const { currentReceipt, localSaveReceipt } = await load('src/queue/receipts.mjs');
const { screenshotCommands } = await load('src/screenshot/rules.mjs');
const { retainedScreenshotOutput } = await load('src/history/screenshot-output.mjs');

const root = await mkdtemp(join(tmpdir(), 'redown-accounting-fixture-'));
const png = await readFile(join(runtime, 'tests/fixtures/images/picture.png'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const expected = hash(png);
const tab = { id: 11, windowId: 2, url: 'https://fixture.example/one-capture' };
const event = () => ({ addListener() {}, removeListener() {} });
const local = { provider: 'local' };
const google = { provider: 'google', accountId: 'fixture-google', location: 'general-cloud' };
const settings = {};
const downloads = new Map();
const cloudObjects = new Map();
const localFiles = new Map();
const verifiedLocalIds = [];
const pendingAccounting = [];
const cache = new Map();
const current = createCurrentStore({ dbName: 'campaign-005-accounting-current' });
const history = createHistoryStore({ database: 'campaign-005-accounting-history', locks: undefined });
const account = (project, row) => {
  const result = history.reconcile(project(row));
  pendingAccounting.push(result);
  return result;
};
let captures = 0, discovery = 0, listener;
const deadlines = new Set();
const send = async message => listener?.(message);
const chrome = {
  runtime: { id: 'fixture-extension', sendMessage: send },
  storage: { local: {
    get: async key => ({ [key]: structuredClone(settings[key]) }),
    set: async values => Object.assign(settings, structuredClone(values)),
  } },
  windows: { getLastFocused: async () => ({ id: tab.windowId, type: 'normal', focused: true }), onFocusChanged: event() },
  tabs: { query: async () => [tab], onActivated: event(), onUpdated: event(), onRemoved: event(), onReplaced: event(),
    captureVisibleTab: async () => {
      captures++;
      return 'data:image/png;base64,' + png.toString('base64');
    } },
  webNavigation: { getFrame: async () => ({ documentId: 'fixture', url: tab.url, documentLifecycle: 'active' }),
    onCommitted: event(), onHistoryStateUpdated: event() },
  downloads: {
    onCreated: event(), onChanged: event(),
    async download({ url, filename }) {
      const id = downloads.size + 1;
      const bytes = Buffer.from(url.split(',', 2)[1], 'base64');
      const path = join(root, 'local-' + id + '.png');
      await writeFile(path, bytes, { flag: 'wx' });
      localFiles.set(id, path);
      downloads.set(id, { id, url, filename, fileSize: bytes.length, state: 'complete', byExtensionId: chrome.runtime.id });
      return id;
    },
    search: async ({ id }) => downloads.has(id) ? [downloads.get(id)] : [],
  },
};
const localSaves = createLocalSaveDownloads({ chrome, observe: row => account(localSaveReceipt, row),
  onVerified: row => verifiedLocalIds.push(row.id) });
const host = createScreenshotBackground({
  chrome, current, localSaves, oauth: {}, fileApi: {},
  observeResult: row => account(currentReceipt, row),
  screenshotConnections: {
    async connected() { discovery++; return [{ target: google, connected: true }]; },
    bind: (plan, candidates) => plan.outputs.map(({ target }) => target.provider === 'local' ? { target } : candidates[0]),
  },
  basic: {
    async deliver({ output, bytes }) {
      const path = join(root, output.outputId + '.png');
      await writeFile(path, bytes, { flag: 'wx' });
      cloudObjects.set(output.outputId, path);
      const reopened = await readFile(path);
      assert.equal(hash(reopened), expected);
      return { outputId: output.outputId, state: 'confirmed', method: 'basic-provider-upload',
        comparison: 'match', objectId: 'fixture-remote-object', verification: 'content-readback',
        bytes: reopened.length, checksum: hash(reopened), destination: output.target, filename: output.key };
    },
  },
  retryCache: {
    async store(id, image) { cache.set(id, image); },
    async read(id) { return cache.get(id); },
    async remove(id) { cache.delete(id); },
  },
});

async function capture() {
  const prior = captures;
  const done = new Promise((ok, fail) => {
    const timeout = setTimeout(() => fail(Error('fixture terminal screenshot message was absent')), 3000);
    deadlines.add(timeout);
    listener = message => {
      if (message.channel !== 'screenshot-result' || message.transient || message.state === 'uploading') return;
      clearTimeout(timeout);
      deadlines.delete(timeout);
      listener = undefined;
      ok(message);
    };
  });
  host.onCommand(screenshotCommands[0], tab);
  const result = await done;
  await Promise.all(pendingAccounting.splice(0));
  assert.equal(captures, prior + 1);
  return result;
}

function idb(request) {
  return new Promise((ok, fail) => {
    request.onsuccess = () => ok(request.result);
    request.onerror = () => fail(request.error);
  });
}
async function readCurrentRaw(operationId) {
  // The supported CURRENT owner writes the record, then a separate connection reads raw bytes/fields.
  if (!(await indexedDB.databases()).some(db => db.name === 'campaign-005-accounting-current')) return null;
  const db = await idb(indexedDB.open('campaign-005-accounting-current'));
  try {
    const row = await idb(db.transaction('state').objectStore('state').get('remote-result:' + operationId));
    return row?.value ?? null;
  } finally {
    db.close();
  }
}
async function digestFile(path) {
  const bytes = await readFile(path);
  assert.equal(hash(bytes), expected);
  return { size: bytes.length, sha256: hash(bytes) };
}
function project(row) {
  return { provider: row.provider, status: row.status, sourceApi: row.sourceApi,
    operationId: row.actionId, outputId: row.deliveryId };
}
const receipt = { runtimeRevision: pin, build: BUILD_INFO, fixtureSha256: expected,
  evidenceClass: 'controlled screenshot background, CURRENT, Queue/History and download owner; fake IndexedDB, browser and Basic delivery ports' };
try {
  await host.request('select-default', { target: local });
  const only = await capture();
  assert.equal(only.confirmed, 1);
  assert.equal(discovery, 0);
  assert.equal(downloads.size, 1);
  assert.equal(verifiedLocalIds.length, 1);
  assert.equal(await readCurrentRaw(only.operationId), null);
  assert.equal((await history.page()).total, 0);
  const localOnlyJobs = (await history.jobs()).items.map(project);
  assert.deepEqual(localOnlyJobs, [{ provider: 'local', status: 'verified', sourceApi: 'local-save',
    operationId: only.operationId, outputId: verifiedLocalIds[0] }]);
  const localOnlyRecord = await localSaves.read(verifiedLocalIds[0]);
  assert.equal(localOnlyRecord.downloadId, 1);
  assert.equal(localOnlyRecord.state, 'complete');
  receipt.localOnly = { captureCount: captures, cloudDiscoveryCalls: discovery, rawCurrentExists: false,
    historyRows: 0, queueRows: localOnlyJobs, localFile: await digestFile(localFiles.get(1)) };

  await host.request('save', { name: 'Mixed fixture', websites: [{ kind: 'all' }], destinations: [local, google] });
  const configuredDiscovery = discovery;
  const mixed = await capture();
  assert.equal(mixed.confirmed, 2);
  assert.equal(discovery - configuredDiscovery, 1);
  assert.equal(downloads.size, 2);
  const row = await readCurrentRaw(mixed.operationId);
  assert.deepEqual(row.screenshot.plan.outputs.map(output => output.target.provider), ['google']);
  const remoteId = row.screenshot.plan.outputs[0].outputId;
  const remote = retainedScreenshotOutput(row, { operationId: mixed.operationId, outputId: remoteId });
  assert.equal(remote.confirmed, true);
  assert.equal(remote.checksum, expected);
  const localRow = await localSaves.read(verifiedLocalIds[1]);
  assert.equal(localRow.operationId, mixed.operationId);
  assert.notEqual(localRow.id, remoteId);
  assert.equal(localRow.downloadId, 2);
  assert.equal(localRow.state, 'complete');
  await history.close();
  const archive = (await history.page()).items.map(project);
  assert.deepEqual(archive, [{ provider: 'google', status: 'verified', sourceApi: 'screenshot',
    operationId: mixed.operationId, outputId: remoteId }]);
  const mixedJobs = (await history.jobs()).items.filter(job => job.actionId === mixed.operationId).map(project);
  assert.equal(mixedJobs.length, 2);
  assert.deepEqual(new Set(mixedJobs.map(job => job.outputId)), new Set([localRow.id, remoteId]));
  assert.ok(mixedJobs.every(job => job.status === 'verified'));
  receipt.mixed = { captureCount: captures - 1, cloudDiscoveryCalls: discovery - configuredDiscovery,
    rawCurrentProvider: 'google', archive, queueRows: mixedJobs,
    localFile: await digestFile(localFiles.get(2)), remoteFixtureFile: await digestFile(cloudObjects.get(remoteId)) };
  receipt.status = 'PASS';
} catch (error) {
  receipt.status = 'FAIL';
  receipt.error = error.stack?.split('\n').slice(0, 8).join('\n');
  process.exitCode = 1;
} finally {
  for (const timeout of deadlines) clearTimeout(timeout);
  await current.close();
  await history.close();
  await rm(root, { recursive: true, force: true });
  console.log(JSON.stringify(receipt, null, 2));
}
