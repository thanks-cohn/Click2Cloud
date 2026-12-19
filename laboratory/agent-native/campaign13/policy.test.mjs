import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generate } from './scenarios.mjs';
import { policies, validate } from '../../../redown-mini/src/policy.mjs';
test('J03–07 J17 generated routes and fixed windows', () => {
  const { rows } = generate();
  assert.equal(rows.length, 1744);
  assert.deepEqual(
    rows.filter((r) => r.status !== 'PASS'),
    [],
  );
});
test('J16 J18 J19 typed limits, shared native window, persistence, reset and independent budgets', async () => {
  const disk = {};
  const boot = () => policies({ get: async () => disk, set: async (o) => Object.assign(disk, o) }, () => {});
  const p = boot();
  await p.ready;
  for (const actions of [0, -1, Infinity, NaN, '1', 2 ** 53, 1.2])
    assert.throws(() => validate({ actions, unit: 'ms', period: 1 }));
  for (const period of [0, -1, Infinity, NaN, '1', Number.MIN_VALUE])
    assert.throws(() => validate({ period, unit: 'ms', actions: 1 }));
  await p.set('native', { actions: 1, period: 0.25, unit: 'seconds' });
  assert.ok(p.allow('native', 0) && !p.allow('native', 249) && p.allow('native', 250));
  assert.ok(p.allow('screenshot', 250) && !p.allow('native', 251));
  const next = boot();
  await next.ready;
  assert.deepEqual(next.values, p.values);
  await next.set('native', null);
  assert.ok(next.allow('native', 1) && next.allow('native', 1));
});
