// Disposable Chromium DOM test. The production shelf runs with controlled Chrome API replies.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

const [baseline, captures] = process.argv.slice(2);
const directory = baseline || new URL('../../../redown-mini/dist/unpacked/', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', chromiumSandbox: true,
  ignoreDefaultArgs: ['--hide-scrollbars'] });
const samples = [];
try {
  for (const [width, height, scale, touch, reducedMotion] of [
    [365, 540, 100, false, 'no-preference'], [365, 768, 100, false, 'no-preference'],
    [285, 560, 100, false, 'no-preference'], [480, 680, 100, false, 'no-preference'],
    [320, 280, 175, false, 'reduce'], [365, 450, 100, true, 'reduce']
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch,
      reducedMotion });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      const status = { version: '0.1.8', config: { screenshot: { revision: 0 }, menu: { revision: 0 } }, menuReady: true,
        assignments: [{ command: 'screenshot.capture.alt-q', shortcut: null }, { command: 'screenshot.capture.ctrl-shift-y', shortcut: null }],
        google: { state: 'unregistered' }, positions: [{ provider: 'local', id: 'redown', ready: true, enabled: true }],
        operations: [], debug: false };
      globalThis.chrome = { runtime: { getManifest: () => ({ version: status.version }),
        sendMessage: async () => ({ ok: true, version: 1, value: status }) }, storage: { onChanged: { addListener() {} } } };
    });
    // All requests, including external ones, are intercepted. No provider has a live transport.
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      const name = url.pathname.slice(1);
      const type = { html: 'text/html', css: 'text/css', mjs: 'text/javascript', png: 'image/png' }[name.split('.').at(-1)];
      if (url.origin !== 'http://fixture.test' || !/^[a-z0-9.-]+$/u.test(name) || !type) return route.abort();
      await route.fulfill({ contentType: type, body: await readFile(resolve(directory, name)) });
    });
    await page.goto('http://fixture.test/shelf.html');
    // Exercise classic scrollbar geometry even on runners with overlay defaults.
    await page.addStyleTag({ content: '::-webkit-scrollbar{width:15px;height:15px} ::-webkit-scrollbar-thumb{background:#a9a59d;border-radius:8px;border:3px solid #fffdf6}' });
    await page.locator('#version').getByText('0.1.8').waitFor();
    await page.evaluate(size => { document.documentElement.style.fontSize = size + '%'; }, scale);
    const measurement = () => page.evaluate(() => {
      const geometry = selector => {
        const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
        return [x, y, width, height].map(value => Math.round(value * 100) / 100);
      };
      const scroll = document.scrollingElement;
      const content = document.querySelector('.content');
      return {
        shell: geometry('.shell'), rail: geometry('.rail'), tabs: geometry('.tabs'), foot: geometry('.foot'),
        drive: geometry('#drive-card'), local: geometry('#local-card'), detail: geometry('#drive-details'),
        viewport: [innerWidth, innerHeight], root: [scroll.scrollTop, scroll.clientWidth, scroll.scrollHeight],
        content: content ? [content.scrollTop, content.clientHeight, content.scrollHeight] : null,
        horizontal: scroll.scrollWidth > scroll.clientWidth || (content && content.scrollWidth > content.clientWidth)
      };
    });
    const drive = page.locator('#drive-card');
    const heading = drive.locator('h2');
    const toggle = drive.getByRole('button', { name: 'Google Drive destinations' });
    // At accessible short heights, place the heading in view deliberately before sampling a pointer move.
    await (touch ? toggle : heading).scrollIntoViewIfNeeded();
    const before = await measurement();
    if (captures && width === 365 && height === 540 && !baseline) {
      await page.screenshot({ path: resolve(captures, 'after-collapsed.png') });
    }
    if (touch) await toggle.tap();
    else {
      const { x, y, width, height } = await heading.boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
    }
    await page.waitForFunction(() => document.querySelector('#drive-card .expand').ariaExpanded === 'true');
    const frames = [];
    for (let index = 0; index < 10; index++) {
      frames.push(await measurement());
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    }
    await page.waitForTimeout(380);
    const after = await measurement();
    if (captures && width === 365 && height === 540) {
      await page.screenshot({ path: resolve(captures, (baseline ? 'before' : 'after') + '-expanded.png') });
    }
    samples.push({ width, height, scale, touch, reducedMotion, before, frames, after });
    if (!baseline) {
      assert.deepEqual(errors, []);
      for (const sample of [before, ...frames, after]) {
        assert.ok(!sample.horizontal, 'horizontal overflow');
        assert.equal(sample.root[0], before.root[0], 'hover moved document scroll');
        assert.equal(sample.content[0], before.content[0], 'hover moved content scroll');
        for (const key of ['shell', 'rail', 'tabs', 'foot', 'drive', 'local']) {
          assert.deepEqual([sample[key][0], sample[key][2]], [before[key][0], before[key][2]], key + ' horizontal geometry');
        }
        if (height > 416) {
          assert.deepEqual(sample.foot, before.foot, 'anchored footer');
          assert.ok(sample.foot[1] + sample.foot[3] <= height, 'visible footer');
        }
      }
      if (reducedMotion === 'no-preference') {
        assert.ok(frames.some(frame => frame.detail[3] > 0 && frame.detail[3] < after.detail[3]), 'intermediate expansion');
      }
      if (touch) await toggle.tap();
      else {
        await toggle.focus();
        await page.keyboard.press('Escape');
      }
      await page.waitForFunction(() => document.querySelector('#drive-details').inert);
      if (!touch && height > 416) {
        // Cross the adjacent heading as the other card is closing, then leave rapidly.
        await page.locator('#local-card h2').hover();
        await page.waitForFunction(() => !document.querySelector('#local-details').inert);
        await page.mouse.move(1, 1);
        await page.mouse.move(2, 2);
        await page.waitForFunction(() => document.querySelector('#local-details').inert);
      }
      const settings = page.getByRole('tab', { name: 'Settings' });
      await settings.click();
      const operationalScroll = await page.evaluate(() => {
        const pane = document.querySelector('.content');
        return pane.scrollHeight > pane.clientHeight || document.documentElement.scrollHeight > innerHeight;
      });
      assert.ok(operationalScroll, 'settings remain scrollable');
      if (height > 416) {
        assert.deepEqual((await measurement()).foot, before.foot, 'footer stays aligned after selecting Settings');
        if (!touch) {
          const { x, y, width, height } = await page.locator('.content').boundingBox();
          await page.mouse.move(x + width / 2, y + height / 2);
          await page.mouse.wheel(0, 180);
          await page.waitForFunction(() => document.querySelector('.content').scrollTop > 0);
          const scrolled = await measurement();
          assert.equal(scrolled.root[0], 0, 'wheel moved only the content region');
          assert.deepEqual(scrolled.foot, before.foot);
        }
      }
    }
    await page.close();
  }
  console.log(JSON.stringify({ tier: 'Chromium DOM and synthetic extension API', chromium: browser.version(), samples }, null, 2));
} finally {
  await browser.close();
}
