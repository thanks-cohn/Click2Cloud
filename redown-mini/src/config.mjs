import { equalData, initialMenu, initialScreenshot, issue, menuManifest, screenshotManifest } from './contract.mjs';
import { inspectManifest } from './portable.mjs';
import { defaultGoogleDrive, defaultLocalDownloads } from './destinations.mjs';

export const configKey = 'redown-mini.config.v1';
const draftLifetime = 15 * 60 * 1000;
const channels = ['screenshot', 'menu'];
const fingerprint = async text => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
};
const initialRecord = value => ({ revision: 0, value, preview: null, undo: null, receipt: null });

function virginScreenshot() {
  return { ...initialScreenshot(), schemaVersion: 2, localDownloads: defaultLocalDownloads(),
    rules: [{ name: 'Default Screenshots', active: true, websites: [], destinations: [{ provider: 'local', positionId: 'redown' }] }] };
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
      return { schema: 1, screenshot: initialRecord(initialScreenshot()), menu: initialRecord(initialMenu(version)) };
    }
    try {
      if (stored.schema !== 1) throw issue('CONFIG_UNAVAILABLE');
      for (const kind of channels) {
        const row = stored[kind];
        let value = row.value;
        if (kind === 'screenshot' && value.schemaVersion === 2 && !Object.hasOwn(value, 'activeCardLimit')) {
          // Before XII.1, a v2 Apply kept the limit implicit. Its last Apply
          // receipt and Undo predecessor can still witness an inherited limit.
          const applied = row.receipt?.action === 'commit' && row.receipt.after === row.revision &&
            row.undo?.id === row.receipt.target && row.undo.before === row.revision - 1;
          const prior = applied ? row.undo.value.activeCardLimit : undefined;
          value = { ...value, activeCardLimit: prior ?? 3 };
        }
        const canonical = kind === 'menu' && value.schemaVersion === 1 ? menuManifest(JSON.stringify(value), value.exportedProductVersion)
          : normalize(kind, JSON.stringify(value), value);
        const initial = kind === 'menu' ? initialMenu(value.exportedProductVersion) : initialScreenshot();
        if (!Number.isSafeInteger(row.revision) || row.revision < 0 ||
          !equalData(canonical, value) || (row.intent !== undefined && typeof row.intent !== 'string') ||
          (row.revision === 0 && !equalData(value, initial))) throw issue('CONFIG_UNAVAILABLE');
        row.value = value;
      }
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
      if (action === 'export') {
        let value = kind === 'menu' ? { ...row.value, exportedProductVersion: version } : row.value;
        if (row.revision === 0) value = kind === 'screenshot' ? virginScreenshot() : {
          ...value, schemaVersion: 2, localDownloads: defaultLocalDownloads(), googleDrive: defaultGoogleDrive()
        };
        if (view === 'staged') {
          if (!row.preview?.intent || row.preview.expires < clock()) throw issue('PREVIEW_UNAVAILABLE');
          if (await fingerprint(row.preview.intent) !== row.preview.fingerprint) throw issue('PREVIEW_UNAVAILABLE');
          return { text: row.preview.intent, revision: row.revision };
        }
        const exact = view !== 'effective' && row.intent;
        return { text: exact || JSON.stringify(value, null, 2) + '\n', revision: row.revision };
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
          const staged = kind === 'screenshot' && row.preview.value?.schemaVersion === 2
            ? { activeCardLimit: row.value.activeCardLimit, ...row.preview.value } : row.preview.value;
          if (!equalData(plan.value, staged)) throw issue('PREVIEW_UNAVAILABLE');
          value = plan.value;
        } else {
          value = normalize(kind, JSON.stringify(row.preview.value), row.value);
        }
        if (row.revision > 0 && equalData(value, row.value) &&
            ((!row.intent && !intent) || (row.intent && intent &&
              equalData(JSON.parse(row.intent.replace(/^\uFEFF/u, '')), JSON.parse(intent.replace(/^\uFEFF/u, '')))))) {
          row.noop = { action, target, before: revision, after: revision, unchanged: true };
          row.preview = null;
          await write(state);
          return row.noop;
        }
        row.undo = { id: target, value: row.value, before: row.revision, ...(row.intent ? { intent: row.intent } : {}) };
        row.value = value;
        if (intent !== undefined) row.intent = intent;
        else delete row.intent;
      } else {
        if (row.undo?.id !== target || row.receipt?.action !== 'commit' || row.receipt.after !== row.revision ||
            row.undo.before !== row.revision - 1) throw issue('UNDO_UNAVAILABLE');
        // A previously virgin value becomes explicit Local on Undo at a new revision.
        row.value = row.undo.before === 0 && kind === 'screenshot' ? virginScreenshot() :
          normalize(kind, JSON.stringify(row.undo.value), row.undo.value);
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
