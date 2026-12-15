// The console is already open. Reserve only empty space beside the existing footer.
import { presenter, decide } from './notifications.mjs';
import { client, context, inspect, signal } from './presentation.mjs';
const view = client();
const message = document.createElement('span');
message.hidden = true;
message.role = 'status';
message.style.cssText = 'position:fixed;white-space:nowrap;pointer-events:none;color:#dde8f4';
document.body.append(message);
const footer = document.querySelector('footer'),
  output = footer.querySelector('output');
let active,
  epoch = 0,
  latest = -1;
function room(text) {
  if (!footer || output.textContent || document.hidden) return false;
  const edge = footer.querySelector('button').getBoundingClientRect();
  message.textContent = text;
  message.style.left = edge.right + 12 + 'px';
  message.style.top = edge.top + (edge.height - 22) / 2 + 'px';
  message.style.visibility = 'hidden';
  message.hidden = false;
  const fits = message.getBoundingClientRect().right + 8 <= innerWidth && edge.height >= 22;
  message.hidden = !fits;
  message.style.visibility = '';
  return fits;
}
const slot = presenter(
  (row) => {
    active = room(row.message) ? row : null;
  },
  () => {
    active = null;
    message.hidden = true;
  },
);
function cancel() {
  epoch++;
  slot.dismiss();
}
view.subscribe(() => {
  epoch++; // Invalidate a pending context query even across off → on.
  if (active && !view.allowed(active.id, 'closed')) cancel();
});
new MutationObserver(() => {
  if (active && output.textContent) cancel();
}).observe(output, { childList: true, subtree: true, characterData: true });
addEventListener('resize', cancel);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') cancel();
});
document.addEventListener('visibilitychange', cancel);
const channel = new BroadcastChannel('redown-mini.shelf-presence');
channel.onmessage = cancel;
async function offer(m) {
  const event = signal(m.detail, m.started);
  const row = decide(event);
  if (!row || event.started < latest || event.started > Date.now()) return;
  latest = event.started;
  const sequence = ++epoch;
  const received = performance.now();
  if (
    inspect(row.id).closed !== 'off' ||
    !view.allowed(row.id, 'closed', event.operationId) ||
    document.hidden
  ) {
    slot.dismiss();
    return;
  }
  const contexts = await chrome.runtime.getContexts({});
  const count = (name) =>
    contexts.filter((c) => c.documentUrl === chrome.runtime.getURL(name + '.html')).length;
  if (
    sequence !== epoch ||
    performance.now() - received >= row.lifetime ||
    !context('observation', {
      visible: !document.hidden,
      shelves: count('shelf'),
      consoles: count('observation'),
      room: !output.textContent,
    }) ||
    !view.allowed(row.id, 'closed', event.operationId)
  )
    return;
  slot.notify(event, event.started);
}
chrome.runtime.onMessage.addListener((m, sender) => {
  if (sender.id === chrome.runtime.id && m?.event === 'redown-outcome') void offer(m).catch(() => {});
});
void view.refresh().catch(() => {});
