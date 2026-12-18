import { readRange } from './recorder.mjs';
const box = document.querySelector('section'),
  button = document.querySelector('button'),
  status = document.querySelector('output');
let session,
  busy = false,
  again = false,
  following = true,
  first = 1;
const height = 22,
  rows = 220;
const tail = () => box.scrollHeight - box.clientHeight - box.scrollTop < 3;
async function refresh(mode) {
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  try {
    const reply = await chrome.runtime.sendMessage({ channel: 'mini-observation', mode });
    if (!reply?.value) throw Error('CONSOLE_UNAVAILABLE');
    const s = reply.value;
    const reset = session?.sessionId !== s.sessionId;
    if (reset) following = true;
    const anchor = reset ? s.oldest : first + Math.floor(box.scrollTop / height);
    const offset = box.scrollTop % height;
    const start = Math.max(s.oldest, Math.min(s.newest - rows + 1, following ? s.newest : anchor - 80));
    const events = await readRange(s, start, Math.min(start + rows - 1, s.newest));
    if (!reset && !following && anchor !== first + Math.floor(box.scrollTop / height)) {
      again = true;
      return;
    }
    first = s.oldest;
    session = s;
    button.textContent = s.mode;
    button.setAttribute('aria-pressed', s.mode === 'UNCAPPED');
    button.title = s.sessionId;
    status.textContent = [
      s.storageError,
      s.gaps ? s.gaps + ' gaps' : '',
      s.evicted ? s.evicted + ' evicted' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    if (getSelection()?.isCollapsed === false && !reset) return;
    const spacer = (n) => {
      const el = document.createElement('aside');
      el.style.height = n * height + 'px';
      return el;
    };
    box.replaceChildren(
      spacer(start - first),
      ...events.map((e) => {
        const row = document.createElement('div');
        row.textContent = [
          e.utc,
          '#' + e.sequence,
          e.producer,
          e.phase,
          e.provider,
          e.stage,
          e.state,
          e.code,
          e.operationId,
          e.outputId,
          e.destination,
          e.proof,
          e.http,
          e.bytes,
        ]
          .filter((v) => v != null)
          .join(' ');
        if (e.code) row.dataset.error = '';
        return row;
      }),
      spacer(s.newest - start - events.length + 1),
    );
    box.scrollTop = following ? box.scrollHeight : Math.max(0, (anchor - first) * height + offset);
  } catch {
    status.textContent = 'Evidence unavailable · check storage';
  } finally {
    busy = false;
    if (again) {
      again = false;
      setTimeout(() => refresh(), 60);
    }
  }
}
box.onscroll = () => {
  following = tail();
  void refresh();
};
button.onclick = async () => {
  button.disabled = true;
  try {
    while (busy) await new Promise((r) => setTimeout(r, 20));
    await refresh(session?.mode === 'CAPPED' ? 'UNCAPPED' : 'CAPPED');
  } finally {
    button.disabled = false;
  }
};
chrome.runtime.onMessage.addListener((m) => {
  if (m.event === 'redown-reports') void refresh();
});
document.onselectionchange = () => {
  if (getSelection()?.isCollapsed) void refresh();
};
void refresh();
