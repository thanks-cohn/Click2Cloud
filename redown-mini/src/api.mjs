import { issue, manifestLimit } from './contract.mjs';
import { compareManifests, convertManifest, inspectManifest, recombineManifest } from './portable.mjs';
import { defaultDropbox, defaultOneDrive, defaultGoogleDrive, defaultLocalDownloads, providerPositions, screenshotOutputs, usesDefaultScreenshot, wantsFolder } from './destinations.mjs';

export const apiVersion = 1;
const choice = (...choices) => ({ enum: choices });
const kind = choice('screenshot', 'menu');
const manifestText = { type: 'string', minLength: 1, maxLength: manifestLimit };
const token = { type: 'string', minLength: 1, maxLength: 80, pattern: '^[a-z0-9-]+$' };
const revision = { type: 'integer', minimum: 0 };
const setting = choice('screenshot.dedup', 'screenshot.diagnosticsEnabled', 'screenshot.activeCardLimit');
const boolean = { type: 'boolean' };
const settings = {
  'screenshot.dedup': { field: 'dedup', type: boolean, description: 'Combine matching Local screenshot rules into one output.' },
  'screenshot.diagnosticsEnabled': { field: 'diagnosticsEnabled', type: boolean, description: 'Portable diagnostics preference. Mini retains the Local receipts required for reconciliation.' },
  'screenshot.activeCardLimit': { field: 'activeCardLimit', type: { type: 'integer', minimum: 1 }, description: 'Maximum active user cards per screenshot binding.' }
};

const operations = {
  help: ['read', {}, [], 'List operation schemas and availability.'],
  status: ['read', {}, [], 'Read versions, assignments, active and staged readiness and recent activity.'],
  'manifest.list': ['read', {}, [], 'List both portable formats and their supported versions.'],
  'manifest.validate': ['read', { kind, text: manifestText }, ['kind', 'text'], 'Validate portable intent and report Local availability.'],
  'manifest.convert': ['read', { kind, text: manifestText }, ['kind', 'text'], 'Project v2 to v1 with reversible extraction.'],
  'manifest.recombine': ['read', { kind, text: manifestText, extraction: manifestText }, ['kind', 'text', 'extraction'], 'Recombine an unchanged projection and extraction.'],
  'manifest.compare': ['read', { kind, text: manifestText, other: manifestText }, ['kind', 'text', 'other'], 'Compare canonical Manifest documents.'],
  'manifest.preview': ['stage', { kind, text: manifestText }, ['kind', 'text'], 'Stage a validated original-format document without activation.'],
  'manifest.apply': ['write', { kind, target: token, revision, confirmed: choice(true), allowPartial: choice(true) },
    ['kind', 'target', 'revision', 'confirmed'], 'Apply an exact, current, supported preview.'],
  'manifest.export': ['read', { kind, view: choice('active', 'staged', 'effective') }, ['kind'], 'Export the requested portable view.'],
  'manifest.discard': ['stage', { kind, target: token, revision }, ['kind', 'target', 'revision'], 'Discard the exact preview.'],
  'manifest.undo': ['write', { kind, target: token, revision, confirmed: choice(true) },
    ['kind', 'target', 'revision', 'confirmed'], 'Restore the previous committed configuration.'],
  'settings.list': ['read', {}, [], 'List typed settings backed by Screenshot Manifest v1.'],
  'settings.get': ['read', { name: setting }, ['name'], 'Read one setting and its current revision.'],
  'settings.set': ['stage', { name: setting, value: { oneOf: [boolean, { type: 'integer', minimum: 1 }] }, revision },
    ['name', 'value', 'revision'], 'Stage a change to one Screenshot setting. Apply via manifest.apply.'],
  'rules.list': ['read', {}, [], 'Read the active Screenshot rules.'],
  'rules.explain': ['read', {
    url: { type: 'string', minLength: 1, maxLength: 8192 },
    command: choice('screenshot.capture.alt-q', 'screenshot.capture.ctrl-shift-y')
  }, ['url', 'command'], 'Explain active Screenshot targets and readiness without capture.'],
  'connections.list': ['read', {}, [], 'Read Local and provider availability.'],
  'screenshot.rules': ['write', { enabled: boolean, revision }, ['enabled', 'revision'], 'Resume or pause imported rules without losing them.'],
  'destinations.set': ['write', { kind, choiceRevision: revision, provider: choice('local', 'google', 'dropbox', 'onedrive'), id: token, enabled: boolean, revision, confirmed: choice(true) },
    ['provider', 'id', 'enabled', 'revision', 'confirmed'], 'Enable or disable one destination without changing its grant.'],
  'dropbox.connect': ['write', { confirmed: choice(true) }, ['confirmed'], 'Authorize Dropbox through Chrome.'],
  'dropbox.disconnect': ['write', { confirmed: choice(true) }, ['confirmed'], 'Forget the Dropbox session.'],
  'dropbox.folder': ['write', { confirmed: choice(true) }, ['confirmed'], 'Verify the Dropbox ReDown folder.'],
  'onedrive.connect': ['write', { confirmed: choice(true) }, ['confirmed'], 'Authorize OneDrive through Chrome.'],
  'onedrive.disconnect': ['write', { confirmed: choice(true) }, ['confirmed'], 'Forget the OneDrive session.'],
  'onedrive.folder': ['write', { confirmed: choice(true) }, ['confirmed'], 'Verify the OneDrive ReDown folder.'],
  'google.connect': ['write', { confirmed: choice(true) }, ['confirmed'], 'Start Chrome-owned consent for Google Drive.'],
  'google.disconnect': ['write', { confirmed: choice(true) }, ['confirmed'], 'Disconnect the current authorization.'],
  'google.folder': ['write', { confirmed: choice(true) }, ['confirmed'], 'Prepare or reconcile the exact managed folder.'],
  'shortcuts.open': ['write', { confirmed: choice(true) }, ['confirmed'], 'Open Chrome shortcut assignment.'],
  'debug.set': ['write', { enabled: boolean, confirmed: choice(true) }, ['enabled', 'confirmed'], 'Set diagnostic visibility locally.'],
  'operations.list': ['read', {}, [], 'Read recorded Local, Google Drive, Dropbox and OneDrive activity.'],
  'operations.reconcile': ['reconcile', {}, [], 'Query Chrome and settle existing operations without new downloads.'],
  'menu.reconcile': ['reconcile', {}, [], 'Project the current native menu and return Chrome acknowledgement.'],
  diagnostics: ['read', { operationId: token }, ['operationId'], 'Read redacted download predicates and build identity.'],
};

const offline = new Set(['help', 'manifest.list', 'manifest.validate', 'manifest.convert', 'manifest.recombine', 'manifest.compare', 'settings.list']);
export const consoleOperations = Object.freeze(['help', 'status', 'diagnostics', 'operations.list']);
const schema = (properties, required) => ({ type: 'object', additionalProperties: false, properties, required });

export const manifests = Object.freeze([
  { kind: 'screenshot', schemaVersion: 1, versions: [1, 2], name: 'Screenshot Manifest' },
  { kind: 'menu', schemaVersion: 1, versions: [1, 2], name: 'Right-Click Menu Manifest' }
]);

export function help() {
  return Object.entries(operations).map(([id, [effect, fields, required, description]]) => ({
    id, version: apiVersion, effect, description, authority: 'extension Shelf',
    offline: offline.has(id), inputSchema: schema(fields, required), response: effect === 'read' ? 'readback' : 'receipt',
    evidence: id.startsWith('manifest.') ? ['X-SSM', 'X-MM']
      : id.includes('operations') || id === 'diagnostics' ? ['XI-LOCAL-PROOF'] : ['X-UI']
  }));
}

function invalid(code, field) {
  throw Object.assign(issue(code), { field });
}

function object(value) {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

function check(spec, value) {
  if (spec.oneOf) return spec.oneOf.filter(option => check(option, value)).length === 1;
  if (spec.enum) return spec.enum.includes(value);
  if (spec.type === 'boolean') return typeof value === 'boolean';
  if (spec.type === 'integer') return Number.isSafeInteger(value) && value >= spec.minimum;
  return typeof value === 'string' && value.length >= spec.minLength && value.length <= spec.maxLength &&
    (!spec.pattern || new RegExp(spec.pattern, 'u').test(value));
}

export function validateRequest(request) {
  if (!object(request) || Object.keys(request).length !== 3 || request.version !== apiVersion ||
      !Object.hasOwn(request, 'version') || typeof request.operation !== 'string' || !Object.hasOwn(request, 'operation') ||
      !Object.hasOwn(request, 'params') || !object(request.params)) invalid('INVALID_REQUEST', '$');
  const { operation, params } = request;
  if (!Object.hasOwn(operations, operation)) invalid('OPERATION_UNSUPPORTED', '$.operation');
  const [, fields, required] = operations[operation];
  for (const key of required) if (!Object.hasOwn(params, key)) invalid('INVALID_REQUEST', '$.params.' + key);
  for (const [key, value] of Object.entries(params)) {
    if (!Object.hasOwn(fields, key)) invalid('INVALID_REQUEST', '$.params');
    if (!check(fields[key], value)) invalid('INVALID_REQUEST', '$.params.' + key);
  }
  if (operation === 'settings.set' && !check(settings[params.name].type, params.value)) {
    invalid('INVALID_REQUEST', '$.params.value');
  }
  return request;
}

export function commandRequest(input) {
  if (typeof input !== 'string' || input.length > 4096) invalid('COMMAND_SIZE', '$');
  const match = /^([a-z]+(?:\.[a-z]+)*)(?:\s+([\s\S]+))?$/u.exec(input.trim());
  if (!match) invalid('COMMAND_INVALID', '$');
  let params = {};
  try { if (match[2]) params = JSON.parse(match[2]); }
  catch { invalid('COMMAND_INVALID', '$.params'); }
  return validateRequest({ version: apiVersion, operation: match[1], params });
}

function readiness(plan) {
  return { ready: Boolean(plan.value), unavailable: plan.unavailable, inactive: plan.inactive };
}

export function runOffline(request) {
  const { operation, params } = validateRequest(request);
  if (!offline.has(operation)) invalid('INSTALLED_OPERATION_REQUIRED', '$.operation');
  if (operation === 'help') return help();
  if (operation === 'manifest.list') return manifests;
  if (operation === 'settings.list') return settings;
  if (operation === 'manifest.convert') return convertManifest(params.kind, params.text);
  if (operation === 'manifest.recombine') return recombineManifest(params.kind, params.text, params.extraction);
  if (operation === 'manifest.compare') return compareManifests(params.kind, params.text, params.other);
  return readiness(inspectManifest(params.kind, params.text));
}

export function createApi({ config, menu, assignments, operations: journal, version, extensionId, google, dropbox, onedrive,
  debug = { get: async () => false, set: async () => { throw issue('OPERATION_UNAVAILABLE'); } }, shortcuts }) {
  const readinessOf = () => ({...google?.readiness(), ...dropbox?.readiness(), ...onedrive?.readiness()});
  const manifest = action => params => config.applyAction({ ...params, action, portable: true,
    ...(action === 'export' && { readiness: readinessOf() }) });
  const statusRow = row => ({ revision: row.revision, undo: row.undo?.id ?? null,
    preview: row.preview && { id: row.preview.id, revision: row.preview.revision,
      ready: Boolean(row.preview.value), unavailable: row.preview.unavailable ?? [], inactive: row.preview.inactive ?? [],
      expires: row.preview.expires } });
  async function prepareDropbox(state) {
    if (dropbox?.status().state !== 'connected' || dropbox.status().folderReady ||
        !wantsFolder(state, readinessOf(), 'dropbox')) return null;
    try { await changeConnection('prepareFolder',dropbox); }
    catch (error) { return error.code ?? 'REDOWN_FOLDER_UNVERIFIED'; }
    return null;
  }
  async function prepareOneDrive(state) {
    if (onedrive?.status().state !== 'connected' || onedrive.status().folderReady ||
        !wantsFolder(state, readinessOf(), 'onedrive')) return null;
    try { await changeConnection('prepareFolder',onedrive); }
    catch (error) { return error.code ?? 'REDOWN_FOLDER_UNVERIFIED'; }
    return null;
  }
  async function prepareSelectedFolder(state) {
    if (google?.status().state !== 'connected' || google.status().folderReady || !wantsFolder(state, readinessOf())) return null;
    try { await changeConnection('prepareFolder'); }
    catch (error) { return error.code ?? 'GOOGLE_FOLDER_UNVERIFIED'; }
    return null;
  }
  async function activation(params, action) {
    const receipt = await manifest(action)(params);
    const state = await config.read();
    const row = state.menu;
    const projected = params.kind === 'menu' ?
      await menu.project(row.revision, row.value, readinessOf()).then(() => true, () => false) : true;
    const errors = await Promise.all([prepareSelectedFolder(state),prepareDropbox(state),prepareOneDrive(state)]);
    const folderError = errors.find(Boolean);
    return { ...receipt, menuReady: projected, ...(folderError && { folderError }) };
  }
  async function changeConnection(action, provider = google) {
    if (!provider) throw issue('GOOGLE_REGISTRATION_REQUIRED');
    try { return await provider[action](); }
    finally {
      // A menu projection failure must not change the result of sign-in.
      await config.read().then(({ menu: row }) => menu.project(row.revision, row.value, readinessOf())).catch(() => {});
    }
  }
  const implementation = {
    help,
    status: async () => {
      const state = await config.read();
      const positions = value => providerPositions(value, readinessOf()).map(({ authority, ...row }) => row);
      return { apiVersion, version, menuReady: menu.ready ? menu.ready(state.menu.revision) : menu.admits('redown-mini.local.' + state.menu.revision, state.menu.revision),
        assignments: await assignments(),
        dropbox: dropbox?.status() ?? {state:'unregistered'}, dropboxSelected:wantsFolder(state, readinessOf(), 'dropbox'),
        onedrive: onedrive?.status() ?? {state:'unregistered'}, onedriveSelected:wantsFolder(state, readinessOf(), 'onedrive'),
        debug: await debug.get(), google: google?.status() ?? { state: 'unregistered' },
        positions: positions(state.menu.value), screenshotPositions: positions(state.screenshot.choices),
        folderSelected: wantsFolder(state, readinessOf()),
        capacity: journal.capacity?.(),
        config: {
          screenshot: { ...statusRow(state.screenshot), choiceRevision: state.screenshot.choiceRevision ?? 0, providerDefaults: usesDefaultScreenshot(state.screenshot),
            hasManifest: state.screenshot.revision > 0 && !state.screenshot.usesProviderDefaults,
            activeRules: state.screenshot.value.rules.filter((rule, index) =>
            rule.active && index !== state.screenshot.value.automaticRule).length },
          menu: { ...statusRow(state.menu),
            topology: menu.topology?.(state.menu.revision, state.menu.value, readinessOf()) ?? null }
        },
        operations: await journal.list() };
    },
    'manifest.list': () => manifests,
    'manifest.validate': async ({ kind, text }) => {
      const state = await config.read();
      return readiness(inspectManifest(kind, text, { version, priorLimit: state.screenshot.value.activeCardLimit }));
    },
    'manifest.convert': ({ kind, text }) => convertManifest(kind, text),
    'manifest.recombine': ({ kind, text, extraction }) => recombineManifest(kind, text, extraction),
    'manifest.compare': ({ kind, text, other }) => compareManifests(kind, text, other),
    'manifest.preview': async params => statusRow({ preview: await manifest('preview')(params) }).preview,
    'manifest.apply': params => activation(params, 'commit'),
    'manifest.export': manifest('export'),
    'manifest.discard': manifest('discard'),
    'manifest.undo': params => activation(params, 'undo'),
    'settings.list': () => settings,
    'settings.get': async ({ name }) => {
      const { screenshot } = await config.read();
      return { name, value: screenshot.value[settings[name].field], revision: screenshot.revision };
    },
    'settings.set': async ({ name, value, revision }) => {
      const { screenshot } = await config.read();
      if (revision !== screenshot.revision) throw issue('CONFIG_REVISION_CHANGED');
      const next = usesDefaultScreenshot(screenshot) ? JSON.parse((await manifest('export')({ kind: 'screenshot', view: 'effective' })).text)
        : screenshot.intent ? JSON.parse(screenshot.intent.replace(/^\uFEFF/u, '')) : structuredClone(screenshot.value);
      next[settings[name].field] = value;
      const preview = await config.applyAction({ kind: 'screenshot', text: JSON.stringify(next),
        action: 'preview', portable: true, expectedRevision: revision, preserveDraft: true });
      return statusRow({ preview }).preview;
    },
    'rules.list': async () => {
      const { screenshot } = await config.read();
      return { revision: screenshot.revision, providerDefaults: usesDefaultScreenshot(screenshot), rules: screenshot.value.rules };
    },
    'rules.explain': async ({ url, command }) => {
      const { screenshot } = await config.read();
      const outputs = screenshotOutputs(screenshot, url, command, readinessOf()).map(({ authority, ...target }) => target);
      return { revision: screenshot.revision, claims: outputs.map(target => target.contributors), outputs };
    },
    'connections.list': () => [{ provider: 'local', availability: 'available' },
      { provider:'dropbox', availability:dropbox?.status().state ?? 'unregistered' },
      { provider:'onedrive', availability:onedrive?.status().state ?? 'unregistered' },
      { provider: 'google', availability: google?.status().state ?? 'unregistered' }],
    'screenshot.rules': params => activation({ ...params, kind: 'screenshot' }, 'mode'),
    'destinations.set': async ({ kind = 'menu', provider, id, enabled, revision, choiceRevision }) => {
      if (kind === 'screenshot') return activation({ kind, provider, id, enabled, revision, choiceRevision }, 'choose');
      const { menu: row } = await config.read();
      if (row.revision !== revision) throw issue('CONFIG_REVISION_CHANGED');
      const value = row.intent ? JSON.parse(row.intent) : structuredClone(row.value);
      value.schemaVersion = 2;
      value.localDownloads ??= defaultLocalDownloads();
      value.googleDrive ??= defaultGoogleDrive();
      const block = provider === 'onedrive' ? (value.onedrive ??= defaultOneDrive()) :
        provider === 'dropbox' ? (value.dropbox ??= defaultDropbox()) :
        value[provider === 'local' ? 'localDownloads' : 'googleDrive'];
      let target = block.positions.find(position => position.id === id);
      if (!target) {
        target = (provider === 'local' ? defaultLocalDownloads() : provider === 'dropbox' ? defaultDropbox() : provider === 'onedrive' ? defaultOneDrive() : defaultGoogleDrive()).positions.find(row => row.id === id);
        if (!target) throw issue('DESTINATION_INVALID');
        block.positions.push(target);
      }
      target.enabled = enabled;
      const preview = await config.applyAction({ kind: 'menu', text: JSON.stringify(value), action: 'preview',
        portable: true, expectedRevision: revision, preserveDraft: true });
      return activation({ kind: 'menu', target: preview.id, revision, allowPartial: true }, 'commit');
    },
    'dropbox.connect': async () => {
      await changeConnection('connect',dropbox);
      const folderError = await config.read().then(prepareDropbox, () => 'CONFIG_UNAVAILABLE');
      return { ...dropbox.status(), ...(folderError && {folderError}) };
    },
    'dropbox.disconnect': () => changeConnection('disconnect',dropbox),
    'dropbox.folder': async () => { await changeConnection('prepareFolder',dropbox); return dropbox.status(); },
    'onedrive.connect': async () => {
      await changeConnection('connect',onedrive);
      const folderError = await config.read().then(prepareOneDrive, () => 'CONFIG_UNAVAILABLE');
      return { ...onedrive.status(), ...(folderError && {folderError}) };
    },
    'onedrive.disconnect': () => changeConnection('disconnect',onedrive),
    'onedrive.folder': async () => { await changeConnection('prepareFolder',onedrive); return onedrive.status(); },
    'google.connect': async () => {
      await changeConnection('connect');
      const folderError = await config.read().then(prepareSelectedFolder, () => 'CONFIG_UNAVAILABLE');
      return { ...google.status(), ...(folderError && { folderError }) };
    },
    'google.disconnect': () => changeConnection('disconnect'),
    'google.folder': () => changeConnection('prepareFolder'),
    'shortcuts.open': () => shortcuts(),
    'debug.set': ({ enabled }) => debug.set(enabled),
    'operations.list': () => journal.list(),
    'operations.reconcile': async () => { await journal.reconcile(true); return journal.list(); },
    'menu.reconcile': async () => {
      if (dropbox?.status().connectionError) await dropbox.restore().catch(() => {});
      if (onedrive?.status().connectionError) await onedrive.restore().catch(() => {});
      const { menu: row } = await config.read();
      await menu.project(row.revision, row.value, readinessOf());
      return { menuReady: true, revision: row.revision };
    },
    diagnostics: async ({ operationId }) => {
      const chrome = globalThis.navigator?.userAgentData;
      const brands = chrome?.getHighEntropyValues
        ? (await chrome.getHighEntropyValues(['fullVersionList']).catch(() => null))?.fullVersionList
        : null;
      return { version, extensionId, chrome: brands?.find(row => ['Chromium', 'Google Chrome'].includes(row.brand))?.version ??
        /\bChrome\/([\d.]+)/u.exec(globalThis.navigator?.userAgent ?? '')?.[1] ?? null,
        operationId, outputs: await journal.inspect(operationId) };
    }
  };
  return async (request, surface) => {
    const { operation, params } = validateRequest(request);
    if ((surface === 'console' || operation === 'diagnostics') &&
        (!consoleOperations.includes(operation) || !await debug.get())) {
      throw issue('COMMAND_UNAVAILABLE');
    }
    if (surface === 'console' && operation === 'help') return help().filter(row => consoleOperations.includes(row.id));
    const result = await implementation[operation](params);
    if (surface !== 'console') return result;
    const redactRows = rows => rows.map(row => ({ ...row, outputs: row.outputs.map(({ filename, actualBasename, objectId, parentId, sha256, ...value }) => value) }));
    if (operation === 'status') return { ...result, operations: redactRows(result.operations) };
    if (operation === 'operations.list') return redactRows(result);
    if (operation === 'diagnostics') return { ...result, outputs: result.outputs.map(({ requestedBasename, candidate, ...row }) => {
      if (!candidate) return row;
      const { basename, ...proof } = candidate;
      return { ...row, candidate: proof };
    }) };
    return result;
  };
}
