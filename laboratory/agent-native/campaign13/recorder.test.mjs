import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { recorder, exportReport, providers, registry } from '../../../redown-mini/src/recorder.mjs';
const { IDBFactory, IDBKeyRange } = createRequire(import.meta.url)('fake-indexeddb');
globalThis.IDBKeyRange = IDBKeyRange;

for (const mode of ['light', 'heavy'])
  test('J20 J22 J23 J25 J26 J27 J29 ' + mode, async () => {
    const factory = new IDBFactory();
    const mock = (key) => ({
      key,
      proof: key === 'bucket' ? 'ack' : 'readback',
      slots: 1,
      destinations: ['root'],
    });
    const adapters = registry(...Object.values(providers), mock('bucket'), mock('cloud'));
    assert.throws(() => registry(mock('bucket'), mock('bucket')));
    const r = recorder('0.1.10', { factory, adapters });
    await r.ready;
    r.emit('worker', 'input');
    await r.control('start', { mode });
    await assert.rejects(r.control('start'));
    for (let i = 0; i < 28 * Object.keys(adapters).length; i++) {
      const operationId = 'case-' + i;
      const provider = Object.keys(adapters)[i % Object.keys(adapters).length];
      r.emit('operations', 'attempt', { operationId });
      r.emit('operations', 'queue', { operationId });
      r.emit('operations', 'output', {
        operationId,
        provider,
        outputId: operationId + '-1',
        objectId: 'same',
        filename: '/private/output.png',
        token: 'secret',
        url: 'secret',
        state: provider === 'bucket' ? 'failed' : 'complete',
      });
      r.emit('operations', 'terminal', { operationId, state: provider === 'bucket' ? 'failed' : 'complete' });
    }
    const { current } = await r.control('stop');
    assert.equal(current.state, 'Completed');
    const data = await (await exportReport(current, 'json', factory)).text();
    assert.doesNotMatch(data, /secret|private|https:/);
    const report = JSON.parse(data);
    assert.equal(Object.keys(report.outputs).length, 28 * Object.keys(adapters).length);
    assert.equal(report.inventory.bucket.length, 28);
    assert.equal(
      report.events.some((e) => e.phase === 'queue'),
      mode === 'heavy',
    );
    assert.deepEqual(
      (await (await exportReport(current, 'jsonl', factory)).text())
        .trim()
        .split('\n')
        .map((x) => JSON.parse(x)),
      report.events,
    );
  });
test('J21 J31 expiry, restart and settlement without new admission', async () => {
  const factory = new IDBFactory();
  let time = 1000;
  const boot = () => recorder('test', { factory, clock: () => time });
  const r = boot();
  await assert.rejects(r.control('start', { hours: Infinity }));
  await r.control('start', { hours: 1 });
  r.emit('operations', 'attempt', { operationId: 'a' });
  await r.drain();
  time += 3600000;
  const next = boot();
  assert.equal((await next.control('status')).current.state, 'Finalizing');
  next.emit('operations', 'attempt', { operationId: 'b' });
  time += 16000;
  const { current } = await next.control('status');
  assert.deepEqual(current.pending, ['a']);
  assert.equal(current.state, 'Incomplete/Error');
  assert.equal(current.cutoff, 3601000);
});
test('J22 overload cannot silently pass', async () => {
  const r = recorder('test', { factory: new IDBFactory() });
  await r.control('start');
  for (let i = 0; i < 4300; i++) r.emit('worker', 'input');
  assert.ok((await r.control('stop')).current.gaps >= 188);
});
