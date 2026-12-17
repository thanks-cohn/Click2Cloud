import { exportReport, withReportLock } from './recorder.mjs';

export function mountReports($, settings) {
  const call = async (action, options = {}) => {
    const reply = await chrome.runtime.sendMessage({ channel: 'mini-settings-v1', action, options });
    if (!reply || reply.error) throw Error(reply?.error || 'RECORDING_UNAVAILABLE');
    return reply.value;
  };
  const pop = $('pop-console'), windowButton = $('console-window');
  const consoleAction = consoleControls($, call);
  pop.onclick = () => consoleAction('raise');
  windowButton.onclick = () => consoleAction(windowButton.dataset.action || 'open');
  const refreshWindow = () => {
    if (!document.hidden && pop.getClientRects().length) void consoleAction('state');
  };
  void consoleAction('state');
  chrome.runtime.onMessage.addListener(m => { if (m.event === 'console-state') refreshWindow(); });
  document.addEventListener('visibilitychange', refreshWindow);
  setInterval(refreshWindow, 1500);
  async function navigate() {
    const windowId = (await chrome.windows.getCurrent()).id;
    if (await call('navigate', { windowId })) settings();
  }
  void navigate().catch(() => {});
  call('binding')
    .then((key) => {
      $('settings-key').textContent = 'Settings · ' + key;
    })
    .catch(() => {});
  let value,
    timer,
    enabled = false,
    refreshTimer;
  const menu = $('session-reports');
  const selected = () => value?.reports.find((s) => s.sessionId === menu.value);
  const error = (e) => {
    $('record-error').textContent = /^[A-Z_]+$/.test(e.message) ? e.message : 'RECORDING_UNAVAILABLE';
  };
  function counts() {
    const s = value?.current;
    if (!s) {
      $('record-counts').textContent = '';
      return;
    }
    const t = s.totals,
      now = s.endedAt ?? Date.now();
    $('record-counts').textContent = [
      new Date(s.startedAt).toISOString(),
      Math.floor((now - s.startedAt) / 1000) +
        ' s elapsed · ' +
        (s.deadline === null ? 'unlimited' : Math.max(0, Math.ceil((s.deadline - now) / 1000)) + ' s remaining'),
      (t.attempt || 0) + ' attempts · ' + (t.api || 0) + ' API results',
      (t.receiptProofs || 0) + ' receipt proofs · ' + (t.acknowledged || 0) + ' acknowledged',
      (t.failed || 0) +
        ' failed · ' +
        (t.rejection || 0) +
        ' rejected · ' +
        (t.uncertain || 0) +
        ' uncertain',
      s.count + ' events · ' + s.gaps + ' gaps',
    ].join('\n');
  }
  function paint(result) {
    if (!result?.reports) return;
    value = result;
    $('more-reports').hidden = !after && !value.next;
    $('more-reports').textContent = value.next ? 'Next reports' : 'First reports';
    const s = value.current,
      active = s?.state === 'Recording',
      settling = s?.state === 'Finalizing';
    $('record-state').textContent = value.failure
      ? 'Incomplete/Error'
      : (s?.state ?? 'Ready to record') + (s?.gaps ? ' · gaps' : '');
    $('session-fields').disabled = active || settling;
    if (s && (active || settling)) {
      for (const radio of document.querySelectorAll('[name=mode]')) radio.checked = radio.value === s.mode;
    }
    $('start-recording').disabled = active || settling;
    $('stop-recording').disabled = !active;
    const old = menu.value;
    menu.replaceChildren(
      ...[...value.reports]
        .reverse()
        .map(
          (r) => new Option((r.name || new Date(r.startedAt).toISOString()) + ' · ' + r.state, r.sessionId),
        ),
    );
    if (value.reports.some((r) => r.sessionId === old)) menu.value = old;
    $('export-json').disabled = $('export-jsonl').disabled = !menu.value;
    menu.onchange = () => {
      $('forget-report').disabled = !selected()?.endedAt;
    };
    menu.onchange();
    counts();
    clearTimeout(timer);
    if (enabled && (active || settling)) {
      const until = active ? s.deadline : s.finalizeBy === undefined ? s.cutoff + 15000 : s.finalizeBy;
      if (until === null) return;
      timer = setTimeout(refresh, Math.min(2147483000, Math.max(50, until - Date.now() + 10)));
    }
  }
  let after;
  $('more-reports').onclick = () => {
    after = value?.next;
    refresh();
  };
  function refresh() {
    if (enabled) call('status', { after }).then(paint).catch(error);
  }
  setInterval(() => {
    if (enabled && value?.current && !value.current.endedAt) counts();
  }, 1000);
  chrome.runtime.onMessage?.addListener((message) => {
    if (message?.event === 'redown-navigation') void navigate().catch(() => {});
    if (message?.event === 'redown-reports' && enabled && !refreshTimer) {
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        refresh();
      }, 300);
    }
  });
  async function change(action, options) {
    $('record-error').textContent = '';
    if (action === 'start') menu.value = '';
    paint(await call(action, options));
  }
  $('start-recording').onclick = () => {
    const input = $('session-hours');
    if (input.validity.badInput || !input.checkValidity()) return error(Error('DURATION_INVALID'));
    void change('start', {
      name: $('session-name').value.trim(),
      hours: input.value === '' ? 'unlimited' : input.valueAsNumber,
      mode: document.querySelector('[name=mode]:checked').value,
    }).catch(error);
  };
  $('stop-recording').onclick = () => change('stop').catch(error);
  $('forget-report').onclick = () => {
    if (confirm('Forget only this report permanently? Acquired files stay in place.'))
      void change('forget', { sessionId: menu.value, confirmed: true }).catch(error);
  };
  for (const format of ['json', 'jsonl'])
    $('export-' + format).onclick = async () => {
      try {
        const id = menu.value;
        const name = 'redown-session-' + id + '-' + Date.now() + '.' + format;
        const stream = selected()?.mode === 'UNCAPPED' || Boolean(selected()?.effective);
        if (stream && !window.showSaveFilePicker) throw Error('STREAM_UNAVAILABLE');
        const file = stream ? await window.showSaveFilePicker({ suggestedName: name }) : null;
        const session = (await call('status', { select: id })).reports.find((r) => r.sessionId === id);
        if (!session) throw Error('REPORT_MISSING');
        await withReportLock(id, 'shared', async () => {
          if (file) await exportReport(session, format, indexedDB, await file.createWritable());
          else {
            const link = document.createElement('a');
            link.download = name;
            link.href = URL.createObjectURL(await exportReport(session, format));
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
          }
        });
        $('record-error').textContent =
          (stream ? 'Saved' : 'Export requested') + ' · ' + new Date().toISOString();
      } catch (e) {
        if (e.name !== 'AbortError') error(e);
      }
    };
  return {
    show(on) {
      $('recordings').hidden = !on;
      if (enabled !== on) {
        enabled = on;
        refresh();
      }
    },
    render(stage) {
      if (enabled) call('render', { stage }).catch(() => {});
    },
    async confirmOff() {
      try {
        if ((await call('status'))?.current?.state === 'Recording') {
          if (!confirm('Stop recording and finalize this session?')) return false;
          await change('stop');
        }
        return true;
      } catch (e) {
        error(e);
        return false;
      }
    },
  };
}

export function consoleControls($, call) {
  const pop = $('pop-console'), windowButton = $('console-window');
  const labels = { closed: 'Open', minimized: 'Restore', restored: 'Minimize' };
  let pending;
  async function consoleAction(action) {
    // A visible shelf can be polling when the user clicks. A command
    // supersedes that poll, whose late result must never relabel the button.
    if (pending && (pending.action !== 'state' || action === 'state')) return;
    const request = pending = { action };
    if (action !== 'state') pop.disabled = windowButton.disabled = true;
    try {
      const height = Math.min(320, screen.availHeight);
      const state = await call('console.' + action, {
        left: screen.availLeft, top: screen.availTop + screen.availHeight - height,
        width: Math.min(520, screen.availWidth), height,
      });
      if (pending !== request) return;
      if (!labels[state]) throw Error('CONSOLE_UNKNOWN');
      windowButton.textContent = labels[state] + ' Console';
      windowButton.dataset.action = labels[state].toLowerCase();
      if (action !== 'state') $('console-error').textContent = '';
    } catch (error) {
      if (pending !== request) return;
      $('console-error').textContent = 'Console unavailable · ' + error.message;
    } finally {
      if (pending === request) {
        pending = null;
        pop.disabled = windowButton.disabled = false;
      }
    }
  }
  return consoleAction;
}
