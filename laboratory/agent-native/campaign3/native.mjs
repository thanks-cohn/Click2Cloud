import assert from 'node:assert/strict';
import { currentFixture, eventually, witness } from './campaign-iii-fixture.mjs';
import { createChromeRegistrar } from '../src/chrome/registrar.mjs';
import { createEngine } from '../src/core/engine.mjs';
import { observeReceiptDelivery } from '../src/chrome/receipt-delivery.mjs';

const [stage] = process.argv.slice(2);
const fixture = currentFixture();
const current = fixture.open();
const target = { provider: 'cloudflare', connectionId: 'cloudflare:test', accountId: 'test', bucketName: 'saved', prefix: 'chosen/' };
const initial = await current.read();
await current.commitProduct({
  product: initial.product, configs: {
    ...initial.configs, simple: { ...initial.configs.simple, destinations: [{ id: 'saved', target, label: 'Saved' }] },
  }, expectedRevision: 0, idempotencyKey: 'fixture-seed', fingerprint: 'fixture-seed',
});
let changed;
const chrome = { runtime: {}, contextMenus: {
  create(props, cb) { cb(); return props.id; },
  update(_id, _props, cb) { cb(); },
  remove(_id, cb) { cb(); },
  onClicked: { addListener() {} },
}, downloads: {
  search: async () => [{ state: 'in_progress' }],
  onChanged: { addListener: cb => { changed = cb; } },
} };
let engine;
let dispatched = 0;
let acceptedId;
const registrar = createChromeRegistrar({
  chrome, dispatchOwnsAuthorization: true,
  dispatch: (_route, { generation, info }) => engine.save({
    itemId: info.menuItemId, generation, context: 'link', source: { url: info.linkUrl, filename: 'fixture' },
  }),
});
engine = createEngine({
  current, registrar, providerSetupActions: true,
  getAuthorization: async () => ({ sessionId: 'fixture', authorizedTargets: [target] }),
  remoteSave: async input => {
    assert.deepEqual(input.target, target);
    assert(await input.authorize());
    dispatched++;
    acceptedId = input.operationId;
    return { state: 'verified', operationId: input.operationId, proofKind: 'synthetic', receipt: { key: 'fixture' } };
  },
  onVerifiedCompletion: result => current.recordRemoteResult(result),
});
const spec = await engine.compile({ mode: 'composite', inventory: { scopes: [{ target, folders: ['chosen/'], authorized: true, workerReady: true }] } });
assert.equal((await engine.apply(spec)).state, 'completed');
const menuItemId = spec.rows.find(row => row.role === 'save').id;
const before = await current.read();
assert.equal(before.generation.applied, spec.generation);
const stale = await engine.save({ itemId: menuItemId, generation: spec.generation + 1, context: 'link' });
assert.equal(stale.code, 'STALE_GENERATION');
assert.equal(dispatched, 0);
const outcome = await registrar.handleClick({ menuItemId, linkUrl: 'https://fixture.invalid/payload' });
assert.equal(outcome.completion, 'verified');
assert.equal(dispatched, 1);
assert.equal(outcome.remoteOperationId, acceptedId);
assert.notEqual(outcome.operationId, acceptedId);
const receipt = await fixture.row('remote-result:' + acceptedId);
assert.equal(receipt.receipt.key, 'fixture');
assert.equal(await fixture.row('remote-result:' + outcome.operationId), null);
if (stage === 'identity') {
  witness({ stage, generationAcknowledged: true, stale: stale.code, dispatches: dispatched, remoteRow: true, engineRow: false, operation: 'fixture-remote' });
} else {
  const observer = observeReceiptDelivery({ chrome, current });
  let requests = 0;
  const dispatch = async () => { requests++; return { state: 'download-requested', id: 71 }; };
  const [a, b] = await Promise.all([observer.download('fixture', acceptedId, dispatch), observer.download('fixture', acceptedId, dispatch)]);
  assert.equal(a.operationId, acceptedId);
  if (b) assert.equal(b.operationId, acceptedId);
  assert.equal(requests, 1);
  assert.equal((await fixture.row('receipt-chrome-id:71')).operationId, acceptedId);
  const restarted = observeReceiptDelivery({ chrome, current: fixture.open() });
  changed({ id: 72, state: { current: 'complete' } });
  assert.equal((await restarted.read('fixture', acceptedId)).state, 'download-requested');
  changed({ id: 71, state: { current: 'interrupted' }, error: { current: 'FILE_NO_SPACE' } });
  const read = await eventually(async () => {
    const row = await fixture.row('receipt-delivery:fixture:' + acceptedId);
    return row?.state === 'interrupted' && row;
  });
  assert.equal(read.error, 'FILE_NO_SPACE');
  assert.equal(await fixture.row('receipt-chrome-id:71'), null);
  assert.equal(await restarted.read('fixture', outcome.operationId), undefined);
  assert.deepEqual(await fixture.row('remote-result:' + acceptedId), receipt);
  witness({ stage, operation: 'fixture-remote', requests, wrongDownloadIgnored: true, delivery: read.state, remoteUnchanged: true, reverseIndexCleared: true });
}
