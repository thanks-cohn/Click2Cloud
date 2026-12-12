import { createHash, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGoogle, origin, scope } from '../../../redown-mini/src/google.mjs';

const type = 'application/vnd.google-apps.folder';
const bytes = new Uint8Array([1, 3, 3, 7]);
const hash = value => createHash('sha256').update(value).digest('hex');
const json = (data, status = 200) => Response.json(data, { status });

function fixture(options = {}) {
  const disk = {};
  const calls = [];
  const identityCalls = [];
  const objects = new Map();
  let actor = 'fixture-actor';
  let upload;
  let serial = 0;
  let rootFault;
  let probeFault;
  let invalidations = 0;
  const identity = {
    async getAuthToken(request) {
      identityCalls.push(structuredClone(request));
      return options.legacyToken ? 'controlled-token' : { token: 'controlled-token', grantedScopes: options.scopes ?? [scope] };
    },
    async removeCachedAuthToken() { invalidations++; }
  };
  const storage = { async get(key) { return { [key]: structuredClone(disk[key]) }; },
    async set(update) { Object.assign(disk, structuredClone(update)); } };
  const request = async (address, init) => {
    const url = new URL(address);
    assert.equal(url.origin, origin);
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.headers.Authorization, 'Bearer controlled-token');
    const { pathname: path, searchParams: parameters } = url;
    const method = init.method ?? 'GET';
    calls.push({ path, method, q: parameters.get('q') });
    if (path.endsWith('/about')) return probeFault?.() ?? json({ user: { permissionId: actor } });
    if (path.endsWith('/root')) return rootFault?.() ?? json({ id: 'root-fixture', mimeType: type, trashed: false });
    if (path.endsWith('/generateIds')) return json({ ids: ['folder-' + ++serial] });
    if (path === '/drive/v3/files' && method === 'POST') {
      const metadata = JSON.parse(init.body);
      objects.set(metadata.id, { ...metadata, parents: ['root-fixture'], trashed: false, capabilities: { canAddChildren: true } });
      if (options.loseFolder) throw Error('lost folder reply');
      return options.folderConflict ? json({}, 409) : json({ id: metadata.id });
    }
    if (path === '/drive/v3/files' && method === 'GET') {
      const q = parameters.get('q') ?? '';
      const found = [...objects.values()].filter(item => !item.trashed && (!q.includes("'root' in parents") || item.parents.includes('root-fixture')) && Object.entries(item.appProperties)
        .some(([key, value]) => q.includes("key='" + key + "' and value='" + value + "'")))
        .map(item => ({ id: item.id }));
      return json({ files: found, ...(options.incomplete ? { nextPageToken: 'page-2' } : {}) });
    }
    if (path === '/upload/drive/v3/files' && method === 'POST') {
      upload = JSON.parse(init.body);
      return new Response(null, { headers: { location: options.session ?? origin + path + '?upload_id=test' } });
    }
    if (path === '/upload/drive/v3/files' && method === 'PUT') {
      assert.equal(init.headers['Content-Range'], 'bytes 0-3/4');
      assert.deepEqual(init.body, bytes);
      options.beforePut?.();
      const uploaded = options.corrupt ? new Uint8Array([9, 9, 9, 9]) : init.body;
      objects.set('file-1', { ...upload, parents: upload.parents[0] === 'root' ? ['root-fixture'] : upload.parents, id: 'file-1', bytes: uploaded, size: '4', trashed: false,
        ...(!options.useReadback && { sha256Checksum: hash(uploaded) }) });
      if (options.loseAck) throw Error('lost PUT reply');
      return json({ id: 'file-1' });
    }
    const id = path.split('/').at(-1);
    const item = objects.get(id);
    if (!item) return json({}, 404);
    if (parameters.get('alt') === 'media') return new Response(item.bytes);
    return json(item);
  };
  const registration = { client_id: '12345-controlled.apps.googleusercontent.com', scopes: [scope] };
  const open = (configured = true) => createGoogle({ registration: configured ? registration : undefined, identity, storage, request });
  const output = authority => ({ authority, mime: 'application/octet-stream', filename: 'fixture.bin',
    id: randomUUID() + '-1', bytes: bytes.length, sha256: hash(bytes) });
  return { disk, calls, identityCalls, open, output, objects, switch: value => { actor = value; },
    fault: (kind, callback) => { if (kind === 'root') rootFault = callback; else probeFault = callback; },
    invalidations: () => invalidations };
}
const writes = (h, method) => h.calls.filter(call => call.method === method).length;

test('a missing OAuth configuration never starts Chrome OAuth or traffic', async () => {
  const h = fixture();
  const engine = h.open(false);
  await assert.rejects(engine.connect(), { code: 'GOOGLE_REGISTRATION_REQUIRED' });
  assert.deepEqual(engine.readiness(), {});
  assert.equal(h.calls.length + h.identityCalls.length, 0);
});

test('explicit consent, scoped actor/root, deliberate folder and exact publication proofs', async () => {
  const h = fixture({ useReadback: true });
  const engine = h.open();
  await engine.connect(false);
  assert.deepEqual(h.identityCalls, []);
  await engine.connect();
  assert.deepEqual(h.identityCalls[0].scopes, [scope]);
  assert.equal(h.identityCalls[0].interactive, true);
  assert.equal(writes(h, 'POST'), 0);
  await engine.prepareFolder();
  assert.equal(writes(h, 'POST'), 1);
  const target = engine.readiness()['redown-folder'];
  assert.equal(target.parentId, 'folder-1');
  const stages = [];
  const proof = await engine.publish(h.output(target), bytes, async fields => stages.push(fields.providerStage));
  assert.deepEqual(stages, ['submitted', 'acknowledged']);
  assert.equal(proof.evidence, 'provider-content-readback');
  assert.equal(writes(h, 'PUT'), 1);
  assert.doesNotMatch(JSON.stringify(h.disk), /controlled-token|upload_id/u);
  const restarted = h.open();
  await restarted.connect(false);
  await restarted.prepareFolder();
  assert.deepEqual(restarted.readiness(), engine.readiness());
  await restarted.disconnect();
  assert.deepEqual(restarted.readiness(), {});
});

test('lost folder create reply reconciles exact persisted ID without a second creation', async () => {
  const h = fixture({ loseFolder: true });
  const engine = h.open();
  await engine.connect();
  await engine.prepareFolder();
  await engine.prepareFolder();
  assert.equal(engine.readiness()['redown-folder'].parentId, 'folder-1');
  assert.equal(writes(h, 'POST'), 1);
  h.objects.get('folder-1').parents = ['other-root'];
  await assert.rejects(engine.publish(h.output(engine.readiness()['redown-folder']), bytes, async () => {}),
    { code: 'GOOGLE_FOLDER_UNVERIFIED' });
  assert.equal(writes(h, 'PUT'), 0);
  assert.equal(engine.readiness()['redown-folder'], undefined);
});

test('lost final ACK rereads exact matching object, with restart and no second PUT', async () => {
  const h = fixture({ loseAck: true });
  const engine = h.open();
  await engine.connect();
  const output = h.output(engine.readiness()['general-cloud']);
  await assert.rejects(engine.publish(output, bytes, async fields => {
    assert.equal(fields.providerStage, 'submitted');
    assert.equal(writes(h, 'PUT'), 0);
  }));
  const restarted = h.open();
  await restarted.connect(false);
  assert.equal((await restarted.reconcile(output)).evidence, 'provider-checksum');
  assert.equal(writes(h, 'PUT'), 1);
});

test('wrong scope, changed actor, incomplete discovery, malicious session and same-length corruption fail closed', async () => {
  const wrong = fixture({ scopes: ['not-drive-file'] });
  await assert.rejects(wrong.open().connect(), { code: 'GOOGLE_SCOPE_REQUIRED' });
  assert.equal(wrong.calls.length, 0);
  for (const [options, code] of [
    [{ session: 'https://elsewhere.invalid/upload/drive/v3/files?upload_id=a' }, 'GOOGLE_SESSION_INVALID'],
    [{ corrupt: true }, 'GOOGLE_BYTES_MISMATCH'],
  ]) {
    const h = fixture(options);
    const engine = h.open();
    await engine.connect();
    await assert.rejects(engine.publish(h.output(engine.readiness()['general-cloud']), bytes, async () => {}), { code });
    assert.equal(writes(h, 'PUT'), options.corrupt ? 1 : 0);
  }
  const h = fixture({ incomplete: true });
  const engine = h.open();
  await engine.connect();
  await assert.rejects(engine.prepareFolder(), { code: 'GOOGLE_FOLDER_AMBIGUOUS' });
  assert.equal(writes(h, 'POST'), 0);
  const output = h.output(engine.readiness()['general-cloud']);
  h.switch('different-actor');
  await assert.rejects(engine.publish(output, bytes, async () => {}), { code: 'GOOGLE_AUTH_CHANGED' });
  assert.deepEqual(engine.readiness(), {});
  assert.equal(writes(h, 'PUT'), 0);
});

test('the original writable managed folder is reused, with no name-only adoption or second creation', async () => {
  const h = fixture({ legacyToken: true });
  h.objects.set('old', { id: 'old', name: 'redown', mimeType: type, trashed: false, parents: ['root-fixture'],
    capabilities: { canAddChildren: true }, appProperties: { redownDestination: 'v1' } });
  const engine = h.open();
  await engine.connect();
  await engine.prepareFolder();
  assert.equal(engine.readiness()['redown-folder'].parentId, 'old');
  assert.equal(writes(h, 'POST'), 0);
  const restarted = h.open();
  await restarted.restore();
  await restarted.prepareFolder();
  assert.equal(restarted.readiness()['redown-folder'].parentId, 'old');
  h.objects.get('old').capabilities.canAddChildren = false;
  await assert.rejects(engine.publish(h.output(engine.readiness()['redown-folder']), bytes, async () => {}), {
    code: 'GOOGLE_FOLDER_UNVERIFIED'
  });
  assert.equal(writes(h, 'PUT'), 0);
});

test('a 401 renews once passively while quota, permission and transient network faults never discard a valid connection', async () => {
  const h = fixture();
  const engine = h.open();
  let tries = 0;
  h.fault('root', () => json({}, 404));
  h.fault('about', () => tries++ === 0 ? json({ error: { errors: [{ reason: 'rateLimitExceeded' }] } }, 403) : undefined);
  await engine.connect();
  assert.equal(tries, 2);
  assert.ok(!h.calls.some(call => call.path.endsWith('/root')));
  tries = 0;
  h.fault('about', () => tries++ === 0 ? json({}, 401) : undefined);
  await engine.publish(h.output(engine.readiness()['general-cloud']), bytes, async () => {});
  assert.equal(h.invalidations(), 1);
  assert.equal(h.identityCalls.at(-1).interactive, false);
  for (const [fault, code] of [
    [() => json({}, 403), 'GOOGLE_ACCESS_DENIED'],
    [() => json({}, 429), 'GOOGLE_QUOTA'],
    [() => { throw Error('controlled network outage'); }, 'GOOGLE_NETWORK'],
  ]) {
    h.fault('about', fault);
    await assert.rejects(engine.publish(h.output(engine.readiness()['general-cloud']), bytes, async () => {}), { code });
    assert.equal(engine.status().state, 'connected');
  }
  assert.equal(writes(h, 'PUT'), 1);
});


test('Drive folder create conflict is not success without exact reservation readback', async () => {
  const h = fixture({ folderConflict: true });
  const engine = h.open();
  await engine.connect();
  await engine.prepareFolder();
  assert.equal(engine.readiness()['redown-folder'].parentId, 'folder-1');
  assert.equal(writes(h, 'POST'), 1);
  assert.ok(h.calls.some(call => call.path === '/drive/v3/files/folder-1' && call.method === 'GET'));
});

test('an About failure is distinct from an inaccessible root and never becomes a connection', async () => {
  const h = fixture();
  h.fault('about', () => json({}, 404));
  const google = h.open();
  await assert.rejects(google.connect(), { code: 'GOOGLE_ABOUT_NOT_FOUND' });
  assert.equal(google.status().state, 'disconnected');
  assert.equal(google.status().connectionError, 'GOOGLE_ABOUT_NOT_FOUND');
});

test('a cold connection reuses its grant and publishes General without a root metadata read', async () => {
  const h = fixture({ scopes: [scope, 'other-granted-scope'] });
  h.fault('root', () => json({}, 404));
  await h.open().connect();
  const cold = h.open();
  await cold.restore();
  const target = cold.readiness()['general-cloud'];
  assert.equal(target.parentId, 'root');
  const output = h.output(target);
  assert.equal((await cold.publish(output, bytes, async () => {})).evidence, 'provider-checksum');
  assert.deepEqual(h.identityCalls.map(x => x.interactive), [true, false]);
  assert.equal(h.calls.some(c => c.path.endsWith('/root')), false);
  assert.deepEqual(h.objects.get('file-1').parents, ['root-fixture']);
});

for (const state of ['deleted', 'trashed']) test('folder ' + state + ' between saves recovers on the same click', async () => {
  const h = fixture();
  const google = h.open();
  await google.connect();
  await Promise.all([google.prepareFolder(), google.prepareFolder()]);
  assert.equal(writes(h, 'POST'), 1);
  const target = google.readiness()['redown-folder'];
  if (state === 'deleted') h.objects.delete(target.parentId);
  else h.objects.get(target.parentId).trashed = true;
  const stages = [];
  const proof = await google.publish(h.output(target), bytes, async fields => stages.push(fields));
  assert.equal(proof.evidence, 'provider-checksum');
  assert.equal(stages[0].authority.parentId, 'folder-2');
  assert.deepEqual(h.objects.get('file-1').parents, ['folder-2']);
  assert.equal(writes(h, 'PUT'), 1);
  assert.ok(h.calls.filter(call => call.q).every(call => call.q.includes("'root' in parents")));
});
