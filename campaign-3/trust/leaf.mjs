// Offline custodian check. Accept only public inputs, never read private key files.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { profile, leaf, now, need } from '../../redown-mini/src/premium-contract.mjs';
import { thumb } from '../../redown-mini/src/premium-crypto.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
try {
  const [rootFile, requestFile, certificateFile] = process.argv.slice(2);
  need(process.argv.length === 5);
  const root = read(rootFile);
  const p = profile('live', 'dclyjjweytusnipwmpwe', root);
  need(Object.keys(root).sort().join() === 'crv,kty,x,y');
  const hash = createHash('sha256').update(JSON.stringify(p.root)).digest('hex');
  need(hash === '41382da20476abdfb6966ce83b55bab93c67f92759c9ffad57dd76f79893f489');
  const request = read(requestFile);
  const c = await leaf(p, read(certificateFile), 1);
  need(c.seq === request.seq && c.end > now() + 259200);
  need((await thumb(c.jwk)) === (await thumb(request.jwk)));
  need((await thumb(c.jwk)) !== (await thumb(p.root)));
  console.log('PASS owner signature and leaf request', c.seq, p.issuer, new Date(c.end * 1000).toISOString());
} catch {
  console.error('FAIL expected matching public root.json leaf.json certificate.json with >72h remaining');
  process.exitCode = 1;
}
