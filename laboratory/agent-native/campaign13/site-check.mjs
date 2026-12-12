import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve(process.argv[2] ?? 'site');
const { search, prepare } = await import(pathToFileURL(resolve(root, 'search.js')));
const load = async (name) => JSON.parse(await readFile(resolve(root, name + '.json')));
const catalog = await load('catalog');
const queries = await load('search-tests');
const items = catalog.resources.map(prepare);
for (const c of queries.cases) {
  assert.deepEqual(
    search(items, c.query, c.category, c.filter).map((x) => x.id),
    c.expected_ids,
  );
}
console.log(
  JSON.stringify({
    tier: 'pinned catalog search order',
    queries: queries.cases.length,
    records: items.length,
    photos: 'BLOCKED',
  }),
);
