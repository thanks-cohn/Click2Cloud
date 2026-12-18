// Explicit private sandbox probe. Creates a short admission, never opens Checkout.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { sandbox } from '../releases/unpacked/premium-registry.mjs';
const project = 'gkgckwnnecaeyugpyrnt';
assert.ok(
  process.argv[2] === '--admit-test-device' &&
    process.env.SUPABASE_PROJECT_ID === project &&
    process.env.SUPABASE_ACCESS_TOKEN,
);
const ext = 'releases/unpacked';
const manifest = JSON.parse(readFileSync(ext + '/manifest.json'));
const sql = async (query) => {
  const r = await fetch(
    'https://api.supabase.com/v1/projects/' + project + '/database/query',
    {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + process.env.SUPABASE_ACCESS_TOKEN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
      redirect: 'error',
    },
  );
  if (!r.ok) throw Error('database HTTP ' + r.status);
  return r.json();
};
const base = 'https://packaged.invalid/';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium' });
const ctx = await browser.newContext();
let fp,
  admitted = false,
  opens = 0;
try {
  await ctx.exposeFunction('track', () => {
    opens++;
  });
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    if (req.url() === sandbox.issuer) {
      const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'content-type',
      };
      if (req.method() === 'OPTIONS') return route.fulfill({ headers });
      const action = req.postDataJSON().body.action;
      if (!['enroll', 'claim', 'quote'].includes(action)) return route.abort();
      const r = await fetch(sandbox.issuer, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: req.postData(),
        redirect: 'error',
      });
      console.log('sandbox', action, r.status);
      return route.fulfill({ headers, status: r.status, json: await r.json() });
    }
    const name = new URL(req.url()).pathname.slice(1);
    if (
      !req.url().startsWith(base) ||
      !/^[\w./-]+$/.test(name) ||
      name.includes('..')
    )
      return route.abort();
    return route.fulfill({
      path: resolve(ext, name),
      ...(name.endsWith('.mjs') ? { contentType: 'text/javascript' } : {}),
    });
  });
  await ctx.addInitScript((version) => {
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
      sendMessage: async (m) => ({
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
          config: {
            menu: { topology: [] },
            screenshot: { providerDefaults: true },
          },
          assignments: [],
        },
      }),
    };
    window.chrome.tabs = {
      create: async ({ url }) =>
        url.startsWith('https://checkout.stripe.com/')
          ? window.track()
          : window.open(url),
    };
    window.chrome.windows = {
      getCurrent: async () => ({ id: 1 }),
      create: async ({ url }) => {
        window.open(url);
      },
    };
  }, manifest.version);

  const page = await ctx.newPage();
  await page.goto(base + 'shelf.html');
  await page.click('#t-settings');
  await page.click('#premium summary');
  await page.waitForFunction(() =>
    document.getElementById('installation-id').textContent.startsWith('QA '),
  );
  fp = (await page.locator('#installation-id').textContent()).slice(3);
  if (!/^[A-Za-z0-9_-]{43}$/.test(fp)) throw Error('invalid fingerprint');
  await sql(
    "insert into licensing.admission values('" +
      fp +
      "',now()+interval '5 minutes')",
  );
  admitted = true;
  await page.click('#premium-enroll');
  await page.getByText('Private assignment verified.').waitFor();
  await page.click('#t-providers');
  await page.click('#lab-unlock-premium');
  await page.getByText(/Purchases are paused/).waitFor();
  assert.equal(opens, 0);
  const [popup] = await Promise.all([
    ctx.waitForEvent('page'),
    page.click('#lab-enter-key'),
  ]);
  await popup.fill(
    '#code',
    'RDN-' + crypto.randomUUID().replaceAll('-', '') + 'abcdefghijk',
  );
  await popup.click('#activate');
  await popup.getByText(/key not recognized/).waitFor();
  console.log(
    'PASS real sandbox signed enrollment, paused Unlock, Enter License Key unknown key denied',
  );
} finally {
  await browser.close();
  if (admitted) {
    await sql("delete from licensing.admission where fp='" + fp + "'");
    console.log('test admission removed');
  }
}
