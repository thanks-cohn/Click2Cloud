# Graft experiment ledger

## Baseline

- Runtime: `7e9acc937cee91850c6c88486b01ec0767e5b517` (1.0.4).
- Owner observations: Google Drive folder stuck Preparing; remote screenshot authorization failures followed by unexpected Local saves. OneDrive folder works. Cloudflare explicit selector also reported ineffective; distinct issue.

## Increment 01 — Borrow freshly verified authorization

| Commit | Change |
| --- | --- |
| [8850aff](https://github.com/thanks-cohn/Click2Cloud/commit/8850aff9dcd5d3dee93d5fa79e4621bc6a37e3fc) | Existing Google recent-login grant can be borrowed without consuming pending-save continuation. |
| [7344d2b](https://github.com/thanks-cohn/Click2Cloud/commit/7344d2b070ab21e4e460f2674d952bac48903d06) | Host prepares folder using borrowed grant, rather than immediately requesting authorization again. Runtime milestone. |
| [42fd0e7](https://github.com/thanks-cohn/Click2Cloud/commit/42fd0e726099c86df7da2d7b63cf4c27eb86c195) | Focused auth tests added, not executed here. |
| [a6833a1](https://github.com/thanks-cohn/Click2Cloud/commit/a6833a1eef9b2c5c19ba6fa3a02115116fdbf8dc) | Experiment rationale and verification plan. |
| [661c690](https://github.com/thanks-cohn/Click2Cloud/commit/661c690d5675d257e9ae0bc247bf51bdd477dc99) | Documentation-only branch tip before owner's reported build. |

**Owner field report (December 3):** Build completed; screenshot saving works again, and unexpected Local rerouting was not observed. Delivery into ReDown folder still believed not to work. Exact installed commit and remote parent/bytes were not independently verified.

**Conclusion:** provisional recovery of remote saving, associated with the same-grant experiment. Causation and sustained authorization are not proved. No routing code changed, so the Local rerouting mechanism has not been removed. Folder creation/reuse remains unresolved. Preserve this runtime milestone as a rollback anchor.

## Increment 02 — Exact-ID folder verification (candidate)

Historical reference: REDOWN commit [723a0ac](https://github.com/thanks-cohn/REDOWN/commit/723a0acddbe91e8656ee24b0d8a0168a486b8084), November 1. Original creates with `fields=id`, then verifies exact folder ID. Current implementation previously required full create-response metadata and a subsequent listing match.

Changes in this commit: Google-only create acknowledges the reserved ID, and existing preparation invokes direct metadata lookup of known/reserved ID; if listing cannot confirm root membership, verify against root ID. Preserve current lowercase name, app ownership marker, writable check, account fencing, reservation and ambiguity safeguards. Preserve all other providers, auth behavior from Increment 01, and routing. Added fixture tests for delayed listing/reuse and moved-folder rejection.

Limitations: direct lookup still requires valid app-specific access; cannot assume older app-created folders are visible under a different OAuth identity. Root lookup may fail under restricted consent; fail safely, not adopt unverified folders. Existing discovery with no saved ID still uses name search. Actual reason for Preparing is not yet established. Tests added, not executed in this environment; live folder creation/reuse not yet verified.

Acceptance: build and run focused tests, connect once, verify actual folder and ID, inspect readiness, confirm actual parent and file bytes, reload/reconnect without duplicate folder. Use a disposable profile for reinstall tests. If unsuccessful, record exact folder-stage failure and API status without credentials. No automatic Remote-to-Local fallback change in this increment; that is a separate mandatory routing experiment.

### Increment 02 — Owner field result: REGRESSION (December 3, 2026)

Owner report (spelling corrected; error wording approximate): “We got a relapse of the previous behavior. It said the same error message, something about preparing in Remotes, then it downloaded locally. So we regressed.”

Tested candidate: `4489040a32285cc4ef7222401f3950ee46a7e9a3` (as instructed; installed runtime SHA not independently verified). The previously reported remote-saving recovery was not reproduced in this trial. Folder readiness and successful folder delivery remain unverified. Unexpected Local fallback reappeared after the preparation-related error.

**Disposition:** Increment 02 failed the owner field acceptance gate. Do not promote it or label it a successful repair. The Increment 01 runtime milestone `7344d2b070ab21e4e460f2674d952bac48903d06` and tested pre-Increment-02 branch state `bd071b3168c5444637e27ca8e096cae320f07b15` remain rollback references, with only provisional field success. Before further changes, compare those revisions under equivalent profile/account conditions and collect exact error codes, folder preparation stage, provider authorization state and resolved output. The observation does not yet establish that direct-ID verification caused the relapse; no routing code was changed. Owner's binding policy remains no automatic Remote-to-Local fallback; only safe same-provider/account ReDown Folder to General Cloud fallback. This policy has not yet been implemented in the runtime.

## Increment 03 — Fixed ten-digit name collision isolation (candidate)

Owner requested a ten-digit nonsense name to test whether existing REDOWN/redown folders interfere with creation. Test name: `7319462850` (fixed for this experiment, not randomized per install or save). Restore the three runtime/test files modified by Increment 02 to their Increment 01 versions, then change only the Google Drive folder name in discovery, creation and verification. Retain Increment 01 authorization graft; keep all other providers and screenshot routing unchanged. Preserve the failed Increment 02 and field report in Git history. Update the Google fixture and add a test proving an old differently named folder is left untouched.

Use a new disposable Chrome profile with the same Google account and same extension identity; otherwise cached folder readiness, prior reserved IDs and prior connections can confound the test. Do not erase, rename or delete existing remote folders. Compare against Increment 01 under equivalent profile/account conditions. The UI still calls the logical destination ReDown Folder. Verify actual folder `7319462850` in Drive, readiness, and screenshot file parent; absence of an unexpected Local save alone is not success. If successful, a name/discovery collision is plausible but not independently proven; if unsuccessful, investigate the exact stage and HTTP result. No permanent rename or migration policy has been selected. Tests added but not executed here; no live acceptance claimed. No automatic Remote-to-Local change yet.

### Increment 03 — Owner field result: unsuccessful (December 3, 2026)

Owner report: “Connect the selected provider in Remotes” appeared again; subsequent screenshots downloaded locally. Owner believes the ten-digit folder was not created, but remote folder absence has not been independently verified. Candidate `ba8cb6ff675de1d34f20311dec63eb6df8d4a18d`; actual installed commit/profile not independently verified.

The exact message maps to `AUTH_REQUIRED` in extension/screenshot-page.mjs. It is not evidence of a folder name collision. Current official Google Drive REST v3 documentation still supports files.create, files.generateIds for folders, files.get, and drive.file authorization. No relevant removal was found in release notes as of December 3. References: https://developers.google.com/workspace/drive/api/guides/folder ; https://developers.google.com/workspace/drive/api/reference/rest/v3/files/create ; https://developers.google.com/workspace/drive/api/reference/rest/v3/files/generateIds ; https://developers.google.com/workspace/drive/api/guides/api-specific-auth ; https://developers.google.com/workspace/drive/release-notes .

**Disposition:** Increment 03 failed physical acceptance. A name collision is now a weaker hypothesis, not conclusively eliminated because folder preparation dispatch and API responses were not observed. Preserve all commits. Next diagnostic experiment should isolate production authorization, discovery, reserved ID, creation HTTP outcome, verification and readiness persistence, including a failure before dispatch. Capture sanitized stage codes, timing and HTTP status, never bearer tokens or credential material. No further speculative folder-name or algorithm changes until evidence identifies the failing stage. No automatic Remote-to-Local routing remains a binding owner requirement, not yet implemented.

### Increment 03 — Supplemental RAW receipt evidence (December 3, 2026)

New owner-supplied screenshot diagnostic snapshot contains two receipts, with all eight manifest-listed SHA-256 checksums verified. At 17:02:23–24 Central, Alt+Q captured a 69,018-byte PNG (capture stage 90.2 ms), resolved Automatic to Google Drive, and recorded requested and effective destination as ReDown Folder with a nonempty folder ID. Delivery was blocked at authorization with AUTH_REQUIRED after 149.7 ms; no provider acknowledgement, HTTP status, bytes uploaded or verification result was recorded. No matching explicit rule IDs were recorded; configuration version was 0. Earlier receipts had effective General Cloud with REDOWN_FOLDER_PENDING. This is evidence that the later screenshot planner had a persisted/recognized folder-ready binding; it does not independently establish that the folder currently exists, that it is the experimental ten-digit folder, that a new folder was created during this experiment, or that the installed revision was the intended one.

The other receipt failed at tab observation with TAB_URL_UNAVAILABLE before image capture. It is a separate failure. The archive contains no Basic attempts or rich events and does not independently document the later Local save or the folder creation transaction. Raw account identifiers, folder IDs and page URLs intentionally omitted from this repository note.

**Updated conclusion:** folder binding is no longer the demonstrated immediate blocker for this specific screenshot. Prioritize authorization continuity and obtain the exact Google token/probe failure and folder preparation evidence before changing folder creation again. No promotion or runtime change.

## Increment 04 — Remove automatic screenshot-to-Local rerouting (candidate)

Historical clarification: Click2Cloud repository created November 3, 2026 at 12:16:56 UTC, with no November 1 commits returned on default branch. Original REDOWN remains the plausible origin of the November 1 folder; actual folder provenance not independently established. Owner clarifies 3.34.9 and later builds were not proven to create Google Drive folders. Do not conflate historical authorization success with folder creation.

**Changes:** Two distinct implicit Local paths removed: (1) Automatic resolver returned Local when no eligible provider existed; (2) admission replaced a plan whose remote bindings were all unavailable with Local. Automatic now returns an explicit unavailable code when no remote provider is eligible, and admission retains intended remote targets and reports failure instead of substituting Local. Explicit Local default, website-rule and one-off destinations remain supported; intentional mixed Local/Remote outputs remain independent. Existing first-eligible remote selection and same-provider/account ReDown Folder to General Cloud fallback unchanged. Removed obsolete fallback helper; added customer-facing unavailable message and revised/added targeted tests. Prior folder-name experiment remains unchanged; no authorization or folder algorithm modification here.

**Progress:** two known implicit Local branches removed at source. Regression tests now specify no download after all remote bindings are lost and after Automatic authorization loss, preservation of explicitly selected Local and mixed outputs, and preservation of folder-to-root fallback.

**Results:** source changes and tests authored; no test execution or physical acceptance claimed. No regression observed in this increment yet because it has not been run. Previous Increment 03 failed field acceptance; this change does not resolve its authorization or folder shortcomings.

**Drawbacks and deliberate behavior change:** virgin users with no eligible provider and no explicit Local selection will receive a destination-unavailable error, not an automatic download. A remote-only operation with no binding fails before image capture, so there is no captured original to retry. Existing automatic first-eligible remote selection between distinct attempts remains unchanged; broader routing policy audit still pending. Other caller/test assumptions may require correction following regression testing.

**Conclusion:** this is a narrow, reversible candidate addressing destination integrity, not evidence that authorization or folder creation has been repaired. Run focused screenshot tests and full regression suite; owner verify repeated Alt+Q after remote authorization failure, explicit Local, and authorized same-provider folder-to-root fallback before acceptance.

## Increment 05 — November 1 Google Drive folder transaction graft (candidate)

Source: original REDOWN [723a0ac](https://github.com/thanks-cohn/REDOWN/commit/723a0acddbe91e8656ee24b0d8a0168a486b8084), `extension/google-drive-api.mjs` functions auth, lookup, folderValid, connectInner. Original discovers by app-owned metadata, reads a known or reserved ID, reserves before creation, creates with fields=id, reconciles 409 and verifies by ID before reporting connection. Current system already has a durable account-bound reservation and folder adapter; reuse them rather than importing old credentials, transport, storage schema or upload code.

Changes: restore standard lowercase redown after failed numeric-name isolation; adapt original ownership-filtered discovery (current appProperties marker), direct known/reserved-ID lookup, create acknowledgement by ID and verified readback, including 409 reconciliation. Retain ambiguity guard for multiple owned candidates, current writable check and root verification. Explicit Google Connect now forces folder preparation with the existing freshly verified grant when available and awaits its bounded outcome in the API response; connection status and pending native saves remain independent. Store sanitized stage, failure code and HTTP status where available; expose them through existing provider destination API and connect feedback. No new cache, scope, OAuth registration, UI layout or storage schema replacement. Increment 04 no-Local fallback changes and non-Google behavior preserved.

Progress: source adaptation and fixture coverage authored. No regression or success claim until tests and live verification. Drawbacks: Google Connect response can take longer; folder preparation has its existing 12-second network deadline (storage operations are not independently bounded). An unowned or inaccessible old folder cannot be silently adopted; a new app-owned folder may share its display name. If multiple owned folders exist, stop rather than guess. Reinstall test must use same app identity/account and independent folder verification; previous test-name folder is left untouched. Direct root verification may be limited by provider access; failure must remain explicit. Prior auth failures may still prevent all folder requests. Full tests not executed here: local GitHub clone failed DNS resolution. Owner acceptance: new disposable Chrome profile, same account, connect once, inspect feedback and actual Drive folder, record screenshot and native save parent, verify same folder ID reused after reconnect/reinstall, no unexpected Local downloads. If failure, record stage/code/HTTP; do not assume cause.

Conclusion pending field verification. This is a faithful adaptation of the original transaction's useful mechanics, not proof that the historical folder implementation is independently portable or that authorization continuity is resolved.

### Increment 05 — Owner screenshot evidence: conflicting provider and screenshot status (December 3, 2026)

The owner supplied a screenshot showing Google Drive marked Connected while the screenshot feedback reads: “No connected remote screenshot destination. Connect a provider in Remotes or explicitly select Local in Screenshots.” OneDrive and Dropbox are shown not connected. This maps to SCREENSHOT_AUTOMATIC_DESTINATION_UNAVAILABLE introduced in Increment 04. No Local download is evidenced in this screenshot; the message shows the new explicit failure path. Installed runtime revision, folder transaction result, actual token validity and file delivery have not been independently verified. Owner explicitly instructs ignoring unrelated draft text in the screenshot; no change to Local policy requested.

Source finding at 70f8aae: src/basic/lib/auth.js basicScreenshotConnection excludes records when the in-memory screenshotReason is one of screenshotUnavailable; screenshotAuthorization stores these codes after a failed authorization; status and successful connect can clear them, while snapshot can reuse a recent checked result. The visible card can therefore report Connected while the screenshot resolver sees no eligible remote. This is a plausible explanation consistent with previous AUTH_REQUIRED receipts, not proof of the exact runtime flag or cause of token acquisition failure. Need correlate actual stored connection, live authorization result, cached status, screenshotReason and preparation outcome for the same account/session. No evidence yet that Increment 05 created or failed to create a folder. No new regression attributed conclusively to Increment 05. Progress: routing failure is visible rather than concealed by automatic Local substitution. No runtime changes in this evidence-only commit.

### Increment 05 — Supplemental RAW chronology (December 3, 2026)

Owner archive c303f7ff: five screenshot receipts, eight manifest hashes independently checked and matching. At 17:14:15.880 Central, TAB_URL_UNAVAILABLE before capture. At 17:14:18.743, Automatic resolved Google Drive with requested/effective ReDown Folder and a nonempty folder ID, captured 75,319 bytes, then AUTH_REQUIRED at 17:14:19.093 (authorization stage 107.3 ms); no upload acknowledgement or HTTP status. At 17:14:20.820, 17:14:25.302, and 17:15:25.478, subsequent commands failed with SCREENSHOT_AUTOMATIC_DESTINATION_UNAVAILABLE before PNG capture or output binding, in 9, 5 and 5 ms. No confirmed delivery or Local output recorded; Local downloads are excluded from remote receipt recording, so archive alone cannot establish their absence. Owner screenshots show provider card Connected despite the unavailable message. Basic attempts and rich events empty; no folder-creation transaction, token acquisition detail, or runtime flag recorded. Archive completeness applies to retained records only, not all real-world events.

Conclusion: this time-ordered evidence strongly supports the screenshotReason eligibility hypothesis from the prior source inspection. Initial AUTH_REQUIRED precedes persistent pre-capture exclusion. Exact flag, underlying Google token/probe failure and actual folder existence/name remain unverified. Folder creation acceptance remains open; screenshot delivery failed field acceptance. Progress: explicit destination failure recorded rather than a rewritten Local plan. Drawbacks: no image to retry in pre-admission failures; cached provider status can contradict screenshot eligibility. No newly established regression attributable to the folder graft itself. Next narrow investigation: noninteractive Google authorization versus status caching and screenshot eligibility, with sanitized stage-specific evidence, real authorization and account fencing preserved. No runtime or Local policy changes in this commit.

## Increment 06 — Historical authorization continuity: fresh grant reuse (candidate)

Source: [November 1 REDOWN, google-drive-api.mjs](https://github.com/thanks-cohn/REDOWN/blob/723a0acddbe91e8656ee24b0d8a0168a486b8084/extension/google-drive-api.mjs#L12-L61), upload at lines 74–100. Original page client obtained a Chrome token, held it in page memory, verified account via about, prepared folder, and used that same token for upload. Its HTTP wrapper evicted a token after actual 401. Current worker obtains a verified token during interactive Connect, persists identity/scopes (not Google token), retains an existing five-second continuation, but screenshotAuthorization normally asks Chrome for another noninteractive token. Same drive.file scope and account probe; different lifecycle and OAuth application identity. Actual cause of current AUTH_REQUIRED is still unproven. Original source cannot establish perpetual authorization, worker restart behavior, or live November 1 folder provenance.

Change: Google screenshot authorization may borrow the already existing recent-login grant, only when unexpired, epoch-current, account-matched, scope-valid, with a connected persisted record and no active login. It still makes a live Drive account probe; actual 401 clears matching recent grant and follows existing token eviction and one passive retry. No new token store, TTL extension, popup, keepalive, permission, or bypass of account checks. Existing native continuation is not consumed. Other providers and normal authorization callers unchanged. Previous screenshot exclusion behavior deliberately unchanged to isolate this experiment. Tests authored for fresh grant despite passive Chrome failure, live probe, continuation, logout, expiry and identity mismatch.

Progress: adapts a narrow, demonstrable mechanism of the November 1 code instead of rewriting the worker. Results: candidate only; no tests executed here, no live verification. Drawbacks: only applies inside preexisting five-second eligibility window, which can elapse during folder preparation or before the first screenshot; concurrent existing authorization flights may use ordinary path; worker restart loses the in-memory continuation; no claim of durable login recovery. Existing screenshotReason exclusion remains a separate issue. Folder creation and routing untouched. No new regressions observed because execution pending; prior failures remain recorded.

Acceptance: immediately after Connect run Alt+Q, verify cloud file and actual parent; repeat after more than five seconds, after idle and worker restart, and after explicit logout. Export receipts for each. If only immediate screenshot works, this supports a token reacquisition failure but does not establish root cause or a final fix. If neither works, collect actual authorization stages. Do not promote based on fixture-only or one immediate success. Every commit is a knowledge trail.

### Increment 06 — Owner field success (December 3, 2026)

Owner reports successful screenshot delivery into the Google Drive ReDown folder using the Experiment 06 candidate (65356b6). Owner observed the folder creation timestamp of approximately 17:14 Central on December 3, roughly twelve minutes before the successful save, and confirmed that the newly saved file has the current timestamp and is inside the folder.

This timing is consistent with the Experiment 05 RAW receipts: at 17:14:18.743, the screenshot planner had a nonempty ReDown folder ID, but delivery failed with AUTH_REQUIRED. The combined evidence supports the interpretation that folder preparation may already have succeeded during Experiment 05, and the Experiment 06 fresh-grant reuse enabled subsequent delivery. It does not prove which revision created the folder, whether the folder ID matches the earlier receipt, or whether fresh-grant reuse rather than another environmental difference caused the successful save. Exact installed revision, live provider metadata, parent ID, bytes and elapsed time since Connect have not been independently verified.

**Result:** owner-confirmed field success for Google Drive folder delivery; provisional milestone. **Progress:** actual delivery into the intended folder, not merely a readiness indication. **Regression:** none newly reported for this successful save; no broad regression clearance. **Shortcomings:** long-term authorization, repeated saves after the existing five-second continuation expires, worker restart, reinstall reuse and persistent eligibility recovery remain unqualified. Preserve this runtime revision as a rollback reference; do not rewrite the successful path.

**Next owner priority:** all three Basic provider Connect buttons (Google Drive, Dropbox, OneDrive) sometimes require two clicks before the authorization window works. Investigate the first-click path from the actual provider card event through runtime messaging, login-flight handling and Chrome-owned authorization window creation. Require one deliberate Connect click to initiate authorization when consent is needed; preserve browser consent, explicit logout, cancellation, retry and provider isolation. Do not add a second automatic interactive popup or bypass browser user-gesture rules. Distinguish first-click failure from a legitimately completed silent authorization (no popup required). Treat this as a separate reversible experiment, with an audit and regression coverage for the newly successful folder delivery. No runtime changes in this evidence-only commit.

### Screenshot logic baseline (documentation only)

Pinned the source-derived [Screenshot Routing and Logic Baseline](screenshot-routing-baseline.md) to successful runtime 65356b6, including stable row IDs for selection, rules, configuration, provider eligibility, fallback, authorization, delivery, recovery, records and qualification. Progress: explicit comparison reference for later grafts. No runtime change, no new regression or test execution. Known gaps and observed versus unverified behavior marked. Experiment 07 single-click Connect is still pending implementation.

### Customer-intent contract (documentation only)

Owner establishes intuitive explicit destination selection and no surprise overrides as design requirements for customer usability and Codex scripting journeys. Added principle to thissucks.md and a separate proposed policy table to screenshot-routing-policy.md. Baseline R04/R06/R10, A08/A09, C07 and L04/L05/L13 are comparison points; exact independently configured rule precedence remains to be decided. No runtime change, no test execution, no new regression assessment. Preserve Experiment 06 and treat single-click Connect as the next separate runtime experiment.

### Legacy default authority audit (documentation only)

Owner separates global sticky first-connected default from Cloudflare-specific redown/screenshots/ and requests controlled retirement of old generated rule authority, new GUI projection. Added legacy-default-authority-audit.md and refined screenshot-routing-policy.md. Affected baseline rows C01–C14, R01–R13, A01–A13, E04–E11, Q12/Q14; historical additive custom rules and unknown legacy chronology remain explicit qualification concerns. No runtime changes or tests executed.

### Deterministic screenshot default Codex handoff (documentation only)

Owner requires automatic representative card after first connected provider location is proven, sticky default changed only by deliberate selection, and Codex before/after logic, routing and truth tables plus manifest qualification. Added reasons/CODEX-deterministic-screenshot-default.md; 18 minimum truth-table scenarios, explicit race/verification qualification, compatibility and custom-rule decision boundaries. No runtime change, test execution or Codex dispatch.

### Next Codex assignment finalized (documentation only)

Owner confirms the next run on this current branch: sticky first-provider default after verified location; immediate top switch; representative card opens for advanced edits through the same authoritative writer; controlled legacy authority retirement. Expanded the assignment to 23 minimum truth-table scenarios, including editor commits/cancellation, stale writes, advanced representation and legacy restore. Preserve the prior runtime and successful Google folder delivery. No execution, tests or runtime modifications; custom-rule overlap and legacy migration remain explicit qualification boundaries.

### Experiment 07 — preserve Basic provider controls during Remotes refresh

Found a shared first-click loss mechanism: focus/startup/connection-triggered renderRemotes detaches the live provider stack, interrupting pointer sequences. Real Chromium minimal DOM reproduction with actual pointer input: modeled baseline 0/3 clicks delivered, 3 detachments; production helper candidate 3/3 delivered, 0 detachments. Both refreshed surrounding content. Narrow runtime change in extension/app.mjs and extension/replace-remotes.mjs; standalone browser reproduction script added. See [experiment-07-first-connect-click.md](experiment-07-first-connect-click.md) for before/after K01–K07, Q11 and Q12 boundaries, limitations and rollback. No auth or screenshot runtime modifications. Full repository build/suite not executed (git DNS unavailable), installed Windows and authorized live-provider acceptance pending. Do not claim final double-click repair until owner verification.

### Experiment 07 — owner field success

Owner reports double-Connect issue fixed on Windows build 0828ed1, December 3, 2026. Controlled race evidence and owner report now support provisional acceptance. Independent Codex review, full provider matrix, repeated/restart/cancellation qualification remain open. No additional runtime changes in this commit. #needs-codex-approval #no-further-issues-not-proven-yet

### Experiment 08 — Onyx Connected caption overlap

Owner screenshot revealed duplicate Connected label superimposition. Source: fixed-offset alternate reconnect action paints over independently rendered status on focus/hover. CSS-only repair: hide caption during action display, scope/anchor action to actual caption geometry in supporting Chrome, restore transfer display after focus. Chromium 144 modeled layout: 12/12 baseline duplicate labels visible; candidate 12/12 exclusive aligned status, no heading intersection, click invoked and transfer visibility restored. Packaged browser test added, not run. See [experiment-08-connected-caption.md](experiment-08-connected-caption.md). No authorization, card grid or screenshot changes. Windows/packaged qualification pending; Experiment 07 success retained.

### Owner distillation — independent Codex engineering audit

Added binding end-result-over-implementation direction to thissucks.md: preserve effective implementations by default; permit demonstrably safer replacements only with documented justification, independent verification, regression qualification and rollback evidence. No runtime modifications.

### Experiment 09 — stable provider feedback and floating top notices

Owner requests no ordinary feedback-driven card height changes and no footer/Manage Destinations movement; all ordinary notices float at top. Implemented compact Onyx status projection and reused existing detailed notice surface; relocated shared feedback stack into the top of Shelf out of layout flow. Before/after V09–V15, scope, limitations and rollback documented in [experiment-09-stable-feedback.md](experiment-09-stable-feedback.md). Packaged regression assertions added; not run here. No auth/routing/manifest changes. Windows visual and regression acceptance pending.

### Provisional screenshot active-card budget (documentation only)

Owner sets four active screenshot cards for initial release, subject to revision; preserve existing two-active-operation admission. Updated next Codex assignment and routing policy, added T24–T30, corrected baseline instruction to preserve successful Experiment 07 and later UI candidates. Explicitly distinguish card count, output count, global concurrency and time-window rate limits; no new cooldown or silent truncation. Complementary four-output/three-global-delivery limits are recommendations pending qualification, not implemented. No code, tests or Codex execution in this commit.

### Experiment 09b — owner-corrected bottom notification placement

Owner rejected top floating placement in Experiment 09. Corrected CSS only: floating bottom above existing controls, no layout displacement. Updated browser assertion and report. Modeled Chromium geometry 12/12 passed; full packaged and Windows acceptance pending. Earlier placement superseded, compact provider feedback preserved.

### Superseding active-card policy and next-assignment audit

Owner replaces global four-card cap with default three applicable active cards per stable shortcut; shared count toward both, one numeric Settings row with qualified adjustable range. Added [screenshot-active-card-logic.md](screenshot-active-card-logic.md) B01–B40 and [codex-assignment-audit.md](codex-assignment-audit.md) A01–A15; updated T01–T35 and policy, preserved previous entries as historical record. Upper range, legacy/manifest policy, default-at-cap and additive precedence remain qualification decisions. Updated current baseline instruction to Experiment 09b bottom placement; no runtime changes or tests in this commit.

### Experiment 10 — screenshot Storage Full and expandable History receipt

Owner reports full Dropbox screenshot shows uncertain instead of mascot, and Check Receipt blinks. Corrected raw plan/output identity join, preserved HTTP status, reused terminal mascot dispatcher and explicit quota wording, added local expandable receipt and separate read-only verification with bounded render-surviving feedback. Existing postcommit uncertainty fence retained; 409 alone is not quota. See [experiment-10-screenshot-storage-receipt.md](experiment-10-screenshot-storage-receipt.md) S10-01–09. Regression tests authored, not executed; actual field receipt, Windows/live and full package qualification pending. No routing/auth/adapter/budget changes.

Experiment 10 source-review follow-up: exclude Local to preserve native notice ownership, restrict mascot dispatch to latest attempt output IDs, and require recorded bytes before claiming capture. Added negative-control assertion. No test execution claimed.

### Next Codex run — mandatory comparative audit ledger (documentation only)

Owner clarified that each experiment must be independently evaluated for viability, stability and longevity; test existing implementations and justified alternatives, regression-test both, retain the better evidence-supported implementation, and document all decisions including no-change and failed/reverted candidates in a separate reasons/ledger-codex-changed.md. Added binding mandate to thissucks.md and next assignment, initialized pending ledger with inventory and completion gate, updated assignment audit A16 and preserved Experiment 10 as current candidate baseline. No runtime changes, test execution or Codex run claimed.

### Experiment 10 — owner field success

Owner reports “works!” after Experiment 10 handoff on December 3, 2026. Reference candidate dc2b6cc. General field success recorded; individual acceptance cases and full regression suite not separately proven. #needs-codex-approval #no-further-issues-not-proven-yet

### Experiment 11 — bare notification close glyphs

Owner requests no circle around the Welcome and debug-notice ×. Removed background/border/button chrome from the animated Welcome and dismissible Shelf footer/detail notice; scoped the True Remote Welcome header close similarly. Preserved hit targets and focus/dismissal behavior; Storage Full and Success artwork untouched. See [experiment-11-bare-notification-close.md](experiment-11-bare-notification-close.md). Source replacements verified; packaged/Windows tests not run. No functional changes.

### Experiment 12 — Paper-cut Welcome and restrained two-line copy (December 4, 2026)

Owner approved the paper-cut HTML mockup and requested a gently moving background on a new isolated graft. Base `4aaa1b21fabbf48252d96e1f9d601f1c959a9338` (includes owner-uploaded Welcome mascot; previous qualified evidence head `9d706a9`). Replace only Welcome-specific presentation: reproduce approved blue cardstock SVG with layered hills, paper fibers and small stars; keep the base stable while a translucent overscanned copy drifts at 28 seconds per alternating leg, with easing and transform-only movement. Preserve the existing neon frame, title, entrance choreography, mascot, dismissal/storage behavior, and reduced-motion media rule. Approved supporting copy is two paragraphs with 5px gap, 13px system font, weight 550, light single shadow; allow natural wrapping at narrow widths. Existing marble asset retained for rollback/other consumers. No auth, screenshot routing, storage recovery, Success or Storage Full changes. Source replacement and behavioral-boundary assertions passed; packaged/browser/Windows visual verification and full regression suite not executed in this environment. Mockup used the chat-uploaded PNG; production uses the owner-uploaded PNG already present at the pinned base (binary equality not established). Owner approval of mockup is not final packaged acceptance. Rollback by abandoning graft or reverting the graft commit; base branch unchanged.
