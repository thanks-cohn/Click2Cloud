// Controlled UI, no installed-extension, keyboard delivery or OAuth claim.
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const dir = new URL('../../../redown-mini/src/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', dir)));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium' });
try {
  const page = await browser.newPage({ viewport: { width: 395, height: 720 } });
  page.setDefaultTimeout(4500);
  page.on('pageerror', (e) => console.error(e.message));
  await page.route('**/*', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (!/^\/[a-z.-]+$/.test(pathname)) return route.abort();
    const type = pathname.split('.').at(-1);
    const contentType = { html: 'text/html', css: 'text/css', mjs: 'text/javascript', png: 'image/png' }[type];
    let body = await readFile(new URL(pathname.slice(1), dir));
    if (type === 'html') body = body.toString().replace('src="shelf.mjs"', 'src="worker.mjs"');
    await route.fulfill({ body, contentType });
  });
  await page.addInitScript((manifest) => {
    const event = () => {
      const fns = [];
      return { addListener: (fn) => fns.push(fn), emit: (...args) => fns.forEach((fn) => fn(...args)) };
    };
    const messages = event(),
      disk = {};
    const api = (globalThis.chrome = {
      runtime: {
        id: 'test',
        getURL: (name) => location.origin + '/' + name,
        getManifest: () => manifest,
        onStartup: event(),
        onInstalled: event(),
        onMessage: messages,
        sendMessage: (message) =>
          new Promise((resolve) => {
            messages.emit(message, { id: 'test', url: location.origin + '/shelf.html' }, resolve);
          }),
      },
      commands: {
        onCommand: event(),
        getAll: async () =>
          Object.entries(manifest.commands).map(([name, row]) => ({ name, shortcut: row.suggested_key.default })),
      },
      storage: {
        local: {
          get: async (key) => ({ [key]: structuredClone(disk[key]) }),
          set: async (o) => Object.assign(disk, structuredClone(o)),
        },
        onChanged: event(),
      },
      windows: { getCurrent: async () => ({ id: 1 }) },
      sidePanel: { open: async () => {} },
      downloads: { onChanged: event() },
      contextMenus: { onClicked: event(), create: (_, done) => done(), removeAll: (done) => done() },
    });
    window.navigateSettings = () => api.commands.onCommand.emit('open.settings', { windowId: 1 });
  }, manifest);
  await page.goto('http://localhost/shelf.html');
  await page.evaluate(() => import('/shelf.mjs'));
  await page.locator('#version').getByText(manifest.version).waitFor();
  await page.evaluate(() => window.navigateSettings());
  await page.locator('#settings').waitFor();
  // Controlled only. Assert one persisted change per text/input click, both groups.
  await page.click('#t-screenshots');
  for (const key of ['general', 'redown', 'general-cloud', 'redown-folder']) {
    const box = page.locator('#screenshot-' + key);
    const before = await box.isChecked();
    const flip = async (locator, expected) => {
      await locator.click();
      await page.locator('#loading').waitFor({state:'hidden'});
      await page.click('#t-settings');
      await page.click('#t-screenshots');
      assert.equal(await box.isChecked(), expected);
    };
    await flip(box.locator('..').locator('span'), !before);
    await flip(box, before);
  }
  await page.click('#t-settings');
  await page.check('#debug-mode');
  await page.locator('#recordings').waitFor();
  const rate = page.locator('#rate-screenshot');
  await rate.locator('select').first().selectOption('Custom');
  await rate.locator('input').first().fill('5');
  await rate.locator('input').last().fill('1');
  await rate.locator('.over-quota').waitFor();
  await rate.getByText('Apply', { exact: true }).click();
  await rate.locator('output').getByText('Saved').waitFor();
  await rate.getByText('Reset', { exact: true }).click();
  for (const mode of ['light', 'heavy']) {
    await page.check('[value=' + mode + ']');
    await page.click('#start-recording');
    await page.locator('#record-state').getByText('Recording', { exact: true }).waitFor();
    await page.evaluate(() => window.navigateSettings());
    assert.ok(await page.locator('#start-recording').isDisabled());
    await page.click('#stop-recording');
    await page.locator('#record-state').getByText('Completed').waitFor();
    for (const format of ['json', 'jsonl']) {
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export-' + format)]);
      const text = await readFile(await download.path(), 'utf8');
      if (format === 'json') {
        const result = JSON.parse(text);
        assert.ok(result.complete);
        assert.equal(result.session.mode, mode);
        assert.equal(result.session.totals.input, undefined);
      } else
        assert.ok(
          text
            .trim()
            .split('\n')
            .every((line) => JSON.parse(line).sequence > 0),
        );
    }
  }
  console.log(
    JSON.stringify({
      tier: 'controlled Chromium Shelf, real IndexedDB',
      version: manifest.version,
      browser: browser.version(),
      settings: 'PASS',
      labelAndCheckboxPairs: 4,
      policyWarning: 'PASS',
      exports: 4,
    }),
  );
} finally {
  await browser.close();
}
