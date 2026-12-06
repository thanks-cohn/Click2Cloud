// Exercise the pinned configuration dispatcher and inspect CURRENT independently.
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const runtime = resolve(process.argv[2] ?? '.');
const load = path => import(pathToFileURL(resolve(runtime, path)));
const requireAtRuntime = createRequire(resolve(runtime, 'package.json'));
requireAtRuntime('fake-indexeddb/auto');
const {createEngineApi} = await load('src/api/service.mjs');
const {createPermissions} = await load('src/api/permissions.mjs');
const {createCurrentStore} = await load('src/persistence/current-store.mjs');
const {BUILD_INFO} = await load('dist/click2cloud/src/build-info.mjs');
const dbName = 'campaign-003-current-fixture';
const request = operation => new Promise((ok, fail) => {
  operation.onsuccess = () => ok(operation.result);
  operation.onerror = () => fail(operation.error);
});
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
let establishment = {}, injectAbort = false, faults = 0;
const current = createCurrentStore({
  dbName, clock: () => 1000, readEstablishment: async () => establishment,
  retainEstablishment: async proof => { establishment = proof; },
  fault(stage) {
    if (injectAbort && stage === 'beforeCommit') {
      faults++;
      throw Error('FIXTURE_ABORT');
    }
  },
});
const result = {testId:'ANC-CURRENT-03', attemptId:process.env.REDOWN_PROBE_ATTEMPT_ID, build:BUILD_INFO};
const api = createEngineApi({
  current, authorize: async () => true,
  engine: {getEvidence: () => ({})}, // Keep the native boundary explicitly unobserved.
});
const invoke = (method, params = {}) => api.invoke({version:'3+1.1', method, params}, 'fixture');
const change = (theme, idempotencyKey, expectedRevision) => ({
  changes:[{type:'setTheme', theme}], idempotencyKey, expectedRevision,
});
const outcome = value => ({state:value.state, code:value.code, replayed:value.receipt.replayed ?? null});

async function authorizationCases() {
  const permissions = createPermissions({clock: () => 1000});
  const methods = ['getConfiguration', 'loginStatus'];
  const grant = {actor:'fixture-reader', methods, accounts:['fixture-account'], expiresAt:2000};
  let phases = [], reads = 0, revokeAtResolution = false, oauthReads = 0;
  const guarded = createEngineApi({
    current, engine:{},
    readState(context) { reads++; return current.read(context); },
    oauth:{status:async () => { oauthReads++; return {state:'DISCONNECTED', accounts:[]}; }},
    authorize(request) {
      const phase = request.phase ?? (request.bindings === undefined ? 'request' : 'resolved');
      phases.push(phase);
      const accepted = permissions.authorize(request);
      if (revokeAtResolution && phase === 'resolved') permissions.revoke(grant.actor);
      return accepted;
    },
  });
  async function sample(method) {
    phases = [];
    const before = reads;
    const reply = await guarded.invoke({version:'3+1.1', method, params:{}}, grant.actor);
    return {state:reply.state, code:reply.code, phases, reads:reads-before, hasData:Object.hasOwn(reply,'data')};
  }
  permissions.issue(grant);
  const requestDenied = await sample('getConfiguration');
  permissions.issue({...grant, allConfiguration:true});
  const allowed = await sample('getConfiguration');
  revokeAtResolution = true;
  const responseDenied = await sample('getConfiguration');
  revokeAtResolution = false;
  await current.close();
  await request(indexedDB.deleteDatabase(dbName));
  permissions.issue({...grant, allConfiguration:true});
  const configAfterLoss = await sample('getConfiguration');
  const authAfterLoss = await sample('loginStatus');
  return {requestDenied, allowed, responseDenied, configAfterLoss, authAfterLoss, oauthReads};
}

async function snapshot() {
  const db = await request(indexedDB.open(dbName));
  try {
    const tx = db.transaction(['state', 'journal', 'checkpoints'], 'readonly');
    const stores = await Promise.all(['state', 'journal', 'checkpoints'].map(name => request(tx.objectStore(name).getAll())));
    const [state, journal] = stores;
    const product = state.find(row => row.id === 'product')?.value;
    return {digest:digest(stores), revision:product?.revision ?? null, theme:product?.theme ?? null,
      keys:state.map(row => row.id), journal:journal.map(row => row.kind)};
  } finally {
    db.close();
  }
}

try {
  const fresh = await invoke('getConfiguration');
  const first = change('light', 'first', 0);
  const commit = await invoke('commitConfigChange', first);
  await current.close();
  const committed = await snapshot();
  const read = await invoke('getConfiguration');
  const replay = await invoke('commitConfigChange', first);
  const stale = await invoke('commitConfigChange', change('dark', 'stale', 0));
  const conflict = await invoke('commitConfigChange', change('dark', 'first', 1));
  const afterReplay = await snapshot();
  injectAbort = true;
  const aborted = await invoke('commitConfigChange', change('dark', 'aborted', 1));
  injectAbort = false;
  await current.close();
  const afterAbort = await snapshot();
  result.revisionAndReplay = {
    fresh: {state:fresh.data?.configurationState, revision:fresh.data?.product?.revision},
    commit: outcome(commit), persisted:{revision:committed.revision, theme:committed.theme},
    readback:{revision:read.data?.product?.revision, theme:read.data?.product?.theme},
    replay:outcome(replay), stale:outcome(stale), conflict:outcome(conflict),
    journal:committed.journal, unchangedAfterRejections:afterReplay.digest === committed.digest,
  };
  result.atomicAbort = {
    faults, failed:outcome(aborted), durableDigestUnchanged:afterAbort.digest === committed.digest,
    hasAbortedRetry:afterAbort.keys.includes('retry:fixture:aborted'),
  };
  result.authorization = await authorizationCases();
  const missing = await invoke('getConfiguration');
  result.establishedMissing = {
    state:missing.state, code:missing.code, subreason:missing.diagnostic?.subreason,
    hasData:Object.hasOwn(missing,'data'), databaseRecreated:(await indexedDB.databases()).some(db => db.name === dbName),
  };
  result.storeDigests = {committed:committed.digest, afterReplay:afterReplay.digest, afterAbort:afterAbort.digest};
  result.status = 'PASS'; // Execution completed. The registered oracle scores the observations separately.
} catch (error) {
  result.status = 'FAIL';
  result.error = error.message;
  process.exitCode = 1;
} finally {
  await current.close();
  console.log(JSON.stringify(result, null, 2));
}
