# Campaign III · sandbox v2 delivery, 2026-12-18 UTC

Resumed at 8808302264eae5c4ccb942e8d5fdf4781dcf28af. This supersedes the identity and permission blocks in [the earlier audit](resume-20261218.md). Production remains undeployed and purchases disabled. Do not repeat the upgrade, destination change, purchase or replay.

## Provider evidence

* Before writes, Stripe Account matched acct_1NDbyyCddXlFSjNG and Balance returned livemode false. Active card capability, original active test Product and matching active one-time USD 699-cent Price verified. Events, Charges, Disputes, Refunds, PaymentIntents and Checkout Session list reads succeeded. Both Supabase identities matched. Sandbox secret inventory returned 200 with no temporary certifier token. Production had no functions or REDOWN_V2_ bindings.
* Sandbox v2 revision 6 and legacy revision 12 were ACTIVE with verify_jwt false. Downloaded source hashes matched all five staged and both legacy files. The accepted reconciliation and acceptance scripts passed before the change. At 19:39:32 authenticated health returned HTTP 200, sandbox, privatePurchases false, sequence 1.
* Updated only the existing sandbox /functions/v1/redown-v2/stripe subscription after checking URL, account, mode, API version and the original single event. Stripe accepted the update. Repeated GETs confirmed enabled, API 2025-04-30.basil and exactly [the 13 expected events](offline.txt). The complete legacy endpoint object compared equal immediately before and after, still checkout.session.completed only.
* The .30 packaged browser harness against revision 6 passed signed enrollment (200), paused quote (409) without opening checkout, and unknown license denial (409). Removed the disposable admission. This was a page harness, not native installation.
* At 19:40:15 Stripe accepted one endpoint-specific retry of the already completed, reconciled test event. Same event ID, pending deliveries 0 → 1 → 0. Supabase unified logs for the v2 Stripe path showed HTTP 200 at 19:40:15.915 and HTTP 503 at 19:40:16.012 for the subsequent invalid-signature control with empty JSON. The latter returned UNAVAILABLE. This proves the duplicate path, not first settlement under revision 6.
* Both accepted checks passed again. One captured USD 6.99 test charge, no refund or dispute, one order and license, two active installations, one accepted mail on one try, zero admissions, ten old purchases and licenses. Seven pre3 tables compared equal in both directions over original columns. Both added grants, restricted snapshot, three minute schedules and worker entry remained present. No new order, resend of buyer mail, migration, deployment or credential rotation. Release SHA256SUMS passed.

## Remaining permissions and operational evidence

No observed permission denial remains for the operations above. Production write permissions were neither tested nor needed. Keep live credentials out of this environment. Independent restore, fresh end-to-end event transitions, failure retries, expiry, closed-browser mail and inbox confirmation, monitoring and [Windows checks](../WINDOWS.md) remain separate gates. Do not create a second purchase against the accepted order. The simulated matrix is not 13 real deliveries.

## Production trust

The owner public key validated after joining the wrapped y coordinate. A disposable copy of the registry tool produced the expected issuer and fingerprint. No application or deployed registry changed. Independently confirm the following SHA-256 over compact public JSON ordered crv,kty,x,y with the offline custodian.

`41382da20476abdfb6966ce83b55bab93c67f92759c9ffad57dd76f79893f489`

Run `node campaign-3/trust/check.mjs` from the repository root. Exit 2 was observed with the valid candidate but incomplete evidence. With public files use `node campaign-3/trust/check.mjs metadata.json certificate.json`. Invalid input returned 1. A genuine signed leaf and live metadata are still unavailable. This checks the candidate only. The [runbook](../OPERATIONS.md) governs independent live Stripe identity, catalog, sender, owner-controlled provisioning, final registry pin, dual package and live approval. Never send private signing material. Campaign III remains open.
