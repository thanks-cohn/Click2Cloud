import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const versions = new Set(['original', 'mini']);
const profile = process.argv[2] ?? 'mini';
assert.ok(versions.has(profile), 'Expected explicit original or mini source adapter');
const packs = await readFile(new URL('../../../tests/fixtures/images/picture.png', import.meta.url));
const catalog = JSON.parse(await readFile(new URL('vectors.json', import.meta.url)));
const pageUrl = 'https://files.example.test/folder';
const sourceUrl = 'https://files.example.test/folder/sample.png';
const cases = {
  'X-SOURCE-PARTIAL': [
    () => new Response(packs, { status: 206 }),
    () => new Response(packs, { headers: { 'Content-Range': 'bytes 0-8/200' } })
  ],
  'X-SOURCE-HTML': [
    () => new Response(packs, { headers: { 'Content-Type': 'text/html' } }),
    () => new Response('<!-- wait --><html><body>Sign in</body></html>', {
      headers: { 'Content-Type': 'image/png' }
    })
  ],
  'X-SOURCE-LENGTH': [
    () => new Response(packs, { headers: { 'Content-Length': String(packs.length + 1) } })
  ]
};

const original = profile === 'original'
  ? (await import('../../../src/basic/lib/source.js')).acquireSource : null;
const mini = profile === 'mini'
  ? (await import('../../../redown-mini/src/browser.mjs')).acquire : null;

async function capture(fetch) {
  if (original) return original({ sourceUrl }, { fetch, hasAccess: async () => true, includePreview: false });
  return mini({
    scripting: {
      async executeScript({ func, args }) {
        assert.ok(args, 'Rejected response must finish before post-capture inspection');
        const previous = { fetch: globalThis.fetch, location: globalThis.location };
        globalThis.fetch = fetch;
        globalThis.location = { href: pageUrl };
        try {
          return [{ documentId: 'synthetic-document', result: await func(...args) }];
        } finally {
          Object.assign(globalThis, previous);
        }
      }
    }
  }, { pageUrl, linkUrl: sourceUrl }, { id: 1 });
}

for (const vector of catalog.sourceVectors) {
  cases[vector.id].forEach((response, index) => {
    test(`${vector.id}-${index + 1}`, async () => {
      let requests = 0;
      await assert.rejects(capture(async (url, options) => {
        assert.equal(url, sourceUrl);
        assert.equal(options.credentials, 'omit');
        assert.equal(options.referrerPolicy, 'no-referrer');
        requests++;
        return response();
      }), { code: vector.expected });
      assert.equal(requests, 1);
    });
  });
}
