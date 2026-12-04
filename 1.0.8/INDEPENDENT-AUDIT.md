# Independent adversarial audit

A separate reviewer read the founder decisions and vision, inspected the runtime in the candidate worktree, and used disposable provider inputs with a production configuration writer, authorization owner and resolver. The reviewer shared the task workspace and could see the implementation. The oracle came from FD-01–18. The checks used synthetic OAuth responses and stores. They made no live provider writes.

| Challenge | Observed defect and disposition |
| --- | --- |
| Old Google passive check completes after logout and same-account reconnect | Baseline published the old AUTH_REQUIRED and marked the new verified connection unavailable. Candidate kept current readiness. An old successful result rejected as AUTH_CHANGED in both trees. Four paired outcomes, one passive and one explicit interactive call per outcome. [Evidence](evidence/basic.ndjson) |
| Delayed Cloudflare bucket proof during disconnect | Before the fence, a held session storage update let a retiring R2 session establish the default. The same candidate check accepted no proof while disconnecting or after auth removal. The explicit Cloudflare setup callback also carries its original session to prevent a callback from using replacement authority. [Evidence](evidence/cloudflare.json) |
| Later provider ready first, proof competes with explicit intent | Production background/connection/writer fixtures covered all 24 provider orders across first ready, second ready, deliberate Local, equal empty import and batched observations. In the batched fixture, Basic folder records were already ready before asynchronous R2 checks. A separate held R2 request verified Basic and explicit Local could commit before its release. [Evidence](evidence/order.json) |
| Stale selector, lower recovery revision, stale Manifest preview | An open Settings view formerly discarded lower revisions recovered from data loss. Current reads refresh that view. A stale folder confirmation carries the old representative ID/revision. Snapshot-qualified Manifest import rejects a stale preview even when the recovered revision number matches. Revision-only legacy callers retain the revision-alias limitation. |
| Dropbox folder 401 and cache poisoning | A direct folder metadata 401 previously produced successful root delivery. A stored folder AUTH failure then independently produced the same downgrade during binding. Repairs preserve HTTP failure, narrow ambiguous 403 handling and keep stored authority failures out of root coalescing. A fresh exact-grant folder proof can recover, while a separate General claim can deliver on its own. [Regression tests](../tests/basic-destinations.test.mjs) |
| Portable idempotence, preview, consent and selected authority | Scoped approval still checks incoming and prior accounts. Repeated effective import preserves rule IDs/revision under inherited defaults. An equal first confirmation changes local provenance. The Settings copy now describes explicit as well as omitted budget values. [Regression tests](../tests/screenshot-manifest.test.mjs) |
| Data loss, old history and provider-independent use | Screenshot provenance identifies a new initialization without using surviving account grants to infer preference. Established missing and corrupt records are distinct. Reconciliation and History keep original operation information, limited by provider object retention and surviving receipts. |
| Connection projection following actual capture | An open Settings view previously could keep its stale unavailable badge after passive recovery. Existing terminal screenshot messages now trigger a metadata refresh. Scope messaging recognizes that an All clause makes OR matching unrestricted. |

Independent fixture qualification included 40/40 focused provider, Manifest and recovery cases at the reviewed intermediate candidate. Final broader runs are recorded in the engineering report. The original live Google failure, genuine MV3 termination, physical Windows disk exhaustion, and durable live authorization remain unverified. No observed race constituted evidence of a live unauthorized upload.

From the 1.0.8 candidate checkout, run the following. The baseline argument must be the pinned checkout with the repository dependencies available.

```sh
node 1.0.8/evidence/verify-basic.mjs /path/to/pinned-baseline .
node 1.0.8/evidence/verify-cloudflare.mjs .
node 1.0.8/evidence/verify-order.mjs
```
