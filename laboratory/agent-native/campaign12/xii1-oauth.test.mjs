import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createGoogle, scope } from '../../../redown-mini/src/google.mjs';

test('public key and ID checked before registering; profile outputs stay separate', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'redown-xii1-'));
  const home = join(temp, 'mini');
  try {
    const original = new URL('../../../redown-mini/', import.meta.url);
    await cp(new URL('src/', original), join(home, 'src'), { recursive: true });
    for (const name of ['build.mjs', 'package.py']) await cp(new URL(name, original), join(home, name));
    const build = (...args) => JSON.parse(execFileSync(process.execPath, [join(home, 'build.mjs'), ...args]));
    const read = async (...names) => JSON.parse(await readFile(join(home, 'dist', ...names)));
    const unregistered = build();
    assert.equal(unregistered.profile, 'unregistered');
    const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const der = publicKey.export({ type: 'spki', format: 'der' });
    const hex = createHash('sha256').update(der).digest('hex').slice(0, 32);
    const extensionId = Array.from(hex, char => 'abcdefghijklmnop'[Number.parseInt(char, 16)]).join('');
    const config = join(temp, 'oauth.json');
    const clientId = '123456789012-' + 'q'.repeat(32) + '.apps.googleusercontent.com';
    const profile = { schemaVersion: 1, publicKey: der.toString('base64'), extensionId, clientId };
    await writeFile(config, JSON.stringify(profile));
    const receipt = build('--registered', config);
    assert.equal(receipt.identity, extensionId);
    assert.equal(receipt.inputsSha256, unregistered.inputsSha256);
    assert.notEqual(receipt.membersSha256, unregistered.membersSha256);
    const manifest = await read('registered', 'unpacked', 'manifest.json');
    assert.equal(manifest.key, profile.publicKey);
    assert.deepEqual(manifest.oauth2, { client_id: clientId, scopes: [scope] });
    const baseManifest = await read('unpacked', 'manifest.json');
    assert.equal(Object.hasOwn(baseManifest, 'key'), false);
    assert.equal(Object.hasOwn(baseManifest, 'oauth2'), false);
    assert.deepEqual(manifest.permissions, baseManifest.permissions);
    assert.deepEqual(manifest.host_permissions, baseManifest.host_permissions);
    const packageProfile = (...args) => JSON.parse(execFileSync('python3', ['-B', join(home, 'package.py'), ...args]));
    const archive = packageProfile('--registered');
    assert.equal(archive.identity, extensionId);
    assert.equal(archive.membersSha256, receipt.membersSha256);
    assert.equal(packageProfile('--registered').sha256, archive.sha256);
    assert.equal(packageProfile().membersSha256, unregistered.membersSha256);
    for (const override of [{ clientId: 'wrong.example' }, { extensionId: 'a'.repeat(32) },
      { extensionId: 'ajppphdiamdobknpamcheohmdbdbeoal' }, { publicKey: 'AQID' }, { clientSecret: 'disallowed' }]) {
      await writeFile(config, JSON.stringify({ ...profile, ...override }));
      const invalid = spawnSync(process.execPath, [join(home, 'build.mjs'), '--registered', config], { encoding: 'utf8' });
      assert.equal(invalid.status, 1);
      assert.doesNotMatch(invalid.stderr, /disallowed|wrong\.example/u);
      assert.deepEqual(await read('registered', 'build-receipt.json'), receipt);
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('switching the registered client fences passive restore, old folders and unsettled receipts', async () => {
  const disk = { localMarker: { revision: 2 } };
  const calls = [];
  let denyReset = false;
  const identity = {
    async clearAllCachedAuthTokens() { calls.push('clear'); if (denyReset) throw Error('controlled denial'); },
    async getAuthToken(settings) { calls.push(settings.interactive ? 'interactive' : 'passive'); return { token: 'fixture', grantedScopes: [scope] }; }
  };
  const storage = { async get(key) { return { [key]: structuredClone(disk[key]) }; },
    async set(update) { Object.assign(disk, structuredClone(update)); } };
  const open = name => createGoogle({ extensionId: 'a'.repeat(32), registration: {
    client_id: '12345-' + name + '.apps.googleusercontent.com', scopes: [scope]
  }, identity, storage, request: async url => Response.json(url.includes('/about?')
    ? { user: { permissionId: 'actor-a' } } : { id: 'root-a', mimeType: 'application/vnd.google-apps.folder', trashed: false }) });
  const first = open('first');
  await first.connect(true);
  const oldAuthority = first.readiness()['general-cloud'];
  assert.deepEqual(calls, ['clear', 'interactive']);
  await open('first').connect(false);
  assert.equal(calls.at(-1), 'passive');
  denyReset = true;
  await assert.rejects(() => open('second').connect(false), { code: 'GOOGLE_PROFILE_RESET_UNCONFIRMED' });
  denyReset = false;
  disk['redown-mini.google.folders.v1'] = { 'actor-a': { id: 'retained-folder' } };
  const replacement = open('second');
  await replacement.connect(false);
  assert.equal(calls.at(-1), 'clear');
  assert.deepEqual(replacement.readiness(), {});
  assert.deepEqual(disk['redown-mini.google.folders.v1'], {});
  assert.deepEqual(disk.localMarker, { revision: 2 });
  await replacement.connect(true);
  assert.notEqual(replacement.readiness()['general-cloud'].epoch, oldAuthority.epoch);
  await assert.rejects(() => replacement.reconcile({ authority: oldAuthority }), { code: 'GOOGLE_AUTH_CHANGED' });
  const reverted = open('first');
  await reverted.connect(false);
  assert.deepEqual(reverted.readiness(), {});
});
