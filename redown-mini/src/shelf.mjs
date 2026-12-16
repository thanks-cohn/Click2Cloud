import { createLabGate, stateKey as labStateKey } from './licensing-lab-gate.mjs';
import { disclosures } from './disclosures.mjs';
import { mountRates } from './rate-ui.mjs';
import { mountReports } from './reports.mjs';
import { presenter } from './notifications.mjs';
import { apiVersion, commandRequest } from './api.mjs';
import { manifestLimit } from './contract.mjs';

const $ = id => document.getElementById(id);
const expand = disclosures(document, chrome.storage);
const panels = [...document.querySelectorAll('.manifest')];
const notice = $('notice');
const { notify, dismiss } = presenter(row => {
  notice.dataset.severity = row.severity;
  notice.dataset.id = row.id;
  $('notice-text').textContent = row.message;
  notice.hidden = false;
}, () => { notice.hidden = true; });
$('dismiss').addEventListener('click', dismiss);
document.addEventListener('keydown', event => { if (event.key === 'Escape') dismiss(); });
function report(type, result = {}, started) {
  notify({ type, folderError: Boolean(result.folderError), menuReady: result.menuReady,
    unchanged: result.unchanged, omitted: Boolean(result.omitted?.length) }, started);
}

const errors = {
  CONFIG_REVISION_CHANGED: 'Configuration changed. Upload or preview the file again.',
  PREVIEW_UNAVAILABLE: 'The preview expired or was replaced. Upload or preview it again.',
  PREVIEW_ALREADY_STAGED: 'Apply or discard the existing preview in Settings first.',
  MANIFEST_SIZE: 'Choose a JSON document no larger than 2 MiB.',
  MANIFEST_INVALID: 'Check the selected Manifest format and field.',
  MANIFEST_ACTIVATION_UNAVAILABLE: 'The staged Manifest contains an unavailable capability.',
  DROPBOX_LOGIN_TIMEOUT: 'Sign-in timed out. Close the old sign-in window before retrying.',
  DROPBOX_CALLBACK_INVALID: 'Invalid Dropbox response. Close other sign-in windows and reconnect.',
  DROPBOX_TOKEN_REJECTED: 'Dropbox did not grant offline access. Review app access and reconnect.',
  DROPBOX_CANCELLED: 'Sign-in cancelled. Connect again when ready.',
  DROPBOX_RECONNECT: 'Connect the original Dropbox account again.',
  DROPBOX_SCOPE_REQUIRED: 'Enable account, file metadata and write permissions for the Dropbox app and reconnect.',
  DROPBOX_WINDOW_FAILED: 'Chrome could not complete sign-in. Check the network and registered Dropbox redirect.',
  DROPBOX_CONFIG_REQUIRED: 'Check the Dropbox app registration and extension ID.',
  DROPBOX_AUTH_CHANGED: 'Account or home changed. Reconnect the original account or forget the old session first.',
  DROPBOX_NETWORK: 'Dropbox is unreachable. Check the connection.',
  DROPBOX_ROOT_UNAVAILABLE: 'Cannot verify Dropbox home. Check metadata permission.',
  DROPBOX_STORAGE_FULL: 'Dropbox is full. Free space before a new save.',
  ONEDRIVE_LOGIN_TIMEOUT: 'Sign-in timed out. Close the old sign-in window before retrying.',
  ONEDRIVE_CALLBACK_INVALID: 'Invalid OneDrive response. Close other sign-in windows and reconnect.',
  ONEDRIVE_TOKEN_REJECTED: 'OneDrive did not grant offline access. Review app access and reconnect.',
  ONEDRIVE_CANCELLED: 'Sign-in cancelled. Connect again when ready.',
  ONEDRIVE_RECONNECT: 'Connect the original OneDrive account again.',
  ONEDRIVE_SCOPE_REQUIRED: 'Allow Files.ReadWrite and User.Read at Microsoft and reconnect.',
  ONEDRIVE_WINDOW_FAILED: 'Chrome could not complete sign-in. Check the network and registered OneDrive redirect.',
  ONEDRIVE_CONFIG_REQUIRED: 'Check the Microsoft public client, redirect platform and https://ajppphdiamdobknpamcheohmdbdbeoal.chromiumapp.org/onedrive',
  ONEDRIVE_AUTH_CHANGED: 'Account, drive or root changed. Reconnect the original account or forget the old session first.',
  ONEDRIVE_TOKEN_EXPIRED: 'OneDrive rejected the session. Reconnect the same account.',
  ONEDRIVE_ENDPOINT_INVALID: 'Microsoft returned an unsupported transfer address. Check the file in OneDrive.',
  ONEDRIVE_PROOF_UNCERTAIN: 'OneDrive metadata changed or is incomplete. Check the file and refresh History.',
  ONEDRIVE_RECEIPT_UNCERTAIN: 'The final receipt is incomplete. Check OneDrive and refresh History before saving again.',
  ONEDRIVE_BYTES_MISMATCH: 'The OneDrive bytes differ. Inspect the saved file and refresh History.',
  ONEDRIVE_READBACK_UNAVAILABLE: 'Could not read the saved bytes. Check OneDrive and refresh History.',
  ONEDRIVE_SESSION_EXPIRED: 'Upload session expired. Inspect OneDrive and refresh History.',
  ONEDRIVE_RANGE_UNCERTAIN: 'OneDrive did not acknowledge the expected upload range.',
  ONEDRIVE_DESTINATION_UNAVAILABLE: 'Check the connected OneDrive account and selected destination.',
  ONEDRIVE_STORAGE_FAILED: 'Chrome could not confirm local session storage. Check the profile and reconnect.',
  PROVIDER_PERMISSION: 'Check the selected account and its permission to access this location.',
  ONEDRIVE_NETWORK: 'OneDrive is unreachable. Check the connection.',
  ONEDRIVE_ROOT_UNAVAILABLE: 'Cannot verify your OneDrive root. Check file permissions.',
  ONEDRIVE_STORAGE_FULL: 'OneDrive is full. Free space before a new save.',
  PROVIDER_RATE_LIMIT: 'The provider is throttling requests. Wait and review History.',
  REDOWN_FOLDER_UNVERIFIED: 'Check that /redown is a writable folder in the selected account.',
  GOOGLE_ABOUT_NOT_FOUND: 'Drive account lookup returned 404. Check the signed-in Chrome profile and Drive availability.',
  GOOGLE_OBJECT_NOT_FOUND: 'Drive could not find the requested file or folder. Check History and retry folder setup.',
  GOOGLE_ACTOR_UNVERIFIED: 'Drive did not identify the account. Check Chrome sign-in and reconnect.',
  GOOGLE_REGISTRATION_REQUIRED: 'This experimental build has no registered Google Drive client.',
  GOOGLE_CHROME_SIGN_IN: 'Sign in to the intended Chrome profile, then select Connect.',
  GOOGLE_CLIENT_REJECTED: 'Chrome rejected the OAuth client. Check the installed ReDown extension ID.',
  GOOGLE_CONSENT_CANCELLED: 'Google sign-in was cancelled. Select Connect to try again.',
  GOOGLE_AUTH_REQUIRED: 'Reconnect Google Drive to continue.',
  GOOGLE_AUTH_CHANGED: 'The Google account changed. Connect the intended account again.',
  GOOGLE_AUTH_TIMEOUT: 'Google sign-in timed out. Complete Chrome sign-in and retry.',
  GOOGLE_ACCESS_DENIED: 'Google denied access to this file or folder. Check its permissions.',
  GOOGLE_TOKEN_EXPIRED: 'The Google sign-in expired. Reconnect and retry a new save.',
  GOOGLE_SCOPE_REQUIRED: 'Allow Google Drive file access in Chrome to connect.',
  GOOGLE_QUEUE_FULL: 'Drive is still processing earlier screenshots. Retry the Drive save after they finish.',
  GOOGLE_QUOTA: 'Google Drive reached a storage or request limit. Check storage or try again later.',
  GOOGLE_NETWORK: 'Google Drive could not be reached. Check the connection and retry.',
  GOOGLE_PROVIDER_UNAVAILABLE: 'Google Drive is temporarily unavailable. Try again later.',
  GOOGLE_FOLDER_UNVERIFIED: 'ReDown could not verify its managed Drive folder. Check that it is in My Drive and writable.',
  GOOGLE_FOLDER_AMBIGUOUS: 'Multiple eligible folders or incomplete results. Review managed folders before retrying.',
  GOOGLE_DESTINATION_UNAVAILABLE: 'The selected Google Drive destination is unavailable. Check Providers.',
  SCREENSHOT_DESTINATION_DISABLED: 'Choose a destination in Screenshots.',
  SCREENSHOT_CAPTURE_BUSY: 'Use the shortcut again once the current capture finishes.',
  SCREENSHOT_DOCUMENT_CHANGED: 'The active page changed before capture. Use the shortcut again on the intended page.',
  SAVE_QUEUE_FULL: 'The save queue is full. Retry after pending saves finish.',
  DOWNLOAD_DISK_FULL: 'The download stopped because the destination disk is full.',
  DOWNLOAD_CANCELLED: 'The download was cancelled in Chrome.',
  SOURCE_UNSUPPORTED: 'Choose an HTTP or HTTPS file in the current frame.',
  DOWNLOAD_URL_UNAVAILABLE: 'Chrome did not expose source evidence. Check the saved file in Chrome Downloads.',
  DOWNLOAD_ITEM_UNAVAILABLE: 'Chrome did not return the download item. Check Chrome Downloads.'
};

let state;
let busy = false;
let connectionBusy = false;
let historyPage = 1;
const historyPageSize = 25; // Regular ReDown history/model.mjs
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let dotsTimer;
let pendingTimer;

function renderLoading() {
  const loading = $('loading');
  const pending = Object.values(state?.capacity?.pending ?? {}).some(Boolean) || state?.google.folderPending || state?.onedrive.folderPending || state?.onedrive.state === 'connecting' || state?.dropbox.folderPending || state?.dropbox.state === 'connecting';
  const visible = busy || connectionBusy || pending || state?.google.state === 'connecting';
  loading.hidden = !visible;
  if (!visible || reducedMotion.matches) {
    clearInterval(dotsTimer);
    dotsTimer = undefined;
    $('loading-dots').textContent = '.';
  } else if (!dotsTimer) {
    let dots = 1;
    dotsTimer = setInterval(() => { dots = dots % 3 + 1; $('loading-dots').textContent = '.'.repeat(dots); }, 340);
  }
  clearTimeout(pendingTimer);
  if (pending || state?.google.state === 'connecting') {
    pendingTimer = setTimeout(() => refresh().catch(() => {}), 500);
  }
}
reducedMotion.addEventListener('change', renderLoading);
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
    const haveDestinations = (kind === 'menu' ? state.positions : state.screenshotPositions).some(row => row.enabled && row.ready);
    const host = kind === 'menu' ? state.menuReady ? 'Ready · Chrome acknowledged' :
      haveDestinations ? 'Awaiting Chrome menu acknowledgment' : 'No enabled destinations are ready'
      : !assigned.length ? 'Assign a Chrome shortcut'
        : state.config.screenshot.providerDefaults && !haveDestinations ? 'No enabled destinations are ready'
          : !state.config.screenshot.providerDefaults ? activeRules + ' active rules · ' + assigned.join(' or ') : 'Ready · ' + assigned.join(' or ');
    const config = state.config[kind];
    const witness = kind === 'screenshot' ? 'Choices ' + config.choiceRevision :
      'Native ' + (config.topology === null ? 'pending' : config.topology.join(',') || 'empty');
    $(kind + '-status').textContent = host + ' · ' + witness + ' · revision ' + revision;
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
    panel.querySelector('.undo').hidden = !undo;
  }
}

function renderActivity() {
  const list = $('activity');
  list.replaceChildren();
  const rows = state.operations;
  const pages = Math.max(1, Math.ceil(rows.length / historyPageSize));
  historyPage = Math.min(pages, Math.max(1, historyPage));
  $('empty').hidden = rows.length > 0;
  $('history-pages').hidden = pages === 1;
  $('history-prev').disabled = historyPage === 1;
  $('history-next').disabled = historyPage === pages;
  $('history-page').textContent = 'Page ' + historyPage + ' of ' + pages;
  for (const row of rows.slice((historyPage - 1) * historyPageSize, historyPage * historyPageSize)) {
    const item = document.createElement('li');
    item.dataset.operationId = row.id;
    const title = document.createElement('strong');
    title.textContent = (row.kind === 'screenshot' ? 'Screenshot' : 'Right-click save') + ' · ' +
      row.state;
    item.append(title);
    item.setAttribute('role', 'group');
    item.setAttribute('aria-label', 'Operation ' + row.id + ' · ' + row.kind + ' · ' + row.state +
      ' · ' + row.started + ' · ' + row.outputs.length + ' · ' + (row.code || 'OK'));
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
        'provider-checksum': output.provider === 'dropbox' ? 'Dropbox complete · provider checksum' : 'Drive complete · provider checksum',
        'provider-content-readback': output.provider === 'onedrive' ? 'OneDrive complete · SHA-256 readback' : 'Drive complete · content readback'
      };
      const label = { 'onedrive-root':'OneDrive root', 'onedrive-folder':'OneDrive/redown', 'dropbox-root':'Dropbox home', 'dropbox-folder':'Dropbox/redown', general: 'Downloads', redown: 'Downloads/ReDown', 'general-cloud': 'My Drive',
        'redown-folder': 'Drive folder', legacy: 'Local' }[output.position] ?? output.provider;
      line.textContent = label + ' · ' + (output.actualBasename ?? output.filename) + ' · ' + (output.code ? errors[output.code] ?? output.code :
        output.state === 'complete' ? evidence[output.evidence] ?? 'Browser complete' : output.state);
      item.append(line);
      if (output.sha256) {
        const proof = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = 'Save evidence';
        const digest = document.createElement('code');
        digest.textContent = output.bytes + ' bytes · Source SHA-256 ' + output.sha256;
        proof.append(summary, digest);
        const identity = document.createElement('p');
        identity.setAttribute('role', 'group');
        identity.textContent = 'Output ID ' + output.id;
        identity.setAttribute('aria-label', 'Output ' + output.id + ' · ' + output.position + ' · ' + output.state +
          ' · ' + (output.actualBasename ?? output.filename.split('/').at(-1)) +
          ' · ' + output.bytes + ' · ' + output.sha256 + ' · ' + (output.code || 'OK'));
        proof.append(identity);
        if (output.objectId) {
          const object = document.createElement('p');
          object.textContent = output.provider === 'onedrive'
            ? ['OneDrive object ' + output.objectId, output.id, output.parentId, output.driveId, output.rev, output.observedPath, output.evidence].join(' · ')
            : output.provider === 'dropbox'
            ? ['Dropbox object ' + output.objectId, output.id, output.parentId, output.rev, output.dropboxContentHash, output.observedPath].join(' · ')
            : 'Drive object ' + output.objectId + ' · ' + output.id + ' · ' + (output.parentId || 'unknown');
          proof.append(object);
        }
        item.append(proof);
      }
    }
    list.append(item);
  }
  expand();
}

function renderProviders() {
  for (const [provider,label] of [['dropbox','Dropbox'],['onedrive','OneDrive']]) {
    const home = provider === 'onedrive' ? 'Drive root' : 'Home';
    const db = state[provider];
    const ready = db.state === 'connected';
    $(provider+'-card').classList.toggle('disconnected', !ready);
    $(provider+'-state').classList.toggle('ready', ready);
    $(provider+'-state').textContent = ready ? 'Connected' : db.state === 'connecting' ? 'Connecting' : 'Not connected';
    $(provider+'-connect').textContent = ready ? 'Log out' : 'Connect';
    $(provider+'-connect').disabled = db.state === 'connecting';
    $(provider+'-forget').hidden = ready || !db.connectionError;
    const problem = db.connectionError || (state[provider+'Selected'] && db.folderError);
    $(provider+'-note').textContent = (ready ? db.label + ' · ' : '') + (problem ? explain(Error(problem)) + ' (' + problem + ')' :
      ready ? db.folderPending ? 'Preparing /redown…' : db.folderReady ? home + ' and /redown ready.' :
        home + ' ready. Choose ' + label + ' in Settings or Screenshots.' : 'Connect with your ' + label + ' account.');
    $(provider+'-prepare').hidden = !ready || !state[provider+'Selected'] || db.folderReady || db.folderPending;
  }
  const connected = state.google.state === 'connected';
  $('drive-card').classList.toggle('disconnected', !connected);
  $('drive-state').classList.toggle('ready', connected);
  $('drive-state').textContent = connected ? 'Connected' : state.google.state === 'connecting' ? 'Connecting' : 'Not connected';
  $('connect').textContent = connected ? 'Log out' : 'Connect';
  const error = state.google.connectionError ?? (state.folderSelected && state.google.folderError);
  $('drive-note').textContent = error ? explain(Error(error)) + ' (' + error + ')' : connected
    ? state.google.folderPending ? 'Preparing the Drive folder…' : state.folderSelected && state.google.folderReady
      ? 'My Drive/redown is ready.' : 'Choose Drive in Screenshots or Settings.'
    : 'Connect to save files to Google Drive.';
  if (state.google.authFailure && error==='GOOGLE_TOKEN_EXPIRED') {
    $('drive-note').textContent+=' HTTP 401 · '+state.google.authFailure.stage+
      '. Reconnect the same account. Check History before attempting another save.';
  }
  $('prepare-folder').hidden = !connected || !state.folderSelected || state.google.folderReady || state.google.folderPending;
  const { providerDefaults, hasManifest, activeRules } = state.config.screenshot;
  $('toggle-rules').hidden = !hasManifest;
  $('toggle-rules').textContent = providerDefaults ? 'Resume imported rules' : 'Use saved choices';
  $('routing-note').textContent = !hasManifest ? '' : providerDefaults ? 'Imported rules paused.' :
    'Screenshot Manifest in use · ' + activeRules + ' active rules. Your choices are saved separately.';
  for (const [kind, positions] of [['menu', state.positions], ['screenshot', state.screenshotPositions]]) {
    const card = $(kind + '-choices');
    const advanced = kind === 'screenshot' && !providerDefaults;
    for (const group of card.querySelectorAll('fieldset')) group.hidden = advanced;
    for (const input of card.querySelectorAll('[data-provider]')) {
      const row = positions.find(entry => entry.provider === input.dataset.provider && entry.id === input.dataset.id);
      input.checked = row?.enabled === true;
    }
    const selected = positions.filter(row => row.enabled);
    card.querySelector('.selection-status').textContent = advanced ? '' : !selected.length ?
      kind === 'menu' ? 'No right-click items selected.' : 'No destinations selected. Capture is off.' :
      selected.some(row => !row.ready) ? 'Check the selected account and folder in Providers.' :
        selected.length === 1 ? '1 destination selected' : selected.length + ' destinations selected';
  }
}

function clearConsole() {
  $('console').open = false;
  $('command').value = '';
  $('command-result').textContent = '';
  $('command-result').hidden = true;
}

let refreshSequence = 0;
async function refresh() {
  const sequence = ++refreshSequence;
  const observed = await request('status');
  if (sequence !== refreshSequence) return;
  state = observed;
  $('version').textContent = state.version;
  renderManifests();
  renderActivity();
  renderProviders();
  renderLoading();
  $('debug-mode').checked = state.debug;
  $('advanced-tools').hidden = !state.debug;
  expand();
  reports.show(state.debug);
  reports.render('refresh');
  if (!state.debug) clearConsole();
  $('assignments').textContent = state.assignments.map((row, index) =>
    'Binding ' + (index + 1) + ' · ' + (row.shortcut || 'Unassigned')).join('  |  ');
  $('capture-keys').textContent = $('assignments').textContent;
  const rejected = state.capacity?.rejected ?? 0;
  $('capacity').textContent = rejected ? rejected + ' saves were declined during this worker session. Retry when space is available.' : '';
}

async function perform(work, action) {
  if (busy) return;
  busy = true;
  renderLoading();
  try {
    await work();
  } catch (error) {
    notify({ type: 'error', action, code: error.message });
  } finally {
    busy = false;
    renderLoading();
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
      report('manifest.preview');
      panel.querySelector('[data-action="' + (preview.ready ? 'apply' : 'discard') + '"]').focus();
    }, 'manifest.preview');
  });
  for (const button of panel.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => void perform(async () => {
      const action = button.dataset.action;
      if (action === 'export' || action === 'export-staged') {
        const result = await request('manifest.export', { kind, view: action === 'export' ? 'active' : 'staged' });
        downloadManifest(kind, result.text);
        report('manifest.export', result);
        return;
      }
      const row = state.config[kind];
      const target = action === 'undo' ? row.undo : row.preview?.id;
      if (!target) return;
      const receipt = await request('manifest.' + action, { kind, target, revision: row.revision,
        ...(action === 'apply' && row.preview?.unavailable.length && { allowPartial: true }),
        ...(action === 'discard' ? {} : { confirmed: true }) });
      await refresh();
      report('manifest.' + action, receipt);
      picker.focus();
    }));
  }
}

for (const id of ['shortcuts', 'capture-shortcuts']) $(id).addEventListener('click', () => void perform(() => request('shortcuts.open', { confirmed: true })));
for (const [id, step] of [['history-prev', -1], ['history-next', 1]]) {
  $(id).addEventListener('click', () => { historyPage += step; renderActivity(); });
}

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

$('debug-mode').addEventListener('change', async event => {
  const enabled = event.target.checked;
  if (!enabled && !await reports.confirmOff()) { event.target.checked = true; return; }
  if (!enabled) { $('advanced-tools').hidden = true; clearConsole(); }
  void perform(async () => {
    try { report('debug.set', await request('debug.set', { enabled, confirmed: true })); }
    finally { await refresh(); }
  });
});

$('toggle-rules').addEventListener('click', () => void perform(async () => {
  const { providerDefaults, revision } = state.config.screenshot;
  report('screenshot.rules', await request('screenshot.rules', { enabled: providerDefaults, revision }));
  await refresh();
}));

for (const input of document.querySelectorAll('[data-provider]')) input.addEventListener('change', () => {
  if (!state || busy) { if (state) renderProviders(); return; }
  const { kind, provider, id } = input.dataset;
  const started = Date.now();
  void perform(async () => {
    try {
      const result = await request('destinations.set', { kind, provider, id,
        revision: state.config[kind].revision,
        ...(kind === 'screenshot' && { choiceRevision: state.config[kind].choiceRevision }), enabled: input.checked, confirmed: true });
      report('destinations.set', result, started);
    } finally { await refresh(); }
  });
});

for (const id of ['connect', 'prepare-folder', 'dropbox-connect', 'dropbox-prepare', 'dropbox-forget', 'onedrive-connect', 'onedrive-prepare', 'onedrive-forget']) {
  const button = $(id);
  button.addEventListener('click', async () => {
    if (connectionBusy) return;
    const action = id === 'dropbox-prepare' ? 'dropbox.folder' :
      id === 'dropbox-forget' ? 'dropbox.disconnect' :
      id === 'dropbox-connect' ? (state?.dropbox.state === 'connected' ? 'dropbox.disconnect' : 'dropbox.connect') :
      id === 'onedrive-prepare' ? 'onedrive.folder' :
      id === 'onedrive-forget' ? 'onedrive.disconnect' :
      id === 'onedrive-connect' ? (state?.onedrive.state === 'connected' ? 'onedrive.disconnect' : 'onedrive.connect') :
      id === 'prepare-folder' ? 'google.folder' :
      state?.google.state === 'connected' ? 'google.disconnect' : 'google.connect';
    const started = Date.now();
    connectionBusy = true;
    button.disabled = true;
    renderLoading();
    try { report(action, await request(action, { confirmed: true }), started); }
    catch (error) { notify({ type: 'error', action, code: error.message }, started); }
    finally {
      connectionBusy = false;
      button.disabled = false;
      await refresh().catch(() => {});
      renderLoading();
    }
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

const reports = mountReports($, () => { select($('t-settings')); $('t-settings').focus(); });
let timer;
chrome.runtime.onMessage?.addListener(message => {
  if (message?.event === 'redown-outcome') notify(message.detail, message.started);
  if (['redown-google-status','redown-dropbox-status','redown-onedrive-status'].includes(message?.event)) refresh().catch(() => {});
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !(changes['redown-mini.operations.v1'] || changes['redown-mini.config.v1'])) return;
  clearTimeout(timer);
  timer = setTimeout(() => { refresh().catch(() => notify({ type: 'error' })); }, 150);
});

void perform(async () => {
  await refresh();
  if (!state.menuReady) {
    await request('menu.reconcile');
    await refresh();
  }
});

void mountRates($('concurrency'));

// Disposable licensing experiment only.
// Render only from the same verified local authorization used by cloud dispatch.
let labStatusRevision=0;
async function refreshLabFooter(){
 const rev=++labStatusRevision;
 let allowed=false;
 try{allowed=(await createLabGate({storage:chrome.storage.local})({provider:'google'})).allow===true}catch{}
 if(rev!==labStatusRevision)return;
 $('lab-license-purchase').hidden=allowed;
 $('lab-license-active').hidden=!allowed;
 $('lab-license-check').hidden=true;
}
function openLab(section,active=true){
 void chrome.tabs.create({url:chrome.runtime.getURL('licensing-lab.html')+'#'+section,active}).catch(()=>notify({type:'error',code:'LAB_OPTIONS_UNAVAILABLE'}));
}
// Request the background worker directly: never open a licensing page to begin checkout.
$('lab-unlock-premium').addEventListener('click',async()=>{
 const button=$('lab-unlock-premium'),status=$('lab-checkout-status');
 if(button.disabled)return;
 button.disabled=true;button.textContent='Opening Stripe…';status.hidden=true;
 try{
  const result=await chrome.runtime.sendMessage({channel:'mini-license-checkout-v1'});
  if(!['CHECKOUT_OPENED','PREMIUM_ACTIVATED','ALREADY_PREMIUM','PAYMENT_PROCESSING'].includes(result?.code))throw Error(result?.code||'LAB_CHECKOUT_UNAVAILABLE');
  if(result.code==='PAYMENT_PROCESSING'){status.textContent='Payment verification in progress.';status.hidden=false}
  void refreshLabFooter();
 }catch(e){status.textContent=e?.message==='LAB_RENEWAL_UNAVAILABLE'?'Could not renew your existing license. Check your internet connection and try again.':e?.message==='LAB_LICENSE_DENIED'?'This Premium license is no longer active.':'Unable to open Stripe. '+(/^[A-Z0-9_]{1,80}$/.test(e?.message||'')?e.message:'LAB_CHECKOUT_UNAVAILABLE');status.hidden=false}
 finally{button.disabled=false;button.textContent='Unlock Premium — $6.99'}
});
$('lab-enter-key').addEventListener('click',()=>{void chrome.windows.create({url:chrome.runtime.getURL('licensing-recovery.html'),type:'popup',width:420,height:365,focused:true}).catch(()=>notify({type:'error',code:'LAB_OPTIONS_UNAVAILABLE'}));});
$('lab-manage-license').addEventListener('click',()=>{void chrome.tabs.create({url:chrome.runtime.getURL('license.html')}).catch(()=>notify({type:'error',code:'LAB_OPTIONS_UNAVAILABLE'}))});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&Object.hasOwn(changes,labStateKey))void refreshLabFooter()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void refreshLabFooter()});
setInterval(()=>{if(document.visibilityState==='visible')void refreshLabFooter()},60000);
void refreshLabFooter();
