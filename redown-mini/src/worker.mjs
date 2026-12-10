import { acquire, capture, createMenu, menuId } from './browser.mjs';
import { commands, issue } from './contract.mjs';
import { createConfig } from './config.mjs';
import { createOperations } from './operations.mjs';

export function start(api) {
  const version = api.runtime.getManifest().version;
  const config = createConfig(api.storage.local, { version });
  const operations = createOperations(api.storage.local, api.downloads, { extensionId: api.runtime.id });
  const menu = createMenu(api);
  const shelfUrl = api.runtime.getURL('shelf.html');
  let captures = 0;
  let nativeSaves = 0;

  async function project() {
    const { menu: row } = await config.read();
    await menu.project(row.revision);
    return row.revision;
  }

  function background(work) {
    work.catch(error => console.warn('ReDown-Mini', error?.code ?? 'BROWSER_BOUNDARY_UNAVAILABLE'));
  }

  function initialize() {
    background(api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }));
    background(project());
    background(operations.reconcile());
  }

  api.runtime.onInstalled.addListener(initialize);
  api.runtime.onStartup.addListener(initialize);
  api.downloads.onChanged.addListener(() => background(operations.reconcile()));

  api.commands.onCommand.addListener((command, tab) => {
    if (!commands.includes(command)) return;
    if (captures >= 2) {
      background(operations.run('screenshot', null, () => { throw issue('SCREENSHOT_BUSY'); }));
      return;
    }
    captures++;
    background((async () => {
      const { screenshot } = await config.read();
      await operations.run('screenshot', screenshot.revision, () => capture(api, tab, command, screenshot));
    })().finally(() => { captures--; }));
  });

  api.contextMenus.onClicked.addListener((info, tab) => {
    if (!String(info.menuItemId).startsWith('redown-mini.local.')) return;
    if (nativeSaves >= 2) {
      background(operations.run('native', null, () => { throw issue('NATIVE_SAVE_BUSY'); }));
      return;
    }
    nativeSaves++;
    background((async () => {
      const { menu: row } = await config.read();
      await operations.run('native', row.revision, async () => {
        // Re-establish acknowledgment on a cold worker before accepting the gesture.
        if (menuId(row.revision) !== info.menuItemId) throw issue('MENU_AUTHORITY_REQUIRED');
        await menu.project(row.revision);
        const admitted = async () =>
          menu.admits(info.menuItemId, (await config.read()).menu.revision);
        if (!await admitted()) throw issue('MENU_AUTHORITY_REQUIRED');
        const bytes = await acquire(api, info, tab);
        if (!await admitted()) throw issue('MENU_AUTHORITY_REQUIRED');
        return bytes;
      });
    })().finally(() => { nativeSaves--; }));
  });

  async function shelf(message) {
    if (message?.action === 'status') {
      const menuReady = await project().then(() => true, () => false);
      await operations.reconcile();
      const { screenshot, menu: menuConfig } = await config.read();
      const assignments = await api.commands.getAll();
      return {
        version, menuReady,
        assignments: commands.map(command => ({ command,
          shortcut: assignments.find(item => item.name === command)?.shortcut || null })),
        config: Object.fromEntries(Object.entries({ screenshot, menu: menuConfig }).map(([kind, row]) => [kind, {
          revision: row.revision, preview: row.preview && {
            id: row.preview.id, revision: row.preview.revision, value: row.preview.value
          }, undo: row.undo?.id ?? null, value: row.value
        }])),
        operations: await operations.list()
      };
    }
    if (!['export', 'preview', 'commit', 'undo', 'discard'].includes(message?.action)) throw issue('INVALID_REQUEST');
    const result = await config.applyAction(message);
    if (message.kind === 'menu' && ['commit', 'undo'].includes(message.action)) {
      return { ...result, menuReady: await project().then(() => true, () => false) };
    }
    return result;
  }

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== api.runtime.id || sender.url !== shelfUrl) return false;
    shelf(message).then(
      value => sendResponse({ ok: true, value }),
      error => sendResponse({ ok: false, code: error?.code ?? 'BROWSER_BOUNDARY_UNAVAILABLE' })
    );
    return true;
  });

  return { operations };
}

if (globalThis.chrome?.runtime?.id) start(globalThis.chrome);
