import { initialMenu, initialScreenshot, issue, menuManifest, screenshotManifest } from './contract.mjs';

export const configKey = 'redown-mini.config.v1';
const draftLifetime = 15 * 60 * 1000;
const channels = ['screenshot', 'menu'];
const initialRecord = value => ({ revision: 0, value, preview: null, undo: null, receipt: null });

export function createConfig(storage, { version, clock = Date.now, id = crypto.randomUUID.bind(crypto) }) {
  let pending = Promise.resolve();

  function serialize(task) {
    const next = pending.then(task);
    pending = next.catch(() => {});
    return next;
  }

  function normalize(kind, value, current) {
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
        const value = row.value;
        const canonical = kind === 'menu' ? menuManifest(JSON.stringify(value), value.exportedProductVersion)
          : normalize(kind, JSON.stringify(value), value);
        const initial = kind === 'menu' ? initialMenu(value.exportedProductVersion) : initialScreenshot();
        if (!Number.isSafeInteger(row.revision) || row.revision < 0 ||
          JSON.stringify(canonical) !== JSON.stringify(value) ||
          (row.revision === 0 && JSON.stringify(value) !== JSON.stringify(initial))) throw issue('CONFIG_UNAVAILABLE');
      }
      return stored;
    } catch {
      throw issue('CONFIG_UNAVAILABLE');
    }
  }

  async function write(state) {
    await storage.set({ [configKey]: state });
    if (JSON.stringify(await read()) !== JSON.stringify(state)) throw issue('CONFIG_WRITE_UNCONFIRMED');
  }

  function applyAction(message) {
    return serialize(async () => {
      const { kind, action, target, revision, text } = message;
      if (!channels.includes(kind)) throw issue('INVALID_REQUEST');
      const state = await read();
      const row = state[kind];
      if (action === 'export') {
        const value = kind === 'menu' ? { ...row.value, exportedProductVersion: version } : row.value;
        return { text: JSON.stringify(value, null, 2) + '\n', revision: row.revision };
      }
      if (action === 'preview') {
        const value = normalize(kind, text, row.value);
        row.preview = { id: id(), expires: clock() + draftLifetime, revision: row.revision, value };
        await write(state);
        return row.preview;
      }
      if (typeof target !== 'string' || !Number.isSafeInteger(revision)) throw issue('INVALID_REQUEST');
      if (row.receipt?.action === action && row.receipt.target === target &&
          row.receipt.before === revision && row.receipt.after === row.revision) return row.receipt;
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
        row.undo = { id: target, value: row.value, before: row.revision };
        row.value = normalize(kind, JSON.stringify(row.preview.value), row.value);
      } else {
        if (row.undo?.id !== target || row.receipt?.action !== 'commit' || row.receipt.after !== row.revision ||
            row.undo.before !== row.revision - 1) throw issue('UNDO_UNAVAILABLE');
        // A previously virgin value becomes explicit Local on Undo at a new revision.
        row.value = row.undo.before === 0 && kind === 'screenshot' ? screenshotManifest(JSON.stringify({
          ...initialScreenshot(), rules: [{ name: 'Default Screenshots', active: true, websites: [],
            destinations: [{ provider: 'local' }] }]
        })) : normalize(kind, JSON.stringify(row.undo.value), row.value);
        row.undo = null;
      }
      row.preview = null;
      row.revision++;
      row.receipt = { action, target, before: revision, after: row.revision };
      await write(state);
      return row.receipt;
    });
  }

  return { read: () => serialize(read), applyAction };
}
