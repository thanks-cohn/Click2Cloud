import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const root = new URL('../../../redown-mini/', import.meta.url);

test('packaged Mini retains the public OAuth identity and includes new runtime directories automatically', async () => {
  // The research archive carries this Git blob so the same test runs outside a checkout.
  const fixture = new URL('fixtures/regular-92e7c980.json', import.meta.url);
  const bytes = existsSync(fixture) ? await readFile(fixture) :
    execFileSync('git', ['show', '92e7c980afa7925f8c452aa9ef1b15cee567154e:extension/manifest.json']);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '62be24b24fca7d5d2a730d5c58fd5314e586c8e7d9c40287ddb079c7a96dd1d3');
  const golden = JSON.parse(bytes);
  const candidate = JSON.parse(await readFile(new URL('src/manifest.json', root)));
  assert.equal(candidate.key, golden.key);
  assert.deepEqual(candidate.oauth2, golden.oauth2);
  const bindings = ['screenshot.capture.alt-q', 'screenshot.capture.ctrl-shift-y'];
  assert.deepEqual(Object.keys(candidate.commands).sort(), [...bindings, 'open.settings'].sort());
  for (const id of bindings) assert.deepEqual(candidate.commands[id].suggested_key, golden.commands[id].suggested_key);
  assert.deepEqual(candidate.commands['open.settings'].suggested_key, { default:'Ctrl+Shift+8', mac:'MacCtrl+Shift+8' });
  assert.ok(!candidate.commands['open.settings'].global);
  const staging = await mkdtemp(join(tmpdir(), 'redown-build-fault-'));
  try {
    await cp(new URL('src/', root), join(staging, 'src'), { recursive: true });
    await cp(new URL('build.mjs', root), join(staging, 'build.mjs'));
    const assets = join(staging, 'src', 'future');
    await mkdir(assets);
    for (const name of ['component.mjs', 'art.svg', '.env', 'local.test.mjs', 'client_secret.json', 'secret.key']) {
      await writeFile(join(assets, name), '// placeholder');
    }
    await cp(new URL('package.py', root), join(staging, 'package.py'));
    const build = JSON.parse(execFileSync(process.execPath, [join(staging, 'build.mjs')]));
    assert.equal(build.oauth.clientId, golden.oauth2.client_id);
    assert.equal(build.extensionId, 'ajppphdiamdobknpamcheohmdbdbeoal');
    assert.deepEqual(build.members.map(row => row.path).filter(name => name.startsWith('future/')),
      ['future/art.svg', 'future/component.mjs']);
    const pack = () => JSON.parse(execFileSync(process.platform === 'win32' ? 'py' : 'python3', ['-B', join(staging, 'package.py')]));
    assert.equal(pack().sha256, pack().sha256);
  } finally {
    await rm(staging, { force: true, recursive: true });
  }
});
