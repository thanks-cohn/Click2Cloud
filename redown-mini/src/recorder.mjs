import { provenance } from './provenance.mjs';
// Private extension-origin storage. No transport, callbacks into saves or provider credentials.
// Engineering buffers bound simultaneous work only. No count-based report retention.
export const limits = Object.freeze({ sessions: 'unlimited', events: 'unlimited', detail: 'unlimited',
  pending: 16384, batch: 128 });
const defaults = { report_limit: 'unlimited', event_limit: 'unlimited', detail_limit: 'unlimited',
  recording_hours: 'unlimited', finalization_timeout: 120 };
const reached = (n, max) => max !== 'unlimited' && n >= max;
function policy(options, now) {
  const overrides = options.limits ?? {};
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides) ||
      Object.keys(overrides).some(k => !Object.hasOwn(defaults, k))) throw Error('LIMIT_INVALID');
  const result = { ...defaults, ...overrides };
  if (Object.hasOwn(options, 'hours')) result.recording_hours = options.hours;
  for (const [key, value] of Object.entries(result)) {
    if (value === 'unlimited') continue;
    if (!(value > 0 && Number.isFinite(value))) throw Error('LIMIT_INVALID');
    if (key.endsWith('_limit')) {
      if (!Number.isSafeInteger(value)) throw Error('LIMIT_INVALID');
    } else {
      const ms = value * (key === 'recording_hours' ? 3600000 : 1000);
      if (ms < 1 || now + ms > 8.64e15) throw Error('DURATION_INVALID');
    }
  }
  return result;
}
const detail = new Set([
  'worker',
  'policy',
  'ticket',
  'snapshot',
  'queue',
  'journal',
  'reconcile',
  'render',
  'notification',
  'api.begin',
  'source',
  'folder',
  'capture.begin',
  'settings',
]);
const fields = {
  gestureId: /^[a-z0-9-]{1,80}$/,
  mechanism: /^(extension-fetch|visible-tab)$/,
  sourceKind: /^(image|link|audio|video|media|document)$/,
  operationId: /^[a-z0-9-]{1,80}$/,
  outputId: /^[a-z0-9-]{1,80}$/,
  kind: /^[a-z-]{1,32}$/,
  code: /^[A-Z][A-Z_0-9]{1,80}$/,
  state: /^[a-zA-Z-]{1,40}$/,
  destination: /^[a-z0-9-]{1,64}$/,
  sha256: /^[0-9a-f]{64}$/,
  mime: /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/,
  method: /^(GET|PUT|POST|PATCH|DELETE)$/,
  objectId: /^(?:id:)?[\w!.-]{1,256}$/,
  parentId: /^(?:id:)?[\w!.-]{1,256}$/,
  proof: /^[\w-]{1,80}$/,
  api: /^[a-zA-Z0-9._-]{1,80}$/,
  stage: /^[a-zA-Z0-9.-]{1,64}$/,
  lane: /^[a-z-]{1,32}$/,
};
const numeric = [
  'bytes',
  'downloadId',
  'revision',
  'pending',
  'highWater',
  'decodedBytes',
  'http',
  'retry',
  'actions',
  'windowMs',
  'ceiling',
  'observedSize',
  'epoch',
  'remainingMs',
  'outputs',
];
const request = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
async function openDB(factory) {
  const req = factory.open('redown-mini.recordings.v1', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('sessions', { keyPath: 'sessionId' });
    req.result.createObjectStore('events', { keyPath: ['sessionId', 'sequence'] });
  };
  return request(req);
}

export function registry(...adapters) {
  const byKey = new Map();
  for (const { key, destinations, proof, slots } of adapters) {
    if (
      !/^[a-z][a-z0-9-]{0,39}$/.test(key) ||
      byKey.has(key) ||
      key === 'global' ||
      !Array.isArray(destinations) ||
      !destinations.length ||
      new Set(destinations).size !== destinations.length ||
      !destinations.every((id) => fields.destination.test(id)) ||
      !['browser', 'readback', 'ack', 'provider-checksum'].includes(proof) ||
      !Number.isSafeInteger(slots) ||
      slots < 1
    )
      throw Error('PROVIDER_INVALID');
    byKey.set(key, Object.freeze({ key, destinations: Object.freeze([...destinations]), proof, slots }));
  }
  return Object.freeze(Object.fromEntries(byKey));
}
export const providers = registry(
  { key: 'local', destinations: ['general', 'redown', 'legacy'], proof: 'browser', slots: 2 },
  { key: 'dropbox', destinations: ['dropbox-root','dropbox-folder'], proof: 'provider-checksum', slots: 2 },
  { key: 'onedrive', destinations: ['onedrive-root','onedrive-folder'], proof: 'readback', slots: 2 },
  { key: 'google', destinations: ['general-cloud', 'redown-folder'], proof: 'readback', slots: 2 },
);
export function envelope(producer, phase, data, context, now = Date.now()) {
  const provider = data.provider ?? 'global';
  const row = {
    schemaVersion: 1,
    producer,
    phase,
    provider,
    context,
    epochMs: now,
    utc: new Date(now).toISOString(),
    monotonicMs: performance.now(),
    timeOrigin: performance.timeOrigin,
    tier: 'internal',
    startedAt: null,
    endedAt: null,
    durationMs: null,
    intervalReason: 'point observation',
  };
  if (Number.isFinite(data.startedAt)) {
    row.startedAt = data.startedAt;
    row.endedAt = now;
    row.durationMs = now >= data.startedAt ? now - data.startedAt : null;
    row.intervalReason = row.durationMs === null ? 'clock reversed' : null;
  }
  for (const [key, pattern] of Object.entries(fields)) {
    if (typeof data[key] === 'string' && data[key].length <= 256 && pattern.test(data[key]))
      row[key] = data[key];
  }
  for (const key of numeric) if (Number.isFinite(data[key])) row[key] = data[key];
  for (const key of ['filename', 'actual']) {
    const name = data[key]?.split(/[\\/]/).pop();
    if (name && /^[\w. ()-]{1,256}$/.test(name)) row[key] = name;
  }
  if (data.provenance) row.provenance = provenance(data.provenance);
  if (typeof data.targetMatches === 'boolean') row.targetMatches = data.targetMatches;
  return row;
}
export function recorder(
  build,
  {
    factory = globalThis.indexedDB,
    clock = Date.now,
    adapters = providers,
    context = crypto.randomUUID(),
    changed = () => {},
  } = {},
) {
  let db,
    current,
    queued = [],
    scheduled = false,
    lost = 0,
    failure = false;
  let tail = Promise.resolve();
  const serial = (fn) => {
    const next = tail.then(fn);
    tail = next.catch(() => {});
    return next;
  };
  const event = (producer, phase, data = {}) => envelope(producer, phase, data, context, clock());
  // Console intervals share the producer, transaction queue and stores, but have
  // no dependency on a Recording Session's deadline, pending list or detail tier.
  let view,
    missed = 0,
    sizes = [];
  const size = (row) => new TextEncoder().encode(JSON.stringify(row)).length;
  const ordinary = (s) => !s.console;
  const notify = (id) => {
    try {
      changed(id);
    } catch {}
  };
  async function writeView(rows, end = false) {
    if (!view || (!rows.length && !end && !missed)) return;
    const s = structuredClone(view);
    const batch = [],
      nextSizes = sizes.slice();
    if (missed) {
      s.gaps += missed;
      rows = [...rows, event('recorder', 'gap', { pending: missed, stage: 'console' })];
      missed = 0;
    }
    for (const source of rows) {
      if (source.epochMs < s.startedAt) {
        s.gaps++;
        continue;
      }
      const { filename, actual, objectId, parentId, ...safe } = source;
      const row = { ...safe, sessionId: s.sessionId, sequence: ++s.newest };
      if (row.epochMs < s.last) s.gaps++;
      s.last = row.epochMs;
      const bytes = size(row);
      s.bytes += bytes;
      if (s.mode === 'CAPPED') {
        nextSizes.push(bytes);
        while (nextSizes.length > 5000 || s.bytes > 10 * 1024 * 1024) {
          s.bytes -= nextSizes.shift();
          s.evicted++;
          s.oldest++;
        }
      }
      if (row.phase === 'attempt' && row.operationId) {
        if (!s.pending.includes(row.operationId)) s.pending.push(row.operationId);
      }
      if (row.phase === 'rejection' || (row.phase === 'terminal' && row.state !== 'uncertain'))
        s.pending = s.pending.filter((id) => id !== row.operationId);
      batch.push(row);
    }
    s.count = s.newest - s.oldest + 1;
    if (end) {
      s.endedAt = clock();
      s.durationMs = Math.max(0, s.endedAt - s.startedAt);
      s.state = s.gaps || s.pending.length || s.evicted ? 'Incomplete/Error' : 'Completed';
    }
    try {
      await persist(s, batch, view.oldest);
      sizes = nextSizes;
    } catch {
      // The failed transaction did not change the durable prefix. Retry only
      // metadata so even quota failures can be disclosed on later exports.
      view.storageError = 'CONSOLE_WRITE_FAILED';
      view.failedAfter ??= view.newest;
      view.lastFailedAfter = view.newest;
      view.gaps += rows.length;
      if (end) {
        view.endedAt = clock();
        view.state = 'Incomplete/Error';
      }
      try {
        await persist(view, []);
      } catch {
        notify(view.sessionId);
      }
      if (end) throw Error('CONSOLE_WRITE_FAILED');
    }
  }
  async function observe(windowId, mode) {
    await ready;
    while (queued.length) flush();
    return serial(async () => {
      if (!db) throw Error('RECORDING_UNAVAILABLE');
      if (mode && !['CAPPED', 'UNCAPPED'].includes(mode)) throw Error('CONSOLE_MODE');
      if (view && (windowId !== view.windowId || (mode && mode !== view.mode))) {
        await writeView([event('recorder', 'stop', { stage: 'console' })], true);
        view = null;
      }
      if (windowId == null) return null;
      if (!view) {
        const startedAt = clock(),
          sessionId = crypto.randomUUID();
        mode = mode || 'CAPPED';
        if (mode === 'CAPPED') {
          // Only the last disposable capped buffer is retained.
          for await (const page of catalog()) for (const old of page.filter((x) => x.console && x.mode === 'CAPPED' && x.endedAt))
            await remove(old.sessionId);
        }
        sizes = [];
        view = {
          schemaVersion: 1,
          console: true,
          windowId,
          sessionId,
          build,
          mode,
          startedAt,
          last: startedAt,
          name: 'Console ' + mode + ' · ' + new Date(startedAt).toISOString(),
          state: 'Recording',
          deadline: null,
          oldest: 1,
          newest: 0,
          evicted: 0,
          count: 0,
          bytes: 0,
          gaps: 0,
          endedAt: null,
          adapters,
          pending: [],
          coverage: 'console interval, all tiers, private names and provider IDs omitted',
        };
        await writeView([event('recorder', 'start', { stage: 'console', state: mode })]);
      }
      return view;
    });
  }
  async function remove(id) {
    return withReportLock(id, 'exclusive', async () => {
      const tx = db.transaction(['sessions', 'events'], 'readwrite');
      tx.objectStore('events').delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]));
      tx.objectStore('sessions').delete(id);
      await new Promise((ok, no) => {
        tx.oncomplete = ok;
        tx.onabort = no;
      });
    });
  }
  const drop = () => {
    if (!loaded || active()) lost++;
    if (!loaded || view) missed++;
  };
  function append(s, row, batch) {
    if (!Number.isSafeInteger(s.count + 1)) throw Error('SEQUENCE_RANGE');
    if (reached(s.count, s.limits.events) || (detail.has(row.phase) && reached(s.count, s.limits.detail))) {
      s.limitReached ??= reached(s.count, s.limits.events) ? 'event_limit' : 'detail_limit';
      s.gaps++;
      return;
    }
    if (row.epochMs < s.last) s.gaps++;
    s.last = row.epochMs;
    row.sessionId = s.sessionId;
    row.sequence = ++s.count;
    batch.push(row);
    if (row.phase === 'output' && row.state === 'complete' && row.proof)
      s.totals.receiptProofs = (s.totals.receiptProofs ?? 0) + 1;
    if (
      (row.phase === 'output' && row.stage === 'acknowledged' && row.state === 'submitted') ||
      (row.phase === 'api' && row.state === 'acknowledged')
    )
      s.totals.acknowledged = (s.totals.acknowledged ?? 0) + 1;
    const key =
      row.phase === 'terminal' && row.state === 'rejected'
        ? 'rejection'
        : row.phase === 'output'
          ? row.state
          : row.phase;
    s.totals[key] = (s.totals[key] ?? 0) + 1;
  }
  async function persist(s, rows, oldest = 1) {
    const tx = db.transaction(['sessions', 'events'], 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error ?? Error('RECORDING_STORAGE'));
    });
    tx.objectStore('sessions').put(s);
    if (s.oldest > oldest)
      tx.objectStore('events').delete(IDBKeyRange.bound([s.sessionId, oldest], [s.sessionId, s.oldest - 1]));
    for (const row of rows)
      if (row.sequence >= (s.oldest ?? 1)) tx.objectStore('events').add(row);
    await done;
    if (s.console) view = s;
    else current = s;
    try {
      changed(s.sessionId);
    } catch {}
  }
  function advance(s, time, batch, stop = false) {
    if (s.state === 'Recording' && (stop || (s.deadline !== null && time >= s.deadline))) {
      s.cutoff = s.deadline === null ? time : Math.min(time, s.deadline);
      const timeout = s.effective?.finalization_timeout ?? 15;
      s.finalizeBy = timeout === 'unlimited' ? null : s.cutoff + Math.round(timeout * 1000);
      s.state = 'Finalizing';
      append(s, event('recorder', stop ? 'stop' : 'expiry'), batch);
    }
    if (s.state === 'Finalizing' && (!s.pending.length || time >= (s.finalizeBy === null ? Infinity : s.finalizeBy ?? s.cutoff + 15000))) {
      s.endedAt = clock();
      s.durationMs = Math.max(0, s.endedAt - s.startedAt);
      s.gaps += s.pending.length;
      append(s, event('recorder', 'finalize', { startedAt: s.startedAt }), batch);
      s.state = s.gaps || s.storageError ? 'Incomplete/Error' : 'Completed';
    }
  }
  const active = () => ['Recording', 'Finalizing'].includes(current?.state);
  async function commit(rows, stop = false, snapshot = null, requestedAt = null) {
    if (!active()) return;
    const s = structuredClone(current),
      batch = [];
    // A quota failure can abort the gap write too. Acknowledge only durable
    // loss records, preserving any new overruns during the transaction.
    const missing = lost;
    if (missing) {
      s.gaps += missing;
      append(s, event('recorder', 'gap', { pending: missing }), batch);
    }
    const pending = new Set(s.pending);
    for (const row of rows) {
      if (s.state === 'Finalizing' || (s.deadline !== null && row.epochMs >= s.deadline)) {
        s.pending = [...pending];
        advance(s, row.epochMs, batch);
      }
      if (s.endedAt || row.epochMs < s.startedAt || (s.mode === 'light' && detail.has(row.phase))) continue;
      const id = row.operationId;
      if (s.state === 'Finalizing' && !pending.has(id)) continue;
      if (row.phase === 'attempt' && id && !pending.has(id)) {
        pending.add(id);
      } else if (id && !pending.has(id) && row.phase !== 'notification') continue;
      if ((row.phase === 'terminal' && row.state !== 'uncertain') || row.phase === 'rejection')
        pending.delete(id);
      append(s, row, batch);
    }
    s.pending = [...pending];
    if (stop && s.mode === 'heavy' && s.state === 'Recording' && snapshot) s.finalState = snapshot;
    // Don't expire an earlier batch using the flush time of a later batch.
    if (stop) advance(s, requestedAt, batch, true);
    if (!rows.length || (!queued.length && outstanding <= rows.length)) advance(s, clock(), batch);
    if (batch.length || s.gaps !== current.gaps || s.state !== current.state) {
      await persist(s, batch);
      lost -= missing;
    }
  }
  const ready = serial(async () => {
    if (!factory) return;
    db = await openDB(factory);
    // Single paged boot pass is compatible with v1 stores, including pre-upgrade sessions.
    for await (const page of catalog()) for (const s of page) {
      if (s.console) {
        if (!s.endedAt) view = s;
      } else {
        reportCount++;
        if (!current || !s.endedAt || (current.endedAt && current.startedAt < s.startedAt)) current = s;
      }
    }
    if (view) {
      if (view.mode === 'CAPPED') {
        const range = IDBKeyRange.bound([view.sessionId, 0], [view.sessionId, view.newest]);
        sizes = (await request(db.transaction('events').objectStore('events').getAll(range))).map(size);
      }
      view.gaps++; // Unknown interruption length, never assert continuous coverage.
      await writeView([event('recorder', 'worker', { state: 'restart' })]);
    }
    if (active()) {
      lost++;
      await commit([event('recorder', 'worker', { state: 'restart' })]);
    }
  }).catch(() => {
    failure = true;
  });
  let reportCount = 0;
  async function* catalog(after) {
    for (;;) {
      const range = after ? IDBKeyRange.lowerBound(after, true) : null;
      const page = await request(db.transaction('sessions').objectStore('sessions').getAll(range, limits.batch));
      if (!page.length) return;
      yield page;
      if (page.length < limits.batch) return;
      after = page.at(-1).sessionId;
    }
  }
  async function lookup(id) {
    return request(db.transaction('sessions').objectStore('sessions').get(id));
  }
  async function list(after) {
    return (await catalog(after).next()).value ?? [];
  }
  function flush() {
    scheduled = false;
    const rows = queued.splice(0, limits.batch);
    outstanding += rows.length;
    if (rows.length)
      serial(async () => {
        await writeView(rows).catch(() => {
          missed += rows.length;
        });
        await commit(rows);
      })
        .catch((e) => {
          if (current) current.storageError = e?.name === 'QuotaExceededError' ? 'QUOTA_EXCEEDED' : 'RECORDING_STORAGE';
          lost += rows.length;
          failure = true;
        })
        .finally(() => {
          outstanding -= rows.length;
        });
    if (queued.length) schedule();
  }
  function schedule() {
    if (!scheduled) {
      scheduled = true;
      setTimeout(flush, 5);
    }
  }
  let outstanding = 0,
    loaded = false;
  ready.then(() => {
    loaded = true;
  });
  function emit(producer, phase, data = {}) {
    try {
      if (!factory || (loaded && !view && !active())) return;
      if (data.provider && data.provider !== 'global' && !Object.hasOwn(adapters, data.provider)) {
        drop();
        return;
      }
      if (loaded && !view && current?.mode === 'light' && detail.has(phase)) return;
      if (outstanding + queued.length >= limits.pending) {
        drop();
        return;
      }
      queued.push(event(producer, phase, data));
      schedule();
    } catch {
      drop();
    }
  }
  async function control(action, options = {}, snapshot = null) {
    const requestedAt = action === 'stop' ? clock() : null;
    await ready;
    while (queued.length) flush();
    return serial(async () => {
      if (!db) throw Error('RECORDING_UNAVAILABLE');
      if (action === 'stop' && options.sessionId && options.sessionId !== current?.sessionId)
        throw Error('SESSION_MISMATCH');
      await commit([], action === 'stop', snapshot, requestedAt);
      if (action === 'start') {
        const { name = '', mode = 'light' } = options;
        if (active() || !['light', 'heavy'].includes(mode) || typeof name !== 'string' || name.length > 80)
          throw Error('RECORDING_INVALID');
        const now = clock(), effective = policy(options, now);
        const deadline = effective.recording_hours === 'unlimited' ? null :
          now + Math.round(effective.recording_hours * 3600000);
        if (reached(reportCount, effective.report_limit)) throw Error('REPORT_LIMIT');
        const s = {
          schemaVersion: 1,
          build,
          sessionId: crypto.randomUUID(),
          name,
          mode,
          startedAt: now,
          last: now,
          deadline,
          state: 'Recording',
          cutoff: null,
          endedAt: null,
          durationMs: null,
          count: 0,
          gaps: 0,
          totals: {},
          pending: [],
          initialState: mode === 'heavy' && snapshot ? snapshot : { reason: 'not collected' },
          finalState: { reason: 'no explicit detailed stop snapshot' },
          adapters,
          coverage: mode === 'heavy' ? 'essential and detail' : 'essential',
          detail: [...detail],
          clock: 'UTC ms, monotonic ms per context',
          effective,
          limits: { ...limits, sessions: effective.report_limit, events: effective.event_limit, detail: effective.detail_limit },
        };
        const batch = [];
        append(s, event('recorder', 'start'), batch);
        await persist(s, batch);
        reportCount++;
        failure = false;
        lost = 0;
      }
      if (action === 'forget') {
        const id = options.sessionId;
        const selected = await lookup(id);
        if (!options.confirmed || !selected?.endedAt)
          throw Error('REPORT_LOCKED');
        await remove(id);
        if (ordinary(selected)) reportCount--;
        if (current?.sessionId === id) current = null;
      }
      if (options.compact) return { current, reportCount, failure };
      const reports = options.select ? [await lookup(options.select)].filter(Boolean) : await list(options.after);
      const next = reports.length === limits.batch ? reports.at(-1).sessionId : null;
      reports.sort((a,b) => a.startedAt - b.startedAt);
      if (view?.storageError) {
        const idx = reports.findIndex((r) => r.sessionId === view.sessionId);
        if (idx >= 0) reports[idx] = view;
      }
      return { current, reports, failure, reportCount, next };
    });
  }
  return {
    emit,
    control,
    observe,
    ready,
    drain: async () => {
      await ready;
      while (queued.length) flush();
      await tail;
    },
  };
}

export function withReportLock(id, mode, work) {
  return globalThis.navigator?.locks
    ? navigator.locks.request('redown-report-' + id, { mode }, work)
    : work();
}

async function range(db, id, first, last) {
  if (last < first) return [];
  const keys = IDBKeyRange.bound([id, first], [id, last]);
  const rows = await request(db.transaction('events').objectStore('events').getAll(keys));
  if (rows.length !== last - first + 1) throw Error('REPORT_GAP');
  return rows;
}
export async function readRange(s, first, last, factory = globalThis.indexedDB) {
  const db = await openDB(factory);
  try {
    return await range(db, s.sessionId, first, last);
  } finally {
    db.close();
  }
}
export async function* pages(s, factory = globalThis.indexedDB) {
  const db = await openDB(factory);
  try {
    const last = s.newest ?? s.count;
    // One read transaction snapshots the rolling buffer (at most 10 MiB).
    for (let i = s.oldest ?? 1; i <= last; i += 128) {
      const end = s.mode === 'CAPPED' ? last : Math.min(i + 127, last);
      yield await range(db, s.sessionId, i, end);
      if (end === last) break;
    }
  } finally {
    db.close();
  }
}

// Temporary, disk-backed indexes keep even a single very large operation
// bounded. No unbounded strings, per-operation arrays or Blob for UNCAPPED.
async function indexStore(factory) {
  const name = 'redown.export.' + crypto.randomUUID();
  const req = factory.open(name, 1);
  req.onupgradeneeded = () => {
    for (const key of ['operations', 'outputs', 'inventory', 'api', 'errors'])
      req.result.createObjectStore(key);
  };
  const db = await request(req);
  async function add(rows) {
    const tx = db.transaction(Array.from(db.objectStoreNames), 'readwrite');
    const put = (store, key, n) => tx.objectStore(store).put(n, key);
    for (const e of rows) {
      const n = e.sequence;
      if (e.operationId) put('operations', [e.operationId, n], n);
      if (e.phase === 'output' && e.outputId) {
        const key = [e.provider, e.operationId, e.outputId].join(':');
        put('outputs', key, n);
        put('inventory', [e.provider, key], n);
      }
      if (e.phase === 'api') put('api', n, n);
      if (e.code) put('errors', n, n);
    }
    await new Promise((ok, no) => {
      tx.oncomplete = ok;
      tx.onabort = () => no(Error('EXPORT_STORAGE'));
    });
  }
  async function* serialize(key) {
    const grouped = ['operations', 'inventory'].includes(key);
    const array = ['api', 'errors'].includes(key);
    let last,
      group,
      sep = '';
    yield ',"' + key + '":' + (array ? '[' : '{');
    while (true) {
      const store = db.transaction(key).objectStore(key);
      const bounds = last === undefined ? null : IDBKeyRange.lowerBound(last, true);
      const [keys, values] = await Promise.all([
        request(store.getAllKeys(bounds, 256)),
        request(store.getAll(bounds, 256)),
      ]);
      let chunk = '';
      for (let i = 0; i < keys.length; i++) {
        last = keys[i];
        if (grouped && group !== last[0]) {
          chunk += (group === undefined ? '' : '],') + JSON.stringify(last[0]) + ':[';
          group = last[0];
          sep = '';
        }
        chunk += sep + (key === 'outputs' ? JSON.stringify(last) + ':' : '') + values[i];
        sep = ',';
      }
      yield chunk;
      if (keys.length < 256) break;
    }
    yield (group === undefined ? '' : ']') + (array ? ']' : '}');
  }
  return {
    add,
    serialize,
    close() {
      db.close();
      factory.deleteDatabase(name);
    },
  };
}

// The selected status may already be stale when an active capped interval rolls.
// Capture both stores at the same instant, then let the writer continue while
// we serialize. This snapshot is bounded by both capped retention limits.
async function rollingSnapshot(selected, factory) {
  const db = await openDB(factory);
  try {
    const id = selected.sessionId;
    const tx = db.transaction(['sessions', 'events']);
    const bounds = IDBKeyRange.bound([id, 1], [id, Number.MAX_SAFE_INTEGER]);
    const [stored, rows] = await Promise.all([
      request(tx.objectStore('sessions').get(id)),
      request(tx.objectStore('events').getAll(bounds)),
    ]);
    if (stored?.mode !== 'CAPPED') throw Error('REPORT_MISSING');
    if (rows.length !== stored.count || rows.some((row, i) => row.sequence !== stored.oldest + i))
      throw Error('REPORT_GAP');
    // Even if quota prevented the metadata write, surface known loss.
    if (selected.storageError && !stored.storageError) {
      stored.storageError = selected.storageError;
      stored.failedAfter = selected.failedAfter;
      stored.gaps = Math.max(stored.gaps, selected.gaps);
    }
    return { stored, rows };
  } finally {
    db.close();
  }
}

export async function exportReport(session, format, factory = globalThis.indexedDB, sink) {
  if (!session || !['json', 'jsonl'].includes(format)) throw Error('REPORT_INVALID');
  if (!sink && (session.mode === 'UNCAPPED' || session.effective)) throw Error('STREAM_REQUIRED');
  const lines = format === 'jsonl',
    parts = [];
  const write = (chunk) => (sink ? sink.write(chunk) : parts.push(chunk));
  let indexes;
  try {
    const snapshot = session.mode === 'CAPPED' ? await rollingSnapshot(session, factory) : null;
    if (snapshot) session = snapshot.stored;
    if (!lines) {
      indexes = await indexStore(factory);
      await write('{"events":[');
    }
    let sep = '';
    for await (const rows of snapshot ? [snapshot.rows] : pages(session, factory)) {
      if (indexes) await indexes.add(rows);
      await write(sep + rows.map((e) => JSON.stringify(e)).join(lines ? '\n' : ',') + (lines ? '\n' : ''));
      if (!lines) sep = ',';
    }
    if (indexes) {
      await write('],"session":' + JSON.stringify(session));
      for (const key of ['operations', 'outputs', 'inventory', 'api', 'errors'])
        for await (const chunk of indexes.serialize(key)) await write(chunk);
      await write(
        ',"exportedAt":' +
          Date.now() +
          ',"complete":' +
          (session.state === 'Completed' && !session.gaps && !session.evicted) +
          '}',
      );
    }
    if (sink) await sink.close();
    else return new Blob(parts, { type: lines ? 'application/x-ndjson' : 'application/json' });
  } catch (error) {
    if (sink) await sink.abort().catch(() => {});
    throw error;
  } finally {
    indexes?.close();
  }
}
