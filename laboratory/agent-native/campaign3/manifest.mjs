import assert from 'node:assert/strict';
import { currentFixture, witness } from './campaign-iii-fixture.mjs';
import { createManifestService, createManifestStore } from '../src/manifest/service.mjs';
import { exportMenuManifest } from '../src/manifest/export.mjs';
import { qaFixture } from './fixtures/menu-manifest.mjs';

const [stage] = process.argv.slice(2);
const operation = 'gui:manifest:fixture-apply';
for (const fault of ['beforeCommit', 'afterCommit']) {
  const fixture = currentFixture();
  let privateState;
  let nativeCalls = 0;
  const store = createManifestStore({
    load: async () => privateState,
    save: async value => { privateState = structuredClone(value); },
  });
  const host = () => createManifestService({
    current: fixture.open(), store,
    locations: { inspect: async targets => targets.map(target => ({ target, ready: true })), plan: async () => [] },
    authorize: async () => true, confirm: async () => true,
    applyCurrent: async () => { nativeCalls++; return { state: 'completed' }; },
    version: '1.0.15',
  });
  const first = host();
  const draft = await first.invoke('previewMenuManifest', { json: JSON.stringify(exportMenuManifest(qaFixture())) }, 'gui');
  const reviewed = await first.invoke('inspectManifestBindings', { draftId: draft.id }, 'gui');
  const params = { draftId: draft.id, previewToken: reviewed.preview.token, expectedRevision: 0, idempotencyKey: 'fixture-apply', partial: false };
  fixture.fault(fault);
  await assert.rejects(first.invoke('commitMenuManifest', params, 'gui'), { code: 'FIXTURE_FAULT' });
  assert.equal(nativeCalls, 0);
  fixture.fault('');
  const retry = await fixture.row('retry:' + operation);
  const revision = (await fixture.row('product'))?.revision ?? 0;
  const committed = fault === 'afterCommit';
  assert.equal(privateState.undo.idempotencyKey, operation);
  assert.equal(privateState.undo.after, 1);
  assert.equal(revision, committed ? 1 : 0);
  assert.equal(retry?.fingerprint ?? null, committed ? privateState.undo.fingerprint : null);
  if (stage === 'readback') {
    witness({ stage, scenario: fault, operation, revision, hasPreimage: true, hasRetry: !!retry, nativeCalls });
    continue;
  }
  const restarted = host();
  const journal = async () => (await fixture.open().journal()).rows.filter(row => row.kind === 'product').length;
  assert.equal(await journal(), committed ? 1 : 0);
  const replay = await restarted.invoke('commitMenuManifest', params, 'gui');
  assert.equal(replay.receipt.idempotencyKey, operation);
  assert.equal(Boolean(replay.receipt.replayed), committed);
  assert.equal(await journal(), 1);
  assert.equal(nativeCalls, committed ? 0 : 1);
  await assert.rejects(restarted.invoke('commitMenuManifest', { ...params, partial: true }, 'gui'), { code: 'IDEMPOTENCY_CONFLICT' });
  assert.equal((await fixture.row('product')).revision, 1);
  witness({ stage, scenario: fault, operation, replayed: committed, productJournalRows: 1, changedRequest: 'IDEMPOTENCY_CONFLICT', nativeCalls });
}
