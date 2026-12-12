export function navigation(api, emit, now = Date.now) {
  const intents = new Map();
  function open(windowId) {
    if (!Number.isInteger(windowId) || windowId < 0 || !api.sidePanel?.open) {
      emit('worker', 'settings', { code: 'SETTINGS_WINDOW_UNAVAILABLE' });
      return;
    }
    const intent = { nonce: crypto.randomUUID(), deadline: now() + 5000 };
    for (const [key, row] of intents) if (row.deadline < now()) intents.delete(key);
    if (intents.size >= 32) intents.delete(intents.keys().next().value);
    intents.set(windowId, intent);
    const failed = () => {
      if (intents.get(windowId) === intent) intents.delete(windowId);
      emit('worker', 'settings', { code: 'SETTINGS_OPEN_FAILED' });
    };
    try {
      api.sidePanel.open({ windowId }).then(() => {
        if (intents.get(windowId) !== intent) return;
        intent.ready = true;
        void api.runtime.sendMessage({ event: 'redown-navigation', windowId }).catch(() => {});
      }, failed);
    } catch {
      failed();
    }
  }
  function take(windowId) {
    const intent = intents.get(windowId);
    if (!intent?.ready) return false;
    intents.delete(windowId);
    if (intent.deadline < now()) return false;
    emit('worker', 'settings', { state: 'consumed' });
    return true;
  }
  return { open, take };
}
