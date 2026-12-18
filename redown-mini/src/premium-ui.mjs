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
  unlock.disabled = busy || pending;
  if (!busy)
    status.textContent =
      state.error ||
      (state.pending
        ? 'Waiting for payment verification. Check your inbox.'
        : state.offline
          ? 'Verified offline.'
          : state.unavailable
            ? 'Verification unavailable.'
            : state.mode === 'sandbox'
              ? 'Private test mode'
              : '');
});
unlock.onclick = async () => {
  if (busy) return;
  busy = true;
  unlock.disabled = true;
  status.textContent = 'Checking current price…';
  try {
    const quote = await premium('quote');
    const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
      quote.amount / 100,
    );
    if (
      confirm(
        (quote.mode === 'sandbox' ? 'Test mode · ' : '') +
          'Unlock ReDown Premium for ' +
          amount +
          ' USD once? Continue to Stripe.',
      )
    ) {
      await premium('buy', quote);
    }
    busy = false;
    await refresh();
  } catch (e) {
    status.textContent = message(e);
  } finally {
    busy = false;
    unlock.disabled = pending;
  }
};
el('lab-enter-key').onclick = () =>
  enter().catch(() => {
    status.textContent = 'Could not open activation. Please try again.';
  });
el('lab-manage-license').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('license.html') });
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
