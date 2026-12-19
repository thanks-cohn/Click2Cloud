// Offline, read-only public data checks. Never accept Stripe, Supabase or signing secrets.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { profile, leaf, need, now } from '../redown-mini/src/premium-contract.mjs';
import { thumb } from '../redown-mini/src/premium-crypto.mjs';
import { live, sandbox } from '../redown-mini/src/premium-registry.mjs';
import { events } from './service.mjs';
const hash = (jwk) => createHash('sha256').update(JSON.stringify(jwk)).digest('hex');
export async function check(meta, root, certificate, pin = live) {
  const fields =
    'project rootSha256 account observedAccount product price cents currency livemode active type issuer endpoint apiVersion events privatePurchases sender'.split(
      ' ',
    );
  need(Object.keys(meta).length === fields.length && fields.every((k) => Object.hasOwn(meta, k)));
  const p = profile('live', meta.project, root);
  need(p.issuer !== sandbox.issuer && p.root.x !== sandbox.root.x && hash(p.root) === meta.rootSha256);
  await thumb(p.root);
  const c = await leaf(p, certificate, 1);
  need(c.end > now() + 259200 && (await thumb(c.jwk)) !== (await thumb(p.root)));
  need(
    meta.issuer === p.issuer &&
      meta.endpoint === p.issuer + '/stripe' &&
      meta.apiVersion === '2025-04-30.basil',
  );
  need(
    /^acct_[a-zA-Z0-9]+$/.test(meta.account) &&
      meta.account === meta.observedAccount &&
      /^prod_[a-zA-Z0-9]+$/.test(meta.product) &&
      /^price_[a-zA-Z0-9]+$/.test(meta.price),
  );
  need(
    meta.livemode === true &&
      meta.active === true &&
      meta.privatePurchases === false &&
      meta.currency === 'usd' &&
      [100, 150, 699].includes(meta.cents) &&
      meta.type === 'one_time' &&
      /^[a-z0-9+_-]+@tinker\.services$/.test(meta.sender),
  );
  need(
    Array.isArray(meta.events) &&
      meta.events.length === events.length &&
      events.every((x) => meta.events.includes(x)),
  );
  need(pin && pin.mode === 'live' && pin.issuer === p.issuer && hash(pin.root) === meta.rootSha256);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.log('Offline registry audit. Sandbox issuer', sandbox.issuer);
    console.log('Required event set', events.join(', '));
    console.log(
      live
        ? 'INCOMPLETE supply public metadata, root and certificate'
        : 'BLOCKED no production pin. No network calls or writes.',
    );
    process.exitCode = 2;
  } else
    try {
      need(args.length === 3);
      const [meta, root, certificate] = args.map((f) => JSON.parse(readFileSync(f, 'utf8')));
      await check(meta, root, certificate);
      console.log(
        'PASS offline public configuration only. No provider, private key, delivery or payment proof.',
      );
    } catch {
      console.error('FAIL public configuration, pin or certificate missing, mismatched or unsafe');
      process.exitCode = 1;
    }
}
