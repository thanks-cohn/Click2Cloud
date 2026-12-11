import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createConfig } from '../../../redown-mini/src/config.mjs';
import { screenshotOutputs } from '../../../redown-mini/src/destinations.mjs';

const fixture = JSON.parse(await readFile(new URL('fixtures/screenshot-local.json', import.meta.url), 'utf8'));
const bindings = ['screenshot.capture.alt-q', 'screenshot.capture.ctrl-shift-y'];

test('a v2 import with an inherited four-card limit remains readable after Apply and restart', async () => {
  const disk = {};
  const storage = { async get(key) { return { [key]: structuredClone(disk[key]) }; },
    async set(update) { Object.assign(disk, structuredClone(update)); } };
  const open = () => createConfig(storage, { version: '0.1.8' });
  const first = open();
  async function apply(config, value) {
    const text = JSON.stringify(value);
    const preview = await config.applyAction({ action: 'preview', kind: 'screenshot', text, portable: true });
    const receipt = await config.applyAction({ action: 'commit', kind: 'screenshot', target: preview.id,
      revision: preview.revision, portable: true });
    assert.equal((await config.applyAction({ action: 'export', kind: 'screenshot' })).text, text);
    return receipt;
  }
  await apply(first, { schemaVersion: 1, activeCardLimit: 4, rules: [{
    name: 'Legacy Local', active: true, websites: [], destinations: [{ provider: 'local' }]
  }] });
  const extended = { ...fixture, rules: Array.from({ length: 4 }, (_, index) =>
    ({ ...fixture.rules[0], name: 'Rule ' + (index + 1) })) };
  const receipt = await apply(first, extended);
  const restarted = open();
  const { screenshot, menu } = await restarted.read();
  assert.equal(screenshot.value.activeCardLimit, 4);
  for (const command of bindings) {
    const outputs = screenshotOutputs(screenshot, menu, 'https://fixture.test/', command);
    assert.deepEqual(outputs.map(({ path, contributors }) => [path, contributors]),
      [['', [0, 1, 2, 3]], ['ReDown', [0, 1, 2, 3]]]);
  }
  const undone = await restarted.applyAction({ action: 'undo', kind: 'screenshot', target: receipt.target,
    revision: receipt.after, portable: true });
  const previous = await restarted.read();
  assert.equal(previous.screenshot.revision, undone.after);
  assert.deepEqual(screenshotOutputs(previous.screenshot, previous.menu, 'https://fixture.test/', bindings[0])
    .map(({ path }) => path), ['ReDown-Mini']);
});

test('a persisted 0.1.7 Apply with an implicit limit can be read and undone without replacing intent', async () => {
  const previous = { schemaVersion: 1, dedup: true, diagnosticsEnabled: true, defaultHandled: false, activeCardLimit: 4,
    rules: [{ name: 'Previous', active: true, websites: [], destinations: [{ provider: 'local' }] }] };
  const applied = { ...fixture, rules: Array.from({ length: 4 }, (_, index) => ({ ...fixture.rules[0], name: 'Route ' + index })) };
  const initialStorage = {};
  const storage = { async get(key) { return { [key]: structuredClone(initialStorage[key]) }; },
    async set(update) { Object.assign(initialStorage, structuredClone(update)); } };
  const { initialMenu } = await import('../../../redown-mini/src/contract.mjs');
  const intent = JSON.stringify(applied);
  initialStorage['redown-mini.config.v1'] = { schema: 1,
    screenshot: { value: applied, intent, revision: 2, preview: null, undo: { before: 1, id: 'fixture', value: previous },
      receipt: { action: 'commit', target: 'fixture', before: 1, after: 2 } },
    menu: { value: initialMenu('0.1.7'), revision: 0, preview: null, undo: null, receipt: null }
  };
  const config = createConfig(storage, { version: '0.1.8' });
  assert.equal((await config.read()).screenshot.value.activeCardLimit, 4);
  assert.equal((await config.applyAction({ action: 'export', kind: 'screenshot' })).text, intent);
  await config.applyAction({ action: 'undo', kind: 'screenshot', target: 'fixture', revision: 2 });
  assert.deepEqual((await config.read()).screenshot.value, previous);
});

function event() {
  const listeners = new Set();
  return { addListener: listener => listeners.add(listener), removeListener: listener => listeners.delete(listener),
    emit: (...args) => { for (const listener of listeners) listener(...args); }, listeners };
}
test('capture rejects access denial, frame mismatch and change away and back during initial observation', async () => {
  const { capture } = await import('../../../redown-mini/src/browser.mjs');
  const tab = { id: 1, windowId: 2, url: 'https://fixture.test/' };
  const command = bindings[0];
  let trigger = 'denied';
  let captures = 0;
  const api = {
    windows: { getLastFocused: async () => ({ id: 2, focused: true }), onFocusChanged: event() },
    tabs: { query: async () => [tab], onActivated: event(), onUpdated: event(),
      captureVisibleTab: async () => { captures++; return 'fixture-png'; } },
    scripting: { executeScript: async () => {
      if (trigger === 'denied') throw Error('synthetic API denial');
      if (trigger === 'race') {
        api.tabs.onUpdated.emit(1, { status: 'loading' });
        api.tabs.onUpdated.emit(1, { status: 'complete' });
      }
      return [{ documentId: 'doc', frameId: trigger === 'frame' ? 1 : 0, result: tab.url }];
    } }
  };
  for (const [mode, code] of [['denied', 'SCREENSHOT_ACCESS_UNAVAILABLE'], ['frame', 'SCREENSHOT_DOCUMENT_CHANGED'],
    ['race', 'SCREENSHOT_DOCUMENT_CHANGED']]) {
    trigger = mode;
    await assert.rejects(() => capture(api, tab, command, { revision: 0 }), { code });
    assert.equal(api.tabs.onUpdated.listeners.size, 0);
    assert.equal(captures, 0);
  }
  trigger = 'stable';
  assert.equal((await capture(api, tab, command, { revision: 0 })).data, 'fixture-png');
  assert.equal(captures, 1);
});

test('destination preview reports exact built-in paths and provider readiness without exposing authority', async () => {
  const { screenshotPreviewTargets } = await import('../../../redown-mini/src/destinations.mjs');
  const config = { ...fixture, rules: [{ ...fixture.rules[0], destinations: [...fixture.rules[0].destinations,
    { provider: 'google', location: 'redown-folder', accountId: 'fixture-actor' }] }] };
  const menu = { revision: 0, value: { schemaVersion: 1 } };
  assert.deepEqual(screenshotPreviewTargets(config, menu, {}), [
    { label: 'Downloads/', ready: true }, { label: 'Downloads/ReDown/', ready: true },
    { label: 'Google Drive · My Drive/ReDown/', ready: false }
  ]);
  assert.deepEqual(screenshotPreviewTargets(config, menu, {
    'redown-folder': { accountId: 'fixture-actor', parentId: 'private-folder', epoch: 'fixture-epoch' }
  }).at(-1), { label: 'Google Drive · My Drive/ReDown/', ready: true });
});
