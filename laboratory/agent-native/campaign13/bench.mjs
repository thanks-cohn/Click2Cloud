import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { recorder, exportReport } from '../../../redown-mini/src/recorder.mjs';
const { IDBFactory, IDBKeyRange } = createRequire(import.meta.url)('fake-indexeddb');
globalThis.IDBKeyRange = IDBKeyRange;
const mode = process.argv[2];
const { createOperations } = await import(
  pathToFileURL(resolve(process.argv[3] ?? '.', 'redown-mini/src/operations.mjs'))
);
const factory = new IDBFactory(),
  r = recorder('test', { factory });
await r.ready;
if (['light', 'heavy'].includes(mode)) await r.control('start', { mode });
const disk = {},
  outputs = new Map();
const store = {
  get: async (key) => ({ [key]: structuredClone(disk[key]) }),
  set: async (o) => Object.assign(disk, structuredClone(o)),
};
const data = 'data:application/octet-stream;base64,' + Buffer.alloc(8193, 123).toString('base64');
const engine = createOperations(
  store,
  {
    download: async ({ url, filename }) => {
      const id = outputs.size + 1;
      outputs.set(id, {
        id,
        url,
        byExtensionId: 'fixture',
        state: 'complete',
        filename: '/fixture/' + filename,
        fileSize: 8193,
      });
      return id;
    },
    search: async ({ id }) => [outputs.get(id)],
  },
  { extensionId: 'fixture', emit: r.emit },
);
const latencies = [],
  cpu = process.cpuUsage(),
  start = performance.now();
for (let i = 0; i < 105; i++) {
  const then = performance.now();
  await engine.run('native', 1, async () => ({ name: 'fixture.bin', claims: [[]], data }));
  latencies.push(performance.now() - then);
}
await engine.reconcile();
const s = (await r.control('stop')).current;
const elapsed = performance.now() - start,
  used = process.cpuUsage(cpu);
latencies.sort((a, b) => a - b);
async function sizeOf(format) {
  let n = 0;
  await exportReport(s, format, factory, { write(part) { n += Buffer.byteLength(part); }, close() {}, async abort() {} });
  return n;
}
const bytes = s ? await sizeOf('jsonl') : 0;
console.log(
  JSON.stringify({
    mode,
    elapsed,
    outputs: outputs.size,
    history: (await engine.list()).length,
    p50: latencies[52],
    p95: latencies[99],
    cpuMs: (used.user + used.system) / 1000,
    rssKiB: process.resourceUsage().maxRSS,
    events: s?.count ?? 0,
    gaps: s?.gaps ?? 0,
    eventsPerSave: (s?.count ?? 0) / 105,
    bytesPerEvent: bytes / (s?.count || 1),
    jsonBytes: s ? await sizeOf('json') : 0,
    bytesPerSecond: (bytes * 1000) / elapsed,
  }),
);
