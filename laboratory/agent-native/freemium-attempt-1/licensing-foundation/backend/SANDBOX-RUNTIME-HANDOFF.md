# Sandbox runtime handoff — 2026-12-16

## Actual deployed infrastructure
- Development project gkgckwnnecaeyugpyrnt only; Stripe sandbox acct_1NDbyyCddXlFSjNG only.
- Stripe Checkout price 699 USD minor units, one-time; automatic tax off in sandbox; commercial price not finalized.
- licensing-sandbox-probe v34 restored to original admin-only diagnostic.
- licensing-v1 v1 ACTIVE: fixture-only customer API, explicit Supabase Auth getUser and active session lookup, canonical challenge/proof, private SQL reserve/sign/finalize, persistent sandbox ES256 signer, status/list/refresh/retire/checkout-status. New checkout deliberately returns PURCHASE_DISABLED. No public customer onboarding or production extension CORS yet.
- stripe-licensing-webhook-v1 v1 ACTIVE; registered Stripe webhook we_1UnHEeCddXlFSjNG ENABLED, checkout.session.completed only, test mode. Signature checked over bounded raw body before authoritative payment reread; private idempotent SQL transaction.
- Encrypted Vault entries for persistent sandbox signing key and Stripe signing secret, one each. Signer generation and readback/import/sign/verify proven. Public verification key (not private key) in backend/evidence/sandbox-provisioning-20261216.json. Privileged service_role has Vault read access as platform default. Private secrets not committed.
- Deployment negatives verified: unsigned webhook 401 SIGNATURE_REQUIRED; customer API with no authorization 401 AUTH_REQUIRED.

## Evidence grades
- Actual paid Checkout, Stripe API verified intent/charge/event/price, manual owner reconciliation and duplicate replay: PASS; one active sandbox license.
- Actual DB plus ephemeral WebCrypto rollback qualification: 36/36 PASS; three slots, fourth denied, 24h/72h, retirement hold, replay, tamper and key mismatch rejection.
- Persistent signer readback: PASS.
- Webhook registration and unsigned request rejection: PASS. Actual Stripe-signed delivery/replay and automatic issuance from a new purchase: NOT YET QUALIFIED.
- Deployed API full customer journey: NOT YET QUALIFIED. Two owner test transport calls timed out at 5s, despite attempted timeout override. Alternative private report runner was blocked by the tool and not deployed. Preserve test source and failure evidence. No claims of passed authenticated activation/refresh/retirement through deployed route. Test harness references fixed mock owner, never production.
- State verified after attempts: one purchase, one active license, zero activation/challenge/lease rows, zero active fixture sessions, zero private report rows, general purchasing and price binding disabled. No real charges. No extension changes.

## Required next independent qualification
1. Receive authentic Stripe-signed delivery for a real sandbox checkout event through enabled endpoint. A replay of already manually processed evt_1UnGyRCddXlFSjNGWx6vvcGo proves receiver/replay, not automatic new issuance. A fresh paid checkout for a second disposable verified owner is necessary to prove automatic issuance without contaminating the existing fixture.
2. Run the committed customer-api-qualification harness with a suitable synchronous or durable authorized transport. Keep session tokens and leases out of logs. Verify cleanup or retire test slots as appropriate. Do not infer success from zero leftover rows.
3. Implement new checkout creation with server-selected price, verified owner, persistent attempt and idempotency, general purchase gate; keep public disabled until qualified. Replace example.com lab redirect with verified static return URL; return URL never grants premium.
4. Extend and qualify webhook refund/dispute transitions, partial refund/reconciliation policy and out-of-order/retry behavior; actual sandbox refund only after paid activation qualification. Do not enable unsupported event subscriptions.
5. Replace sandbox broad SUPABASE_DB_URL with least-privilege runtime credentials. Use dedicated server secret/key management with rotation and test/live isolation. Review bounded request rate limits, including invalid signed webhook requests, and protect all secret logs; verified database advisory found leaked-password protection disabled; enable where available before release. RLS no-policy findings are intentional private-deny, not public grants.
6. Independently audit current reference code, strict JWS claims, clock rollback, auth session freshness, proof canonicalization, duplicate payment races, provider write safety, recovery, 1/5/10/100 concurrent activation attempts, and failure handling. Rebuild any seam that fails; retain owner policy and tests. Do not reuse development fixture allowlist or test signer in release. RData free allowance, remote replicas and original delivery-seam integration remain separate. Codex should repair, not reinvent, and qualify Cluddy aesthetics separately before freemium.
