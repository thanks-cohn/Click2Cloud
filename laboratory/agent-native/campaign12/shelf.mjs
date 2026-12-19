import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
import { createApi, apiVersion } from '../../../redown-mini/dist/unpacked/api.mjs';
import { createConfig } from '../../../redown-mini/dist/unpacked/config.mjs';

const root = new URL('../../../redown-mini/dist/unpacked/', import.meta.url);
const disk = {};
let debug = false;
let shortcuts = 0;
let nativeProjects = 0;
const operations = [];
const packagedVersion = JSON.parse(await readFile(new URL('manifest.json', root))).version;
let googleState = 'disconnected';
let ready = {};
let pending = {};
let rows = [];
let finishConnect;
let failConnect = false;
const dispatch = createApi({
  config: createConfig({ async get() { return structuredClone(disk); },
    async set(update) { Object.assign(disk, structuredClone(update)); } }, { version: packagedVersion }),
  menu: { ready: () => Boolean(nativeProjects), project: async () => { nativeProjects++; } },
  google: { status: () => ({ state: googleState }), readiness: () => ready,
    connect: async () => {
      await new Promise(resolve => { finishConnect = resolve; });
      if (failConnect) throw Object.assign(Error(), { code: 'GOOGLE_ACCESS_DENIED' });
      googleState = 'connected';
      ready = { 'general-cloud': { epoch: 'controlled', accountId: 'fixture-actor', parentId: 'root' } };
    },
    prepareFolder: async () => { ready['redown-folder'] = { ...ready['general-cloud'], parentId: 'folder' }; },
    disconnect: async () => { googleState = 'disconnected'; ready = {}; return { state: googleState }; } },
  assignments: async () => [{ shortcut: 'Alt+Q' }, { shortcut: null }],
  operations: { list: async () => rows, reconcile: async () => {}, capacity: () => ({ pending }) }, extensionId: 'dom-fixture', version: packagedVersion,
  debug: { get: async () => debug, set: async enabled => { debug = enabled; return { enabled }; } },
  shortcuts: async () => { shortcuts++; return { opened: true }; }
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 392, height: 680 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.exposeFunction('fixtureRequest', async message => {
    const request = message.surface === 'console' ? message.request : message;
    operations.push(request.operation);
    try { return { ok: true, version: apiVersion, value: await dispatch(request, message.surface) }; }
    catch (error) { return { ok: false, version: apiVersion, code: error.code, field: error.field }; }
  });
  await page.addInitScript(() => {
    globalThis.chrome = { runtime: { sendMessage: window.fixtureRequest, onMessage: { addListener(listener) {
      window.fixtureNotice = (detail, started) => listener({ event: 'redown-outcome', detail, started });
    } } }, storage: { onChanged: { addListener(listener) {
      window.fixtureUpdate = () => listener({ 'redown-mini.operations.v1': true }, 'local');
    } } } };
  });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://fixture.test' || !/^\/[a-z.-]+$/u.test(url.pathname)) return route.abort();
    const media = { html: 'text/html', css: 'text/css', mjs: 'text/javascript', png: 'image/png' };
    const contentType = media[url.pathname.split('.').at(-1)];
    if (!contentType) return route.abort();
    await route.fulfill({ contentType, body: await readFile(new URL(url.pathname.slice(1), root)) });
  });
  const shot = async name => {
    if (process.env.CAPTURES) await page.screenshot({ path: process.env.CAPTURES + '/' + name + '.png', fullPage: true });
  };
  await page.goto('http://fixture.test/shelf.html');
  await page.locator('#version').getByText(packagedVersion).waitFor();
  assert.deepEqual(await page.getByRole('tab').allTextContents(), ['Providers', 'History', 'Screenshots', 'Settings']);
  assert.deepEqual(await page.locator('.provider h2').allTextContents(), ['Google Drive', 'Local']);
  assert.equal(await page.locator('#providers input').count(), 0);
  await shot('providers');
  const before = await page.locator('#local-card').boundingBox();
  await page.evaluate(() => window.fixtureNotice({ type: 'save', state: 'uncertain' }, Date.now()));
  await page.locator('#notice[data-id=uncertain]').waitFor();
  assert.deepEqual(await page.locator('#local-card').boundingBox(), before);
  await page.evaluate(() => window.fixtureNotice({ type: 'save', state: 'complete', kind: 'native' }, 1));
  assert.equal(await page.locator('#notice').getAttribute('data-id'), 'uncertain');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#notice').isHidden(), true);
  for (const failure of [true, false]) {
    failConnect = failure;
    finishConnect = null;
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
    await page.locator('#loading').waitFor();
    assert.equal(await page.locator('#loading-dots').textContent(), '.');
    while (!finishConnect) await new Promise(resolve => setTimeout(resolve, 10));
    finishConnect();
    await page.locator('#loading').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#drive-state').textContent(), failure ? 'Not connected' : 'Connected');
  }
  await page.locator('#notice[data-id=login]').waitFor();
  await shot('connected');
  await page.locator('#dismiss').click();
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.getByRole('button', { name: 'Connect', exact: true }).waitFor();

  for (const [width, height, scale] of [[392, 680, 100], [320, 320, 100], [280, 240, 150], [320, 300, 200]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(size => { document.documentElement.style.fontSize = size + '%'; }, scale);
    const widths = [];
    for (const name of ['providers', 'history', 'screenshots', 'settings']) {
      await page.locator('#t-' + name).click();
      const geometry = await page.evaluate(() => ({
        shell: document.querySelector('.shell').clientWidth,
        overflow: [...document.querySelectorAll('.page:not([hidden]), .tabs, .provider, .destinations, .choice, button')]
          .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1).map(el => el.id || el.className)
      }));
      assert.deepEqual(geometry.overflow, [], JSON.stringify({ width, scale, name, geometry }));
      widths.push(geometry.shell);
    }
    assert.equal(new Set(widths).size, 1);
  }
  await page.setViewportSize({ width: 392, height: 780 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '100%'; });
  await page.getByRole('tab', { name: 'Screenshots' }).click();
  await page.keyboard.press('Escape');
  await shot('screenshots');
  assert.equal(await page.locator('#screenshot-redown').isChecked(), true);
  await page.locator('#screenshot-redown').uncheck();
  await page.getByText('No destinations selected. Capture is off.').waitFor();
  await page.reload();
  await page.locator('#version').getByText(packagedVersion).waitFor();
  await page.getByRole('tab', { name: 'Screenshots' }).click();
  assert.equal(await page.locator('#screenshot-redown').isChecked(), false);
  await page.locator('#screenshot-redown').check();
  await page.locator('#notice[data-id=choice]').waitFor();
  await shot('popup');
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Settings' }).click();
  assert.equal(await page.locator('#menu-redown').isChecked(), true);
  assert.equal(await page.locator('#menu-choices input').count(), 4);
  await shot('settings');
  await page.locator('#menu-general').check();
  await page.locator('#notice[data-id=choice]').waitFor();
  assert.equal(await page.locator('#screenshot-general').isChecked(), false);
  await page.keyboard.press('Escape');

  await page.getByRole('tab', { name: 'Providers' }).focus();
  await page.keyboard.press('End');
  await page.getByRole('heading', { name: 'Settings.' }).waitFor();
  assert.equal(await page.locator('#advanced-tools').isHidden(), true);
  for (const kind of ['screenshot', 'menu']) {
    await page.locator(kind === 'menu' ? '#t-settings' : '#t-screenshots').click();
    const card = page.locator('.manifest[data-kind="' + kind + '"]');
    const value = await readFile(new URL('fixtures/' + kind + '-local.json', import.meta.url));
    await card.locator('input[type=file]').setInputFiles({ name: kind + '.json', mimeType: 'application/json', buffer: value });
    await card.getByRole('button', { name: 'Apply preview' }).click();
    await page.getByText('Manifest applied.', { exact: true }).waitFor();
    if (kind === 'screenshot') {
      await page.getByRole('button', { name: 'Use saved choices' }).click();
      await page.getByRole('button', { name: 'Resume imported rules' }).click();
      await page.getByRole('button', { name: 'Use saved choices' }).waitFor();
    }
    const download = page.waitForEvent('download');
    await card.getByRole('button', { name: 'Export active' }).click();
    const file = await download;
    assert.deepEqual(await readFile(await file.path()), value);
    await card.getByRole('button', { name: /^Undo/ }).click();
    await page.getByText('Previous configuration restored.', { exact: true }).waitFor();
  }
  await page.getByRole('button', { name: 'Assign shortcuts' }).click();
  await page.waitForFunction(async () => (await window.fixtureRequest({ version: 1, operation: 'status', params: {} })).ok);
  assert.equal(shortcuts, 1);
  const debugMode = page.getByRole('checkbox', { name: 'Debug Mode' });
  await debugMode.check();
  await page.locator('#advanced-tools').waitFor();
  assert.equal(await page.locator('#console').getAttribute('open'), null);
  await page.locator('#console summary').click();
  await page.getByRole('textbox', { name: 'Command' }).fill('help');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await page.locator('#command-result').getByText(/diagnostics/u).waitFor();
  await debugMode.uncheck();
  await page.locator('#advanced-tools').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#command-result').textContent(), '');
  assert.equal(await page.locator('#command').inputValue(), '');
  await page.getByRole('tab', { name: 'History' }).click();
  await page.getByRole('heading', { name: 'Recent activity' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Settings.' }).isHidden(), true);
  for (const count of [0, 1, 25, 26, 50, 51]) {
    rows = Array.from({ length: count }, (_, index) => ({
      id: 'op-' + (count - index), kind: 'native', state: 'complete', started: 5000 - index, outputs: []
    }));
    await page.evaluate(() => window.fixtureUpdate());
    await page.waitForFunction(expected => document.querySelectorAll('#activity li').length === expected, Math.min(count, 25));
    if (count) await page.locator('#activity li[data-operation-id="op-' + count + '"]').waitFor();
    if (count <= 25) assert.equal(await page.locator('#history-pages').isHidden(), true);
    else {
      await page.getByRole('button', { name: 'Next' }).click();
      assert.equal(await page.locator('#history-page').textContent(), 'Page 2 of ' + Math.ceil(count / 25));
      assert.equal(await page.locator('#activity li').count(), Math.min(count - 25, 25));
      rows.unshift({ id: 'new', kind: 'native', state: 'preparing', started: 9000, outputs: [] });
      await page.evaluate(() => window.fixtureUpdate());
      await page.locator('#activity li[data-operation-id="op-' + (count - 24) + '"]').waitFor();
      assert.equal(await page.locator('#activity li').first().getAttribute('data-operation-id'), 'op-' + (count - 24));
      await page.getByRole('button', { name: 'Prev' }).click();
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  pending = { local: 2, google: 1 };
  await page.evaluate(() => window.fixtureUpdate());
  await page.locator('#loading').waitFor();
  await page.waitForFunction(() => document.getElementById('loading-dots').textContent === '...');
  pending = { local: 0, google: 1 };
  await page.evaluate(() => window.fixtureUpdate());
  assert.equal(await page.locator('#loading').count(), 1);
  pending = {};
  await page.evaluate(() => window.fixtureUpdate());
  await page.locator('#loading').waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ tier: 'disposable Chromium DOM with controlled extension APIs', status: 'PASS',
    viewportPartitions: 4, historyBoundaries: [0, 1, 25, 26, 50, 51], loading: 'PASS', manifestJourneys: 2, shortcutDispatches: shortcuts, nativeProjectionRequests: nativeProjects,
    noReflow: true, chromium: browser.version(), operationCount: operations.length }));
} finally {
  await browser.close();
}
