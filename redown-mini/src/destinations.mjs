import { issue, matchingScreenshotRules, screenshotPlan } from './contract.mjs';

const idPattern = /^[a-z][a-z0-9-]{0,39}$/u;
const localPositions = [
  { id: 'general', path: '', label: 'General Downloads', enabled: false },
  { id: 'redown', path: 'ReDown', label: 'ReDown Folder', enabled: true }
];
const googlePositions = [
  { id: 'general-cloud', label: 'General Cloud', enabled: false },
  { id: 'redown-folder', label: 'ReDown Folder', enabled: false }
];

export const defaultLocalDownloads = () => ({ schemaVersion: 1, positions: structuredClone(localPositions) });
export const defaultGoogleDrive = () => ({ schemaVersion: 1, positions: googlePositions.map(({ id, enabled }) => ({ id, enabled })) });
export const historicLocal = Object.freeze({ id: 'legacy', provider: 'local', path: 'ReDown-Mini', label: 'ReDown-Mini Folder' });

const invalid = () => { throw issue('DESTINATION_INVALID'); };
const closed = (value, keys) => value && Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const blockedPath = /[\\:%<>"|?*\p{Cc}\p{Cf}]/u;
const device = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:[. ]|$)/iu;
const bytes = text => new TextEncoder().encode(text).length;

// Conservative portable product bounds, independent of the browser's native
// menu depth and the environment's absolute download directory length.
export function relativePath(path) {
  if (typeof path !== 'string' || bytes(path) > 180 || path !== path.normalize('NFC')) invalid();
  if (path === '') return path;
  for (const part of path.split('/')) {
    if (!part || part === '.' || part === '..' || /[ .]$/u.test(part) ||
        blockedPath.test(part) || device.test(part) || bytes(part) > 120) invalid();
  }
  return path;
}

export function localDownloads(value) {
  if (!closed(value, ['schemaVersion', 'positions']) || value.schemaVersion !== 1 ||
      !Array.isArray(value.positions) || value.positions.length > 32) invalid();
  const ids = new Set();
  const paths = new Set();
  for (const row of value.positions) {
    if (!closed(row, ['id', 'path', 'label', 'enabled']) || typeof row.id !== 'string' ||
        !idPattern.test(row.id) || row.id === 'legacy' || ids.has(row.id) || typeof row.enabled !== 'boolean' ||
        typeof row.label !== 'string' || !row.label.trim() || row.label.length > 80 || /[\p{Cc}\p{Cf}]/u.test(row.label)) invalid();
    const path = relativePath(row.path).toLowerCase().normalize('NFC');
    if (paths.has(path) || path === 'redown-mini') invalid();
    const builtIn = localPositions.find(position => position.id === row.id || position.path.toLowerCase() === path);
    if (builtIn && (builtIn.id !== row.id || builtIn.path !== row.path)) invalid();
    ids.add(row.id);
    paths.add(path);
  }
  return value;
}

export function googleDrive(value) {
  if (!closed(value, ['schemaVersion', 'positions']) || value.schemaVersion !== 1 ||
      !Array.isArray(value.positions) || value.positions.length !== googlePositions.length) invalid();
  const seen = new Set();
  for (const row of value.positions) {
    if (!closed(row, ['id', 'enabled']) || !googlePositions.some(position => position.id === row.id) ||
        seen.has(row.id) || typeof row.enabled !== 'boolean') invalid();
    seen.add(row.id);
  }
  return value;
}

export function localPosition(block, id) {
  return block?.positions.find(position => position.id === id && position.enabled &&
    localPositions.some(builtIn => builtIn.id === id));
}

export function localFilename(path, filename) {
  const target = path ? path + '/' + filename : filename;
  if (bytes(target) > 240) throw issue('LOCAL_PATH_TOO_LONG');
  return target;
}

export function providerPositions(value, readiness = {}) {
  const local = value.localDownloads ?? defaultLocalDownloads();
  const google = value.googleDrive ?? defaultGoogleDrive();
  return [
    ...localPositions.map(position => {
      const configuration = local.positions.find(row => row.id === position.id);
      return { ...position, provider: 'local', enabled: configuration?.enabled === true, ready: true };
    }),
    ...googlePositions.map(position => ({
      ...position, provider: 'google', enabled: google.positions.find(row => row.id === position.id)?.enabled === true,
      ready: Boolean(readiness[position.id]), ...(readiness[position.id] && { authority: readiness[position.id] })
    }))
  ];
}

export function menuProjection(value, readiness = {}) {
  const leaves = providerPositions(value, readiness).filter(row => row.enabled && row.ready);
  if (leaves.length < 2) return leaves.map(row => ({ ...row, title: row.provider === 'local'
    ? 'Save to Local · ' + row.label : 'Save to Google Drive · ' + row.label }));
  return [{ id: 'root', title: 'ReDown', children: ['local', 'google'].flatMap(provider => {
    const group = leaves.filter(row => row.provider === provider);
    const title = provider === 'local' ? 'Local' : 'Google Drive';
    if (!group.length) return [];
    if (group.length === 1) return [{ ...group[0], title: title + ' · ' + group[0].label }];
    return [{ id: provider, title, children: group.map(row => ({ ...row, title: row.label })) }];
  }) }];
}

function resolveScreenshotDestination(value, global, target, readiness) {
  const provider = target.provider;
  const id = provider === 'local' ? target.positionId : target.location;
  const supported = provider === 'local' ? localPositions : provider === 'google' ? googlePositions : [];
  if (!supported.some(position => position.id === id)) return null;
  const enabled = !global || global.some(position => position.provider === provider && position.id === id && position.enabled);
  const position = provider === 'local' && enabled ? localPosition(value.localDownloads, id) : null;
  const authority = provider === 'google' && enabled ? readiness[id] : null;
  const authorized = authority && authority.accountId === target.accountId;
  return { provider, id, ...(position && { path: position.path }),
    ...(authorized && { authority }),
    ...(provider === 'local' && !position && { code: 'SCREENSHOT_DESTINATION_DISABLED' }),
    ...(provider === 'google' && !authorized && { code: 'GOOGLE_DESTINATION_UNAVAILABLE' }) };
}

export function screenshotPreviewTargets(value, menu, readiness) {
  const rules = value.rules.filter((rule, index) => rule.active && index !== value.automaticRule);
  if (value.schemaVersion === 1) {
    if (!rules.length) return [];
    const enabled = providerPositions(menu.value).some(row => row.provider === 'local' && row.id === 'redown' && row.enabled);
    return [{ label: 'Downloads/ReDown-Mini/', ready: enabled }];
  }
  const global = menu.value.schemaVersion === 2 ? providerPositions(menu.value, readiness) : null;
  const targets = new Map();
  for (const target of [...(value.defaultTarget ? [value.defaultTarget] : []), ...rules.flatMap(rule => rule.destinations)]) {
    const result = resolveScreenshotDestination(value, global, target, readiness);
    if (!result) continue;
    const label = result.provider === 'local' ? (result.id === 'general' ? 'Downloads/' : 'Downloads/ReDown/')
      : (result.id === 'general-cloud' ? 'Google Drive · My Drive/' : 'Google Drive · My Drive/ReDown/');
    targets.set(label, Boolean(targets.get(label) || !result.code));
  }
  return [...targets].map(([label, ready]) => ({ label, ready }));
}

export function screenshotOutputs(screenshot, menu, rawUrl, command, readiness = {}) {
  if (screenshot.revision === 0) {
    const target = providerPositions(menu.value).find(position => position.provider === 'local' && position.id === 'redown');
    if (!target.enabled) throw issue('SCREENSHOT_DESTINATION_DISABLED');
    return [{ ...target, contributors: [] }];
  }
  const value = screenshot.value;
  if (value.schemaVersion === 1) {
    if (!providerPositions(menu.value).some(row => row.provider === 'local' && row.id === 'redown' && row.enabled)) {
      throw issue('SCREENSHOT_DESTINATION_DISABLED');
    }
    return screenshotPlan(value, screenshot.revision, rawUrl, command).map(contributors => ({ ...historicLocal, contributors }));
  }
  const matches = matchingScreenshotRules(value, screenshot.revision, rawUrl, command);
  const global = menu.value.schemaVersion === 2 ? providerPositions(menu.value, readiness) : null;
  const outputs = new Map();
  for (const index of matches) {
    for (const target of index === -1 ? [value.defaultTarget] : value.rules[index].destinations) {
      const result = resolveScreenshotDestination(value, global, target, readiness);
      if (!result) continue;
      const { authority } = result;
      const key = result.provider + ':' + result.id;
      const existing = outputs.get(key);
      if (existing?.authority && !authority) continue;
      if (existing) {
        if (!existing.contributors.includes(index)) existing.contributors.push(index);
        if (authority && !existing.authority) {
          existing.authority = authority;
          existing.contributors = [index];
          delete existing.code;
        }
      } else {
        outputs.set(key, { ...result, contributors: [index] });
      }
    }
  }
  if (!outputs.size || [...outputs.values()].every(row => row.code)) throw issue('SCREENSHOT_DESTINATION_UNAVAILABLE');
  return [...outputs.values()].sort((a, b) => {
    const order = ['local:general', 'local:redown', 'google:general-cloud', 'google:redown-folder'];
    const rank = row => (order.indexOf(row.provider + ':' + row.id) + 5) % 5;
    return rank(a) - rank(b);
  });
}
