// Adapt Regular's recursive runtime copy and inventory (scripts/build-extension.mjs).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmod, cp, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { basename, join } from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';
const dist = join(root, 'dist');
const source = join(root, 'src');
const development = /^(?:\.|node_modules$|__tests__$|__pycache__$|tests?$|fixtures?$|coverage$|dev$|work$|docs?$|package(?:-lock)?\.json$)|\.(?:test|spec)\.[cm]?[jt]s$|\.(?:map|log|bak|md|pyc)$/iu;
const privateFile = /(?:^|[-_.])(?:credentials?|secrets?|client[-_]?secret|service[-_]?account|tokens?|private[-_]?key|id_rsa)(?:[-_.]|$)|\.(?:pem|key|p12|pfx|env|jks)$/iu;

async function inventory(dir, prefix = '') {
  const members = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    const path = prefix + entry.name;
    if (entry.isDirectory()) members.push(...await inventory(file, path + '/'));
    else {
      const bytes = await readFile(file);
      await chmod(file, 0o644);
      members.push({ path, mode: '0644', bytes: bytes.length, sha256: sha256(bytes) });
    }
  }
  return members.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
}

function provenance() {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    return { revision: git('rev-parse', 'HEAD'), tree: git('rev-parse', 'HEAD^{tree}'),
      dirty: Boolean(git('status', '--porcelain', '--', '.')) };
  } catch { return null; } // Also builds outside Git.
}

await mkdir(dist, { recursive: true });
const stage = await mkdtemp(join(dist, '.build-'));
try {
  await cp(source, stage, { recursive: true, filter: async path => {
    const name = basename(path);
    if (development.test(name) || privateFile.test(name)) return false;
    const stat = await lstat(path);
    return stat.isFile() || stat.isDirectory();
  } });
  const manifest = JSON.parse(await readFile(join(stage, 'manifest.json'), 'utf8'));
  if (manifest.manifest_version !== 3 || !/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){0,3}$/u.test(manifest.version) ||
      manifest.version.split('.').some(part => +part > 65535) || !/[1-9]/u.test(manifest.version)) throw Error('Invalid Chrome version');
  const keySha256 = sha256(Buffer.from(manifest.key, 'base64'));
  const extensionId = keySha256.slice(0, 32).replace(/[0-9a-f]/gu, digit => String.fromCharCode(97 + parseInt(digit, 16)));
  const members = await inventory(stage);
  const membersSha256 = sha256(json(members));
  const receipt = { schemaVersion: 1, product: manifest.name, version: manifest.version, extensionId,
    oauth: { clientId: manifest.oauth2.client_id, scopes: manifest.oauth2.scopes, keySha256 }, git: provenance(),
    permissions: manifest.permissions, hostPermissions: manifest.host_permissions, membersSha256, members };
  const output = join(dist, 'unpacked');
  await rm(output, { recursive: true, force: true });
  await rename(stage, output);
  await writeFile(join(dist, 'build-receipt.json'), json(receipt));
  console.log(json(receipt));
} finally {
  await rm(stage, { recursive: true, force: true });
}
