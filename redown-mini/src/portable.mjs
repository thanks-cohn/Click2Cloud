import { commands, initialMenu, issue, manifestLimit, ordinaryPage, screenshotManifest } from './contract.mjs';
import { inactivePreference, preferenceFields, validPreference } from './menu-preferences.mjs';
import { defaultLocalDownloads, dropboxBlock, onedriveBlock, googleDrive, localDownloads } from './destinations.mjs';

const text = (value, max = Infinity) =>
  typeof value === 'string' && Boolean(value) && value.length <= max && !/[\x00-\x1f\x7f]/u.test(value);
const integer = (value, min) => Number.isSafeInteger(value) && value >= min;
const plain = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
const enumOf = (value, values) => values.includes(value);
const showFields = ['simple', 'nested', 'depth', 'flat'];
const providerFields = ['cloudflare', 'google-drive', 'dropbox', 'onedrive'];

function requireField(valid, field, code = 'MANIFEST_INVALID') {
  if (!valid) throw Object.assign(issue(code), { field });
}

function record(value, fields, required, path) {
  requireField(plain(value), path);
  for (const key of Object.keys(value)) requireField(fields.includes(key), path + '.' + key);
  for (const key of required) requireField(Object.hasOwn(value, key), path + '.' + key);
}

function optional(value, key, predicate, path) {
  if (Object.hasOwn(value, key)) requireField(predicate(value[key]), path + '.' + key);
}

function parse(kind, input) {
  requireField(typeof input === 'string' && input.length > 0, '$');
  requireField(input.length <= manifestLimit && new TextEncoder().encode(input).length <= manifestLimit, '$', 'MANIFEST_SIZE');
  let parsed;
  try { parsed = JSON.parse(kind === 'screenshot' ? input.replace(/^\uFEFF/u, '') : input); }
  catch { requireField(false, '$'); }
  const stack = [[parsed, 0, '$']];
  let nodes = 0;
  while (stack.length) {
    const [value, depth, path] = stack.pop();
    if (kind === 'menu') requireField(++nodes <= 100000 && depth <= 16, path);
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        requireField(!['__proto__', 'prototype', 'constructor'].includes(key), path);
        // The format record validators report field paths. The structural
        // walker uses a fixed depth label to keep hostile keys out of errors.
        stack.push([child, depth + 1, '$']);
      }
    }
  }
  requireField(plain(parsed), '$');
  requireField([1, 2].includes(parsed.schemaVersion), '$.schemaVersion',
    Number.isSafeInteger(parsed.schemaVersion) ? 'MANIFEST_VERSION_UNSUPPORTED' : 'MANIFEST_INVALID');
  return parsed;
}

function prefix(value, path, canonical) {
  requireField(typeof value === 'string' && !value.startsWith('/') && !/[\\\x00]/u.test(value), path);
  const base = value.endsWith('/') ? value.slice(0, -1) : value;
  requireField((!base || base.split('/').every(part => part && part !== '.' && part !== '..')) &&
    new TextEncoder().encode(base).length <= 1024, path);
  requireField(!canonical || !base || value.endsWith('/'), path);
}

function screenshotTarget(value, path) {
  const provider = value?.provider;
  const allowed = provider === 'local' ? ['provider'] : provider === 'cloudflare'
    ? ['provider', 'accountId', 'bucketName', 'prefix'] : ['provider', 'accountId', 'rootId', 'location'];
  record(value, allowed, ['provider'], path);
  requireField(enumOf(provider, ['local', 'cloudflare', 'google', 'dropbox', 'onedrive']), path + '.provider');
  if (provider === 'local') return;
  requireField(text(value.accountId, provider === 'cloudflare' ? Infinity : 1024), path + '.accountId');
  if (provider === 'cloudflare') {
    requireField(text(value.bucketName), path + '.bucketName');
    prefix(value.prefix ?? '', path + '.prefix', false);
    return;
  }
  if (provider === 'onedrive' || Object.hasOwn(value, 'rootId')) {
    requireField(provider !== 'google' && text(value.rootId, 1024), path + '.rootId');
  }
  optional(value, 'location', entry => enumOf(entry, ['general-cloud', 'redown-folder']), path);
}

function screenshot(raw) {
  const fields = ['schemaVersion', 'rules', 'dedup', 'diagnosticsEnabled', 'defaultHandled', 'defaultTarget',
    'automaticRule', 'defaultRule', 'defaultOrigin', 'activeCardLimit'];
  record(raw, fields, ['schemaVersion', 'rules'], '$');
  requireField(Array.isArray(raw.rules), '$.rules');
  for (const key of ['dedup', 'diagnosticsEnabled', 'defaultHandled']) optional(raw, key, value => typeof value === 'boolean', '$');
  for (const key of ['automaticRule', 'defaultRule']) optional(raw, key, value => integer(value, 0) && value < raw.rules.length, '$');
  if (raw.defaultRule !== undefined) {
    requireField(raw.defaultRule !== raw.automaticRule && !Object.hasOwn(raw, 'defaultTarget'), '$.defaultRule');
  }
  optional(raw, 'activeCardLimit', value => integer(value, 1), '$');
  if (raw.defaultTarget != null) screenshotTarget(raw.defaultTarget, '$.defaultTarget');
  for (const [index, rule] of raw.rules.entries()) {
    const path = '$.rules[' + index + ']';
    const required = ['name', 'active', 'websites', 'destinations'];
    record(rule, [...required, 'shortcut'], required, path);
    requireField(typeof rule.name === 'string' && Boolean(rule.name.trim()), path + '.name');
    requireField(typeof rule.active === 'boolean', path + '.active');
    optional(rule, 'shortcut', value => value === null || commands.includes(value), path);
    requireField(Array.isArray(rule.websites), path + '.websites');
    for (const [i, site] of rule.websites.entries()) {
      const field = path + '.websites[' + i + ']';
      const keys = site?.kind === 'all' ? ['kind'] : ['kind', 'value'];
      record(site, keys, keys, field);
      if (site.kind === 'all') continue;
      requireField(typeof site.value === 'string', field + '.value');
      if (site.kind === 'url') requireField(ordinaryPage(site.value), field + '.value');
      else requireField(enumOf(site.kind, ['host', 'domain']) && site.value.trim() &&
        !/[\s:/@?#\\]/u.test(site.value.trim()) && ordinaryPage('https://' + site.value.trim()), field + '.value');
    }
    requireField(Array.isArray(rule.destinations) && rule.destinations.length > 0, path + '.destinations');
    for (const [i, target] of rule.destinations.entries()) screenshotTarget(target, path + '.destinations[' + i + ']');
  }
  if (raw.defaultOrigin !== undefined) {
    const [target, ...others] = raw.rules[raw.defaultRule]?.destinations ?? [];
    requireField(raw.defaultOrigin === 'first-connection' && target && !others.length &&
      (target.provider === 'cloudflare' ? target.bucketName === 'redown' && target.prefix?.replace(/\/?$/u, '/') === 'screenshots/'
        : target.provider !== 'local' && target.location === 'redown-folder'), '$.defaultOrigin');
  }
}

function unique(seen, value, path) {
  requireField(!seen.has(value), path);
  seen.add(value);
}

function menuRoutes(raw) {
  const bindings = new Map();
  const scopes = new Set();
  requireField(Array.isArray(raw.bindings) && raw.bindings.length <= 4096, '$.bindings');
  for (const [index, binding] of raw.bindings.entries()) {
    const path = '$.bindings[' + index + ']';
    const fields = ['slot', 'provider', 'accountHint', 'connectionHint', 'bucketName'];
    record(binding, fields, fields, path);
    for (const field of fields) requireField(text(binding[field], 256), path + '.' + field);
    requireField(!bindings.has(binding.slot), path + '.slot');
    unique(scopes, JSON.stringify(fields.slice(1).map(field => binding[field])), path);
    bindings.set(binding.slot, binding);
  }

  function target(value, path) {
    record(value, ['slot', 'prefix'], ['slot', 'prefix'], path);
    requireField(bindings.has(value.slot), path + '.slot');
    requireField(typeof value.prefix === 'string' && value.prefix.length <= 2048, path + '.prefix');
    prefix(value.prefix, path + '.prefix', true);
  }
  const ids = new Set();
  let count = 0;
  for (const mode of ['simple', 'narrow', 'depth']) {
    const group = raw[mode];
    requireField(Array.isArray(group) && (count += group.length) <= 4096, '$.' + mode);
    const used = new Set();
    const presentations = new Set();
    for (const [index, route] of group.entries()) {
      const path = '$.' + mode + '[' + index + ']';
      if (mode === 'depth') {
        record(route, ['target', 'maxDepth', 'hidden'], ['target', 'maxDepth'], path);
        target(route.target, path + '.target');
        requireField(route.target.prefix === '', path + '.target.prefix');
        requireField(integer(route.maxDepth, 1), path + '.maxDepth');
        unique(used, route.target.slot, path + '.target');
      } else {
        const fields = ['id', 'target', 'label', 'hidden', 'quick', 'order', 'levels', 'presentationId'];
        record(route, mode === 'narrow' ? [...fields, 'visibilityMode'] : fields, ['id', 'target'], path);
        requireField(text(route.id, 128), path + '.id');
        unique(ids, route.id, path + '.id');
        target(route.target, path + '.target');
        if (mode === 'simple') unique(used, JSON.stringify([route.target.slot, route.target.prefix]), path + '.target');
        optional(route, 'label', value => text(value, 256), path);
        optional(route, 'quick', value => typeof value === 'boolean', path);
        optional(route, 'order', value => integer(value, 0), path);
        optional(route, 'visibilityMode', value => enumOf(value, ['all', 'hide-all', 'custom']), path);
        if (Object.hasOwn(route, 'presentationId')) {
          requireField(text(route.presentationId, 128), path + '.presentationId');
          unique(presentations, route.presentationId, path + '.presentationId');
        }
        if (Object.hasOwn(route, 'levels')) {
          requireField(plain(route.levels) && Object.keys(route.levels).length <= 256, path + '.levels');
          const components = route.target.prefix.split('/').slice(0, -1);
          const ancestors = new Set(['', ...components.map((_, i) => components.slice(0, i + 1).join('/') + '/')]);
          for (const [name, level] of Object.entries(route.levels)) {
            requireField(ancestors.has(name), path + '.levels');
            record(level, ['label', 'hidden'], [], path + '.levels');
            optional(level, 'label', value => text(value, 256), path + '.levels');
            optional(level, 'hidden', value => typeof value === 'boolean', path + '.levels');
          }
        }
      }
      optional(route, 'hidden', value => typeof value === 'boolean', path);
    }
  }
  return target;
}

function menuPreferences(prefs, target) {
  const path = '$.preferences';
  const core = ['show', 'providerVisibility', 'placement', 'defaultTarget'];
  const extra = ['theme', 'view', 'explorerLayout', 'autoOpenAttention', 'menuCustomized', 'favorites',
    'localRouting', 'recovery', 'localPreferences'];
  record(prefs, [...core, ...extra], core, path);
  for (const [key, fields] of [['show', showFields], ['providerVisibility', providerFields]]) {
    record(prefs[key], fields, fields, path + '.' + key);
    for (const field of fields) requireField(typeof prefs[key][field] === 'boolean', path + '.' + key + '.' + field);
  }
  requireField(plain(prefs.placement), path + '.placement');
  for (const [key, value] of Object.entries(prefs.placement)) {
    requireField(text(key, 256) && enumOf(value, ['direct', 'other']), path + '.placement');
  }
  if (prefs.defaultTarget !== null) target(prefs.defaultTarget, path + '.defaultTarget');
  optional(prefs, 'theme', value => enumOf(value, ['dark', 'light']), path);
  optional(prefs, 'view', value => enumOf(value, ['grid', 'details', 'list']), path);
  for (const key of ['autoOpenAttention', 'menuCustomized', 'localRouting']) optional(prefs, key, value => typeof value === 'boolean', path);
  optional(prefs, 'favorites', value => Array.isArray(value) &&
    value.every(item => typeof item === 'string' && item.length <= 256), path);
  if (prefs.explorerLayout !== undefined) {
    const fields = ['split', 'toolbarRows'];
    record(prefs.explorerLayout, fields, fields, path + '.explorerLayout');
    const { split, toolbarRows } = prefs.explorerLayout;
    requireField(Number.isFinite(split) && split >= 0 && split <= 100, path + '.explorerLayout.split');
    requireField(integer(toolbarRows, 1) && toolbarRows <= 7, path + '.explorerLayout.toolbarRows');
  }
  if (prefs.recovery !== undefined) {
    const fields = ['cadence', 'simple', 'nested', 'location'];
    record(prefs.recovery, fields, fields, path + '.recovery');
    requireField(enumOf(prefs.recovery.cadence, ['weekly', 'daily']), path + '.recovery.cadence');
    requireField(enumOf(prefs.recovery.location, ['automatic', 'documents']), path + '.recovery.location');
    for (const key of ['simple', 'nested']) requireField(typeof prefs.recovery[key] === 'boolean', path + '.recovery.' + key);
  }
  if (prefs.localPreferences !== undefined) {
    record(prefs.localPreferences, preferenceFields, [], path + '.localPreferences');
    for (const [key, value] of Object.entries(prefs.localPreferences)) {
      requireField(validPreference(key, value), path + '.localPreferences.' + key);
    }
  }
}

function inspectLegacy(kind, raw, version, priorLimit) {
  let value = null;
  const unavailable = [];
  const inactive = [];
  if (kind === 'screenshot') {
    screenshot(raw);
    // Explicit Regular Google targets already carry a location and actor.
    // Compile those rules for the same routing path, retaining the original
    // v1 text as the active export and Undo source.
    const targets = targetsOf(raw).map(([target]) => target);
    if (targets.some(target => ['google','dropbox'].includes(target.provider)) &&
        targets.every(target => target.provider === 'local' || ((target.provider === 'google' || (target.provider === 'dropbox' && target.rootId)) && target.location))) {
      const compiled = { ...structuredClone(raw), schemaVersion: 2, localDownloads: defaultLocalDownloads() };
      for (const [target] of targetsOf(compiled)) if (target.provider === 'local') target.positionId = 'redown';
      return extended(kind, compiled, version, priorLimit);
    }
    for (const [index, rule] of raw.rules.entries()) {
      if (rule.destinations.some(target => target.provider !== 'local')) unavailable.push('$.rules[' + index + '].destinations');
    }
    if (raw.defaultTarget && raw.defaultTarget.provider !== 'local') unavailable.push('$.defaultTarget');
    if (!unavailable.length) {
      try { value = screenshotManifest(JSON.stringify(raw), priorLimit); }
      catch (error) {
        if (error.code === 'SCREENSHOT_CARD_LIMIT_EXCEEDED') throw Object.assign(error, { field: '$.activeCardLimit' });
        if (error.code !== 'MANIFEST_INVALID') throw error;
        unavailable.push('$.rules');
      }
    }
  } else {
    const fields = Object.keys(initialMenu(version));
    record(raw, fields, fields, '$');
    requireField(raw.kind === 'click2cloud.menu-manifest', '$.kind');
    requireField(raw.purpose === 'personal-restore', '$.purpose');
    requireField(text(raw.exportedProductVersion, 32), '$.exportedProductVersion');
    menuPreferences(raw.preferences, menuRoutes(raw));
    for (const key of ['bindings', 'simple', 'narrow', 'depth']) if (raw[key].length) unavailable.push('$.' + key);
    if (raw.preferences.defaultTarget) unavailable.push('$.preferences.defaultTarget');
    if (Object.keys(raw.preferences.placement).length) unavailable.push('$.preferences.placement');
    const core = ['show', 'providerVisibility', 'placement', 'defaultTarget'];
    const passiveDefaults = {
      theme: pref => pref === 'dark', view: pref => pref === 'grid',
      explorerLayout: pref => pref.split === 46 && pref.toolbarRows === 1,
      autoOpenAttention: pref => pref === true, menuCustomized: () => true,
      favorites: pref => pref.length === 0, localRouting: () => true,
      recovery: pref => pref.cadence === 'weekly' && pref.simple && pref.nested && pref.location === 'automatic',

    };
    for (const [key, pref] of Object.entries(raw.preferences)) {
      if (core.includes(key)) continue;
      const path = '$.preferences.' + key;
      if (key === 'localPreferences') {
        for (const [field, value] of Object.entries(pref)) {
          const selected = inactivePreference(field, value) ? inactive : unavailable;
          selected.push(path + '.' + field);
        }
      } else if (passiveDefaults[key](pref)) inactive.push(path);
      else unavailable.push(path);
    }
    if (!unavailable.length) value = { ...initialMenu(version),
      preferences: Object.fromEntries(core.map(key => [key, raw.preferences[key]])) };
  }
  return { value, unavailable, inactive };
}

const targetsOf = raw => [
  ...raw.rules.flatMap((rule, index) => rule.destinations.map((target, i) => [target, ['rules', index, 'destinations', i]])),
  ...(raw.defaultTarget ? [[raw.defaultTarget, ['defaultTarget']]] : [])
];

function locate(value, path) {
  return path.reduce((entry, key) => entry?.[key], value);
}

function extended(kind, raw, version, priorLimit) {
  const legacy = structuredClone(raw);
  legacy.schemaVersion = 1;
  delete legacy.localDownloads;
  delete legacy.googleDrive;
  delete legacy.dropbox;
  if (Object.hasOwn(raw, 'dropbox')) {
    requireField(kind === 'menu', '$.dropbox');
    try { dropboxBlock(raw.dropbox); } catch { requireField(false, '$.dropbox'); }
  }
  delete legacy.onedrive;
  if (Object.hasOwn(raw, 'onedrive')) {
    requireField(kind === 'menu', '$.onedrive');
    try { onedriveBlock(raw.onedrive); } catch { requireField(false, '$.onedrive'); }
  }
  requireField(Object.hasOwn(raw, 'localDownloads'), '$.localDownloads');
  try { localDownloads(raw.localDownloads); }
  catch { requireField(false, '$.localDownloads'); }
  if (kind === 'menu' && Object.hasOwn(raw, 'googleDrive')) {
    try { googleDrive(raw.googleDrive); }
    catch { requireField(false, '$.googleDrive'); }
  } else requireField(!Object.hasOwn(raw, 'googleDrive'), '$.googleDrive');
  const excluded = [];
  const driveReferences = [];
  const unavailable = [];
  const inactive = raw.localDownloads.positions.filter(row => !['general', 'redown'].includes(row.id))
    .map(row => '$.localDownloads.positions.' + row.id);
  if (kind === 'screenshot') {
    requireField(Array.isArray(raw.rules) && raw.rules.every(rule =>
      plain(rule) && Array.isArray(rule.destinations) &&
      Array.isArray(rule.websites)), '$.rules');
    for (const [target, path] of targetsOf(raw)) {
      const field = '$.' + path.join('.');
      if (target?.provider === 'local') {
        record(target, ['provider', 'positionId'], ['provider', 'positionId'], field);
        const row = raw.localDownloads.positions.find(position => position.id === target.positionId);
        requireField(Boolean(row), field + '.positionId');
        if (!row.enabled || !['general', 'redown'].includes(row.id)) unavailable.push(field);
        delete locate(legacy, path).positionId;
        excluded.push({ path, positionId: target.positionId });
      } else if (target?.provider === 'onedrive') {
        if (Object.hasOwn(target,'driveId')) {
          requireField(text(target.driveId,512),field+'.driveId');
          delete locate(legacy,path).driveId;
          driveReferences.push({path,driveId:target.driveId});
        }
        if (!target.location || !target.driveId) unavailable.push(field);
      } else if (!target?.location || !(target.provider === 'google' || (target.provider === 'dropbox' && target.rootId))) unavailable.push(field);
    }
    screenshot(legacy);
    const limit = raw.activeCardLimit ?? priorLimit;
    requireField(commands.every(command => raw.rules.filter((rule, index) => index !== raw.automaticRule &&
      rule.active && (!rule.shortcut || rule.shortcut === command)).length + (raw.defaultTarget ? 1 : 0) <= limit),
    '$.activeCardLimit', 'SCREENSHOT_CARD_LIMIT_EXCEEDED');
  } else {
    const old = inspectLegacy(kind, legacy, version, priorLimit);
    unavailable.push(...old.unavailable);
    inactive.push(...old.inactive);
  }
  return { legacy, excluded, driveReferences, value: raw, unavailable, inactive };
}

export function inspectManifest(kind, input, { version = '0.1.0', priorLimit = 3 } = {}) {
  requireField(['screenshot', 'menu'].includes(kind), '$.kind');
  const raw = parse(kind, input);
  if (raw.schemaVersion === 1) return inspectLegacy(kind, raw, version, priorLimit);
  const { value, unavailable, inactive } = extended(kind, raw, version, priorLimit);
  return { value, unavailable, inactive };
}

const canonical = value => JSON.stringify(value, (_key, entry) => plain(entry)
  ? Object.fromEntries(Object.keys(entry).sort().map(key => [key, entry[key]])) : entry);
async function checksum(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
}

export async function convertManifest(kind, input) {
  requireField(['screenshot', 'menu'].includes(kind), '$.kind');
  const raw = parse(kind, input);
  requireField(raw.schemaVersion === 2, '$.schemaVersion');
  const { legacy, excluded, driveReferences } = extended(kind, raw, '0.1.7', 3);
  const projection = canonical(legacy);
  const extraction = { schemaVersion: 1, kind, localDownloads: raw.localDownloads,
    ...(raw.onedrive && {onedrive:raw.onedrive}), ...(driveReferences.length && {driveReferences}),
    ...(raw.dropbox && {dropbox:raw.dropbox}), ...(raw.googleDrive && { googleDrive: raw.googleDrive }), localReferences: excluded,
    legacySha256: await checksum(projection), extendedSha256: await checksum(canonical(raw)) };
  return { projection, extraction: canonical(extraction), receipt: {
    from: 2, to: 1, legacySha256: extraction.legacySha256, extendedSha256: extraction.extendedSha256,
    included: Object.keys(legacy).sort(), excluded: [
      { field: 'localDownloads', reason: 'LEGACY_SCHEMA_CLOSED' },
      ...(raw.dropbox ? [{field:'dropbox',reason:'LEGACY_SCHEMA_CLOSED'}] : []),
      ...(raw.onedrive ? [{field:'onedrive',reason:'LEGACY_SCHEMA_CLOSED'}] : []),
      ...(raw.googleDrive ? [{ field: 'googleDrive', reason: 'LEGACY_SCHEMA_CLOSED' }] : []),
      ...driveReferences.map(({path}) => ({field:path.join('.')+'.driveId',reason:'LEGACY_SCHEMA_CLOSED'})),
      ...excluded.map(({ path }) => ({ field: path.join('.') + '.positionId', reason: 'LEGACY_LOCAL_IS_IMPLICIT' }))
    ]
  } };
}

export async function recombineManifest(kind, projection, extractionText) {
  requireField(['screenshot', 'menu'].includes(kind), '$.kind');
  const raw = parse(kind, projection);
  requireField(raw.schemaVersion === 1, '$.schemaVersion');
  inspectLegacy(kind, raw, '0.1.7', 3);
  requireField(typeof extractionText === 'string' && extractionText.length <= manifestLimit, '$.extraction');
  let extraction;
  try { extraction = JSON.parse(extractionText); }
  catch { requireField(false, '$.extraction'); }
  record(extraction, ['schemaVersion', 'kind', 'localDownloads', 'googleDrive', 'dropbox', 'onedrive', 'driveReferences', 'localReferences', 'legacySha256', 'extendedSha256'],
    ['schemaVersion', 'kind', 'localDownloads', 'localReferences', 'legacySha256', 'extendedSha256'], '$.extraction');
  requireField(extraction.kind === kind && extraction.schemaVersion === 1 && Array.isArray(extraction.localReferences) &&
    await checksum(canonical(raw)) === extraction.legacySha256, '$.extraction', 'MANIFEST_CONVERSION_CONFLICT');
  const allowed = new Map(kind === 'screenshot' ? targetsOf(raw).filter(([target]) => target.provider === 'local')
    .map(([target, path]) => [JSON.stringify(path), target]) : []);
  for (const ref of extraction.localReferences) {
    record(ref, ['path', 'positionId'], ['path', 'positionId'], '$.extraction.localReferences');
    const key = JSON.stringify(ref.path);
    requireField(allowed.has(key), '$.extraction.localReferences', 'MANIFEST_CONVERSION_CONFLICT');
    allowed.get(key).positionId = ref.positionId;
    allowed.delete(key);
  }
  if (Object.hasOwn(extraction,'driveReferences')) {
    requireField(kind === 'screenshot' && Array.isArray(extraction.driveReferences),'$.extraction.driveReferences');
    const actors = new Map(targetsOf(raw).filter(([t]) => t.provider === 'onedrive').map(([t,p]) => [JSON.stringify(p),t]));
    for (const ref of extraction.driveReferences) {
      record(ref,['path','driveId'],['path','driveId'],'$.extraction.driveReferences');
      const key = JSON.stringify(ref.path);
      requireField(actors.has(key),'$.extraction','MANIFEST_CONVERSION_CONFLICT');
      actors.get(key).driveId = ref.driveId;
      actors.delete(key);
    }
  }
  raw.schemaVersion = 2;
  raw.localDownloads = extraction.localDownloads;
  if (Object.hasOwn(extraction, 'dropbox')) raw.dropbox = extraction.dropbox;
  if (Object.hasOwn(extraction, 'onedrive')) raw.onedrive = extraction.onedrive;
  if (Object.hasOwn(extraction, 'googleDrive')) raw.googleDrive = extraction.googleDrive;
  const text = canonical(raw);
  requireField(await checksum(text) === extraction.extendedSha256, '$.extraction', 'MANIFEST_CONVERSION_CONFLICT');
  inspectManifest(kind, text);
  return { text, sha256: extraction.extendedSha256 };
}

export function compareManifests(kind, left, right) {
  inspectManifest(kind, left);
  inspectManifest(kind, right);
  const a = parse(kind, left);
  const b = parse(kind, right);
  return { equal: canonical(a) === canonical(b), leftVersion: a.schemaVersion, rightVersion: b.schemaVersion };
}
