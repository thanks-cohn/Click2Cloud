# Controlled qualification and regression report

The archive was built from clean runtime commit `b7d47657b22ce29fd0425d17ce403d9e69717903`, extracted into a separate test path and compared byte-for-byte with the build output. Linux x86_64, Node 24.22.1, Google Chrome for Testing 158.0.8127.88 on X11 for native inputs, Chromium 156.0.8078.79 for most packaged web fixtures, local Workerd and R2. Provider credentials and test files were synthetic. The [evidence manifest](EVIDENCE_MANIFEST.json) distinguishes each proof layer.

| ID | Scenario and result |
| --- | --- |
| NATIVE | **PASS**. Fresh, actual installed Chrome, browser OAuth flow against isolated HTTPS provider endpoints, private default route is actionable while Worker deploy is held, Shelf tab destroyed with untouched Welcome, OS-rendered native input. Original operation produced one 41-byte object, independent R2 SHA-256 and one publication. |
| RESTART / EARLY / UPGRADE | **PASS**. Same native gesture continues after Chrome restart and yields the same original ID. A separate run destroyed the Shelf while R2 discovery was held, before default assignment. A real in-place upgrade preserved the 55df128 profile's normal OAuth grant, exact private pending default and all mode choices, reused the one interrupted deployment and saved on the first click. |
| LOST-PROBE / CONCURRENCY | **PASS**. Installed first click proceeded after a dropped response to a completed probe and read-only inspection, with one probe write. Packaged callbacks exercised Welcome, alarm and two distinct saves during held setup, both with cancellation isolation and with two independent successful publications. |
| MODES | **PASS**. Installed native Linux Simple, Narrow and Depth started from separate profiles without earlier mode saves or Worker readiness. One verified object per exact target. A separate 116-target replay verified all established local names/paths/bytes. |
| AUTH-LEDGER / CONTINUITY | **PASS**. Isolated CURRENT tests cover failed scheduling after durable admission, exact same-key resume, candidate-era missing pointer/retained approval, removed destination preservation, stale session and setup ID, transient retry, expiry recovery, cancellation and postdispatch read-only reconciliation. |
| WELCOME / RECOVERY | **PASS**. Fifteen packaged browser and local provider cases cover X, Skip, Start Saving, Escape, duplicate triggers, cold first save, untouched/absent Welcome, existing private bucket, public rejection, inactive R2, temporary R2/Worker capability outage, lost probe and virgin Workers subdomain. One saved file, one verified History item and one badge increment per eligible case. |
| SOURCE | **PASS**. Matched production source/Workerd run for donor, recipient and repair. Incomplete 206 returned `SOURCE_PARTIAL_CONTENT` with zero published bytes, complete 206 verified 1,942 bytes, ordinary 200 and 100 MiB stream matched independent SHA-256. Unknown historical capability is gated in the focused transport control. |
| BASIC | **PASS** at the packaged callback and provider fixture layer. Separate and mixed providers across modes, 60 gestures with 54 independently verified and six expected source denials, closed Shelf and browser restart controls. Actual live provider receipt provenance is prior owner evidence. |
| MEDIA | **PASS** at the packaged Chromium layer. Fourteen native decoding cases in both Explorer and History with exact bytes, negative and cleanup controls and concurrent save. |
| PHYSICAL | **OPEN**. Physical Windows native action and authorized live Cloudflare/Basics have not been run for this package. The original Windows incident receipt and precise field cause remain unavailable. |

The matched native comparison recorded one actual gesture and one publication on both pinned references in the uninterrupted provider-release case. Each failed the assertion that the original login response returns while Worker deployment is held. This is a direct baseline distinction. Source paths further distinguish the missing Welcome request and pending-default API binding. The matched Welcome trigger control observed one initialize request on the donor and zero on the recipient. The donor fixture later stopped at the recipient-only History V2 import, after the trigger and saved-object assertions had run. The repair's separate full Welcome suite verifies its canonical History and badge. [Donor Welcome control](receipts/welcome-donor.json) · [Recipient Welcome control](receipts/welcome-recipient.json).

The isolated full suite passed **909/909**, the focused suite **766/766**, the continuity suite **7/7**, the Right2Cloud module **50/50**, and the API contract check verified 78 methods and three shortcut commands. [Test counts](receipts/unit-and-contract-summary.json).

## Reproduction commands

From the repair branch and an extracted archive:

```sh
npm test
npm run test:focused
node --test tests/cloudflare-continuity.test.mjs
node --test right2cloud-module/tests/module.test.mjs
npm run check:api-docs
export C2C_BOOT_PACKAGED=1 C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGE_ROOT=/path/to/click2cloud
C2C_RECONSTRUCTION_CASES=x,skip,start,escape,concurrent,concurrent-distinct,cold-save,open,absent,existing,lost-probe,virgin-subdomain,public,activation,recovery,r2-recovery node scripts/test-boot-login-browser.mjs
C2C_RECONSTRUCTION_CASES=playback-simple,playback-nested,playback-depth node scripts/test-boot-login-browser.mjs
C2C_BURST_COUNT=10 C2C_RECONSTRUCTION_CASES=burst-google,burst-onedrive,burst-dropbox,burst-mixed-simple,burst-mixed-nested,burst-mixed-depth node scripts/test-boot-login-browser.mjs
C2C_REPLAY_BUILD=/path/to/click2cloud C2C_REPLAY_LARGE=1 node scripts/replay-reconstruction-media.mjs
C2C_REPLAY_BUILD=/path/to/click2cloud C2C_ESTABLISHED_116=1 node scripts/replay-reconstruction-media.mjs
```

Set `C2C_BOOT_EVIDENCE` to a disposable path before running the browser commands. For actual installed Linux runs use `C2C_RIGHT_CLICK_PACKAGE_ROOT`, `C2C_CHROME_EXECUTABLE`, `C2C_RIGHT_CLICK_EVIDENCE` and `REDOWN_NATIVE_INPUT=1`. Run `node scripts/test-right-click-readiness-browser.mjs` with no mode for independent Simple/Narrow/Depth. Set `REDOWN_RIGHT_CLICK_MODE=virgin` for the combined flow and add one of `REDOWN_VIRGIN_RESTART=1`, `REDOWN_VIRGIN_EARLY_CLOSE=1`, `REDOWN_VIRGIN_LOST_PROBE=1` or `REDOWN_VIRGIN_UPGRADE_FROM=/path/to/55df128/click2cloud` for its corresponding controlled case.

## Broad-suite triage

Product, release and image-gallery browser runners retain their inherited Remotes heading timeouts on the baseline and current build. The targeted installed and packaged tests reach actual product functionality independently and preserve the original assertions. The broad Basic reliability runner times out during its measurement in both versions, and the interactive gate and isolated/mixed transfer controls exercise the protected behavior. Screenshot fixture controls use headed Chrome. Initial headless/no-display and missing Python Xlib attempts are recorded as runner prerequisites. Both headed screenshot runs completed three earlier controls and made four fixture uploads, then stopped at the same History Go to selector. [Matched broad-runner triage](receipts/broad-triage.json).

An initial full run correctly flagged the stale CURRENT source map. The map was updated with the new behavior and source digests, retaining all immutable snapshots. A later concurrent full/focused attempt collided on the same Recorder export filename and raised EOFError. The isolated rerun is recorded separately. An early concurrent-cancellation test expected a single total History row. The product records the cancelled operation and one verified outcome. The corrected fixture checks one verified item and one badge increment while also requiring the cancelled receipt and zero publication for the cancelled source.
