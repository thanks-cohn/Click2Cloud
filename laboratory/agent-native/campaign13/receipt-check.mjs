import { fixtureText } from './recording-test-helper.mjs';
// Controlled recorder boundary. No browser, UI, OAuth, files or network.
import { createRequire } from 'node:module';
import { recorder, exportReport } from '../../../redown-mini/src/recorder.mjs';
const { IDBFactory, IDBKeyRange } = createRequire(import.meta.url)('fake-indexeddb');
globalThis.IDBKeyRange = IDBKeyRange;
const factory = new IDBFactory();
const r = recorder('0.1.10', { factory });
await r.ready;
await r.control('start', { mode: 'light' });
const operationId = crypto.randomUUID();
const outputId = operationId + '-1';
const fields = {
  operationId, outputId, provider: 'google', objectId: 'test-object',
  sha256: 'a'.repeat(64), bytes: 78, proof: 'provider-checksum',
};
r.emit('worker', 'input', { kind: 'screenshot' });
r.emit('operations', 'attempt', { operationId });
r.emit('operations', 'output', {
  operationId, outputId, provider: 'google', destination: 'general-cloud',
  parentId: 'root', state: 'prepared',
});
r.emit('google', 'verified', { ...fields, parentId: 'test-mydrive-id' });
r.emit('operations', 'output', {
  ...fields, destination: 'general-cloud', parentId: 'root', state: 'complete',
  filename: 'Screenshot-' + outputId + '.png',
});
r.emit('operations', 'terminal', { operationId, state: 'complete' });
const { current } = await r.control('stop');
process.stdout.write(await fixtureText(exportReport, current, 'json', factory));
