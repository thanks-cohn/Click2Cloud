// Prepare an isolated version-matched lab copy. Keep all source and installed hash checks.
import { cpSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root = fileURLToPath(new URL('../', import.meta.url));
const receipt = JSON.parse(readFileSync(join(root, 'campaign-3/release/build-receipt.json')));
assert.ok(
  receipt.version === '0.1.18.30' &&
    receipt.extensionId === 'ajppphdiamdobknpamcheohmdbdbeoal' &&
    receipt.members.length > 40,
);
const dest = mkdtempSync(join(tmpdir(), 'ReDown-III-'));
const sub = 'laboratory/agent-native/campaign13';
const lab = join(dest, sub);
mkdirSync(lab, { recursive: true });
for (const { path, sha256 } of receipt.members) {
  assert.ok(!path.includes('..') && /^[a-zA-Z0-9._/-]+$/.test(path));
  const file = join(root, 'campaign-3/release/unpacked', path);
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), sha256);
  cpSync(file, join(dest, 'redown-mini/src', path));
}
cpSync(join(root, 'campaign-3/release/build-receipt.json'), join(dest, 'build-receipt.json'));
cpSync(join(root, sub), lab, {
  recursive: true,
  filter: (path) => !/[\\/](private|node_modules|__pycache__|\.venv)$/.test(path),
});
const physical='laboratory/agent-native/campaign11/physical.py';
cpSync(join(root, physical),join(dest,physical));
const pin = join(lab, 'plan14.py');
const text = readFileSync(pin, 'utf8');
assert.equal(text.match(/^BUILD = "0\.1\.17"$/gm)?.length, 1);
writeFileSync(pin, text.replace(/^BUILD = "0\.1\.17"$/m, 'BUILD = "' + receipt.version + '"'));
console.log(dest);
