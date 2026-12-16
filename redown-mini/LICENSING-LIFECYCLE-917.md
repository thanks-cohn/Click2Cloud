# Licensing lifecycle — 0.1.15.917

Sandbox only; not a production qualification. Preserve the .910 working checkpoint. No provider transport, RData, payment price, checkout account, Supabase schema or live deployment changes.

## Scope
- Existing 24h refresh / 72h signed-lease expiry and Stripe payment recheck remain the authority.
- Renewal now rechecks the current gate after a failed request, including a request that crosses hard expiry.
- Renewal and checkout writes share the existing lease-write lock and reject stale state snapshots; a later explicit activation is not overwritten by an older request.
- Refund/dispute handling remains bounded by renewal/expiry, not instant push revocation. The checkout webhook still handles completed sessions only. No refund/dispute test has been performed against Stripe for this version.
- A cancelled/open or unpaid checkout cannot grant a lease. Expired Stripe sessions (as distinct from closing the checkout tab) require separate retry qualification; no new session-replacement behavior is claimed.
- A transient offline failure never extends a signed lease. The client uses the system clock; local clock tampering and rollback are not qualified.

## Offline checks
Run with Node 22:
```sh
node --test redown-mini/tests/licensing-*.test.mjs
```
The 18 orchestration scenarios were exercised with dependency-injected storage, timers, gate and transport in an isolated JavaScript runtime. Real WebCrypto tests are provided separately. These checks do not establish live Stripe/Supabase behavior or Chrome service-worker scheduling.

## Physical qualification still required
1. Use existing sandbox purchase and license, no manual record manipulation. Reload/restart and verify existing cloud and Local behavior.
2. Verify refresh at 24h, offline valid lease behavior, expiry at 72h, and restoration after reconnect without another purchase; record actual times or use a separate isolated test-clock harness.
3. Cancel an unpaid checkout; close browser or extension during payment; reopen and complete a verified payment. Verify no unpaid activation or duplicate charge. Test expired session retry explicitly.
4. On a disposable sandbox purchase only, refund it in Stripe and verify the next renewal is denied, the cached lease is not extended, and Local still saves. Separately exercise an isolated test dispute and record the outcome.
5. Try invalid license, wrong installation and a fourth activation; preserve existing licensed state and provider saves.
6. Confirm physical right-click and screenshot delivery to each provider remains unchanged. No release or RData work until evidence is recorded.
