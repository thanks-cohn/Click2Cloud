// Run in a disposable Git worktree. Reuse the pinned fixture setup without editing existing tests.
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(process.argv[2]);
const fixture = await readFile(resolve(root, 'tests/portable-menu-manifest.test.mjs'), 'utf8');
const boundary = fixture.indexOf("\ntest('personal manifest round trip");
if (boundary < 0) throw new Error('Pinned Manifest fixture setup was not found');
const probe = resolve(root, 'tests/graft4-investigation-probe.test.mjs');
await writeFile(probe, fixture.slice(0, boundary) + `
test('a rejected second Apply displaces the previous successful Undo', async () => {
 const f = serviceFixture(), first = await stage(f);
 const applied = await f.invoke('commitMenuManifest', commitParams(first));
 assert.equal(applied.state, 'completed');
 const previous = structuredClone(f.saved.undo);
 const currentAfterFirst = structuredClone(f.state);
 const second = await stage(f);
 const next = { ...commitParams(second), idempotencyKey: 'second-apply' };
 f.current.commitProduct = async () => { throw Object.assign(Error(), { code: 'STORAGE_UNAVAILABLE' }); };
 const rejected = await f.invoke('commitMenuManifest', next);
 assert.equal(rejected.code, 'STORAGE_UNAVAILABLE');
 assert.deepEqual(f.state, currentAfterFirst);
 assert.equal(f.writes.length, 1);
 assert.notEqual(f.saved.undo.idempotencyKey, previous.idempotencyKey);
 assert(await f.current.findRetry(previous.idempotencyKey));
 f.restart();
 const undo = await f.invoke('undoMenuManifest', { expectedRevision: f.state.product.revision, idempotencyKey: 'undo-first' });
 assert.equal(undo.code, 'REVISION_CONFLICT');
 console.log(JSON.stringify({ apply:'completed', nextApply: rejected.code, undoAfterRestart:undo.code,
   originalReceiptRetained:true, priorCheckpointDisplaced:true, configurationUnchangedByFailedApply:true,
   commitCount:f.writes.length }));
});

const replacementSchema = toolRegistry.find(tool => tool.name === 'previewMenuManifest').inputSchema;
if (replacementSchema.properties.replaceDraftId) {
 test('one trusted host serializes named replacement and enforces prior draft authority', async () => {
  const f=serviceFixture(), first=await stage(f), original=structuredClone(f.saved);
  const api=createEngineApi({...f.options,authorize:async ({actor,method})=>
    actor!=='denied-old-draft'||method!=='discardMenuManifest'});
  const call=(actor,json)=>api.invoke({version:'3+1.1',method:'previewMenuManifest',
    params:{json,replaceDraftId:first.id}},actor);
  const json=JSON.stringify(exportMenuManifest(qaFixture()));
  const noOldGrant=await call('denied-old-draft',json);
  assert.equal(noOldGrant.code,'PERMISSION_DENIED');
  assert.deepEqual(f.saved,original);
  const attempts=await Promise.all([call('fixture-actor-a',json),call('fixture-actor-b',json)]);
  assert.equal(attempts.filter(result=>result.state==='completed').length,1);
  assert.equal(attempts.filter(result=>result.code==='MANIFEST_DRAFT_CHANGED').length,1);
  assert.equal(f.saved.draft.id,attempts.find(result=>result.state==='completed').data.id);
  assert.equal(f.writes.length,0);
  console.log(JSON.stringify({case:'named-replacement-race',deniedOldGrant:noOldGrant.code,
    concurrentStates:attempts.map(result=>result.code).sort(),currentWrites:f.writes.length}));
 });

 test('mid-plan permission revocation blocks the following exact action', async () => {
  const f=serviceFixture(),actions=[],bucketA=qaRoot(),bucketB=qaRoot('click2cloud-qa-2');
  assert.notEqual(bucketA.bucketName,bucketB.bucketName);
  f.locations.plan=async()=>[bucketA,bucketB].map((target,index)=>
    ({target,workerName:'fixture-'+index,prefixScope:'',prefixes:['']}));
  f.options.authorize=async ({method,bindings})=>
    method!=='provisionMenuManifest'||!bindings?.plan||actions.length===0;
  f.locations.create=async action=>{
    actions.push(action.target.bucketName);
    return {state:'completed',target:action.target};
  };
  f.restart();
  const d=await stage(f), {partial,...params}=commitParams(d);
  const result=await f.invoke('provisionMenuManifest',params);
  assert.equal(result.state,'completed',JSON.stringify(result));
  assert.equal(result.data.creationResults[1].code,'AUTHORIZATION_REVOKED');
  assert.deepEqual(actions,[bucketA.bucketName]);
  assert.equal(result.data.draft.creationUnsettled,true);
  assert.equal(f.writes.length,0);
  console.log(JSON.stringify({case:'mid-plan-revocation',attemptedActions:actions.length,
    secondAction:result.data.creationResults[1].code,unsettled:result.data.draft.creationUnsettled,
    currentWrites:f.writes.length}));
 });
}
`, { flag: 'wx' });
try {
  const result = spawnSync(process.execPath, ['--test', 'tests/graft4-investigation-probe.test.mjs'],
    { cwd: root, stdio: 'inherit' });
  process.exitCode = result.status ?? 1;
} finally {
  await unlink(probe);
}
