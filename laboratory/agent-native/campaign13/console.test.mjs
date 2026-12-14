import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { recorder, exportReport, pages } from '../../../redown-mini/src/recorder.mjs';
globalThis.IDBKeyRange = IDBKeyRange;
test('independent intervals, eviction, restart, snapshot and entire-range Forget', async () => {
  const factory = new IDBFactory();
  let t = 100;
  const boot = () => recorder('0.1.12', { factory, clock: () => ++t });
  const r = boot();
  for (let i = 0; i < 7; i++) {
    await r.control('start');
    await r.control('stop');
  }
  await r.control('start');
  const start = await r.observe(42);
  assert.equal(start.mode, 'CAPPED');
  async function fill(n) {
    for (let i = 0; i < n; i++) {
      r.emit('shelf', 'settings', { operationId: 'op-' + i });
      if (i % 1000 === 0) await r.drain();
    }
    await r.drain();
  }
  await fill(5100);
  const capped = await r.observe(42);
  assert.equal(capped.count, 5000);
  assert.equal(capped.oldest, 102);
  assert.equal(capped.evicted, 101);
  const cap = JSON.parse(await (await exportReport(capped, 'json', factory)).text());
  assert.equal(cap.events[0].sequence, 102);
  const u = await r.observe(42, 'UNCAPPED');
  await fill(20100);
  t += 1e9;
  const snap = await r.observe(42);
  assert.equal(snap.count, 20101);
  assert.equal(snap.gaps, 0);
  async function exported(session, type) {
    let txt = '';
    await exportReport(session, type, factory, {
      async write(chunk) {
        assert.ok(chunk.length < 256000);
        txt += chunk;
      },
      async close() {},
      async abort() {},
    });
    return txt;
  }
  const pending = exported(snap, 'json');
  await fill(5);
  const report = JSON.parse(await pending);
  assert.equal(report.events.length, snap.newest);
  assert.equal(report.complete, false);
  assert.equal(report.events.at(-1).operationId, 'op-20099');
  const next = boot();
  assert.equal((await next.observe(42)).sessionId, u.sessionId);
  await next.observe(42, 'CAPPED');
  await next.observe(null);
  const state = await next.control('status');
  assert.equal(state.reports.filter((x) => !x.console).length, 8);
  await assert.rejects(next.control('start'), /REPORT_LIMIT/);
  const ended = state.reports.find((s) => s.sessionId === u.sessionId);
  assert.ok(ended.gaps);
  assert.equal((await exported(ended, 'jsonl')).trim().split('\n').length, ended.count);
  await next.control('forget', { confirmed: true, sessionId: u.sessionId });
  await assert.rejects(pages({ ...ended, oldest: 20001 }, factory).next(), /REPORT_GAP/);
});
test('a failed write keeps the actual durable prefix and exposes the boundary', async () => {
  const factory = new IDBFactory();
  const r = recorder('0.1.12', { factory });
  const start = await r.observe(9);
  const { IDBObjectStore } = await import('fake-indexeddb');
  const add = IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add = function (...args) {
    const call = add.apply(this, args);
    this.transaction.abort();
    return call;
  };
  try {
    r.emit('worker', 'input');
    await r.drain();
  } finally {
    IDBObjectStore.prototype.add = add;
  }
  const now = await r.observe(9);
  assert.equal(now.storageError, 'CONSOLE_WRITE_FAILED');
  assert.equal(now.gaps, 1);
  assert.equal(now.failedAfter, start.count);
  const data = JSON.parse(await (await exportReport(now, 'json', factory)).text());
  assert.equal(data.complete, false);
  assert.equal(data.events.length, 1);
});
