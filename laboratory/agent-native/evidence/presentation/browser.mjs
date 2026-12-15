import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import path from 'node:path';
const dir = path.resolve(process.argv[2] ?? 'redown-mini/src');
const out = path.resolve(process.argv[3] ?? 'laboratory/agent-native/evidence/presentation/runs');
import { readFile } from 'node:fs/promises';
const manifest = JSON.parse(await readFile(path.join(dir, 'manifest.json')));
const ext = 'http://localhost/';
const browser = await chromium.launchPersistentContext('', {
  executablePath: '/usr/bin/chromium',
  headless: false,
  viewport: { width: 390, height: 880 },
});
try {
  await browser.route('**/*', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (!/^\/[a-zA-Z0-9./-]+$/.test(pathname)) return route.abort();
    const type = pathname.split('.').at(-1);
    const contentType = {
      html: 'text/html',
      css: 'text/css',
      mjs: 'text/javascript',
      png: 'image/png',
      ttf: 'font/ttf',
      svg: 'image/svg+xml',
    }[type];
    let body = await readFile(path.join(dir, pathname));
    if (type === 'html') body = body.toString().replace('src="shelf.mjs"', 'src="worker.mjs"');
    await route.fulfill({ body, contentType });
  });
  await browser.addInitScript((manifest) => {
    const event = () => {
      const fns = [];
      return { addListener: (fn) => fns.push(fn), emit: (...args) => fns.forEach((fn) => fn(...args)) };
    };
    const messages = event(),
      disk = JSON.parse(localStorage.disk || '{}');
    const api = (globalThis.chrome = {
      runtime: {
        id: 'test',
        getContexts: async () => [
          ...Array(Number(localStorage.shelves ?? 1)).fill({ documentUrl: location.origin + '/shelf.html' }),
          { documentUrl: location.origin + '/observation.html' },
        ],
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
          Object.entries(manifest.commands).map(([name, row]) => ({
            name,
            shortcut: row.suggested_key.default,
          })),
      },
      storage: {
        local: {
          get: async (key) => ({ [key]: structuredClone(disk[key]) }),
          set: async (o) => {
            Object.assign(disk, structuredClone(o));
            localStorage.disk = JSON.stringify(disk);
            api.storage.onChanged.emit(
              Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { newValue: v }])),
              'local',
            );
          },
        },
        onChanged: event(),
      },
      windows: { getCurrent: async () => ({ id: 1 }) },
      sidePanel: { open: async () => {} },
      downloads: { onChanged: event() },
      contextMenus: { onClicked: event(), create: (_, done) => done(), removeAll: (done) => done() },
    });
    window.sendOutcome = (m) => messages.emit(m, { id: 'test' });
    window.navigateSettings = () => api.commands.onCommand.emit('open.settings', { windowId: 1 });
  }, manifest);
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => console.log('ERROR', e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 160));
  });
  page.on('dialog', (d) => d.accept());
  await page.goto(ext + 'shelf.html');
  await page.evaluate(() => import('./shelf.mjs'));
  await page.locator('#version').filter({ hasText: '0.1.16' }).waitFor();
  console.log('controlled', page.url());
  await page.click('#t-settings');
  await page.waitForSelector('#notification-review');
  const input = page.locator('#notification-search');
  const pref = async () =>
    page.evaluate(async () => (await import('./presentation.mjs')).preferences().read());
  const original = await pref();
  assert.equal(await page.locator('[id^="entry-"]:visible').count(), 0);
  await page.screenshot({ path: out + '/settings.png' });
  await page.click('#notification-review');
  await input.fill('pending');
  const open = page.locator('#notify-pending-open'),
    closed = page.locator('#notify-pending-closed');
  assert.ok(await open.isChecked());
  assert.ok(!(await closed.isChecked()));
  await open.click();
  await page.waitForSelector('#notify-pending-open:not(:checked)');
  await closed.focus();
  await closed.press('Space');
  await page.waitForSelector('#notify-pending-closed:checked');
  console.log('mixed', (await pref()).revision);
  await page.reload();
  await page.evaluate(() => import('./shelf.mjs'));
  await page.click('#t-settings');
  await page.click('#notification-review');
  await input.fill('pending');
  assert.ok(!(await open.isChecked()));
  assert.ok(await closed.isChecked());
  await input.fill('');
  await page.click('#visual-options');
  await page.selectOption('#visual-edition', 'cluddy');
  await page.click('#t-providers');
  await page.waitForSelector('html[data-edition=day]');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out + '/day.png' });
  await page.click('#visual-palette');
  await page.waitForSelector('html[data-edition=night]');
  await page.reload();
  await page.evaluate(() => import('./shelf.mjs'));
  await page.waitForSelector('html[data-edition=night]');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out + '/night.png' });
  assert.equal(
    await page
      .locator('#drive-state')
      .innerText()
      .then((s) => s.toLowerCase()),
    'not connected',
  );
  assert.equal(await page.locator('.ready-copy:visible').count(), 0);
  await page.click('#visual-palette');
  await page.waitForSelector('html[data-edition=day]');
  await page.click('#t-settings');
  await page.click('#visual-options');
  await page.selectOption('#visual-title', 'Mansalva');
  await page.waitForFunction(() => document.querySelector('#visual-title').value === 'Mansalva');
  assert.equal((await pref()).visual.description, 'Schoolbell');
  await page.click('#reset-title');
  await page.waitForFunction(() => document.querySelector('#visual-title').value === 'Finger Paint');
  await page.selectOption('#visual-edition', 'standard');
  await page.waitForSelector('html:not([data-edition])');
  let worker = page;
  const send = () =>
    worker.evaluate(async () =>
      window.sendOutcome({
        event: 'redown-outcome',
        detail: { type: 'save', kind: 'native', state: 'pending', operationId: crypto.randomUUID() },
        started: Date.now(),
      }),
    );
  await send();
  assert.ok(await page.locator('#notice').isHidden());
  const consolePage = await browser.newPage();
  await consolePage.setViewportSize({ width: 800, height: 400 });
  worker = consolePage;
  await consolePage.goto(ext + 'observation.html');
  await consolePage.waitForTimeout(300);
  await send();
  await consolePage.waitForTimeout(200);
  assert.equal(await consolePage.locator('span[role=status]:visible').count(), 0);
  await page.close();
  await consolePage.evaluate(() => {
    localStorage.shelves = 0;
    document.querySelector('output').textContent = '';
  });
  await send();
  await consolePage.waitForSelector('span[role=status]:visible', { timeout: 3000 });
  console.log('closed observed', await consolePage.locator('span[role=status]').textContent());
  const other = await browser.newPage();
  await other.goto(ext + 'shelf.html');
  await other.evaluate(() => import('./shelf.mjs'));
  worker = other;
  other.on('dialog', (d) => d.accept());
  other.setDefaultTimeout(5000);
  await other.click('#t-settings');
  await other.waitForSelector('#notification-review');
  await other.click('#notification-defaults');
  await other.waitForFunction(() =>
    document.querySelector('#presentation-status').textContent.includes('Saved'),
  );
  await send();
  await other.waitForSelector('#notice[data-id=pending]');
  await other.click('#notify-master-open');
  await other.waitForSelector('#notice[hidden]', { state: 'attached' });
  await other.click('#notification-defaults');
  await other.waitForFunction(() => document.querySelector('#notify-master-open').checked);
  const restored = await other.evaluate(async () =>
    (await import('./presentation.mjs')).preferences().read(),
  );
  assert.deepEqual({ ...restored, revision: 0 }, { ...original, revision: 0 });
  assert.ok(await other.locator('#notice').isHidden());
  console.log('restored', restored.revision, 'no replay');
} finally {
  await browser.close();
}
