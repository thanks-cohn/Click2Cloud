import { fixtureText } from './recording-test-helper.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { recorder, exportReport, providers, registry } from '../../../redown-mini/src/recorder.mjs';
const { IDBFactory, IDBKeyRange } = createRequire(import.meta.url)('fake-indexeddb');
globalThis.IDBKeyRange = IDBKeyRange;

for (const mode of ['light', 'heavy'])
  test('J20 J22 J23 J25 J26 J27 J29 ' + mode, async () => {
    const factory = new IDBFactory();
    const mock = (key) => ({
      key,
      proof: key === 'bucket' ? 'ack' : 'readback',
      slots: 1,
      destinations: ['root'],
    });
    const adapters = registry(...Object.values(providers), mock('bucket'), mock('cloud'));
    assert.throws(() => registry(mock('bucket'), mock('bucket')));
    const r = recorder('0.1.10', { factory, adapters });
    await r.ready;
    r.emit('worker', 'input');
    await r.control('start', { mode });
    await assert.rejects(r.control('start'));
    for (let i = 0; i < 28 * Object.keys(adapters).length; i++) {
      const operationId = 'case-' + i;
      const provider = Object.keys(adapters)[i % Object.keys(adapters).length];
      r.emit('operations', 'attempt', { operationId });
      r.emit('operations', 'queue', { operationId });
      r.emit('operations', 'output', {
        operationId,
        provider,
        outputId: operationId + '-1',
        objectId: 'same',
        filename: '/private/output.png',
        token: 'secret',
        url: 'secret',
        state: provider === 'bucket' ? 'failed' : 'complete',
      });
      r.emit('operations', 'terminal', { operationId, state: provider === 'bucket' ? 'failed' : 'complete' });
    }
    const { current } = await r.control('stop');
    assert.equal(current.state, 'Completed');
    const data = await fixtureText(exportReport, current, 'json', factory);
    assert.doesNotMatch(data, /secret|private|https:/);
    const report = JSON.parse(data);
    assert.equal(Object.keys(report.outputs).length, 28 * Object.keys(adapters).length);
    assert.equal(report.inventory.bucket.length, 28);
    assert.equal(
      report.events.some((e) => e.phase === 'queue'),
      mode === 'heavy',
    );
    assert.deepEqual(
      (await fixtureText(exportReport, current, 'jsonl', factory))
        .trim()
        .split('\n')
        .map((x) => JSON.parse(x)),
      report.events,
    );
  });
test('J21 J31 expiry, restart and settlement without new admission', async () => {
  const factory = new IDBFactory();
  let time = 1000;
  const boot = () => recorder('test', { factory, clock: () => time });
  const r = boot();
  await assert.rejects(r.control('start', { hours: Infinity }));
  await r.control('start', { hours: 1, limits: {finalization_timeout: 15} });
  r.emit('operations', 'attempt', { operationId: 'a' });
  await r.drain();
  time += 3600000;
  const next = boot();
  assert.equal((await next.control('status')).current.state, 'Finalizing');
  next.emit('operations', 'attempt', { operationId: 'b' });
  time += 16000;
  const { current } = await next.control('status');
  assert.deepEqual(current.pending, ['a']);
  assert.equal(current.state, 'Incomplete/Error');
  assert.equal(current.cutoff, 3601000);
});
test('J22 overload cannot silently pass', async () => {
  const r = recorder('test', { factory: new IDBFactory() });
  await r.control('start');
  for (let i = 0; i < 16572; i++) r.emit('worker', 'input');
  assert.ok((await r.control('stop')).current.gaps >= 188);
});

test('unlimited heavy, burst, report retention, paged streaming, restart', async () => {
  const factory = new IDBFactory();
  const r = recorder('0.1.18',{ factory });
  for(let i=0;i<9;i++) {
    await r.control('start',{mode:'heavy'});
    await r.control('stop');
  }
  const {current:s} = await r.control('start',{mode:'heavy'});
  assert.equal(s.deadline,null);
  for(let step=0;step<4;step++) {
    for(let i=0;i<5500;i++) r.emit('worker','queue');
    await r.drain();
  }
  const {current:ended} = await r.control('stop');
  assert.equal(ended.state,'Completed');
  assert.equal(ended.count,22003);
  const boot=recorder('0.1.18',{factory});
  const status=await boot.control('status');
  assert.equal(status.reports.length,10);
  assert.equal(status.reportCount,10);
  assert.equal(status.reports.find(x=>x.sessionId===s.sessionId).totals.queue,22000);
  let n=0;
  await exportReport(ended,'jsonl',factory,{
    async write(part){for(const line of part.trim().split('\n'))assert.equal(JSON.parse(line).sequence,++n);},
    async close(){}, async abort(){}
  });
  assert.equal(n,22003);
});

test('settle 300 operations past 15s, finite and unlimited finalization', async () => {
  for(const timeout of ['unlimited',120,2]){
    let t=100;
    const factory=new IDBFactory();
    const r=recorder('0.1.18',{factory,clock:()=>t});
    const {current}=await r.control('start',{limits:{finalization_timeout:timeout}});
    for(let i=0;i<300;i++)r.emit('operations','attempt',{operationId:'id-'+i});
    t+=36000000;
    assert.equal((await r.control('status')).current.state,'Recording');
    await assert.rejects(r.control('stop',{sessionId:'other'}),/SESSION_MISMATCH/);
    const s=(await r.control('stop',{sessionId:current.sessionId})).current;
    assert.equal(s.pending.length,300);
    assert.equal(s.gaps,0);
    t+=16000;
    if(timeout===2){
      const end=(await r.control('status')).current;
      assert.equal(end.state,'Incomplete/Error');
      assert.deepEqual(end.pending,s.pending);
    }else{
      if(timeout==='unlimited') t+=86400000;
      assert.equal((await r.control('status')).current.state,'Finalizing');
      for(const operationId of s.pending)r.emit('operations','terminal',{operationId,state:'complete'});
      assert.equal((await r.control('status')).current.state,'Completed');
    }
  }
});

test('finite policy validation and truthful detail cutoff',async()=>{
  const r=recorder('0.1.18',{factory:new IDBFactory()});
  for(const n of [0, -1, .2, null, Number.MAX_SAFE_INTEGER+1])await assert.rejects(r.control('start',{limits:{event_limit:n}}));
  await r.control('start',{mode:'heavy',limits:{detail_limit:2,event_limit:5}});
  r.emit('worker','queue');
  r.emit('worker','queue');
  const s=(await r.control('stop')).current;
  assert.equal(s.state,'Incomplete/Error');
  assert.equal(s.limitReached,'detail_limit');
  assert.equal(s.totals.queue,1);
});

test('a second aborted transaction cannot erase the previous recording gap', async (t) => {
  const factory = new IDBFactory();
  const r = recorder('0.1.18', { factory });
  await r.control('start', { mode: 'heavy' });
  const { IDBObjectStore } = createRequire(import.meta.url)('fake-indexeddb');
  const add = IDBObjectStore.prototype.add;
  const fault = t.mock.method(IDBObjectStore.prototype, 'add', function (...args) {
    const result = add.apply(this, args);
    queueMicrotask(() => this.transaction.abort());
    return result;
  });
  r.emit('worker', 'queue');
  await r.drain();
  await assert.rejects(r.control('status'));
  fault.mock.restore();
  const { current, failure } = await r.control('stop');
  assert.equal(failure, true);
  assert.equal(current.gaps, 1);
  assert.equal(current.state, 'Incomplete/Error');
  const reopened = await recorder('0.1.18', { factory }).control('status');
  assert.equal(reopened.current.gaps, 1);
  assert.equal(reopened.current.state, 'Incomplete/Error');
});
