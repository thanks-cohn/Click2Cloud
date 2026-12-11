import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createApi, apiVersion } from '../../../redown-mini/src/api.mjs';
import { createConfig } from '../../../redown-mini/src/config.mjs';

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
    disconnect: async () => { googleState = 'disconnected'; ready = {}; return { state: googleState }; } },
  assignments: async () => [{ shortcut: 'Alt+Q' }, { shortcut: null }],
  operations: { list: async () => rows, reconcile: async () => {}, capacity: () => ({ pending }) }, extensionId: 'dom-fixture', version: packagedVersion,
  debug: { get: async () => debug, set: async enabled => { debug = enabled; return { enabled }; } },
  shortcuts: async () => { shortcuts++; return { opened: true }; }
});
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, chromiumSandbox: true });
try {
  const page = await browser.newPage({ viewport: { width: 392, height: 680 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.exposeFunction('fixtureRequest', async message => {
    const request = message.surface === 'console' ? message.request : message;
    operations.push(request.operation);
    try { return { ok: true, version: apiVersion, value: await dispatch(request, message.surface) }; }
    catch (error) { return { ok: false, version: apiVersion, code: error.code, field: error.field }; }
  });
  await page.addInitScript(() => {
    globalThis.chrome = { runtime: { sendMessage: window.fixtureRequest }, storage: { onChanged: { addListener(listener) {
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
  const compareArt = await access('/design/index.html').then(() => true, () => false);
  if (compareArt) {
    const reference = await browser.newPage({ viewport: { width: 392, height: 680 }, reducedMotion: 'reduce' });
    await reference.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://design.test' || !/^\/(?:icons\/)?[a-z.-]+$/u.test(url.pathname)) return route.abort();
      const extension = url.pathname.split('.').at(-1);
      const contentType = { html: 'text/html', png: 'image/png' }[extension];
      const body = contentType && await readFile('/design' + url.pathname).catch(() => null);
      if (!body) return route.abort();
      await route.fulfill({ contentType, body });
    });
    await reference.goto('http://design.test/index.html');
    assert.deepEqual(await reference.getByRole('tab').allTextContents(), ['Providers', 'History', 'Settings']);
    await reference.screenshot({ path: '/evidence/ani-lab-reference.png' });
    await reference.close();
  }
  await page.goto('http://fixture.test/shelf.html');
  await page.locator('#version').getByText(packagedVersion).waitFor();
  assert.deepEqual(await page.getByRole('tab').allTextContents(), ['Providers', 'History', 'Settings']);
  assert.deepEqual(await page.locator('.provider h2').allTextContents(), ['Google Drive', 'Local']);
  assert.equal(await page.locator('#local-details').getAttribute('inert'), '');
  assert.equal(await page.locator('#drive-details').getAttribute('inert'), '');
  if (compareArt) await page.screenshot({ path: '/evidence/redown-providers.png' });
  const local = page.getByRole('button', { name: 'Local destinations' });
  await local.focus();
  assert.equal(await local.getAttribute('aria-expanded'), 'true');
  assert.equal(await page.getByRole('checkbox', { name: 'ReDown Folder Downloads/ReDown/' }).isChecked(), true);
  await page.keyboard.press('Escape');
  assert.equal(await local.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#local-details').getAttribute('inert'), '');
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
  if (compareArt) {
    await page.getByRole('button', { name: 'Google Drive destinations' }).focus();
    await page.screenshot({ path: '/evidence/redown-connected.png' });
  }
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.getByRole('button', { name: 'Connect', exact: true }).waitFor();

  for (const [width, height, scale] of [[392, 680, 100], [320, 320, 100], [280, 240, 150], [320, 300, 200]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(size => { document.documentElement.style.fontSize = size + '%'; }, scale);
    const card = page.locator('#local-card');
    await card.hover();
    await page.waitForFunction(() => document.querySelector('#local-card .expand').ariaExpanded === 'true');
    const geometry = await page.evaluate(() => {
      const card = document.querySelector('#local-card').getBoundingClientRect();
      const toggle = document.querySelector('#local-card input').getBoundingClientRect();
      const cloud = document.querySelector('.coming').getBoundingClientRect();
      return { documentWidth: document.documentElement.scrollWidth, viewport: innerWidth,
        fits: toggle.left >= card.left && toggle.right <= card.right && toggle.bottom <= card.bottom && cloud.top >= card.bottom };
    });
    assert.equal(geometry.fits, true, JSON.stringify({ width, height, scale, geometry }));
    assert.ok(geometry.documentWidth <= geometry.viewport);
  }

  await page.getByRole('tab', { name: 'Providers' }).focus();
  await page.keyboard.press('End');
  await page.getByRole('heading', { name: 'Settings.' }).waitFor();
  assert.equal(await page.locator('#advanced-tools').isHidden(), true);
  for (const kind of ['screenshot', 'menu']) {
    const card = page.locator('.manifest[data-kind="' + kind + '"]');
    const value = await readFile(new URL('fixtures/' + kind + '-local.json', import.meta.url));
    await card.locator('input[type=file]').setInputFiles({ name: kind + '.json', mimeType: 'application/json', buffer: value });
    await card.getByRole('button', { name: 'Apply preview' }).click();
    await page.getByText('Manifest applied.', { exact: true }).waitFor();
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
    visualReferenceCaptured: compareArt, chromium: browser.version(), operationCount: operations.length }));
} finally {
  await browser.close();
}
