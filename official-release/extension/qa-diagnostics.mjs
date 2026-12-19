import { live } from './premium-registry.mjs';
import { premium } from './premium.mjs';
import { el, message, observe } from './membership.mjs';

const diagnosticMessage = error => ({
  ENROLL: 'Private enrollment required. Verify QA assignment on this page.',
  DENIED: 'Assignment expired or not approved. Verify QA assignment on this page.',
}[error?.message] || message(error));
const refresh = observe(state => {
  el('premium-diagnostic').textContent = state.error ||
    (state.offline ? 'Verified offline.' : state.mode === 'sandbox' ? 'Private test mode' : state.mode === 'live' ? 'Production mode' : '');
});
el('premium-leave').hidden = !live;
el('premium-leave').onclick = async () => {
  try {
    await premium('leaveQA');
    el('premium-status').textContent = 'Production selected on this installation.';
    await refresh();
  } catch (e) {
    el('premium-status').textContent = diagnosticMessage(e);
  }
};
el('premium-enroll').onclick = async () => {
  try {
    await premium('enroll');
    el('premium-status').textContent = 'Private assignment verified.';
    await refresh();
  } catch (e) {
    el('premium-status').textContent = diagnosticMessage(e);
  }
};
premium('ids')
  .then((ids) => {
    el('installation-id').textContent = ids;
  })
  .catch(() => {
    el('installation-id').textContent = 'Installation storage unavailable.';
  });
