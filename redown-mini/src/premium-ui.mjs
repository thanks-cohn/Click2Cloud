import { live } from './premium-registry.mjs';
import { premium } from './premium.mjs';
import { el, enter, message, observe } from './membership.mjs';
const unlock = el('lab-unlock-premium'),
  status = el('lab-license-check');
let busy = false,
  pending = false;
const refresh = observe((state) => {
  el('lab-license-purchase').hidden = state.verified;
  el('lab-license-active').hidden = !state.verified;
  pending = !!state.pending;
  unlock.disabled = busy;
  // Keep informational verification state in Settings, not underneath Manage License.
  el('premium-diagnostic').textContent = state.offline
    ? 'Verified offline.'
    : state.mode === 'sandbox' ? 'Private test mode' : '';
  if (!busy)
    status.textContent =
      state.error ||
      (state.pending
        ? state.mode === 'sandbox'
          ? 'Waiting for payment. Click Unlock Premium to resume test checkout. Already paid? Wait for activation.'
          : 'Payment pending. Resume checkout only if unpaid. Check your inbox.'
        : state.unavailable
          ? 'Verification unavailable.'
          : '');
});
unlock.onclick = async () => {
  if (busy) return;
  busy = true;
  unlock.disabled = true;
  status.textContent = pending ? 'Checking existing checkout…' : 'Checking current price…';
  try {
    const quote = await premium('quote', { resume: pending });
    const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
      quote.amount / 100,
    );
    if (
      confirm(
        (quote.mode === 'sandbox' ? 'Test mode · ' : '') +
          (quote.resume ? 'Resume ReDown Premium checkout for ' : 'Unlock ReDown Premium for ') +
          amount +
          ' USD once? Continue to Stripe.',
      )
    ) {
      status.textContent = 'Opening Stripe Checkout…';
      await premium('buy', quote);
    }
    busy = false;
    await refresh();
  } catch (e) {
    status.textContent = message(e);
  } finally {
    busy = false;
    unlock.disabled = false;
  }
};
el('lab-enter-key').onclick = () =>
  enter().catch(() => {
    status.textContent = 'Could not open activation. Please try again.';
  });
el('lab-manage-license').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('license.html') });
el('premium-leave').hidden = !live;
el('premium-leave').onclick = async () => {
  try {
    await premium('leaveQA');
    el('premium-status').textContent = 'Production selected on this installation.';
    await refresh();
  } catch (e) {
    el('premium-status').textContent = message(e);
  }
};
el('premium-enroll').onclick = async () => {
  try {
    await premium('enroll');
    el('premium-status').textContent = 'Private assignment verified.';
    await refresh();
  } catch (e) {
    el('premium-status').textContent = message(e);
  }
};
premium('ids')
  .then((ids) => {
    el('installation-id').textContent = ids;
  })
  .catch(() => {
    el('installation-id').textContent = 'Installation storage unavailable.';
  });
