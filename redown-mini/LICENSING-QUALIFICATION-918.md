# Licensing qualification — 0.1.15.918 candidate

2026-12-16. Base 8bd8472d9e48610ad26f5edd16f77ed39ccec943. Preserve .910 and .917 frozen references. Owner directed minimal safe changes, no dispute/refund GUI and no disruption to save engine. Annual opt-in on Stripe only is a deferred commercial proposal; no recurring billing configured. Existing lifetime entitlement unchanged.

## Verified in this turn
- 18 existing mocked lifecycle scenarios rerun against unchanged .917 and the .918 client; all passed in isolated JS runtime.
- Four additional mocked interrupted-checkout scenarios passed: Lost checkout response preserves intent; restart can claim paid result; Old pending intent without marker is recovered on startup, without launching checkout; Expired polling marker is renewed only for pending claim on restart; Pending checkout cannot replace already stored expired authorization.
- Node v22.16.0 real WebCrypto test execution: 5/5 (parent and four subtests), zero fail. The three tested files were independently matched to Git blob hashes: lab-crypto.mjs 25572dc8b8fef05a5317b7ae6b79db2b876f9466; licensing-lab-gate.mjs 5f58fb251efc71bc6165aced71e1ae2f692ff39f; licensing-signed-gate.test.mjs e6fc9718eb8ac7386909eac23ebff6dd9140cd23. Real signed 24h refresh boundary, 72h expiry, invalid signature/wrong installation, provider and Local exemption passed.
- Read-only sandbox database aggregate: 12/12 leases signed and 12/12 correct 24h/72h intervals. No installation has multiple signed leases yet; actual automatic server renewal remains unobserved.

## Minimal client change
Persist intent before potentially lost checkout request, resume claim-only on Chrome restart if pending marker expired/missing, prevent pending claim overwriting stored license. Existing 30-minute polling window retained; later payment while browser remains open may require explicit Unlock retry or restart. No additional background service, new charge, provider modifications or backend deployment. Existing guest endpoint source matches deployed v5. Existing server already rejects refunded/disputed payment during revalidation; no GUI required. Stripe handles financial management. Genuine sandbox refund/dispute tests pending; no actual owner payment modified.

## Remaining gates
- Actual interrupted paid checkout with browser restart (test only if isolated, do not disturb existing Premium).
- Expired checkout server gap: bound expired unpaid session returns CHECKOUT_REVIEW. Candidate fix needs a new durable attempt only on authoritative expiry and no payment, serialized against webhook/guest pointer; do not risk duplicate purchase. No change to deployed server yet.
- Real 24h renewal observed against sandbox and actual refund/dispute rejection remain pending. No claim that Node fixtures prove integration. Run all Node tests and build before physical qualification. No RData runtime integration until licensing gate disposition recorded. No production clock manipulation, live billing, DB mutations or secret disclosure.
