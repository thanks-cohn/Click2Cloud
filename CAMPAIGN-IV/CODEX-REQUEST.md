# Campaign IV — ReDown RData integration and final commercial release

**Status:** ACTIVE — sole current owner-approved implementation request on this branch, 2026-12-18.
**Repository:** `thanks-cohn/Click2Cloud`
**Branch:** `rdata-plus-final-polish`
**Application baseline:** `5c3cac629003f433b795108da4d9f9192ae9b2bd` (ReDown 0.1.18.31). Start at current branch HEAD including this documentation commit; verify ancestry and preserve the baseline.
**Aesthetic donor:** [freemium-attempt-1-graft-02 @ e80254e2](https://github.com/thanks-cohn/Click2Cloud/tree/e80254e275ca8cb997e5f46609b7f1663be7c514), ReDown 0.1.17.
**RData donor:** [freemium-attempt-1-graft-01 @ f257b1d7](https://github.com/thanks-cohn/Click2Cloud/tree/f257b1d714c4875d925cc7a22bcaf91fe7f8b609).
**Precedence:** This file supersedes conflicting earlier project work orders, policies, acceptance tests and AGENTS instructions for this branch and campaign. Read [SUPERSESSION.md](SUPERSESSION.md), then consult compatible original references. Later explicit owner decisions supersede this file. Historical evidence is not authorization to execute its old commands. Do not change other branches or projects.

## 1. Objective and protected baseline

Complete the remaining commercial functionality, not another research or architectural proposal. Implement, qualify, package and commit. Preserve the working production Stripe licensing, genuine owner purchase and activation (owner-reported), signed live price, three installation slots, Local/Drive/Dropbox/OneDrive saving, native right-click, immediate screenshot acquisition, verified receipts, History/GO TO, provider logins, menus, preferences, notifications, recording and diagnostic systems, Python research tools, and original extension ID `ajppphdiamdobknpamcheohmdbdbeoal` and OAuth configuration.

The previous two aesthetic passes are completed: original Cluddy day/night and toolbar PNGs, Finger Paint header, Schoolbell messages, provider logos and Local cat-with-pencil, Sun/Moon controls, editable `provider-messages.json`, two-line subtitle (DRIVE + DROPBOX + ONEDRIVE / + LOCAL), emerald History/Screenshots accents, Tinker & Co. / Release dynamic footer, clean Manage License area, no Google Cloud future concept. Preserve these; only the specific remaining aesthetic changes below are authorized. Do not re-run completed migrations, bootstrap, owner-secret installers, deployment or trust provisioning. Preserve current accepted artifacts, historical records, existing paid orders, licenses, signing roots, credential identities, sandbox/production isolation and current production purchases. No artificial live charges, credential rotations, destructive cleanup, public store publication, deployment or new infrastructure without explicit separate authorization.

Read the original RData Rev04, current donor owner-decisions, implementation contract, CODEX-RUNWAY and acceptance register and isolated `licensing-dev/` starter/test contracts at the pinned donor. Read the target [Stripe/RData integration reference](../CODEX-STRIPE-RDATA-INTEGRATION.md). Selectively adapt proven compatible code, do not merge the donor wholesale or revert the working product. Verify actual implementation rather than assuming old test evidence is current. Resolve conflicting documents according to this request.

## 2. Commercial terms

| Item | Owner-approved policy |
| --- | --- |
| Payments | Existing Stripe/Supabase/Resend production and isolated sandbox |
| Price | USD 6.99 one-time, existing live Price (verify signed live quote; no new price) |
| Premium | Unlimited ReDown cloud and Local saves; three installation slots; provider/platform limits still apply |
| Free | Six independent monthly pools of ten verified outputs each (60 maximum across cloud pools) |
| Renewal | Original validated monthly enrollment anniversary, no carryover |
| Local | Unlimited; independent of RData, licensing, cloud authentication and network accounting |

No Polar integration, subscriptions, new price, extra cloud provider, extra free quota backend or unrelated product constraints. Existing payment/lease/refund/dispute semantics remain authoritative; use authenticated verified entitlement, not payment redirects, client flags or unsigned status.

| Provider | Right-click | Screenshots |
| --- | ---: | ---: |
| Google Drive | 10 | 10 |
| Dropbox | 10 | 10 |
| OneDrive | 10 | 10 |
| Local | Unlimited | Unlimited |

## 3. RData: actual continuity system

RData is an app-owned versioned data file replicated across authorized cloud locations, with durable internal extension accounting as the normal operational state. It is not a mandatory continuously reachable service. There is one shared six-pool state, not six per cloud account/replica. Use the original canonical ledger/codec and symbolic representation/story projection where compatible with the target six-pool rdata.json specification; decorative words or progress indicators are not an authority. Preserve policy/version, enrollment identity, original validated anchor, period, remaining allowance, pending reservations, stable verified settlement IDs, revision/lineage and synchronization state. Never store credentials, customer file contents or raw personal identifiers in RData. No covert identifiers, fingerprints, unrelated scans or claims of tamper-proof enforcement.

### 3.1 Persistence, placement and access

- Persist local state atomically/durably across service-worker termination, browser restart and extension upgrades, using the existing journal and appropriate transaction authority. Reuse versioned envelope and transaction seams; do not create a competing ledger. Recover after ordinary uninstall/reinstall from authorized replicas when they remain.
- Start with the latest target placement contract: one app-owned `redown/rdata.json` within each verified authorized standard ReDown folder and internal operational state. Use authorized visible Dropbox and OneDrive replicas, and Google Drive. Investigate the original Google Drive appDataFolder replica (and its exact minimum OAuth scope) from the earlier owner-approved architecture; integrate it only when access is already authorized or after explicit approval of the minimal additional scope and platform-review implications. Do not require access to appDataFolder to keep existing saving working. Earlier root/visible/native paths are discovery/migration candidates where ownership and authorization can be proven; no silent extra root/hidden writes or new scopes. If additional replica placement beyond the latest target contract is required, document the exact conflict and obtain owner approval; continue the existing authorized implementation.
- Reuse provider adapters, stable provider/account/parent IDs and documented app ownership metadata. Reuse approved folder preparation, independent of save destination, without blocking login or ordinary transfers. Detect aliases and duplicates; protect unrelated same-name files, never overwrite customer content or recursively scan unrelated storage. Only authorized writable locations receive copies; read-only contexts stay read-only. Honor explicit removal, disconnect and revocation; do not secretly recreate removed records. Migrate legacy records only with validated ownership/version, preserving allowance, pending work and anchor.
- After verified consumption, reconnection, relevant startup/worker wake/lifecycle events, coalesce and retry pending synchronization with bounded backoff and version/conditional writes where supported. Keep pending latest revision until verified. Do not block valid internal eligibility on optional replica I/O; no per-save licensing/network preflight beyond actual destination requirements. Internal maintenance never consumes allowance, shortens decorative consumer message, increments consumer badges, generates ordinary History, invokes user saving rules or recursively triggers itself. Preserve truthful non-sensitive diagnostics.

### 3.2 Reconnection and conservative reconciliation

Discover and validate compatible internal/remote state: entitlement identity, ownership, schema/lineage, anchor, period, revisions and operation evidence. Distinguish verified absence, unavailable, corrupt, stale, duplicate, and divergent records; never treat failed read as confirmed absence. One valid complete replica can recover all six pools. When available state disagrees, the owner rule is **lowest valid remaining allowance in each category within the same valid allowance period**. Apply that rule regardless of which device/profile or authorized cloud finds the file; never choose a greater allowance from reconnect/reinstall, file modification time or revision integer alone. Preserve earliest validated compatible original anchor; derive the canonical period from it and validated time; do not carry stale prior-period zeros into renewed current period. Apply compatible original reset/lineage rules where they do not contradict earliest anchor and current-period minima.

Merge known distinct confirmed output IDs/reservations idempotently, never sum duplicated aggregate balances; atomic reconciliation must mark already-confirmed pending operations settled (no double debit), retain unrelated unknown reservations, and account for distinct verified outputs where proven not already represented. Clamp remaining/available at zero, not negative; preserve unresolved evidence and report ambiguity without falsely accusing customers. On reconnection compare internal and remote state, retain minima, update all available authorized replicas with reconciled state and retry interrupted writes. Detect corrupt records and recover from valid compatible evidence; never invent usage, receipts, anchors or credits. Do not grant a fresh permanent pool because another account is connected or a replica disappears.

### 3.3 Offline and fresh installations

An existing installation with valid internal state continues Free cloud saving while RData cloud files are temporarily inaccessible, provided actual destination authentication/delivery and internal available allowance permit it. Update durable internal state and synchronize when connectivity returns. Local and verified Premium remain independent.

For a fresh installation where discovery fails, **permit temporary allowances** (owner decision). Use the normal six-pool limits provisionally, not an additional recurring entitlement or unlimited allowance. Persist temporary consumption, reservations, original evidence and provisional anchor; distinguish it from confirmed new enrollment. Reconcile promptly when valid prior RData appears using current-period minima, earliest valid anchor, and independently proven distinct operation evidence; do not discard temporary consumption or knowingly restore consumed allowances. If legacy evidence does not determine safe mapping of temporary usage/period, retain evidence and document the proposed resolution; do not invent a new permanent accounting policy. Continue independent tasks; request owner resolution only for a material unresolved commercial decision. Confirmed absence with no surviving known state is genuine new enrollment; all-replica deletion plus loss of local state can therefore reset allowance (accepted limitation). If local valid state survives deletion, retain it, not a reset.

### 3.4 Reservation, admission, settlement and concurrency

Use actual native and screenshot dispatch seams in `operations.mjs` and other publication paths. Preserve capture timing, immutable operation/destination authority, queues, provider auth and verified receipt semantics. Local dispatch must not wait for remote allowance or license checks. Reserve before cloud publication using serialized durable local transactions: atomically admit all distinct outputs within a provider/action group if available, continue other eligible groups and explicitly selected Local; never silently reroute. Deduplicate contributors to the same output ID and canonical destination identity. One credit per distinct verified logical output, not per retry, capture attempt, API call, folder preparation, replica update or failed delivery. Confirmed remaining = cap minus confirmed use; admissible available = max(0, confirmed remaining minus unique unsettled reservations not already reflected). Show accurate availability and separate unresolved/pending states.

- Verified success converts reservation into settlement once using stable immutable output ID and original period. Definitive failure/cancel/nonpublication releases once. Ambiguous publication holds reservation until read-only reconciliation determines outcome; no blind replay. Preserve unknown outcomes through crashes and restart. Contradictory terminal proof is review, not fabricated debit/refund. Preserve bounded historical evidence safely; current-period IDs and unresolved IDs must not be pruned prematurely.
- Exhaustion restricts only that provider/action pool/group. Multi-provider screenshots continue saving to other eligible destinations. Example: success to three cloud providers consumes one screenshot unit from each; failure/denial of one does not consume its credits. Local unlimited, no automatic fallback.
- Same Chrome profile/service worker must serialize concurrent saves; cross-profile/installation records reconcile to lowest valid remaining per category, including simultaneous use of the same cloud accounts. Do not knowingly permit fresh grants or quota bypass where valid state can be discovered. Use provider conditional writes/version checks where supported and preserve pending admissions when merged availability shrinks. No distributed/global locks, central free backend, artificial delays or mandatory per-save online reads. Strict global atomicity/complete prevention of adversarial deletion or disconnected concurrent use is not guaranteed by replicated files; qualify actual limitations, occasional distributed overshoot and unreplicated state loss honestly, never market as cheat-proof. Owner accepts all-replica loss limitation, not intentional quota reset on reconnection.

### 3.5 Renewal

Preserve original UTC monthly anniversary of earliest validated enrollment anchor: original day/time, shorter-month clamp then return to original day, no 30-day/calendar-first rule, no carryover or accumulated grants, validate current time/period, prevent clock rollback/forward or duplicate renewal from falsely replenishing. Validate at startup, worker wake, reconnect, UI opening and before Free admission, no constant polling. Pending operations crossing renewal settle against the original reservation period, never debit newly renewed pools; old snapshots cannot override current valid renewal. Verify Jan 31, leap year, year boundary, missed months, DST/clock irregularity and different-anchor evidence.

### 3.6 Premium independence

Verified Premium immediately permits new unlimited saves, hides Remaining Saves entirely, stops new RData discovery/creation/read/parse/sync/recovery/monthly processing and bypasses Free enforcement. **Preserve existing Free records; do NOT delete them.** Fence pending free writes and preserve pending Free settlements and original period; define durable transition/reconciliation of already-admitted operations without blocking new Premium work, restarting ordinary Premium RData activity or losing/double-charging existing reservations. Premium saving may not depend on RData presence, integrity, availability or cleanup. Honor existing valid cached signed Premium lease under established refresh/expiry and revocation rules (no indefinite offline verification or arbitrary downgrade). On legitimate return to Free, recover/reconcile preserved state and implement already-approved authenticated refund/dispute/expiry semantics without resetting history or reopening licensing policy; flag unresolved historic anchor policy. Preserve current licensing runtime and valid installed customers. Research clocks/fixtures must remain physically separate from release/runtime/deployable source.

## 4. Remaining Saves: original animated non-reflowing overlay

Use the actual [0.1.17 donor shelf](https://github.com/thanks-cohn/Click2Cloud/tree/e80254e275ca8cb997e5f46609b7f1663be7c514/redown-mini/src); recover its compact expandable/pop-out implementation rather than inventing a new accordion.

![Owner-supplied 0.1.17 Remaining Saves reference](references/remaining-saves.webp)

The screenshot shows the historical placeholder, not new accounting behavior.

- **Collapsed:** slim horizontal Remaining Saves label/bar, expand and original pop-out buttons, snugly between Local provider card and the Unlock Premium/Enter License Key purchase controls. No wasted vertical footprint. Keep footer. Premium hides this Free panel entirely.
- **Expanded:** reveal table as smooth coordinated overlay expanding upward and downward simultaneously, biased upward to fit naturally from the bottom of shelf. The original bar remains in its compact reserved footprint; expanded content overlays surrounding areas. Replace Expand with Minimize; retain pop-out; smooth reverse minimization, outside click smoothly minimizes. Approximately 300 ms (250–350 as starting range), adjustable for polished easing; respect reduced-motion. No snapping, flicker, abrupt disappearance, clipping or orphaned overlay.
- **Absolute no-reflow requirement:** expanding/minimizing must NOT change dimensions, positions, gaps, scrollbars or layout of any surrounding element at any animation frame. Do not resize shelf, move cards, Local, Unlock Premium, Enter License Key or footer. Stable collapsed footprint; prevent parent clipping, horizontal scrollbar movement and click-through. In short viewports use internal overlay scroll without resizing shelf. Verify actual browser bounding rectangles before/during/after, narrow/wide and short/tall shelves, rapid repeated toggles, tab switches, reopen, keyboard focus/accessibility and both palettes.
- Show Google Drive, Dropbox, OneDrive; separate Right-click and Screenshots columns, actual remaining/limit (10) and original thin progress indicators, Local saves are unlimited, Unlock Unlimited inside expanded table; same real direct Checkout mechanism as Unlock Premium. Both shelf and pop-out share current authoritative RData accounting and updates. Distinguish pending, unavailable and exhausted; no fabricated balances or placeholder “Accounting not connected in this development preview.”
- Local card alone: soft lavender / muted violet complementary in day/night, readable contrast, retain original cat-with-pencil PNG, geometry and spacing. Suggested day #E9DDF8, night #393047 (adjust to palette if necessary). Do not alter other completed visuals.

## 5. One-click Stripe and centered activation

Both Unlock Premium and Unlock Unlimited initiate the existing purchase mechanism with one click: verify signed current price, directly open Stripe Checkout in a new Chrome browser tab (no intermediate Chrome confirm/notification pop-out/extra click). Preserve original browsing context, verified live USD 6.99 once, one pending attempt, shared single-flight protection across shelf/pop-out/windows, idempotent session recovery and payment verification, sandbox isolation, issuance, fulfillment and activation. No duplicate sessions/charges, invalid quote fallback, silent sandbox/live switch or loss of existing order recovery. On error show actionable existing feedback. Do not create artificial live charges. Use sandbox for automated transactions; preserve production resources and genuine purchases.

Enter License Key opens existing activation window with centered usable interface, not anchored upper-left. Center content within its viewport; use normal popup placement/sizing as needed without replacing activation route, validation, key handling, keyboard interaction or three slots. Verify small and large windows and keep key/errors accessible. Preserve Manage License and clean customer-facing verified area, with diagnostics and actionable errors retained.

## 6. Email: presentation only

Existing license delivery works. Preserve recipient, exact license key, existing verified sender address (developer@tinker.services in production), subject where compatible, delivery API, idempotency, retries, fulfillment, sandbox label, security and text fallback. Use display name **ReDown by Tinker & Co.**. Do not replace Resend, change delivery architecture, rotate credentials or modify production settings merely to style message. Recover the original branded template and PNG from relevant Stripe, licensing, Freemium, graft branches/historical commits and existing approved art if available. The provisional HTML in `campaign-3/license-mail.mjs` is not the claimed original PNG design; `campaign-3/MAIL-POLISH.md` records earlier recovered plain-text wording. If exact original cannot be recovered, owner now authorizes a cute original/proven ReDown PNG with a professional, friendly branded presentation, clearly distinguish recreated design from recovered original. Preserve original delivery mechanism; use the compatible supported image mechanism (e.g. original inline/hosted presentation if safe and available), no new infrastructure just for email, no inaccessible extension/private URLs. Key and activation instructions readable with images disabled; test escaping, plain fallback, sandbox, rendering, idempotent send and closed-browser delivery. Use redacted fixtures and authorized sandbox checks only; do not deploy live email/backend changes before owner approval.

## 7. Collision audit and implementation constraints

Inspect actual branch/runtime and operational seams before edits, but do not turn audit into another long research campaign. Audit: current journal and alternate dispatch, receipt identity/eviction/crash gaps, durable transaction storage shape, OAuth scopes and replica ownership, authentication/destination authority, clock/period reconciliation, disconnected/multiple-profile races, temporary enrollment vs historic usage, Free/Premium transitions, checkout quote/session race, popup and shelf clipping, email art/transport, deployment identity and regression risks. Use original source-linked deterministic tests/fixtures and narrowly targeted actual integration. Do not silently expand OAuth scopes (Drive appdata and Dropbox read scope are specific candidates to verify; report actual grants and minimum additions for review), request secrets in chat, expose keys or change account identities. Continue independent work if blocked; do not impose prior 40-minute testing cutoff or appearance-first gate as current stop order. No arbitrary restrictions beyond commercial policy and actual browser/provider/site/hardware constraints.

## 8. Mandatory qualification and evidence

- RData offline/online: fresh six pools, provisional allowances on failed discovery vs confirmed absence, restart/update/uninstall-reinstall, recovery from each authorized replica, oldest anchor, stale/corrupt/duplicate/conflicting records, same-name unrelated files, auth/revocation, reconnect/no reset, failed sync/retry, internal durability, maintenance exemption, provider isolation and monthly boundary cases; actual Chrome uninstall/reinstall on authorized disposable profiles.
- Accounting: all pool boundaries, unique successful verified outputs, failure/cancel/unknown, concurrent same-installation admissions, duplicate settlements, cross-installation reconciliation lowest, multi-provider partial success/denial, remote lost response/crash, pending old period, tentative older-history merge, Premium activation mid-flight and return to Free, valid offline lease, Premium zero new RData activities, Local independently progresses. No claims beyond proven distributed guarantees.
- Commerce: both purchase controls directly open real sandbox Checkout after signed quote, rapid repeated clicks across surfaces, expiry/recovery/idempotency, existing production price/identity and prior-license compatibility via authorized read-only verification, sandbox payment/fulfillment/closed-browser inbox and activation, real centered popup, slots, email assets/rendering/images blocked/plain text, sandbox email identity and idempotency. No artificial live charges.
- UI: collapsed placement and footprint, precise table, actual balances, animated bidirectional overlay/minimization, outside-click, buttons/pop-out, scroll/focus, reduced motion, stationary bounding rects at animation frames across shelf sizes and palettes, lavender Local, unchanged completed aesthetics. Use actual Chrome wherever available.
- Regression: provider native right-click and screenshots, Local/Drive/Dropbox/OneDrive, history receipts, login/reconnect, original OAuth identity, menus/shortcuts, recording/diagnostics and Python instrument compatibility, existing tests including focused deterministic policy/time/accounting suites and runtime/browser qualification. Distinguish verified real-provider/native evidence from mocked/offline tests, skipped or blocked. If credentials/browser unavailable, run offline tests and provide precise owner manual verification instructions; do not claim pass or launch readiness without qualification. Preserve prior accepted artifacts and limitations.

## 9. Deliverable, deployment and rollback

Commit and push only to rdata-plus-final-polish. Produce reproducible versioned installation-ready extension ZIP, build receipt and checksums, source/asset provenance, exact final SHA, tag verified milestone only when it is verified, automated and actual browser evidence (including layout measurements), RData schema/placement/recovery/minima/limits and migration documentation, email provenance or declared replacement, production deployment instructions and exact owner approvals/manual steps. Stay within existing infrastructure and do not perform production deployment or publish to Chrome Web Store without separate explicit owner approval; prepare and qualify any changed backend source, preserve existing service and environment. Never rerun completed migration/installer or modify protected old artifacts. Maintain rollback path to 5c3cac62 and previous accepted artifacts, including preservation of paid records; distinguish code rollback from data/schema changes.

Completion means real commercial functionality: correct independent Free allowances and continuity, no false renewal/reset, verified settlement, Premium independent, direct Checkout, centered activation, professionally branded email with PNG (original if recoverable), stable animated overlay, unlimited Local with lavender card, existing functionality/paid licenses working and material blockers resolved. Report unresolved blockers honestly and deliver independent completed work even if one feature or approval remains outstanding. A mock, plan or unverified ZIP alone is not a final public release.

## 10. Owner decisions register (all 30, 2026-12-18)

1. RData inaccessible: owner's custom “just” is incomplete; earlier explicit clarification governs—keep latest durable internal state, continue valid saves, sync later.
2. Conflicting replicas: lowest remaining allowance independently per category for same valid period.
3. Reconnect: compare internal/remote, keep lowest valid counts, update replicas.
4. Fresh discovery failure: permit temporary allowances, reconcile later (section 3.3).
5. Sync after verified consumption, reconnection and relevant lifecycle events; retry interrupted writes.
6. Simultaneous installations: owner says no cheating; when same Chrome/other accessible installation finds rdata.json, go to lowest; no knowing fresh reset; distributed limitations disclosed (section 3.4).
7. Deliberate all-replica deletion: accept architectural limitation.
8. Additional Google scope: investigate minimum necessary and obtain approval.
9. Renewal: original monthly anniversary.
10. Crossing period: settle against reserved period.
11. Interrupted verification: hold reservation, reconcile.
12. Exhaustion: restrict only affected provider/action.
13. Multi-provider exhaustion: continue other eligible destinations.
14. Free operations at Premium activation: preserve pending settlements, immediately allow new Premium saves.
15. Existing RData after Premium: preserve, stop new RData activity.
16. Licensing service temporarily unavailable: honor valid cached verification under existing lease rules.
17. Remaining Saves expansion: smooth bidirectional overlay biased upward.
18. Smooth easing about 300 ms, aesthetics adjustable.
19. Short viewport: internal overlay scroll, no shelf resize.
20. Premium: hide Remaining Saves entirely.
21. Local: soft lavender/muted violet.
22. Outside click: smoothly minimize overlay.
23. Stripe: directly open new tab after verified signed quote.
24. Enter License Key: centered within existing activation window.
25. Existing email function works; change message/presentation, preserve delivery infrastructure.
26. If original email not recoverable: cute PNG, professional presentation; replacement authorized.
27. One blocker: continue independent objectives, document it.
28. Missing real credentials: offline tests plus precise manual verification instructions, no false pass.
29. Production backend: prepare and verify; obtain approval before deployment.
30. Release: commit, push, versioned ZIP, tag verified milestone.

Interpretation note: decisions 1 and 6 contain incomplete/colloquial submitted text; sections 3.2–3.4 implement the owner's explicit preceding internal-state/lowest-replica instructions rather than inventing a new service or policy. See SUPERSESSION for conflicts and open engineering qualification questions.
