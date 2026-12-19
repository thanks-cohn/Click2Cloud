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
            positions: [],
            screenshotPositions: [],
            config: { menu: { topology: [] }, screenshot: { providerDefaults: true } },
            assignments: [],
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
  page.on('pageerror',e=>console.log(e.message));
  await page.goto(base+'shelf.html');
  await page.locator('#allowance').getByText('60/60').waitFor();
  for(const [width,height,night,reduced] of [[312,380,false,false],[390,840,true,false],[720,1040,false,false],[330,420,true,true]]) {
    await page.setViewportSize({width,height});
    await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
    if (await page.evaluate(()=>document.documentElement.dataset.edition==='night')!==night) await page.click('#visual-palette');
    await page.locator('#allowance').scrollIntoViewIfNeeded();
    const result = await page.evaluate(async()=>{
      const card=document.querySelector('#allowance'),dialog=document.querySelector('dialog');
      const bounds=()=>JSON.stringify([...document.querySelectorAll('.provider,#allowance,#lab-license-purchase button,.foot')].map(x=>x.getBoundingClientRect()));
      const initial=bounds();
      const samples=new Set();
      let moved=0,frames=0;
      async function watch() {
        const start=performance.now();
        do {
          await new Promise(requestAnimationFrame);
          frames++;
          samples.add(getComputedStyle(dialog).clipPath);
          if(bounds()!==initial) moved++;
        } while(performance.now()-start<380);
      }
      card.querySelector('.toggle').click();
      await watch();
      const rect=dialog.getBoundingClientRect();
      const fits=rect.top>=0 && rect.bottom<=innerHeight && rect.left>=0 && rect.right<=innerWidth && dialog.scrollWidth===dialog.clientWidth;
      dialog.querySelector('.toggle').click();
      await watch();
      return {frames,moved,fits,styles:samples.size,closed:!dialog.open};
    });
    console.log(width,height,night,reduced,result);
    assert.ok(!result.moved && result.fits && result.closed && (reduced || result.styles>3));
  }
  await page.click('#allowance .toggle');
  await page.mouse.click(2,2);
  await page.waitForSelector('dialog',{state:'hidden'});
  const popup=context.waitForEvent('page');
  await page.click('#allowance .pop');
  const extra=await popup;
  await extra.getByText('60/60').waitFor();
  await extra.close();
  const opened=context.waitForEvent('page');
  await page.click('#lab-enter-key');
  const activation = await opened;
  await activation.waitForSelector('#code');
  for(const [width,height] of [[300,260],[900,740]]) {
    await activation.setViewportSize({width,height});
    const r=await activation.locator('main').boundingBox();
    assert.ok(Math.abs(r.x*2+r.width-width)<2 && r.y>=0 && (r.height>height-36 || Math.abs(2*r.y+r.height-height)<2));
    console.log('activation',width,height,r);
  }
} finally {await browser.close();}
