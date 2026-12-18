import { premium } from './premium.mjs';
export const el = (id) => document.getElementById(id);
export function message(error) {
  return (
    {
      ENROLL: 'Private enrollment required. Open Settings → Private test enrollment.',
      DENIED: 'Assignment expired or not approved. Verify private enrollment in Settings.',
      INVALID: 'Check the license key and try again.',
      PENDING: 'Payment pending or key not recognized. Check your email before trying again.',
      REVIEW: 'Check your existing purchase or contact Support before trying again.',
      REVOKED: 'This payment is no longer eligible.',
      CLOSED: 'Purchases are paused. Try again later.',
      REQUOTE: 'Price changed. Review the updated price before continuing.',
      SLOTS: 'No installation slot available. Contact Support.',
      NO_KEY: 'A verified key is not available on this device. Check your original email.',
    }[error?.message] ||
    'License service unavailable. Check your connection and payment status before retrying.'
  );
}
export async function enter() {
  return chrome.windows.create({
    url: chrome.runtime.getURL('licensing-recovery.html'),
    type: 'popup',
    width: 420,
    height: 365,
    focused: true,
  });
}
// Share one status check and one refresh timer per document.
const observers = new Set();
let refreshMembership, latest;
export function observe(render) {
  observers.add(render);
  if (latest) render(latest);
  refreshMembership ??= watch(state => {
    latest = state;
    for (const observer of observers) observer(state);
  });
  return refreshMembership;
}
function watch(render) {
  let revision = 0;
  async function refresh() {
    const n = ++revision;
    let state;
    try {
      state = await premium('status');
    } catch (e) {
      state = { verified: false, error: message(e) };
    }
    if (n === revision) render(state);
  }
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && ('premiumRevision' in c || 'privateContext' in c)) void refresh();
  });
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh();
  });
  setInterval(() => {
    if (!document.hidden) void refresh();
  }, 15000);
  void refresh();
  return refresh;
}
