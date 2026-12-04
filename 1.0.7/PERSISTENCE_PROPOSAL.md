# ReDown 1.0.7 — Read-only forensic investigation and reliability conclusions
December 4, 2026. Binding investigation-only assignment. Supersedes implementation authority in the prior proposal at `4693f1cf1111c9885440fa9991a4342e314b7a5a`. Owner explicitly withdrew the idea of another fix before investigation.

## Mission
Explain success, failure, recovery and regression. Start from documented successes; synthesize every relevant ledger and historical experiment. Reach evidence-backed conclusions and concrete durable solution proposals for every known reliability issue. Simple operations must not fail. Preserve customer intent, provider-independent verified authorization, recoverability, API-first/agent-native/automation-ready operation. Repair, not reinvent. No promise of indefinite authorization or perfect availability.

## Read-only boundaries
Primary runtime subject is the owner-tested graft `309c4cc6901a16d052a98c0b609c9ebfbdb69488` (graft/1.0.6-welcome-paper), not the older runtime snapshot on the request branch. Preserve blue Success, True Remote modal and swapped artwork. Compare functional recovery baseline `26f73e4e22df0e5ab973439629ac0ff40f831f02`, reverted graft `938fcaf2e20713efffd5b5851957f34ff86938a1`, Experiment 06 `65356b6`, other ledger-identified revisions. Green Success remains isolated on ani-lab at `cbbdfcfea525de8fcc21c09211066c28608db776`.
- No production edits, commits, pushes, merges, tags, releases, deploys, version/dependency/manifest changes or edits to this request/ledgers on any shared branch, including 1.0.7 and the graft.
- Temporary diagnostic instrumentation, fault injection, reproduction and candidate solution experiments ONLY in detached disposable clones/worktrees outside protected checkouts with isolated browser profiles and fake providers. No owner profile changes, real disk exhaustion, live cloud mutations or credential revocation. Separate explicit authorization for live-provider work. Keep experimental patches, reports and runnable recipes outside protected repo; no promotion or upload without approval.
- Record before/after protected refs, clean/dirty status, source digests and manifest versions; show no mutations attributable to Codex. Record concurrent external changes separately. Establish resource headroom; cap usage. Mark blocked/unrun tests with reason.

## Success-first ledger synthesis
Review ALL relevant ledgers, prior requests, linked reports, receipts, rejected alternatives and commits, including historical branches/tags and older REDOWN/Click2Cloud lineage where available. Verified path inventory (discovery seed, not exhaustive):
- `1.0.6/CODEX_REQUEST.md`
- `1.0.6/ENGINEERING_REPORT.md`
- `1.0.6/MANIFEST_PARITY.md`
- `1.0.6/QUALIFICATION.md`
- `1.0.6/qualification.json`
- `codex/redown-0.3.34-functionality-first/CHANGE_LEDGER.md`
- `codex/redown-3.34.2b/CHANGE_LEDGER.md`
- `codex/redown-3.34.4/CHANGE_LEDGER.md`
- `codex/redown-3.34.9/CHANGE_LEDGER.md`
- `codex/redown-3.35/CHANGE_LEDGER.md`
- `docs/evidence/cloudflare-ready-to-go-2026-11-30/INHERITANCE_LEDGER.json`
- `docs/evidence/redown-03326/ledger.json`
- `docs/evidence/reliability-ratchet/execution-ledger.txt`
- `docs/requests/2026-11-09-phased-narrow-gallery-r2-provenance.md`
- `docs/requests/CODEX_03326_VIRGIN_ONBOARDING_AND_MEDIA.md`
- `docs/requests/CODEX_EXECUTION_ORDER_UX_SEARCH_AUDIT_2026-11-18.md`
- `docs/requests/CODEX_FINAL_READ_ONLY_CLOUD_ENGINE_ARCHITECTURE_DECISION_2026-11-18.md`
- `docs/requests/CODEX_IMPLEMENT_FILENAME_SEARCH_INDEXEDDB_2026-11-18.md`
- `docs/requests/CODEX_NEXT_EXPLORER_IMAGE_GRID_REMOTES_SPLITTER_GALLERY_CLEAN_FOOTER_2026-11-08.md`
- `docs/requests/CODEX_NEXT_ONE_CLICK_DEFAULT_TOGGLE_MANAGE_DESTINATIONS_2026-11-08.md`
- `docs/requests/CODEX_P0_BOOT_LOGIN_REMOTES_FIRST_2026-11-08.md`
- `docs/requests/CODEX_P0_CLOUDFLARE_VIRGIN_INHERITANCE_2026-11-30.md`
- `docs/requests/CODEX_P0_CRITICAL_NARROW_BUCKET_ROOT_ISOLATE_TRACE_FIX_2026-11-14.md`
- `docs/requests/CODEX_P0_CURRENT_LOSS_AGENT_NATIVE_RELIABILITY_RATCHET_2026-11-08.md`
- `docs/requests/CODEX_P0_CURRENT_STATE_LOSS_FORENSIC_RECOVERY_HARDENING_2026-11-08.md`
- `docs/requests/CODEX_P0_ZERO_STUTTER_EXPLORER_PERFORMANCE_REDOWN_REFERENCE_2026-11-08.md`
- `docs/requests/CODEX_READ_ONLY_INDEXEDDB_FILENAME_CACHE_ARCHITECTURE_2026-11-18.md`
- `docs/requests/CODEX_SCOPED_EXPLORER_HEADER_GALLERY_UI_2026-11-18.md`
- `docs/requests/P0-CLICK2CLOUD-V3PLUS1-REDOWN-PARITY.md`
- `docs/requests/P0-R2-OPERATIONS-NARROW-SPEED-MATRIX.md`
- `docs/requests/P0-REDOWN-BASELINE-CLICK2CLOUD-RIGHT-CLICK-RESTORATION-2026-11-07.md`
- `docs/requests/P0_FIX_PERMANENT_DESTINATIONS_SETUP_AND_EXPLORER_2026-11-07.md`
- `reasons/CODEX-deterministic-screenshot-default.md`
- `reasons/codex-assignment-audit.md`
- `reasons/experiment-07-first-connect-click.md`
- `reasons/experiment-08-connected-caption.md`
- `reasons/experiment-09-stable-feedback.md`
- `reasons/experiment-10-screenshot-storage-receipt.md`
- `reasons/experiment-11-bare-notification-close.md`
- `reasons/graft-experiment-ledger.md`
- `reasons/ledger-agent-surface-audit.md`
- `reasons/ledger-codex-changed.md`
- `reasons/ledger-longevity-audit.md`
- `reasons/legacy-default-authority-audit.md`
- `reasons/screenshot-1.0.5-logic.md`
- `reasons/screenshot-active-card-logic.md`
- `reasons/screenshot-routing-baseline.md`
- `reasons/screenshot-routing-policy.md`
- `reasons/thissucks.md`

Build a success/recovery register FIRST. Reconstruct at least three distinct documented success episodes if supported; never invent three fixes or assume they address the same defect. Mandatory comparisons:
- Experiment 06 `65356b6`: owner confirmed Google screenshot in ReDown Folder; earlier Experiment 05 receipt contained a folder ID but AUTH_REQUIRED. Compare grant use, timing, folder readiness and actual output. Causality unproven.
- Earlier spontaneous Google recovery in 1.0.6 engineering report; compare original November 1 verified-token reuse and historical steady state.
- Recent Google-first/Google-only repeated success, prior logout/reconnect one-save success, and latest verified receipt below.
- Experiment 07 single-click Connect, Experiment 10 and older working baselines; distinguish distinct symptoms and success criteria.
For each: revision, predecessor, changed code, event order, timing, provider/account/root, worker/browser/storage state, actual file proof, duration, recurrence, evidence quality, common mechanisms and remaining uncertainties. Explain why successes occurred and why they did not persist. Reconcile conflicting historical policy with latest explicit owner intent. Create a complementary incident/decision register mapping EVERY ledger issue to a finding or explicit unresolved/blocked item. Provide ledger coverage appendix and exact commit/path/line citations.

## Latest owner evidence (December 4, 2026, Central local time)
Owner reports Google Drive alone works repeatedly; connecting Cloudflare afterward breaks Google screenshot saving. True Remote popup satisfactory. Exact login/setup event timestamps are unknown. The following owner-provided History entries are evidence of displayed receipts, not independent provider verification:
| Local time | Destination | Observed result |
| --- | --- | --- |
| 05:47:30 | Cloudflare R2 | Failed, code/stage not supplied |
| 05:47:34 | Cloudflare R2 | Failed, code/stage not supplied |
| 05:47:51 | Cloudflare R2 | Failed, code/stage not supplied |
| 05:48:04 | Google Drive / ReDown Folder | Verified; receipt suffix 22361a8c |
| 05:48:41 | Google Drive / ReDown Folder | Blocked; suffix a871ce41, code not expanded |
| 05:48:43 | Google Drive / ReDown Folder | Failed; suffix 454b51ab, code not expanded |
| 05:49:19 | Google Drive / ReDown Folder | Capture Not recorded, Delivery Failed, SCREENSHOT_DESTINATION_UNAVAILABLE, authorization; suffix a34a7a6c |
| 05:49:22 | Google Drive / ReDown Folder | Capture Not recorded, Delivery Failed, SCREENSHOT_DESTINATION_UNAVAILABLE, authorization; suffix f3cb8dfa |
| Timestamp not supplied | Google Drive / ReDown Folder | Capture Captured, Delivery Blocked, AUTH_REQUIRED, authorization; suffix d9bfcdb7 |

Verified-to-first-listed-blocked gap 37 seconds. Verified-to-pre-capture failures 75/78 seconds. These are intervals between receipts, NOT measured token age or elapsed time after login. The untimed AUTH_REQUIRED receipt cannot be placed in causal order without evidence. Both error classes exist; investigate whether a passive authorization error causes a persistent cached exclusion, whether status refresh or concurrent provider activity triggers it, and how existing recovery pathways restore eligibility. The receipts retain Google Drive/ReDown Folder intent; they do not establish the full persisted configuration or why auth failed. Cloudflare failure entries precede the verified Google receipt, so do not assert Cloudflare immediately invalidates Google. Private URLs omitted. Preserve failure state for investigation; no new fix authorized.

## Supplemental owner observation — Shelf closure (December 4, 2026)
Owner reports Google Drive appears to log out every time the Shelf is closed. No independent evidence yet establishes whether persisted authorization is actually removed, Chrome passive token acquisition fails, a cached unavailable reason persists, a fresh Shelf view misrepresents status, or a concurrent worker/lifecycle event is involved. Treat this as a separate high-priority reproduction case, not a confirmed cause or an authorization to patch.
- Compare Google-only and Google-plus-Cloudflare sessions, with Shelf kept open vs closed/reopened, at matched elapsed times and worker lifetimes. Test screenshots and ordinary right-click saves while Shelf is closed, immediately after reopening and after idle. Distinguish closing Shelf from closing a consent window, Chrome restart, worker suspension, explicit logout and profile sign-out.
- Trace Shelf close/pagehide/unload, port disconnect, initialization/status/snapshot requests, background ownership, storage changes, provider epoch, screenshotReason, default/rule revision and Chrome token API outcomes before and after each transition. Track the same verified account without recording secrets or private IDs. Determine whether loss is genuine authorization, persisted record loss, stale readiness, UI-only status or another mechanism. Include matched controls for elapsed grant/status cache lifetime and provider order.
- Required proposed invariant: closing or reopening a presentation surface must not itself revoke authorization, discard durable intent, or require renewed consent; honor genuine provider revocation, explicit logout and browser security requirements. Verify independent file delivery while closed and after reopen, no forced reroute or popup, and repeated lifecycle cycles. Compare historical successful episodes and existing recovery mechanisms. Test only in disposable copies; no fixes on shared branches.

## Other mandatory issues
Google cancellation/reconnect, explicit logout/reconnect, intermittent authorization and provider status mismatch; default apparently reset/unavailable; generated rule overriding explicit Local; Alt+Q routing; two-click Connect, stuck/overlapping Working/Connected, popup ownership and duplicate tabs; intermittent native menu loss/collapse; Cloudflare Worker/destination preparation, folder creation delays and actual vs displayed readiness; disk depletion/IndexedDB eviction, ESTABLISHED_MISSING and History/Queue failures after restored space; explicit 1.0.6 recovery and manifest restoration; media/preview, downloads/history, shortcuts, onboarding, notification, API parity and all remaining ledger issues. Separate green Success-associated runtime crash (cause unproven) from compiler VirtualAlloc errno=1455 reproduced pre-green under severe resource pressure. No aesthetic change. Classify each issue current, historical/resolved, external limitation, environmental or unresolved.

## Binding owner requirements for proposed solutions
1. Persist verified provider authorization across worker suspension, browser restart and ordinary idle periods for as long as provider grants permit; renew silently through existing mechanisms when safe. Explicit sign-out, revocation, scope loss and account change must remain respected. No promise of indefinite authorization, bypass of consent or storage of secrets in manifest/logs.
2. Separate live availability from durable destination intent. Initial untouched Local may become the first successfully verified cloud once; later explicit selections or imports prevail. Preserve exact default provider/account/root/location and rules across temporary failure and intentional logout. Reconnecting the same verified identity reactivates it without manual settings. Different account must not inherit old destinations without deliberate reassignment. Explicit Local stays Local. Local is always available when deliberately selected. Never silently reroute an admitted remote save to Local or another account; retain same-account ReDown Folder → General Cloud fallback and uncertain-commit fences.
3. Preserve 1.0.6 emergency Local-only recovery as an explicit independent operation. Missing configuration cannot justify fabricating lost preferences. Restore from validated manifest where available. Audit screenshot defaults separately from global/right-click preferences.
Preserve existing consent, epoch/account checks, native menus, shortcuts, local saving, provider separation, history/download distinction, queue, setup and upload verification, uncertain-commit fences, UI lifecycle, API contracts. No forced passive interactive popup, blanket cached token trust, duplicate upload, new auth store or engines without compelling evidence. Preserve both intended and verified actual destination. Use existing mechanism before proposing another. No repairs implemented by this assignment.

## Existing source leads (hypotheses only)
- src/basic/lib/auth.js:408–460 uses Chrome getAuthToken for Google, one passive retry after 401. 575–611 / 750–760 / 794–802 distinguish a five-second recent verified login grant from ordinary passive token retrieval. Five seconds is continuation lifetime, not provider token lifetime. Test the transition; do not blindly extend it.
- src/screenshot/connections.mjs:36–65 excludes cached unavailable connections; src/screenshot/capture.mjs:199–216 may reject before capture and another authorization attempt. Investigate sticky classification of recoverable failures.
- status() checks auth epoch before publishing; screenshotAuthorization() post-await updates screenshotReason without an equivalent explicit guard. Investigate late stale results after cancellation or reconnect.
- src/screenshot/rules.mjs:224–257 already persists default rules and first-connection provenance. Basic logout retains identity metadata, drops credentials. Audit where apparent Local reset originates: persisted configuration vs UI selection vs explicit recovery. Reuse existing stores and writers.
- Dropbox/OneDrive refresh grants and rotation persistence and Cloudflare renewal/session fencing already exist. Audit each provider independently for refresh errors, race conditions, storage and incorrect status classification. Do not rewrite auth without evidence.
- Trace background storage-change listener, screenshot default observer/reservation/proof, all status/snapshot/refresh callers, popup dismissal and Cloudflare preparation; compare persisted rule revision, actual binding, cached status and epoch before/after each event. Inspect shared dependencies and provider-specific boundaries. No assumption that Cloudflare changes Google credentials or that default intent is lost.

## Controlled experiments
Use identical fixtures and pinned versions; reproduce actual owner journeys. Include Google only vs Google→Cloudflare vs Cloudflare→Google and other provider orders/all four; separate login, consent, popup dismissal, Worker setup and status refresh; cancellation/retry, logout/reconnect, same/different account, concurrent delayed replies, 401, passive transient failure vs actual revocation, network interruption, worker suspension/restart, browser restart, idle, folder/full quota and simulated storage eviction/recovery. Compare screenshots and right-click separately/together. Test default/rule persistence, explicit Local/remote/imports, mixed outputs, menu stability, no duplicate/misdirected writes, recovery independence. Immediate, >5s (6s), >30s (31s), longer idle and receipt-matched timing. Existing harnesses preferred. Actual Google Chrome cancellation coverage gap must be investigated. Separate fixture, installed browser, physical Windows and live provider evidence.
For each hypothesis pre-register discriminating result; reproduce baseline with positive/negative controls; change one factor; repeat and report frequencies; test smallest temporary intervention in isolated copy, then remove and reproduce again. Compare old/new revisions and bisect when feasible. No reproduction is not proof of absence. Report independent bytes/hash and destination proof, error code/stage, elapsed time, auth epoch, rule revision, menu generation, setup/cache transitions; redact identifiers/tokens/private URLs. Document exact commands, seeds, artifacts, failures, limits and conflicting evidence.
Classify conclusions: CONFIRMED CAUSAL (reproduction plus discriminating intervention/control), CONFIRMED SYMPTOM ONLY, SUPPORTED HYPOTHESIS, RULED OUT under stated conditions, or UNRESOLVED/BLOCKED. Do not manufacture certainty.

## Deliverables and completion gate
1. Executive synthesis of successes, common mechanisms, causes and dependencies; causal diagrams and timelines.
2. Complete success/recovery and incident/decision registers, historical regression map and ledger coverage appendix.
3. Reproducible evidence bundle with baseline/control/intervention results, test counts, independent destination/byte proof and redacted traces; list unavailable evidence and blocked/live gates.
4. Per-issue solution matrix: smallest repair using existing owners, exact files/functions, causal rationale, evidence strength, alternative approaches/rejections, foreseeable regressions, longevity/complexity/scope implications, migration/security risks, rollback plan and specific acceptance tests. Include environmental/external limitations and prevention/recovery strategies, not speculative patches. For unresolved issues identify precise next discriminating experiment.
5. Integrated phased roadmap ordered by dependencies and risk, preserving every proven success. Explicitly reconcile all previous proposals and owner vision. Recommend acceptance gates for a dependable Alpha/Beta and future Error-Lab without implementing them.
6. Independent read-only audit and integrity proof of protected refs and source trees. Deliver proposed patches only as external experimental artifacts; none applied. Require owner authorization for any future implementation.

Do not call a product ready or a cause confirmed solely because tests pass or a build succeeds. Investigate, reproduce, conclude, propose solutions; STOP before production implementation.

## Supplemental RAW export — decoded receipt chronology (December 4)
Sanitized findings from owner-provided screenshot-to-cloud RAW archive, 15/15 committed receipts, no recorded trace gaps/truncation; 0 Basic attempts and 0 full events. Archive completeness is scoped committed metadata, not evidence of all browser events. Times below are UTC (Central = UTC−6), operation starts unless specified. Earlier History display time differs from start. Supersedes earlier uncertainty about the first captured-but-blocked event.
- 11:47:30.135 and 11:47:34.851: TAB_URL_UNAVAILABLE, tab-observation, no outputs; 11:47:51.153 SCREENSHOT_NO_MATCHING_RULES, rule-matching, no outputs. Earlier History showed Cloudflare labels, but RAW does not establish Cloudflare transport/auth failure in these three cases.
- 11:48:02.642 Google confirmed, configuration version 2, provider acknowledgement and provider-checksum match recorded. 11:48:40.908 Google captured, AUTH_REQUIRED at 11:48:41.249Z; no HTTP status/provider code/browser error in trace. 11:48:43.655, 11:49:19.386, 11:49:22.429 Google SCREENSHOT_DESTINATION_UNAVAILABLE before capture, no upload attempts. 11:50:02.567 and 11:52:55.258 Google again captured then AUTH_REQUIRED. All seven Google receipts use identical requested target, matched rule IDs and configuration version 2; effective folder binding identical wherever present; absent on the three pre-capture failures. This materially supports a transient exclusion/re-eligibility hypothesis, not proof of root cause. Determine what restored binding after 11:49:22 without restoring authorization. No evidence of Google destination change within these seven operations. No basis to equate 38.266s between successful and blocked operation starts with token age.
- 11:53:02.316, 11:55:18.821, 11:57:59.797, 11:58:04.448, 11:58:20.582: five confirmed OneDrive saves, configuration version 3, provider acknowledgement and content-readback match recorded. Use as positive comparison; configuration/provider change cause not established. Six confirmed, three blocked, six failed overall. Independent live verification not performed.
- No Shelf-close/login/worker lifecycle events in export, and no underlying browser error or HTTP response for AUTH_REQUIRED; cannot establish why Google lost authorization or attribute it to Cloudflare. Require matching lifecycle instrumentation and isolate status/refresh/worker changes. RAW private URLs, account/folder IDs and credentials must not be committed; this sanitized summary only.

## Owner vision — persistent authorization, folder identity and History (December 4)
Owner reports Google Drive and other providers previously stayed signed in for days or weeks. Investigate this as a potential regression: find last known working and first failing versions using the success ledgers, compare browser/OAuth identity, account, provider policy, storage and lifecycle conditions. Preserve existing successful mechanisms. Connect once and continue saving/browsing without routine reauthorization; silently renew when permitted, honor explicit Logout, real revocation and account/security restrictions. No promise of immortal credentials, consent bypass or keepalive workarounds.

Owner clarified that AppData means Google Drive's provider-native hidden `appDataFolder`, NOT Windows AppData. Existing local destination persistence remains as described: `src/basic/lib/destinations.js` stores account-specific folder.id and uses separate five-minute readiness freshness and 30-second retry thresholds. Inspect every writer and whether ID is lost, retained but excluded, overwritten, or inaccessible; preserve identity separately from authorization/readiness. Investigate Google Drive appDataFolder as an optional account-scoped recovery metadata mirror for verified folder IDs and minimal History file references. Consult official https://developers.google.com/workspace/drive/api/guides/appdata for scope, deletion and access restrictions. It is not immortal storage, not an auth mechanism, not a replacement for local operations, and cannot be accessed without valid authorization. Evaluate same OAuth app identity, scope migration/consent, opt-in/privacy, schema, atomicity/versioning, conflicting devices, quota/network failure, bounded history index, deletion and recovery, no token storage, no cross-account access. Compare existing manifest and provider-native recovery alternatives. No scope/manifest/runtime changes or cloud writes authorized.

History must remain independently addressable via per-file verified provider/account/root/object identifiers and necessary metadata (see `src/basic/lib/screenshot.js` receipt objectId). Audit History persistence and lookup, preview/download and reauthorization. Folder or default changes must not invalidate old file references; same-account reconnection should restore access where file still exists and permission permits. Distinguish unavailable auth, actual deleted file, lost metadata and storage failure. Test old History after reconnect, rename/move, default change, restart, upgrade, storage recovery and manifest restore. Evaluate existing manifest exclusions and safe backup portability without exporting tokens or exposing private data. Produce evidence-based repair proposals and qualification gates; strictly read-only, experiments only in disposable copies.


## Binding authorization regression priority — screenshot consolidation (December 4)
Owner recalls sustained login for days or weeks across Google and other providers until recent iterations, especially around consolidation of screenshot settings/routing. Treat consolidation as a candidate regression boundary, not a proven cause. Identify exact commits from ledgers and Git history; compare pre-consolidation, consolidation intermediates and current graft with matched browser/OAuth client/profile/provider conditions, positive controls and same action sequences. Trace whether screenshot selection/rule consolidation introduced authorization status publication, cached exclusion, shared rechecks, lifecycle coupling, or other change; identify exact first bad commit where reproducible. Prefer restoring the successful existing authorization lifecycle, rather than designing a new token store, extending five-second continuation indefinitely, creating keepalives, or adding consent prompts. Consult Chrome Identity documentation https://developer.chrome.com/docs/extensions/reference/api/identity; distinguish ordinary access-token expiration/renewal from actual grant revocation and ReDown state/UI errors. Preserve provider policy, explicit logout and exact account verification. No routine login burden; Shelf close, second provider, screenshot use, idle, worker suspension and restart must not themselves cause logout. Investigate minutes/hours/days coverage with deterministic accelerated lifecycle tests plus separately identified long-duration real-world acceptance; do not claim weeks proven by simulated clocks. Folder-ID/History recovery through appDataFolder is a separate optional future proposal and must not block restoration of existing authorization behavior.

## Binding mission — scouting expedition, not implementation
The owner explicitly defines the entire assignment as reconnaissance: read, map, test, test again, gather as much useful evidence as practicable, and return a decision-ready engineering dossier for a subsequent Codex implementation assignment. This section reinforces every earlier read-only boundary. Never change the protected branch, source files, manifests, dependency locks, ledgers or request during execution; no commits, pushes, tags, merges or releases. Use detached disposable copies and isolated fixtures for all experiments and instrumentation, with artifacts outside the protected checkout. Do not apply even an apparently proven repair to the protected branch. Do not mutate real user accounts or browser profiles. If resources or access prevent an experiment, report the precise blocker, do not improvise against production.

First construct a complete ledger/evidence coverage register, then a version-by-version behavioral map, then run existing baseline suites and targeted hypothesis-driven experiments. Expand test coverage from each new finding; execute controls, repetitions, negative cases, adversarial state transitions and historical comparisons. Prefer independent file/account/destination verification over UI labels. Record exact versions, environment, commands, test names, inputs (sanitized), elapsed time, counts/denominators, results, traces, causal confidence, contradictions, untested cases and reproducible evidence locations. Separate simulated time and fixture success from real browser/provider longevity. Use bounded resource budgets, checkpoints, and an explicit stopping criterion: every material issue and success episode has an evidence-linked conclusion or a precise unresolved question and next experiment. Do not equate quantity of tests with proof. Deliver a prioritized, smallest-change solution matrix, expected regressions, rollback and acceptance gates, and a reusable regression/fault-injection inventory for later Error-Lab. Preserve both the successful journeys and owner product vision. No implementation authority is granted. The report itself is the deliverable; retain experimental patches separately and stop for owner review.
