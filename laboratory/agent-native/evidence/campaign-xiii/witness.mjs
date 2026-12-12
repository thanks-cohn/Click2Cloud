// Post-build controlled witnesses. All identity, transport, UI and storage are test doubles.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createGoogle, origin, scope } from '../../../../redown-mini/src/google.mjs';
import { start } from '../../../../redown-mini/src/worker.mjs';
import { recorder, exportReport } from '../../../../redown-mini/src/recorder.mjs';
const { IDBFactory, IDBKeyRange } = createRequire(import.meta.url)('fake-indexeddb');
globalThis.IDBKeyRange = IDBKeyRange;
async function save(name, current, factory) {
  const raw = await (await exportReport(current, 'json', factory)).text();
  assert.doesNotMatch(raw, /fixture-secret|fixture-actor|upload_id|https:/);
  await writeFile(join(process.argv[2], name + '.json'), raw, { flag: 'wx' });
  return JSON.parse(raw).events;
}
function event() {
  return {
    addListener(fn) {
      this.fire = fn;
    },
  };
}
const factory = new IDBFactory(),
  disk = {};
const storage = {
  get: async (k) => ({ [k]: structuredClone(disk[k]) }),
  set: async (o) => Object.assign(disk, structuredClone(o)),
};
const folder = {
  id: 'managed',
  parents: ['actual-root'],
  name: 'redown',
  appProperties: { redownDestination: 'v1' },
  mimeType: 'application/vnd.google-apps.folder',
  trashed: false,
  capabilities: { canAddChildren: true },
};
let upload,
  object,
  puts = 0,
  probes = 0,
  removed = 0;
const google = createGoogle({
  registration: { client_id: '12345-controlled.apps.googleusercontent.com', scopes: [scope] },
  identity: {
    getAuthToken: async () => ({ token: 'fixture-secret', grantedScopes: [scope] }),
    removeCachedAuthToken: async () => {
      removed++;
    },
  },
  storage,
  emit: (...args) => recordings.emit(...args),
  request: async (address, opt) => {
    const { pathname: path } = new URL(address);
    if (path.endsWith('/about'))
      return ++probes === 1
        ? Response.json({}, { status: 401 })
        : Response.json({ user: { permissionId: 'fixture-actor' } });
    if (path === '/drive/v3/files') return Response.json({ files: [folder] });
    if (path.endsWith('/managed')) return Response.json(folder);
    if (opt.method === 'POST') {
      upload = JSON.parse(opt.body);
      return new Response(null, { headers: { location: origin + '/upload/drive/v3/files?upload_id=test' } });
    }
    if (opt.method === 'PUT') {
      if (++puts === 2) return Response.json({}, { status: 401 });
      object = {
        ...upload,
        id: 'object',
        trashed: false,
        size: String(opt.body.length),
        sha256Checksum: createHash('sha256').update(opt.body).digest('hex'),
      };
      return Response.json({ id: object.id });
    }
    assert.equal(path, '/drive/v3/files/object');
    return Response.json(object);
  },
});
const api = {
  runtime: {
    id: 'fixture',
    getManifest: () => ({ version: '0.1.10' }),
    getURL: (p) => 'chrome-extension://fixture/' + p,
    onInstalled: event(),
    onStartup: event(),
    onMessage: event(),
    sendMessage: async () => {},
  },
  storage: { local: storage },
  sidePanel: { open: async () => {} },
  commands: { onCommand: event() },
  contextMenus: { onClicked: event() },
  downloads: { onChanged: event() },
};
const { operations, recordings } = start(api, {
  google: { ...google, status: () => ({ state: 'unregistered' }) },
  recording: { factory },
});
const message = (action, options) =>
  new Promise((resolve, reject) =>
    api.runtime.onMessage.fire(
      { channel: 'mini-settings-v1', action, options },
      { id: 'fixture', url: api.runtime.getURL('shelf.html') },
      (r) => (r.error ? reject(Error(r.error)) : resolve(r.value)),
    ),
  );
await recordings.control('start', { mode: 'heavy' });
api.commands.onCommand.fire('open.settings', { windowId: 7 });
await Promise.resolve();
assert.equal(await message('navigate', { windowId: 7 }), true);
await message('render', { stage: 'settings' });
await google.connect();
assert.equal(removed, 1);
await google.prepareFolder();
async function submit() {
  return operations.run(
    'native',
    1,
    async () => ({
      claims: [[]],
      name: 'fixture',
      data: 'data:text/plain;base64,YWJj',
      targets: [{ provider: 'google', id: 'redown-folder', authority: google.readiness()['redown-folder'] }],
    }),
    'google',
  );
}
const initial = await submit();
assert.equal(initial.outputs[0].state, 'complete');
await submit();
assert.equal(puts, 2);
assert.equal(google.status().state, 'disconnected');
await message('rates.set', { kind: 'native', value: { actions: 1, unit: 'seconds', period: 10 } });
for (let i = 0; i < 2; i++)
  api.contextMenus.onClicked.fire({ menuItemId: 'redown-mini.local.999.local.invalid' }, { id: 7 });
await new Promise((r) => setTimeout(r, 120));
const events = await save('adapter', (await recordings.control('stop')).current, factory);
for (const phase of ['folder', 'auth', 'api', 'api.begin', 'verified', 'settings', 'render', 'rejection'])
  assert.ok(
    events.some((e) => e.phase === phase),
    phase,
  );
assert.equal(events.filter((e) => e.phase === 'api' && e.method === 'PUT').length, 2);
assert.ok(events.some((e) => e.phase === 'auth' && e.state === 'disconnected' && e.http === 401));
assert.ok(events.some((e) => e.phase === 'rejection' && e.code === 'USER_RATE_LIMIT'));
// Advance a controlled wall clock only. Simulate worker replacement before expiration.
const idb = new IDBFactory();
let now = Date.now();
const boot = () => recorder('0.1.10', { factory: idb, clock: () => now });
const first = boot();
await first.control('start', { mode: 'heavy', hours: 1 });
now += 2;
const second = boot();
await second.ready;
now += 3600000;
const { current } = await second.control('status');
assert.equal(current.state, 'Incomplete/Error');
assert.equal(current.gaps, 1);
const life = await save('restart', current, idb);
for (const phase of ['gap', 'worker', 'expiry', 'finalize']) assert.ok(life.some((e) => e.phase === phase));
console.log('Controlled adapter and restart observations verified');
assert.equal(events.find((e) => e.phase === 'terminal' && e.state === 'uncertain').producer, 'operations');
await new Promise((r) => setTimeout(r, 15300));
const final = (await recordings.control('status')).current;
assert.equal(final.state, 'Incomplete/Error');
assert.equal(final.pending.length, 1);
const settled = await save('settled', final, factory);
assert.deepEqual(settled.slice(0, events.length), events);
assert.equal(puts, 2);
console.log('Stopped with pending upload. Settlement timed out without replay.');
