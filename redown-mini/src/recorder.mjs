// Private extension-origin storage. No transport, callbacks into saves or provider credentials.
export const limits = Object.freeze({ sessions: 8, events: 20000, detail: 16000, pending: 4096, batch: 128 });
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
  operationId: /^[a-z0-9-]{1,80}$/,
  outputId: /^[a-z0-9-]{1,80}$/,
  kind: /^[a-z-]{1,32}$/,
  code: /^[A-Z][A-Z_0-9]{1,80}$/,
  state: /^[a-zA-Z-]{1,40}$/,
  destination: /^[a-z0-9-]{1,64}$/,
  sha256: /^[0-9a-f]{64}$/,
  mime: /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/,
  method: /^(GET|PUT|POST|PATCH|DELETE)$/,
  objectId: /^[\w-]{1,256}$/,
  parentId: /^[\w-]{1,256}$/,
  proof: /^[\w-]{1,80}$/,
  api: /^[a-zA-Z0-9.-]{1,80}$/,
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
      !['browser', 'readback', 'ack'].includes(proof) ||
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
    if (typeof data[key] === 'string' && data[key].length <= 256 && pattern.test(data[key])) row[key] = data[key];
  }
  for (const key of numeric) if (Number.isFinite(data[key])) row[key] = data[key];
  for (const key of ['filename', 'actual']) {
    const name = data[key]?.split(/[\\/]/).pop();
    if (name && /^[\w. ()-]{1,256}$/.test(name)) row[key] = name;
  }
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
  function append(s, row, batch) {
    if (s.count >= limits.events || (detail.has(row.phase) && s.count >= limits.detail)) {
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
  async function persist(s, rows) {
    const tx = db.transaction(['sessions', 'events'], 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(Error('RECORDING_STORAGE'));
    });
    tx.objectStore('sessions').put(s);
    for (const row of rows) tx.objectStore('events').add(row);
    await done;
    current = s;
    try {
      changed(s.sessionId);
    } catch {}
  }
  function advance(s, time, batch, stop = false) {
    if (s.state === 'Recording' && (stop || time >= s.deadline)) {
      s.cutoff = Math.min(time, s.deadline);
      s.state = 'Finalizing';
      append(s, event('recorder', stop ? 'stop' : 'expiry'), batch);
    }
    if (s.state === 'Finalizing' && (!s.pending.length || time >= s.cutoff + 15000)) {
      s.endedAt = clock();
      s.durationMs = Math.max(0, s.endedAt - s.startedAt);
      s.gaps += s.pending.length;
      append(s, event('recorder', 'finalize', { startedAt: s.startedAt }), batch);
      s.state = s.gaps ? 'Incomplete/Error' : 'Completed';
    }
  }
  const active = () => ['Recording', 'Finalizing'].includes(current?.state);
  async function commit(rows, stop = false, snapshot = null) {
    if (!active()) return;
    const s = structuredClone(current),
      batch = [];
    if (lost) {
      s.gaps += lost;
      append(s, event('recorder', 'gap', { pending: lost }), batch);
      lost = 0;
    }
    for (const row of rows) {
      advance(s, row.epochMs, batch);
      if (s.endedAt || row.epochMs < s.startedAt || (s.mode === 'light' && detail.has(row.phase))) continue;
      const id = row.operationId;
      if (s.state === 'Finalizing' && !s.pending.includes(id)) continue;
      if (row.phase === 'attempt' && id && !s.pending.includes(id)) {
        if (s.pending.length >= 256) {
          s.gaps++;
          continue;
        }
        s.pending.push(id);
      } else if (id && !s.pending.includes(id) && row.phase !== 'notification') continue;
      if ((row.phase === 'terminal' && row.state !== 'uncertain') || row.phase === 'rejection')
        s.pending = s.pending.filter((x) => x !== id);
      append(s, row, batch);
    }
    if (stop && s.mode === 'heavy' && s.state === 'Recording' && snapshot) s.finalState = snapshot;
    advance(s, clock(), batch, stop);
    if (batch.length || s.gaps !== current.gaps || s.state !== current.state) await persist(s, batch);
  }
  const ready = serial(async () => {
    if (!factory) return;
    db = await openDB(factory);
    const all = await list();
    current = all.find((s) => !s.endedAt) ?? all.at(-1);
    if (active()) {
      lost++;
      await commit([event('recorder', 'worker', { state: 'restart' })]);
    }
  }).catch(() => {
    failure = true;
  });
  async function list() {
    const rows = await request(db.transaction('sessions').objectStore('sessions').getAll());
    return rows.sort((a, b) => a.startedAt - b.startedAt);
  }
  function flush() {
    scheduled = false;
    const rows = queued.splice(0, limits.batch);
    outstanding += rows.length;
    if (rows.length)
      serial(() => commit(rows))
        .catch(() => {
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
      if (!factory || (loaded && !active())) return;
      if (data.provider && data.provider !== 'global' && !Object.hasOwn(adapters, data.provider)) {
        lost++;
        return;
      }
      if (loaded && current?.mode === 'light' && detail.has(phase)) return;
      if (outstanding + queued.length >= limits.pending) {
        lost++;
        return;
      }
      queued.push(event(producer, phase, data));
      schedule();
    } catch {
      lost++;
    }
  }
  async function control(action, options = {}, snapshot = null) {
    await ready;
    while (queued.length) flush();
    return serial(async () => {
      if (!db) throw Error('RECORDING_UNAVAILABLE');
      await commit([], action === 'stop', snapshot);
      if (action === 'start') {
        const { name = '', hours = 4, mode = 'light' } = options;
        const now = clock(),
          deadline = now + Math.round(hours * 3600000);
        if (
          active() ||
          !['light', 'heavy'].includes(mode) ||
          typeof name !== 'string' ||
          name.length > 80 ||
          !Number.isFinite(hours) ||
          !Number.isSafeInteger(deadline) ||
          deadline <= now ||
          deadline > 8.64e15
        )
          throw Error('RECORDING_INVALID');
        if ((await list()).length >= limits.sessions) throw Error('REPORT_LIMIT');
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
          limits,
        };
        const batch = [];
        append(s, event('recorder', 'start'), batch);
        await persist(s, batch);
        failure = false;
      }
      if (action === 'forget') {
        const id = options.sessionId;
        if (!options.confirmed || !(await list()).some((s) => s.sessionId === id && s.endedAt))
          throw Error('REPORT_LOCKED');
        const tx = db.transaction(['sessions', 'events'], 'readwrite');
        tx.objectStore('events').delete(IDBKeyRange.bound([id, 0], [id, limits.events]));
        tx.objectStore('sessions').delete(id);
        await new Promise((ok, no) => {
          tx.oncomplete = ok;
          tx.onabort = no;
        });
        if (current?.sessionId === id) current = null;
      }
      return { current, reports: await list(), failure };
    });
  }
  return {
    emit,
    control,
    ready,
    drain: async () => {
      await ready;
      while (queued.length) flush();
      await tail;
    },
  };
}

// Read only the captured high-water mark, including for an intermediate export.
export async function* pages(session, factory = globalThis.indexedDB) {
  const db = await openDB(factory);
  try {
    for (let i = 1; i <= session.count; i += 128) {
      const range = IDBKeyRange.bound(
        [session.sessionId, i],
        [session.sessionId, Math.min(i + 127, session.count)],
      );
      const rows = await request(db.transaction('events').objectStore('events').getAll(range));
      if (rows.length !== Math.min(128, session.count - i + 1)) throw Error('REPORT_GAP');
      yield rows;
    }
  } finally {
    db.close();
  }
}
export async function exportReport(session, format, factory) {
  const parts = [],
    operations = new Map(),
    outputs = new Map(),
    groups = new Map(),
    api = [],
    errors = [];
  const lines = format === 'jsonl';
  if (!lines) parts.push('{"events":[');
  for await (const rows of pages(session, factory)) {
    for (const e of rows) {
      if (e.operationId) {
        if (!operations.has(e.operationId)) operations.set(e.operationId, []);
        operations.get(e.operationId).push(e.sequence);
      }
      if (e.outputId && e.phase === 'output') {
        const key = [e.provider, e.operationId, e.outputId].join(':');
        outputs.set(key, e.sequence);
      }
      if (e.phase === 'api') api.push(e.sequence);
      if (e.code) errors.push(e.sequence);
    }
    parts.push(
      rows.map((e) => (!lines && e.sequence > 1 ? ',' : '') + JSON.stringify(e) + (lines ? '\n' : '')).join(''),
    );
  }
  for (const [key, n] of outputs) {
    const provider = key.split(':')[0];
    if (!groups.has(provider)) groups.set(provider, []);
    groups.get(provider).push(n);
  }
  if (!lines)
    parts.push(
      '],' +
        JSON.stringify({
          session,
          operations: Object.fromEntries(operations),
          outputs: Object.fromEntries(outputs),
          inventory: Object.fromEntries(groups),
          api,
          errors,
          exportedAt: Date.now(),
          complete: session.state === 'Completed' && !session.gaps,
        }).slice(1),
    );
  return new Blob(parts, { type: lines ? 'application/x-ndjson' : 'application/json' });
}
