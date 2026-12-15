import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discover, key, preferences } from '../../../redown-mini/src/presentation.mjs';

const id = 'fixed-native-success';
const request = { action: 'set', id, context: 'open', value: true };
const reorder = (v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, reorder(v[k])])) : v;
function fixture(transform = v => v, initial = {}) {
  let disk = structuredClone(initial);
  const api = preferences({
    local: {
      get: async () => structuredClone(disk),
      set: async v => { disk = transform(structuredClone(v)); },
    },
  }, { request: async (_, work) => work() });
  return { api, readDisk: () => structuredClone(disk) };
}
test('order-sensitive legacy comparator misreports a successful write', async () => {
  const { api } = fixture(reorder);
  const plan = await api.plan(request);
  const saved = await api.apply(request, plan.revision, true);
  assert.notEqual(JSON.stringify(saved), JSON.stringify(plan.next));
  assert.deepEqual(saved, plan.next);
  assert.equal(saved.open[id], true);
});
test('normal readback remains confirmed', async () => {
  const { api } = fixture();
  assert.equal((await api.apply(request, 0, true)).open[id], true);
});
for (const [name, mutate] of [
  ['requested switch', p => { p.open[id] = false; }],
  ['revision', p => { p.revision++; }],
  ['unrelated preference', p => { p.visual.palette = 'night'; }],
]) test('rejects real mismatch: ' + name, async () => {
  const { api } = fixture(v => { mutate(v[key]); return reorder(v); });
  await assert.rejects(api.apply(request, 0, true), /WRITE_UNCONFIRMED/);
});
test('rejects invalid readback', async () => {
  const { api } = fixture(v => { delete v[key].open.master; return v; });
  await assert.rejects(api.apply(request, 0, true), /INVALID_PREFERENCES/);
});
test('preserves migrated choices on reordered readback', async () => {
  const old = structuredClone(discover().defaults);
  delete old.open[id];
  old.open.master = false;
  old.visual.palette = 'night';
  const { api } = fixture(reorder, { [key]: old });
  const saved = await api.apply(request, 0, true);
  assert.equal(saved.open[id], true);
  assert.equal(saved.open.master, false);
  assert.equal(saved.visual.palette, 'night');
});
