# ReDown 3.34.3 read-only receipt investigation

The owner's Windows sequence remains unobserved. The matched ReDown 3.34.1 installed fixture completed a first native save with Welcome still open and another after closure. This does not establish why the owner saw **Outcome uncertain**. No customer logs or production account data were used.

## Ownership and observed order

1. The original native action binds the intent to one source, target, operation and OAuth session in `src/chrome/cloudflare-save-continuity.mjs`. Before network dispatch, the continuity owner records `submitted`, stores the deployment identity and discards the retained source URL.
2. The transport in `src/cloudflare/transport.mjs` sends one `/remote-save`. The Worker claim and conditional R2 publication are independent of the Shelf and renderer. A usable response alone does not prove the saved bytes. Confirmation reads the operation claim and independently verifies the object and receipt.
3. In the controlled Linux Chrome and Workerd fixture, the proxy returned HTTP 503 after the Worker accepted the original request. Independent R2 readback found the exact bytes before any receipt inspection. The durable local row remained `uncertain`, `RECONCILE_READ_ONLY`, with `remotePending` true. No second save request occurred.
4. In the manual run, the actual Queue **Check receipt** button called `inspectRemoteReceipt` through `extension/queue-page.mjs`, `extension/app.mjs` and `src/api/service.mjs`. The existing `receipt` method in `src/cloudflare/onboarding.mjs` inspected the original operation, projected the verified result and displayed **Saved file verified**. R2 already contained the object. The publication count stayed at one.
5. In the separate automatic run, the existing continuity wake inspected the same operation after the confirmation boundary became available. The row reached verified without a UI inspection or another publication. The fixture observed no operation-status call before its first uncertain snapshot. It observed a later read-only operation-status call and ran with the original Shelf document closed.

[Manual and automatic receipt evidence](evidence/receipt.json) · [Matched baseline and preparation timelines](evidence/native-relay.json)

## Interpretation

The fixture demonstrates that the user can see an uncertain local outcome after an actual publication, and that Check receipt can resolve an existing object. It also demonstrates that automatic reconciliation can recover from this controlled reply loss. It establishes no causal link to Welcome dismissal. The owner's actual dispatch, publication, response and background wake timing remain unknown.

A field case would need an operation-correlated, sanitized timeline showing the original dispatch, independent object presence, the transport response class, the scheduled wake and each read-only status result. If it identifies a missed eligible continuity wake, the minimal repair is to restore that same read-only wake within the existing continuation budget. If it identifies delayed provider proof, preserve the uncertain row until the original operation can be confirmed. This candidate leaves the receipt, publication and continuity policy unchanged.
