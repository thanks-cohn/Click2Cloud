import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const unpacked = '/extension';
const manifest = await readFile(unpacked + '/manifest.json');
const downloads = '/test/downloads';
const profile = '/test/profile';
const digest = value => createHash('sha256').update(value).digest('hex');
const version = JSON.parse(manifest).version;
const result = { version, manifestSha256: digest(manifest), tier: 'installed-headless', stages: [], status: 'FAIL' };
const fixtures = JSON.parse(await readFile(new URL('../campaign8/scenarios.json', import.meta.url)));
let context;
let stage = 'launch';

async function launch() {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: '/usr/bin/chromium', headless: true, chromiumSandbox: true,
    ignoreDefaultArgs: ['--disable-extensions'], acceptDownloads: true, downloadsPath: downloads,
    timeout: 14000, args: ['--disable-extensions-except=' + unpacked, '--load-extension=' + unpacked]
  });
  context.setDefaultTimeout(6500);
}

async function shelf(id) {
  const page = await context.newPage();
  await page.goto('chrome-extension://' + id + '/shelf.html');
  await page.getByText('Ready · Chrome acknowledged', { exact: true }).waitFor();
  return page;
}

try {
  await mkdir(downloads);
  await launch();
  stage = 'worker-discovery';
  const worker = context.serviceWorkers()[0] ??
    await context.waitForEvent('serviceworker', { timeout: 4500 }).catch(() => null);
  result.extensionId = worker ? new URL(worker.url()).hostname :
    [...digest(unpacked).slice(0, 32)].map(char => 'abcdefghijklmnop'[parseInt(char, 16)]).join('');
  result.initialWorkerObserved = Boolean(worker);
  if (!worker) {
    const manager = await context.newPage();
    await manager.goto('chrome://extensions/');
    result.managerText = (await manager.locator('extensions-manager').ariaSnapshot()).slice(0, 1800);
    await manager.close();
  }
  assert.match(result.extensionId, /^[a-p]{32}$/u);
  assert.notEqual(result.extensionId, 'ajppphdiamdobknpamcheohmdbdbeoal');

  stage = 'shelf-and-native-ack';
  const page = await shelf(result.extensionId);
  assert.equal(await page.locator('#version').textContent(), version);
  assert.equal(await page.getByLabel('Screenshot Manifest', { exact: true }).count(), 1);
  assert.equal(await page.getByLabel('Right-Click Menu Manifest', { exact: true }).count(), 1);
  result.stages.push(stage);

  stage = 'manifest-upload-and-commit';
  const payload = Buffer.from(JSON.stringify(fixtures.screenshotManifest));
  await page.getByLabel('Screenshot Manifest', { exact: true }).setInputFiles({
    name: 'fixture.json', mimeType: 'application/json', buffer: payload
  });
  await page.getByRole('button', { name: 'Apply preview' }).click();
  await page.getByText('Manifest applied.', { exact: true }).waitFor();
  result.stages.push(stage);

  stage = 'typed-export-and-independent-bytes';
  await page.getByText('Command console', { exact: true }).click();
  await page.getByLabel('Command', { exact: true }).fill('manifest.export {"kind":"screenshot"}');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  const expected = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download exported Manifest' }).click();
  await (await expected).saveAs(downloads + '/expected.json');
  const observed = await readFile(downloads + '/expected.json');
  assert.deepEqual(observed, payload);
  result.exportSha256 = digest(observed);
  result.stages.push(stage);

  stage = 'restart';
  await context.close();
  await launch();
  const restored = await shelf(result.extensionId);
  await restored.getByRole('button', { name: 'Undo Screenshot import' }).waitFor();
  result.stages.push(stage);
  result.status = 'PASS';
} catch (error) {
  result.firstFailedStage = stage;
  result.error = error.message.slice(0, 5500);
  process.exitCode = 1;
} finally {
  await context?.close();
  console.log(JSON.stringify(result, null, 2));
}
