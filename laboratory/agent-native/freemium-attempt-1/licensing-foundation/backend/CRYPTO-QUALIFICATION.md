# Cryptographic qualification handoff — 2026-12-16

## Verified
- Hosted Deno Edge runtime, real paid sandbox license, real private PostgreSQL transaction primitives, WebCrypto P-256 keys and ES256 signatures.
- 36 assertions passed (HTTP 200 QUALIFICATION_PASSED); see backend/evidence/crypto-qualification-20261216.json. First run rejected JWK parameter serialization; correction forces text before casting to jsonb. Do not repeat the double serialization.
- Exact 24-hour refresh and 72-hour hard expiry; three installations allowed, fourth refused; retirement holds slot to expiry. Same challenge returns same reservation. Signed claims verified after finalization. Wrong owner/key, changed nonce, expiration, copied lease without key, wrong environment, unknown signer and altered claims rejected.
- HMAC raw-body test fixtures passed valid, changed body, stale timestamp, wrong secret and ambiguous timestamp cases. These were synthetic signatures; not a delivered Stripe webhook.
- All qualification mutations rolled back. One paid active sandbox license remains, no installation/challenge/lease records, public purchases disabled. Original read-only admin diagnostic restored. No real payment, production signer, or public customer API deployed.

## Source
- backend/reference/crypto-reference.mjs: portable WebCrypto reference, sandbox only. Proof canonical bytes = UTF-8 JSON array of domain, owner UUID, license UUID, SKU, operation, challenge UUID, activation UUID or null, RFC 7638 P-256 public-key thumbprint, base64url nonce, integer expiration. Challenge stores SHA-256 of UTF-8 nonce string (not decoded bytes); enforce exactly one representation everywhere.
- backend/reference/qualification.mjs: fixed sandbox owner/license, rollback-only test harness; never expose or bundle in the extension. Requires a trusted development DB connection; tested with postgres.js 3.4.7. Test-only ephemeral signing key and trust root; no private keys persisted. Do not use broad SUPABASE_DB_URL as the authority for a production endpoint.
- API contract remains proposed. Reference JWS uses v, iss, aud, env, jti, license, activation, cnf, generation, policy_version, iat, refresh_after, exp, kid. Client verifier checks local key possession as well as signature, environment and binding. Independent review must harden claim schemas and trusted time/rollback handling before packaging.
- Preserve separate test/live keys and deployment environments. Do not grant customer-facing access to private SQL routines. Never infer payment from return URL.

## Next gates
1. Persistent webhook receiver: endpoint-specific Stripe signing secret, raw-body verification and bounded input, authoritative event/session/line items/payment/charge retrieval, expected test account, deduplication and retry semantics. Test actual delivered/replayed/invalid events; refund/dispute handling must be explicit.
2. Customer API and persistent server-held signing key: narrow DB role, verified owner session, challenge creation/rate limits, reserve-sign-finalize, public verification key distribution/rotation, session recovery and retirement. Prove actual auth-bound activation; current harness uses a fixed previously authenticated fixture, not a customer endpoint.
3. Concurrency stress, live sandbox refund and dispute lifecycle, refresh/recovery and store release inspection. Policy questions (missing free renewal anchor, partial refunds, resolved disputes) remain open.
4. RData reference/adapters and extension delivery-seam integration are separate work; keep aesthetics checkpoint and original save behavior.
