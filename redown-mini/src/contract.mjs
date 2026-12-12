export const commands = Object.freeze(['screenshot.capture.alt-q', 'screenshot.capture.ctrl-shift-y']);
export const contexts = Object.freeze(['image', 'link', 'video', 'audio']);
// Regular src/basic/lib/source.js uses this in-memory transfer budget.
export const byteLimit = 32 * 1024 * 1024;
export const manifestLimit = 2 * 1024 * 1024;
export const issue = code => Object.assign(new Error(code), { code });


// Chrome Storage Local preserves JSON values. Object insertion order is incidental.
export function equalData(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
      a.every((item, index) => equalData(item, b[index]));
  }
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && equalData(a[key], b[key]));
}

export function ordinaryPage(raw) {
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

export function nativeSource(info) {
  const raw = info.srcUrl || info.linkUrl;
  const frameUrl = info.frameUrl || info.pageUrl;
  if (typeof raw !== 'string' || raw.length > 8192 || typeof frameUrl !== 'string' || frameUrl.length > 8192) {
    throw issue('SOURCE_UNSUPPORTED');
  }
  const source = ordinaryPage(raw);
  const frame = ordinaryPage(frameUrl);
  const frameId = info.frameId ?? 0;
  if (!source || !frame || source.href.length > 8192 || frame.href.length > 8192 ||
      !Number.isSafeInteger(frameId) || frameId < 0) throw issue('SOURCE_UNSUPPORTED');
  return { url: source.href, frame: frame.href, frameId };
}

function siteUrl(raw) {
  const url = ordinaryPage(raw);
  if (url) url.hostname = url.hostname.replace(/\.$/, '');
  return url;
}

function closed(value, allowed) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype ||
    Object.keys(value).some(key => !allowed.includes(key))) throw issue('MANIFEST_INVALID');
}

function manifestJSON(text, bomAllowed) {
  if (typeof text !== 'string' || text.length > manifestLimit ||
      new TextEncoder().encode(text).length > manifestLimit) throw issue('MANIFEST_SIZE');
  try {
    return JSON.parse(bomAllowed ? text.replace(/^\uFEFF/, '') : text);
  } catch {
    throw issue('MANIFEST_INVALID');
  }
}

export function normalizeSite(site) {
  closed(site, site?.kind === 'all' ? ['kind'] : ['kind', 'value']);
  const { kind, value } = site;
  if (kind === 'all') return { kind };
  if (typeof value !== 'string' || !value.trim() || value.length > 2048) throw issue('MANIFEST_INVALID');
  if (kind === 'url') {
    const url = siteUrl(value);
    if (!url) throw issue('MANIFEST_INVALID');
    return { kind, value: url.href };
  }
  if (!['host', 'domain'].includes(kind) || /[\s:/@?#\\]/u.test(value.trim())) throw issue('MANIFEST_INVALID');
  const url = siteUrl('https://' + value.trim());
  if (!url) throw issue('MANIFEST_INVALID');
  return { kind, value: url.hostname };
}

function validateLocal(target) {
  if (typeof target?.provider === 'string' && target.provider !== 'local') throw issue('PROVIDER_UNSUPPORTED');
  closed(target, ['provider']);
  if (target.provider !== 'local') throw issue('MANIFEST_INVALID');
}

function normalizeRule(rule) {
  closed(rule, ['name', 'active', 'websites', 'destinations', 'shortcut']);
  if (typeof rule.name !== 'string' || !rule.name.trim() || rule.name.length > 256 ||
      typeof rule.active !== 'boolean' || !Array.isArray(rule.websites) ||
      !Array.isArray(rule.destinations) || !rule.destinations.length ||
      (Object.hasOwn(rule, 'shortcut') && rule.shortcut !== null && !commands.includes(rule.shortcut))) {
    throw issue('MANIFEST_INVALID');
  }
  rule.destinations.forEach(validateLocal);
  const websites = [...new Map(rule.websites.map(site => {
    const normalized = normalizeSite(site);
    return [JSON.stringify(normalized), normalized];
  })).values()];
  return {
    name: rule.name.trim(), active: rule.active, websites, destinations: [{ provider: 'local' }],
    ...(rule.shortcut ? { shortcut: rule.shortcut } : {})
  };
}

function cardCount(config, command) {
  return config.rules.filter((rule, index) => index !== config.automaticRule &&
    rule.active && (!rule.shortcut || rule.shortcut === command)).length;
}

export const initialScreenshot = () => (
  { schemaVersion: 1, dedup: true, diagnosticsEnabled: true, defaultHandled: false, activeCardLimit: 3, rules: [] }
);

export function screenshotManifest(text, priorLimit = 3) {
  const raw = manifestJSON(text, true);
  closed(raw, ['schemaVersion', 'rules', 'dedup', 'diagnosticsEnabled', 'defaultHandled',
    'defaultTarget', 'automaticRule', 'defaultRule', 'defaultOrigin', 'activeCardLimit']);
  const { schemaVersion, rules, dedup = true, diagnosticsEnabled = true, defaultHandled = false,
    automaticRule, defaultRule, activeCardLimit = priorLimit } = raw;
  if (schemaVersion !== 1) throw issue('MANIFEST_VERSION_UNSUPPORTED');
  if (!Array.isArray(rules) || !Number.isSafeInteger(activeCardLimit) || activeCardLimit < 1 ||
      [dedup, diagnosticsEnabled, defaultHandled].some(value => typeof value !== 'boolean') ||
      [automaticRule, defaultRule].some(value => value !== undefined &&
        (!Number.isSafeInteger(value) || value < 0 || value >= rules.length)) ||
      (defaultRule !== undefined && (defaultRule === automaticRule || Object.hasOwn(raw, 'defaultTarget')))) {
    throw issue('MANIFEST_INVALID');
  }
  if (Object.hasOwn(raw, 'defaultOrigin')) throw issue('PROVIDER_UNSUPPORTED');
  const normalized = {
    schemaVersion, dedup, diagnosticsEnabled, defaultHandled, activeCardLimit,
    ...(defaultRule === undefined ? {} : { defaultRule }),
    ...(automaticRule === undefined ? {} : { automaticRule }),
    rules: rules.map(normalizeRule)
  };
  if (Object.hasOwn(raw, 'defaultTarget') && raw.defaultTarget !== null) {
    validateLocal(raw.defaultTarget);
    normalized.defaultRule = 0;
    if (automaticRule !== undefined) normalized.automaticRule++;
    normalized.rules.unshift({
      name: 'Default Screenshots', active: true, websites: [], destinations: [{ provider: 'local' }]
    });
  }
  if (commands.some(command => cardCount(normalized, command) > activeCardLimit)) {
    throw issue('SCREENSHOT_CARD_LIMIT_EXCEEDED');
  }
  return normalized;
}

const show = { simple: true, nested: true, depth: false, flat: false };
const providerVisibility = { cloudflare: true, 'google-drive': true, dropbox: true, onedrive: true };

export const initialMenu = version => ({
  kind: 'click2cloud.menu-manifest', schemaVersion: 1, purpose: 'personal-restore',
  exportedProductVersion: version, bindings: [], simple: [], narrow: [], depth: [],
  preferences: { show: { ...show }, providerVisibility: { ...providerVisibility }, placement: {}, defaultTarget: null }
});

export function menuManifest(text, version) {
  const raw = manifestJSON(text, false);
  closed(raw, Object.keys(initialMenu(version)));
  if (raw.schemaVersion !== 1) throw issue('MANIFEST_VERSION_UNSUPPORTED');
  if (raw.kind !== 'click2cloud.menu-manifest' || raw.purpose !== 'personal-restore' ||
      typeof raw.exportedProductVersion !== 'string' || !raw.exportedProductVersion.trim() ||
      raw.exportedProductVersion.length > 32 || /[\x00-\x1f\x7f]/u.test(raw.exportedProductVersion)) {
    throw issue('MANIFEST_INVALID');
  }
  for (const field of ['bindings', 'simple', 'narrow', 'depth']) {
    if (!Array.isArray(raw[field])) throw issue('MANIFEST_INVALID');
    if (raw[field].length) throw issue('MENU_SCOPE_UNSUPPORTED');
  }
  const prefs = raw.preferences;
  if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) throw issue('MANIFEST_INVALID');
  const fields = ['show', 'providerVisibility', 'placement', 'defaultTarget'];
  if (!fields.every(field => Object.hasOwn(prefs, field))) throw issue('MANIFEST_INVALID');
  if (Object.keys(prefs).some(field => !fields.includes(field)) || prefs.defaultTarget !== null) {
    throw issue('MENU_SCOPE_UNSUPPORTED');
  }
  closed(prefs.placement, []);
  for (const [field, defaults] of Object.entries({ show, providerVisibility })) {
    closed(prefs[field], Object.keys(defaults));
    if (Object.keys(defaults).some(key => typeof prefs[field][key] !== 'boolean')) throw issue('MANIFEST_INVALID');
  }
  return {
    ...initialMenu(version),
    preferences: {
      show: Object.fromEntries(Object.keys(show).map(key => [key, prefs.show[key]])),
      providerVisibility: Object.fromEntries(Object.keys(providerVisibility).map(key => [key, prefs.providerVisibility[key]])),
      placement: {}, defaultTarget: null
    }
  };
}

export function matchingScreenshotRules(config, revision, rawUrl, command) {
  const url = siteUrl(rawUrl);
  if (!url) throw issue('SCREENSHOT_PAGE_UNSUPPORTED');
  if (!commands.includes(command)) throw issue('SCREENSHOT_COMMAND_UNSUPPORTED');
  if (revision === 0) return [Object.freeze([])];
  if (cardCount(config, command) > (config.activeCardLimit ?? 3)) throw issue('SCREENSHOT_CARD_LIMIT_EXCEEDED');
  const matches = config.rules.flatMap((rule, index) =>
    index !== config.automaticRule && rule.active && (!rule.shortcut || rule.shortcut === command) &&
    (!rule.websites.length || rule.websites.some(entry => {
      const site = config.schemaVersion === 2 ? normalizeSite(entry) : entry;
      return site.kind === 'all' || (site.kind === 'url' ? site.value === url.href : site.value === url.hostname ||
        (site.kind === 'domain' && url.hostname.endsWith('.' + site.value)));
    })) ? [index] : []);
  if (config.schemaVersion === 2 && config.defaultTarget) matches.unshift(-1);
  if (!matches.length) throw issue('SCREENSHOT_NO_MATCHING_RULES');
  return matches;
}

export function screenshotPlan(config, revision, rawUrl, command) {
  const matches = matchingScreenshotRules(config, revision, rawUrl, command);
  if (revision === 0) return matches;
  return config.dedup ? [matches] : matches.map(index => [index]);
}
