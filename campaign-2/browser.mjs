// Exercise unmodified packaged modules in Chromium. Mock only chrome.storage and HTTP.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const dir = resolve(process.argv[2]);
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium' });
try {
  const ids = [];
  for (let i = 0; i < 2; i++) {
    const page = await browser.newPage();
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'packaged.invalid')
        return route.fulfill({ status: 403, json: { code: 'DENIED' } });
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<body></body>' });
      const name = url.pathname.slice(1);
      if (!/^[a-z0-9.-]+$/.test(name)) return route.abort();
      return route.fulfill({
        path: resolve(dir, name),
        contentType: name.endsWith('.mjs') ? 'text/javascript' : 'text/html',
      });
    });
    await page.addInitScript(() => {
      window.chrome.storage = {
        local: {
          get: async (k) => ({ [k]: JSON.parse(localStorage.getItem(k)) }),
          set: async (o) => Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))),
          remove: async (k) => localStorage.removeItem(k),
        },
      };
    });
    async function show() {
      await page.goto('https://packaged.invalid/');
      await page.evaluate(async () => {
        const html = await (await fetch('/shelf.html')).text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        document.body.append(doc.querySelector('#premium'));
        await import('/premium-ui.mjs');
      });
      await page.getByText('Private enrollment required').waitFor({ timeout: 5000 });
      return page.locator('#installation-id').textContent();
    }
    const id = await show();
    assert.match(id, /^QA [\w-]{43}$/);
    assert.equal(id, await show());
    ids.push(id);
    await page.locator('summary').click();
    await page.locator('#premium-enroll').click();
    await page.getByText('Enrollment missing or expired').waitFor({ timeout: 5000 });
  }
  assert.notEqual(...ids);
  console.log(
    'PASS two isolated Chromium contexts, nonextractable key persistence through reload, private status and denied enrollment (mock storage and HTTP)',
  );
} finally {
  await browser.close();
}
