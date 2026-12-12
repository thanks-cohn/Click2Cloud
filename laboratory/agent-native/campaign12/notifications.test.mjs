import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rules, decide, presenter } from '../../../redown-mini/src/notifications.mjs';

test('every decision row is reachable and uses a unique ID and message', () => {
  const ids = new Set(), messages = new Set();
  for (const row of rules) {
    const event = Object.fromEntries(Object.entries(row.when).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]));
    if (row.id === null) { assert.equal(decide(event), null); continue; }
    assert.equal(decide(event), row);
    assert.ok(row.lifetime > 0 && row.severity && row.source && row.message);
    assert.ok(!ids.has(row.id) && !messages.has(row.message));
    ids.add(row.id);
    messages.add(row.message);
  }
});

test('warnings take precedence over successful settings, connection and capture messages', () => {
  for (const [event, id] of [
    [{ type: 'admission', code: 'JOURNAL_CAPACITY' }, 'busy'],
    [{ type: 'admission', code: 'CONFIG_WRITE_UNAVAILABLE' }, 'declined'],
    [{ type: 'google.connect', folderError: true }, 'login-folder'],
    [{ type: 'google.connect' }, 'login'],
    [{ type: 'destinations.set', menuReady: false }, 'menu-pending'],
    [{ type: 'manifest.apply', folderError: true, unchanged: true }, 'folder-failed'],
    [{ type: 'save', kind: 'screenshot', state: 'rejected', code: 'SCREENSHOT_DESTINATION_DISABLED' }, 'empty'],
    [{ type: 'save', kind: 'screenshot', state: 'partial' }, 'partial'],
    [{ type: 'save', state: 'uncertain' }, 'uncertain'],
    [{ type: 'save', kind: 'native', state: 'failed' }, 'save-failed'],
    [{ type: 'operations.list' }, undefined],
  ]) assert.equal(decide(event)?.id, id);
});

test('newer activity owns the popup and expiry, duplicate and late results stay quiet', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const shown = [];
  const view = presenter(row => shown.push(row.id), () => shown.push('hide'));
  const finish = { type: 'save', state: 'complete', kind: 'native', operationId: 'A' };
  view.notify({ ...finish, state: 'pending' }, 10);
  view.notify(finish, 10);
  view.notify(finish, 10);
  t.mock.timers.tick(2500);
  view.notify({ type: 'error', action: 'google.connect' }, 20);
  view.notify(finish, 10);
  t.mock.timers.tick(2000);
  assert.deepEqual(shown, ['pending', 'saved', 'sign-in-failed']);
  t.mock.timers.tick(6000);
  view.notify(finish, 10);
  assert.equal(shown.at(-1), 'hide');
  view.notify({ type: 'google.folder' }, 30);
  view.dismiss();
  t.mock.timers.tick(10000);
  assert.deepEqual(shown.slice(3), ['hide', 'folder', 'hide']);
});
