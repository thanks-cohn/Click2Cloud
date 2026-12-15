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

const dropboxPositions = [
  { id: 'dropbox-root', location: 'general-cloud', label: 'General Cloud', enabled: false },
  { id: 'dropbox-folder', location: 'redown-folder', label: 'ReDown Folder', enabled: false }
];
export const defaultDropbox = () => ({ schemaVersion: 1, positions: dropboxPositions.map(({id,enabled}) => ({id,enabled})) });
const onedrivePositions = [
  { id: 'onedrive-root', location: 'general-cloud', label: 'General Cloud', enabled: false },
  { id: 'onedrive-folder', location: 'redown-folder', label: 'ReDown Folder', enabled: false }
];
export const defaultOneDrive = () => ({ schemaVersion: 1, positions: onedrivePositions.map(({id,enabled}) => ({id,enabled})) });
export const defaultLocalDownloads = () => ({ schemaVersion: 1, positions: structuredClone(localPositions) });
export const defaultGoogleDrive = () => ({ schemaVersion: 1, positions: googlePositions.map(({ id, enabled }) => ({ id, enabled })) });
export const historicLocal = Object.freeze({ id: 'legacy', provider: 'local', path: 'ReDown-Mini', label: 'ReDown-Mini Folder' });

const invalid = () => { throw issue('DESTINATION_INVALID'); };
const closed = (value, keys) => value && Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const blockedPath = /[\\:%<>"|?*\p{Cc}\p{Cf}]/u;
const device = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:[. ]|$)/iu;
const bytes = text => new TextEncoder().encode(text).length;

export function relativePath(path) {
  if (typeof path !== 'string' || path !== path.normalize('NFC')) invalid();
  if (path === '') return path;
  for (const part of path.split('/')) {
    if (!part || part === '.' || part === '..' || /[ .]$/u.test(part) ||
        blockedPath.test(part) || device.test(part) || bytes(part) > 255) invalid();
  }
  return path;
}

export function localDownloads(value) {
  if (!closed(value, ['schemaVersion', 'positions']) || value.schemaVersion !== 1 ||
      !Array.isArray(value.positions)) invalid();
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

export const googleDrive = value => cloudPositions(value, googlePositions);
export const dropboxBlock = value => cloudPositions(value, dropboxPositions);
export const onedriveBlock = value => cloudPositions(value, onedrivePositions);
function cloudPositions(value, positions) {
  if (!closed(value, ['schemaVersion', 'positions']) || value.schemaVersion !== 1 ||
      !Array.isArray(value.positions) || value.positions.length !== positions.length) invalid();
  const seen = new Set();
  for (const row of value.positions) {
    if (!closed(row, ['id', 'enabled']) || !positions.some(position => position.id === row.id) ||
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
  return path ? path + '/' + filename : filename;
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
    })),
    ...dropboxPositions.map(position => ({
      ...position, provider: 'dropbox', enabled: value.dropbox?.positions.find(row => row.id === position.id)?.enabled === true,
      ready: Boolean(readiness[position.id]), ...(readiness[position.id] && {authority:readiness[position.id]})
    })),
    ...onedrivePositions.map(position => ({
      ...position, provider: 'onedrive', enabled: value.onedrive?.positions.find(row => row.id === position.id)?.enabled === true,
      ready: Boolean(readiness[position.id]), ...(readiness[position.id] && {authority:readiness[position.id]})
    }))
  ];
}

// A connected account is enough to offer the managed route. Null means
// resolve before publication, never substitute the General Cloud parent.
function routes(readiness) {
  if (readiness['dropbox-root'] && !readiness['dropbox-folder'])
    readiness = {...readiness, 'dropbox-folder': {...readiness['dropbox-root'], parentId:null}};
  if (readiness['onedrive-root'] && !readiness['onedrive-folder'])
    readiness = {...readiness, 'onedrive-folder': {...readiness['onedrive-root'], parentId:null}};
  const root = readiness['general-cloud'];
  if (!root || readiness['redown-folder']) return readiness;
  return { ...readiness, 'redown-folder': { ...root, parentId: null } };
}

export function menuProjection(value, readiness = {}) {
  const leaves = providerPositions(value, routes(readiness)).filter(row => row.enabled && row.ready);
  const labels = {local:'Local',google:'Google Drive',dropbox:'Dropbox',onedrive:'OneDrive'};
  if (leaves.length < 2) return leaves.map(row => ({ ...row, title: 'Save to ' + labels[row.provider] + ' · ' + row.label }));
  return [{ id: 'root', title: 'ReDown', children: Object.keys(labels).flatMap(provider => {
    const group = leaves.filter(row => row.provider === provider);
    const title = labels[provider];
    if (!group.length) return [];
    if (group.length === 1) return [{ ...group[0], title: title + ' · ' + group[0].label }];
    return [{ id: provider, title, children: group.map(row => ({ ...row, title: row.label })) }];
  }) }];
}

export const usesDefaultScreenshot = row => row.revision === 0 || row.usesProviderDefaults === true || row.paused === true;

export function wantsFolder({ menu, screenshot }, readiness, provider = 'google') {
  const managed = provider === 'google' ? 'redown-folder' : provider+'-folder';
  const selected = value => providerPositions(value).some(row => row.id === managed && row.enabled);
  if (selected(menu.value)) return true;
  if (usesDefaultScreenshot(screenshot)) return selected(screenshot.choices ?? {});
  const { rules, automaticRule, defaultTarget } = screenshot.value;
  const matches = target => target?.provider === provider && target.location === 'redown-folder' &&
    (provider === 'google' ? target.accountId === readiness['general-cloud']?.accountId :
      target.accountId === readiness[provider+'-root']?.accountId && target.rootId === readiness[provider+'-root']?.rootId &&
      (provider !== 'onedrive' || target.driveId === readiness['onedrive-root']?.driveId));
  return matches(defaultTarget) || rules.some((rule, index) =>
    index !== automaticRule && rule.active && rule.destinations.some(matches));
}

export function screenshotOutputs(screenshot, rawUrl, command, readiness = {}) {
  readiness = routes(readiness);
  if (usesDefaultScreenshot(screenshot)) {
    matchingScreenshotRules(screenshot.value, 0, rawUrl, command);
    const targets = providerPositions(screenshot.choices ?? {}, readiness).filter(position => position.enabled);
    if (!targets.length) throw issue('SCREENSHOT_DESTINATION_DISABLED');
    return targets.map(target => ({ ...target, contributors: [],
      ...(!target.ready && { code: target.provider.toUpperCase() + '_DESTINATION_UNAVAILABLE' }) }));
  }
  const value = screenshot.value;
  if (value.schemaVersion === 1) {
    return screenshotPlan(value, screenshot.revision, rawUrl, command).map(contributors => ({ ...historicLocal, contributors }));
  }
  const matches = matchingScreenshotRules(value, screenshot.revision, rawUrl, command);
  const outputs = new Map();
  for (const index of matches) {
    for (const target of index === -1 ? [value.defaultTarget] : value.rules[index].destinations) {
      const provider = target.provider;
      const id = provider === 'local' ? target.positionId : ['dropbox','onedrive'].includes(provider) ?
        (provider === 'dropbox' ? dropboxPositions : onedrivePositions).find(p => p.location === target.location)?.id : target.location ?? 'unsupported';
      const supported = provider === 'local' ? localPositions : provider === 'google' ? googlePositions : provider === 'dropbox' ? dropboxPositions : provider === 'onedrive' ? onedrivePositions : [];
      if (!supported.some(position => position.id === id)) continue;
      const position = provider === 'local' ? localPosition(value.localDownloads, id) : null;
      const authority = provider !== 'local' ? readiness[id] : null;
      const authorized = authority && authority.accountId === target.accountId &&
        (provider === 'google' || target.rootId === authority.rootId) &&
        (provider !== 'onedrive' || target.driveId === authority.driveId);
      // Two actors at one location are distinct requested outcomes. Never
      // credit an unavailable actor with the connected actor's successful PUT.
      const key = JSON.stringify([provider, id, target.accountId, target.rootId, target.driveId]);
      const existing = outputs.get(key);
      if (existing) {
        if (!existing.contributors.includes(index)) existing.contributors.push(index);
      } else {
        outputs.set(key, { provider, id, ...(position && { path: position.path }),
          ...(authorized && { authority }),
          ...(provider === 'local' && !position && { code: 'SCREENSHOT_DESTINATION_DISABLED' }),
          ...(provider !== 'local' && !authorized && { code: target.provider.toUpperCase() + '_DESTINATION_UNAVAILABLE' }),
          contributors: [index] });
      }
    }
  }
  if (!outputs.size) throw issue('SCREENSHOT_DESTINATION_UNAVAILABLE');
  return [...outputs.values()].sort((a, b) => {
    const order = ['local:general', 'local:redown', 'google:general-cloud', 'google:redown-folder', 'dropbox:dropbox-root', 'dropbox:dropbox-folder', 'onedrive:onedrive-root', 'onedrive:onedrive-folder'];
    const rank = row => order.indexOf(row.provider + ':' + row.id);
    return rank(a) - rank(b);
  });
}
