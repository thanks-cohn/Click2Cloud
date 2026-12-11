import { createHash, createPublicKey } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmod, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { scope } from './src/google.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const names = ['api.mjs', 'browser.mjs', 'config.mjs', 'contract.mjs', 'destinations.mjs', 'filename.mjs', 'google.mjs', 'icon.png', 'manifest.json', 'menu-preferences.mjs',
  'operations.mjs', 'portable.mjs', 'shelf.css', 'shelf.html', 'shelf.mjs', 'worker.mjs'];
const permissions = ['activeTab', 'scripting', 'contextMenus', 'downloads', 'sidePanel', 'storage', 'identity'];
const hostPermissions = ['https://www.googleapis.com/*'];
const regularId = 'ajppphdiamdobknpamcheohmdbdbeoal';
const manifestFields = ['manifest_version', 'name', 'description', 'version', 'minimum_chrome_version', 'incognito',
  'icons', 'action', 'side_panel', 'background', 'permissions', 'host_permissions', 'commands'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';

async function registeredProfile(path) {
  const source = await readFile(path);
  let value;
  try { value = JSON.parse(source); } catch { throw Error('Registered OAuth profile must be valid JSON'); }
  const fields = ['schemaVersion', 'clientId', 'extensionId', 'publicKey'];
  if (!value || Object.getPrototypeOf(value) !== Object.prototype || Object.keys(value).length !== fields.length ||
      fields.some(field => !Object.hasOwn(value, field)) || value.schemaVersion !== 1 ||
      typeof value.clientId !== 'string' || !/^\d+-[a-z0-9]{32}\.apps\.googleusercontent\.com$/u.test(value.clientId) ||
      typeof value.extensionId !== 'string' || !/^[a-p]{32}$/u.test(value.extensionId) || value.extensionId === regularId ||
      typeof value.publicKey !== 'string' || value.publicKey.length > 2048) {
    throw Error('Registered OAuth profile has an invalid client ID, extension ID, key, or field set');
  }
  const bytes = Buffer.from(value.publicKey, 'base64');
  if (value.publicKey !== bytes.toString('base64')) throw Error('Use canonical Base64 DER for the public key');
  let key;
  try { key = createPublicKey({ key: bytes, type: 'spki', format: 'der' }); }
  catch { throw Error('Expected a DER SubjectPublicKeyInfo public key'); }
  if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < 2048 || !key.export({ type: 'spki', format: 'der' }).equals(bytes)) {
    throw Error('Expected a canonical RSA public key of at least 2048 bits');
  }
  const extensionId = sha256(bytes).slice(0, 32).replace(/[0-9a-f]/gu, digit =>
    String.fromCharCode(97 + Number.parseInt(digit, 16)));
  if (value.extensionId !== extensionId) throw Error('Public key does not derive the declared extension ID');
  return { extensionId, publicKey: value.publicKey, clientId: value.clientId,
    configurationSha256: sha256(json(Object.fromEntries(fields.map(field => [field, value[field]])))) };
}

try {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--registered')) {
    throw Error('Usage: node redown-mini/build.mjs [--registered PATH]');
  }
  const profile = args.length ? await registeredProfile(args[1]) : null;
  const actual = (await readdir(join(root, 'src'))).sort();
  if (JSON.stringify(actual) !== JSON.stringify(names)) throw Error('Unexpected source member list');
  const contents = new Map();
  for (const name of names) {
    const path = join(root, 'src', name);
    if (!(await lstat(path)).isFile()) throw Error('Input must be a regular file: ' + name);
    contents.set(name, await readFile(path));
  }
  const manifest = JSON.parse(contents.get('manifest.json'));
  if (Object.keys(manifest).length !== manifestFields.length ||
      manifestFields.some(field => !Object.hasOwn(manifest, field)) || manifest.manifest_version !== 3 || manifest.name !== 'ReDown' ||
      !/^0\.[1-9][0-9]*\.[0-9]+$/u.test(manifest.version) ||
      manifest.key || manifest.oauth2 || manifest.optional_permissions || manifest.optional_host_permissions ||
      JSON.stringify(manifest.host_permissions) !== JSON.stringify(hostPermissions) ||
      manifest.externally_connectable || JSON.stringify(manifest.permissions) !== JSON.stringify(permissions)) {
    throw Error('Unexpected manifest identity or authority');
  }
  const icon = contents.get('icon.png');
  if (icon.length < 33 || !icon.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
      icon.toString('ascii', 12, 16) !== 'IHDR' || icon.readUInt32BE(16) !== 128 ||
      icon.readUInt32BE(20) !== 128 || icon[24] !== 8 || icon[25] !== 6) {
    throw Error('Expected a 128 by 128 RGBA PNG for the shelf and toolbar');
  }
  for (const name of names.filter(name => name.endsWith('.mjs'))) {
    execFileSync(process.execPath, ['--check', join(root, 'src', name)], { stdio: 'inherit' });
    for (const match of contents.get(name).toString('utf8').matchAll(/\bfrom ['"](.*?)['"]/gu)) {
      if (!match[1].startsWith('./') || !contents.has(match[1].slice(2))) throw Error('Unexpected module import in ' + name);
    }
  }
  const listMembers = () => names.map(path => ({ path, mode: '0644', bytes: contents.get(path).length,
    sha256: sha256(contents.get(path)) }));
  const inputs = listMembers();
  const inputsSha256 = sha256(json(inputs));
  if (profile) {
    manifest.key = profile.publicKey;
    manifest.oauth2 = { client_id: profile.clientId, scopes: [scope] };
    contents.set('manifest.json', Buffer.from(json(manifest)));
  }
  const members = profile ? listMembers() : inputs;
  const membersSha256 = profile ? sha256(json(members)) : inputsSha256;
  let git = null;
  function gitRead(args) {
    return execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  }
  try {
    const revision = gitRead(['rev-parse', 'HEAD']);
    const tree = gitRead(['rev-parse', 'HEAD^{tree}']);
    const dirty = Boolean(gitRead(['status', '--porcelain', '--', '.']));
    git = { revision, tree, dirty };
  } catch {
    // The dependency-free source tree can also build outside a Git checkout.
  }
  const receipt = {
    schemaVersion: 2, product: manifest.name, version: manifest.version,
    profile: profile ? 'registered' : 'unregistered', identity: profile?.extensionId ?? 'unpacked-path',
    ...(profile && { oauth: { clientId: profile.clientId, configurationSha256: profile.configurationSha256,
      scopes: [scope] } }),
    git, inputsSha256, dependencies: [], permissions, hostPermissions, membersSha256, members
  };
  const dist = profile ? join(root, 'dist', 'registered') : join(root, 'dist');
  await mkdir(dist, { recursive: true });
  const stage = await mkdtemp(join(dist, '.build-'));
  try {
    for (const { path } of members) {
      await writeFile(join(stage, path), contents.get(path), { mode: 0o644 });
      await chmod(join(stage, path), 0o644);
    }
    const output = join(dist, 'unpacked');
    await rm(output, { recursive: true, force: true });
    await rename(stage, output);
    await writeFile(join(dist, 'build-receipt.json'), json(receipt));
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
  console.log(json(receipt));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
