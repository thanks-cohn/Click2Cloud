import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium} from 'playwright-core';

const extension = resolve(process.env.C2C_EXTENSION_PATH ?? 'dist/click2cloud');
const profile = await mkdtemp(join(tmpdir(), 'redown-chord-probe-'));
const site = createServer((_, response) => response.writeHead(200, {'Content-Type':'text/html'}).end(
  '<title>Contextual capture probe</title><h1>Local fixture</h1><script>addEventListener("keydown",e=>{if(e.ctrlKey&&e.shiftKey&&e.code==="KeyK")window.fixtureKey={trusted:e.isTrusted,code:e.code}})</script>'));
await new Promise(resolve => site.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.C2C_CHROME_EXECUTABLE ?? '/usr/bin/chromium',
    headless: false,
    timeout: 20_000,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--no-sandbox','--disable-extensions-except='+extension,'--load-extension='+extension],
  });
  const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker');
  const page = browser.pages()[0] ?? await browser.newPage();
  await page.goto('http://127.0.0.1:'+site.address().port);
  await page.bringToFront();
  const input = (...keys) => execFileSync(process.env.C2C_SCREENSHOT_PYTHON ?? '/usr/bin/python3',
    ['tests/fixtures/screenshot-x11.py', ...keys]);
  input('focus');
  input('key','Control_L','Shift_L','k');
  await page.waitForFunction(() => window.fixtureKey);
  const delivered = await page.evaluate(() => window.fixtureKey);
  assert.deepEqual(delivered, {trusted:true,code:'KeyK'});
  const checkCapture = () => worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({active:true,lastFocusedWindow:true});
    try {
      const data = await chrome.tabs.captureVisibleTab(tab.windowId, {format:'png'});
      return {captured:data.startsWith('data:image/png;base64,')};
    } catch(error) { return {captured:false,message:error.message}; }
  });
  const contextual = await checkCapture();
  assert.equal(contextual.captured, false);
  assert.match(contextual.message, /permission|activeTab|all_urls/i);
  const commands = await worker.evaluate(() => chrome.commands.getAll());
  assert.equal(commands.find(command => command.name==='screenshot.capture.alt-q')?.shortcut,'Alt+Q');
  assert.match(commands.find(command => command.name==='screenshot.capture.ctrl-shift-y')?.shortcut ?? '', /Ctrl\+Shift\+Y/);
  input('key','Alt_L','q');
  // Allow the one-per-gesture production path to consume its own capture first.
  await new Promise(resolve => setTimeout(resolve, 800));
  const native = await checkCapture();
  assert.equal(native.captured, true);
  const manifest = JSON.parse(await readFile(join(extension,'manifest.json'),'utf8'));
  console.log(JSON.stringify({browser:browser.browser().version(),version:manifest.version,
    delivered,contextual,commands,native,additionalPermissions:false,shelfOpened:false},null,2));
} finally {
  await browser?.close();
  await new Promise(resolve => site.close(resolve));
  await rm(profile,{recursive:true,force:true,maxRetries:5});
}
