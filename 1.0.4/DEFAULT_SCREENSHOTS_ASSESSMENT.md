# Default screenshot routing assessment

The existing selector commits Local immediately. On the pinned 1.0.1 runtime, the next matching generated rule sent the PNG to Cloudflare anyway. The candidate sends the same PNG to Local, even with cloud discovery unavailable. Keep the isolated correction for owner testing. The implementation and legacy guard are checkpoints 70089ee and 7e9acc9. The release gate remains **BLOCKED** on installed Windows and authorized live-provider verification. The provisional engineering grade is **B** for the tested routing change.

## Reproduction and decision flow

The baseline branch tip is `345ff760edb61d3aa24b900b5d2095830f221ee9`. Its runtime tree matches `a0f4f26d9882e67c217521df2f076d78a03dc4a9`. The owner withdrew the selector and card redesign so the demonstrated delivery fault could be corrected without introducing another editing state or changing established controls.

1. Start a disposable profile with a generated rule and an authorized Cloudflare fixture. Use the original selector to choose Local. The preview fixture invokes the real `select-default` request. Readback shows `defaultTarget: {provider: "local"}` and still has the original rule and `automaticRuleId`.
2. Dispatch an existing screenshot command through `createScreenshotBackground.onCommand`. In 1.0.1, `capturePlan` initially claims the generated rule's saved output. `start` identifies that matched rule by its persisted ID, calls connection discovery and Automatic, then replans with `defaultTarget: null`. The generated R2 route binds, uploads and verifies the returned bytes. Local receives nothing.
3. In 1.0.4, `capturePlan` substitutes the non-null explicit target while claiming the same matching generated rule. It omits Automatic decoration and folder injection for that claim. `start` only treats the generated match as a reason to resolve Automatic when the explicit target is null, absent, or a legacy falsy value that the original reader preserves. Local-only plans skip discovery and bind locally. Other explicit outputs use existing account binding and fallback. The existing plan is frozen and admitted before capture. A later selection changes the next admission.
4. Assert the saved bytes and receipt, then compare the full saved configuration before and after capture. The baseline and candidate fixtures use the same PNG SHA-256 `603a3661c3404e2468bf63039bc162cf0db8034a66e334375fda731333ba2c44`. The Node baseline failed the expected Local assertion after one Automatic resolution and one additional verified R2 write. The packaged reproduction observed the same destination mismatch through the original selector. The candidate's fixture recorded zero discovery calls, Automatic resolutions and R2 writes for explicit Local. [Baseline Node reproduction](evidence/baseline-generated-route.log) [Packaged baseline](evidence/baseline-screenshots-ui.json) [Packaged candidate](evidence/candidate-screenshots-ui.json)

| Input or risk | Baseline | Candidate | Evidence |
| --- | --- | --- | --- |
| Matching generated rule, Local with R2 connected | R2 write and History receipt | Local file boundary, zero R2 writes or discovery | Matched Node and packaged browser |
| Same selection with unavailable cloud discovery | Source path attempts discovery and can fail | Confirmed fixture Local save, no discovery | Candidate Node regression |
| Explicit Cloudflare alternate bucket and nested prefix | Generated resolver selects its Automatic target in the reproduced R2-first scenario | Exact alternate bucket/prefix passed to production direct uploader, fixture PUT and independent GET SHA-256 | Candidate command matrix |
| Drive, Dropbox and OneDrive, General Cloud and ReDown folder | Source generated override and Basic Automatic annotation | Requested provider/account/root/location retained, unannotated. Fixture adapter returns verified bytes and readback by receipt | Candidate command matrix |
| Selected Basic folder pending | Existing Basic binding can fall back to General Cloud | Receipt reports General Cloud and `REDOWN_FOLDER_PENDING`. Preference stays on ReDown folder | Candidate command matrix |
| All remote bindings absent | Existing fallback applies | Same fallback. Candidate fixture received one Local file and kept the Basic preference | Candidate command matrix |
| Missing versus null default, inactive/paused generated identity | Matching generated identity can resolve Automatic with either. No-match paths depend on the existing paused/dismissed rules | Existing behavior and `permitsAutomaticDefault` retained | Original provenance/admission tests and source comparison |
| Deleted rule, edited former generated rule, one-off and website/shortcut filters | Existing provenance and eligibility | Existing writers, order, eligibility and one-off semantics | Original screenshot and manifest suites |
| Overlap and dedup, same-account root/folder binding | Identical authorized claims can dedup. Different requested locations can coalesce after binding to the same physical root | Same claim and binding machinery | Original screenshot suite. Dedicated exhaustive cross-product remains open |
| Concurrent selection during admitted capture | Admitted plan is retained | First capture kept original Basic folder, next capture used Local | Candidate command matrix |
| Existing selector/card wording | The generated card displays its saved destination and text describes ordinary precedence | The card continues to show its saved route and may differ from effective capture under an explicit override | Packaged browser. Owner withdrew card synchronization |

Only `capturePlan` in `src/screenshot/rules.mjs` and `start` in `src/screenshot/capture.mjs` changed for this repair. The initial job bookkeeping still uses the original heuristic before a source and plan are available. The deliverable's effective Local classification comes from the actual admitted outputs after binding. Source failure before planning and unmatched-rule fallback retain their previous behavior. The schema, writer, manifest, normalization and bindings were inspected. The screenshot page, provider adapters and background capture/delivery module are byte-identical to the baseline. The separate fully-confirmed message change lives in the Shelf listener under requirement 19.

Leaving the baseline would retain an observed wrong-provider write. An interface-only change would leave the same admitted path. A broad routing redesign could address additional concerns, at the cost of replacing healthy precedence, fallback and in-flight semantics. The adopted change uses the already validated preference and generated identity, adds one routing predicate, and reuses the same admission, binding and output path.

## Issues, retests and rollback

| Issue | Severity and cause | Resolution and remaining limit |
| --- | --- | --- |
| Explicit Local produced an R2 receipt | High, wrong destination. Matched generated identity unconditionally triggered replanning with Automatic | The same Node regression now passes and checks Local bytes and configuration. Packaged selector test reproduces baseline and confirms candidate |
| First packaged fixture attempt threw from `oauth.authority` | Harness setup. Even a Local fixture must supply the production constructor's dependency | Supplied an isolated fixture and reran both revisions. Genuine authorization is still unverified |
| Initial broad Playwright run could not pause at a past timestamp | Harness timing. The launch/clock round trip could exceed the short allowance | Increased the clock pause lead. Baseline and candidate broad runner passed under the same corrected harness |
| Cloud authorization changes, installed commands and physical files | Residual acceptance gap | Existing fixtures cover isolated authorization and byte verification. The installed package policy rejected the extension, and live-provider transactions were unavailable |

Replay the Node assertion with `node --test --test-name-pattern='committed Local beats generated|generated defaults preserve' tests/screenshot.test.mjs`. Replay the packaged journey with `npm run test:journeys:1.0.4 -- --case=screenshots-ui`. For a matched baseline, set `C2C_ALPHA_BUILD` to the built pinned package, set `C2C_ALPHA_JOURNEY=1` and run `node scripts/test-alpha1-onyx-browser.mjs` from the candidate checkout. The fixture uses public synthetic bytes, isolated storage and existing command dispatch.

To undo the runtime correction independently, run `git restore --source=345ff76 -- src/screenshot/capture.mjs src/screenshot/rules.mjs` in a clean 1.0.4 checkout. For a deliberate rollback also remove the two new generated-rule regression cases introduced in `tests/screenshot.test.mjs` and the candidate assertion for corrected delivery in the packaged journey. Rebuild and replay the baseline path. Customer data and persisted destination records need no migration or reset.

| Dimension | Rating | Rationale |
| --- | --- | --- |
| Longevity | 9/10 | Two functions use existing validated data and provenance. No external API, chronology or storage contract to maintain |
| Scope creep | 0/10 | Two runtime files and two runtime functions. Separate evidence and test changes only. Zero selector or writer changes |
| Complexity creep | 1/10 | One explicit-claim decision and one guard on the existing generated-match resolution. Zero new persisted values, dependencies, lifecycle work or resolvers |
| Functional correctness | 9/10 | Before/after observed Local delivery and exact bytes, alternate R2 and six Basic location choices verified in fixtures |
| Fault isolation and recovery | 8/10 | Offline Local and Basic fallback verified. Every live error and recovery combination remains open |
| Backward compatibility | 9/10 | Existing screenshot and manifest regressions pass. No schema or writer change. Owner upgrade test remains open |
| Scriptability | 9/10 | Original selector and command path have a deterministic replay through production code using isolated adapters |
| Test confidence | 7/10 | Node and packaged Chromium agree for the critical defect. Installed Chrome, Windows and provider acceptance are missing |
| Reversibility | 9/10 | Independent two-file inverse patch and re-run. No customer migration |
| Overall | B, provisional | Retain the narrow repair. Verify true local and cloud outputs on the owner system before release |

The file and package hashes, per-layer verdicts and remaining test matrix are in [qualification.json](qualification.json) and [default-screenshots-assessment.json](default-screenshots-assessment.json).
