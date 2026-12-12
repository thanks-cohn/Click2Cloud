import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const unpacked = fileURLToPath(new URL('../../../redown-mini/dist/unpacked', import.meta.url));
const id = 'ajppphdiamdobknpamcheohmdbdbeoal';
const manifest = JSON.parse(await readFile(unpacked + '/manifest.json'));
const receipt = { version: manifest.version, tier: 'installed disposable Chromium',
  chromium: null, stage: 'launch', result: 'FAIL' };
let context;
try {
  context = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium', headless: true,
    ignoreDefaultArgs: ['--disable-extensions'], args: ['--disable-extensions-except=' + unpacked, '--load-extension=' + unpacked]
  });
  receipt.chromium = context.browser()?.version() ?? null;
  receipt.stage = 'worker';
  const worker = context.serviceWorkers()[0] ??
    await context.waitForEvent('serviceworker', { timeout: 4500 }).catch(() => null);
  receipt.workerObserved = Boolean(worker);
  receipt.stage = 'Shelf';
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto('chrome-extension://' + id + '/shelf.html');
  await page.locator('#version').getByText(manifest.version).waitFor();
  assert.equal(new URL(worker?.url() ?? page.url()).hostname, id);
  receipt.stage = 'identity, shortcut assignment and native ACK';
  const observed = await page.evaluate(async () => ({
    id: chrome.runtime.id, redirect: chrome.identity.getRedirectURL(),
    registration: chrome.runtime.getManifest().oauth2,
    shortcuts: (await chrome.commands.getAll()).map(item => ({ name: item.name, shortcut: item.shortcut })),
    status: await chrome.runtime.sendMessage({ version: 1, operation: 'status', params: {} })
  }));
  assert.equal(observed.id, id);
  assert.equal(observed.redirect, 'https://' + id + '.chromiumapp.org/');
  assert.deepEqual(observed.registration, manifest.oauth2);
  assert.equal(observed.status.ok, true);
  assert.equal(observed.status.value.menuReady, true);
  assert.equal(observed.status.value.google.state, 'disconnected');
  receipt.id = observed.id;
  receipt.redirect = observed.redirect;
  receipt.shortcuts = observed.shortcuts;
  receipt.nativeAck = true;
  receipt.scope = observed.registration.scopes[0];
  receipt.keySha256 = createHash('sha256').update(Buffer.from(manifest.key, 'base64')).digest('hex');
  receipt.result = 'PASS';
} catch (error) {
  receipt.error = error.message.slice(0, 2000);
  if (context) {
    const manager = await context.newPage();
    await manager.goto('chrome://extensions/').catch(() => {});
    receipt.manager = (await manager.locator('extensions-manager').ariaSnapshot({ timeout: 2500 }).catch(() => '')).slice(0, 1600);
  }
  process.exitCode = 1;
} finally {
  await context?.close();
  console.log(JSON.stringify(receipt, null, 2));
}
