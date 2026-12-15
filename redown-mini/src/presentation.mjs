// Optional extension-page client. No worker dependencies, message handlers or operational writes.
import catalog from './presentation-catalog.mjs';
import { decide } from './notifications.mjs';

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
freeze(catalog);
const byId = new Map(catalog.entries.filter((r) => r.id).map((r) => [r.id, r]));
const admitted = catalog.entries.filter((r) => r.status === 'admitted');
const contexts = ['open', 'closed'];
const visual = {
  edition: ['standard', 'cluddy'],
  palette: ['day', 'night'],
  title: ['Finger Paint', 'standard', 'Schoolbell', 'Mansalva', 'Reenie Beanie', 'Just Me Again Down Here'],
  description: [
    'Schoolbell',
    'standard',
    'Finger Paint',
    'Mansalva',
    'Reenie Beanie',
    'Just Me Again Down Here',
  ],
};
export const key = 'redown-mini.presentation.v1';
const fail = (code) => {
  throw Error(code);
};
const object = (v) =>
  v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
const shape = (v, keys) =>
  object(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));
const supported = (r, c) => r?.status === 'admitted' && contexts.includes(c) && r[c] !== 'unavailable';
const ids = (c) => admitted.filter((r) => supported(r, c)).map((r) => r.id);
const groups = (c) => [
  'master',
  'consumer',
  ...new Set(admitted.filter((r) => supported(r, c)).map((r) => 'severity.' + r.severity)),
];
const switches = (c) => [...groups(c), ...ids(c)];
function column(c) {
  return Object.fromEntries(switches(c).map((k) => [k, groups(c).includes(k) || byId.get(k)[c] === 'on']));
}
const defaults = () => ({
  version: 1,
  revision: 0,
  open: column('open'),
  closed: column('closed'),
  visual: Object.fromEntries(Object.entries(visual).map(([k, v]) => [k, v[0]])),
});
// Accept exactly the prior version-1 column shape, filling only the new optional field.
// No unknown keys, invalid values or explicit existing preferences are discarded.
function migrate(p) {
  if (!object(p) || p.version !== 1) return p;
  let next = p;
  for (const c of contexts) {
    const additions = c === 'closed'
      ? {'severity.success': true, 'fixed-native-success': false}
      : {'fixed-native-success': false};
    if (!object(next[c]) || !shape(next[c], switches(c).filter(k => !Object.hasOwn(additions, k)))) continue;
    next = {...next, [c]: {...next[c], ...additions}};
  }
  return next;
}
export function validate(p) {
  p = migrate(p);
  if (
    !shape(p, ['version', 'revision', 'open', 'closed', 'visual']) ||
    p.version !== 1 ||
    !Number.isSafeInteger(p.revision) ||
    p.revision < 0 ||
    !shape(p.visual, Object.keys(visual)) ||
    !Object.entries(visual).every(([k, choices]) => choices.includes(p.visual[k])) ||
    !contexts.every(
      (c) => shape(p[c], switches(c)) && Object.values(p[c]).every((x) => typeof x === 'boolean'),
    )
  )
    fail('INVALID_PREFERENCES');
  return p;
}
export function resolve(p, id, c) {
  const r = byId.get(id);
  if (!contexts.includes(c)) fail('INVALID_CONTEXT');
  if (!r) fail('UNKNOWN_ID');
  if (!supported(r, c))
    return { eligible: false, reason: r.status === 'admitted' ? 'UNAVAILABLE' : r.reason };
  const off = ['master', r.audience, 'severity.' + r.severity, id].find((k) => !p[c][k]);
  return {
    eligible: !off,
    stored: p[c][id],
    reason: off || 'on',
    channel: id === 'fixed-native-success' ? 'Authorized webpage' : c === 'open' ? 'Shelf' : 'Observation Console',
  };
}
export function preflight(p, change) {
  p = validate(p);
  let next = structuredClone(p);
  const { action, id, context, value } = change ?? {};
  const bulk = ['mute', 'defaults', 'import'].includes(action);
  const keys =
    action === 'set'
      ? ['action', 'id', 'context', 'value']
      : action === 'visual'
        ? ['action', 'id', 'value']
        : action === 'import'
          ? ['action', 'value']
          : ['action'];
  if (!shape(change, keys)) fail('UNSUPPORTED_FIELDS');
  if (action === 'set') {
    if (!contexts.includes(context)) fail('INVALID_CONTEXT');
    if (!switches(context).includes(id)) {
      const r = byId.get(id);
      fail(!r ? 'UNKNOWN_ID' : r.status === 'admitted' ? 'UNAVAILABLE' : 'PROTECTED · ' + r.reason);
    }
    if (typeof value !== 'boolean') fail('INVALID_VALUE');
    next[context][id] = value;
  } else if (action === 'visual') {
    if (!Object.hasOwn(visual, id) || !visual[id].includes(value)) fail('INVALID_VISUAL');
    next.visual[id] = value;
  } else if (action === 'import') next = structuredClone(validate(value));
  else if (action === 'mute') next.open.master = next.closed.master = false;
  else if (action === 'defaults') Object.assign(next, { open: column('open'), closed: column('closed') });
  else fail('UNKNOWN_ACTION');
  next.revision = p.revision + 1;
  validate(next);
  const affected = [],
    excluded = [];
  for (const c of contexts)
    for (const r of catalog.entries.filter((row) => (row.order || row.optionalVisual) && row.id)) {
      if (!supported(r, c)) {
        excluded.push({ id: r.id, context: c, reason: resolve(p, r.id, c).reason });
        continue;
      }
      const before = resolve(p, r.id, c),
        after = resolve(next, r.id, c);
      if (JSON.stringify(before) !== JSON.stringify(after))
        affected.push({ id: r.id, context: c, before, after, consumer: r.reason });
    }
  return freeze({
    revision: p.revision,
    next,
    affected,
    excluded,
    toolbar: 'protected in both contexts',
    confirm: bulk || (action === 'set' && groups(context).includes(id)),
    allowed: true,
  });
}
// Both operands have already passed strict schema validation. Compare values,
// not object insertion order: storage may return reordered dictionary keys.
function samePreferences(a, b) {
  return a.version === b.version && a.revision === b.revision &&
    ['open', 'closed', 'visual'].every((section) =>
      shape(a[section], Object.keys(b[section])) &&
      Object.keys(b[section]).every((key) => a[section][key] === b[section][key]));
}
export function preferences(storage = chrome.storage, locks = navigator.locks) {
  async function read() {
    const v = (await storage.local.get(key))[key];
    return freeze(v === undefined ? defaults() : validate(v));
  }
  const plan = async (change) => preflight(await read(), change);
  function apply(change, revision, confirmed = false) {
    const request = structuredClone(change);
    return locks.request(key, async () => {
      const checked = await plan(request);
      if (revision !== checked.revision) fail('REVISION_CONFLICT');
      if (checked.confirm && confirmed !== true) fail('CONFIRM_SCOPE');
      await storage.local.set({ [key]: checked.next });
      const result = await read();
      if (!samePreferences(result, checked.next)) fail('WRITE_UNCONFIRMED');
      return result;
    });
  }
  function watch(fn) {
    const listener = (changes, area) => {
      if (area === 'local' && changes[key]) fn();
    };
    storage.onChanged.addListener(listener);
    return () => storage.onChanged.removeListener(listener);
  }
  return { read, export: read, plan, apply, watch };
}
export const discover = () =>
  freeze({
    catalog,
    contexts,
    visual,
    groups: Object.fromEntries(contexts.map((c) => [c, groups(c)])),
    defaults: defaults(),
  });
export const inspect = (id) => byId.get(id) ?? fail('UNKNOWN_ID');

// Versioned, bounded projection. Only typed facts, never filenames, credentials or URLs.
export function signal(event, started = Date.now(), version = 1) {
  if (version !== 1 || !object(event) || !Number.isSafeInteger(started) || started < 0)
    fail('INVALID_SIGNAL');
  const out = { version, started };
  for (const k of ['type', 'kind', 'action', 'code', 'state', 'operationId']) {
    const v = event[k];
    if (v === undefined || (k === 'code' && v === null)) continue;
    if (typeof v !== 'string' || !/^[a-z0-9_.-]{1,80}$/i.test(v)) fail('INVALID_SIGNAL');
    out[k] = v;
  }
  for (const k of ['folderError', 'menuReady', 'unchanged', 'omitted'])
    if (event[k] !== undefined) {
      if (typeof event[k] !== 'boolean') fail('INVALID_SIGNAL');
      out[k] = event[k];
    }
  if (
    !out.type ||
    (out.type === 'save' &&
      (!['native', 'screenshot'].includes(out.kind) ||
        ![
          'preparing',
          'prepared',
          'pending',
          'complete',
          'partial',
          'uncertain',
          'failed',
          'rejected',
        ].includes(out.state)))
  )
    fail('INVALID_SIGNAL');
  return freeze(out);
}
export function lookup(s) {
  const event = signal(s, s.started, s.version);
  const row = decide(event);
  return row ? inspect(row.id) : null;
}
const history = [];
export const trace = () => structuredClone(history);
export function record(id, context, reason, operationId, selection) {
  const entry = { id, context, reason, at: Date.now(), selection };
  if (/^[a-f0-9-]{8,80}$/i.test(operationId ?? '')) entry.operationId = operationId;
  history.push(entry);
  if (history.length > 64) history.shift();
}

// A Shelf document owns its existing local channel. Never transfer an occurrence.
export function context(surface, { visible = true, shelves, consoles, room } = {}) {
  if (surface === 'shelf') return 'open';
  if (surface === 'observation' && visible && shelves === 0 && consoles === 1 && room === true)
    return 'closed';
  return null;
}
export function client(api = preferences()) {
  let current,
    generation = 0;
  const observers = new Set();
  async function refresh() {
    const token = ++generation;
    const value = await api.read();
    if (token === generation) {
      current = value;
      for (const fn of observers)
        try {
          fn(value);
        } catch {}
    }
    return current;
  }
  const stop = api.watch(() => void refresh().catch(() => {}));
  return {
    api,
    refresh,
    stop,
    subscribe(fn) {
      observers.add(fn);
      return () => observers.delete(fn);
    },
    read: () => current,
    allowed(id, c, operationId) {
      if (!supported(byId.get(id), c)) return false;
      const decision = current
        ? resolve(current, id, c)
        : { eligible: c === 'open', reason: 'baseline fallback' };
      record(id, c, decision.reason, operationId);
      return decision.eligible;
    },
  };
}

// Controlled interchangeable presentation definitions. No imported code, CSS or URL.
const assets = {
  cat: 'theme-icons/local.png',
  cloud: 'redown-cluddy-outline-lab/originals/success-cloud-mascot.png',
};
const pools = { notes: ['details', 'quiet'], marks: ['cat', 'cloud'] };
const details = {
  details: ['See History.', { pool: 'marks' }],
  quiet: ['In History.', { direct: 'cat' }],
  blocked: ['In History.', { direct: 'cloud' }],
};
const headers = {
  fixed: { direct: 'quiet' },
  mixed: { direct: 'details' },
  pooled: { pool: 'notes' },
  conflict: { direct: 'blocked' },
};
export function compose(p, id, c, { mode = 'Static', header = 'pooled', seed = 0 } = {}) {
  const gate = resolve(p, id, c);
  if (!gate.eligible) return { reason: gate.reason };
  const r = inspect(id);
  const plain = { id, mode: 'Static', text: r.message };
  if (id === 'fixed-native-success') return {id, mode:'Static', text:'File saved.', path:assets.cloud};
  if (mode === 'Static') return plain;
  if (
    mode !== 'Dynamic' ||
    !Object.hasOwn(headers, header) ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 4294967295
  )
    return { ...plain, fallback: 'invalid definition' };
  // Only History-backed examples get a History aside.
  if (!['pending', 'partial'].includes(id)) return { ...plain, fallback: 'no approved detail' };
  let state = seed;
  function draw(route, omit = []) {
    const choices = (route.direct ? [route.direct] : pools[route.pool]).filter((k) => !omit.includes(k));
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return choices[Math.floor((state / 4294967296) * choices.length)];
  }
  const secondary = draw(headers[header]);
  const [aside, art] = details[secondary];
  const excluded = secondary === 'details' ? [] : ['cloud'];
  const png = draw(art, excluded);
  if (!png || excluded.includes(png))
    return { ...plain, header, secondary, excluded, fallback: 'quiet excludes cloud' };
  return { id, mode, header, seed, text: r.message, secondary, aside, png, path: assets[png], excluded };
}
export function preview(s, p, c, definition, render, load) {
  const row = lookup(s);
  if (!row) return { reason: 'suppressed' };
  const result = compose(p, row.id, c, definition);
  if (!result.text) return result;
  const diagnostic = {
    id: row.id,
    order: row.order,
    kind: s.kind,
    state: s.state,
    operationId: s.operationId,
  };
  const note = (reason) =>
    record(row.id, c, reason, s.operationId, {
      mode: result.mode,
      header: result.header,
      secondary: result.secondary,
      png: result.png,
      excluded: result.excluded,
      seed: result.seed,
      fallback: result.fallback,
    });
  note('preview');
  try {
    const asset = result.path && load?.(result.path);
    if (asset) Promise.resolve(asset).catch(() => note('art unavailable'));
    Promise.resolve(render?.(result, diagnostic, asset)).catch(() => note('render failed'));
  } catch {
    note('preview failed');
  }
  return result;
}
export function readyCopy(provider, status) {
  if (
    status?.state !== 'connected' ||
    status.connectionError ||
    status.folderError ||
    status.folderPending ||
    !status.folderReady
  )
    return '';
  return (
    { google: 'My Drive is ready.', dropbox: 'My Box is Ready!', onedrive: 'OneDrive is Ready!' }[provider] ??
    ''
  );
}
