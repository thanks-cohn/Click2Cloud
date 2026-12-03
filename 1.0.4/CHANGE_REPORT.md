# ReDown 1.0.4 engineering handoff

**Buildable test candidate. Owner acceptance is open.** The only working branch is 1.0.4. There were no remote changes, releases, merges, deployments or provider configuration changes.

| Item | Value |
| --- | --- |
| Original branch tip | 345ff760edb61d3aa24b900b5d2095830f221ee9 |
| Pinned foundation | Handoff 3d1282ad6f5ad405c1edd412b3974129a5944dfd, runtime a0f4f26d9882e67c217521df2f076d78a03dc4a9 |
| Candidate runtime revision | 7e9acc937cee91850c6c88486b01ec0767e5b517 |
| Product / Chrome manifest | 1.0.4 / 3.35.4 |
| Extension ID | ajppphdiamdobknpamcheohmdbdbeoal |
| Source SHA-256 | 0c42ab12f25cea435e7b49b92a5f8de28f98eef0dd45ff11a0ffd6875cf32813 |
| Worker digest | ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI |
| ZIP | ReDown-1.0.4-Chrome-3.35.4.zip |
| ZIP SHA-256 | 5c414622000f909121c64a4d3a339d38fd902e6ecb89ff3fa3b756d5e33bd714 |

The original branch tip adds assignment documents only to the 1.0.1 handoff. No matching tags or release entries collided with the proposed version. The 1.0.4 branch history did not use 3.35.4. It follows pinned 3.35.2 and the retired candidate's 3.35.3. Public Chrome Web Store availability was outside this test. The extra baseline worktree was detached at the original 1.0.4 tip.

## Checkpoints

| Checkpoint | Revision and verification |
| --- | --- |
| Baseline | Clean npm ci and build. Full 987/989 and focused 798/800. Both historical evidence-inventory assertions reproduced. The wrong screenshot destination and redundant Local completion message were observed before editing their runtime paths |
| Visual presentation | 9177217 and 1c9070d. Real first-frame pixel checks, provider geometry, and stage-zero Monochrome glyphs. [First paint](evidence/candidate-first-paint.json) [Shelf](evidence/candidate-shelf-workflows.json) [Loading](evidence/candidate-loading.json) |
| Animation and Settings | b2d96aa, 7f261ec and 1c4736a. Section-local drafts use the existing writers and production readers. [Settings audit](SETTINGS_AUDIT.md) |
| Screenshot routing | 70089ee and 7e9acc9. The same original selector, command, binding and receipts exercise the explicit target for a matching generated rule. [Dedicated assessment](DEFAULT_SCREENSHOTS_ASSESSMENT.md) |
| History and notifications | 0900301. Search is scoped to filename and website. Two decorative setup presentations and redundant confirmed screenshot feedback are removed at their current display boundaries. [Executed journeys](journey-results.json) |
| Package and final regression | 165a659, f83f4a1, 9153547 and 1c9070d. Clean candidate build, archive integrity, exact identity and retained versions. [Qualification](qualification.json) |

## File changes and independent reversion

For a standalone inverse patch, run git show with --format=, the named checkpoint and the indicated paths, then pipe to git apply -R in a clean checkout. When a shared file has later nearby edits, reverse only the named function's hunk. Retest the checkpoint against the prior behavior. No customer record migration or reset is involved.

| File and affected functions | Change, benefit and dependencies | Evidence and reversion |
| --- | --- | --- |
| extension/theme-first-paint.js, parser guard | Use the validated cached color and appearance descriptor during startup. Clear the temporary color with the existing bounded readiness guard | Local storage and DOM only. Compare first paint at all Onyx finishes. Reverse 9177217 with the startup app/CSS hunks |
| extension/aesthetic.css, pending selectors | Apply the cached solid background. Transparent body compositing closes a descendant visibility leak that the first computed-style test missed | First-frame RGB pixel test now catches the leak. Reverse opacity in 1c9070d or color in 9177217 |
| extension/app.mjs, startup, rememberShelfPaint, applyColorMode, appearance status | Apply an available cached package before the canonical restore. Cache only when the current appearance agrees with durable settings. Render the actual fallback theme name | Existing Aesthetic host, Chrome storage and CURRENT. Screen and delay evidence in first-paint receipt. Reverse startup hunks in 9177217 and status hunk in 7f261ec |
| extension/app.mjs, renderConnection and import | Restore a visible Cloudflare Log out button under Connected. The same button ID and signOut handler remain | Packaged widths and Cloudflare logout handler test. Reverse markup/import from 9177217 |
| extension/themes/onyx.css, Remotes rules | Hide empty Cloudflare metadata, restore 12 px header and 8 px action gaps, and give narrow Basic activity a separate row | Existing provider layout/handlers. See six width-mode observations and provider dock checks. Reverse 9177217 |
| extension/app.css, floating wrapper | Foreground stacking on the body-mounted Settings preview wrapper. The preview remains pointer-transparent | Existing priority events and teardown. Reverse the wrapper hunk in 9177217 |
| src/explorer/loading-visuals/cloudy.mjs, mountCloudy, paint, update | Invoke the same Monochrome canvas at stage 0 and in reduced motion. Keep 150/350/600 ms staging and genuine renderer-failure fallback | Existing renderer, palettes and observer. Browser glyph pixels, other appearance regressions and teardown. Reverse 9177217 |
| extension/loading-preferences.mjs, normalization and controller | Use 0.25× for missing/invalid Retro. Keep stored valid speeds and Fade semantics. Confirm readback under the existing lock and publish current values to the Settings section | Existing storage schema, key and consumer. Durations and selected raw speeds verified. Reverse b2d96aa with the section mount |
| extension/loading-preview-settings.mjs, mountLoadingPreviewSettings | Draft only the approved animation fields. Replay correct style on a decoded image, cancel stale jobs, and save only edits. Storage failure retains the draft for explicit retry | Original reveal, loader, observers and writer. Measured timing, write/retry and reopen. Reverse 7f261ec then b2d96aa |
| extension/app.mjs, loadingVisualControls, bindLoadingVisualControls, renderSettings | Add independent Gallery and History Save using original revision check. Confirm mode and uploaded media bytes, invalidate affected cache and refresh local preview | Existing CURRENT API and local media validation. Mode readback exercised. Full picker conflict/failure matrix remains open. Reverse related hunks in 7f261ec then b2d96aa |
| extension/visual-feedback-settings.mjs, mountVisualFeedbackSettings | Add grouped explicit Save. Read durable fields and route draft options to the original sample. Production reads the committed record | Existing local writer, normalization, lock and subscriptions. Two windows saved independent fields and read the combined result. Reverse b2d96aa |
| src/screenshot/rules.mjs, capturePlan | Use validated committed target for the generated claim and avoid Automatic decoration for explicit selection | Existing writer, rule schema, binding and capture pipeline. Restore only the two routing files from 345ff76 |
| src/screenshot/capture.mjs, start | Invoke Automatic for a generated match only while no explicit selection is committed | Existing source capture, discovery and admission. Reproduced zero cloud calls for Local. Restore only the two routing files from 345ff76 |
| extension/background.mjs, resumeInitialization and onboarding wiring | Use existing no-op preparation presentation default and remove the ready success notification. Keep menu acknowledgement, setup, alarms, paused errors and result state | Existing onboarding and worker code. Current OAuth/onboarding regressions exercised. Native installed setup remained blocked. Reverse the two presentation hunks in 0900301 |
| extension/app.mjs, screenshot-result listener | Extend existing clean confirmed-result guard so the extra Local or fully confirmed mixed completion line disappears. Continue transient progress, errors and partial/failed result feedback | Original capture, History and Downloads boundary and save Success. Packaged baseline/candidate output verified. Reverse the one condition in 0900301 |
| src/queue/store.mjs, websiteHostname, matchesHistory, page | Search one case-insensitive substring in the displayed filename or Host and Source URL hostnames. Keep pagination, cancellation, raw archive and chronological scan | Fixture checks older entries, extensions, website fragments, malformed URLs and excluded metadata. Reverse with the queue-page label hunk from 0900301 |
| extension/queue-page.mjs, mountHistoryV2 | Label the existing input Filename or website. Pass the existing committed reveal preference to the History cards, which previously received no preference and used renderer defaults | Existing card/pagination logic, app preference reader and decoded History consumer. Reverse the label from 0900301 and the two forwarding lines from 1c4736a independently |
| package.json, package-lock.json, extension/manifest.json and src/build-info.mjs | Align public, build and manifest metadata without dependency graph changes. Add the opt-in journey script | ZIP comparison and retained protected keys. Reverse the version fields together from 165a659 and the command separately from f83f4a1 |
| tests/alpha1-build.test.mjs, tests/redown-loading.test.mjs and tests/queue-history-v2.test.mjs | Change only expectations tied to approved version, Retro defaults and search scope. Keep rejection and negative checks, adding coverage for replacement behavior | Reverse each test hunk with its runtime. Original historical assertions remain intact |
| tests/screenshot.test.mjs | Add a command/bytes regression and an explicit four-provider location matrix with fallback and in-flight selection | Existing production transports and disposable adapters. Remove only the two new test cases with a deliberate routing rollback |
| scripts/test-alpha1-onyx-browser.mjs, scripts/test-redown-loading-browser.mjs and tests/fixtures/screenshot-ui-journey.mjs | Expand existing packaged runner for the original selector, bytes, first pixels, reveal, Settings and provider layout. Stabilize clock setup | Synthetic profile. Reverse altered test hunks or restore original scripts and remove the added fixture |
| scripts/qualify-1.0.4.mjs | Run existing fixture and packaged checks with typed verdicts, per-case commands, logs, timing and bounded repetitions | Node and Playwright already in use. Remove runner and corresponding package script together |
| 1.0.4 reports, inventories, evidence and checksums | Record evidence, coverage, decisions and rollback. Evidence files are indexed in qualification.json | Reports can be reverted independently. There were no production file deletions |

## Preserved behavior and recorded gaps

The screenshot page and screenshot capture background, all provider auth and Basic adapters, native menu machinery, Chrome command identities, Worker source and generated digest, media player, approvals and account checks are byte-identical except for the specifically listed presentation boundaries. The existing screenshot card caption can still describe the saved rule target after the explicit selector overrides its output. The selector and card intentionally continue to represent their original data.

Two full-suite source-evidence assertions fail at both revisions. Three older browser harnesses stop at matching baseline/candidate bootstrap gates, including the History URL harness. The older standalone Cloudflare OAuth script imports the same retired export on both revisions. Current OAuth, onboarding and Basic contract fixtures complete without using that old entry point. The failed runs and retests are retained in the qualification record. The expanded Shelf test first exposed the History preference forwarding gap in source. Rerunning also exposed a fixture issue after reload because the provider test data was in memory. The fixture now replenishes the original test bytes and exact object after reopen.

The Settings audit identifies all traced controls and their exercised subset. Many preferences retain source/focused-fixture evidence with an individual change/readback/reopen or platform path still open. Physical installation, live authorization, original Worker readiness with real account state, native gestures and actual provider objects are mandatory owner gates. [Qualification](qualification.json) [Settings audit](SETTINGS_AUDIT.md)

## Owner checks on Windows

1. Verify the ZIP using certutil -hashfile ReDown-1.0.4-Chrome-3.35.4.zip SHA256. Extract to a new folder. Open chrome://extensions in a disposable profile, enable Developer mode, and use Load unpacked on the directory containing manifest.json. Confirm the ID and product version above.
2. In a second disposable profile, load 1.0.1 and save a non-default finish, 1× Retro speed and an explicit screenshot destination. Keep several History records. Replace the unpacked files with the candidate and reload the extension. Verify the version, saved choices, disabled rules and receipts.
3. Use both existing native screenshot shortcuts on a normal page. With a matching generated rule, choose Local in the original selector. Confirm actual PNG files and Downloads receipts. Repeat for General Cloud and ReDown folder on each Basic provider and an alternate Cloudflare bucket/prefix. Verify exact provider readback and receipt, including mixed and fallback scenarios, recovery and an in-flight selection.
4. Independently test Google Drive, Dropbox, OneDrive and Cloudflare. Connect, confirm authorization, use native right-click Save and read back the file. Logout, confirm status, reconnect and verify a new file. Include cancel, expiry, delayed result, Shelf reopen, browser restart, MV3 worker suspension and healthy-provider isolation. For Cloudflare include first authorized save with Welcome untouched, true Worker/menu ACK, setup-paused notification and real Success. Keep the fictional fixture and real test evidence distinct.
5. Reopen with saved themes. Verify animation Save and discard, actual next decoded images, reduced motion, visual cleanup, History filenames/site search, and normal restored paging when search clears.

The owner makes the release decision after reviewing evidence from physical Windows and authorized live providers.
