# Production licensing bootstrap — 2026-12-18

Owner requested live preparation at $1.50. Sandbox untouched. No Checkout Session, payment, refund, webhook, release pin or Edge deployment performed.

Project dclyjjweytusnipwmpwe (tinker-licensing-prod) verified empty before bootstrap: licensing schema and redown_runtime role absent; public/licensing tables and Edge Functions empty; cron schema absent. Applied the repository's campaign-2/schema.sql, campaign-2/grants.sql, campaign-2.5/overlap.sql, campaign-3/upgrade.sql together under migration redown_production_v2_initial_licensing_schema (individual transaction boundaries removed). Inserted a single origin row for live issuer https://dclyjjweytusnipwmpwe.supabase.co/functions/v1/redown-v2, account acct_1M8EzDEmcnQuiVpS and product prod_VpmyGpbp62Boit.

Readback: nine licensing tables, nine RLS-enabled; zero admissions, zero orders; anon and authenticated lack schema usage; runtime lacks origin update and mail ciphertext update, and has event outcome and mail first_try_at update grants. No restricted runtime login/password yet, no jobs or Edge secrets configured by this turn. Never rerun this bootstrap on this project.

Narrow offline verifier allows 150 cents in addition to historical 100 and 699. The source-matched offline ceremony using disposable fixture keys passed 100, 150, 699 and rejected 151; no provider/payment proof implied. No delivered sandbox artifacts modified.

Owner supplied public coordinates derived locally from their existing private root; match the candidate public key. Await public leaf.json and certificate.json from their offline signing operation; keep offline-root and leaf.env private. Set production runtime credentials and signing material through secure project secret settings; do not install any certifier token. Finish actual webhook, provider, mail, production health, qualification and versioned package, keeping purchase flag false until appropriate release verification. Stripe live catalog evidence is live-catalog-20261218.md.
