import { apiVersion, commandRequest } from './api.mjs';
import { manifestLimit } from './contract.mjs';

const $ = id => document.getElementById(id);
const panels = [...document.querySelectorAll('.manifest')];
const notice = $('notice');
const errors = {
  CONFIG_REVISION_CHANGED: 'Configuration changed. Upload or preview the file again.',
  PREVIEW_UNAVAILABLE: 'The preview expired or was replaced. Upload or preview it again.',
  PREVIEW_ALREADY_STAGED: 'Apply or discard the existing preview in Settings first.',
  MANIFEST_SIZE: 'Choose a JSON document no larger than 2 MiB.',
  MANIFEST_INVALID: 'Check the selected Manifest format and field.',
  MANIFEST_ACTIVATION_UNAVAILABLE: 'The staged Manifest contains an unavailable capability.',
  GOOGLE_REGISTRATION_REQUIRED: 'This experimental build has no registered Google Drive client.',
  GOOGLE_PROFILE_RESET_UNCONFIRMED: 'Chrome could not clear prior Google access. Restart Chrome and try Connect again.',
  GOOGLE_AUTH_REQUIRED: 'Reconnect Google Drive to continue.',
  SAVE_QUEUE_FULL: 'The save queue is full. Retry after pending saves finish.',
  DOWNLOAD_DISK_FULL: 'The download stopped because the destination disk is full.',
  DOWNLOAD_CANCELLED: 'The download was cancelled in Chrome.',
  SCREENSHOT_PAGE_UNSUPPORTED: 'Use the shortcut on the active web page in the focused Chrome window.',
  SCREENSHOT_DOCUMENT_CHANGED: 'The active document changed or Chrome could not verify it. Return to the page and try again.',
  SCREENSHOT_ACCESS_UNAVAILABLE: 'Chrome did not grant access to this page. Try the assigned shortcut on an ordinary web page.',
  CAPTURE_UNAVAILABLE: 'Chrome declined the capture. Use an ordinary web page and try the shortcut again.',
  SCREENSHOT_NO_MATCHING_RULES: 'No Screenshot rule matches this page and binding. Review the active Manifest in Settings.',
  SCREENSHOT_DESTINATION_DISABLED: 'Enable the Local ReDown Folder or apply a Manifest with an enabled destination.',
  SCREENSHOT_DESTINATION_UNAVAILABLE: 'No matching Screenshot destination can accept this save. Check your Manifest and provider connection.',
  GOOGLE_DESTINATION_UNAVAILABLE: 'This Drive destination is unavailable for the authorized account.',
  SOURCE_UNSUPPORTED: 'Choose an HTTP or HTTPS file in the current frame.',
  DOWNLOAD_URL_UNAVAILABLE: 'Chrome did not expose source evidence. Check the saved file in Chrome Downloads.',
  DOWNLOAD_ITEM_UNAVAILABLE: 'Chrome did not return the download item. Check Chrome Downloads.'
};

let state;
let busy = false;
async function request(operation, params = {}, console = false) {
  const message = { version: apiVersion, operation, params };
  const response = await chrome.runtime.sendMessage(console ? { surface: 'console', request: message } : message);
  if (!response?.ok || response.version !== apiVersion) throw Object.assign(
    Error(response?.code || 'SHELF_UNAVAILABLE'), { field: response?.field }
  );
  return response.value;
}

function explain(error) {
  return (errors[error.message] ?? error.message) + (error.field ? ' ' + error.field : '');
}

function renderManifests() {
  for (const panel of panels) {
    const kind = panel.dataset.kind;
    const { revision, preview, undo, activeRules } = state.config[kind];
    const assigned = state.assignments.map(item => item.shortcut).filter(Boolean);
    const haveDestinations = state.positions.some(row => row.enabled && row.ready);
    const host = kind === 'menu' ? state.menuReady ? 'Ready · Chrome acknowledged' :
      haveDestinations ? 'Awaiting Chrome menu acknowledgment' : 'No enabled destinations are ready'
      : !assigned.length ? 'Assign a Chrome shortcut'
        : revision > 0 && !activeRules ? 'No active Screenshot rules' : 'Assigned · ' + assigned.join(' or ');
    $(kind + '-status').textContent = host + (revision ? ' · revision ' + revision : '');
    const draft = panel.querySelector('.draft');
    draft.hidden = !preview;
    if (preview) {
      const expired = preview.expires < Date.now();
      const description = expired ? 'Preview expired. Choose the file again.'
        : preview.ready && !preview.unavailable.length ? 'Ready to apply to revision ' + preview.revision + '.'
          : (preview.ready ? 'Available settings can be applied. Inactive here: ' : 'Staged for export. Unavailable here: ') + preview.unavailable.slice(0, 4).join(', ') +
            (preview.unavailable.length > 4 ? ' and ' + (preview.unavailable.length - 4) + ' more.' : '.');
      panel.querySelector('.preview-status').textContent = description +
        (preview.inactive.length ? ' Inactive preferences are preserved in export.' : '');
      panel.querySelector('[data-action="apply"]').hidden = !preview.ready || expired;
      panel.querySelector('[data-action="apply"]').textContent = preview.unavailable.length ? 'Apply available settings' : 'Apply preview';
    }
    const targets = panel.querySelector('.preview-targets');
    if (targets) {
      const rows = preview?.targets ?? [];
      targets.replaceChildren(...rows.map(row => {
        const item = document.createElement('li');
        item.textContent = row.label + (row.ready ? ' · when a rule matches' : ' · unavailable here');
        return item;
      }));
      targets.hidden = !rows.length;
    }
    panel.querySelector('.undo').hidden = !undo;
  }
}

function renderActivity() {
  const list = $('activity');
  list.replaceChildren();
  $('empty').hidden = state.operations.length > 0;
  for (const row of state.operations.slice(0, 10)) {
    const item = document.createElement('li');
    item.dataset.operationId = row.id;
    const title = document.createElement('strong');
    title.textContent = (row.kind === 'screenshot' ? 'Screenshot' : 'Right-click save') + ' · ' +
      row.state;
    item.append(title);
    const time = document.createElement('time');
    time.textContent = new Date(row.started).toLocaleString();
    item.append(time);
    if (row.code) item.append(errors[row.code] ?? row.code);
    for (const output of row.outputs) {
      const line = document.createElement('div');
      line.dataset.outputId = output.id;
      const evidence = {
        'browser-source-digest': 'Browser complete · full source metadata',
        'browser-source-truncated-prefix': 'Browser complete · retained source prefix',
        'provider-checksum': 'Drive complete · provider checksum',
        'provider-content-readback': 'Drive complete · content readback'
      };
      line.textContent = (output.actualBasename ?? output.filename) + ' · ' + (output.code ? errors[output.code] ?? output.code :
        output.state === 'complete' ? evidence[output.evidence] ?? 'Browser complete' : output.state);
      item.append(line);
    }
    list.append(item);
  }
}

function renderProviders() {
  const connected = state.google.state === 'connected';
  $('drive-card').classList.toggle('disconnected', !connected);
  $('drive-state').classList.toggle('ready', connected);
  $('drive-state').textContent = connected ? 'Connected' : 'Not connected';
  $('connect').textContent = connected ? 'Log out' : 'Connect';
  $('drive-note').textContent = state.google.state === 'unregistered'
    ? 'Google Drive requires a registered client. Local is ready.' : connected ?
      'Limited to files authorized for ReDown.' : 'Connect Google Drive to enable cloud saving.';
  $('prepare-folder').hidden = !connected || state.google.folderReady;
  $('providers-status').textContent = state.positions.some(row => row.enabled && row.ready) ? '' : 'No save destinations are ready.';
  for (const input of document.querySelectorAll('[data-provider]')) {
    const row = state.positions.find(entry => entry.provider === input.dataset.provider && entry.id === input.dataset.id);
    input.checked = row?.enabled === true;
  }
}

function clearConsole() {
  $('console').open = false;
  $('command').value = '';
  $('command-result').textContent = '';
  $('command-result').hidden = true;
}

async function refresh() {
  state = await request('status');
  $('version').textContent = state.version;
  renderManifests();
  renderActivity();
  renderProviders();
  $('debug-mode').checked = state.debug;
  $('advanced-tools').hidden = !state.debug;
  if (!state.debug) clearConsole();
  $('assignments').textContent = state.assignments.map((row, index) =>
    'Binding ' + (index + 1) + ' · ' + (row.shortcut || 'Unassigned')).join('  |  ') +
    (state.assignments.some(row => !row.shortcut) ? '. Assign any missing binding you want to use in Chrome.' : '');
  const rejected = state.capacity?.rejected ?? 0;
  $('capacity').textContent = rejected ? rejected + ' saves were declined during this worker session. Retry when space is available.' : '';
}

async function perform(work) {
  if (busy) return;
  busy = true;
  try {
    notice.textContent = '';
    await work();
  } catch (error) {
    notice.textContent = explain(error);
  } finally {
    busy = false;
  }
}

function downloadManifest(kind, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'redown-' + kind + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

for (const panel of panels) {
  const kind = panel.dataset.kind;
  const input = $(kind + '-file');
  const picker = panel.querySelector('[data-picker]');
  picker.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    $(kind + '-selected').textContent = file.name;
    void perform(async () => {
      if (file.size > manifestLimit) throw Error('MANIFEST_SIZE');
      let text;
      try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer()); }
      catch { throw Error('MANIFEST_INVALID'); }
      const preview = await request('manifest.preview', { kind, text });
      await refresh();
      panel.querySelector('[data-action="' + (preview.ready ? 'apply' : 'discard') + '"]').focus();
    });
  });
  for (const button of panel.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => void perform(async () => {
      const action = button.dataset.action;
      if (action === 'export' || action === 'export-staged') {
        const result = await request('manifest.export', { kind, view: action === 'export' ? 'active' : 'staged' });
        downloadManifest(kind, result.text);
        return;
      }
      const row = state.config[kind];
      const target = action === 'undo' ? row.undo : row.preview?.id;
      if (!target) return;
      const receipt = await request('manifest.' + action, { kind, target, revision: row.revision,
        ...(action === 'apply' && row.preview?.unavailable.length && { allowPartial: true }),
        ...(action === 'discard' ? {} : { confirmed: true }) });
      await refresh();
      notice.textContent = receipt.menuReady === false ? 'Configuration saved. Chrome menu acknowledgment is pending.'
        : receipt.unchanged ? 'Manifest already active.' : { apply: 'Manifest applied.', undo: 'Previous configuration restored.',
          discard: 'Preview discarded.' }[action];
      picker.focus();
    }));
  }
}

$('shortcuts').addEventListener('click', () => void perform(() => request('shortcuts.open', { confirmed: true })));
$('refresh').addEventListener('click', () => void perform(async () => {
  await request('operations.reconcile');
  try { await request('menu.reconcile'); } finally { await refresh(); }
}));

$('command-form').addEventListener('submit', event => {
  event.preventDefault();
  void perform(async () => {
    const target = $('command-result');
    target.hidden = true;
    const command = commandRequest($('command').value);
    $('command').value = '';
    const result = await request(command.operation, command.params, true);
    if (state?.debug && $('debug-mode').checked) {
      const output = command.operation === 'help'
        ? result.map(entry => entry.id + ' ' + JSON.stringify(entry.inputSchema.properties)).join('\n')
        : JSON.stringify(result, null, 2);
      target.textContent = output.length <= 32768 ? output : output.slice(0, 32768) + '\nOutput limit reached.';
      target.hidden = false;
    }
  });
});

$('debug-mode').addEventListener('change', event => {
  const enabled = event.target.checked;
  if (!enabled) { $('advanced-tools').hidden = true; clearConsole(); }
  request('debug.set', { enabled, confirmed: true }).then(refresh).catch(error => { notice.textContent = explain(error); });
});

for (const input of document.querySelectorAll('[data-provider]')) input.addEventListener('change', () => {
  if (!state || busy) { if (state) renderProviders(); return; }
  void perform(async () => {
    try {
      const result = await request('destinations.set', { provider: input.dataset.provider, id: input.dataset.id,
        revision: state.config.menu.revision, enabled: input.checked, confirmed: true });
      if (result.menuReady === false) notice.textContent = 'Destination saved. Chrome menu acknowledgment is pending.';
    } finally { await refresh(); }
  });
});

for (const [id, operation] of [['connect', () => state?.google.state === 'connected' ? 'google.disconnect' : 'google.connect'],
  ['prepare-folder', () => 'google.folder']]) {
  const button = $(id);
  button.addEventListener('click', async () => {
    button.disabled = true;
    notice.textContent = '';
    try { await request(operation(), { confirmed: true }); }
    catch (error) { notice.textContent = explain(error); }
    finally { button.disabled = false; await refresh().catch(() => {}); }
  });
}

const tabs = [...document.querySelectorAll('[role=tab]')];
function select(active) {
  for (const tab of tabs) {
    const selected = tab === active;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !selected;
  }
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', event => {
    const indices = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(indices, event.key)) return;
    event.preventDefault();
    const next = tabs[indices[event.key]];
    select(next);
    next.focus();
  });
});

const fine = matchMedia('(hover:hover) and (pointer:fine)');
for (const card of document.querySelectorAll('.provider')) {
  const toggle = card.querySelector('.expand');
  const details = $(toggle.getAttribute('aria-controls'));
  let hovering = false, pinned = false, suppressed = false, timer;
  function paint() {
    const focus = card.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    const expanded = !suppressed && (pinned || hovering || focus || details.contains(document.activeElement));
    card.classList.toggle('expanded', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    details.setAttribute('aria-hidden', String(!expanded));
    details.inert = !expanded;
  }
  function intent(work, delay) { clearTimeout(timer); timer = setTimeout(work, delay); }
  card.addEventListener('pointerenter', event => {
    if (fine.matches && event.pointerType !== 'touch') intent(() => { hovering = true; suppressed = false; paint(); }, 75);
  });
  card.addEventListener('pointerleave', () => intent(() => { hovering = false; paint(); }, 120));
  card.addEventListener('focusin', () => { suppressed = false; paint(); });
  card.addEventListener('focusout', event => {
    if (!card.contains(event.relatedTarget)) { pinned = false; suppressed = false; queueMicrotask(paint); }
  });
  toggle.addEventListener('click', () => {
    clearTimeout(timer);
    pinned = toggle.getAttribute('aria-expanded') !== 'true' || (hovering && !pinned);
    suppressed = !pinned;
    paint();
  });
  card.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    clearTimeout(timer);
    toggle.focus(); pinned = false; suppressed = true; paint();
  });
}

let timer;
function refreshSoon() {
  clearTimeout(timer);
  timer = setTimeout(() => { if (!busy) refresh().catch(error => { notice.textContent = explain(error); }); }, 150);
}
window.addEventListener('focus', refreshSoon);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSoon(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes['redown-mini.operations.v1'] || changes['redown-mini.config.v1'])) refreshSoon();
});

void perform(async () => {
  await refresh();
  if (!state.menuReady) {
    await request('menu.reconcile');
    await refresh();
  }
});
