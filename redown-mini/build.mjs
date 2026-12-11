import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmod, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const names = ['api.mjs', 'browser.mjs', 'config.mjs', 'contract.mjs', 'destinations.mjs', 'filename.mjs', 'google.mjs', 'icon.png', 'manifest.json', 'menu-preferences.mjs',
  'operations.mjs', 'portable.mjs', 'shelf.css', 'shelf.html', 'shelf.mjs', 'worker.mjs'];
const permissions = ['activeTab', 'scripting', 'contextMenus', 'downloads', 'sidePanel', 'storage', 'identity'];
const hostPermissions = ['https://www.googleapis.com/*'];
// Public identity from 92e7c980:extension/manifest.json. Pin decoded key bytes.
const goldenKeySha256 = '09fff7380c3e1adf0c274e7c31314e0baba1cedd67f37b30fc64d5515b422943';
const goldenClient = '763628402500-nnvp04squ9dfpbsvp64egvgkhddlb0ff.apps.googleusercontent.com';
const driveScope = 'https://www.googleapis.com/auth/drive.file';
const extensionId = 'ajppphdiamdobknpamcheohmdbdbeoal';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';

try {
  const actual = (await readdir(join(root, 'src'))).sort();
  if (JSON.stringify(actual) !== JSON.stringify(names)) throw Error('Unexpected source member list');
  const contents = new Map();
  for (const name of names) {
    const path = join(root, 'src', name);
    if (!(await lstat(path)).isFile()) throw Error('Input must be a regular file: ' + name);
    contents.set(name, await readFile(path));
  }
  const manifest = JSON.parse(contents.get('manifest.json'));
  const key = Buffer.from(typeof manifest.key === 'string' ? manifest.key : '', 'base64');
  const keyHash = sha256(key);
  const derivedId = keyHash.slice(0, 32).replace(/[0-9a-f]/gu, digit => String.fromCharCode(97 + parseInt(digit, 16)));
  if (manifest.manifest_version !== 3 || manifest.name !== 'ReDown' ||
      !/^0\.[1-9][0-9]*\.[0-9]+$/u.test(manifest.version) ||
      key.toString('base64') !== manifest.key || keyHash !== goldenKeySha256 || derivedId !== extensionId ||
      manifest.oauth2?.client_id !== goldenClient || Object.keys(manifest.oauth2 ?? {}).length !== 2 ||
      JSON.stringify(manifest.oauth2?.scopes) !== JSON.stringify([driveScope]) ||
      ['optional_permissions', 'optional_host_permissions', 'externally_connectable', 'content_scripts', 'web_accessible_resources',
        'content_security_policy', 'sandbox', 'update_url'].some(field => Object.hasOwn(manifest, field)) ||
      JSON.stringify(manifest.host_permissions) !== JSON.stringify(hostPermissions) ||
      JSON.stringify(manifest.permissions) !== JSON.stringify(permissions)) {
    throw Error('Unexpected manifest identity or authority');
  }
  if (!contents.get('icon.png').subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    throw Error('Invalid icon');
  }
  for (const name of names.filter(name => name.endsWith('.mjs'))) {
    execFileSync(process.execPath, ['--check', join(root, 'src', name)], { stdio: 'inherit' });
    for (const match of contents.get(name).toString('utf8').matchAll(/\bfrom ['"](.*?)['"]/gu)) {
      if (!match[1].startsWith('./') || !contents.has(match[1].slice(2))) throw Error('Unexpected module import in ' + name);
    }
  }
  const members = names.map(path => ({ path, mode: '0644', bytes: contents.get(path).length,
    sha256: sha256(contents.get(path)) }));
  const membersSha256 = sha256(json(members));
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
    schemaVersion: 1, product: manifest.name, version: manifest.version,
    identity: 'regular-redown', extensionId, oauth: { clientId: goldenClient, scopes: [driveScope], keySha256: keyHash }, git, inputsSha256: membersSha256,
    dependencies: [], permissions, hostPermissions, membersSha256, members
  };
  const dist = join(root, 'dist');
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
