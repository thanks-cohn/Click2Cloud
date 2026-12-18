import { premium } from './premium.mjs';
const el = (id) => document.getElementById('premium-' + id);
let offer;
async function update(action) {
  const code = el('code').value.trim();
  if (action === 'redeem') el('code').value = '';
  el('buy').hidden = true;
  try {
    const result = await premium(action, action === 'buy' ? offer : action === 'redeem' ? code : undefined);
    if (action === 'quote') {
      offer = result;
      el('buy').textContent = 'Unlock — $' + (offer.amount / 100).toFixed(2) + ' USD once';
      el('buy').hidden = false;
    } else el('status').textContent = result;
  } catch (e) {
    el('status').textContent =
      {
        ENROLL: 'Private enrollment required',
        DENIED: 'Enrollment missing or expired',
        INVALID: 'Check the key',
        SLOTS: 'Installation unavailable or limit reached',
        PENDING: 'Payment pending or key unrecognized',
        REVOKED: 'Payment no longer eligible',
        REVIEW: 'Check purchase status before retrying',
        CLOSED: 'Checkout closed',
        REQUOTE: 'Price changed. Check again.',
      }[e.message] || 'Verification unavailable. Check again later.';
  }
}
for (const action of ['enroll', 'quote', 'buy', 'redeem']) el(action).onclick = () => update(action);
document.getElementById('installation-id').textContent = await premium('ids');
await update('status');
