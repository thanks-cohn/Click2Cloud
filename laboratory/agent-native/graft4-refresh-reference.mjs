// Regenerate only the current sections named by the two integrity tests.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? '.');
const check = process.argv.includes('--check');
const paths = [];
async function walk(directory) {
  for (const entry of await readdir(resolve(root, directory), { withFileTypes: true })) {
    const path = directory + '/' + entry.name;
    if (entry.isDirectory()) await walk(path);
    else if (/\.(mjs|js|json|html|css|png|svg)$/.test(path)) paths.push(path);
  }
}
async function update(path, change) {
  const file = resolve(root, path);
  const value = JSON.parse(await readFile(file, 'utf8'));
  const oldValue = JSON.stringify(value);
  await change(value);
  if (JSON.stringify(value) === oldValue) return;
  if (check) throw new Error(path + ' is stale');
  await writeFile(file, JSON.stringify(value, null, 2) + '\n');
}
for (const path of ['src', 'extension', 'right2cloud-module/src']) await walk(path);
await update('11.2026/workings/right-click-workings.json', async value => {
  value.currentImplementation.sourceFiles = Object.fromEntries(await Promise.all(paths.sort().map(async path =>
    [path, createHash('sha256').update(await readFile(resolve(root, path))).digest('hex')])));
});
const load = path => import(pathToFileURL(resolve(root, path)).href);
const [{ toolRegistry }, { describeReliability }, { CRITICAL_BOUNDARIES }, { BUILD_INFO }] = await Promise.all([
  load('src/api/service.mjs'), load('src/glaciaring/reliability.mjs'), load('src/glaciaring/index.mjs'),
  load('src/build-info.mjs'),
]);
await update('docs/evidence/reliability-ratchet/system-map.json', value => {
  value.description = describeReliability(toolRegistry, CRITICAL_BOUNDARIES, {
    extensionVersion: BUILD_INFO.extensionVersion, apiVersion: BUILD_INFO.apiVersion,
  });
});
