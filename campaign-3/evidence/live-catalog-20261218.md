# Owner-approved $1.50 live catalog

Recorded 2026-12-18. Production purchases remain disabled; no Checkout Session, Payment Link, charge, webhook, deployment or database migration was created by this operation.

Stripe connected account and GET /v1/account verified `acct_1M8EzDEmcnQuiVpS`, charges_enabled true, card_payments active. GET /v1/balance confirmed livemode true. No matching ReDown product was found on live product search before creation. Owner confirmed no current sales-tax collection; no Stripe Tax settings were changed. Product and fixed one-time USD 150-cent default Price were created and read back.

| Binding | Verified value |
|---|---|
| STRIPE_ACCOUNT_ID | acct_1M8EzDEmcnQuiVpS |
| STRIPE_PRODUCT_ID | prod_VpmyGpbp62Boit |
| STRIPE_PRICE_ID | price_1Uo7OXEmcnQuiVpSSPyDMcJc |
| AMOUNT_MINOR | 150 |
| Currency | usd |
| Type | one_time |
| Billing scheme | per_unit |
| Active / live | true / true |
| Custom amount / transform quantity / recurring | null / null / null |

Production Supabase project `dclyjjweytusnipwmpwe` was observed ACTIVE_HEALTHY; list functions and licensing tables returned empty before this catalog operation. Supplied public root JWK imported as P-256 and normalized SHA-256 matched `41382da20476abdfb6966ce83b55bab93c67f92759c9ffad57dd76f79893f489`; this is not independent offline custodian confirmation or a signed leaf certificate.

Next: do not create a duplicate product or price. Owner explicitly selected USD 150 cents instead of the previous USD 100 initial live price. Update the narrow verifier allowlist in campaign-3/verify.mjs and associated tests/docs to qualify 150 cents without relaxing actual fixed-price verification or altering accepted historical prices. Run existing qualification before producing a distinct live-trust build. Follow OWNER-CHECKS.md for leaf request, independent fingerprint confirmation and offline certification; preserve the existing root and all sandbox work. Securely configure the restricted live provider credentials and drain outstanding qualification gates before any purchase enablement. No artificial live payment tests; use Stripe sandbox for test transactions and reserve live checkout for bona fide purchases. No public sales have been authorized by this catalog preparation.

Stripe dashboard: https://dashboard.stripe.com/products/prod_VpmyGpbp62Boit
