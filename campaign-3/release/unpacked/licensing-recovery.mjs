import { premium } from './premium.mjs';
import { el, message } from './membership.mjs';
el('close').onclick = () => window.close();
el('form').onsubmit = async (event) => {
  event.preventDefault();
  if (el('activate').disabled) return;
  el('activate').disabled = true;
  const code = el('code').value.trim();
  el('code').value = '';
  el('status').textContent = 'Verifying license…';
  try {
    const result = await premium('redeem', code);
    if (!result.verified) throw Error('INVALID');
    el('status').textContent = 'Premium activated on this installation.';
    el('form').hidden = true;
  } catch (e) {
    el('status').textContent = message(e);
    el('activate').disabled = false;
  }
};
window.addEventListener('pagehide', () => {
  el('code').value = '';
});
