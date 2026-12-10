import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { capturePlan, parseScreenshotManifest, screenshotManifestJson, websiteCondition, screenshotCommands } from '../src/screenshot/rules.mjs';
import { parseManifest } from '../src/manifest/schema.mjs';
import { createManifestService } from '../src/manifest/service.mjs';
import { compileMenuSpec } from '../src/core/menu-spec.mjs';
import { createChromeRegistrar } from '../src/chrome/registrar.mjs';
import { createLocalSaveDownloads } from '../src/chrome/local-save-downloads.mjs';
import { createScreenshotBackground } from '../extension/screenshot-background.mjs';

const cases = JSON.parse(await readFile(new URL('./campaign-viii-scenarios.json', import.meta.url)));
const profile = process.argv[2];
assert(['base-v4', '1.0.20'].includes(profile));
const observation = {};
const expectCode = code => error => error.code === code;
const [first, second] = screenshotCommands;
const ids = { operationId: '00000000-0000-4000-8000-000000000011', captureId: '00000000-0000-4000-8000-000000000012', commandId: first };
const local = { provider: 'local' };
const rule = { ruleId: '00000000-0000-4000-8000-000000000021', name: 'Fixture Local', revision: 1, active: true, websites: [], destinations: [local] };
const context = { url: cases.page, tabId: 13, windowId: 3, documentId: 'fixture-document' };
const plan = (rules, extra = {}, overrides = {}) => capturePlan({
  ids, config: { revision: 7, dedup: true, rules, ...extra }, context,
  startedAt: '2026-12-10T00:00:00.000Z', ...overrides,
});

observation.screenshotPredicate = [];
for (const site of cases.websitePartitions) {
  for (const [command, other] of [[first, second], [second, first]]) {
    for (const [active, shortcut, participates] of [
      [false, undefined, false], [false, command, false], [false, other, false],
      [true, undefined, true], [true, command, true], [true, other, false],
    ]) {
      const result = plan([{ ...rule, active, shortcut, websites: site.conditions.map(websiteCondition) }], {},
        { ids: { ...ids, commandId: command } });
      const expected = participates && site.matches;
      assert.equal(!!result, expected, site.id);
      if (expected) {
        assert.deepEqual(result.matchedRuleIds, [rule.ruleId]);
        assert.equal(result.outputs[0].outputId, ids.captureId + '-1');
        assert.equal(result.configurationVersion, 7);
      }
      observation.screenshotPredicate.push([site.id, command, active, shortcut ?? null, !!result]);
    }
  }
}
const peer = { ...rule, ruleId: '00000000-0000-4000-8000-000000000022' };
for (const [dedup, contributors] of [[true, [[rule.ruleId, peer.ruleId]]], [false, [[rule.ruleId], [peer.ruleId]]]]) {
  const result = plan([rule, peer], { dedup });
  assert.deepEqual(result.outputs.map(output => output.ruleIds), contributors);
  assert.equal(new Set(result.outputs.map(output => output.key)).size, contributors.length);
}
assert.equal(plan([rule], { automaticRuleId: rule.ruleId }), null);
assert.equal(plan([], { onboardingVirgin: true }).outputs[0].target.provider, 'local');
assert.equal(plan([rule], {}, { oneOff: local }).configurationVersion, null);
assert.throws(() => plan([rule], {}, { context: { url: 'chrome://extensions/' } }), expectCode(cases.expected.unsupportedPage));
observation.screenshotRoutingControls = 6;

const screenshotJson = JSON.stringify(cases.screenshotManifest);
const menuJson = JSON.stringify(cases.menuManifest);
const limit = 2 * 1024 * 1024;
const pad = (json, size) => json + ' '.repeat(size - Buffer.byteLength(json));
const withUnicode = JSON.stringify({ ...cases.screenshotManifest, rules: [{ ...cases.screenshotManifest.rules[0], name: 'é' }] });
const normalized = parseScreenshotManifest(screenshotJson);
const emitted = screenshotManifestJson(normalized);
assert.equal(screenshotManifestJson(parseScreenshotManifest(emitted)), emitted);
assert.equal(screenshotManifestJson(parseScreenshotManifest('\uFEFF' + screenshotJson)), emitted);
assert.equal(parseScreenshotManifest(pad(withUnicode, limit)).rules[0].name, 'é');
assert.throws(() => parseScreenshotManifest(pad(withUnicode, limit + 1)), expectCode('SCREENSHOT_MANIFEST_TOO_LARGE'));
assert.throws(() => parseScreenshotManifest('{"schemaVersion":2}'), expectCode('SCREENSHOT_MANIFEST_VERSION_UNSUPPORTED'));
assert.throws(() => parseScreenshotManifest(JSON.stringify({ ...cases.screenshotManifest, activeCardLimit: 5 })), expectCode('SCREENSHOT_MANIFEST_INVALID'));
assert.throws(() => parseScreenshotManifest(JSON.stringify({ ...cases.screenshotManifest, defaultRule: 0, automaticRule: 0 })), expectCode('SCREENSHOT_MANIFEST_INVALID'));
const oldDefault = parseScreenshotManifest('{"schemaVersion":1,"rules":[],"defaultTarget":{"provider":"local"}}');
assert.equal(oldDefault.rules.length, 1);
assert.equal(oldDefault.defaultRuleId, oldDefault.rules[0].ruleId);
assert.deepEqual(JSON.parse(screenshotManifestJson(oldDefault)).rules[0].destinations, [local]);
assert.deepEqual(parseManifest(pad(menuJson, limit)), cases.menuManifest);
assert.throws(() => parseManifest(pad(menuJson, limit + 1)), expectCode('MANIFEST_INVALID'));
assert.throws(() => parseManifest('\uFEFF' + menuJson), expectCode('MANIFEST_INVALID'));
assert.throws(() => parseManifest(menuJson.replace('"bindings"', '"__proto__":{},"bindings"')), expectCode('MANIFEST_INVALID'));
observation.manifestControls = { screenshot: 8, menu: 4 };

const draftId = 'fixture-draft', preimage = { draftId, idempotencyKey: 'fixture', fingerprint: 'original' };
let saved = { draft: { id: draftId, manifest: cases.menuManifest, mapping: {}, options: {} }, undo: preimage };
let writes = 0;
const manifestService = createManifestService({
  current: { findRetry: async () => null },
  store: { read: async () => structuredClone(saved), write: async value => { saved = structuredClone(value); writes++; } },
  authorize: async () => true,
});
try {
  assert.deepEqual(await manifestService.invoke('discardMenuManifest', { draftId }, 'fixture'), { discarded: true });
  assert.equal(saved.draft, null);
  assert.equal(writes, 1);
  observation.menuDiscardAmbiguous = 'discarded';
} catch (error) {
  assert.equal(writes, 0);
  assert.equal(saved.draft.id, draftId);
  observation.menuDiscardAmbiguous = error.code;
}
assert.equal(observation.menuDiscardAmbiguous, cases.expected.menuDiscardAmbiguous[profile]);
assert.deepEqual(saved.undo, preimage);

globalThis.IDBKeyRange = IDBKeyRange;
const png = await readFile(new URL('../' + cases.sourceByteOracle.fixture, import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(hash(png), cases.sourceByteOracle.sha256);
const requests = [], native = new Map(), downloads = new Map();
const event = () => ({ addListener() {}, removeListener() {} });
const tab = { id: context.tabId, windowId: context.windowId, url: context.url };
let captureCount = 0;
const settings = {};
let finishCommand;
const chrome = {
  runtime: { id: 'fixture-extension', async sendMessage(message) {
    if (message.channel === 'screenshot-result' && message.state !== 'uploading') finishCommand?.(message);
  } },
  storage: { local: { get: async key => ({ [key]: settings[key] }),
    set: async data => Object.assign(settings, structuredClone(data)) } },
  tabs: { query: async () => [tab], onActivated: event(), onUpdated: event(), onRemoved: event(), onReplaced: event(),
    captureVisibleTab: async () => { captureCount++; return 'data:image/png;base64,' + png.toString('base64'); } },
  windows: { getLastFocused: async () => ({ id: context.windowId, type: 'normal', focused: true }), onFocusChanged: event() },
  webNavigation: { getFrame: async () => ({ documentId: context.documentId, url: context.url, documentLifecycle: 'active' }),
    onCommitted: event(), onHistoryStateUpdated: event() },
  downloads: { onCreated: event(), onChanged: event(),
    async download(input) {
      const actual = hash(Buffer.from(input.url.split(',')[1], 'base64'));
      assert.equal(actual, cases.sourceByteOracle.sha256);
      requests.push(actual);
      const id = requests.length;
      downloads.set(id, { id, url: input.url, byExtensionId: chrome.runtime.id, state: 'complete', fileSize: png.length });
      return id;
    },
    async search({ id, urlRegex }) {
      return [...downloads.values()].filter(item => id === undefined ? new RegExp(urlRegex).test(item.url) : item.id === id);
    } },
  contextMenus: { onClicked: event(), create(props, done) { native.set(props.id, props); done(); return props.id; },
    update(id, changes, done) {
      if (native.has(id)) native.set(id, { ...native.get(id), ...changes });
      else chrome.runtime.lastError = { message: 'Cannot find menu item with id ' + id };
      done();
      delete chrome.runtime.lastError;
    } },
};
const indexedDB = new IDBFactory();
const acquire = async ({ sourceUrl }) => {
  assert.equal(sourceUrl, cases.page);
  return { bytes: png, filename: 'fixture.png', mime: 'image/png' };
};
const localSaves = createLocalSaveDownloads({ chrome, indexedDB, acquire });
const forbidden = () => assert.fail('unexpected remote effect');
const screenshot = createScreenshotBackground({
  chrome, oauth: {}, current: { recordRemoteResult: forbidden }, fileApi: {},
  screenshotConnections: { connected: forbidden, bind: forbidden }, basic: {}, localSaves,
  retryCache: { store: forbidden, remove: forbidden },
});
const command = () => new Promise(resolve => {
  finishCommand = resolve;
  screenshot.onCommand(first, tab);
});
settings.screenshotRulesV1 = { schemaVersion: 1, revision: 7, dedup: true,
  rules: [{ ...rule, websites: [{ kind: 'host', value: 'other.example.test' }] }] };
const noMatch = await command();
assert.equal(noMatch.code, cases.expected.zeroMatch);
assert.equal(captureCount, 0);
assert.equal(requests.length, 0);
settings.screenshotRulesV1.rules[0].websites = [];
const shot = await command();
assert.equal(shot.state, 'confirmed');
assert.equal(captureCount, 1);

let currentReadable = false;
const registrar = createChromeRegistrar({ chrome,
  beforeClick: async () => { if (!currentReadable) throw Error('unreadable'); },
  dispatch: (action, { info, tab }) => { assert.equal(action.providerAction, 'local'); return localSaves.click(info, tab); },
});
try {
  const product = { show: { simple: false, nested: false, depth: false, flat: false },
    providerVisibility: { cloudflare: false, 'google-drive': false, dropbox: false, onedrive: false } };
  const spec = compileMenuSpec({ mode: 'composite', product, generation: 1 });
  const row = spec.rows.find(item => item.providerAction === 'local');
  assert(row);
  assert.equal((await registrar.apply(spec)).code, 'NATIVE_ACKNOWLEDGED');
  assert.deepEqual([...native.keys()], [row.id]);
  assert.deepEqual([...native.values()][0].contexts, ['image', 'link', 'video', 'audio']);
  const info = { menuItemId: row.id, linkUrl: cases.page };
  assert.equal((await registrar.handleClick(info, tab)).code, cases.expected.localWithoutCurrent);
  assert.equal(requests.length, 1);
  currentReadable = true;
  assert.equal((await registrar.handleClick({ menuItemId: row.id, pageUrl: cases.page }, tab)).code, 'PROVIDER_ACTION_INVALID');
  assert.equal(requests.length, 1);
  assert.equal((await registrar.handleClick(info, tab)).state, cases.expected.localNative);
} finally {
  registrar.close();
}
const reopened = createLocalSaveDownloads({ chrome, indexedDB, acquire });
const readback = await reopened.list(1);
assert.equal(readback.total, 2);
assert.deepEqual(readback.rows.map(row => row.state), [cases.expected.localNative, cases.expected.localScreenshot]);
assert.equal(new Set(readback.rows.map(row => row.id)).size, 2);
assert.equal(requests.length, 2);
observation.localBoundary = { byteHashes: requests, downloadStates: readback.rows.map(row => row.state), distinctOutputs: true,
  nativeRows: native.size, zeroMatchCaptures: 0, screenshotCaptures: captureCount, rejectedNativeDownloads: 0 };
console.log(JSON.stringify(observation));
