# ReDown Mini — Licensing completion and RData milestone roadmap

> **SUPERSEDED AS EXECUTION REQUEST:** Use [CODEX-RELEASE-CAMPAIGN.md](CODEX-RELEASE-CAMPAIGN.md) as the current authoritative request. This document is retained for historical engineering detail and test coverage; do not follow obsolete instructions to rebuild completed research, use cloud-root/appDataFolder records, defer the fixed narrative, or use Graft 01 as current donor. The frozen preservation contract and current owner policy still apply.

> **Latest owner policy (2026-12-16):** [Simplified placement and fixed story](RDATA-OWNER-PLACEMENT-AND-STORY.md) supersedes earlier cloud root/appDataFolder replicas, rdata.txt naming and narrative deferral. Local Chrome storage + one managed redown/rdata.json per connected provider; no drive.appdata. Fixed shared twelve-by-ten template in explicit JSON; no individualized rotation yet. All other gates remain.

**Owner:** Tinker & Co.  
**Date:** 2026-12-16, Central time  
**Repository:** `thanks-cohn/Click2Cloud`  
**Development branch:** `rdata-and-refining`  
**Planning base:** `e66d41ab36b37b610ab80e7fade766b563b14f9b`  
**Purpose:** One ordered, independently reversible engineering campaign. Finish the licensing lifecycle before introducing freemium accounting. This document is a work order and acceptance contract, not proof of implementation or permission to enable live sales.

## 0. Authority, baseline and execution rules

Read [CODEX-FROZEN-MILESTONES.md](CODEX-FROZEN-MILESTONES.md) first. It is mandatory.

- Current functional reference: [0.1.15.917](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/licensing-lab-0.1.15.917-working), pinned `0a8ca003c1c50a3bf94db7c37ff561ad50eaae04`.
- Historical functional reference: [0.1.15.910](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/licensing-lab-0.1.15.910-working), pinned `63c83d3617a047ccf023b43f0d528db0d943a4f8`.
- Visual reference ONLY: [freemium-attempt-1-graft-01](https://github.com/thanks-cohn/Click2Cloud/tree/freemium-attempt-1-graft-01), pinned `f257b1d714c4875d925cc7a22bcaf91fe7f8b609`. No functional graft import.
- Never change these reference branches. Develop on the active branch or an explicitly authorized descendant. Verify current head and reference SHAs before changes. Never force-push or overwrite an unrelated concurrent edit.
- Repair, not reinvent. Reuse existing Stripe Checkout, Supabase, proof-bound installation identity, signed leases, recovery and mail paths. Existing support and Terms, Stripe dashboard and Supabase dashboard suffice for administration; no dedicated replacement portal, refund portal, custom admin dashboard, standalone mail infrastructure or new paid service for this campaign.
- No manual/AI approvals, fabricated payment verification, recipient allowlists, preapproved installations or per-license exceptions. No actual charges, plan upgrades or production deployment in this roadmap. A later separately authorized production migration is distinct.
- Preserve extension ID, normal cloud authentication, right-click availability after login, save routing, Local delivery, existing receipts and UI. No remote-to-Local fallback, no gratuitous permission changes, no Cloudflare, no native helper.
- Version each runtime-changing batch once after it passes. Evidence-only commits need no runtime bump. Use independently reversible commits/checkpoints with source SHA and build receipt, not six competing experimental implementations. No need to create a new branch for every test.
- A blocked external integration test is BLOCKED, not PASS. Continue independent work within the batch; never declare a gate complete or attach RData to the customer runtime on incomplete evidence. Record exact blockers, provide usable source/tests/build handoff, and preserve the last working checkpoint.

### Evidence already established; do not repeat needlessly

See [original .910 milestone](LICENSING-MILESTONE-0.1.15.910.md), [.917 milestone](LICENSING-MILESTONE-0.1.15.917.md) and [lifecycle handoff](LICENSING-LIFECYCLE-917.md). Owner confirmed fresh sandbox purchase, automatic Premium, license email receipt, restart persistence and 14/14 individual physical delivery tests across Local Downloads/ReDown and both cloud destinations of Drive, Dropbox and OneDrive.

Additional owner qualification on 2026-12-16, after .917 was frozen: in a secondary Chrome profile, an unpaid cancelled checkout left Premium locked; retry of that checkout produced a successful sandbox activation; screenshots showed Premium, Google Drive right-click and simultaneous Local/Drive screenshot success. In the same licensed secondary profile, malformed and correctly formatted nonexistent recovery codes were rejected and existing Premium/save behavior remained intact. Owner confirmed continued saving. These are owner-observed results, not independently fetched payment/provider receipts. Do not infer that closing a tab tests Stripe session expiry, or that normal restart proves interruption during payment. No uninstall/recovery-by-existing-key result was established by the new purchase. 18 mocked lifecycle scenarios passed earlier; real WebCrypto tests are present, but rerun under Node 22 before claiming execution. No further owner testing required for those already verified paths unless a new change can affect them.

## 1. Sequence and milestone gates

| Order | Batch | Milestone | Dependency / exit |
|---|---|---|---|
| 1 | A — Purchase reliability | Interrupted payment recovery | Paid customer can recover without duplicate purchase or manual intervention |
| 2 | A — Purchase reliability | Expired checkout retry | Safe replacement of conclusively expired unpaid sessions; no double charge |
| 3 | B — Authorization lifecycle | 24-hour automatic renewal | Same entitlement and installation, verified fresh lease |
| 4 | B — Authorization lifecycle | 72-hour hard expiry | No expired authorization; valid paid recovery without repurchase |
| 5 | C — Entitlement enforcement | Refund revocation | Authenticated full refund prevents new leases |
| 6 | C — Entitlement enforcement | Chargeback rejection | Open dispute prevents new leases; resolution cannot resurrect invalid entitlement |
| 7 | Gate D | Combined licensing regression | A/B/C independently qualified and compatible; checkpoint |
| 8 | Batch E — RData | Independent domain, codec, replicas, integration, qualification | Only after Gate D; stage and test independently before attaching to existing save paths |

Order is intentional: first prevent stranded paying customers, then prove the authorization lifecycle, then qualify adverse payment states through that already-proven lifecycle. Refund/dispute behavior must not be implemented twice in licensing and RData. RData consumes a verified entitlement state from licensing.

## 2. Batch A — Purchase reliability

### A1. Interrupted payment recovery

**Goal:** A genuine paid customer can finish activation and recover their license after closing checkout, shelf, browser or losing a response. No need to purchase again.

Audit current paths, including `src/licensing-direct-checkout.mjs`, `src/licensing-checkout-client.mjs`, `src/licensing-lab-ui.mjs`, worker startup and checkout alarms, guest/recovery/mail functions under `lab-backend/`, and Stripe webhook/payment primitives under the licensing foundation. Inventory durable checkout attempt, payment, license, installation and mail markers. Check retry limits, marker expiration and restart behavior before changing anything.

- Treat Stripe verified payment + server-bound purchase as authority; never the browser return URL or claimed success. Keep current signed webhook verification, idempotency and product/amount/account/environment checks.
- Recover a pending checkout after service worker eviction or Chrome restart; distinguish pending, paid-but-not-yet-recorded, paid-and-recorded, cancelled/open, conclusively expired, and temporarily inaccessible. Closing checkout does not necessarily expire the Stripe session.
- If paid and recorded, resume claim on the same installation; a lost activation response must return existing entitlement without consuming another slot. If paid but webhook delayed, reconcile/retry safely using existing authoritative machinery. No second session while payment remains ambiguous.
- Reopening or retrying may resume status checks; never automatically open a new purchase tab on startup or charge a card. Repeat clicks share one launch. Persist enough pending evidence beyond a short poll window so a late paid outcome can still be recovered by the customer.
- Mail retry is independent of successful activation; mail failure cannot deny Premium. Keep current delivery/recovery machinery, bounded retry and real recipient policy; do not introduce another mail service.

**Acceptance:** interruption before payment, after payment but before webhook/claim, after webhook before lease receipt, during persistence, after activation before mail confirmation; duplicate/out-of-order webhook, lost response, restart with/without pending marker, delayed event, network/Stripe/DB temporary failure. Assert one verified purchase, one entitlement, same slot, no duplicate charge/session, no unauthorized Premium, and Local unaffected. Capture actual Stripe sandbox and server state plus client evidence; no edits to real purchase rows to fake success.

### A2. Expired checkout retry

**Goal:** A legitimate customer is never trapped by an unusable old session, while a prior successful payment cannot be charged again.

Audit checkout state machine and Stripe session lookup. Existing guest code must be checked for terminal session handling and idempotency-key reuse; do not blindly replace pending rows or reuse an old session creation key for a new attempt.

- If open and unpaid, reuse the authoritative existing session. If complete/paid or state uncertain, reconcile the old attempt rather than replace it. Verify payment intent and session state; transient read failures are not expiry.
- Only after authoritative terminal unpaid expiry, serialize replacement per installation/owner/product; preserve old attempt/session/event linkage, create a distinct durable attempt and unique idempotency key. Bind replacement before presenting its URL. Recheck races against late events and concurrent clicks.
- Handle a late paid old event or contradictory successful charges through reconciliation and explicit review, not silent duplicate entitlement, automatic refund, lost purchase or overwritten payment history.
- Preserve direct Stripe navigation, return page, mail, activation and slot rules.

**Acceptance:** cancel/close followed by retry (owner baseline already passed), actual Stripe sandbox expiry followed by successful replacement, repeated retry clicks, concurrent worker/tab retry, expired response lost, late payment event, paid/complete session cannot be replaced, timeout cannot be interpreted as unpaid, no new session on restart alone. Use a disposable sandbox session and genuine expiry or authorized sandbox expiry operation; don't manipulate the owner's working purchase.

**Batch A exit:** both A1/A2 qualify with durable evidence, automated tests, source diff and package/build receipt where runtime changed. Preserve frozen checkpoints. If no live sandbox permission or isolated test setup, report specific BLOCKED cases.

## 3. Batch B — Authorization lifecycle

### B1. Automatic renewal at 24 hours

**Goal:** Premium is a one-time purchase, not a subscription. An authorized installation silently renews its signed cache with no new charge, activation slot, customer action or mail.

- Audit existing `licensing-renewal.mjs`, `licensing-lab-gate.mjs`, `lab-crypto.mjs`, worker alarms, recovery endpoint, signing and database lease primitives; reuse .917 safeguards.
- A lease is fresh until signed refresh_after = issued_at + 86,400 seconds. At/after that boundary, start bounded asynchronous revalidation; check on startup/overdue resume. Browser sleep or closure may delay alarm execution; no promise of exact wall-clock wakeup.
- Verify current authoritative payment and installation proof; issue/reuse correctly signed same-license/same-installation authorization; do not buy again. Verify issuer, audience, environment, signer, version, timestamps, claims and non-exportable key possession before storing.
- Single flight, shared lease-write lock and stale-snapshot check; preserve explicit activation changes. Network/429/5xx errors keep still-valid signed cache, never extend it or mark user refunded. No network licensing request in menu publication or before capture. A valid lease allows existing remote path even while refresh is pending.
- Renewal must work on restored/redeemed installs as well as original purchase. No additional slot or email on routine refresh.

**Acceptance:** real signed boundary at 24h minus one second and exactly due; fresh startup, due startup, alarm wake, offline/online, concurrent alarm and manual action, stale response/denial versus replacement, signer unavailable, retry backoff; same installation and license, new valid signed expiration after successful refresh, no new payment/slot/email. Run real WebCrypto and isolated browser/backend integration tests.

### B2. Hard expiration at 72 hours

**Goal:** A cache cannot authorize remote operations at/after its signed hard expiry, while legitimate customers can recover access without purchasing again.

- Enforce exp = issued_at + 259,200 seconds; at exp authorization fails closed. Re-evaluate after slow/failed network calls that cross expiry. Keep provider login and Local working; hold remote if previously Premium and authority unavailable. Do not auto-enroll as free, discard license evidence or silently fall back to Local.
- On reconnect, valid paid entitlement may receive fresh authorization on same installation; definitive authenticated denial follows Batch C. Invalid/tampered signature, wrong issuer/account/environment/installation, future-issued claims and wrong policy fail closed. Do not extend old lease locally.
- Use injectable clocks in pure/test-only seams, genuine signed fixtures and isolated sandbox/browser harness. Never alter OS clock, production/customer records or deployed signing validity to manufacture PASS. No customer-accessible clock override, debug flag or production test key. Ordinary client clock tampering is a known limitation; investigate rollback/forward anomalies, document residual risk rather than claim tamper-proof time.

**Acceptance:** 72h−1s allowed if otherwise valid; 72h exactly and later denied; offline before/after expiry; network response crosses boundary; valid reconnect restores access; wrong installation and tampered claims rejected; Local still unlimited; no automatic repurchase or new free grant. Demonstrate signed times and actual code path, not just mock return codes.

**Batch B exit:** A remains passing; B1/B2 real cryptographic and integration tests pass; package inspection excludes research clocks/test hooks. Archive tests and versioned checkpoint.

## 4. Batch C — Entitlement enforcement

Use the now-qualified revalidation path. Read the licensing foundation's payment/refund and dispute primitives and its implementation-contract erratum. Determine whether current Stripe event subscriptions and server handlers support the required verified state transitions. Existing guest/recovery endpoints already recheck charge state; the completed-checkout webhook alone is not a refund/dispute receiver.

### C1. Refund revocation

- Use a disposable sandbox purchase, never either working owner license. Full successful refund must be confirmed from authoritative Stripe account/environment/payment/charge/refund evidence, not an arbitrary event body or client flag. Verify raw webhook signature when using event delivery, re-fetch authoritative state, bind payment to license, serialize/deduplicate transitions. Reuse existing DB primitives where applicable; no invented broad infrastructure.
- Revoke entitlement/new leases for confirmed full refund, record outcome idempotently, prevent stale paid events and renewal races from reissuing after confirmed revocation. Connected client recognizes definitive authenticated denial on revalidation. A previously signed offline lease cannot be instantaneously revoked; bound ordinary offline exposure to 72h expiry. Do not promise immediate push revocation; no perpetual authorization.
- Partial refund is a policy exception: older contract says review, no irreversible transition without explicit owner decision. Current payment recheck may conservatively deny new leases on any refunded amount; audit the discrepancy, distinguish review/hold from full refund, and do not silently finalize partial-refund policy.
- No RData counters or free enrollment in this batch. Emit/retain clear verified entitlement state for future refund transition. No downgrade merely because authority is unavailable.

**Acceptance:** paid disposable purchase activated, refund via sandbox, verified refund event/recheck, subsequent renewal denied, cached lease not extended, Local unaffected; duplicate refund, forged/mismatched event, out-of-order paid event, temporary Stripe outage, concurrent renewal, partial-refund review. Capture before/after payment and license status and signed lease evidence without exposing codes/secrets.

### C2. Chargeback rejection

- Verified current open dispute/chargeback suspends new leases pending resolution. Reuse the payment binding, authenticated event/recheck, serialized transition and stale-event protections established in C1. Do not treat an open dispute as fresh free enrollment or permanent refund.
- Won dispute: reconcile authoritative current payment/charge/dispute and entitlement state before restoring if legitimate; never revive an otherwise refunded/revoked license. Lost dispute: no new leases; definitive loss/free-transition policy beyond verified full refund remains an owner decision. No automatic irreversible treatment of ambiguous event order.
- Avoid manual DB edits as proof. Actual Stripe sandbox dispute test is required for live-sandbox qualification; if fixture/permission unavailable, isolate simulated contract tests and mark live case BLOCKED.

**Acceptance:** open dispute prevents renewal; repeated and reordered events are idempotent; wrong-account/forged events don't affect genuine license; won resolution may restore only legitimately paid entitlement; lost remains denied; offline exposure bounded as above; Local and provider sessions untouched.

**Batch C exit:** A and B remain passing, full-refund and dispute cases qualified against sandbox, open policy exceptions explicitly recorded and gated. No new purchase/payment or RData side effects for ordinary Premium.

## 5. Gate D — Combined licensing regression

Run one combined audit of A→C and the protected .917 behavior. Verify fresh checkout, retry, pending/paid recovery, mail, independent redemption, three-slot policy, malformed/nonexistent key rejection without overwriting Premium, restart, renewal/expiry, refund/dispute rejection, signature/proof/replay/rate protections and no operator approvals. Validate customer-facing status distinctions; payment verification failure is not provider failure. No legitimate paid customer stranded by the new paths.

Run `node --test redown-mini/tests/licensing-*.test.mjs` with Node 22 and extend as needed. Run relevant existing provider/regression suites and requalify affected physical paths only; do not demand repetitive owner tests for unchanged behavior. Record actual executions, exit statuses and evidence. Build with `node redown-mini/build.mjs` and `python3 -B redown-mini/package.py`; verify manifest version, extension ID, receipt, no test hooks or credentials, and exact checkout and signing environment. Mark cases NOT_RUN/BLOCKED honestly. Establish a new licensing-complete sandbox checkpoint only after required gates pass; do not mutate .910/.917. No live payment launch authorized here.

## 6. Batch E — RData freemium accounting (after Gate D)

### E0. Governing references and policy

Read, in addition to the current frozen-milestone contract, the existing foundation under `laboratory/agent-native/freemium-attempt-1/licensing-foundation/`:
- [RData Rev04](../laboratory/agent-native/freemium-attempt-1/licensing-foundation/specs/RData-Rev04.txt)
- [Owner decisions](../laboratory/agent-native/freemium-attempt-1/licensing-foundation/owner-decisions.json)
- [Implementation contract and payment erratum](../laboratory/agent-native/freemium-attempt-1/licensing-foundation/implementation-contract.md)
- [Delivery seams](../laboratory/agent-native/freemium-attempt-1/licensing-foundation/delivery-seams.md)
- [Replaceable codec vision](../laboratory/agent-native/freemium-attempt-1/licensing-foundation/RDATA-CODEC-VISION.md)
- [Deferred individualized template research](../laboratory/agent-native/freemium-attempt-1/licensing-foundation/RDATA-PER-ACCOUNT-TEMPLATE-RESEARCH.md)

Latest explicit owner decisions and working checkpoints take precedence over obsolete proposed phase order and historical identity/installation-management proposals. Older specs call for verified account ownership and customer-managed slots; current sandbox uses proof-bound guest purchase/key redemption, and owner has deferred a dedicated replacement system. Preserve that working behavior; production identity choice requires separate explicit review, not a silent retrofit. Older price field is undecided; $6.99 is the current tested sandbox price, not authority to set a final public price or enable live payment.

| Destination | Right-click/month | Screenshots/month |
|---|---:|---:|
| Google Drive | 10 | 10 |
| Dropbox | 10 | 10 |
| OneDrive | 10 | 10 |
| Local | Unlimited | Unlimited |

Six independent remote pools, 60 total per enrollment period, non-transferable. Root and /redown share the corresponding provider/action pool. No central free quota service, no free account requirement, no cookies/hardware fingerprint/native helper/Cloudflare. Supabase solely for licensing, no free counters or customer file content on its backend. Premium unlimited by ReDown, subject to provider limitations. Monthly allowance is an enrollment anniversary, not a calendar-month subscription.

### E1. Audit and independent accounting domain

Inventory every actual remote dispatch path in current source, especially `worker.mjs`, `destinations.mjs`, `operations.mjs`, provider adapters, retries, manifests/undo, shortcut capture, shelf and right-click variants. Prior line anchors are historical; re-audit. Classify each provider/action and durable logical output ID. Do not gate menu publishing or acquisition/capture on network calls. Existing Local and delivery flows remain unchanged.

Implement a pure canonical accounting domain with injectable test clock and six bounded integer pools, enrollment ID, period ID, enrollment anchor UTC, next reset UTC, revision, updated time, stable confirmed operation IDs, pending reservations, journal completeness/baselines and ownership/version metadata. Separate semantic validation from serialization and provider I/O. Identify invalid identity/period/date, stale/future, incomplete, malformed, unsupported and conflicting evidence.

**Reconciliation:** compare eligible valid records for the same enrollment/applicable period; component-wise minima across all six pools, plus union of deduplicated confirmed save IDs per pool. Complete journals: remaining = max(0, min(lowest surviving count, 10 − count of unique confirmed operations)). Reservations are tracked separately and conservatively deducted from spendable availability without double counting final debits. Legacy/incomplete journals need an explicit baseline; do not infer unused credits from missing IDs, prune current-period IDs or double-debit migrated saves. No averaging, no blind newest-wins. Preserve unrelated enrollments separately; no automatic merge across account identities.

**Date authority:** select eligible remote copy with least total remaining across six pools; ties prefer later valid consistent next-reset date, then stable replica ID. Local schedule is provisional only if no valid remote survives. Counts still use component minima independently of selected date. Validate date against original anchor and period; conflicting schedules or suspicious time defer renewal rather than create earlier grant. Same-enrollment/applicable-period requirement prevents stale zeros suppressing valid new period.

**Calendar:** UTC anniversary clamped to last day of short month, original anchor day resumes (Jan 31 → Feb 28/29 → Mar 31). Renew six pools to ten once at verified boundary, no carryover or multiple missed-period credits. Pending operations remain associated with original period; late completion cannot debit new period. Preserve existing credits under suspicious time, defer unsupported early renewal. Test −1ms/exact boundary, leap year, short months, missed months, rollback, forward jump, reinstall and stale records.

**E1 exit:** domain and clock tests pass without provider/network/UI or existing save-runtime changes. Resolve explicit open counting/evidence policies below before attaching affected behavior.

### E2. Replaceable codec and record integrity

Initial `rdata.txt` is readable, bounded, versioned UTF-8 JSON. Implement versioned codec registry (detect, decode, encode, validate/migrate), canonical model independent of encoding. No JSON parsing/serialization in accounting/delivery/provider adapters outside codec boundary; provider API JSON unrelated. Preserve all canonical metadata and journal/reservation state across migration. Unknown/malformed/unsupported records preserved and flagged, never grant fresh credits or overwrite them automatically. Check bounded size, fields, types, dates, pool bounds, duplicate IDs and identity. Checksums detect accidental corruption, not malicious user changes.

Qualify roundtrip, corrupted/unknown version, migration idempotency, mixed format reconciliation, interrupted migration, unsupported records preserved and alternate test-only codec substitution without domain/adapter changes. Keep old decoder support as needed for mixed versions. Future prose/individualized rotating templates are research only: do not implement, conceal persistence, add a server descriptor registry or invent historical text. Future codec changes must preserve enrollment, counts, dates, journal and reservations without reset. Disclose record purpose, retention and deletion rights.

### E3. Replica coordinator and actual provider adapters

Free-mode replica locations:
| Provider | Locations |
|---|---|
| Local | Durable extension-local record |
| Google Drive | App-owned root /rdata.txt, /redown/rdata.txt, appDataFolder/rdata.txt |
| Dropbox | App-owned root /rdata.txt and /redown/rdata.txt |
| OneDrive | App-owned root /rdata.txt and /redown/rdata.txt |

All connected provider locations participate irrespective of current save destination. Adapters transport bounded opaque bytes and item IDs, trusted ownership metadata, expected parent, revision/ETag/conditional write where supported. No recursive scan, unrelated file overwrite/deletion, filename-only ownership or token/file-content logging. Inventory actual OAuth scopes and real provider semantics: Drive appDataFolder may need drive.appdata, Dropbox content read and true root access require verification, OneDrive scope/metadata behavior verify. Do not grant unrelated permissions or replace working OAuth; any necessary narrow scope expansion requires owner-approved consent and installed testing. Permission failure is uncertainty, never absence.

- Recover from surviving valid cloud record after reinstall/local loss; if confirmed remote absence but valid Local, preserve and repair Local state. Enroll with six fresh pools only when required evidence conclusively absent, not unreadable, corrupt, unsupported, throttled, revoked or timed out. Persist enrollment before first authorized remote delivery.
- Use sufficient surviving evidence when other replicas unavailable; if unable to establish enrollment/period/reservation continuity, hold affected remote free operation and recover. Conflicting IDs or account switch do not create another set of pools silently.
- Use serialized local writes and conditional provider writes where available; merge before conflict retry, record replication status, bounded retry/backoff. Lost replica writes do not refund confirmed saves. No exact cross-device atomicity claim; simultaneous disconnected clients can overspend or lose unreplicated events. If all replicas are deleted or manipulated, decentralized scheme cannot reliably detect it. Do not claim tamper-proof DRM or use hidden persistence.
- Physical app-owned create/read/update/delete, disconnect/reconnect, provider errors, reinstall, mixed devices/accounts, duplicate names and conflict tests in isolated authorized folders/profiles. No destructive tests on owner's personal data.

**E3 exit:** actual provider permissions, ownership and continuity demonstrated independently of customer save integration, or mark blocked locations and preserve existing product. Do not silently remove required replicas.

### E4. Narrow entitlement and save-transaction integration

Classify destination first. Local always uses existing unlimited path even if licensing/accounting is down. Verified Premium routes directly to existing remote delivery with **zero RData content reads/parsing/reconciliation/reservations/debits**. Previously Premium with expired/unknown authority holds remote pending verification; no automatic free enrollment. Definitively free with sufficient evidence can use RData; exhausted denies before upload, provider session preserved. Provider unready follows existing reconnect/error without debit. Unknown/unclassified free remote writes must not bypass admission.

For each authorized logical remote output, use stable existing output/operation ID and persist reservation atomically per installation before provider dispatch. Reserve exactly once; serialize across tabs/worker and bursts. Separate durable current-period RData journal from existing terminal receipt journal (which may prune records). Confirmed remote success commits one debit exactly once; definite failed delivery releases once; timeout/uncertain outcome keeps reservation until verified, never blind retry/refund. Same logical retry/folder-to-root fallback reuses reservation and ID; maintenance operations exempt via narrowly scoped internal path, not public bypass. Existing provider checksum/readback is the settlement authority. Replication failure never undoes successful debit. No new notification dependency or remote-to-Local fallback.

Mixed plans: Local success must not be blocked by a remote denial. Root and folder share pool. Exact treatment of multiple outputs in one gesture (especially same-provider root and folder, distinct accounts), partial admission ordering and legacy/pending journal sufficiency must be resolved explicitly before attaching affected semantics. Historical proposal is per independently verified output; it is not yet owner-approved. Document alternatives and hold/gate ambiguous path rather than invent a policy or let it bypass limits. Preserve existing behavior for unaffected paths.

**E4 acceptance:** each six pools permits ten confirmed eligible saves then denies next; other pools unaffected; Local unlimited; same-provider fallback debit once; parallel 1/5/10/100/500 reservation cases, dedup, crash before upload/after delivery/before replication, ambiguous timeout, 401/403/429/full storage, worker restart, pending crossing period, mixed manifest routing, unknown outputs and repeated retries. Actual provider delivery and receipts remain equivalent for authorized operations.

### E5. Premium transition, replica cleanup and verified loss

Valid signed Premium always bypasses RData content reads even when records are malformed, missing, inaccessible, stale, unsupported or all zero. Activate immediately independent of cleanup. Preserve only already-known enrollment renewal anchor prior to transition if available; do not read RData after Premium to retrieve it. Proposed purchase-linked anchor metadata is not authorization to store quota counters or introduce free backend.

Fence free writes by local transition generation/lock, drain known in-flight mutations before safe cleanup, prevent stale retry writing after cleanup. Independent metadata-only cleanup deletes only verified app-owned records in exact locations, including local owned replica and Google appDataFolder. Never fetch RData content to establish ownership, delete unrelated same-name file, purge trash/backups or recursively scan. Missing confirmed = idempotent success; disconnect/permission/429/timeout = pending cleanup with bounded retry; reconnect and late cross-device replicas handled safely. Premium never gated/downgraded by cleanup failure. Google appDataFolder deletion may be permanent; other provider retention differs, disclose honestly.

On verified full refund, no new leases; initialize zero remaining once per transition until preserved next eligible anniversary if known, then normal renewal. Missing anchor/direct-to-Premium buyer policy unresolved: hold remote transition pending owner-approved fallback, Local unlimited. No fabricated date or fresh grant. Open dispute/retired/revoked installation/unknown authority is not evidence-free enrollment; partial refund or definitive dispute-loss free-transition policy not silently invented. Preserve anchor and transition idempotency across reinstall; no repeated zeroing or duplicate renewal. No RData downgrade from mere outage.

**E5 acceptance:** Premium zero content GETs/local counter reads in startup, cold start, reconnect and save paths; invalid/missing RData never blocks Premium; free-to-Premium while writes pending, late replica recreation, cleanup failure, unrelated filename protected, verified refund known/missing anchor, refund across reinstall, expired offline Premium holds remote, Local unaffected. No customer data loss.

### E6. Presentation and transparent diagnostics

Keep entitlement/ledger authoritative; UI never controls quota. Allowance card only on Providers where Google Cloud placeholder was, including shelf presentation: white background, black text, one row per cloud provider, right-click/screenshot columns, fractions and thin proportional lines, expand/minimize/close without changing enforcement; compact remaining indication and upgrade using established direct Stripe flow. Premium communicates unlimited saves without RData reads. Distinguish exhausted, recovering, unknown entitlement, provider error and cleanup pending. Preserve notification switches and discoverable essential denial. Redacted diagnostics include pool, period, operation ID, reservation/settlement decision, replica status and evidence; no recovery keys, secrets, raw account IDs, customer file content/URLs or unnecessary polling.

The aesthetic graft is reference only for later authorized full visual integration. Do not merge its runtime as part of quota UI; existing .917 checkout artwork remains. Use exact brand Tinker & Co. No extra feature build under cover of presentation.

### E7. Integrated qualification and handoff

Execute the RData Rev04 acceptance matrix T01–T23 plus codec tests, current delivery inventory, reservation/replica/premium transition tests and licensing Gate D regression. Test actual provider permissions, app ownership, reinstall and concurrent devices. Use isolated research clock/namespace; verify production package has no test time override, fixture signer or test-only route. Report exact cases, source SHA, package hash/receipt, raw redacted receipts and limitations. No PASS inferred from code presence.

After RData qualifies, create a new reversible checkpoint; frozen references unchanged. Any later full visual graft integration or production/live Stripe deployment needs its own authorization, qualification and handoff. No public release until security, legal/privacy, pricing/tax, production identities/credentials, operational costs and store approval are resolved. Keep test-only and live data, keys, webhooks and functions separated; secrets in protected environment storage, never extension or Git.

## 7. Explicit open decisions — do not guess

| Decision | Gate affected |
|---|---|
| Per gesture vs independently verified output; same-provider multi-output and mixed-plan admission ordering | E1/E4 |
| Sufficient surviving evidence, legacy journal baseline, pending reservation reconciliation across replicas/periods and account switches | E1/E3/E4 |
| Actual ownership/conditional writes, appDataFolder and Dropbox read/root scope consent | E3 |
| Partial refund, won/lost dispute authoritative restoration and free-transition semantics beyond full refund | C/E5 |
| Missing renewal anchor for never-free/direct-to-Premium buyer, preservation across reinstall | E5 |
| Production identity/slot-management policy versus earlier proposals, final price and tax, live signing and deployment | Later production authorization |

Resolve from newest explicit owner policy and current code; propose minimal options where truly unresolved. Don't block unrelated safe work, don't silently choose, and don't claim the affected gate passes. A separate central quota service or invasive tracking is not an acceptable shortcut.

## 8. Required evidence at every batch boundary

1. Active branch and exact before/after SHA; frozen references unchanged.
2. Scope, changed file inventory, why each functional change is necessary; no unrelated refactoring.
3. Version/build receipt and package where runtime changed; deployment status separately identified.
4. Test matrix with PASS/FAIL/BLOCKED/NOT_RUN, command, environment, expected/observed, sanitized evidence links, mock versus integration versus physical/owner distinction.
5. All remaining blockers, unresolved policy, foreseeable races, provider and security limitations, and next permitted milestone.
6. Explicit confirmation that no unauthorized live charge, provider data deletion, service upgrade, external credential disclosure or manual customer record manipulation occurred.
7. Usable handoff even if partial. Preserve the last known working checkpoint and provide reproduction instructions; never fabricate evidence.

**Campaign sequence: A1 → A2 → B1 → B2 → C1 → C2 → D → E0–E7. Finish the licensing system before integrating RData.**
