# ReDown live price update — 2026-12-18

New active one-time USD 699 Stripe price: price_1Uo8cwEmcnQuiVpSRlQjNxag, existing product prod_VpmyGpbp62Boit, existing live account acct_1M8EzDEmcnQuiVpS. No checkout or charge created. Old USD 150 price retained for historical orders and pending sessions. No refunds, rotations, customer changes, sandbox changes or licensing row updates.

Before change: one order, one paid/issued license, one active slot, one sent email. Existing fulfillment verifies each order's own recorded price and amount, rather than the current offer. No extension rebuild required: client uses signed runtime quote.

Owner must update existing REDOWN_V2_STRIPE_PRICE_ID and REDOWN_V2_AMOUNT_MINOR together, production project dclyjjweytusnipwmpwe, values in production-price.json. Verify with node campaign-3/verify-production-price.mjs. Rollback is the previous price and amount together. Do not rerun installer or the original first-launch sales helper; their old amount/price checks are historical and recovery file remains original. No secret values need changing beyond the two non-credential configuration entries. Actual live quote verification pending owner dashboard save.

## Verified live
Owner saved both values. Health HTTP 200 confirmed live public admission and purchases enabled, sequence 1. Signed public quote HTTP 200 independently validated against the pinned production root, with exact requested price, USD 699. Readback: one original paid USD 150 order with issued license, one active slot, one sent mail; no new checkout or charge. No further owner-local changes needed.
