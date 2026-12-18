// Temporary sandbox-only certifier. Never return a private key or arbitrary signature.
import postgres from 'npm:postgres@3.4.7';
import { need, seal, open, now, audience } from './premium-contract.mjs';
import { unb64, publicJwk } from './premium-crypto.mjs';
import { sandbox } from './premium-registry.mjs';
const token = Deno.env.get('REDOWN_V2_CERTIFY_TOKEN');
const getKey = (encoded: string) =>
  crypto.subtle.importKey('pkcs8', unb64(encoded), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
Deno.serve(async (req) => {
  try {
    need(
      req.method === 'POST' &&
        token &&
        token.length >= 32 &&
        req.headers.get('Authorization') === 'Bearer ' + token,
    );
    need(Deno.env.get('SUPABASE_URL') + '/functions/v1/redown-v2' === sandbox.issuer);
    const seq = Number(Deno.env.get('REDOWN_V2_LEAF_SEQUENCE'));
    need(Number.isSafeInteger(seq) && seq > 0);
    const jwk = publicJwk(JSON.parse(Deno.env.get('REDOWN_V2_LEAF_PUBLIC')!));
    await open(
      await seal({ test: crypto.randomUUID() }, await getKey(Deno.env.get('REDOWN_V2_LEASE_SIGNER')!)),
      jwk,
    );
    const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false });
    try {
      const [row] =
        await sql`select decrypted_secret from vault.decrypted_secrets where name='redown_lab_es256_signer_v1'`;
      const cert = await seal(
        {
          kind: 'leaf',
          iss: sandbox.issuer,
          env: 'sandbox',
          aud: audience,
          kid: 'sandbox-es256-v' + seq,
          seq,
          start: now() - 60,
          end: now() + 90 * 86400,
          jwk,
        },
        await getKey(JSON.parse(row.decrypted_secret).pkcs8),
      );
      await open(cert, sandbox.root);
      return Response.json(cert);
    } finally {
      await sql.end();
    }
  } catch {
    return new Response(null, { status: 403 });
  }
});
