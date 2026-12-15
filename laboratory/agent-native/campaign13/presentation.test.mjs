import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rules } from '../../../redown-mini/src/notifications.mjs';
import {
  discover,
  inspect,
  key,
  lookup,
  preflight,
  preferences,
  resolve,
  signal,
  validate,
} from '../../../redown-mini/src/presentation.mjs';
const { catalog, defaults } = discover();
const set = (id, value = false, context = 'open') => ({ action: 'set', id, context, value });
test('inventory, admission and first match', () => {
  assert.equal(new Set(catalog.entries.map((r) => r.id)).size, catalog.entries.length);
  assert.equal(catalog.entries.filter((r) => r.order).length, rules.length);
  for (const [i, row] of rules.entries()) {
    const r = catalog.entries[i];
    for (const field of Object.keys(row)) assert.deepEqual(r[field], row[field]);
    if (!r.id) continue;
    if (r.status !== 'admitted') {
      assert.throws(() => preflight(defaults, set(r.id)), /PROTECTED/);
      continue;
    }
    const off = preflight(defaults, set(r.id)).next;
    assert.equal(resolve(off, r.id, 'open').eligible, false);
    assert.equal(resolve(preflight(off, set(r.id, true)).next, r.id, 'open').eligible, true);
    if (r.closed === 'off') {
      const enabled = preflight(off, set(r.id, true, 'closed')).next;
      assert.equal(resolve(enabled, r.id, 'closed').eligible, true);
      assert.equal(resolve(enabled, r.id, 'open').stored, false);
    } else assert.throws(() => preflight(off, set(r.id, true, 'closed')), /UNAVAILABLE/);
  }
  assert.equal(
    lookup(signal({ type: 'save', kind: 'screenshot', state: 'failed', code: 'SCREENSHOT_CAPTURE_BUSY' })).id,
    'pacing',
  );
  for (const state of ['pending', 'complete']) {
    const event = signal({ type: 'save', kind: 'native', state, code: null });
    assert.equal(lookup(event).id, state === 'pending' ? 'pending' : 'saved');
    assert.ok(!Object.hasOwn(event, 'code'));
  }
  assert.equal(lookup(signal({ type: 'random' })), null);
  assert.throws(() => signal({ type: 'save', kind: 'native', state: 'invented' }));
  assert.throws(() => signal({}, 0, 2));
  assert.equal(signal({ type: 'debug.set', token: 'private' }).token, undefined);
});
test('revision fence, atomic guard, import and reversible overrides', async () => {
  let disk = {},
    queue = Promise.resolve();
  const api = preferences(
    {
      local: {
        get: async () => structuredClone(disk),
        set: async (v) => {
          disk = v;
        },
      },
    },
    { request: (_, work) => (queue = queue.catch(() => {}).then(work)) },
  );
  assert.equal((await api.plan(set('pending'))).affected.length, 1);
  assert.deepEqual(disk, {});
  await assert.rejects(api.apply(set('master'), 0), /CONFIRM_SCOPE/);
  for (const change of [
    { ...set('choice'), force: true },
    set('error'),
    set('master', 0),
    set('unknown'),
    set('busy', true, 'unknown'),
    { action: 'import', value: { ...defaults, open: { ...defaults.open, saved: false } } },
    { action: 'visual', id: 'title', value: 'url(x)' },
  ])
    await assert.rejects(api.apply(change, 0, true));
  assert.deepEqual(disk, {});
  const saved = await api.apply(set('pending', true, 'closed'), 0);
  await assert.rejects(api.apply(set('pending'), 0), /CONFLICT/);
  for (const id of ['consumer', 'severity.info', 'master']) {
    const result = await api.apply(set(id, false, 'closed'), (await api.read()).revision, true);
    assert.deepEqual(resolve(result, 'pending', 'closed'), {
      eligible: false,
      stored: true,
      reason: id,
      channel: 'Observation Console',
    });
    await api.apply(set(id, true, 'closed'), result.revision, true);
  }
  const muted = await api.apply({ action: 'mute' }, 7, true);
  assert.equal(muted.closed.pending, true);
  const reset = await api.apply({ action: 'defaults' }, 8, true);
  assert.deepEqual(reset.closed, defaults.closed);
  assert.equal((await api.apply({ action: 'import', value: saved }, 9, true)).closed.pending, true);
  disk[key] = { version: 2 };
  await assert.rejects(api.read(), /INVALID/);
});

import { context, preview, trace, readyCopy, compose } from '../../../redown-mini/src/presentation.mjs';
test('Static/Dynamic share identity, gates, selection and error containment', async () => {
  const s = signal({ type: 'save', kind: 'native', state: 'pending', operationId: 'aabbccdd' });
  let reads = [],
    messages = [];
  const render = (result, debug) => messages.push([result.text, debug.state]);
  const load = (path) => {
    reads.push(path);
    return Promise.resolve();
  };
  assert.equal(preview(s, defaults, 'open', {}, render, load).mode, 'Static');
  for (const [header, seed, secondary] of [
    ['fixed', 0, 'quiet'],
    ['mixed', 0, 'details'],
    ['pooled', 0, 'details'],
    ['pooled', 1000, 'quiet'],
  ]) {
    const before = reads.length;
    const result = preview(s, defaults, 'open', { mode: 'Dynamic', header, seed }, render, load);
    assert.equal(result.secondary, secondary);
    if (secondary === 'quiet') assert.equal(result.png, 'cat');
    assert.equal(reads.length, before + 1);
    assert.equal(reads.at(-1), result.path);
  }
  assert.ok(messages.every(([text, state]) => text === inspect('pending').message && state === 'pending'));
  assert.equal(
    preview(s, defaults, 'open', { mode: 'Dynamic', header: 'conflict' }, render, load).fallback,
    'quiet excludes cloud',
  );
  assert.equal(preview(s, defaults, 'closed', { mode: 'Dynamic' }, render, load).reason, 'pending');
  assert.equal(reads.length, 4);
  assert.ok(compose(defaults, 'pending', 'open', { mode: 'Dynamic', header: '__proto__' }).fallback);
  for (const fn of [
    undefined,
    () => {
      throw Error();
    },
    () => Promise.reject(Error()),
    () => new Promise(() => {}),
  ]) {
    for (let i = 0; i < 80; i++) preview(s, defaults, 'open', { mode: 'Dynamic' }, fn, fn);
  }
  await new Promise((r) => setImmediate(r));
  assert.equal(trace().length, 64);
  assert.equal(context('observation', { shelves: 0, consoles: 1, room: true }), 'closed');
  assert.equal(context('observation', { shelves: 1, consoles: 1, room: true }), null);
  assert.equal(context('observation', { shelves: 0, consoles: 2, room: true }), null);
  for (const provider of ['google', 'onedrive', 'dropbox']) {
    for (const state of ['connecting', 'expired', 'disconnected', 'unavailable'])
      assert.equal(readyCopy(provider, { state, folderReady: true }), '');
    const good = { state: 'connected', folderReady: true };
    assert.ok(readyCopy(provider, good));
    for (const key of ['connectionError', 'folderError', 'folderPending'])
      assert.equal(readyCopy(provider, { ...good, [key]: true }), '');
  }
});
