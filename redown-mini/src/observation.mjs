// The worker owns interval boundaries. No recorder start/stop or Chrome permissions.
export function observation(api, recordings) {
  const url = api.runtime.getURL('observation.html');
  let chain = Promise.resolve();
  function sync(action, options = {}, sender) {
    const next = chain.then(async () => {
      const contexts = await api.runtime.getContexts({ documentUrls: [url] });
      let id = contexts.find((c) => c.windowId >= 0)?.windowId;
      if (sender && (id == null || sender.tab?.windowId !== id)) throw Error('CONSOLE_UNKNOWN');
      if (action === 'toggle') {
        if (id != null) {
          // Never close a browser that has navigated or gained other tabs.
          const win = await api.windows.get(id, { populate: true });
          if (win.type !== 'popup' || win.tabs.length !== 1 || win.tabs[0].url !== url)
            throw Error('CONSOLE_UNKNOWN');
          await api.windows.remove(id);
          id = undefined;
        } else {
          const { left, top, width, height } = options;
          id = (await api.windows.create({ url, type: 'popup', left, top, width, height, focused: false }))
            .id;
        }
      }
      const s = await recordings.observe(id, action === 'mode' ? options.mode : null);
      if (action === 'toggle' || action === 'removed')
        void api.runtime.sendMessage({ event: 'console-state', open: !!s }).catch(() => {});
      return s;
    });
    chain = next.catch(() => {});
    return next;
  }
  if (api.runtime.getContexts && api.windows?.onRemoved) {
    api.windows.onRemoved.addListener(() => void sync('removed').catch(() => {}));
    api.tabs?.onRemoved?.addListener(() => void sync('removed').catch(() => {}));
    void sync('boot').catch(() => {});
  }
  return { url, sync };
}
