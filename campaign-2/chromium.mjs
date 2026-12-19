import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
const dir = resolve(process.argv[2]);
const ctx = await chromium.launchPersistentContext('', {
  executablePath: '/usr/bin/chromium',
  headless: true,
  args: ['--enable-unsafe-extension-debugging'],
});
try {
  const client = await ctx.browser().newBrowserCDPSession();
  const { id } = await client.send('Extensions.loadUnpacked', { path: dir });
  if (id !== 'ajppphdiamdobknpamcheohmdbdbeoal') throw Error('extension identity mismatch');
  const page = await ctx.newPage();
  await page.goto('chrome-extension://' + id + '/shelf.html');
  await page.locator('#t-settings').click();
  await page.getByText('Private enrollment required').waitFor({ timeout: 5000 });
  console.log('PASS packaged settings');
} catch (e) {
  if (!e.message.includes('disabled by the administrator')) throw e;
  console.log('BLOCKED Chromium administrator disables unpacked extensions');
  process.exitCode = 2;
} finally {
  await ctx.close();
}
