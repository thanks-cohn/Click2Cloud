# Codex independent experiment audit and change ledger

Status: implementation and controlled qualification recorded below. Installed Windows and real-provider owner qualification remain open. Frozen full regression reference: 2085bd3a597d08a38c5fae5b47b76acb74de2b4a on test-google-drive-folder-recovery. Codex-only working branch: codex/test-google-drive-folder-recovery. Target candidate: ReDown 1.0.5 / Chrome 3.35.5. Pin actual execution revision separately; do not modify original branch.

## Authority
Follow the final distillation and mandatory comparative audit in [thissucks.md](thissucks.md) and [CODEX-deterministic-screenshot-default.md](CODEX-deterministic-screenshot-default.md). The [graft experiment ledger](graft-experiment-ledger.md), reports, owner evidence, and before/after logic tables are historical evidence; retain them unchanged. This new document is the independent Codex decision trail. Its name does not restrict it to changed code: retained, rejected, superseded, failed, and blocked cases must be included.

## Method and decision gate

1. Inventory every experiment and later correction from the historical ledger and source commits. Establish exact runtime ancestry, intended result, observed field result, affected components, and current status. Include older failed and reverted experiments.
2. Reproduce the relevant baseline behavior, measure the actual defect/risk, and execute existing targeted and regression tests on a pinned baseline. Identify pre-existing failures. Use equivalent environments, fixtures, input cases, and pass criteria for fair comparisons; report differences when parity is impossible.
3. If a better alternative is justified, record the hypothesis and mechanism before changing code; isolate it in a reversible commit. Compare behavior, failure recovery, resource consumption where relevant, complexity, dependencies, and longevity. Execute targeted tests, negative controls, and relevant regression suites on both baseline and candidate; run the final integrated regression suite on the retained result. Where live provider verification is necessary, use authorized journeys and independent destination/byte evidence.
4. Retain a candidate only if it demonstrably improves the intended result or reliability, preserves established behavior and does not introduce detected regressions. If the original is better or the comparison is inconclusive, retain the original or keep the candidate provisional outside the accepted baseline. Revert regressing alternatives. Do not resurrect superseded/known-broken historical behavior. An untested proposal is not a better implementation.
5. Record actual results (pass/fail/blocked/not run), exact commands, counts, evidence references, test environment, risks, open gaps, owner field confirmation and rollback reference. Distinguish absence of detected regressions from proof of universal safety.

## Experiment inventory

Experiments 01, 04–08, 09 compact feedback, 09b and 10–11 survive in the candidate. Experiment 02 was rejected as a package, 03 was rejected, and Experiment 09 top placement was superseded. [Decisions and comparison](#decisions-and-comparison) records each disposition and rollback reference. [Executed regression and evidence](#executed-regression-and-evidence) distinguishes fixture results, packaged browser checks and remaining owner qualification.

## Required entry per experiment / alternative

- Experiment ID, historical report and pinned source:
- Intended customer result and relevant truth-table IDs:
- Existing implementation / evidence / limitations:
- Baseline revision, environment, commands and actual results:
- Concrete alternative considered (or reason no alternative is warranted):
- Candidate revision and files/functions changed (if any):
- Before/after logic and observable behavior:
- Targeted, negative-control and regression comparison:
- Reliability, longevity, resource use, dependency and complexity tradeoffs:
- Disposition: RETAIN / REPLACE / REJECT-REVERT / SUPERSEDED / BLOCKED-PROVISIONAL
- Reason and supporting evidence links:
- Remaining risks, owner acceptance and rollback reference:

Record each failed or abandoned alternative separately even when no changes survive. No fictional tests or placeholder results marked as passed.

## Completion gate

Before final handoff: all historical experiments inventoried and dispositioned; every candidate/reversion documented; actual comparable targeted and regression results recorded; final integrated build and tests reported, including baseline failures; unresolved contract decisions and blocked tests explicit; original and final revisions plus rollback references recorded; owner Windows/live-provider verification pending where not performed. No unconditional release approval on missing evidence. Preserve historical ledger and original working references. No merge or publish unless separately authorized.

## Incoming owner evidence (not independent Codex qualification)

December 3, 2026: owner reports “works!” following Experiment 10 candidate dc2b6cc handoff. See experiment-10-screenshot-storage-receipt.md. Preserve this field observation; independently reproduce and qualify exact cases before final disposition. #needs-codex-approval #no-further-issues-not-proven-yet

## Owner baseline freeze and mirror handoff

December 3, 2026: owner reports current branch is beautiful, responsive and has resolved many issues. Full regression baseline frozen at 2085bd3a597d08a38c5fae5b47b76acb74de2b4a; mirror created from that exact SHA. This is overall owner feedback, not individual test execution or independent release acceptance. Compare full baseline against 1.0.5 candidate, log all actual results and preserve original branch. Owner may manually push annotated tag 1.0.4-golden-graft-baseline. No runtime/version changes or test execution in this handoff commit.

## Owner contract clarification — pending independent execution

Visible matching active cards are the sole normal capture authority; representative default is one logical card, intentional additive claims preserved. Virgin first-cloud establishment ends after successful deliberate screenshot routing edit or confirmed screenshot manifest import; no hidden rearm. Current format and actual Golden Graft upgrade only, no broad historical migration. Separate read-only longevity and agent surface reports required; no unrelated API or runtime implementation. Record revised T01–T45/B01–B45 test results, baseline failures, visual/performance comparisons and open decisions here. This entry records assignment changes, not test results.

## Independent execution started

The annotated tag object `f8bd9505f56fafd179b91a911edc2a388829a03b` dereferenced to `2085bd3a597d08a38c5fae5b47b76acb74de2b4a`. The named branch started at `a49f6a23d5ff4be25a473ca4488a5e6e1c91b7ed`. Its only baseline differences were six assignment documents. The original checkout and reference use separate worktrees. Golden source archive SHA-256 is `47ece718347c4e6253ee3e6205534a63b97e87fba7137614d5a16f28383d488f`. The older AGENTS.md work order identifies a different branch and target. The owner's current branch, assignment and versions control this run.

Baseline commands started under Node 24.22.1 and npm 11.9.0 after `npm ci`. Planned routing change addresses R04–R10, A08–A09 and C02–C08 directly. Route ordinary captures through the existing rule planner, with a representative role for one stored rule and no generated claims or dynamic fallback. Reserve first verified authorization in the existing write queue, finish same-account location proof outside the queue, then fence the final commit against deliberate edits and account changes. Preserve provider adapters, capture/retry transport, native menus and Remotes card rendering. The rollback anchor for this work is the named branch starting revision.

## Decisions and comparison

| Experiment and rollback | Independent disposition and causality | Executed controls and remaining limitations |
|---|---|---|
| 01 · `7e9acc9` → `7344d2b` (`8850aff`, `42fd0e7`) | Retain bounded reuse of the verified Google grant for folder preparation. Reuses an existing five-second, epoch-bound grant and leaves the native one-shot continuation available. No token cache or OAuth change. | Both revisions in this qualification pass the current targeted Basic suite. Cases exercise borrowed grant, continued native one-shot consumption, expiry and logout fence. Earlier provisional field recovery was never verified as a folder write. |
| 02 · `bd071b3` → `4489040` | Reject historical patch as a wholesale replacement. Owner observed preparation-related failure and unexpected Local reroute. The latter was still reachable in that runtime. Direct ID lookup remains independently useful when combined with verified root and proper retry fencing in 05. | Historical failure retained by commit and report. Did not run this known-rejected package with a live account or reintroduce its routing. Starting-point earlier field success was provisional. |
| 03 · `4489040` → `ba8cb6f` | Reject ten-digit default-name alternative. Reverted 02's changes for controlled name trial. Owner observed `AUTH_REQUIRED` and Local behavior again. RAW evidence shows admitted folder identity but no bytes or provider acknowledgement. A name change cannot repair pre-upload authorization. | The standard `redown` app-owned discovery now passes the fixture which also preserves foreign uppercase `REDOWN`. No claim that the experimental folder never existed in the owner account. |
| 04 · `ba8cb6f` → `0d8b617` | Retain both removals of implicit Remote-to-Local output. Replace sole remaining dynamic cloud election on ordinary captures with visible persisted intent per owner contract. | Golden and candidate pass exact failed-cloud/no-Local, deliberate Local and mixed controls. Candidate also tests retired-record no-output and authorization loss without any substitute. |
| 05 · `0d8b617` → `70f8aae` | Retain standard folder name, ownership-restricted discovery, durable reservation, verified direct-ID readback and safe root/ambiguous cases. Keep stage evidence. No reason to transplant the original REDOWN OAuth/cache or accept a name-only match. | `tests/basic-destinations.test.mjs` controls include delayed listing, reserved ID root proof, moved folder, foreign owner marker, reuse after local setting loss and exact failure stage. `tests/screenshot.test.mjs` verifies admitted provider bytes via independent fixture maps. Live reinstall and provider quota/folder differences remain open. |
| 06 · `70f8aae` → `65356b6` | Retain use of the already bounded Google grant through fresh screenshot auth. A live identity probe still runs and 401 still evicts only a rejected token. Older 3.34.9 passive refresh machinery is substantially the same. Longer grant, keepalive, and broad authorization rewrite were not justified. | Focused Basic tests pass on both revisions. Owner reported one actual ReDown Folder save. Cause, elapsed time since Connect, idle/restart reliability and real parent/byte parity remain unverified. |
| 07 · `65356b6` → `0828ed1` | Retain mounted Basic controls across Remotes refresh. The mechanism directly prevents detach mid-pointer sequence while Cloudflare and other siblings still refresh. | `node scripts/test-remotes-first-click-browser.mjs` on both revisions independently reproduced 0/3 clicks with detachment and 3/3 with the shipped helper. Owner Windows success is separate. Real three-provider consent/retry matrix remains open. |
| 08 · `0828ed1` → `82f09fe` | Retain single caption/reconnect visual slot. No customer need to remove the accessible reconnect action or change the provider card. | Both packages passed four Onyx widths (320, 360, 380, 800) including focus, caption alignment, wrapping and transfer restore. Installed Windows remains open. |
| 09 · `82f09fe` → `0be8c2b` | Retain compact in-card feedback. Top-floating placement is superseded by owner correction in 09b. No historical top placement reintroduced. | Both packages exercise provider navigation/tooltip, hover/focus and stable provider/footer geometry. Original historical modeled top/bottom placements remain documented. |
| 09b · `0be8c2b` → `a66228c` | Retain existing bottom notice host and layout. Candidate keeps provider card DOM/CSS, offsets, dimensions and interaction behavior. Screenshots state is shown only on the existing Screenshots selector/card surfaces. | Both packages pass Onyx stationary card/footer and bottom notices at 320, 380, 800 and light/dark width checks. Broad workflow later stopped at its shared fixture preview timeout. |
| 10 · `a66228c` → `3dc7012` plus `dc2b6cc` | Retain output-ID join, storage-specific status, preserved postcommit ambiguity, Local notice ownership and disclosure separated from read-only verification. An HTTP status alone is not sufficient quota classification. | Both revisions pass structured Dropbox quota vs ordinary conflict, Local ownership and packaged mascot controls. Owner reported successful field behavior. The actual live Dropbox failure type and latest-attempt UI behavior after real interruption remain open. |
| 11 · `dc2b6cc` → `2085bd3` | Retain bare close glyph and original hit/keyboard behavior. No notification CSS change. | Both packaged builds passed computed bare glyph, hit-target and keyboard dismissal checks at 320 and 800 px. Native Welcome in a real installed extension and physical Windows close remain open. |
| Visible-card authority · rollback `a49f6a2` | `3658db5` replaces the reachable conflict between generated, fallback and visible cards. R04–R08/R10 changed as requested. Logical role in the existing rule collection keeps editor, selector, manifests and planning on the same writer. Retired records stay for provenance, with no claims. | Focused fixture tests cover explicit cloud switches, all three Basic account/root paths, R2 exact bucket/prefix, independent PNG bytes, Local, stale editor, no-match, intentional overlap and failed authority. `7673dde` retains exact requested plans even when connection metadata read fails. |
| Card budget and import · rollback `3658db5^` | Budget validation is in the existing serialized writer. Device-local `1–4`, factory `3` is provisionally fixture-qualified. Confirmed identical first import sets configured status. Invalid restore, lowering or racing edits preserve existing data. No authorized truncation or global delivery scheduler. | Capacity fixture compared 3/4. Four is the provisional upper bound for this candidate, pending physical/browser workload and provider acceptance. `8f73f48` fixed a browser-observed manifest apply feedback regression and registered typed budget errors after the initial integrated run. |

No unrelated experiment replacement was attempted. The source supports preserving the surviving provider/UI grafts while upgrading screenshot intent. Failed name/preparation variants were reviewed against their exact reports and revisions. Replaying already-rejected runtime into the working branch would confound the owner observations and was not needed for the assigned comparison.

## Executed regression and evidence

Commands run in separate Golden and candidate worktrees under Linux, Node `24.22.1`, npm `11.9.0`, Chromium `156.0.8078.79`. Qualification logs and JSON receipts are under the Cloud workspace `scratch/redown105`. Product runtime qualified at `7673dde03363c9a42b2dace4002a8e9e574ee3df`. The later reports and fixture-only test commits do not change the qualified production runtime digest.

| Command or result | Golden Graft | 1.0.5 candidate |
|---|---|---|
| `npm ci` and `npm run build:extension` | Success | Success |
| `npm test` | 1001/1003 | 1004/1006 |
| `npm run test:focused` | 806/808 | 808/810 |
| `node --test tests/basic-auth.test.mjs tests/basic-destinations.test.mjs tests/storage-full.test.mjs` | 121/121 | 121/121 |
| `node --test tests/screenshot.test.mjs tests/screenshot-manifest.test.mjs tests/alpha1-build.test.mjs` | Existing screenshot/manifest journey passed in original qualification | 42/42 before final discovery-failure change. Final screenshot/manifest case passed again in journey runner. |
| Qualification runners `npm run test:journeys:1.0.4` and `npm run test:journeys:1.0.5` | Screenshot fixtures, first paint, loading, save notices, manifest UI, provider contracts, History Settings and API docs passed. The original screenshot UI harness assumed two unconfigured captures go to Local and stopped with `0 !== 2`. | Screenshot fixtures, screenshot UI, first paint, loading, save notices, manifest UI, provider contracts, History Settings, first-click DOM and API docs passed. |
| Equivalent explicit-Local screenshot UI rerun | Passed against the Golden package with the same explicit Local setup and generated-card/selector test. | Passed. Both command handlers returned one Local file each, fixture bytes matched, no remote receipt or new cloud request, and card/selector reflected the same committed target. The browser opened and canceled the editor. |
| Shelf workflows in packaged Chromium | 23 assertions/check groups completed, then timeout on `Preview fixture-image.png` in History record `alpha-0`. | Same 23 check groups completed, same timeout. These include comparable themes, dimensions, bottom notices, captions, Queue/History layout, WAV/WebM/MP3, Basic Browse/download byte proof and Explorer navigation. |
| `C2C_ALPHA_JOURNEY=graft-surfaces node scripts/test-alpha1-onyx-browser.mjs` | Four package fixture checks passed. Covered bare Welcome/detail glyph and keyboard dismissal at 320/800 px, and stored 409 receipt disclosure with output-scoped read-only verification across render. | Same four checks passed. |
| `test-screenshot-history-url-browser.mjs` | Startup timeout at `#theme:enabled`, 0 cases. | Same startup timeout, 0 cases. |
| `npm run test:shelf:extension` | `BLOCKED / UNPACKED_EXTENSION_DISABLED_BY_ADMINISTRATOR`, no genuine Shelf acceptance. | Same block, no in-place installed upgrade or native gesture claim. |
| `C2C_SCREENSHOT_CAPACITY=1 node --test --test-name-pattern='large PNG capacity\|first authorization observation' tests/screenshot.test.mjs` | New scenario not in Golden runner. Its existing burst checks passed. | 2/2 on candidate fixtures. Each level ran three batches of ten commands, with two admitted and eight returning busy each batch. Each accepted capture produced exactly one PNG. HTTP 429 fixture affected one output and retry used retained bytes. |

The two shared suite failures were `ratchet-owner-invariant-failure-map-is-exhaustive-and-source-owned` (`RELIABILITY_MAPPING_MISSING`) and `routing, OAuth, onboarding or Explorer source changes require a current workings update` (historical workings inventory mismatch). Both failed on the untouched tag. No new failure remained in those suites. The first candidate run caught two tests still creating the retired Automatic record, one missing diagnostic vocabulary entry, and a real post-import success text regression. The tests now exercise valid committed first-connection intent without weakening provider identity assertions. The code reports successful manifest commits and typed limit conflicts. The subsequent matching regressions and packaged manifest run passed.

The capacity fixture used a generated valid `8,298,078`-byte PNG. Limits three/four reached six/eight concurrent deliveries, both retained at most `16,596,156` original PNG bytes in the in-memory test cache, and both produced six confirmed retained receipts after retry. Peak process RSS was approximately 345/383 MB. Batch times were 1046/523/573 ms and 491/641/489 ms, with delayed 10 ms timers observed at up to 970/560 ms in that run. Receipt JSON sizes were 4,921–4,942 vs 5,798–5,813 bytes. These measurements include fixture data URL decoding, hashing and in-process allocations. They establish controlled admission, byte and retry behavior, with visible timer delay under load. They do not qualify low-memory Chrome devices, sustained real R2 throughput, provider throttling profiles, Chrome capture payload cost or startup under pressure. The large-PNG range remains provisional.

| Verified identity | Golden Graft | Candidate tested runtime |
|---|---|---|
| Source revision | `2085bd3a597d08a38c5fae5b47b76acb74de2b4a` | `7673dde03363c9a42b2dace4002a8e9e574ee3df` |
| Product and Chrome | ReDown 1.0.4 / 3.35.4 | ReDown 1.0.5 / 3.35.5 |
| Build source digest | `5ce900097530af9569642e46751cd6f51eed26bdaaa83ab5539775881c28d74d` | `3bab058ad0017d62b55986779edb131d3ec08dcb70d46feb9ef4d9d3ee16f3d4` |
| Normalized packaged tar SHA-256 | `3035f12bc8dc98dfb394e30fd04c65045f0e839933e38437e3cb2978fdd069af` | `59403eb2f11db00df2d0243591d731dfdb1745ed0810871d61b345b4225ff070` |
| Worker digest | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` | Same |
| Extension identity | `ajppphdiamdobknpamcheohmdbdbeoal` | Same key, providers' OAuth declarations and redirect identity |

The normalized tar was computed with `tar --sort=name --mtime='UTC 1970-01-01' --owner=0 --group=0 --numeric-owner -cf - -C dist click2cloud | sha256sum`. Do not use browser fixture profile data for acceptance. The upgrade must be tested with preserved disposable Golden Graft data and native gestures on Windows. Install from the checked-out qualification package with `npm ci && npm run build:extension` using the existing authorized unpacked-extension path.

## Case coverage against the approved contract

| Assignment cases | Actual evidence | Open qualification |
|---|---|---|
| T01–T05, T07–T08, T17, T36, T40, T47 · first authorization, pending and late proof | Controlled state/host tests exercised first identity reservation, current Basic proof for each provider, R2 exact selection, multiple R2 accounts, two queued reservations, folder failure, diagnostic write, restart of writer and explicit Local winning. | Real OAuth timing, first-connect/reinstall after worker termination between OAuth persistence and screenshot reservation, delayed R2 bucket proof and multi-account UI remain open. |
| T06, T09–T13, T15–T16, T19–T23, T41–T42 · visible plan and editing | Production planner/writer tests plus packaged Local switch/card, open-and-cancel, output bytes, auth failure, same-account root fallback, stale editor, multiple targets and retired-record isolation. Exact one-off passes runner fixture. | Real one-off control has no shipping dispatcher in either revision. Preserve core behavior and obtain owner decision before exposing one. Physical provider workflows and full advanced editor click permutations are open. |
| T14, T18, T37–T39, T43–T46 · manifest, restart and development upgrade | Writer, gateway and packaged Settings exercised existing and new manifest format, strict parsing, exact scope approval, canceled/stale/atomic replace, confirmed empty/identical first replacement and export/reparse after reopening. Persisted Golden-shaped preset and overloaded records were exercised. Menu-only restore has separate source/handler and retains existing menu tests. | Genuine installed in-place upgrade blocked. Multi-account manifests and menu-only restore combined with live reconnect still require physical qualification. |
| T24–T35 and B01–B45 · card scope, workload and recovery | Production mutation, capture and retry fixtures cover shared/dedicated cardinality, over-budget conflicts, serialization, lowering, four-card limit, large-PNG overlap, 429, no waiting, cache clearing and original-plan retry. Website and availability do not discount counted cards. | Stressed visible browser and provider execution, aged worker, large manifest and low-memory devices remain open. New GUI range is a provisional decision. |

## Remaining decisions

- The quick selector cannot replace several destinations unambiguously. It displays the conflict and leaves the advanced editor usable. No implicit collapse or arbitrary selected row was implemented.
- Explicit `Automatic` has no approved behavior after the owner retired dynamic election. The legacy saved null state preserves intentional configured emptiness during upgrade. New null writes are rejected. Future semantics require owner approval.
- The four-card ceiling and device-local portability policy were chosen provisionally from the source contract and controlled stress test. Lower modes are bounded, and live/Windows testing should decide whether four is suitable. Existing active user data remains intact if an individual shortcut is over budget.
- Losing the screenshot preference key itself cannot reconstruct authored intent. A worker stop after verified OAuth persistence and before the first reservation commits may require explicit customer selection or observation of a later eligible verified login. No recovery into a guessed prior account was added. Full lifecycle and installed update evidence is still needed.
- Real Windows provider acceptance, real provider quotas, exact remote folder reuse after reinstall, legitimate long-idle/revocation behavior, physical native right-click, Chrome-installed shortcut/rendering and expanded browser suites remain owner gates. The read-only [longevity](ledger-longevity-audit.md) and [agent surface](ledger-agent-surface-audit.md) reports contain separate follow-up proposals. The [routing comparison](screenshot-1.0.5-logic.md) records before/after rows, state combinations and the manifest contract.
