# Resume sandbox checkout · 0.1.18.26

**Historical checkpoint.** See [final owner acceptance and closure](../final/README.md). Do not repeat checkout.
[Download ZIP](redown-mini-0.1.18.26-unpacked.zip) · [Checksums](SHA256SUMS) · [Build receipt](build-receipt.json) · [Focused tests](tests.txt)

1. Close the ReDown shelf. Extract the ZIP into the **same unpacked folder**, replacing files so manifest.json stays at the original path. In chrome://extensions click Reload for ReDown in each QA profile. Verify 0.1.18.26. Keep the same profiles and installation. Never uninstall or clear storage.
2. In A click Unlock Premium once. Expect a **Test mode** resume prompt for USD 6.99 once. Stop on mismatch. Existing admission is checked automatically. If it expired, request renewed private access. Do not purchase from B.
3. Use the [closed-browser and recovery instructions](../checkpoint/README.md#finish-privately). If already paid, wait for activation. Report the status text only if stuck. Keep the URL and key private.

## Evidence

The .25 build required /c/pay/ while Stripe returned /g/pay/ on checkout.stripe.com. The service rejected the URL before binding and the client treated pending as permanently disabled. Sandbox now validates both paths with an exact test session ID and the original host. Live validation is unchanged. Unlock only disables during an in-flight action. A retry requires explicit price confirmation, a matching pending order and recovery hash. Bound sessions are fetched again from Stripe. Unbound orders reuse their original idempotency key within the existing time limit. Already settled orders cannot start another payment. Automatic enrollment on Unlock and redemption requires the sandbox-only build and server admission.

On 2026-12-18 the operator verified the existing single open unpaid test session, its order reference, purpose, amount, currency, quantity, price and packaged URL validation. A guarded update linked it to the one unbound pending order without changing payment or entitlement state. No new session or payment was generated. Deployed redown-v2 revision 4 alone. Verified both deployed sources and test destinations. Authenticated health at 16:06:27 UTC returned HTTP 200, sandbox, privatePurchases true, sequence 1. This is a time-limited test window. Pause purchases after the test.

Clean source 5f8fff7b. From root run the dependency setup in the parent guide, then run `node redown-mini/build.mjs && python3 -B redown-mini/package.py && bash campaign-2.5/check.sh`. Package metadata, import and artwork checks passed. Four focused tests passed including simultaneous shelves, automatic enrollment, restart and resume with one creation, simulated fulfillment and route isolation. Screenshots are fixtures. Native payment, inbox delivery, activation and second-profile redemption remain pending. Earlier .25 artifacts remain pinned to 87b95045. No migration or production change.
