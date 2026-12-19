import { premium } from './premium.mjs';
import { el, enter, message, observe } from './membership.mjs';
let revealed = false,
  revision = 0;
function mask() {
  revision++;
  revealed = false;
  el('key').textContent = '•••• •••• •••• ••••';
  el('reveal').textContent = 'Show';
}
for (const event of ['pagehide', 'blur']) window.addEventListener(event, mask);
document.addEventListener('visibilitychange', mask);
observe((state) => {
  const active = state.verified;
  if (!active || state.legacy) mask();
  el('badge').textContent = active ? '✓ Premium active' : 'Premium not active';
  el('badge').classList.toggle('good', active);
  el('heading').textContent = active ? 'You’re Premium!' : 'Activate Premium';
  el('message').textContent = active
    ? 'Unlimited cloud saves. Thank you for supporting ReDown!'
    : state.error ||
      (state.pending
        ? 'Waiting for verified payment.'
        : 'Use your existing license key to activate this installation.');
  el('active').hidden = !active;
  el('inactive').hidden = active;
  el('celebration-art').hidden = !active;
  if (state.legacy) el('feedback').textContent = message(Error('NO_KEY'));
});
async function show(copy) {
  if (revealed) {
    mask();
    if (!copy) return;
  }
  const n = ++revision;
  try {
    const key = await premium('key');
    if (document.hidden || n !== revision) return;
    if (copy) {
      await navigator.clipboard.writeText(key);
      el('feedback').textContent = 'License key copied.';
    } else {
      el('key').textContent = key;
      el('reveal').textContent = 'Hide';
      revealed = true;
      setTimeout(() => {
        if (revision === n) mask();
      }, 30000);
    }
  } catch (e) {
    mask();
    el('feedback').textContent = message(e);
  }
}
el('reveal').onclick = () => show(false);
el('copy').onclick = () => show(true);
el('enter').onclick = () =>
  enter().catch(() => {
    el('message').textContent = 'Could not open activation.';
  });
