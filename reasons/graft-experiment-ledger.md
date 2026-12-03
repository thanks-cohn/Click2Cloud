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
