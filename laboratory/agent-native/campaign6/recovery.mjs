// Synthetic Chrome boundary. Loads the pinned, unmodified production background.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {IDBFactory} from 'fake-indexeddb';
import {createCurrentStore} from '../src/persistence/current-store.mjs';
import {createOperationalRecovery} from '../src/persistence/operational-recovery.mjs';
import {createAestheticHost} from '../src/aesthetic/host.mjs';

const scenario = process.argv[2];
const preference = 'aestheticPreferenceV1';
const defaults = {schemaVersion: 1, id: 'onyx-arcade', onyxFinish: 'onyx'};
const old = {...defaults, onyxFinish: 'azure'};
const established = !['virgin', 'missing-handler', 'intact-corrupt', 'intact-valid'].includes(scenario);
const local = new Map(established ? [['currentProvenance', {version: 1, established: true}]] : []);
const indexedDB = globalThis.indexedDB = new IDBFactory();
const intact = scenario.startsWith('intact-');
if (intact) {
  const setup = createCurrentStore({indexedDB});
  const state = await setup.read();
  await setup.commitProduct({...state, expectedRevision: 0, idempotencyKey: 'fixture-prior', fingerprint: 'fixture-prior'});
  await setup.close();
}
if (['corrupt', 'intact-corrupt'].includes(scenario)) local.set(preference, {schemaVersion: 2, id: 'unknown'});
if (['packaged-valid', 'intact-valid', 'write-race'].includes(scenario)) local.set(preference, old);
if (scenario === 'ordered') local.set(preference, {onyxFinish: 'onyx', id: 'onyx-arcade', schemaVersion: 1});

let fault, reads = 0, writes = 0, sourceReads = 0, unexpected = 0;
const entered = Promise.withResolvers();
const release = Promise.withResolvers();
const delayedReadReturned = Promise.withResolvers();
const heldWriteCommitted = Promise.withResolvers();
const events = new Map();
const event = name => {
  const handlers = new Set();
  events.set(name, handlers);
  return {addListener: fn => handlers.add(fn), removeListener: fn => handlers.delete(fn)};
};
const clock = new Map();
const menus = new Map();
const downloads = new Map();
const captured = new Map();
const sourceUrl = 'https://files.example/control.png';
const sourceBytes = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 42);
const deny = () => { unexpected++; throw Error('UNEXPECTED_EXTERNAL_EFFECT'); };
globalThis.fetch = async (url, options) => {
  if (url !== sourceUrl || options?.credentials !== 'omit') return deny();
  sourceReads++;
  return new Response(sourceBytes, {headers: {'content-type': 'image/png'}});
};
function storage(values) {
  return {
    setAccessLevel: async () => {},
    getKeys: async () => [...values.keys()],
    async get(keys) {
      if (values === local && keys === preference) {
        reads++;
        if (fault === 'read') throw Error('SYNTHETIC_STORAGE_READ_REJECTED');
        if (fault === 'delay' || fault === 'deadline') {
          const snapshot = structuredClone(values.get(preference));
          entered.resolve();
          await release.promise;
          delayedReadReturned.resolve();
          return {[preference]: snapshot};
        }
      }
      const selected = keys == null ? [...values.keys()] : [keys].flat();
      return Object.fromEntries(selected.filter(key => values.has(key)).map(key => [key, structuredClone(values.get(key))]));
    },
    async set(patch) {
      if (values === local && Object.hasOwn(patch, preference)) {
        writes++;
        if (fault === 'dom-quota') throw new DOMException('SYNTHETIC_QUOTA', 'QuotaExceededError');
        if (fault === 'named-quota') throw Object.assign(Error('SYNTHETIC_QUOTA'), {name: 'QuotaExceededError'});
        if (fault === 'plain-quota') throw Error('SYNTHETIC_QUOTA');
        if (fault === 'dropped') return;
        if (fault === 'submitted-write') {
          entered.resolve();
          await release.promise;
          values.set(preference, structuredClone(patch[preference]));
          heldWriteCommitted.resolve();
          return;
        }
        if (fault === 'write-race') {
          values.set(preference, structuredClone(old));
          return;
        }
      }
      for (const [key, value] of Object.entries(patch)) values.set(key, structuredClone(value));
    },
    async remove(keys) { for (const key of [keys].flat()) values.delete(key); },
  };
}
const id = 'fixture-recovery';
const runtime = {
  id, getURL: path => 'chrome-extension://' + id + '/' + path, sendMessage: async () => {},
  onMessage: event('message'), onInstalled: event('installed'), onStartup: event('startup')
};
globalThis.chrome = {
  runtime, storage: {local: storage(local), session: storage(new Map()), onChanged: event('storage')},
  identity: {getRedirectURL: path => 'https://' + id + '.chromiumapp.org/' + path, getAuthToken: deny, launchWebAuthFlow: deny},
  contextMenus: {
    onClicked: event('menu'),
    create(row, callback) { menus.set(row.id, structuredClone(row)); callback(); },
    update(id, row, callback) { menus.set(id, {...menus.get(id), ...structuredClone(row)}); callback(); },
    remove(id, callback) { menus.delete(id); callback(); },
    removeAll(callback) { menus.clear(); callback(); }
  },
  alarms: {onAlarm: event('alarms'), create: async name => clock.set(name, true), get: async name => clock.get(name), clear: async name => clock.delete(name)},
  action: {onClicked: event('action'), setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {}, setIcon: async () => {}},
  permissions: {contains: async ({origins}) => origins?.includes('https://files.example/*') === true},
  downloads: {
    onChanged: event('download-change'), onCreated: event('download-create'),
    async download({url, filename}) {
      const downloadId = downloads.size + 1;
      const bytes = Buffer.from(url.split(',')[1], 'base64');
      captured.set(downloadId, bytes);
      downloads.set(downloadId, {id: downloadId, byExtensionId: id, url, filename, state: 'complete', fileSize: bytes.length});
      return downloadId;
    },
    async search({id, urlRegex}) {
      return [...downloads.values()].filter(row => id === row.id || urlRegex && new RegExp(urlRegex).test(row.url));
    }
  }
};

await import('../extension/background.mjs');
function send(method, params) {
  const message = {channel: 'engine', version: '3+1.1', method, params};
  const sender = {id, url: runtime.getURL('extension/app.html')};
  return new Promise((resolve, reject) => {
    for (const listener of events.get('message')) {
      if (listener(message, sender, resolve) === true) return;
    }
    reject(Error('FIXTURE_NO_RECEIVER'));
  });
}
const inspect = async () => (await send('getEngineHealth', {view: 'recovery'})).data;
const params = (preview, key) => ({previewToken: preview.previewToken, idempotencyKey: key,
  ...(preview.eligibility === 'confirmation-required' ? {replace: true} : {})});
const reopen = async () => {
  const reader = createCurrentStore({indexedDB});
  try { return await reader.read(); }
  finally { await reader.close(); }
};
const before = await inspect();
assert.ok(before.previewToken, JSON.stringify(before));
assert.equal(before.mode, established ? 'PACKAGED_LOCAL_RECOVERY' : 'RESUME_INTACT');

if (scenario === 'missing-handler') {
  // A withdrawn registration is a separate hypothetical topology control.
  const controlCurrent = createCurrentStore({indexedDB: new IDBFactory()});
  const recovery = createOperationalRecovery({current: controlCurrent, services: {},
    reconcile: async () => ({state: 'completed'})});
  const result = await recovery.execute(params(await recovery.status(), 'unwired'), {
    actor: 'gui', confirm: async () => true, authorize: async () => true
  });
  assert.equal(result.state, 'completed');
  assert.equal(result.components.appearance, undefined);
  await controlCurrent.close();
  console.log(JSON.stringify({scenario, state: result.state, appearance: 'absent', unexpected}));
  process.exitCode = unexpected ? 1 : 0;
} else {
  fault = ({'read-error': 'read', 'named-quota': 'named-quota', 'plain-quota': 'plain-quota', 'dom-quota': 'dom-quota',
    dropped: 'dropped', 'write-race': 'write-race', delayed: 'delay', deadline: 'deadline',
    'partial-save': 'dropped', 'submitted-write': 'submitted-write'})[scenario];
  const firstParams = params(before, 'first');
  const pending = send('recoverOperations', firstParams);
  let competing = null;
  if (['delayed', 'deadline', 'submitted-write'].includes(scenario)) {
    await entered.promise;
    competing = (await send('recoverOperations', {...firstParams, idempotencyKey: 'competing'})).code;
    assert.equal(competing, 'RECOVERY_IN_PROGRESS');
    if (scenario === 'delayed') {
      fault = null;
      release.resolve();
    }
  }
  const response = await pending;
  const first = response.data;
  const partial = ['read-error', 'named-quota', 'plain-quota', 'dom-quota', 'dropped', 'write-race', 'deadline', 'partial-save', 'submitted-write'].includes(scenario);
  const appearance = partial ? ['named-quota', 'deadline', 'submitted-write'].includes(scenario)
    ? 'RECOVERY_STORAGE_UNAVAILABLE' : 'RECOVERY_COMPONENT_UNAVAILABLE' : 'ready';
  assert.equal(first?.state, partial ? 'partial' : 'completed', JSON.stringify(response));
  assert.equal(first.components.appearance.code ?? first.components.appearance.state, appearance);
  assert.equal(first.saveVerification, 'not-run');
  assert.equal(first.providerCalls, 0);
  assert.equal(first.receiptEvidence, 'recorder');
  const durable = await reopen();
  const receiptRead = await send('getEngineHealth', {view: 'recovery', receiptId: first.operationId});
  assert.equal(receiptRead.data.receipt.operationId, first.operationId);
  assert.ok(local.get('criticalBreadcrumbs').recoveryReceipts.some(row => row.operationId === first.operationId));
  assert.equal(durable.product.revision, first.revision);
  assert.equal(durable.operationalRecoveryPending ?? false, partial);
  assert.equal(durable.generation.applied, first.nativeAcknowledgement);

  let save = null;
  if (scenario === 'partial-save') {
    const row = local.get('nativeRegistration').desired.rows.find(row => row.providerAction === 'local');
    assert.ok(menus.has(row.id));
    for (const click of events.get('menu')) click({menuItemId: row.id, srcUrl: sourceUrl, pageUrl: sourceUrl, mediaType: 'image'});
    for (let tries = 0; tries < 200 && !local.has('lastSave'); tries++) await new Promise(resolve => setTimeout(resolve, 5));
    const result = local.get('lastSave');
    assert.equal(result?.code, 'LOCAL_DOWNLOAD_COMPLETE', JSON.stringify(result));
    const raw = indexedDB.open('redown-local-downloads-v1');
    const db = await new Promise((resolve, reject) => { raw.onsuccess = () => resolve(raw.result); raw.onerror = () => reject(raw.error); });
    const read = db.transaction('outputs', 'readonly').objectStore('outputs').index('downloadId').get(1);
    const saved = await new Promise((resolve, reject) => { read.onsuccess = () => resolve(read.result); read.onerror = () => reject(read.error); });
    db.close();
    assert.equal(saved.state, 'complete');
    assert.equal(saved.operationId, result.operationId);
    assert.equal(downloads.size, 1);
    assert.deepEqual([...captured.get(1)], [...sourceBytes]);
    assert.equal((await reopen()).operationalRecoveryPending, true);
    save = {fixtureBytes: saved.bytes, sha256: createHash('sha256').update(captured.get(1)).digest('hex'), sourceReads};
  }

  let shelfFinish = null;
  const initialPreference = local.has(preference) ? structuredClone(local.get(preference)) : null;
  if (intact) {
    assert.deepEqual(initialPreference, scenario === 'intact-valid' ? old : {schemaVersion: 2, id: 'unknown'});
    const host = createAestheticHost({storage: chrome.storage.local, onlyOnyxArcade: true});
    await host.restore();
    shelfFinish = host.getOnyxFinish();
    assert.deepEqual(local.get(preference), scenario === 'intact-valid' ? old : defaults);
  }
  let retry = null;
  let repeated = null;
  let lateWrite = null;
  if (partial) {
    const preview = await inspect();
    assert.equal(preview.mode, 'PACKAGED_LOCAL_RECOVERY');
    assert.equal(preview.eligibility, 'ready');
    if (scenario === 'partial-save') {
      const second = (await send('recoverOperations', params(preview, 'second-with-fault'))).data;
      assert.equal(second.state, 'partial');
      assert.equal(second.condition, 'READABLE');
      assert.equal(second.components.appearance.code, 'RECOVERY_COMPONENT_UNAVAILABLE');
      assert.equal(second.configurationCommit, 'confirmed');
      assert.equal(second.revision, first.revision);
      assert.notEqual(second.operationId, first.operationId);
      repeated = {condition: second.condition, code: second.code, appearance: second.components.appearance.code,
        revision: second.revision, confirmed: second.configurationCommit, nativeAck: second.nativeAcknowledgement,
        marker: (await reopen()).operationalRecoveryPending, newOperation: true};
    }
    fault = null;
    const request = params(await inspect(), 'retry');
    const second = (await send('recoverOperations', request)).data;
    assert.equal(second.state, 'completed');
    assert.notEqual(second.operationId, first.operationId);
    assert.equal(second.revision, first.revision);
    assert.equal((await reopen()).operationalRecoveryPending, undefined);
    assert.equal((await send('recoverOperations', request)).data.replayed, true);
    assert.equal((await send('recoverOperations', {...request, replace: true})).code, 'IDEMPOTENCY_CONFLICT');
    if (scenario === 'deadline') {
      const beforeLate = writes;
      release.resolve();
      await delayedReadReturned.promise;
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(writes, beforeLate);
    }
    if (scenario === 'submitted-write') {
      const host = createAestheticHost({storage: chrome.storage.local, onlyOnyxArcade: true});
      await host.restore();
      await host.applyOnyxFinish('azure');
      assert.deepEqual(local.get(preference), old);
      release.resolve();
      await heldWriteCommitted.promise;
      assert.deepEqual(local.get(preference), defaults);
      assert.equal((await reopen()).operationalRecoveryPending, undefined);
      lateWrite = {changedFinish: 'azure', reorderedWriteResult: 'onyx', markerReopened: false};
    }
    retry = {sameRevision: true, newOperation: true, replayed: true, markerRemoved: true};
  } else {
    assert.equal((await send('recoverOperations', firstParams)).data.replayed, true);
  }
  if (!intact) assert.deepEqual(local.get(preference), defaults);
  assert.equal(unexpected, 0);
  console.log(JSON.stringify({scenario, mode: first.mode, condition: first.condition, state: first.state,
    code: first.code, appearance, committed: first.configurationCommit, revision: first.revision,
    marker: partial, componentStates: Object.fromEntries(Object.entries(first.components).sort().map(([name, part]) => [name, part.state])),
    saveVerification: first.saveVerification, rereadReceipt: first.receiptEvidence, nativeAck: first.nativeAcknowledgement,
    initialPreference, shelfFinish, reads, writes, competing, save, repeated, retry, unexpected,
    ...(lateWrite ? {lateWrite} : {})}));
}
