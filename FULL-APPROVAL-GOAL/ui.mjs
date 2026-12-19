import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const path = resolve(process.argv[2] || 'redown-mini/dist/unpacked');
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
const context=await browser.newContext();
try {
  const base='https://packaged.invalid/';
  console.log('Simulated Chrome APIs',browser.version());
  const manifest=JSON.parse(readFileSync(resolve(path,'manifest.json')));
  await context.route('**/*',route=>{
    const url=route.request().url();
    if (!url.startsWith(base)) return route.abort();
    const name = new URL(url).pathname.slice(1);
    if (!/^[\w./-]+$/.test(name)||name.includes('..')) return route.abort();
    return route.fulfill({path:resolve(path,name),...(name.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
  });
    await context.addInitScript((version) => {
      const listeners = [];
      const notify = (k) => listeners.forEach((f) => f({ [k]: {} }, 'local'));
      addEventListener('storage', (e) => notify(e.key));
      const disconnected = { state: 'disconnected' };
      window.chrome.storage = {
        local: {
          get: async (k) => ({ [k]: JSON.parse(localStorage.getItem(k)) }),
          set: async (o) =>
            Object.entries(o).forEach(([k, v]) => {
              localStorage.setItem(k, JSON.stringify(v));
              notify(k);
            }),
        },
        onChanged: { addListener: (f) => listeners.push(f) },
      };
      window.chrome.runtime = {
        onMessage: { addListener() {} },
        getURL: (path) => location.origin + '/' + path,
        getManifest: () => ({ version }),
        sendMessage: async (m) => m.channel==='remaining' ? (await import('/rdata/controller.mjs')).controller({
          storage: chrome.storage.local, providers:[]
        }).snapshot() : ({
          ok: true,
          version: m.version,
          value: {
            version,
            operations: [],
            menuReady: true,
            google: disconnected,
            onedrive: disconnected,
            dropbox: disconnected,
            positions: [{provider:'local',id:'general',enabled:true,ready:true}],
            screenshotPositions: [{provider:'local',id:'general',enabled:true,ready:true}],
            config: { menu: { topology: ['general'], revision:1 }, screenshot: { providerDefaults: true, revision:1, choiceRevision:1 } },
            debug:true, assignments: (window.keys ?? ['Alt+Q','Ctrl+Shift+Y']).map(shortcut=>({shortcut})),
          },
        }),
      };
      window.chrome.tabs = {
        create: async ({ url }) =>
          url.startsWith('https://checkout.stripe.com/') ? window.track() : window.open(url),
      };
      window.chrome.windows = {
        getCurrent: async () => ({ id: 1 }),
        create: async ({ url }) => {
          window.open(url);
        },
      };
    }, manifest.version);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'shelf.html');
  await page.locator('#allowance').getByText('60/60').waitFor();
  const out = process.argv[3];
  for(const [width, zoom] of [[312,1],[500,1.25],[640,1]]) {
    await page.setViewportSize({width,height:900});
    await page.evaluate(z=>document.body.style.zoom=z,zoom);
    for(const theme of ['day','night']){
      if(await page.getAttribute('html','data-edition')!==theme) await page.click('#visual-palette');
      for(const tab of ['providers','history','settings','screenshots']){
        await page.click('#t-'+tab);
        if (tab==='settings') {
          assert.equal(await page.textContent('#settings h2'),'Settings');
          for(const id of ['debug-mode','pop-console','console-window','console','premium-enroll','recordings']){
            assert.equal(await page.locator('#'+id).isVisible(),false);
            assert.equal(await page.evaluate(id=>{
              const n=document.getElementById(id);
              n?.focus();
              return document.activeElement===n;
            },id),false);
          }
        }
        if(tab==='screenshots'){
          assert.equal(await page.textContent('#screenshots .settings-stack > :first-child strong'),'Just a tap and a clack!');
          assert.deepEqual(await page.locator('#assigned-keys kbd').allTextContents(),['Alt','Q']);
        }
        if(width===640 && out) await page.screenshot({path:out+'/'+tab+'-'+theme+'.png',fullPage:true});
        console.log(width,zoom,theme,tab,await page.locator('#'+tab).evaluate(e=>[e.clientWidth,e.scrollWidth,e.clientHeight]));
      }
    }
  }
  for(const [keys,expected] of [[['Ctrl+K',''],['Ctrl','K']],[['','Alt+Y'],['Alt','Y']],[['',''],[]]]){
    await page.evaluate(keys=>{window.keys=keys;window.dispatchEvent(new Event('focus'))},keys);
    await page.waitForFunction(expected=>JSON.stringify([...document.querySelectorAll('#assigned-keys kbd')].map(e=>e.textContent))===JSON.stringify(expected),expected);
    if(!expected.length)assert.equal(await page.textContent('#assigned-keys'),'Assign a Chrome shortcut');
  }
  await page.goto(base+'qa-diagnostics.html');
  if(out) await page.screenshot({path:out+'/qa-masked.png',mask:[page.locator('#installation-id')],fullPage:true});
  await page.click('a[href="shelf.html?diagnostics"]');
  for(const id of ['debug-mode','console-window','pop-console','advanced-tools']) await page.locator('#'+id).waitFor();
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
