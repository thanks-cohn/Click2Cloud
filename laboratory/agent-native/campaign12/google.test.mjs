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
  const identity = {
    async getAuthToken(request) {
      identityCalls.push(structuredClone(request));
      return { token: 'controlled-token', grantedScopes: options.scopes ?? [scope] };
    },
    async removeCachedAuthToken() {}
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
    if (path.endsWith('/about')) return json({ user: { permissionId: actor } });
    if (path.endsWith('/root')) return json({ id: 'root-fixture', mimeType: type, trashed: false });
    if (path.endsWith('/generateIds')) return json({ ids: ['folder-1'] });
    if (path === '/drive/v3/files' && method === 'POST') {
      const metadata = JSON.parse(init.body);
      objects.set(metadata.id, { ...metadata, trashed: false });
      if (options.loseFolder) throw Error('lost folder reply');
      return json({ id: metadata.id });
    }
    if (path === '/drive/v3/files' && method === 'GET') {
      const q = parameters.get('q') ?? '';
      const found = [...objects.values()].filter(item => q.includes(item.appProperties.redownOutput ?? item.appProperties.redown))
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
      objects.set('file-1', { ...upload, id: 'file-1', bytes: uploaded, size: '4', trashed: false,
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
  return { disk, calls, identityCalls, open, output, objects, switch: value => { actor = value; } };
}
const writes = (h, method) => h.calls.filter(call => call.method === method).length;

test('an unregistered shipping adapter never starts Chrome OAuth or traffic', async () => {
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
  assert.deepEqual(restarted.readiness(), engine.readiness());
  await restarted.disconnect();
  assert.deepEqual(restarted.readiness(), {});
});

test('lost folder create reply reconciles exact persisted ID without a second creation', async () => {
  const h = fixture({ loseFolder: true });
  const engine = h.open();
  await engine.connect();
  await assert.rejects(engine.prepareFolder());
  assert.equal(engine.readiness()['redown-folder'], undefined);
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
