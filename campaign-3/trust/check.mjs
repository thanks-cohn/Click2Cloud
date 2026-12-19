// Offline candidate only. The shipped registry stays unchanged.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { profile } from '../../redown-mini/src/premium-contract.mjs';
import { sandbox } from '../../redown-mini/src/premium-registry.mjs';
import { check } from '../verify.mjs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const root = read(new URL('./root.json', import.meta.url));
const candidate = profile('live', 'dclyjjweytusnipwmpwe', root);
assert.deepEqual(Object.keys(root).sort(), ['crv', 'kty', 'x', 'y']);
assert.notEqual(candidate.root.x, sandbox.root.x);
assert.notEqual(candidate.issuer, sandbox.issuer);
const key = await crypto.subtle.importKey('jwk', root, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
const exported = await crypto.subtle.exportKey('jwk', key);
assert.ok(exported.x === root.x && exported.y === root.y);
const digest = createHash('sha256').update(JSON.stringify(candidate.root)).digest('hex');
assert.equal(digest, '41382da20476abdfb6966ce83b55bab93c67f92759c9ffad57dd76f79893f489');
console.log('Candidate issuer', candidate.issuer);
console.log('Public root SHA-256', digest);
const args = process.argv.slice(2);
if (!args.length) {
  console.log('INCOMPLETE. Independently confirm the fingerprint and supply public metadata and certificate.');
  process.exitCode = 2;
} else {
  try {
    assert.equal(args.length, 2);
    const meta = read(args[0]);
    assert.ok(meta.account === 'acct_1M8EzDEmcnQuiVpS');
    await check(meta, root, read(args[1]), candidate);
    console.log('PASS offline candidate consistency only. No release pin or provider verification.');
  } catch {
    console.error('FAIL expected matching public metadata and signed certificate.');
    process.exitCode = 1;
  }
}
