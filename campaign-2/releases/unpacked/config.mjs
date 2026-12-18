import { equalData, initialMenu, initialScreenshot, issue, menuManifest, screenshotManifest } from './contract.mjs';
import { inspectManifest } from './portable.mjs';
import { defaultDropbox, dropboxBlock, defaultOneDrive, onedriveBlock, defaultGoogleDrive, defaultLocalDownloads, googleDrive, localDownloads, providerPositions, usesDefaultScreenshot } from './destinations.mjs';

export const configKey = 'redown-mini.config.v1';
const draftLifetime = 15 * 60 * 1000;
const channels = ['screenshot', 'menu'];
const fingerprint = async text => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
};
const initialRecord = value => ({ revision: 0, value, preview: null, undo: null, receipt: null });

function defaultScreenshot(choices, readiness) {
  const actor = readiness?.['general-cloud']?.accountId;
  const destinations = [];
  const omitted = [];
  for (const target of providerPositions(choices).filter(target => target.enabled)) {
    if (target.provider === 'local') destinations.push({ provider: 'local', positionId: target.id });
    else if (target.provider === 'dropbox') {
      const auth = readiness?.['dropbox-root'];
      if (auth) destinations.push({provider:'dropbox',accountId:auth.accountId,rootId:auth.rootId,location:target.location});
      else omitted.push(target.id);
    }
    else if (target.provider === 'onedrive') {
      const auth = readiness?.['onedrive-root'];
      if (auth) destinations.push({provider:'onedrive',accountId:auth.accountId,driveId:auth.driveId,rootId:auth.rootId,location:target.location});
      else omitted.push(target.id);
    }
    else if (actor) destinations.push({ provider: 'google', accountId: actor, location: target.id });
    else omitted.push(target.id);
  }
  return {
    value: { ...initialScreenshot(), schemaVersion: 2, localDownloads: choices.localDownloads,
      rules: destinations.length ? [{ name: 'Default Screenshots', active: true, websites: [], destinations }] : [] },
    omitted
  };
}

export function createConfig(storage, { version, clock = Date.now, id = crypto.randomUUID.bind(crypto) }) {
  let pending = Promise.resolve();

  function serialize(task) {
    const next = pending.then(task);
    pending = next.catch(() => {});
    return next;
  }

  function normalize(kind, value, current) {
    if (JSON.parse(value).schemaVersion === 2) {
      return inspectManifest(kind, value, { version, priorLimit: current.activeCardLimit }).value;
    }
    return kind === 'screenshot'
      ? screenshotManifest(value, current.activeCardLimit)
      : menuManifest(value, version);
  }

  async function read() {
    const stored = (await storage.get(configKey))[configKey];
    if (stored === undefined) {
      return { schema: 1, screenshot: { ...initialRecord(initialScreenshot()),
        choices: { localDownloads: defaultLocalDownloads(), googleDrive: defaultGoogleDrive() } }, menu: initialRecord(initialMenu(version)) };
    }
    try {
      if (stored.schema !== 1) throw issue('CONFIG_UNAVAILABLE');
      for (const kind of channels) {
        const row = stored[kind];
        const value = row.value;
        const canonical = kind === 'menu' && value.schemaVersion === 1 ? menuManifest(JSON.stringify(value), value.exportedProductVersion)
          : normalize(kind, JSON.stringify(value), value);
        const initial = kind === 'menu' ? initialMenu(value.exportedProductVersion) : initialScreenshot();
        if (!Number.isSafeInteger(row.revision) || row.revision < 0 ||
          !equalData(canonical, value) || (row.intent !== undefined && typeof row.intent !== 'string') ||
            (row.usesProviderDefaults !== undefined && (kind !== 'screenshot' || row.usesProviderDefaults !== true ||
              row.intent !== undefined || !equalData(value, initialScreenshot()))) ||
          (row.revision === 0 && !equalData(value, initial))) throw issue('CONFIG_UNAVAILABLE');
      }
      // Freeze the old shared choices *before* the first 0.1.9 edit. Never
      // rebuild them from the menu once this separate record exists.
      const { screenshot, menu } = stored;
      screenshot.choices ??= {
        localDownloads: structuredClone(menu.value.localDownloads ?? defaultLocalDownloads()),
        googleDrive: structuredClone(menu.value.googleDrive ?? defaultGoogleDrive())
      };
      if (screenshot.choiceRevision !== undefined &&
          (!Number.isSafeInteger(screenshot.choiceRevision) || screenshot.choiceRevision < 0)) throw issue('CONFIG_UNAVAILABLE');
      localDownloads(screenshot.choices.localDownloads);
      googleDrive(screenshot.choices.googleDrive);
      if (Object.hasOwn(screenshot.choices, 'dropbox')) dropboxBlock(screenshot.choices.dropbox);
      if (Object.hasOwn(screenshot.choices, 'onedrive')) onedriveBlock(screenshot.choices.onedrive);
      return stored;
    } catch {
      throw issue('CONFIG_UNAVAILABLE');
    }
  }

  async function write(state) {
    try { await storage.set({ [configKey]: state }); }
    catch { throw issue('CONFIG_WRITE_UNAVAILABLE'); }
    if (!equalData(await read(), state)) throw issue('CONFIG_WRITE_UNCONFIRMED');
  }

  function applyAction(message) {
    return serialize(async () => {
      const { kind, action, target, revision, text, portable, view } = message;
      if (!channels.includes(kind)) throw issue('INVALID_REQUEST');
      const state = await read();
      const row = state[kind];
      if (kind === 'screenshot' && ['choose', 'mode'].includes(action)) {
        if (revision !== row.revision) throw issue('CONFIG_REVISION_CHANGED');
        // Saved choices and pause/resume do not advance the portable Manifest.
        const prior = row.choiceRevision ?? 0;
        if (message.choiceRevision !== undefined && prior !== message.choiceRevision) throw issue('CONFIG_REVISION_CHANGED');
        row.choiceRevision = prior + 1;
        if (action === 'mode') {
          if (row.revision === 0 || row.usesProviderDefaults) throw issue('MANIFEST_ACTIVATION_UNAVAILABLE');
          row.paused = !message.enabled;
        } else {
          if (!usesDefaultScreenshot(row)) throw issue('SCREENSHOT_RULES_ACTIVE');
          const { provider, id, enabled } = message;
          const local = provider === 'local';
          const block = local ? row.choices.localDownloads : provider === 'dropbox'
            ? (row.choices.dropbox ??= defaultDropbox()) : provider === 'onedrive'
            ? (row.choices.onedrive ??= defaultOneDrive()) : row.choices.googleDrive;
          let position = block.positions.find(entry => entry.id === id);
          if (!position) {
            position = (local ? defaultLocalDownloads() : provider === 'dropbox' ? defaultDropbox() : provider === 'onedrive' ? defaultOneDrive() : defaultGoogleDrive()).positions.find(entry => entry.id === id);
            if (!position) throw issue('DESTINATION_INVALID');
            block.positions.push(position);
          }
          position.enabled = enabled;
        }
        await write(state);
        return { revision };
      }
      if (action === 'export') {
        let value = kind === 'menu' ? { ...row.value, exportedProductVersion: version } : row.value;
        const defaults = kind === 'screenshot' && usesDefaultScreenshot(row) ? defaultScreenshot(row.choices, message.readiness) : null;
        if (defaults) value = defaults.value;
        else if (row.revision === 0) value = {
          ...value, schemaVersion: 2, localDownloads: defaultLocalDownloads(), googleDrive: defaultGoogleDrive()
        };
        if (view === 'staged') {
          if (!row.preview?.intent || row.preview.expires < clock()) throw issue('PREVIEW_UNAVAILABLE');
          if (await fingerprint(row.preview.intent) !== row.preview.fingerprint) throw issue('PREVIEW_UNAVAILABLE');
          return { text: row.preview.intent, revision: row.revision };
        }
        const exact = !defaults && view !== 'effective' && row.intent;
        return { text: exact || JSON.stringify(value, null, 2) + '\n', revision: row.revision,
          ...(defaults && { usesProviderDefaults: true, omitted: defaults.omitted }) };
      }
      if (action === 'preview') {
        if (message.expectedRevision !== undefined && message.expectedRevision !== row.revision) throw issue('CONFIG_REVISION_CHANGED');
        if (message.preserveDraft && row.preview?.expires >= clock()) throw issue('PREVIEW_ALREADY_STAGED');
        const plan = portable ? inspectManifest(kind, text, { version, priorLimit: row.value.activeCardLimit })
          : { value: normalize(kind, text, row.value) };
        const intent = portable ? { intent: text, fingerprint: await fingerprint(text),
          unavailable: plan.unavailable, inactive: plan.inactive } : {};
        row.preview = { id: id(), expires: clock() + draftLifetime, revision: row.revision, value: plan.value, ...intent };
        await write(state);
        return row.preview;
      }
      if (typeof target !== 'string' || !Number.isSafeInteger(revision)) throw issue('INVALID_REQUEST');
      if (row.receipt?.action === action && row.receipt.target === target &&
          row.receipt.before === revision && row.receipt.after === row.revision) return row.receipt;
      if (action === 'commit' && row.noop?.target === target &&
          row.noop.before === revision && row.noop.after === row.revision) return row.noop;
      if (row.revision !== revision) throw issue('CONFIG_REVISION_CHANGED');
      if (action === 'discard') {
        if (row.preview?.id !== target) throw issue('PREVIEW_UNAVAILABLE');
        row.preview = null;
        await write(state);
        return { revision };
      }
      if (!['commit', 'undo'].includes(action)) throw issue('INVALID_REQUEST');
      if (action === 'commit') {
        if (row.preview?.id !== target || row.preview.revision !== row.revision || row.preview.expires < clock()) {
          throw issue('PREVIEW_UNAVAILABLE');
        }
        const { intent } = row.preview;
        let value;
        if (intent !== undefined) {
          if (typeof intent !== 'string' || await fingerprint(intent) !== row.preview.fingerprint) throw issue('PREVIEW_UNAVAILABLE');
          const plan = inspectManifest(kind, intent, { version, priorLimit: row.value.activeCardLimit });
          if (!plan.value) throw Object.assign(issue('MANIFEST_ACTIVATION_UNAVAILABLE'), { field: plan.unavailable[0] });
          if (plan.unavailable.length && message.allowPartial !== true) {
            throw Object.assign(issue('MANIFEST_PARTIAL_CONFIRMATION_REQUIRED'), { field: plan.unavailable[0] });
          }
          if (!equalData(plan.value, row.preview.value)) throw issue('PREVIEW_UNAVAILABLE');
          value = plan.value;
        } else {
          value = normalize(kind, JSON.stringify(row.preview.value), row.value);
        }
        if (row.revision > 0 && !(kind === 'screenshot' && usesDefaultScreenshot(row)) && equalData(value, row.value) &&
            ((!row.intent && !intent) || (row.intent && intent &&
              equalData(JSON.parse(row.intent.replace(/^\uFEFF/u, '')), JSON.parse(intent.replace(/^\uFEFF/u, '')))))) {
          row.noop = { action, target, before: revision, after: revision, unchanged: true };
          row.preview = null;
          await write(state);
          return row.noop;
        }
        row.undo = { id: target, value: row.value, before: row.revision, ...(row.intent ? { intent: row.intent } : {}),
          ...(kind === 'screenshot' && (row.revision === 0 || row.usesProviderDefaults) && { usesProviderDefaults: true }),
          ...(row.paused && { paused: true }) };
        delete row.usesProviderDefaults;
        delete row.paused;
        row.value = value;
        if (intent !== undefined) row.intent = intent;
        else delete row.intent;
      } else {
        if (row.undo?.id !== target || row.receipt?.action !== 'commit' || row.receipt.after !== row.revision ||
            row.undo.before !== row.revision - 1) throw issue('UNDO_UNAVAILABLE');
        row.value = normalize(kind, JSON.stringify(row.undo.value), row.value);
        if (row.undo.paused) row.paused = true;
        else delete row.paused;
        if (kind === 'screenshot' && (row.undo.before === 0 || row.undo.usesProviderDefaults)) row.usesProviderDefaults = true;
        if (row.undo.intent !== undefined) row.intent = row.undo.intent;
        else delete row.intent;
        row.undo = null;
      }
      delete row.noop;
      row.preview = null;
      row.revision++;
      row.receipt = { action, target, before: revision, after: row.revision };
      await write(state);
      return row.receipt;
    });
  }

  return { read: () => serialize(read), applyAction };
}
