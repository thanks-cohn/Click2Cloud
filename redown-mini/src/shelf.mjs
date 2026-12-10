const $ = id => document.getElementById(id);
const choice = $('kind');
const editor = $('manifest');
const notice = $('notice');
let view;
let busy = false;

const messages = {
  PROVIDER_UNSUPPORTED: 'The document includes a provider this build cannot configure.',
  MENU_SCOPE_UNSUPPORTED: 'The document includes routes or preferences this build cannot apply.',
  CONFIG_REVISION_CHANGED: 'Configuration changed. Refresh and preview again.',
  PREVIEW_UNAVAILABLE: 'The preview expired or was replaced. Preview again.',
  SCREENSHOT_CARD_LIMIT_EXCEEDED: 'Active rules exceed the limit for at least one screenshot binding.',
  MANIFEST_INVALID: 'Check the document against the selected format.',
  MANIFEST_SIZE: 'Choose a JSON document no larger than 2 MiB.',
  MANIFEST_VERSION_UNSUPPORTED: 'This build accepts manifest version 1.'
};

async function request(action, fields = {}) {
  const response = await chrome.runtime.sendMessage({ action, ...fields });
  if (!response?.ok) throw Error(response?.code || 'SHELF_UNAVAILABLE');
  return response.value;
}

function renderConfig() {
  if (!view) return;
  const config = view.config[choice.value];
  $('config-status').textContent = choice.value === 'screenshot' && config.revision === 0
    ? 'Fresh setup uses an implicit Local screenshot rule.' : `Configuration revision ${config.revision}`;
  $('draft').hidden = !config.preview;
  if (config.preview) {
    $('draft-result').textContent = JSON.stringify(config.preview.value, null, 2);
    $('draft-revision').textContent = `Applies to revision ${config.preview.revision}.`;
  }
  $('undo').hidden = !config.undo;
}

function renderOperations() {
  const activity = $('activity');
  activity.replaceChildren();
  $('empty').hidden = view.operations.length > 0;
  for (const row of view.operations) {
    const item = document.createElement('li');
    const label = document.createElement('strong');
    label.textContent = `${row.kind === 'screenshot' ? 'Screenshot' : 'Right-click save'} · ${row.state === 'complete' ? 'Browser complete' : row.state}`;
    item.append(label);
    const time = document.createElement('time');
    time.dateTime = new Date(row.started).toISOString();
    time.textContent = new Date(row.started).toLocaleString();
    item.append(time);
    if (row.code) item.append(row.code);
    for (const output of row.outputs) {
      const effect = document.createElement('div');
      effect.textContent = `${output.state} · ${output.filename}${output.code ? ' · ' + output.code : ''}`;
      effect.dataset.operationId = row.id;
      effect.dataset.outputId = output.id;
      item.append(effect);
    }
    activity.append(item);
  }
}

async function refresh() {
  view = await request('status');
  $('version').textContent = view.version;
  $('menu-status').textContent = view.menuReady ? 'Browser acknowledged' : 'Unavailable';
  view.assignments.forEach(({ shortcut }, index) => {
    $('binding-' + (index + 1)).textContent = shortcut || 'Unassigned';
  });
  renderConfig();
  renderOperations();
}

function button(id, run) {
  $(id).addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    $(id).disabled = true;
    choice.disabled = true;
    editor.readOnly = true;
    notice.textContent = '';
    try {
      await run(choice.value);
    } catch (error) {
      notice.textContent = messages[error.message] ?? error.message;
    } finally {
      busy = false;
      $(id).disabled = false;
      choice.disabled = false;
      editor.readOnly = false;
    }
  });
}

choice.addEventListener('change', renderConfig);
button('refresh', refresh);
button('shortcuts', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));
button('edit', async kind => {
  const { text } = await request('export', { kind });
  editor.value = text;
  editor.focus();
});
button('save', async kind => {
  const { text } = await request('export', { kind });
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `redown-mini-${kind}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
button('preview', async kind => {
  await request('preview', { kind, text: editor.value });
  await refresh();
  $('commit').focus();
});
for (const action of ['commit', 'discard', 'undo']) {
  button(action, async kind => {
    const row = view.config[kind];
    const result = await request(action, {
      kind, target: action === 'undo' ? row.undo : row.preview?.id, revision: row.revision
    });
    await refresh();
    notice.textContent = result.menuReady === false ? 'Configuration applied. Browser menu acknowledgment is pending.'
      : { commit: 'Configuration applied.', discard: 'Preview discarded.', undo: 'Prior configuration restored.' }[action];
    $('preview').focus();
  });
}

let timer;
chrome.storage.onChanged.addListener(changes => {
  if (!changes['redown-mini.operations.v1'] || busy) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!busy) refresh().catch(error => { notice.textContent = error.message; });
  }, 150);
});
refresh().catch(error => { notice.textContent = error.message; });
