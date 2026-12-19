// Only Chrome's global panel events establish visibility. A live Shelf can be hidden.
export function navigation(api, emit, now = Date.now) {
  const panel = api.sidePanel;
  const toggle = !!(panel?.close && panel.onOpened && panel.onClosed);
  const session = api.storage?.session;
  const key = id => 'redown-mini.panel.' + id;
  const windows = new Map();
  const entry = id => {
    if (!windows.has(id)) windows.set(id, { visible: false, pending: [] });
    return windows.get(id);
  };
  function observe({windowId, tabId}, visible) {
    if (tabId != null) return;
    const row = entry(windowId);
    row.visible = visible;
    const index = row.pending.findIndex(p => p.visible === visible);
    if (index >= 0) row.pending.splice(0, index + 1);
    if (!visible && !row.pending.at(-1)?.visible) delete row.intent;
    if (session) void session.set({[key(windowId)]: visible}).catch(() => {});
  }
  if (toggle) {
    panel.onOpened.addListener(info => observe(info, true));
    panel.onClosed.addListener(info => observe(info, false));
    api.windows?.onRemoved?.addListener(id => {
      windows.delete(id);
      if (session) void session.remove(key(id)).catch(() => {});
    });
  }
  function command(windowId, row) {
    const deadline = now() + 5000;
    row.pending = row.pending.filter(p => p.deadline > now());
    const visible = !toggle || !(row.pending.at(-1)?.visible ?? row.visible);
    const request = {visible, deadline};
    if (toggle) row.pending.push(request);
    row.intent = visible ? request : null;
    const failed = () => {
      row.pending = row.pending.filter(p => p !== request);
      if (row.intent === request) delete row.intent;
      emit('worker', 'settings', { code: visible ? 'SETTINGS_OPEN_FAILED' : 'SETTINGS_CLOSE_FAILED' });
    };
    try {
      const action = visible ? panel.open({windowId}) : panel.close({windowId});
      action.then(() => {
        if (row.intent !== request || deadline < now()) return;
        request.ready = true;
        void api.runtime.sendMessage({event: 'redown-navigation', windowId}).catch(() => {});
      }, failed);
    } catch { failed(); }
  }
  function open(windowId) {
    if (!Number.isInteger(windowId) || windowId < 0 || !panel?.open) {
      emit('worker', 'settings', {code: 'SETTINGS_WINDOW_UNAVAILABLE'});
      return;
    }
    // Cold worker: restore only the last Chrome event, from this browser session.
    // No tab query, network work or timer between a gesture and the panel API.
    if (toggle && session && !windows.has(windowId)) {
      return session.get(key(windowId)).then(saved => {
        if (!windows.has(windowId)) entry(windowId).visible = saved[key(windowId)] === true;
        command(windowId, entry(windowId));
      }, () => command(windowId, entry(windowId)));
    }
    command(windowId, entry(windowId));
  }
  function take(windowId) {
    const row = windows.get(windowId);
    if (!row?.intent?.ready) return false;
    const {deadline} = row.intent;
    delete row.intent;
    if (deadline < now()) return false;
    emit('worker', 'settings', {state: 'consumed'});
    return true;
  }
  return {open, take};
}
