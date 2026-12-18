# Campaign III · ReDown 0.1.18.30 production-readiness audit

> **Campaign IV precedence (2026-12-18, rdata-plus-final-polish):** Historical Campaign III audit; pause/hold and preproduction statements document that checkpoint, not a current stop or production instruction. Preserve accepted evidence and do not repeat operations. Follow [the current owner-approved Codex request](../CAMPAIGN-IV/CODEX-REQUEST.md) and [supersession register](../CAMPAIGN-IV/SUPERSESSION.md) for any conflict. Historical original text follows unchanged.

**Latest qualification** · [Results and remaining gates](QUALIFICATION.md) · [Owner commands](OWNER-CHECKS.md)

**Deployment checkpoint** · [Sandbox v2 delivery and production trust](evidence/v6-delivery.md). Revision 6 and all 13 sandbox subscriptions are in place. Production purchases remain disabled. Earlier staging and upgrade instructions below are historical for this sandbox. Do not repeat them.

**Decision — HOLD production.** The accepted 0.1.18.26 sandbox purchase remains reconciled. The candidate has passed local lifecycle tests and a limited deployed sandbox check. At the original audit the new event receiver and schema were staged only. The owner requested offline provisioning and no live trust. Private purchasing is paused. No live resources, live transactions, sales activation, store publication or RData work.

[Internal candidate ZIP](release/redown-mini-0.1.18.30-unpacked.zip) · [Unpacked](release/unpacked) · [Build inventory](release/build-receipt.json) · [Checksums](release/SHA256SUMS) · [Owner operations](OPERATIONS.md) · [Windows commands](WINDOWS.md)

|Identity|Value|
|---|---|
|Branch|stripe-rdata-integration|
|Accepted baseline|[4cc95a12](../campaign-2.5/final/README.md), preserved ZIP SHA-256 659a51739fa2b5ea408b451508d39bce3b223d06520c553feb545813e7d6be4a|
|Clean candidate build source|0baa0eb5647693993655968b4c0b6b91dd0ad1fd|
|Candidate ZIP SHA-256|90164f2b4e10f22aa81fa764b4fad91fd42832203950adc548265876fc2b4e52|
|Extension ID|ajppphdiamdobknpamcheohmdbdbeoal|

## What was independently verified

* **PASS · accepted sandbox.** Rebuilt the accepted commit and compared the ZIP byte-for-byte, its extracted contents and checksums. Re-ran [baseline checks](evidence/baseline.txt), [Stripe reconciliation](evidence/reconcile.txt), [settlement](evidence/acceptance.txt), [deployed source and database audit](evidence/audit.txt) and [authenticated health](evidence/health.txt). One USD 6.99 captured test charge, one new paid order and license, two devices, one completed event, zero pending Stripe deliveries, one accepted mail attempt. Both jobs succeeded. Original rows across seven legacy tables remain unchanged, including ten purchases, ten licenses, twelve activations and fourteen leases. Eight mapped historical orders are existing purchases. Two unmapped historical purchases remain on the old path. No new test purchase. Inbox receipt, automatic activation, B redemption, restart and Google Drive/Local successes are the owner's .26 observations. Closed-browser receipt timing remains unproven.
* **PASS within scope · new client against existing sandbox.** The [probe](evidence/probe.txt) ran the candidate shelf and recovery popup in Chromium with simulated extension APIs and actual signed sandbox HTTPS responses. Temporary device admitted, quote correctly closed, unknown key denied, device removed. [Follow-up](evidence/after-probe.txt) found zero admissions and unchanged settlement counts. This was not a new paid or installed-browser run.
* **PASS · local candidate checks.** [Results](evidence/candidate.txt) contain 79 configuration and provider tests and 11 integration and lifecycle tests, plus package and saving smoke checks. The accepted tests are reused from disk without editing them. New fixtures use ephemeral keys, PGlite, injected Stripe and mail transports and a Chromium page harness. See [additional cases](additional.tests), [implementation](service.mjs) and [upgrade](upgrade.sql). Deno checked the staged entrypoint. The ZIP was regenerated and compared, then the extracted bytes tested. Permissions, ID, OAuth, CSP and Cluddy assets passed inspection.
* **PASS · offline setup rehearsal.** [Disposable ceremony](evidence/rehearsal.txt) generated and certified ephemeral material in temporary storage and verified the matching registry. [Real registry](evidence/offline.txt) correctly exits 2 without production trust. Public metadata validation is local. A fabricated consistent set cannot prove account identity or API rights.

## Lifecycle evidence and limits

|Area|Evidence and remaining risk|
|---|---|
|Bootstrap, upgrade and rollback|Fresh private schema, restricted runtime and denied anonymous ciphertext access on disposable copies. Synthetic legacy cutover and rollback preserved hashes, slots and leases. Additive change rolled back transactionally on a test schema. Prior service renewed the same license and activation after upgrade. Accepted sandbox snapshot preservation independently checked. No full project restore, Vault disaster recovery or historical customer redemption performed. Hash-only keys stay unrecoverable without the original code.|
|Checkout|Single pending order, installation and recovery binding, time-bounded idempotent create, explicit resume and verified Stripe URL. Redirect or cancellation cannot issue or release a license. Terminal unpaid expiry requires authoritative session state and no intent or canceled zero-received intent. Signed expiry allows a new code. Missing session link can be repaired from the authoritative session and original reference. Ambiguous results remain pending for reconciliation. No automatic payment retry.|
|Event processing|All 13 types in [event inventory](evidence/offline.txt) exercised for sandbox and simulated live, with stale and wrong signatures, repeated delivery, a failed provider lookup leaving a retryable receipt, later fulfillment and older notifications after settlement. Checkout events read the current session. Refund and dispute notifications resolve the payment and evaluate current charge state. Unknown associations and partial refunds go to review. New claims re-read payment state. Full refund, open and lost dispute deny renewal. A verified win can restore the same license. Old signed offline access can last to expiry. No real refund, dispute or asynchronous settlement performed.|
|Keys, mail and limits|Three slots, fourth denial, installation key checks, wrong origin and stale sequence rejection, old and new webhook secrets, old ciphertext under a rotated KEK and new signing leaf exercised. Delivery retry after simulated lost acknowledgment reused the provider key. Previously attempted mail outside the retry window requires review. Approval covers 30-day encrypted escrow, normal backup aging, immediate post-restore purge and manual exceptional reissue. Tests cover expiry and deletion. Provider idempotency, actual rotated API/DB/mail credentials and lifecycle delivery remain external gates.|
|QA and lease|Same client modules with an injected dual registry switched QA → simulated live → QA and back. Separate fingerprints, recovery denial, delayed settlement during QA, expired cached assignment, offline refresh at 24 hours, denial at 72 hours and later recovery tested. Server revocation takes effect on contact. Short cached assignment and signed lease windows still apply. No global environment mutation. Actual dual artifact remains blocked.|
|Price and pause|Simulated USD 100 cents → 699 → 100 with old-order quote, delayed initial settlement during pause and unchanged license ID. Rotation, gate changes and price selection used runtime configuration. Two actual $1 buyers, $6.99 promotion and continued renewals on a trusted live origin remain owner-only.|
|Saving|[Source](evidence/source-diff.txt) and [package](evidence/package-diff.txt) differ from the baseline only in manifest version, three licensing modules and shelf enrollment markup. No original Python, saving, capture, provider or worker source changed. Both smoke suites passed. No newly detected auth, route, capture or verified-delivery regression in fixtures. Physical comparison is inconclusive.|

## Native and CI blockers

**BLOCKED · twelve physical saves.** Six Python commands were launched with all providers and both actions. All stopped before physical input. The native host disallows unpacked installation and has no dedicated connected QA profile. Zero attempted, verified, failed deliveries or uncertain commits. Twelve planned saves remain skipped. [Receipts and command timings](evidence/physical.txt) and [Windows handoff](WINDOWS.md) include version mismatch handling, per-provider flags and restoration checks. Standalone viewport captures are independent of image discovery. No broad reliability conclusion.

**FAIL · inherited CI.** [Accepted run 50338693996](https://github.com/thanks-cohn/Click2Cloud/actions/runs/50338693996) has the [same eight failing steps](evidence/ci.tsv) as the [older comparison](../campaign-2.5/checkpoint/failed-steps.tsv). No changes from 8ddb22b4 through this build in .github, scripts, tests, src or extension. Signed hosted log download returned 403. Local Linux probes are diagnostic, not definitive hosted root causes.

* [Fixture comparison](evidence/ci-probe.txt) used temporary copies of P1 and History. Both initially timed out awaiting productFixture. Serving .js and .json with proper MIME types advanced both. P1 then received partial instead of completed on configuration commit at line 112. History timed out waiting for its first row at line 15. A MIME fix alone did not resolve these checks.
* [CURRENT](evidence/current.txt) reproduced three failures using the four archived baselines specified by the workflow and local Chromium. Two historical configuration reads returned INVALID_STATE and the ratchet reconciliation case lacked confirmed local state. The installed P1, Rename, Explorer, screenshot and palette comparison causes remain unresolved. Those jobs target the older distribution or its fixture infrastructure. No workflow failures were suppressed or unrelated saving logic changed.

## Reproduction and decision gates

From a clean checkout on Linux with Node 24, Deno, Chromium at /usr/bin/chromium, Python 3, GNU utilities and the pinned donor commit available, run the commands below. Use the original build source revision for exact Git metadata. The handoff commit produces a different Git receipt but identical candidate ZIP.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm ci --prefix campaign-3 --ignore-scripts --no-audit --no-fund
(cd campaign-3/release && sha256sum -c SHA256SUMS)
DENO_TLS_CA_STORE=system bash campaign-3/check.sh
bash campaign-3/rehearse.sh
node campaign-3/verify.mjs  # expected exit 2 until trusted provisioning
```

Optional diagnostics are `bash campaign-3/ci-probe.sh` and `node campaign-3/plans.mjs`. The original sandbox audit needs a clean accepted checkout and the secure sandbox bindings. The optional `bash campaign-3/probe.sh --admit-test-device` is a short **write** to sandbox admission only, plus signed API requests. Run it only in an approved closed-sales window. Never use production credentials for it.

**Before production** complete Windows physical checks and triage outstanding native failures, qualify the staged upgrade and real event set on an approved sandbox copy, prove independent restore and mail delivery while Chrome is closed, verify separate production identity and trust, and qualify a final pinned dual package. The owner alone performs any authorized private live purchase or refund after separate approval. See [ordered operations and rollback](OPERATIONS.md). Stay paused pending review. No store-readiness claim.
