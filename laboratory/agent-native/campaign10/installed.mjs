import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright-core';

const manifestBytes = await readFile('/extension/manifest.json');
const { version } = JSON.parse(manifestBytes);
const scenarios = JSON.parse(await readFile(new URL('../campaign8/scenarios.json', import.meta.url)));
const png = await readFile(new URL('../../../' + scenarios.sourceByteOracle.fixture, import.meta.url));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(digest(png), scenarios.sourceByteOracle.sha256);
const profile = '/test/profile';
const downloads = '/test/downloads';
await mkdir(downloads);
const seen = [];
const server = createServer((request, response) => {
  if (seen.length >= 30) {
    response.writeHead(429).end();
    return;
  }
  seen.push(request.url);
  if (request.url === '/fixture.png') response.writeHead(200, { 'Content-Type': 'image/png' }).end(png);
  else if (request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html' }).end(
      '<!doctype html><title>Mini Local Fixture</title><style>body{background:#37a390}img{width:160px}</style>' +
      '<h1>Screenshot calibration</h1><a href="/fixture.png"><img src="/fixture.png" alt="Fixture image"></a>'
    );
  } else response.writeHead(404).end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

let context;
let stage = 'launch';
const result = { version, manifestSha256: digest(manifestBytes), tier: 'installed-headless', stages: [], observed: {} };

async function launch() {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: '/usr/bin/chromium', headless: true, chromiumSandbox: true,
    ignoreDefaultArgs: ['--disable-extensions'], acceptDownloads: true, downloadsPath: downloads,
    timeout: 14000, args: ['--disable-extensions-except=/extension', '--load-extension=/extension']
  });
  context.setDefaultTimeout(6500);
}

async function shelf(id) {
  const view = await context.newPage();
  await view.goto(`chrome-extension://${id}/shelf.html`);
  await view.getByText('Browser acknowledged', { exact: true }).waitFor();
  return view;
}

try {
  await launch();
  stage = 'worker-discovery';
  const worker = context.serviceWorkers()[0] ??
    await context.waitForEvent('serviceworker', { timeout: 4500 }).catch(() => null);
  const id = worker ? new URL(worker.url()).hostname :
    [...digest('/extension').slice(0, 32)].map(char => 'abcdefghijklmnop'[parseInt(char, 16)]).join('');
  if (!worker) {
    const manager = await context.newPage();
    await manager.goto('chrome://extensions/');
    result.observed.managerText = (await manager.locator('extensions-manager').ariaSnapshot()).slice(0, 1800);
    await manager.close();
  }
  assert.match(id, /^[a-p]{32}$/u);
  assert.notEqual(id, 'ajppphdiamdobknpamcheohmdbdbeoal');
  result.observed.extensionId = id;
  result.observed.initialWorkerEvent = Boolean(worker);
  if (worker) result.stages.push(stage);
  stage = 'shelf-and-native-ack';
  const view = await shelf(id);
  assert.equal(await view.locator('#version').textContent(), version);
  assert.equal(await view.getByText('Unassigned', { exact: true }).count(), 2);
  result.stages.push(stage);

  stage = 'local-manifest-commit';
  await view.getByLabel('Manifest JSON').fill(JSON.stringify(scenarios.screenshotManifest));
  await view.getByRole('button', { name: 'Preview changes' }).click();
  await view.getByRole('button', { name: 'Confirm and apply' }).click();
  await view.getByText('Configuration revision 1', { exact: true }).waitFor();
  result.stages.push(stage);

  stage = 'independent-export-bytes';
  const event = view.waitForEvent('download');
  await view.getByRole('button', { name: 'Export', exact: true }).click();
  const effect = await event;
  await effect.saveAs(downloads + '/verified-screenshot-manifest.json');
  const exported = await readFile(downloads + '/verified-screenshot-manifest.json');
  assert.deepEqual(JSON.parse(exported).rules, scenarios.screenshotManifest.rules);
  result.observed.manifestDigest = digest(exported);
  result.stages.push(stage);

  stage = 'restart-readback';
  await context.close();
  await launch();
  const restored = await shelf(id);
  await restored.getByText('Configuration revision 1', { exact: true }).waitFor();
  result.stages.push(stage);

  stage = 'synthetic-fixture-page';
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port);
  assert.equal(await page.getByRole('img', { name: 'Fixture image' }).count(), 1);
  assert.ok(seen.includes('/fixture.png'));
  result.stages.push(stage);
  result.status = 'PASS';
} catch (error) {
  result.status = 'FAIL';
  result.firstFailedStage = stage;
  result.error = error.message.slice(0, 5500);
  process.exitCode = 1;
} finally {
  await context?.close();
  await new Promise(resolve => server.close(resolve));
  console.log(JSON.stringify({ ...result, requests: seen }, null, 2));
}
