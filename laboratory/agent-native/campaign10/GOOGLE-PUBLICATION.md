# Google screenshot publication in the offline laboratory

## Contract X-GOOGLE-OFFLINE, version 1

This slice implements the Google file publication protocol behind injected request, authorization and journal boundaries. It covers General Cloud and an already admitted managed folder. Package 0.1.1 continues to report Google and all provider destinations as unavailable. Chrome OAuth, account onboarding, managed-folder creation, recovery from a rejected prewrite session, live calls and UI integration require further work.

The two golden originals share the relevant runtime blobs. In `src/basic/lib/auth.js:7,214–218,408–467,598–644,783–808`, scope is `drive.file`, account identity is Drive `user.permissionId`, and a browser token plus recent verified sessions are checked against the current epoch. Mini does not reuse the original ID, account, client or token. The offline grant is an injected result of the account/scope owner; it proves the exact current account, parent, scope, intent and read or write action. The separate identity and production registration remain open.

In `src/basic/lib/destinations.js:40–52,75–135`, managed folder readiness has a separate owner and a durable reserve-before-create fence. A selected Original location can fall back to General Cloud subject to exact scope and readiness semantics. This slice needs an already verified managed parent and refuses a silent fallback. The [recorded Original Google lifetime issue](../../../bugs-and-issues/registry.json) remains open.

| Phase | Admission and required effect | Boundary proof |
| --- | --- | --- |
| Resolve | Plan binds output ID, account, mode, parent, filename, exact length and SHA-256. General Cloud uses the root alias. A managed parent must match its admitted identifier. | Reject wrong account/parent/scope/intent, lease revocation, changed plan, altered PNG digest. No provider calls on rejection. |
| Reserve | Atomically insert a fresh journal record before session request. Same output ID with another intent fails. Competing owners can observe but only the insert winner can write. | Independently inspect the journal in the fixture. No raw bytes, credentials or session URL in the journal. |
| Session | Request Drive resumable upload with exact intended parent, stable filename, size and MIME. Validate session response against exact Google API origin and upload path. | Wrong host or path stops before PUT. No redirects. |
| Submit | Persist submitted stage and readback before one final PUT. Recheck exact live grant, immutable payload and range. | ACK and durable acceptance are separate. Delivery can be uncertain even after receipt or missing response. |
| Verify | Look up exact object metadata for the expected actor and parent. Compare id, name, byte length, trash state, managed parent and provider SHA-256 or streamed content digest. | Independent test sends same-sized bad data and wrong parent. Shelf has no remote success control. |
| Reconcile | Allow only read operations after the submitted fence. Use retained exact ID or a uniquely observed name under the admitted parent. Reject an incomplete search, a second page or ambiguous result, then fresh object proof. | Lost response, possible commit, empty or multiple candidates and revoked grant never send another PUT. |

Original upload and proof locators are `src/basic/providers/index.js:516–630,962–977` and `src/basic/lib/screenshot.js:17–36,73–116,129–144`. The distinction between provider ACK and byte proof is retained from IX. Mini rereads metadata after an exact name search. It also keeps a submitted fence if interrupted after durable intent and before a demonstrable provider reply. The first implementation is conservative about replay, so a stopped reservation requires controlled diagnosis before retry semantics can be broadened.

## Independent oracle and additional controls

Use frozen `IX-GOOGLE-NORMAL`, `IX-GOOGLE-LOST`, `IX-GOOGLE-MANY`, `IX-GOOGLE-WRONG` and `IX-GOOGLE-CHANGED` from [Campaign IX vectors](../campaign9/vectors.json). Keep the same independent PNG digest, result state, typed failure and PUT count. Additional Mini-only tests freeze wrong managed parent, untrusted session, write-scope loss and competing reservation. The original and Mini both execute their source in separate read-only stages, each against an injected HTTP transport. The fixture observes HTTP method, path, body, range, auth phase, exact output ID and persisted journal independently before reporting pass.

External egress remains denied for these checks. The prototype has no default request implementation, no runtime import from either product, no provider registration and no stored credentials. An installed Mini cannot reach it.
