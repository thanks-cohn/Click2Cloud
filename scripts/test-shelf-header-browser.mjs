// Packaged Shelf UI with the existing browser fixture for Chrome and provider APIs.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve, extname, sep, join} from 'node:path';
import {chromium} from 'playwright-core';

const build = resolve('dist/click2cloud');
const baseline = process.env.C2C_BASELINE_BUILD && resolve(process.env.C2C_BASELINE_BUILD);
const out = resolve(process.env.C2C_HEADER_EVIDENCE ?? 'work/shelf-header');
const mime = {'.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript',
  '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2'};
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://fixture').pathname;
    const before = url.startsWith('/baseline/');
    const root = before ? baseline : url.startsWith('/tests/') ? resolve('.') : build;
    if (!root) return res.writeHead(404).end();
    const path = resolve(root, '.' + (before ? url.slice('/baseline'.length) : url));
    if (!path.startsWith(root + sep)) return res.writeHead(404).end();
    res.setHeader('Content-Type', mime[extname(path)] ?? 'application/octet-stream');
    res.end(await readFile(path));
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({headless: true, executablePath: process.env.C2C_CHROME_EXECUTABLE ?? '/usr/bin/chromium'});
await mkdir(out, {recursive: true});
const report = {scope: 'Packaged app with Chromium fixture APIs', chromium: browser.version(), baseline: [], matrix: [], unsupported: [], errors: []};
const context = await browser.newContext({viewport: {width: 1100, height: 800}});
const page = await context.newPage();
page.on('pageerror', error => report.errors.push(error.message));
page.setDefaultTimeout(8000);
const buildManifest = JSON.parse(await readFile(join(build, 'manifest.json'), 'utf8'));
await page.addInitScript(manifest => {
  const listeners = new Set(), connected = new Set(), storageListeners = new Set(), pending = new Map();
  const store = () => JSON.parse(localStorage.getItem('fixtureSettings') ?? '{}');
  const status = provider => ({provider, ready: connected.has(provider), connected: connected.has(provider),
    reason: connected.has(provider) ? 'READY' : 'AUTH_REQUIRED'});
  window.providerFixture = {
    operations: [],
    grants: [],
    attempt(value) {
      if (value.state === 'AWAITING_SOURCE') pending.set(value.provider, value);
      for (const listener of listeners) listener({channel: 'redown-basic-attempt', attempt: value}, {id: 'fixture'});
    },
    resetWorker() { connected.clear(); this.operations.length = 0; },
    updateStatus(provider) { for (const listener of listeners) listener({channel: 'redown-basic-status', status: status(provider)}, {id: 'fixture'}); },
  };
  window.shortcutFixture = {
    tabs: [],
    assign(assigned) {localStorage.setItem('fixtureKeyAssignments', JSON.stringify(assigned));},
    flags() {return {runtime: listeners.size, storage: storageListeners.size};},
  };
  Object.defineProperty(globalThis, 'chrome', {value: {
    runtime: {id: 'fixture', getManifest: () => manifest,
      onMessage: {addListener: fn => listeners.add(fn), removeListener: fn => listeners.delete(fn)},
      async sendMessage(message) {
        if (message.channel === 'redown-basic-v1') {
          const {op, input: {provider, id}} = message;
          window.providerFixture.operations.push({op, provider, id});
          if (op === 'history.latestOutcome') return {ok: true, value: null};
          if (op === 'saves.pending') return {ok: true, value: pending.get(provider) ?? null};
          if (op === 'saves.resume' && pending.get(provider)?.id === id) {
            pending.delete(provider);
            return {ok: true, value: {id, provider, state: 'SAVED'}};
          }
          if (op === 'providers.goTo') return {ok: true, value: {opened: true}};
          if (op === 'auth.connect' || op === 'auth.reconnect') connected.add(provider);
          if (op === 'auth.logout') connected.delete(provider);
          return {ok: true, value: status(provider)};
        }
        if (message.channel === 'engine')
          return (await import('/tests/product-browser-host.mjs')).invoke({version: message.version, method: message.method, params: message.params});
        if (message.channel === 'screenshot')
          return {state: 'completed', data: message.method==='destinations'?[]:{rules: [], revision: 0, defaultHandled: true}};
      },
    },
    commands: {getAll: async () => {
      if (shortcutFixture.unavailable) throw Error('Fixture Commands API failure');
      return JSON.parse(localStorage.getItem('fixtureKeyAssignments') ?? '[]');
    }},
    permissions: {request: async value => {providerFixture.grants.push(value);return true;}},
    tabs: {create: async options => {shortcutFixture.tabs.push(options.url);}},
    storage: {local: {
      get: async keys => { const data = store(); return Object.fromEntries([keys].flat().map(key => [key, data[key]])); },
      set: async values => {
        const old = store();
        localStorage.setItem('fixtureSettings', JSON.stringify({...old, ...values}));
        for (const listener of storageListeners)
          listener(Object.fromEntries(Object.entries(values).map(([key, newValue]) => [key, {oldValue: old[key], newValue}])), 'local');
      },
    }, onChanged: {addListener: fn => storageListeners.add(fn), removeListener: fn => storageListeners.delete(fn)}},
  }});
}, buildManifest);
const geometry = () => page.evaluate(() => {
  const header = document.querySelector('.app-header'), nav = header.querySelector('nav');
  const controls = [header.querySelector('.brand-lockup img'),...nav.children,header.querySelector('#header-more'),header.querySelector('#theme')];
  return {
    main: [...nav.children].map(button => button.dataset.view),
    more: [...document.querySelectorAll('#header-menu [data-view]:not([hidden])')].map(button => button.dataset.view),
    width: header.clientWidth, scrollWidth: header.scrollWidth,
    bounds: controls.map(node => node.getBoundingClientRect().toJSON())
  };
});

try {
  if (baseline) {
    await page.goto(origin + '/baseline/extension/app.html?fixturePerformance=1');
    await page.locator('#theme:enabled').waitFor();
    for (const width of [280, 360, 1100]) {
      await page.setViewportSize({width, height: 800});
      await page.evaluate(() => document.fonts.ready.then(() => true));
      report.baseline.push({width, ...await geometry()});
      await page.screenshot({path: join(out, 'before-' + width + '.png')});
    }
  }
  await page.goto(origin + '/extension/app.html?fixturePerformance=1');
  await page.locator('#theme:enabled').waitFor();
  assert.equal(await page.title(), 'REDOWN');
  assert.equal(await page.locator('.brand-lockup img[alt=REDOWN]').count(), 1);
  assert.equal(await page.locator('.brand-lockup strong').count(), 0);
  assert.equal(buildManifest.version, (await import('../src/build-info.mjs')).BUILD_INFO.extensionVersion);
  if (baseline) {
    const before = JSON.parse(await readFile(join(baseline, 'manifest.json'), 'utf8'));
    for (const key of ['action', 'key', 'oauth2', 'commands', 'background']) assert.deepEqual(buildManifest[key], before[key], key);
  }

  const main = ['explorer', 'remotes', 'queue', 'history'];
  const overflow = ['screenshot', 'downloads', 'settings'];
  const preference = 'shelfNavigationPlacementV1';
  const setPlacement = value => page.evaluate(({preference,value}) => chrome.storage.local.set({[preference]:value}), {preference,value});
  const alpha = {explorer:'main',remotes:'main',queue:'main',screenshot:'main',history:'main',downloads:'main',settings:'more'};
  const expectMain = expected => page.waitForFunction(expected =>
    JSON.stringify([...document.querySelector('.app-header nav').children].map(button => button.dataset.view)) === JSON.stringify(expected), expected);
  for (const fixture of [alpha,{...alpha,order:Object.keys(alpha)}]){
    await setPlacement(fixture);
    await expectMain(main);
    assert.deepEqual((await geometry()).more,overflow);
  }
  await setPlacement({...alpha,queue:'gone',order:['history','explorer','remotes','screenshot','downloads','queue','settings']});
  await expectMain(['history','explorer','remotes','screenshot','downloads']);
  await page.locator('#header-more').click();
  await page.locator('#header-menu [data-view=settings]').click();
  await page.locator('[data-reset-navigation]').click();
  await expectMain(main);
  for (const mode of ['light','dark']){
    await page.evaluate(mode=>{document.documentElement.dataset.theme=mode;},mode);
    for (const width of [280,320,345,360,480,600,1100]){
      await page.setViewportSize({width,height:800});
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
      const data=await geometry();
      report.matrix.push({mode,width,...data});
      if(width>=320)assert.deepEqual(data.main,main,JSON.stringify(data));
      else assert(data.main.includes('history'));
      assert.deepEqual(data.more.filter(id=>id!=='queue'),overflow);
      assert(data.scrollWidth<=data.width);
      assert(data.bounds.every((box,index)=>!index||box.left>=data.bounds[index-1].right-.5));
      await page.screenshot({path:join(out,`after-${mode}-${width}.png`)});
    }
  }
  const more = page.getByRole('button', {name:'More',exact:true});
  await more.focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await more.getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'header-more');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'theme');
  const history = page.locator('.app-header nav [data-view=history]');
  await history.click();
  await page.locator('#shell[data-view=history]').waitFor();
  assert.equal(await history.getAttribute('aria-current'),'page');
  await page.locator('.app-header nav [data-view=remotes]').click();
  await page.locator('#shell[data-view=remotes]').waitFor();

  const oneDriveCard = page.getByRole('region', {name:'OneDrive'});
  await page.evaluate(() => providerFixture.attempt({id:'fixture-failed', provider:'onedrive', state:'FAILED', message:'Fixture failure'}));
  await page.getByText('Fixture failure', {exact:true}).first().waitFor();
  assert.equal(await oneDriveCard.getByText(/Fixture failure|Save failed/i).count(), 0);
  await page.evaluate(() => providerFixture.attempt({id:'fixture-pending', provider:'onedrive', state:'AWAITING_SOURCE'}));
  const continueSave = oneDriveCard.getByRole('button', {name:'Allow web access and continue'});
  await continueSave.click();
  await continueSave.waitFor({state:'hidden'});
  const continuation = await page.evaluate(() => ({grants:providerFixture.grants,
    resume:providerFixture.operations.filter(op => op.op === 'saves.resume')}));
  assert.deepEqual(continuation, {grants:[{origins:['https://*/*', 'http://*/*']}],
    resume:[{op:'saves.resume', provider:'onedrive', id:'fixture-pending'}]});
  report.saveFeedback = 'PASS';

  for (const [id, name] of [['google', 'Google Drive'], ['onedrive', 'OneDrive'], ['dropbox', 'Dropbox']]) {
    const card = page.getByRole('region', {name});
    await card.getByRole('button', {name: 'Connect', exact: true}).click();
    await card.getByRole('button', {name: 'Connected', exact: true}).click();
    await card.getByRole('button', {name: 'Refresh '+name, exact: true}).click();
    await card.getByRole('button', {name: 'GO TO ' + name, exact: true}).click();
    const actions = await page.evaluate(id => providerFixture.operations.filter(x => x.provider === id).map(x => x.op), id);
    assert.deepEqual(actions.slice(-4), ['auth.connect', 'auth.reconnect', 'auth.refresh', 'providers.goTo']);
    await card.getByRole('button',{name:'Log out of '+name}).click();
    await card.getByRole('button',{name:'Connect',exact:true}).waitFor();
    assert.equal(await page.evaluate(id=>providerFixture.operations.filter(x=>x.provider===id).at(-1).op,id),'auth.logout');
  }
  await page.evaluate(() => {
    providerFixture.resetWorker();
    for (const id of ['google', 'onedrive', 'dropbox']) providerFixture.updateStatus(id);
  });
  assert.equal(await page.getByRole('button', {name: 'Connect', exact: true}).count(), 3);

  const ids = ['screenshot.capture.alt-q', 'screenshot.capture.ctrl-shift-y'];
  const keys = ['Alt+Q', 'Ctrl+Shift+Y'];
  const shortcutStatus = page.locator('[data-shortcut-status]');
  const setupKey = 'screenshotShortcutSetupOfferV1';
  const suggested = manifest => ids.map(id => manifest.commands[id].suggested_key.default);
  assert.deepEqual(suggested(buildManifest), keys);
  assert.deepEqual(suggested(JSON.parse(await readFile('extension/manifest.json', 'utf8'))), keys);
  const openScreenshots = async () => {
    await page.getByRole('button', {name: 'More', exact: true}).click();
    await page.getByRole('menuitem', {name: 'Screenshots', exact: true}).click();
    await page.getByRole('heading', {name: 'Screenshots', exact: true}).waitFor();
  };
  async function setCommands(binding, focus = false) {
    await page.evaluate(({binding, ids, focus}) => {
      shortcutFixture.assign(binding.flatMap((shortcut, index) => shortcut === null ? [] : [{name: ids[index], shortcut}]));
      if (focus) window.dispatchEvent(new Event('focus'));
    }, {binding, ids, focus});
  }
  async function verifyLabels(expected) {
    await page.waitForFunction(expected => {
      const actual = [...document.querySelectorAll('[data-shortcut-status]')].map(item => item.textContent);
      return JSON.stringify(actual) === JSON.stringify(expected);
    }, expected);
    assert.deepEqual(await shortcutStatus.evaluateAll(labels => labels.map(label => label.dataset.shortcutStatus)), ids);
  }
  const originalListeners = await page.evaluate(() => shortcutFixture.flags());
  await page.evaluate(key => chrome.storage.local.set({[key]: true}), setupKey);
  await setCommands(keys);
  await openScreenshots();
  await verifyLabels(['Alt+Q — Assigned', 'Ctrl+Shift+Y — Assigned']);
  await page.waitForFunction(async key => (await chrome.storage.local.get(key))[key] === false, setupKey);
  for (const [binding, labels] of [
    [['Alt+Q', null], ['Alt+Q — Assigned', 'Ctrl+Shift+Y — Unassigned']],
    [[null, 'Ctrl+Shift+Y'], ['Alt+Q — Unassigned', 'Ctrl+Shift+Y — Assigned']],
    [[null, ''], ['Alt+Q — Unassigned', 'Ctrl+Shift+Y — Unassigned']],
    [['Alt+Shift+8', 'Ctrl+Shift+Y'], ['Alt+Shift+8 — Assigned (suggested Alt+Q)', 'Ctrl+Shift+Y — Assigned']],
  ]) {
    await setCommands(binding, true);
    await verifyLabels(labels);
    assert(await page.locator('[data-shortcut-setup]').isHidden());
  }
  await page.evaluate(() => {shortcutFixture.unavailable = true; window.dispatchEvent(new Event('focus'));});
  await verifyLabels(['Alt+Q — Status unavailable', 'Ctrl+Shift+Y — Status unavailable']);
  await page.evaluate(() => {shortcutFixture.unavailable = false;});
  await page.locator('.app-header nav [data-view=remotes]').click();
  assert.deepEqual(await page.evaluate(() => shortcutFixture.flags()), originalListeners);

  await page.evaluate(key => chrome.storage.local.set({[key]: true}), setupKey);
  await setCommands(['Alt+Q', null]);
  await openScreenshots();
  await verifyLabels(['Alt+Q — Assigned', 'Ctrl+Shift+Y — Unassigned']);
  const prompt = page.locator('[data-shortcut-setup]');
  await prompt.waitFor();
  assert.match(await prompt.innerText(), /Set up missing screenshot shortcut/);
  await page.getByRole('button', {name: 'Chrome shortcut settings'}).click();
  assert.deepEqual(await page.evaluate(() => shortcutFixture.tabs), ['chrome://extensions/shortcuts']);
  await prompt.getByRole('button', {name: 'Dismiss'}).click();
  await prompt.waitFor({state: 'hidden'});
  await page.reload();
  await page.locator('#theme:enabled').waitFor();
  await openScreenshots();
  await verifyLabels(['Alt+Q — Assigned', 'Ctrl+Shift+Y — Unassigned']);
  assert(await prompt.isHidden());
  report.shortcuts = 'PASS';
  assert.deepEqual(report.errors, []);
  report.result = 'PASS';
} catch (error) {
  report.result = 'FAIL';
  report.failure = error.stack;
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
  await writeFile(join(out, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({result: report.result, cases: report.matrix.length, error: report.failure, evidence: out}));
}
