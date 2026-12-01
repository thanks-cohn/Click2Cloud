# Alpha Base .7+1 handoff

## Stage 1 runtime

The Basic diagnostics checkpoint is `e4fef8fe9b515ba7a8a39b3baa1754eede69d7e6` on `alpha-base-.7+1`. Its starting tree was `e7f9da05485f3961a2adf831e7cea3489b6271ac`. That tree differs from the immutable **0.3.32.7 fallback** at `b7d47657b22ce29fd0425d17ce403d9e69717903` only by the assignment document. The runtime version remains 0.3.32.7. Extension identity is `ajppphdiamdobknpamcheohmdbdbeoal`. No release was made.

The built unpacked extension ZIP is `redown-0.3.32.7-alpha-base-.7+1-stage1-e4fef8f.zip` in the Cloud workspace's shared downloads folder. Archive integrity was checked with `unzip -tq`. The built revision and digests are embedded in `src/build-info.mjs` inside the ZIP.

- ZIP SHA-256 `30f8712e989d4abf6a159634f7f305826a55fdb17f924dc6f58810ad7c2f2b4e`
- Packaged source SHA-256 `55964530e555bcf05243dd72efb684d88a349f1c374b749c1fd08fee915770ab`
- Packaged Worker digest, SHA-256 in base64url `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI`

From a directory where `Click2Cloud` does not exist, run this in Windows CMD. Open Chrome's Extensions page, enable Developer mode, and load `dist\click2cloud` as an unpacked extension in the designated test profile.

```cmd
git clone --branch alpha-base-.7+1 https://github.com/thanks-cohn/Click2Cloud.git && cd Click2Cloud && git checkout --detach e4fef8fe9b515ba7a8a39b3baa1754eede69d7e6 && npm ci && npm run build:extension
```

## Stage 1 audit

| Files | Reason |
| --- | --- |
| `src/basic/lib/coordinator.js` | Record observed lifecycle and timings under the existing attempt ID. Report authorization waiting and owner cancellation distinctly. Observe durable Queue transitions independently of optional event writes. |
| `src/basic/providers/index.js` | Attach the proof method already used by the existing adapters to each returned receipt. |
| `src/basic/lib/store.js` | Keep event writes off the verified-save ledger's write lock. Report durable worker-interruption outcomes and bound recorder backlog. Produce one transactionally consistent retained event stream for export. |
| `src/basic/lib/zip.js`, `src/basic/lib/api.js` | Keep the existing trusted ZIP entry point and 16 MiB cap. Export `events.jsonl`, `raw.json`, and retained event counts from the same stream. Surface storage/export errors through the existing Settings control. |
| `tests/basic-{core,intent,providers}.test.mjs` | Exercise optional recorder stalls, event write failures, recovery, snapshot/clear, real provider protocol fixtures and existing request bindings. Add an opt-in overhead measurement. |
| `scripts/test-basic-reliability-browser.mjs` | Update stale fixture assertions to the existing provider card state and actual .7 listener owners. Run packaged Basic credential, History, badge, continuation, and export evidence. |
| `scripts/test-right-click-readiness-browser.mjs` | Optional native pressure run records real context-menu API mutations and plan identity from the existing registrar in a disposable Chrome test profile. |
| `11.2026/workings/right-click-workings.json` | Refresh current source inventory and hashes, including stale entries reproduced on the .7 baseline. Historical signed snapshots are unchanged. |

Native registrar, compiler, menu configuration, right-click dispatch, authentication, manifest, shortcuts, existing screenshot runtime, Queue architecture and History source files have identical blobs to the .7 foundation in the Stage 1 runtime.

## Stage 1 evidence

- **Fixture PASS.** `npm test` was 907/908 on the baseline (stale current source inventory) and 913/913 on the checkpoint. The focused Basic suite was 174/174. Google Drive, OneDrive and Dropbox exercised the existing source, authorization, provider transport and verification boundaries using synthetic inputs. All three recorded verified bytes, definitive failure, authorization waiting, cancelled consent and uncertain metadata mismatch. The recorder stall left the operational receipt, count and Queue observation intact. Retention/clear, storage fault, worker-interrupted receipt, export size, and export UI error paths were checked.
- **Packaged Chromium fixture PASS.** Real Chromium IndexedDB and built modules exercised blocked-open recovery, read-only availability, authorized OneDrive receipt and original ID across restart, and local ZIP export. Provider HTTP and Chrome extension APIs in this run used controlled fixtures. [Packaged evidence](evidence/stage1-packaged-basic.json)
- **Installed headed Linux PASS for native rendering, dispatch and wake.** Chrome for Testing 143.0.7499.4 showed the REDOWN image/link menu and selected the same Cloudflare action before and after. The native route checks selected the exact Simple, Narrow and Depth targets and independently read back the exact R2 fixture bytes. The first managed Chromium attempt rejected unpacked extensions under administrator policy. A disposable test-browser install provided the headed evidence. [Baseline menu](evidence/baseline-installed-menu.json) · [Stage 1 menu](evidence/stage1-installed-menu.json) · [Baseline route proof](evidence/baseline-installed-readiness.json) · [Stage 1 route proof](evidence/stage1-installed-readiness.json)
- **Installed headed Linux native pressure PASS.** Both revisions delivered 16 real clicks to the same Narrow item. Five sequential saves produced independently verified bytes. Of ten overlapping submissions, four published and six returned the existing Worker `RESOURCE_BUSY` boundary with zero objects. Both retained menu plan SHA-256 `4421176126e56c088900f58d85bb74f91866e6349bc4526eccbe7722652a1578`. Traced create/update/remove/removeAll totals were 9/9/1/0 before and after the burst on both revisions. The first fixture incorrectly expected all ten to publish simultaneously. The retained replay holds source reads inside the fixture to exercise its actual Worker capacity of four, then asserts the outcome and bytes for each request. [Baseline pressure](evidence/baseline-installed-pressure.json) · [Stage 1 pressure](evidence/stage1-installed-pressure.json)
- **Installed headed Linux cancellation PASS.** An actual Dropbox native selection reached the existing browser authorization boundary, which returned the fixture cancellation. Chrome still rendered the same Narrow route and its next actual selection verified the authorized R2 object on both revisions. [Baseline cancellation](evidence/baseline-installed-cancellation.json) · [Stage 1 cancellation](evidence/stage1-installed-cancellation.json)
- **Physical Windows NOT_TESTED. Authorized live Google Drive, OneDrive, Dropbox and Cloudflare NOT_TESTED.** These gates require owner acceptance in the designated Windows Chrome profile and explicit, isolated provider write authorization.

Four batches of 30 comparable fixture saves alternated diagnostics off/on/on/off, ten saves per provider in each batch. Off/on/on/off elapsed time was 502/539/418/473 ms. Measured median operation times were 5.8/12.4/5.1/9.2 ms. Diagnostics on used 180 event writes and 70,252–70,311 retained JSONL bytes. Off used zero event writes and zero event bytes. All batches used 210 read-write attempt transactions and 100 synthetic provider HTTP calls. These measurements use fake IndexedDB and local fixture responses. They measure application transactions and JSON serialization size. Browser disk bytes, provider latency and statistical significance were unavailable. [Measurement data](evidence/stage1-basic-overhead.json)

### Replay

Run from the repository root with Node 22 or later. The Native Linux checks use the repository's Python X11 input fixture, XTEST, ImageMagick, Tesseract and an isolated Chrome for Testing binary. `C2C_CHROME_EXECUTABLE` must point at that browser, with `DISPLAY` set to the disposable test display. Build each revision separately to preserve the embedded build SHA.

```sh
npm ci && npm run build:extension && npm test
node --test tests/basic-{core,auth,host,intent,providers,diagnostics-export}.test.mjs
C2C_BASIC_DIAGNOSTICS_BENCHMARK=1 node --test --test-name-pattern='measure Basic diagnostic overhead' tests/basic-providers.test.mjs
node scripts/test-basic-reliability-browser.mjs
node scripts/test-native-menu-browser.mjs
REDOWN_NATIVE_INPUT=1 node scripts/test-right-click-readiness-browser.mjs
REDOWN_NATIVE_INPUT=1 REDOWN_REPEAT_NATIVE=1 REDOWN_RIGHT_CLICK_MODE=nested node scripts/test-right-click-readiness-browser.mjs
REDOWN_NATIVE_INPUT=1 REDOWN_CANCEL_NATIVE=1 REDOWN_RIGHT_CLICK_MODE=nested node scripts/test-right-click-readiness-browser.mjs
```

### Owner acceptance

In the designated Windows test profile, capture the same eligible image and link menus at the fallback and at this checkpoint. Open the same Narrow and Depth paths and verify the selected cloud target. Repeat native saves sequentially and while other saves are in progress. Check the remaining healthy routes after intentionally cancelling a provider login, after extension service worker stop/restart, and when the provider reports capacity pressure.

In each of Google Drive, OneDrive and Dropbox, authorize the original account through Remotes, save a uniquely named known-byte fixture using the native menu, compare the actual file in that account, and confirm the saved History row. Run the cancelled consent and blocked-source controls in a separate profile where needed. Use Settings → Export Other Cloud Provider Diagnostics. Compare both raw files and check the operation's provider, intended root, actual object, byte count, phase timings, and proof method. An ambiguous provider reply must stay uncertain until authoritative evidence exists. Keep any private export local unless it has been reviewed for sharing.

## Stage 2 status

**Draft only.** The branch retains the separately qualified Stage 1 runtime. The Stage 2 changes are in the execution workspace checkout at `/workspace/scratch/c2c-alpha`. The scratch patch is `work/stage2-draft.patch` and a copy is in shared downloads. Apply only against the Stage 1 runtime and review the unqualified code before using it.

The draft extends the existing Chrome capture and retry cache, routes Basic PNG bytes to the ordinary upload adapters, and adds a provider/default chooser to Screenshots. The protected native code is outside that draft. It uses first successful connection order for observed accounts and a deterministic provider order for legacy accounts that have no chronology. Retained explicit rules take precedence. An unknown Basic publication remains uncertain and is fenced from replay.

- **Draft fixture PASS.** The full suite completed 917/917 before the added standalone diagnostic fault test. The three existing Basic provider protocol fixtures received the same bytes through the screenshot transport. The rule, default, mixed-provider failure and R2 retry fixtures also passed.
- **Draft installed headed Chrome partial PASS.** Three isolated profiles used the real Remotes GUI and a fixture identity response to connect one Basic provider each. Actual Alt+Q delivered one PNG through each existing provider upload protocol. Provider-side bytes matched the recorded capture digest. All three verified History and the existing RAW screenshot export, with zero Cloudflare HTTP requests. The R2 headed test also verified Automatic Alt+Q, explicit folder selection and a three-output screenshot with two verified writes and one scoped failure. Its later History test timed out on the legacy `data-screenshot-goto` selector, which has no producer in the exact .7 extension. A focused replay using the current History cards selected both verified R2 files through GO TO and exited successfully. [Installed Basic draft evidence](evidence/stage2-draft-installed-basic.json) · [Draft native pressure](evidence/stage2-draft-native-pressure.json)
- **Draft diagnostic fault and overhead fixtures PASS.** The injected trace storage failure preserved both publication and the operational History receipt. Four off/on/on/off batches of 30 saves used 120 operational writes each. Retained trace bytes per batch were 0/138,249/138,228/0 and serialized bytes across all writes were 157,620/295,509/295,488/157,620. Elapsed times were 43/25/24/35 ms. These short in-memory batches establish write and byte counts. They do not estimate browser disk or provider latency. [Draft measurement data](evidence/stage2-draft-overhead.json)
- **Stage 2 qualification OPEN.** Complete the rest of the Linux installed R2 retry and History matrix using the current controls, plus restarted defaults and disconnected explicit selection. Exercise stalled Cloudflare alongside Basic at the production boundaries and finish the safe read-only reconciliation cases with sufficient provider evidence, including interrupted receipts. The draft passed the matched Narrow pressure run with the same plan and API mutation counts as Stage 1. Complete the matched installed image/link, restart and cancellation controls against a committed Stage 2 package. Physical Windows and authorized live-provider gates remain NOT_TESTED.

Draft replay uses the same Linux test setup above. Build from the local draft checkout, then run `node scripts/test-screenshot-basic-installed.mjs`, `node scripts/test-screenshot-browser.mjs` and `node --test tests/screenshot.test.mjs tests/basic-providers.test.mjs`. Run the trace benchmark with `C2C_SCREENSHOT_DIAGNOSTICS_BENCHMARK=1 node --test --test-name-pattern='measure screenshot observation' tests/screenshot.test.mjs`.
