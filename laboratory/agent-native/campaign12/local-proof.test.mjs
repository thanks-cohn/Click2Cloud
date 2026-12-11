import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOperations } from '../../../redown-mini/src/operations.mjs';

const owner = 'fixture-extension';
const id = 'test-operation';
const truncate = url => {
  const payload = url.indexOf(',') + 1;
  return url.slice(0, payload + Math.floor((8192 - payload) / 4) * 4);
};

function fixture(bytes, mime, transform, lost = false) {
  const journal = {};
  const items = [];
  const storage = {
    get: async () => structuredClone(journal),
    set: async update => Object.assign(journal, structuredClone(update))
  };
  let calls = 0;
  const downloads = {
    async download({ url, filename }) {
      calls++;
      items.push(transform({ id: 17, filename: '/fixture/' + filename, byExtensionId: owner,
        fileSize: bytes.length, state: 'complete', url }));
      if (lost) throw new Error('lost ACK');
      return 17;
    },
    async search() { return items; }
  };
  const open = () => createOperations(storage, downloads, { extensionId: owner, id: () => id });
  const engine = open();
  return { engine, open, journal, calls: () => calls, run: () =>
    engine.run(mime === 'image/png' ? 'screenshot' : 'native', 0, async () => ({
      data: 'data:' + mime + ';base64,' + bytes.toString('base64'), name: 'fixture', claims: [[]]
    })) };
}

function sample(signature, length) {
  const bytes = Buffer.alloc(length, 12);
  Buffer.from(signature).copy(bytes);
  return bytes;
}
const jpeg = sample([255, 216, 255], 22783);
const png = sample([137, 80, 78, 71, 13, 10, 26, 10], 37501);

test('short and full large data URL evidence preserves the exact digest tier', async () => {
  for (const bytes of [jpeg.subarray(0, 48), jpeg]) {
    const h = fixture(bytes, 'image/jpeg', item => item);
    const row = await h.run();
    assert.equal(row.outputs[0].evidence, 'browser-source-digest');
    assert.equal(row.outputs[0].state, 'complete');
  }
});

test('aligned history prefix, JPEG and screenshot, including an ambiguous Chrome reply', async () => {
  for (const [mime, bytes] of [['image/jpeg', jpeg], ['image/png', png]]) {
    const h = fixture(bytes, mime, item => ({ ...item, url: truncate(item.url) }), true);
    const row = await h.run();
    const [entry] = await h.engine.inspect(id);
    assert.equal(row.outputs[0].evidence, 'browser-source-truncated-prefix');
    assert.equal(row.outputs[0].state, 'complete');
    assert.equal(entry.candidate.failure, null);
    assert.ok(entry.candidate.decodedLength < bytes.length);
    assert.doesNotMatch(JSON.stringify(entry), /data:|\/fixture\//u);
    await h.open().reconcile();
    assert.equal(h.calls(), 1);
  }
});

test('partial length, wrong prefix, full same-size mismatch and missing size stay distinct', async () => {
  for (const [edit, code] of [
    [item => ({ ...item, url: truncate(item.url).slice(0, -4) }), 'DOWNLOAD_SOURCE_MISMATCH'],
    [item => ({ ...item, url: truncate(item.url).slice(0, -4) + 'AAAA' }), 'DOWNLOAD_SOURCE_MISMATCH'],
    [item => ({ ...item, url: item.url.slice(0, -8) + 'AAAAAAAA' }), 'DOWNLOAD_SOURCE_MISMATCH'],
    [item => ({ ...item, url: truncate(item.url), fileSize: -1 }), 'DOWNLOAD_SIZE_UNAVAILABLE'],
    [item => ({ ...item, url: truncate(item.url), fileSize: jpeg.length + 1 }), 'LOCAL_DOWNLOAD_SIZE_MISMATCH'],
    [item => ({ ...item, url: truncate(item.url), byExtensionId: 'foreign' }), 'DOWNLOAD_OWNER_MISMATCH'],
  ]) {
    const h = fixture(jpeg, 'image/jpeg', edit);
    const row = await h.run();
    assert.equal(row.outputs[0].code, code);
    assert.notEqual(row.outputs[0].state, 'complete');
    await h.open().reconcile();
    assert.equal(h.calls(), 1);
  }
});

test('browser disk full and explicit cancellation settle as separate failed outcomes', async () => {
  for (const [error, code] of [['FILE_NO_SPACE', 'DOWNLOAD_DISK_FULL'], ['USER_CANCELED', 'DOWNLOAD_CANCELLED']]) {
    const h = fixture(jpeg, 'image/jpeg', item => ({ ...item, state: 'interrupted', fileSize: -1, error }));
    assert.equal((await h.run()).outputs[0].code, code);
    await h.open().reconcile();
    assert.equal(h.calls(), 1);
  }
});
