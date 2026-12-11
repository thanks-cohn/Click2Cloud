import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { convertManifest, recombineManifest } from '../../../redown-mini/src/portable.mjs';

const cases = [];
for (const kind of ['menu', 'screenshot']) for (const name of ['local', 'all']) {
  const source = await readFile(new URL('fixtures/' + kind + '-' + name + '.json', import.meta.url), 'utf8');
  cases.push({ kind, source, ...(await convertManifest(kind, source)) });
}
const stage = await mkdtemp(join(tmpdir(), 'redown-xii-original-'));
const result = [];
try {
  for (const revision of [
    'fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4', '987fe3d4c228443814f7a1f2206c15a64f14d1fe',
    '92e7c980afa7925f8c452aa9ef1b15cee567154e'
  ]) {
    const dir = join(stage, revision);
    const archive = execFileSync('git', ['archive', '--format=tar', revision, 'src', 'extension', 'right2cloud-module', 'package.json'],
      { maxBuffer: 45 * 1024 ** 2 });
    await mkdir(dir);
    execFileSync('tar', ['-xf', '-'], { cwd: dir, input: archive });
    const menu = await import(pathToFileURL(join(dir, 'src/manifest/schema.mjs')));
    const screenshot = await import(pathToFileURL(join(dir, 'src/screenshot/rules.mjs')));
    for (const entry of cases) {
      const parse = entry.kind === 'menu' ? menu.parseManifest : screenshot.parseScreenshotManifest;
      assert.throws(() => parse(entry.source), undefined, revision + ' should reject an extended envelope');
      const projected = parse(entry.projection);
      assert.equal(projected.schemaVersion, 1);
      const joined = await recombineManifest(entry.kind, entry.projection, entry.extraction);
      assert.deepEqual(JSON.parse(joined.text), JSON.parse(entry.source));
      result.push({ revision, kind: entry.kind, legacyAccepted: true, extendedRejected: true, recombinationMatched: true });
    }
  }
  console.log(JSON.stringify(result, null, 2));
} finally {
  await rm(stage, { recursive: true, force: true });
}
