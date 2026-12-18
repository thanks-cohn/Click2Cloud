// Run inside the owner's trusted environment, only with a private output directory.
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { writeFileSync, readFileSync } from 'node:fs';
import { profile, need, seal, now, audience } from '../redown-mini/src/premium-contract.mjs';
import { sandbox } from '../redown-mini/src/premium-registry.mjs';
const [action, ref] = process.argv.slice(2);
const write = (file, value) => writeFileSync(file, value, { flag: 'wx', mode: 0o600 });
const keypair = () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  return {
    privateKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64url'),
    jwk: publicKey.export({ format: 'jwk' }),
  };
};
if (action === 'leaf') {
  const seq = Number(ref);
  need(Number.isSafeInteger(seq) && seq >= 1);
  const { privateKey, jwk } = keypair();
  write(
    'leaf.env',
    'REDOWN_V2_LEASE_SIGNER=' +
      privateKey +
      '\nREDOWN_V2_LEAF_PUBLIC=' +
      JSON.stringify(jwk) +
      '\nREDOWN_V2_LEAF_SEQUENCE=' +
      seq +
      '\n',
  );
  write('leaf.json', JSON.stringify({ seq, jwk }));
} else if (action === 'keys') {
  const random = () => randomBytes(32).toString('base64url');
  write(
    'worker.env',
    'REDOWN_V2_CERTIFY_TOKEN=' +
      random() +
      '\nREDOWN_V2_MAIL_WORKER_TOKEN=' +
      random() +
      '\nREDOWN_V2_RECOVERY_KEK=' +
      JSON.stringify({ v1: random() }) +
      '\nREDOWN_V2_KEK_VERSION=v1\n',
  );
} else if (action === 'root') {
  const { privateKey, jwk } = keypair();
  write('offline-root', privateKey);
  write('root.json', JSON.stringify(jwk));
} else if (action === 'certify') {
  const { seq, jwk } = JSON.parse(readFileSync('leaf.json'));
  const p = profile('live', ref, JSON.parse(readFileSync('root.json')));
  need(p.issuer !== sandbox.issuer);
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Buffer.from(readFileSync('offline-root', 'utf8'), 'base64url'),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const cert = await seal(
    {
      kind: 'leaf',
      iss: p.issuer,
      env: 'live',
      aud: audience,
      kid: 'live-es256-v' + seq,
      seq,
      start: now() - 60,
      end: now() + 90 * 86400,
      jwk,
    },
    key,
  );
  write('certificate.json', JSON.stringify(cert));
} else if (action === 'registry') {
  const root = JSON.parse(readFileSync('root.json'));
  const p = profile('live', ref, root);
  need(p.issuer !== sandbox.issuer && p.root.x !== sandbox.root.x);
  await crypto.subtle.importKey('jwk', p.root, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const file = new URL('../redown-mini/src/premium-registry.mjs', import.meta.url);
  const src = readFileSync(file, 'utf8');
  need(/export const live\s*=\s*null/.test(src));
  writeFileSync(
    file,
    src.replace(
      /export const live\s*=\s*null/,
      'export const live = profile("live",' + JSON.stringify(ref) + ',' + JSON.stringify(p.root) + ')',
    ),
  );
} else throw Error('Expected keys, leaf SEQUENCE, root, certify PROJECT_REF or registry PROJECT_REF');
