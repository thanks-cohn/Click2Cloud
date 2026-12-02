// An Identity promise has no cancellation handle. Only close a browser popup
// we can identify by the exact, per-attempt PKCE authorization URL.
export async function closeOwnedAuthPopup(chrome, url, settled) {
  if (!url || !chrome.windows?.getAll || !chrome.windows?.remove) return false;
  try {
    const windows = await chrome.windows.getAll({populate: true, windowTypes: ['popup']});
    const matches = windows.filter(window => window.type === 'popup' && Number.isInteger(window.id) &&
      window.tabs?.length === 1 && (window.tabs[0].pendingUrl ?? window.tabs[0].url) === url);
    if (matches.length !== 1) return false;
    await chrome.windows.remove(matches[0].id);
    let timer;
    try {
      return await Promise.race([
        settled.then(() => true),
        new Promise(resolve => { timer = setTimeout(() => resolve(false), 2000); })
      ]);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return false;
  }
}
