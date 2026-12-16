// Full Mini route, substituting Chrome and Drive HTTP only. A closed Shelf has
// no message receiver. Retain the uploaded bytes independently of History.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { start } from '../../../redown-mini/src/worker.mjs';
import { origin } from '../../../redown-mini/src/google.mjs';

const manifest = JSON.parse(await readFile(new URL('../../../redown-mini/src/manifest.json', import.meta.url)));
const image = await readFile(new URL('../../../tests/fixtures/images/picture.png', import.meta.url));
const url = 'data:image/png;base64,' + image.toString('base64');
const tab = { id: 7, windowId: 2, url: 'https://fixture.test/' };
const hash = data => createHash('sha256').update(data).digest('hex');

function event() {
  const listeners = new Set();
  return { addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn),
    emit: (...args) => { for (const listener of listeners) listener(...args); } };
}

async function until(check) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return;
    await sleep(10);
  }
  assert.fail('Timed out waiting for the operation');
}

test('Chrome consent → screenshot-only folder → cold native root and folder → verified bytes with Shelf closed', async t => {
  const disk = {}, files = new Map(), sessions = new Map(), menus = new Map();
  const grants = [], uploads = [], badges = [], notices = [];
  let captures = 0, reservations = 0, missingAtInitiation = false, blockDiscovery = false;
  const transport = async (address, init) => {
    const { pathname, searchParams, origin: host } = new URL(address);
    if (address === tab.url + 'asset.png') {
      assert.equal(init.credentials, 'omit');
      return new Response(image, {headers:{'content-type':'image/png'}});
    }
    assert.equal(host, origin);
    assert.equal(init.headers.Authorization, 'Bearer ephemeral');
    if (pathname.endsWith('/about')) return Response.json({ user: { permissionId: 'account' } });
    if (pathname.endsWith('/root')) return Response.json({}, { status: 404 });
    if (pathname.endsWith('/generateIds')) return Response.json({ ids: ['folder-' + ++reservations] });
    if (pathname.startsWith('/upload/')) {
      if (init.method === 'POST') {
        const model = JSON.parse(init.body);
        if (missingAtInitiation) {
          missingAtInitiation = false;
          files.delete(model.parents[0]);
          return Response.json({}, { status: 404 });
        }
        assert.ok(model.parents[0] === 'root' || files.has(model.parents[0]));
        const session = String(sessions.size + 1);
        sessions.set(session, model);
        return new Response(null, { headers: { location: origin + pathname + '?upload_id=' + session } });
      }
      assert.equal(init.method, 'PUT');
      const model = sessions.get(searchParams.get('upload_id'));
      const data = Buffer.from(init.body);
      uploads.push({ model, data });
      const id = 'object-' + uploads.length;
      files.set(id, { ...model, id, parents: model.parents[0] === 'root' ? ['real-parent'] : model.parents,
        trashed: false, sha256Checksum: hash(data), size: String(data.length) });
      return Response.json({ id });
    }
    if (pathname === '/drive/v3/files') {
      if (init.method === 'POST') {
        const folder = JSON.parse(init.body);
        assert.deepEqual(folder.parents, ['root']);
        assert.deepEqual(folder.appProperties, { redownDestination: 'v1' });
        files.set(folder.id, { ...folder, parents: ['real-parent'], trashed: false, capabilities: { canAddChildren: true } });
        return Response.json({ id: folder.id });
      }
      assert.match(searchParams.get('q'), /'root' in parents/);
      if (blockDiscovery) return Response.json({}, { status: 403 });
      return Response.json({ files: [...files.values()].filter(item => item.appProperties?.redownDestination) });
    }
    const file = files.get(pathname.split('/').at(-1));
    return file ? Response.json(file) : Response.json({}, { status: 404 });
  };
  t.mock.method(globalThis, 'fetch', transport);
  function boot() {
    const api = {
      permissions: {contains:async () => true},
      runtime: { id: 'mini', getURL: path => 'chrome-extension://mini/' + path, getManifest: () => manifest,
        onInstalled: event(), onStartup: event(), onMessage: event(),
        async sendMessage(message) { if (message.detail) notices.push(message.detail); throw Error('Shelf closed'); } },
      action: { async setBadgeText({ text }) { badges.push(text); }, async setTitle() {} },
      storage: { local: { async get(key) { return { [key]: structuredClone(disk[key]) }; },
        async set(update) { Object.assign(disk, structuredClone(update)); } } },
      identity: { async getAuthToken({ interactive }) { grants.push(interactive); return { token: 'ephemeral' }; },
        async removeCachedAuthToken() {} },
      contextMenus: { onClicked: event(), create(spec, ack) { menus.set(spec.id, spec); ack(); },
        removeAll(ack) { menus.clear(); ack(); } },
      commands: { onCommand: event(), getAll: async () => [] },
      downloads: { onChanged: event() },
      tabs: { query: async () => [tab], captureVisibleTab: async () => { captures++; return url; } },
      windows: { getLastFocused: async () => ({ id: 2, focused: true }) },
      scripting: { executeScript: async request => [{ documentId: 'document', result: request.args ? { data: url } : tab.url }] }
    };
    const { operations } = start(api);
    const ask = (operation, params = {}) => new Promise((resolve, reject) =>
      api.runtime.onMessage.emit({ version: 1, operation, params }, { id: 'mini', url: api.runtime.getURL('shelf.html') },
        reply => reply.ok ? resolve(reply.value) : reject(Error(reply.code))));
    const set = async (kind, id, enabled) => ask('destinations.set', { kind, id, enabled, revision: (await ask('status')).config[kind].revision,
      provider: ['redown', 'general'].includes(id) ? 'local' : 'google', confirmed: true });
    const native = async id => {
      const find = () => [...menus.keys()].find(key => key.includes('.google.' + id + '.'));
      await until(find);
      api.contextMenus.onClicked.emit({ menuItemId: find(), pageUrl: tab.url, srcUrl: tab.url + 'asset.png' }, tab);
    };
    const capture = () => api.commands.onCommand.emit('screenshot.capture.alt-q', tab);
    const complete = count => until(async () => (await operations.list()).filter(row => row.state === 'complete').length === count);
    return { ask, set, capture, native, complete };
  }

  const first = boot();
  await first.set('screenshot', 'redown', false);
  first.capture();
  await until(() => notices.some(row => row.code === 'SCREENSHOT_DESTINATION_DISABLED'));
  assert.equal(captures, 0);
  await first.set('screenshot', 'redown-folder', true);
  blockDiscovery = true;
  const connection = await first.ask('google.connect', { confirmed: true });
  assert.equal(connection.state, 'connected');
  assert.equal(connection.folderError, 'GOOGLE_ACCESS_DENIED');
  assert.equal([...menus.keys()].some(key => key.includes('.google.')), false);
  blockDiscovery = false;
  first.capture();
  await first.complete(1);
  assert.equal(captures, 1);
  assert.equal(uploads[0].model.parents[0], 'folder-1');
  assert.equal(badges.at(-1), 'OK');
  await first.set('screenshot', 'redown-folder', false);
  await first.set('menu', 'general-cloud', true);
  await first.set('menu', 'redown-folder', true);
  const cold = boot();
  await cold.native('general-cloud');
  await cold.complete(2);
  missingAtInitiation = true;
  await cold.native('redown-folder');
  await cold.complete(3);
  assert.deepEqual(uploads.map(entry => entry.model.parents[0]), ['folder-1', 'root', 'folder-2']);
  assert.ok(uploads.every(entry => entry.data.equals(image)));
  assert.deepEqual(grants, [true, false]);
  assert.doesNotMatch(JSON.stringify(disk), /ephemeral|upload_id/);
  assert.ok((await cold.ask('operations.list')).slice(0, 3).every(row => row.outputs.length === 1 &&
    row.outputs[0].evidence === 'provider-checksum' && row.outputs[0].sha256 === hash(image)));
  assert.ok(notices.some(event => event.state === 'pending'));
  assert.equal(notices.filter(event => event.state === 'complete').length, 3);
});
