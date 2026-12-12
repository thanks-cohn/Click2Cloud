export const warning =
  "Google Chrome allows up to two screenshots per second through its visible-tab capture API. Your requested rate exceeds this limit. ReDown will respect Chrome's limit; additional requests may be rejected.";
export function validate(value) {
  if (value === null) return null;
  const { actions, period, unit } = value;
  const windowMs = period * (unit === 'seconds' ? 1000 : 1);
  if (
    !Number.isSafeInteger(actions) ||
    actions <= 0 ||
    !['seconds', 'ms'].includes(unit) ||
    !Number.isFinite(period) ||
    !Number.isFinite(windowMs) ||
    windowMs <= 0 ||
    windowMs > Number.MAX_SAFE_INTEGER ||
    !Number.isFinite((actions * 1000) / windowMs)
  )
    throw Error('RATE_INVALID');
  return { actions, period, unit, windowMs };
}
export function limiter() {
  let start,
    used = 0;
  return (policy, now) => {
    if (!policy) return true;
    if (start === undefined || now - start >= policy.windowMs || now < start) {
      start = now;
      used = 0;
    }
    if (used >= policy.actions) return false;
    used++;
    return true;
  };
}
export function policies(storage, emit) {
  const kinds = ['screenshot', 'native'];
  const values = { screenshot: null, native: null };
  const counters = { screenshot: limiter(), native: limiter() };
  const key = (kind) => 'redown-mini.rate.v1.' + kind;
  let failure = false;
  const ready = Promise.all(
    kinds.map(async (kind) => {
      try {
        values[kind] = validate((await storage.get(key(kind)))[key(kind)] ?? null);
      } catch {
        failure = true;
      }
    }),
  );
  async function set(kind, raw) {
    if (!kinds.includes(kind)) throw Error('RATE_INVALID');
    const value = validate(raw);
    await ready;
    await storage.set({ [key(kind)]: value });
    values[kind] = value;
    counters[kind] = limiter();
    return values;
  }
  function allow(kind, at) {
    const policy = values[kind];
    const ok = counters[kind](policy, at);
    emit('worker', 'policy', {
      kind,
      ...policy,
      ceiling: kind === 'screenshot' ? 2 : null,
      state: ok ? 'allowed' : 'rejected',
      code: failure ? 'RATE_READ_FAILED' : ok ? null : 'USER_RATE_LIMIT',
    });
    return ok;
  }
  let loaded = false;
  ready.then(() => {
    loaded = true;
  });
  const run = (fn) => (loaded ? fn() : ready.then(fn));
  return { ready, set, allow, values, run };
}
