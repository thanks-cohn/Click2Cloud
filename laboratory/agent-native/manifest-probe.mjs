// Follow a synthetic menu manifest through the pinned dispatcher and real CURRENT store.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const runtime = resolve(process.argv[2] ?? '.');
const load = path => import(pathToFileURL(resolve(runtime, path)));
const fixture = 'tests/fixtures/menu-manifest.mjs';
const requireAtRuntime = createRequire(resolve(runtime, 'package.json'));
requireAtRuntime('fake-indexeddb/auto');
globalThis.fetch = async () => { throw Error('FIXTURE_NETWORK_DENIED'); };
const {createEngineApi} = await load('src/api/service.mjs');
const {createCurrentStore} = await load('src/persistence/current-store.mjs');
const {createEngine} = await load('src/core/engine.mjs');
const {createChromeRegistrar} = await load('src/chrome/registrar.mjs');
const {createManifestStore} = await load('src/manifest/service.mjs');
const {exportMenuManifest} = await load('src/manifest/export.mjs');
const {qaFixture, qaInventory} = await load(fixture);
const {BUILD_INFO} = await load('dist/click2cloud/src/build-info.mjs');
const dbName = 'campaign-003-manifest-fixture';
const current = createCurrentStore({dbName, clock:() => 1000});
const result = {
  testId:'ANC-MANIFEST-03', attemptId:process.env.REDOWN_PROBE_ATTEMPT_ID, build:BUILD_INFO,
  fixtureSha256:createHash('sha256').update(await readFile(resolve(runtime, fixture))).digest('hex'),
};
const configuration = structuredClone(qaFixture());
configuration.configs.simple.destinations = configuration.configs.simple.destinations.slice(0, 1);
configuration.configs.nested.destinations = [];
configuration.configs.depth.scopes = [];
const target = configuration.configs.simple.destinations[0].target;
let savedDraft, locationReady = false, approvalRequests = 0, providerCreates = 0;
const chromeRows = new Map();
const chrome = {
  runtime:{},
  contextMenus:{
    create(row, callback) { chromeRows.set(row.id, row); callback(); },
    update(id, row, callback) { chromeRows.set(id, {...chromeRows.get(id), ...row}); callback(); },
    remove(id, callback) { chromeRows.delete(id); callback(); },
    removeAll(callback) { chromeRows.clear(); callback(); },
  },
};
const registrar = createChromeRegistrar({chrome});
const engine = createEngine({current, registrar, getAuthorization:async () => null});
const options = {
  current, engine, authorize:async () => true,
  confirm:async () => { approvalRequests++; return false; },
  getInventory:async () => qaInventory(configuration),
  manifestStore:createManifestStore({load:async () => savedDraft, save:async value => { savedDraft = value; }}),
  manifestLocations:{
    inspect:async targets => targets.map(target => ({target, ready:locationReady,
      state:locationReady ? 'EXISTING_READY' : 'BUCKET_MISSING'})),
    plan:async () => locationReady ? [] : [{target, workerName:'fixture-worker', prefixScope:'', prefixes:[target.prefix]}],
    create:async () => { providerCreates++; throw Error('FIXTURE_PROVIDER_CREATE_DENIED'); },
  },
};
let api = createEngineApi(options);
const invoke = (method, params = {}) => api.invoke({version:'3+1.1', method, params}, 'gui');
const request = operation => new Promise((ok, fail) => {
  operation.onsuccess = () => ok(operation.result);
  operation.onerror = () => fail(operation.error);
});
async function snapshot() {
  const db = await request(indexedDB.open(dbName));
  try {
    const tx = db.transaction(['state','journal'], 'readonly');
    const [state, journal] = await Promise.all(['state','journal'].map(name => request(tx.objectStore(name).getAll())));
    return {
      revision:state.find(row => row.id === 'product')?.value.revision ?? null,
      simple:state.find(row => row.id === 'mode:simple')?.value.destinations.map(row => row.target.prefix) ?? [],
      generation:state.find(row => row.id === 'generation')?.value ?? null,
      journalRows:journal.length,
    };
  } finally {
    db.close();
  }
}
const parameters = preview => ({
  draftId:preview.id, previewToken:preview.preview.token, expectedRevision:preview.preview.expectedRevision,
  idempotencyKey:'fixture-apply',
});
const outcome = reply => ({state:reply.state, code:reply.code});

try {
  const before = await invoke('getConfiguration');
  const staged = await invoke('previewMenuManifest', {json:JSON.stringify(exportMenuManifest(configuration))});
  api = createEngineApi(options); // Same draft storage, fresh dispatcher.
  const resumed = await invoke('getMenuManifestDraft');
  const pending = await invoke('inspectManifestBindings', {draftId:staged.data.id});
  const denied = await invoke('provisionMenuManifest', parameters(pending.data));
  const beforeApply = await snapshot();
  locationReady = true;
  const inspected = await invoke('inspectManifestBindings', {draftId:staged.data.id});
  const apply = {...parameters(inspected.data), partial:false};
  const stale = await invoke('commitMenuManifest', {...apply, previewToken:pending.data.preview.token});
  const afterStale = await snapshot();
  const committed = await invoke('commitMenuManifest', apply);
  const reopened = await invoke('getConfiguration');
  const projected = await invoke('previewContextMenu', {context:'link'});
  const row = projected.data?.roots.find(item => item.role === 'save');
  const chromeRow = chromeRows.get(row?.itemId);
  const afterApply = await snapshot();
  const draftAfterApply = await invoke('getMenuManifestDraft');
  const ack = await invoke('inspectNativeACK');
  const generated = await invoke('previewNativeMenu');
  const tree = await invoke('inspectMenuTree', {generation:ack.data.acknowledgedGeneration, limit:1});
  const page = {generation:tree.data.generation, cursor:tree.data.nextCursor, limit:1};
  const next = await invoke('inspectMenuTree', page);
  const wrongScope = await invoke('inspectMenuTree', {...page, includeOmissions:true});
  const generatedOnly = await invoke('inspectMenuTree', {generation:generated.data.generation, limit:1});
  const afterInspection = await snapshot();
  const replayed = await invoke('commitMenuManifest', apply);
  const afterReplay = await snapshot();

  result.preview = {
    initialRevision:before.data?.product?.revision, stage:outcome(staged), sameDraft:pending.data?.id === staged.data?.id,
    inspected:outcome(pending), readyBeforeApproval:pending.data?.preview.ready,
    totalBindings:pending.data?.preview.total, creationPlan:pending.data?.preview.creationPlan.length,
    denied:outcome(denied), approvalRequests, providerCreates, beforeApply,
    ready:inspected.data?.preview.ready, stale:outcome(stale), afterStale,
  };
  result.apply = {
    status:outcome(committed), reportedRemoteSave:committed.data?.remoteSave, raw:afterApply,
    readback:{revision:reopened.data?.product.revision,
      simple:reopened.data?.configs.simple.destinations.map(row => row.target.prefix)},
    native:committed.data?.native?.state, projection:outcome(projected),
    projected:{generation:projected.data?.generation, nativeAcknowledged:projected.data?.nativeAcknowledged,
      label:row?.label, target:row?.target, enabled:row?.enabled, chromeCallbackRowMatches:chromeRow?.title === row?.label &&
        chromeRow?.enabled === row?.enabled && Boolean(row)},
    replay:outcome(replayed),
    durableReplay:replayed.data?.receipt.replayed, unchangedAfterReplay:JSON.stringify(afterApply) === JSON.stringify(afterReplay),
  };
  result.inspection = {
    draftBefore:{...outcome(resumed), sameDraft:resumed.data?.draft.id === staged.data.id,
      undoAvailable:resumed.data?.undoAvailable},
    draftAfter:{...outcome(draftAfterApply), cleared:draftAfterApply.data?.draft === null,
      undoAvailable:draftAfterApply.data?.undoAvailable},
    acknowledgement:{...outcome(ack), desired:ack.data.desired.generation,
      acknowledged:ack.data.acknowledgedGeneration, pending:ack.data.pending},
    generated:{...outcome(generated), generation:generated.data.generation},
    pagedTree:{...outcome(next), generation:next.data.generation, total:tree.data.total, pageSizes:[tree.data.items.length,
      next.data.items.length], differentItems:tree.data.items[0]?.id !== next.data.items[0]?.id},
    wrongScope:outcome(wrongScope), generatedOnly:outcome(generatedOnly),
    snapshotUnchanged:JSON.stringify(afterApply) === JSON.stringify(afterInspection),
  };
  result.status = 'PASS';
} catch (error) {
  result.status = 'FAIL';
  result.error = error.message;
  process.exitCode = 1;
} finally {
  registrar.close();
  await current.close();
  console.log(JSON.stringify(result, null, 2));
}
