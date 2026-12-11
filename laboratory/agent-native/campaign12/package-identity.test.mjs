import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const root = new URL('../../../redown-mini/', import.meta.url);

test('candidate matches the golden public identity and rejects any expansion or substituted identity', async () => {
  const golden = JSON.parse(execFileSync('git', ['show', '92e7c980afa7925f8c452aa9ef1b15cee567154e:extension/manifest.json']));
  const candidate = JSON.parse(await readFile(new URL('src/manifest.json', root)));
  assert.equal(candidate.key, golden.key);
  assert.deepEqual(candidate.oauth2, golden.oauth2);
  for (const [id, command] of Object.entries(candidate.commands)) assert.deepEqual(command.suggested_key, golden.commands[id].suggested_key);
  const staging = await mkdtemp(join(tmpdir(), 'redown-build-fault-'));
  try {
    await cp(new URL('src/', root), join(staging, 'src'), { recursive: true });
    await cp(new URL('build.mjs', root), join(staging, 'build.mjs'));
    const build = () => spawnSync(process.execPath, [join(staging, 'build.mjs')], { encoding: 'utf8' });
    assert.equal(build().status, 0);
    for (const mutation of [
      value => { value.key = Buffer.from('different public bytes').toString('base64'); },
      value => { value.oauth2.client_id = '123-other.apps.googleusercontent.com'; },
      value => { value.oauth2.scopes.push('https://www.googleapis.com/auth/drive'); },
      value => { value.permissions.push('tabs'); },
      value => { value.host_permissions.push('https://example.invalid/*'); },
      value => { value.optional_permissions = []; }
    ]) {
      const manifest = structuredClone(candidate);
      mutation(manifest);
      await writeFile(join(staging, 'src', 'manifest.json'), JSON.stringify(manifest));
      const result = build();
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Unexpected manifest identity or authority/u);
    }
  } finally {
    await rm(staging, { force: true, recursive: true });
  }
});
