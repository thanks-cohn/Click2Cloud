# Campaign 2.5 · ReDown 0.1.18.26 · owner acceptance passed

**Sandbox only. Private purchasing paused.** This closes the 2026-12-18 owner test on stripe-rdata-integration. It supersedes earlier partial and pending reports. No additional payment, enrollment or migration is required.

[Accepted ZIP](../resume/redown-mini-0.1.18.26-unpacked.zip) · [Extracted directory](unpacked) · [Inventory](../resume/build-receipt.json) · [Checksums](../resume/SHA256SUMS) · [Fixture screenshots](../resume/screens)

Clean build source `5f8fff7b593a8e82b99e998e9284240d3f187ba8`, published package `d04eb8a231f4a239220088b03e474c7fc4e993db`. SHA-256 `659a51739fa2b5ea408b451508d39bce3b223d06520c553feb545813e7d6be4a`. Package checksums and extracted manifest, ID, permissions, OAuth, CSP, imports and donor artwork passed. The accepted ZIP is unchanged.

## Acceptance evidence

| Check | Result and source |
|---|---|
| Unlock Premium and payment | PASS. Owner completed Stripe sandbox Checkout. [Reconciliation](reconcile.txt) matched one session, one captured USD 6.99 charge and one paid order. No refund or dispute at verification. |
| Fulfillment | PASS. One completed event matched the Stripe session, zero pending Stripe deliveries. One new license, no duplicate purchase or license in legacy. [Settlement](acceptance.txt) |
| Recovery email | PASS. One sent outbox record on the first attempt. Owner confirmed inbox receipt. Browser-closed timing was not independently reported. |
| Activation and recovery | PASS. Owner confirmed automatic Premium in A and manual key redemption in B. Two distinct active installations on one license including the buyer. |
| Persistence and saving | PASS per owner. Premium survived Chrome restart in both profiles. Google Drive and Local saves worked in each. |
| Preservation | PASS. [Post-close audit](audit.txt) found every original row unchanged across seven tables, including 10 purchases, 10 licenses, 12 activations and 14 leases. Eight historical mapped orders are existing purchases. The 14 v2 slots comprise 12 migrated slots and two new ones. |

The original checkout was [recovered in place](../resume/README.md). The owner supplied the native observations above. Packaged [automated tests](../resume/tests.txt) and screenshots use fixtures. No separate native screenshots or confirmation of offline saving were supplied. [Prior CI comparison](../checkpoint/README.md#github-actions) records pre-existing failures.

## Closure and maintenance

* [Authenticated health](health.txt) returned HTTP 200, sandbox, privatePurchases false, sequence 1. REDOWN_V2_PURCHASE_ENABLED is false. Both verified receivers remain enabled. Mail and expiry jobs continue.
* [Closed the two temporary admissions](close.txt) matching these slots after settlement verification. Zero active admissions remain. Both activations and the license were confirmed again afterward. Sandbox verification may request renewed authorization after cached admission expires. Preserve the profiles and reauthorize the same devices for any future authorized session. Do not repurchase.
* [Approved recovery policy and restore drill](../checkpoint/owner-run.md) apply. Encrypted recovery material expires after 30 days, with normal backup aging, immediate expiry cleanup after restore before reopening, and manual owner review for exceptional reissue. Full managed disaster recovery remains unverified. Follow [rollback](../OPERATIONS.md#rollback) only if needed. Never restore over the current ledger to undo this test.
* No production transaction or deployment. Campaign III and RData remain unstarted.

## Recheck without purchasing

Run from campaign-2.5 with staged sources and the secure sandbox bindings documented in [Campaign I](../../campaign-1/README.md). Health queues one authenticated check. The other provider checks are read-only. The first-run counts apply before another purchase, mail expiration or Stripe event aging. Preserve these receipts for later comparisons.

```sh
(cd resume && sha256sum -c SHA256SUMS)
node inspect.mjs final/unpacked
bash stage.sh && bash legacy-stage.sh
node --use-env-proxy checkpoint/health.mjs
node --use-env-proxy checkpoint/acceptance.mjs
node --use-env-proxy final/reconcile.mjs
node --use-env-proxy checkpoint/audit.mjs
```
