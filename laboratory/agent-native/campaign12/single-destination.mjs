import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(process.argv[2] ?? '.');
const { createOperations, journalKey } = await import(pathToFileURL(resolve(root, 'redown-mini/src/operations.mjs')));
const packet = Buffer.alloc(8193, 123);
const digest = createHash('sha256').update(packet).digest('hex');
const data = 'data:application/octet-stream;base64,' + packet.toString('base64');
const workloads = [{ rate: 1, count: 3 }, { rate: 5, count: 15 }, { rate: 10, count: 30 }, { count: 100 }, { count: 500 }];
const results = [];

for (const provider of ['local', 'google']) for (const { rate, count } of workloads) {
  const disk = {};
  const outputs = new Map();
  const storage = {
    async get(key) { return { [key]: structuredClone(disk[key]) }; },
    async set(value) { Object.assign(disk, structuredClone(value)); }
  };
  const downloads = {
    async download({ filename, url, conflictAction }) {
      assert.equal(provider, 'local');
      assert.equal(conflictAction, 'uniquify');
      assert.equal(createHash('sha256').update(Buffer.from(url.split(',')[1], 'base64')).digest('hex'), digest);
      const id = outputs.size + 1;
      outputs.set(id, { id, filename: '/fixture/' + filename, url, byExtensionId: 'fixture', state: 'complete', fileSize: packet.length });
      return id;
    },
    async search({ id }) { return outputs.has(id) ? [outputs.get(id)] : []; }
  };
  const google = {
    async publish(output, bytes, checkpoint) {
      assert.equal(provider, 'google');
      assert.equal(createHash('sha256').update(bytes).digest('hex'), digest);
      await checkpoint({ providerStage: 'submitted' });
      // Fixed in-process fixture latency, not Drive timing.
      await delay(35);
      assert.equal(outputs.has(output.id), false);
      outputs.set(output.id, { filename: output.filename });
      return { objectId: output.id, evidence: 'provider-checksum' };
    }
  };
  const ops = createOperations(storage, downloads, { extensionId: 'fixture', google });
  const target = provider === 'local' ? { provider, id: 'redown', path: 'ReDown' }
    : { provider, id: 'general-cloud', authority: { accountId: 'fixture-actor', parentId: 'fixture-root', epoch: 'controlled' } };
  const calls = [];
  const durations = [];
  const started = performance.now();
  for (let index = 0; index < count; index++) {
    if (rate && index) await delay(Math.max(0, started + index * 1000 / rate - performance.now()));
    const requested = performance.now();
    calls.push(ops.run('native', 0, async () => ({ data, claims: [[]], targets: [target], name: 'fixture' }), provider)
      .then(row => { durations.push(performance.now() - requested); return row; }, error => {
        assert.equal(error.code, 'SAVE_QUEUE_FULL');
        return null;
      }));
  }
  const rows = (await Promise.all(calls)).filter(Boolean);
  const elapsedMs = Math.round(performance.now() - started);
  const status = ops.capacity();
  assert.equal(rows.length + status.rejected, count);
  assert.equal(status.accepted, rows.length);
  assert.equal(status.settledOnReturn, rows.length);
  assert.equal(outputs.size, rows.length);
  assert.equal(new Set([...outputs.values()].map(output => output.filename)).size, outputs.size);
  assert.equal(disk[journalKey].every(row => row.outputs.length === 1 && row.outputs[0].state === 'complete'), true);
  durations.sort((a, b) => a - b);
  results.push({
    provider, workload: rate ? rate + '/second' : count + ' simultaneous', requests: count,
    ...status, elapsedMs, p95SettlementMs: Math.round(durations[Math.ceil(durations.length * .95) - 1]),
    peakProcessRssKiB: process.resourceUsage().maxRSS, outputs: outputs.size, duplicates: 0, missing: 0
  });
}
console.log(JSON.stringify({ tier: 'controlled single-destination right-click storage and transport boundaries', results }, null, 2));
