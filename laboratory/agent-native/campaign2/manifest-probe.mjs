// Included after the exact portable manifest fixture declarations by the research runner.
test('failed second Apply preserves CURRENT but displaces the prior Undo', async () => {
  const f = serviceFixture();
  const first = await stage(f);
  const applied = await f.invoke('commitMenuManifest', commitParams(first));
  assert.equal(applied.state, 'completed');
  const prior = structuredClone(f.saved.undo);
  const durable = structuredClone(f.state);
  const second = await stage(f);
  f.current.commitProduct = async () => {
    throw Object.assign(new Error('synthetic failure before commit'), {code: 'STORAGE_UNAVAILABLE'});
  };
  const failed = await f.invoke('commitMenuManifest', {...commitParams(second), idempotencyKey: 'synthetic-second'});
  const receipt = await f.current.findRetry(prior.idempotencyKey);
  const unchanged = JSON.stringify(durable) === JSON.stringify(f.state);
  const displaced = f.saved.undo.idempotencyKey !== prior.idempotencyKey;
  assert.equal(failed.code, 'STORAGE_UNAVAILABLE');
  assert(unchanged && displaced && receipt);
  assert.equal(f.writes.length, 1);
  f.restart();
  const undo = await f.invoke('undoMenuManifest', {expectedRevision: f.state.product.revision, idempotencyKey: 'synthetic-undo'});
  assert.equal(undo.code, 'REVISION_CONFLICT');
  console.log(JSON.stringify({case: 'precommit-failure', apply: applied.state, failed: failed.code,
    undo: undo.code, unchanged, displaced, receiptRetained: !!receipt, commits: f.writes.length}));
});
