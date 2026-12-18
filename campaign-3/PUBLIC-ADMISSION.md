# Production public admission design — candidate, not active

The current backend requires a signed installation fingerprint to have an unexpired private admission row. Merely setting PURCHASE_ENABLED will not make the production extension public. Do not remove this gate without replacement.

## Proposed implementation

- Independent REDOWN_V2_PUBLIC_ADMISSION flag, false by default and effective only for the pinned live project. Sandbox continues using its existing private admission protocol.
- Public enrollment verifies the existing proof-of-possession, pinned issuer/environment/account/product, timestamp, request schema and certificate before accepting a fingerprint. There is no owner-side allowlist requirement for public enrollment. Signed replies retain the existing five-minute maximum validity.
- Enroll and quote do not grant Premium. Buy requires an enabled purchase flag, retention approval, fixed server-side USD 150 price, valid current Stripe catalog and existing checkout idempotency. Ignore client attempts to supply a price.
- Claim/recovery requires an actually settled, provider-verified payment and the recovery code; preserve the three-slot limit, lease signing, revocation/reconciliation and cross-environment isolation. Pausing new sales must not block legitimate paid recovery or refresh.
- Protect enrollment, quote, buy and claim with durable atomic per-fingerprint and global burst budgets; use only trusted gateway-derived network information for supplementary abuse control, never arbitrary forwarded headers. Fail closed when the limiter or DB is unavailable. Apply no artificial limits to actual download/save operations. Protect webhook and authenticated worker routes separately.
- Do not create licenses, payment records, or activation rows for enrollment alone. Do not log raw recovery codes or payment credentials. Retain nonce and encrypted escrow only according to approved policy; retain the order/license ledger.
- Rollout: implement and test on isolated fixtures first, then deploy production with both flags false, verify health and signed admission/denial, webhook authenticity, dry worker and recovery behavior. Enable public admission before enabling sales only when these gates pass, and obtain an actual authorized customer purchase as the first real paid fulfillment observation (no fabricated live payment). Record rollback: pause sales immediately; continue paid recovery.

## Acceptance tests before public purchases

- Existing sandbox admission remains unchanged; flags off fail closed on live; public enroll signed versus tampered, wrong issuer, stale or replayed requests.
- Quote stays closed while sales pause; live price is exactly USD 1.50; server rejects forged quote and cross-project key.
- Duplicate checkout/events idempotent; unpaid/invalid claims cannot activate; already paid claims remain functional while new sales suspended; three slots and signed expiry enforced.
- Abuse budgets atomic under concurrency, including fingerprint rotation; no failures spill into saving or existing activation.
- Signed webhook verified; worker schedule and encrypted escrow recovery qualified; real first-purchase observation separately designated.

This is a design, not a public-admission implementation or authorization to enable sales.
