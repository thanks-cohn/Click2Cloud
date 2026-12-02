// Runs in Chrome's isolated world, only in the top document.
(() => {
  const channel = 'redown-key-click';
  let snapshot, request = 0, sequence = 0;
  function synchronize() {
    snapshot = undefined;
    const generation = ++request;
    chrome.runtime.sendMessage({channel,action:'snapshot'}).then(value => {
      if (generation === request) snapshot = value;
    }).catch(() => {});
  }

  chrome.runtime.onMessage.addListener(message => {
    if (message?.channel === channel && message.action === 'refresh') synchronize();
  });
  synchronize();
  window.addEventListener('pageshow',event => { if (event.persisted) synchronize(); });
  // A regular listener sees site cancellation first in most cases. We leave
  // propagation and every browser default alone, including on matched images.
  window.addEventListener('click', event => {
    if (!snapshot?.triggers?.length || !event.isTrusted || event.button !== 0 || event.detail < 1 ||
        event.defaultPrevented || event.metaKey || event.getModifierState('AltGraph')) return;
    const trigger = event.altKey && !event.ctrlKey && !event.shiftKey ? 'Alt+Click' :
      !event.altKey && event.ctrlKey && event.shiftKey ? 'Ctrl+Shift+Click' : null;
    const binding = snapshot.triggers.find(item => item.trigger === trigger);
    if (!binding) return;
    const path = event.composedPath(), image = path[0];
    if (!(image instanceof HTMLImageElement) || !image.complete || !image.naturalWidth ||
        document.designMode === 'on' || image.isContentEditable ||
        path.some(node => node instanceof Element && (node.isContentEditable ||
          node.matches('a,area,button,input,label,select,textarea,summary,[role],[usemap],[draggable="true"]')))) return;
    const url = URL.parse(image.currentSrc), page = location.href;
    if (!url || !['http:','https:'].includes(url.protocol) || url.username || url.password) return;
    const local = snapshot, occurredAt = Date.now(), number = ++sequence;
    // Later listeners on window can still cancel. Inspect their final decision
    // on the next task and retain the original binding, URL and rendered source.
    setTimeout(() => {
      if (event.defaultPrevented || local !== snapshot || location.href !== page ||
          !image.isConnected || image.currentSrc !== url.href) return;
      chrome.runtime.sendMessage({channel,action:'save',trigger,revision:local.revision,
        bindingId:binding.id,stamp:binding.stamp,sequence:number,occurredAt,page,source:url.href})
        .then(result => { if (result?.code === 'POINTER_BINDINGS_CHANGED') synchronize(); })
        .catch(() => {});
    },0);
  },{passive:true});
})();
