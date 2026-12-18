// Mini Notifications API. First matching row wins. The lab renders this same
// table, including the final suppression rule, without a second message list.
function rule(id, when, message, severity = 'success') {
  const source = ['save', 'admission'].includes(when.type) ? 'worker.mjs' : 'shelf.mjs';
  return { id, when, message, severity, source, test: 'notifications.test.mjs',
    lifetime: { success: 3000, info: 4000, warning: 6500, error: 8000 }[severity] };
}

export const rules = [
  rule('busy', { type: 'admission', code: ['SAVE_QUEUE_FULL', 'JOURNAL_CAPACITY'] }, 'Save queue full. Wait for pending saves and try again.', 'warning'),
  rule('rate', { type:'admission', code:'USER_RATE_LIMIT' }, 'Action limit reached. Check Concurrency in Settings.', 'warning'),
  rule('declined', { type: 'admission' }, 'Could not record the save. Check extension storage and History.', 'error'),
  rule('empty', { type: 'save', code: 'SCREENSHOT_DESTINATION_DISABLED' }, 'Choose a destination in Screenshots first.', 'warning'),
  rule('no-rule', { type: 'save', code: 'SCREENSHOT_NO_MATCHING_RULES' }, 'No screenshot rule matches this page and shortcut.', 'info'),
  rule('pacing', { type: 'save', code: 'SCREENSHOT_CAPTURE_BUSY' }, 'Capture busy. Try the shortcut again in a moment.', 'warning'),
  rule('uncertain', { type: 'save', state: 'uncertain' }, 'Save unconfirmed. Check History before retrying.', 'warning'),
  rule('pending', { type: 'save', state: 'pending' }, 'Saving… Check History for the result.', 'info'),
  rule('partial', { type: 'save', state: 'partial' }, 'Only some destinations saved. Check History.', 'warning'),
  rule('exhausted', { type: 'save', code:'GROUP_QUOTA_EXHAUSTED' }, 'Not enough saves for this destination. Check Remaining Saves.', 'warning'),
  rule('allowance', { type: 'save', code:'ALLOWANCE_UNAVAILABLE' }, 'Cloud allowance unavailable. Check your license and Remaining Saves.', 'warning'),
  rule('captured', { type: 'save', kind: 'screenshot', state: 'complete' }, 'Screenshot saved.'),
  rule('saved', { type: 'save', kind: 'native', state: 'complete' }, 'File saved.'),
  rule('capture-failed', { type: 'save', kind: 'screenshot', state: ['failed', 'rejected'] }, 'Screenshot failed. See History for details.', 'error'),
  rule('save-failed', { type: 'save', kind: 'native', state: ['failed', 'rejected'] }, 'File not saved. Check History for details.', 'error'),
  rule('dropbox-folder-warning', {type:'dropbox.connect',folderError:true}, 'Dropbox connected. Review folder status in Providers.', 'warning'),
  rule('onedrive-folder-warning', {type:'onedrive.connect',folderError:true}, 'OneDrive connected. Review folder status in Providers.', 'warning'),
  rule('dropbox-connect', {type:'dropbox.connect'}, 'Dropbox connected.'),
  rule('onedrive-connect', {type:'onedrive.connect'}, 'OneDrive connected.'),
  rule('dropbox-disconnect', {type:'dropbox.disconnect'}, 'Dropbox session removed.', 'info'),
  rule('onedrive-disconnect', {type:'onedrive.disconnect'}, 'OneDrive session removed.', 'info'),
  rule('dropbox-folder', {type:'dropbox.folder'}, 'Dropbox folder ready.'),
  rule('onedrive-folder', {type:'onedrive.folder'}, 'OneDrive folder ready.'),
  rule('dropbox-error', {type:'error',action:'dropbox.connect'}, 'Dropbox sign-in incomplete. See Providers.', 'warning'),
  rule('onedrive-error', {type:'error',action:'onedrive.connect'}, 'OneDrive sign-in incomplete. See Providers.', 'warning'),
  rule('login-folder', { type: 'google.connect', folderError: true }, 'Drive connected. Retry folder setup in Providers.', 'warning'),
  rule('folder-failed', { folderError: true }, 'Cloud folder unavailable. Retry in Providers.', 'warning'),
  rule('menu-pending', { menuReady: false }, 'Setting saved. Refresh History to retry the Chrome menu.', 'warning'),
  rule('login', { type: 'google.connect' }, 'Google Drive connected.'),
  rule('logout', { type: 'google.disconnect' }, 'Google Drive disconnected.', 'info'),
  rule('folder', { type: 'google.folder' }, 'Drive folder ready.'),
  rule('choice', { type: 'destinations.set' }, 'Destination updated.'),
  rule('routing', { type: 'screenshot.rules' }, 'Screenshot routing updated.'),
  rule('debug', { type: 'debug.set' }, 'Debug preference saved.'),
  rule('preview', { type: 'manifest.preview' }, 'Preview loaded. Review it before applying.', 'info'),
  rule('unchanged', { type: 'manifest.apply', unchanged: true }, 'Manifest already active.', 'info'),
  rule('applied', { type: 'manifest.apply' }, 'Manifest applied.'),
  rule('undo', { type: 'manifest.undo' }, 'Previous configuration restored.'),
  rule('discard', { type: 'manifest.discard' }, 'Preview discarded.', 'info'),
  rule('omitted', { type: 'manifest.export', omitted: true }, 'Export omits unbound cloud choices. Connect and export again to include them.', 'warning'),
  rule('export', { type: 'manifest.export' }, 'Manifest download requested.', 'info'),
  rule('sign-in-failed', { type: 'error', action: 'google.connect' }, 'Could not connect. Check the Drive status in Providers.', 'error'),
  rule('folder-retry', { type: 'error', action: 'google.folder' }, 'Folder setup failed. See Providers for details.', 'error'),
  rule('stale', { type: 'error', code: ['CONFIG_REVISION_CHANGED', 'PREVIEW_UNAVAILABLE'] }, 'Settings changed or the preview expired. Load the file again.', 'warning'),
  rule('draft', { type: 'error', code: 'PREVIEW_ALREADY_STAGED' }, 'Apply or discard the pending preview first.', 'warning'),
  rule('invalid', { type: 'error', action: 'manifest.preview' }, 'Cannot preview this file. Check its JSON and manifest format.', 'error'),
  rule('error', { type: 'error' }, 'Could not finish this action. Try again.', 'error'),
  { id: null, when: {}, message: null, severity: null, lifetime: 0, source: 'notifications.mjs', test: 'notifications.test.mjs' }
];

export function decide(event) {
  const row = rules.find(({ when }) => Object.entries(when).every(([key, expected]) =>
    Array.isArray(expected) ? expected.includes(event[key]) : expected === event[key]));
  return row.id ? row : null;
}

// Associate feedback with the original gesture. Reconciliation may complete
// long after a newer click. A superseded timeout must not hide a newer popup.
export function presenter(show, hide) {
  let latest = -1, timer, active;
  function dismiss() {
    clearTimeout(timer);
    active = undefined;
    hide();
  }
  function notify(event, started = Date.now()) {
    const row = decide(event);
    if (!row || started < latest || (event.operationId && active === event.operationId + row.id)) return;
    latest = started;
    active = event.operationId && event.operationId + row.id;
    clearTimeout(timer);
    show(row);
    timer = setTimeout(dismiss, row.lifetime);
    timer.unref?.();
  }
  return { notify, dismiss };
}
