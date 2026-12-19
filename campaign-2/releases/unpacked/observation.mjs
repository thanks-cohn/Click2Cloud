// One serialized authority. Window enumeration survives service-worker restarts
// and covers the gap between windows.create and runtime context registration.
export function observation(api, recordings) {
  const url = api.runtime.getURL('observation.html');
  const inflight = new Map();
  let chain = Promise.resolve(), known, lastState;
  const exact = (w) => w?.type === 'popup' && w.tabs?.length === 1 &&
    w.tabs[0].url === url && (!w.tabs[0].pendingUrl || w.tabs[0].pendingUrl === url);
  const pause = () => new Promise(resolve => setTimeout(resolve, 50));

  async function find(expected) {
    for (let i = 0; i < 12; i++) {
      const contexts = await api.runtime.getContexts({ documentUrls: [url] });
      const windows = await api.windows.getAll({ populate: true });
      const ids = new Set(contexts.map(c => c.windowId));
      for (const w of windows) {
        if (w.tabs?.some(tab => tab.url === url || tab.pendingUrl === url)) ids.add(w.id);
      }
      if (ids.size > 1) throw Error('CONSOLE_AMBIGUOUS');
      const id = ids.values().next().value ?? known;
      if (id == null && expected == null) return;
      const w = windows.find(w => w.id === id);
      if (exact(w)) {
        if (expected != null && expected !== id) throw Error('CONSOLE_CHANGED');
        known = id;
        return w;
      }
      if (!w && !ids.size && expected == null && i >= 2) {
        known = undefined;
        return;
      }
      await pause();
    }
    throw Error('CONSOLE_UNKNOWN');
  }

  async function update(id, properties) {
    const w = await api.windows.get(id, { populate: true });
    if (w.id !== id || !exact(w)) throw Error('CONSOLE_CHANGED');
    await api.windows.update(id, properties);
  }

  async function run(action, options, sender) {
    let w = await find();
    if (sender && (!w || sender.tab?.windowId !== w.id || sender.tab.id !== w.tabs[0].id))
      throw Error('CONSOLE_UNKNOWN');
    if (!w && (action === 'open' || action === 'raise')) {
      const { left, top, width, height } = options;
      const created = await api.windows.create({ url, type: 'popup', left, top, width, height, focused: true });
      known = created.id;
      w = await find(known);
    }
    const minimize = action === 'minimize';
    const raise = ['raise', 'restore', 'open'].includes(action);
    if (w && (raise || minimize)) {
      const id = w.id;
      if (minimize && w.state !== 'minimized') await update(id, { state: 'minimized' });
      if (raise && w.state === 'minimized') await update(id, { state: 'normal' });
      if (raise && (!w.focused || w.state === 'minimized')) await update(id, { focused: true });
      for (let i = 0; i < 12; i++) {
        w = await find(id);
        if (minimize ? w.state === 'minimized' : w.focused && w.state !== 'minimized') break;
        if (i === 11) throw Error('CONSOLE_FOCUS_UNVERIFIED');
        await pause();
      }
    }
    const interval = await recordings.observe(w?.id, action === 'mode' ? options.mode : null);
    const state = !w ? 'closed' : w.state === 'minimized' ? 'minimized' : 'restored';
    if (state !== lastState) {
      lastState = state;
      void api.runtime.sendMessage({ event: 'console-state', state }).catch(() => {});
    }
    return sender ? interval : state;
  }

  function sync(action, options = {}, sender) {
    const key = sender ? null : action;
    if (key && inflight.has(key)) return inflight.get(key);
    const next = chain.then(() => run(action, options, sender));
    chain = next.catch(() => {}).then(() => { if (key) inflight.delete(key); });
    if (key) inflight.set(key, next);
    return next;
  }
  if (api.runtime.getContexts && api.windows?.onRemoved) {
    const reconcile = () => void sync('lifecycle').catch(() => {});
    api.windows.onRemoved.addListener(reconcile);
    api.tabs?.onRemoved?.addListener(reconcile);
    api.windows.onFocusChanged?.addListener(reconcile);
    api.windows.onBoundsChanged?.addListener(reconcile);
    reconcile();
  }
  return { url, sync };
}
