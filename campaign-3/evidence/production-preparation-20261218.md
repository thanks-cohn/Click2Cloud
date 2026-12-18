# Production preparation — 2026-12-18

Base: 296547db2f03486391f07b80aaf04a88cd26299d. Owner installer completed; not rerun. Production restricted login and runtime-role membership verified. Orders and private admissions both zero. Production pg_cron, pg_net and Vault available; no new cron jobs scheduled. Sandbox untouched.

Stripe connector verified live account acct_1M8EzDEmcnQuiVpS and existing product prod_VpmyGpbp62Boit / one-time USD 150 price price_1Uo7OXEmcnQuiVpSSPyDMcJc. Created new live endpoint we_1Uo7wGEmcnQuiVpSbwh3MtxR, API version 2025-04-30.basil, 13 required events, URL https://dclyjjweytusnipwmpwe.supabase.co/functions/v1/redown-v2/stripe. Endpoint was disabled immediately after creation and must remain disabled until health and signature configuration pass. No other endpoint changed. No payments created.

The production trust registry pins the verified owner public root; sequence-1 certificate validates. Candidate extension 0.1.18.31 keeps extension ID ajppphdiamdobknpamcheohmdbdbeoal. Source was reconstructed from verified Git blob bytes; only registry and manifest version modified for ZIP. Build, package, smoke checks, JS parsing, ZIP/source agreement, and environment routing checks passed. No private key or provider credential in ZIP. This is not an accepted release or physical browser qualification.

ZIP SHA-256 c1ad8e7f96d87506a7191e2afeb7e7a067eecb604adb076c829899d0a459ce6a
Members SHA-256 863ac2e793769c3f11d25ac37dfcb557ed4a2a02b97691a7ba224b3deac1bb49
Size 17950962 bytes.

## Owner steps
Add four missing production Edge bindings via https://supabase.com/dashboard/project/dclyjjweytusnipwmpwe/functions/secrets :
- REDOWN_V2_STRIPE_SECRET_KEY: live restricted Stripe key.
- REDOWN_V2_STRIPE_WEBHOOK_SECRET: reveal the secret for the new exact endpoint above.
- REDOWN_V2_RESEND_API_KEY: sending-only key.
- REDOWN_V2_MAIL_FROM: verified @tinker.services sender.

Keep all secret values out of chat and GitHub. Keep purchase flag false. Run owner-local check-production.mjs --bindings with the management token piped through stdin (read -rsp). This checks names only. After Edge deployment run check-production.mjs --health; it reads only the worker token from the existing local runtime recovery file and sends it to the pinned production health route. It does not rerun installation.

## Not complete
Provider bindings not independently verified; backend live deployment, authenticated health, actual Resend delivery, scheduled worker, retention cleanup authorization, public admission implementation, and live paid activation observation remain outstanding. Public admission design is documented separately. Do not enable purchases or distribute as a working paid public release yet.
