import { apiVersion, commandRequest } from './api.mjs';
import { manifestLimit } from './contract.mjs';

const $ = id => document.getElementById(id);
const panels = [...document.querySelectorAll('.manifest')];
const notice = $('notice');
const errors = {
  CONFIG_REVISION_CHANGED: 'Configuration changed. Upload or preview the file again.',
  PREVIEW_UNAVAILABLE: 'The preview expired or was replaced. Upload or preview it again.',
  PREVIEW_ALREADY_STAGED: 'Apply or discard the existing Screenshot preview before editing settings.',
  MANIFEST_SIZE: 'Choose a JSON document no larger than 2 MiB.',
  MANIFEST_INVALID: 'Check the selected Manifest format and field.',
  MANIFEST_VALIDATION_UNAVAILABLE: 'This version cannot validate the listed portable preference.',
  MANIFEST_ACTIVATION_UNAVAILABLE: 'The staged Manifest contains an unavailable capability.',
  SOURCE_UNSUPPORTED: 'Choose an HTTP or HTTPS file in the current frame.',
  DOWNLOAD_URL_UNAVAILABLE: 'Chrome did not expose source evidence. Check the saved file in Chrome Downloads.',
  DOWNLOAD_ITEM_UNAVAILABLE: 'Chrome did not return the download item. Check Chrome Downloads.'
};

let state;
let busy = false;
let exportResult;

async function request(operation, params = {}) {
  const response = await chrome.runtime.sendMessage({ version: apiVersion, operation, params });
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
    const host = kind === 'menu' ? state.menuReady ? 'Ready · Chrome acknowledged' : 'Awaiting Chrome menu acknowledgment'
      : !assigned.length ? 'Assign a Chrome shortcut'
        : revision > 0 && !activeRules ? 'No active Screenshot rules' : 'Ready · ' + assigned.join(' or ');
    $(kind + '-status').textContent = host + (revision ? ' · revision ' + revision : '');
    const draft = panel.querySelector('.draft');
    draft.hidden = !preview;
    if (preview) {
      const expired = preview.expires < Date.now();
      const description = expired ? 'Preview expired. Choose the file again.'
        : preview.ready ? 'Ready to apply to revision ' + preview.revision + '.'
          : 'Staged for export. Unavailable here: ' + preview.unavailable.slice(0, 4).join(', ') +
            (preview.unavailable.length > 4 ? ' and ' + (preview.unavailable.length - 4) + ' more.' : '.');
      panel.querySelector('.preview-status').textContent = description +
        (preview.inactive.length ? ' Inactive preferences are preserved in export.' : '');
      panel.querySelector('[data-action="apply"]').hidden = !preview.ready || expired;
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
      (row.state === 'complete' ? 'Browser complete' : row.state);
    item.append(title);
    const time = document.createElement('time');
    time.textContent = new Date(row.started).toLocaleString();
    item.append(time);
    if (row.code) item.append(errors[row.code] ?? row.code);
    for (const output of row.outputs) {
      const line = document.createElement('div');
      line.dataset.outputId = output.id;
      line.textContent = (output.actualBasename ?? output.filename) + ' · ' +
        (output.code ? errors[output.code] ?? output.code : output.state);
      item.append(line);
    }
    list.append(item);
  }
}

async function refresh() {
  state = await request('status');
  $('version').textContent = state.version;
  renderManifests();
  renderActivity();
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

for (const panel of panels) {
  const kind = panel.dataset.kind;
  const input = $(kind + '-file');
  input.addEventListener('change', () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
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
      const row = state.config[kind];
      const target = action === 'undo' ? row.undo : row.preview?.id;
      if (!target) return;
      const receipt = await request('manifest.' + action, { kind, target, revision: row.revision,
        ...(action === 'discard' ? {} : { confirmed: true }) });
      await refresh();
      notice.textContent = receipt.menuReady === false ? 'Configuration saved. Chrome menu acknowledgment is pending.'
        : receipt.unchanged ? 'Manifest already active.' : { apply: 'Manifest applied.', undo: 'Previous configuration restored.',
          discard: 'Preview discarded.' }[action];
      input.focus();
    }));
  }
}

$('shortcuts').addEventListener('click', () => void perform(() => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })));
$('refresh').addEventListener('click', () => void perform(async () => {
  await request('operations.reconcile');
  try { await request('menu.reconcile'); } finally { await refresh(); }
}));

$('command-form').addEventListener('submit', event => {
  event.preventDefault();
  void perform(async () => {
    const target = $('command-result');
    target.hidden = true;
    $('download-export').hidden = true;
    exportResult = null;
    const command = commandRequest($('command').value);
    $('command').value = '';
    const result = await request(command.operation, command.params);
    if (command.operation === 'manifest.export') {
      exportResult = { text: result.text, kind: command.params.kind };
      $('download-export').hidden = false;
      target.textContent = 'Manifest ready to download.';
    } else {
      const output = command.operation === 'help'
        ? result.map(entry => entry.id + ' ' + JSON.stringify(entry.inputSchema.properties)).join('\n')
        : JSON.stringify(result, null, 2);
      target.textContent = output.length <= 32768 ? output : output.slice(0, 32768) + '\nOutput limit reached.';
    }
    target.hidden = false;
    await refresh();
  });
});

$('download-export').addEventListener('click', () => {
  if (!exportResult) return;
  const url = URL.createObjectURL(new Blob([exportResult.text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'redown-mini-' + exportResult.kind + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

let timer;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !(changes['redown-mini.operations.v1'] || changes['redown-mini.config.v1'])) return;
  clearTimeout(timer);
  timer = setTimeout(() => { if (!busy) refresh().catch(error => { notice.textContent = explain(error); }); }, 150);
});

void perform(async () => {
  await refresh();
  if (!state.menuReady) {
    await request('menu.reconcile');
    await refresh();
  }
});
