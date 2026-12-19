// Portable v1 validators for the serialized Regular values. These have no
// product UI, storage, account, network or shortcut effects.
const bool = value => typeof value === 'boolean';
const positive = value => Number.isSafeInteger(value) && value > 0;
const oneOf = (...choices) => value => choices.includes(value);
const plain = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

function fields(value, rules, optional = []) {
  return plain(value) && Object.keys(value).every(key => Object.hasOwn(rules, key)) &&
    Object.entries(rules).every(([key, validate]) => (optional.includes(key) && !Object.hasOwn(value, key)) || validate(value[key]));
}

function timezone(value) {
  if (typeof value !== 'string') return false;
  try { new Intl.DateTimeFormat('en', { timeZone: value }).format(); return true; }
  catch { return false; }
}

const range = oneOf('all', 'daily', 'weekly');
const previews = oneOf('all', 'first', 'closed');
const placement = oneOf('expanded', 'collapsed');
const tabs = ['explorer', 'remotes', 'queue', 'history', 'screenshot', 'downloads', 'settings'];
const historyFields = ['requested', 'completed', 'mime', 'bytes', 'proof', 'objectId', 'sourceUrl', 'hostUrl'];
const historyProviders = {
  google: historyFields, dropbox: historyFields, onedrive: historyFields,
  cloudflare: [...historyFields, 'originalFilename', 'saveMethod', 'hostTitle', 'originalUrl', 'publicUrl', 'metadata']
};
const visualFlags = ['cardPulse', 'projectile', 'rapidClicks', 'toolbar', 'notifications', 'notificationMaster',
  'welcome', 'firstCloud', 'screenshotCaptured', 'storageFull', 'authorizeToSave', 'stillOpen', 'connectionLost',
  'welcomeHome', 'debugPopups', 'notificationsWhileOpen', 'notificationHover'];
const visualModes = {
  debugPopupChoice: oneOf(true, false, 'default'), notificationStyle: oneOf('classic', 'cloud'),
  notificationPosition: oneOf('center', 'bottom-right'), notificationSize: oneOf('small', 'standard', 'large'),
  speed: oneOf('slow', 'normal', 'fast'), colors: oneOf('random', 'theme')
};
const uploadFlags = ['files', 'folders', 'largeOnly', 'sizeEnabled', 'countEnabled'];
const board = {
  'explorer.resetPanelSplit': 'Ctrl+Shift+F9', 'explorer.focusSearch': 'Ctrl+Shift+F7', 'file.refreshExplorer': null
};
const reserved = new Set(['A', 'B', 'C', 'D', 'I', 'J', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'Y',
  'Delete', 'F5', 'F6'].map(key => 'Ctrl+Shift+' + key));
const speed = value => Number.isFinite(value) && value >= 0.25 && value <= 2 && Math.round(value * 20) / 20 === value;
const identity = value => typeof value === 'string' && value.length > 0 && value.length <= 256 && !/[\x00-\x1f\x7f]/u.test(value);
const flagFields = flags => Object.fromEntries(flags.map(key => [key, bool]));
const version = oneOf(1);
const preferences = {
  appearance: value => fields(value, { schemaVersion: version,
    id: oneOf('minimal', 'standard', 'golden-age', 'oceania', 'nostalgia', 'frames', 'chrome', 'onyx', 'onyx-arcade'),
    onyxFinish: oneOf('onyx', 'platinum', 'gunmetal', 'obsidian', 'azure'),
    nostalgiaStyle: oneOf('kawaii', 'dungeon-master', 'heroine') }, ['onyxFinish', 'nostalgiaStyle']),
  palette: value => fields(value, { schemaVersion: version,
    id: oneOf('original-rose', 'ocean-blue', 'emerald-forest', 'amethyst', 'sunset-amber') }),
  cursor: value => fields(value, { schemaVersion: version, id: oneOf('system', 'hourglass', 'ring', 'arrow-busy', 'redown-pulse') }),
  visualFeedback: value => fields(value, { ...flagFields(visualFlags), ...visualModes }) &&
    value.debugPopups === (value.debugPopupChoice !== false),
  downloadReceipts: bool,
  uploadReceipts: value => fields(value, { ...flagFields(uploadFlags), sizeBytes: positive, count: positive, combine: oneOf('and', 'or') }) &&
    (!value.largeOnly || value.sizeEnabled || value.countEnabled),
  showUploads: bool,
  historyFields: value => fields(value, { hideNA: bool, providers: input => plain(input) &&
    Object.entries(input).every(([provider, fields]) => Object.hasOwn(historyProviders, provider) && plain(fields) &&
      Object.keys(fields).length > 0 && Object.entries(fields).every(([key, visible]) =>
        historyProviders[provider].includes(key) && visible === false)) }),
  historyView: value => fields(value, { timer: oneOf('hide', 'off', 'delete'), preset: oneOf('full', 'compact'),
    range, previews, timezone, expandScreenshotHostURL: bool, basicPreviews: previews, expandBasicURL: bool,
    hostUrlDefault: placement, sourceUrlDefault: placement, timerExplicit: bool }) && (value.timer !== 'hide' || value.timerExplicit),
  navigation: value => fields(value, { ...Object.fromEntries(tabs.map(key => [key,
    key === 'settings' ? oneOf('main', 'more') : oneOf('main', 'more', 'gone')])),
  order: keys => Array.isArray(keys) && keys.length === tabs.length && new Set(keys).size === tabs.length &&
      keys.every(key => tabs.includes(key)) }) &&
    !(value.order.join() === 'explorer,remotes,queue,screenshot,history,downloads,settings' &&
      tabs.every(key => value[key] === (key === 'settings' ? 'more' : 'main'))),
  loading: value => fields(value, { appearance: oneOf('mono', 'gray', 'green', 'console'), full: bool,
    style: oneOf('retro', 'fade', 'instant'), speeds: speeds => fields(speeds, { retro: speed, fade: speed }) }),
  history: value => fields(value, { range, previews, timezone, expandScreenshotHostURL: bool }, ['expandScreenshotHostURL']),
  queue: value => fields(value, { normalMinutes: value => value === null || positive(value), errorMinutes: positive, keepErrors: bool }),
  basicDestinations: value => Array.isArray(value) && value.length <= 256 && value.every(entry => fields(entry, {
    provider: oneOf('google', 'dropbox', 'onedrive'), accountId: identity, rootId: identity,
    location: oneOf('general-cloud', 'redown-folder')
  }, ['rootId'])) && new Set(value.map(entry => JSON.stringify([entry.provider, entry.accountId, entry.rootId ?? null]))).size === value.length,
  historyRetention: value => fields(value, { cap: value => value === null || positive(value), autoDelete: bool }),
  shortcuts: value => {
    const chord = key => key === null || (typeof key === 'string' && !reserved.has(key) &&
      /^(?:Ctrl\+Shift\+(?:[A-Z0-9]|F(?:[1-9]|1[0-2]))|Alt\+Shift\+[A-Z])$/u.test(key));
    if (!fields(value, Object.fromEntries(Object.keys(board).map(key => [key, chord])))) return false;
    const assigned = Object.values(value).filter(key => key !== null);
    return new Set(assigned).size === assigned.length;
  }
};

export const preferenceFields = Object.freeze(Object.keys(preferences));

export function validPreference(key, value) {
  return Object.hasOwn(preferences, key) && preferences[key](value);
}

const baseline = {
  appearance: value => value.id === 'onyx' && (value.onyxFinish ?? 'onyx') === 'onyx' && value.nostalgiaStyle === undefined,
  palette: value => value.id === 'original-rose', cursor: value => value.id === 'system',
  visualFeedback: value => visualFlags.every(key => value[key]) && value.debugPopupChoice === 'default' &&
    value.notificationStyle === 'cloud' && value.notificationPosition === 'bottom-right' && value.notificationSize === 'large' &&
    value.speed === 'normal' && value.colors === 'random',
  downloadReceipts: value => !value,
  uploadReceipts: value => !value.files && !value.folders && !value.largeOnly && value.sizeEnabled && value.countEnabled &&
    value.sizeBytes === 200000000 && value.count === 50 && value.combine === 'or',
  showUploads: value => value,
  historyFields: value => value.hideNA && !Object.keys(value.providers).length,
  historyView: value => value.timer === 'off' && value.preset === 'full' && value.range === 'all' && value.previews === 'all' &&
    value.basicPreviews === 'all' && !value.expandScreenshotHostURL && !value.expandBasicURL &&
    value.hostUrlDefault === 'collapsed' && value.sourceUrlDefault === 'collapsed' && !value.timerExplicit,
  navigation: value => value.order.join() === tabs.join() && tabs.every((key, index) => value[key] === (index < 4 ? 'main' : 'more')),
  loading: value => value.appearance === 'mono' && !value.full && value.style === 'retro' &&
    value.speeds.retro === 0.25 && value.speeds.fade === 1,
  history: value => value.range === 'all' && value.previews === 'all' && !value.expandScreenshotHostURL,
  queue: value => value.normalMinutes === 60 && value.errorMinutes === 60 && !value.keepErrors,
  basicDestinations: value => value.length === 0,
  historyRetention: value => value.cap === null && !value.autoDelete,
  shortcuts: value => Object.entries(board).every(([id, chord]) => value[id] === chord)
};

export function inactivePreference(key, value) {
  return baseline[key](value);
}
