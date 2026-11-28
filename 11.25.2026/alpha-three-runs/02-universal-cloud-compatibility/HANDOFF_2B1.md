# ReDown 0.3.32.6 · Checkpoint 2B.1

**Current status** · Reference Windows Laboratory passed. Final 2B.1 acceptance remains open. [Execution index](PART_2_EXECUTION_INDEX.md)

## November 28 reference Windows checkpoint

The owner verified ReDown 0.3.32.6 at [`6d37b52`](https://github.com/thanks-cohn/Click2Cloud/commit/6d37b52a47ff4eee6aeb347c5025cd35503a3b1c), seed `271127`. The reference Windows Laboratory passed **100/100**. Simple passed 34/34, Narrow 34/34 and Depth 32/32. There were 91 verified save scenarios, nine unauthorized saves correctly prevented and zero unexpected differences. Cases 52, 65 and 83 passed. The owner confirmed that all final observations agree with the structured progress records and summary. The original receipt is retained on the reference Windows machine at `lab-local/verification/right-click-a91ec9e4-4abe-439e-be87-5fbde73c0ff9`. This record preserves the owner's verification. The original Windows receipt files were unavailable in this workspace.

The brief failed verdict was reproduced on Linux with Case 65 at the reference revision. The runner projected a subset of the observation into the terminal progress event and omitted `readinessProbes`. Python's independent verdict requires the original interrupted probe and its matching verified status. The truncated input printed `FAIL` while the complete checkpoint returned `PASS`. The runner now publishes the same complete observation it checkpoints.

On the same reference revision, a 44-case Linux run with `--trace-warnings` reproduced all eight `SyncWriteStream` warnings. Each Workerd runtime piped two output streams to shared process output. Miniflare can destroy the underlying child streams during disposal while its logging transforms remain open, leaving the pipe listeners attached. The fixture now detaches both pipes and closes the stderr line reader after disposal or when replacing the streams. The existing negative test checks that both outputs return to their initial listener counts and that the final progress observation equals the checkpoint. The extension source digest, Worker code digest and OAuth identity match the reference build. [Continuation commit](https://github.com/thanks-cohn/Click2Cloud/commit/74a7e75f0b91e58e717fb9f29cf3cd47d7ae4ce8)

### Acceptance evidence

| Layer | Result |
| --- | --- |
| Owner reference Windows Laboratory | **PASS 100/100** at `6d37b52`. Paired Python/native relay, signed local Workerd and R2 fixture. |
| Linux Laboratory after the runner fix | **PASS 100/100**. 91 verified saves, nine denials, 100 terminal progress observations matching the checkpoints, zero unexpected differences and zero listener warnings with tracing enabled. |
| Packaged Chrome for Testing 158.0.8127.36 on Linux | **PASS** for installed appearance, Get URL against local HTTPS, six Rename operations, and File Explorer Essentials against local Worker/R2. The dedicated probe recorded Chrome rejecting the exact Chrome-wide Ctrl+Shift+F7 manifest declaration. |
| Linux native menu input | **PASS** for eight native menu/lifecycle checks including lost-row recovery, extension reload and browser restart. The fresh native click passed in Simple, Narrow and Depth with one delivery, one exact publication and independently reopened SHA-256 per mode against local R2. X11 supplied mouse input to the browser. |
| Reference Windows installed Chrome physical input | **OPEN**. Run the isolated mode-specific first-save steps below. |
| Authorized live-provider publication and independently reopened bytes | **OPEN**. This session had no scoped live QA grant and made zero Cloudflare writes. |

[Structured checkpoint evidence](FINAL_ACCEPTANCE_2B1.json)

### GitHub Actions reconciliation

The reference run passed hosted Windows Lab and failed in the Linux jobs. The continuation passed hosted Windows again, including 44/44 qualification cases and the isolated Cases 52, 65 and 83. The downloaded qualification artifacts for `74a7e75` contained 47 matching terminal observations and zero listener warnings. The Linux tests now wait for the actual native menu paint, use an unambiguous fixture bucket label, and check the current Explorer and History navigation. The native menu, three first-click local saves and File Explorer steps passed on hosted Linux at `7675db5`. Full JavaScript passed 890/890, focused JavaScript 754/754 and Right2Cloud 49/49. Python passed 29 with two Windows-only exclusions. [Reference run](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46130214692) · [Hosted continuation run](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46184925320)

| Remaining CI step at `7675db5` | Reproduced finding and next step |
| --- | --- |
| Live History burst regression | The script opens an old top-level History button and expects retired row and notification contracts. Retarget the same pagination, privacy, focus and burst checks to the current Archive, its receipt store and `queue-history-changed` notifications. |
| REDOWN P1 Shelf appearance and isolation | The old fixture expects six theme options and an earlier header, Remotes and History layout. Chrome is an approved seventh theme. Port the interaction and isolation assertions to the current Shelf while keeping the passing installed appearance suite. |
| REDOWN filename search in the Shelf | The narrow-width header alignment assertion fails locally and in CI. Compare the measured geometry against the intended narrow Shelf layout before changing the assertion or CSS. |
| CURRENT persistence and native-authority regression | The actual IndexedDB recovery stage passes locally and in CI. The subsequent boot-script step waits for the old punctuated Remotes headline. Update boot selectors for the current Shelf and rerun all later checks in that step. |
| Installed Chrome screenshot save and retry | Native capture and the partial-save byte checks passed before the script reached obsolete grouped History selectors. The current Archive selected both exact verified files in a follow-up run. The blocked output was recoverable, yet Queue offered no Retry. The existing screenshot API retried only that output and verified its SHA-256. Repair the shared Queue eligibility in its consumer-recovery checkpoint and migrate the browser trial to the current UI. |
| Compare palette and layout browser evidence | The current-side run rejects the approved seventh Chrome theme. Retain the pinned historical comparison and qualify the current palette, geometry and provider isolation through the current Shelf. |

### Windows CMD handoff

Open **CMD** at the root of the existing Click2Cloud clone. The detached worktree keeps the accepted reference checkout and receipts intact. Use an unused path for the worktree. Stop on any command failure.

```cmd
git fetch origin codex/redown-11-27-2026-part-2-3-continuation
git merge-base --is-ancestor 6d37b52a47ff4eee6aeb347c5025cd35503a3b1c FETCH_HEAD
git worktree add --detach "%TEMP%\redown-2b1-acceptance" FETCH_HEAD
cd /d "%TEMP%\redown-2b1-acceptance"
git rev-parse HEAD
npm ci --ignore-scripts --no-audit --no-fund
npm run build:extension
py -3 -m venv lab-local\.venv
lab-local\.venv\Scripts\python.exe -m pip install -e 11.25.2026\live-python-lab\python
set "P2=11.25.2026\alpha-three-runs\02-universal-cloud-compatibility"
set "NODE_OPTIONS=--trace-warnings"
call "%P2%\part2-lab.cmd" right-click --seed 271127 --cases 100 --timeout-seconds 2400 1>lab-local\2b1-candidate.json 2>lab-local\2b1-console.log
echo Campaign exit code %ERRORLEVEL%
type lab-local\2b1-candidate.json
set "NODE_OPTIONS="
```

Retain the printed receipt directory and both redirected logs. Run these checks at the same CMD prompt.

```cmd
set "RECEIPT="
for /f "delims=" %R in ('node -p "require('./lab-local/2b1-candidate.json').receipt"') do set "RECEIPT=%R"
findstr /c:"case-complete" lab-local\2b1-console.log
findstr /c:"MaxListenersExceededWarning" "%RECEIPT%\fixture.log"
node -e "const f=require('node:fs'),p=process.argv[1];const read=n=>f.readFileSync(p+'/'+n,'utf8');const o=JSON.parse(read('observations.json')).cases,s=JSON.parse(read('summary.json')),r=read('progress.ndjson').trim().split('
').map(JSON.parse).filter(x=>x.phase==='case-complete');require('node:assert/strict').deepEqual(r.map(x=>x.observation),o);require('node:assert/strict').deepEqual(s.counts,{PASS:100,FAIL:0,NOT_TESTED:0});console.log('100 matching progress observations and 100 final passes');" "%RECEIPT%"
```

The first `findstr` should print 100 terminal `PASS` lines, including Case 65. The warning search should return no matches. The reference Windows result already stands. This replay verifies the reporting and cleanup changes on the continuation.

To exercise the packaged extension and the production dispatcher against local emulation on Windows, run:

```cmd
set "PATH=%ProgramFiles%\Git\usr\bin;%PATH%"
where openssl
npx playwright-core install chromium
set "REDOWN_PLAYWRIGHT_CHROMIUM=1"
node scripts\test-right-click-readiness-browser.mjs
set "REDOWN_PLAYWRIGHT_CHROMIUM="
```

That packaged runner delivers through the registrar without physical menu input on Windows. For the installed Chrome gate, create three clean profiles and download the pinned test asset:

```cmd
set "P2_FIXTURE=https://raw.githubusercontent.com/thanks-cohn/Click2Cloud/6d37b52a47ff4eee6aeb347c5025cd35503a3b1c/tests/fixtures/images/picture.png"
curl.exe --fail --location "%P2_FIXTURE%" --output "lab-local\2b1-picture.png"
certutil -hashfile "lab-local\2b1-picture.png" SHA256
for %M in (simple narrow depth) do start "" chrome.exe --user-data-dir="%TEMP%\redown-2b1-acceptance\lab-local\chrome-%M" --no-first-run chrome://extensions
echo %CD%\dist\click2cloud
echo %P2_FIXTURE%
```

Expected SHA-256 is `603a3661c3404e2468bf63039bc162cf0db8034a66e334375fda731333ba2c44`. In each profile enable Developer mode and use **Load unpacked** with the printed build path. Record Chrome version, extension version and menu evidence. For a scoped live test use a preapproved nonproduction account and a distinct empty QA prefix per mode. Sign in normally, configure only that profile's mode and close the Shelf. Open the printed fixture URL and physically right-click the image. Choose the exact approved menu target once. Record the rendered menu, time, target, original operation identity and any intervention. Verify the exact object independently. Repeat for a returning profile and a second approved destination.

The read-only Laboratory helper can record the native route and reopen bytes under the authorized prefix. Install it once, then use the selected profile's **Download from an existing folder (read only)** pairing and its one-time **Copy CMD**. Use `simple`, `narrow` or `depth` and enter the exact prefix you approved.

```cmd
lab-local\.venv\Scripts\redown-lab.exe install-host --extension-id ajppphdiamdobknpamcheohmdbdbeoal
set /p P2_MODE=Mode (simple, narrow, depth):
set /p P2_QA_PREFIX=Approved QA prefix:
lab-local\.venv\Scripts\redown-lab.exe right-click-inspect --mode "%P2_MODE%" --prefix "%P2_QA_PREFIX%" > "lab-local\%P2_MODE%-native-inspect.json"
lab-local\.venv\Scripts\redown-lab.exe download-selection --retain-downloads --live --approve-cost-usd 0.10
set /p P2_RETAINED_FILE=Full path to the retained picture.png:
certutil -hashfile "%P2_RETAINED_FILE%" SHA256
```

Verify the readback key and SHA-256 against the pinned fixture, and retain the physical input record and provider receipt. Keep the scheduled reference Windows fault repetitions and the scoped live 100-file round trip at their assigned acceptance checkpoints. When the applicable 2B.1 gates are met, begin 2B.2 by tracing accepted-source ownership through the existing IndexedDB store, durable journal and alarm/startup scheduler. Exercise actual Shelf closure, restart and reconciliation of uncertain publication before retry. [Inherited fault handoff](HANDOFF.md) · [Durable transfer requirements](CODEX_REQUEST.md)

## Earlier candidate and qualification history

This checkpoint uses the existing extension ID, Cloudflare OAuth callback, signed Worker protocol and native relay wire. The production Worker bundle has the same digest as 0.3.32.5.

## What changed for the first save

Simple, Narrow and Depth register the exact authorized route before Worker preparation finishes. The common save dispatcher snapshots the original target and source, then joins or starts bounded preparation. It continues the same logical operation after rechecking the current OAuth session and the acknowledged route. A retained exact route can survive native reconciliation. A removed or changed route or authorization fences the save.

Destination registration records confirmed setup authority in the existing ledger. Login prepares a bounded set of configured buckets. Startup can resume existing setup work. The first save can independently prepare any other approved target, including an eligible Narrow ancestor. Concurrent preparation serializes on the deployed account/bucket binding. The existing Worker probe and claims prevent blind replay after a lost response. An authenticated capability must match the retained deployment's digest, exact binding and required wire features. A new extension bundle can reuse a healthy prior Worker. [API and engine behavior](../../../latest/right-click-rules/ENGINE-AND-API-DOCUMENTATION.md)

## Source comparison

The reported sequence in which a Depth save unlocked Simple and Narrow is owner evidence. The branch exposed two reproducible mechanisms that can lead to that symptom. It required a ready local plan before Simple and Narrow could dispatch, and the Depth observer could repair the plan and end the original gesture with `FRESH_CLICK_REQUIRED`. The original customer incident has no correlated per-click trace establishing its exact cause.

| Boundary | Original REDOWN | Continuation candidate |
| --- | --- | --- |
| Prepared profile and identity | `preparedProfile` finds the account/bucket profile and validates its Worker version, storage binding and safe-transfer capability. The profile includes its Worker URL and credential. | `createProvisioner` and `createCloudflareOnboarding` retain the existing durable account/bucket plan, exact prefix and OAuth session fence. Healthy compatible Workers are reused after authenticated checks. A control-plane 404 is required to recreate the same owned script after its endpoint disappears. |
| OAuth and initialization | `preparedProfile` can provision through the established Cloudflare profile path. Its Beta option blocks implicit provisioning. | Only recorded approval and actual provider grants authorize preparation. Login, destination registration and click recovery converge on the same Worker plan. The existing empty-account and chosen-default policies still govern onboarding. |
| Menu registration and routing | `right-click-v3.js` checks `prepared`/`eligible` before projection and resolves the exact configured profile and prefix. Native reconciliation uses existing Chrome callbacks. | The canonical compiler and registrar keep exact action IDs. The acknowledged route remains selectable when Worker proof is the sole missing prerequisite. An existing valid session and the exact action are checked again at dispatch. |
| Source admission and recovery | `saveResolvedRightClick` resolves the selected URL and stored configured target; existing Worker calls can repair some authorization failures. | The common signed save retains original source and logical ID while it waits. A cold, concurrent or recoverable preparation stays in one submission. A lost publication response stays fenced. The existing source journal for uploads is unchanged. |
| Publication and readback | `ingestCloudflareAtPrefix` is followed by `verifyCloudflareReceipt` before recording completion. | The existing signed Worker publication and independent R2 verification remain the consumer proof. The Lab separately reopens object bytes and compares SHA-256 against Python’s independent expected manifest. |

[Original REDOWN background, pinned](https://github.com/thanks-cohn/REDOWN/blob/c78babc314acc5891203e95b169f027756e956c1/extension/background.js#L1725) · [Original native menu, pinned](https://github.com/thanks-cohn/REDOWN/blob/c78babc314acc5891203e95b169f027756e956c1/extension/right-click-v3.js#L251) · [Continuation baseline background](https://github.com/thanks-cohn/Click2Cloud/blob/d22de456bfb7258600327996d326f154710a995a/extension/background.mjs#L289) · [Historical Worker permission evidence](../../../docs/evidence/worker-permission/HANDOFF.md)

## Observed results

| Evidence layer | Result |
| --- | --- |
| Full JavaScript and focused suites | 881/881 and 747/747 passed. |
| Python | 28 passed. Two Windows-only checks skipped on Linux. |
| Paired Python/native-relay/Workerd campaign | 100/100 seeded cases passed, with separate exact-key and reopened SHA-256 comparisons. Case 14 passed in isolation after a simulated host eviction during pending setup. |
| Packaged Chromium 143, direct registrar submission | 3/3 mode-only profiles verified one exact publication during a held deployment. Chrome reported zero Shelf contexts and no opening event. |
| Actual Chromium 143 native menu on Linux/X11 | 9/9 across three consecutive runs with one extension load per profile. Each trial recorded one native delivery, one exact publication, one reopened SHA-256 match and zero Shelf openings. |
| Chromium Shelf fixture | 19/19 verified GUI/production-owner cases with isolated Chrome callbacks and provider fixtures. |
| Linux native relay fault round trip | 100/100 and 555/555 uploads independently reopened with matching SHA-256. Each run exercised upload and read faults plus a lost acknowledgement. One publication per logical file and zero residual staging bytes. |
| Cloudflare connector read-only | One account, 53 Worker scripts and eight buckets accessible. Five sampled ReDown Worker settings records matched the expected binding shape and baseline deployed digest. |
| Installed Windows and live authorized save | Owner gate open. The candidate completed zero writes to live Cloudflare. |

Earlier fixture failures are retained in the evidence. The packaged fixture now loads the extension once. An earlier loader combined startup flags with a CDP install fallback and saw duplicate publication. The three subsequent runs used a single loader and checked Chrome delivery and publication separately. The historical menu digest failure was reproduced on the authorized base and traced to the Basic provider release, which changed two fields. The regression now checks those approved fields and independently reconstructs the unchanged historical digest. [Seeded case receipts](RIGHT_CLICK_CASES_2B1.ndjson) · [Evidence](EVIDENCE_2B1.json)

## Reproduce from Windows Command Prompt

These commands start from a fresh checkout of the continuation branch. Node 22+, Python 3 and Git are required. The packaged browser command uses the Playwright Chromium build and an OpenSSL executable to create a disposable loopback certificate. Git for Windows supplies OpenSSL in its `usr\bin` when installed in the default location.

```cmd
git clone --single-branch --branch codex/redown-11-27-2026-part-2-3-continuation https://github.com/thanks-cohn/Click2Cloud.git redown-2b1
cd redown-2b1
npm ci && npm run build:extension
py -3 -m venv lab-local\.venv
lab-local\.venv\Scripts\python.exe -m pip install -e 11.25.2026\live-python-lab\python
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127 --cases 100
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127 --case 12
npm run test:focused
lab-local\.venv\Scripts\python.exe -m unittest discover -s 11.25.2026\live-python-lab\python\tests
set "PATH=%ProgramFiles%\Git\usr\bin;%PATH%"
npx playwright-core install chromium
set "REDOWN_PLAYWRIGHT_CHROMIUM=1"
node scripts\test-right-click-readiness-browser.mjs
```

The Lab fixture writes `scenario-plan.json`, `observations.json`, `summary.json` and `fixture.log` under the printed `lab-local\verification\right-click-…` directory. `--case` replays a case using the same seed and independent expected bytes. The packaged runner prints a separate `summary.json`. Both fixture commands use isolated local R2 and leave the connected account untouched.

### Installed browser and authorized provider acceptance

Use isolated profiles and a dedicated, approved Cloudflare QA bucket or prefix. Run one profile per mode with no previous saves. Connect in Remotes, register just that mode's selected location and close the Shelf. Make one native Save selection on a known public fixture and retain its expected SHA-256 independently. Check the exact provider path, original operation ID and independent content readback. Repeat for a returning profile and an approved second location. Keep unrelated Depth configuration and prior saves out of the Simple-only and Narrow-only cases.

For optional read-only evidence, register the native helper, select **Download from an existing folder (read only)** in Python Laboratory Settings, approve the exact QA prefix and use its one-time **Copy CMD** command. This observer does not prepare the Worker. Run these commands after pairing, changing `qa/first-save/` to the actual approved prefix. The value of `--mode` is `simple`, `narrow` or `depth`.

```cmd
lab-local\.venv\Scripts\redown-lab.exe install-host --extension-id ajppphdiamdobknpamcheohmdbdbeoal
lab-local\.venv\Scripts\redown-lab.exe right-click-inspect --mode simple --prefix "qa/first-save/" > lab-local\simple-first-save.json
lab-local\.venv\Scripts\redown-lab.exe download-selection --retain-downloads --live --approve-cost-usd 0.10
certutil -hashfile "PATH-PRINTED-BY-LAB\first-save.txt" SHA256
```

The retained test file must match the independently recorded fixture hash and exact requested key. The dedicated prefix can include a small readiness object. Inspect the exact requested test file in the readback manifest. The read-only receipt can correlate a known operation with `--operation-id`. A native menu that was rendered and selected must be recorded outside the RPC. Chrome's callback and production provider receipt distinguish registration, delivery, publication and byte proof.

The existing Windows fault gates remain in force. The current execution plan requires two consecutive complete 100-file and two consecutive complete 555-file round trips on the same qualified runtime. Keep each receipt. [Inherited Part 2 handoff](HANDOFF.md)

```cmd
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd faults 100
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd faults 555
```

## Acceptance boundaries

The per-run evidence records the exact implementation revision, candidate results, diagnostic signals, and remaining gates. The Cloudflare connector reached account inventory and an owned Worker settings sample. The packaged extension's signed Cloudflare grant and a live-provider round trip need the explicitly scoped QA context. Installed Windows and accepted live first-use evidence remain open. The inherited staging, source retention, failed-child recovery and historical acceptance decisions stay with their assigned checkpoints. A supplementary check of archived Worker c337e41 observed authenticated health and signed verification. Independent byte readback for that archived build is incomplete.

A Worker plan missing from a profile with an established setup ledger cannot be reconstructed without the owning signing material. ReDown preserves the ledger and rejects a duplicate deployment. Interrupted user-source admission before a remote claim remains within the 2B.2 durable execution qualification. [Machine-readable evidence](EVIDENCE_2B1.json) · [Part 2 requests](CODEX_REQUEST.md)

## Case 83 Windows follow-up

The owner recorded 99/100 on ReDown 0.3.32.6 at `3a7ab092d0eedf812a0c06b96b2fa137f2f73bd9`. Case 83 failed in that campaign and in both isolated replays. Authorization, source admission and menu registration succeeded. The first failed boundary was `worker.health` with `WORKER_ENDPOINT_MISSING`. There was one replacement deployment, a subsequent `TRANSPORT_UNAVAILABLE`, and zero publication requests or objects. The owner’s reported observations and the earlier Linux receipts are retained. The raw Windows receipts were unavailable in this workspace. [Case 83 evidence](CASE_83_EVIDENCE.json)

The unmodified case passed in the Linux laboratory. A deterministic fault at the first capability read after deployment was tolerated on the baseline. A second fault at the final capability read after the verified readiness probe reproduced the owner’s error sequence and zero publication counts. The baseline returned the final transient error directly from `recoverDestinationLocked`. The correction reuses the existing bounded capability-read policy there. Each retry is read-only and revalidates the existing session, destination scope and approval. The verified probe and deployment are reused, and publication still requires fresh authenticated readiness and the dispatcher’s original operation, source and authorized target. Persistent transport failure remains a failure. [Engine and API contract](../../../latest/right-click-rules/ENGINE-AND-API-DOCUMENTATION.md)

In this command, the initial missing endpoint is injected by the local fixture. The management-plane calls and Worker requests run against local fixtures. Cloudflare confirms script settings and the `workers.dev` route are separate controls. No live deployment took place during this investigation. The baseline fixture also kept the retired Workerd process and its sockets alive while starting the replacement. The fixture now disposes the retired runtime first and records safe local error and cause codes at startup or dispatch. The summaries available for the owner runs do not establish the native socket error or prove that runtime overlap triggered it. [Cloudflare workers.dev routing](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

The permanent regression checks the original initial error, both transient faults, one replacement deployment, one readiness probe, the original operation ID and source, exactly one publication to `qa/folder/depth-083.txt`, and a matching reopened SHA-256. Hosted Windows CI verified all these checks on `2f2ee4022175963de1d10b7d56e6e9af30871d6b` using Node 22.23.5. The workflow retains the scenario and observations on failure. [Windows CI job](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46099369866/job/140838072254) · [Windows receipt artifact](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46099369866/artifacts/15244558703)

The full Linux campaign passed 100/100 with independent reopened hashes. JavaScript passed 883/883 full and 749/749 focused. Python passed 28 tests with two Windows-only checks skipped on Linux. The Shelf browser fixture passed 19/19. The packaged Chromium run timed out waiting for the extension service worker under this workspace’s unpacked-extension policy, and the Playwright download was blocked by the environment’s network policy. The two other hosted CI jobs failed in the same steps as the baseline run. [Candidate CI](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46099369866) · [Baseline CI](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46093329344)

For reference-machine qualification, keep each receipt and run the isolated case followed by the full campaign on the same candidate.

```cmd
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127 --case 83
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127 --cases 100
```

Checkpoint 2B.1 stays open pending successful reference Windows verification and its existing acceptance gates.

### Warm initialization follow-up at c6b506e

The owner identified a failure at the initial `transport.probe` assertion on Windows. The receipt contained `ERR_ASSERTION` and an empty `fixtureTransport`. The endpoint was still present and the fault experiment had yet to start. The empty exception trace leaves the actual probe outcome and Windows transport cause unknown. The successful receipt separately verifies recovery from both injected resets with one exact publication and matching reopened bytes. [Owner observations and prior evidence](CASE_83_EVIDENCE.json) · [Successful Windows receipt](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46099855219/artifacts/15244937591)

The warm fixture had treated a local runtime start and R2 proxy handle as sufficient to send its write probe. It now exercises the exact signed capability endpoint first, following production ordering. The receipt retains the sanitized probe outcome, operation ID, HTTP status, timing and any dispatch exception. On an uncertain probe, a read-only inspection of the same ID records whether the bytes are present. The initial probe must still verify for the scenario to start. Two controls retain an HTTP 503 outcome with an empty exception list and a lost response after a real write that read-only inspection verifies. Both stop before recovery. Hosted Windows CI passed the instrumented Case 83 replay. The full reference Windows campaign still gates acceptance for both fixture initialization and recovery. [Hosted Windows receipt](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46103263246/artifacts/15245733177)

### Case 65 interrupted readiness probe

The reference Windows campaign on `c644643b538d3addaa211e072fcc8ed210464fcc` passed 99/100. Case 83 passed. Depth Case 65 lost its `/probe` reply after 220 ms with `ECONNRESET` and Windows errno `-4077`. The fixture calls Miniflare's local Workerd dispatch for this endpoint. The reported trace locates the reset on that loopback path. The component that initiated the reset and the original probe's write outcome remain unknown. The permanent regression deliberately drops the reply after a real probe write and verified readback. The baseline reproduces `READINESS_RECONCILE_REQUIRED` with zero publication requests. [Evidence](CASE_65_EVIDENCE.json)

The setup ledger already recorded the probe ID, but the first save returned when its reply was uncertain. The same active save now performs bounded `/probe-status` reads using that persisted ID and exact target. Matching verified bytes allow the normal capability and dispatch checks to continue. An explicit pre-write rejection records noncompletion. Missing bytes or an unavailable status retain uncertainty and never authorize a write replay. Case 65 requires one deployment, one probe write, readback under the original probe ID, one publication under the original save ID and an independently verified SHA-256.

The CMD runner prints each case, its phase, case and campaign elapsed time, and the Python pass or fail verdict to stderr. A heartbeat shows pass, fail and unfinished counts during quiet intervals. It retains `progress.ndjson`, atomically checkpoints `observations.json`, and writes the final verdict to `summary.json`. Each running case has a 120-second limit. The campaign deadline defaults to 30 seconds plus 20 seconds per scheduled case, with a 120-second minimum. Override it with `--timeout-seconds`. A cutoff fails the active case and retains all completed receipts. Remaining cases are marked `NOT_TESTED`.

```cmd
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127 --case 65 --timeout-seconds 90
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127 --cases 100
```

Checkpoint 2B.1 remains open for the full reference Windows campaign and the existing installed-browser and live-provider gates.

Hosted Windows CI on `4eeab1fd4782abde6560797974502a8663747c2a` passed both Case 65 and Case 83 and verified that a deadline retains completed cases. The Linux campaign passed 100/100, and the full JavaScript suite passed 887/887. [Windows receipts](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46106925134/artifacts/15248126204)

### Case 52 and the shared readiness failure class

The owner recorded 99 PASS, 1 FAIL and 0 NOT_TESTED on reference Windows at `d990337`. Both Cases 65 and 83 passed. Case 52, Simple / transient-health, lost its initial warm `/probe` reply to an uninjected `ECONNRESET` after 137 ms. The next `/probe-status` returned HTTP 200 with `R2_READBACK_BYTES`, the independent byte comparison, and the original probe ID and scope. The fixture still required a verified initial reply and halted before scenario dispatch. The archived baseline deterministically reproduces that failure by dropping the reply after the same real local write. [Evidence](CASE_52_EVIDENCE.json)

`reconcileReadinessProbe` now owns the verified, rejected-before-write and uncertain outcomes across approved account setup, destination recovery, Explorer Default, reviewed manifest preparation and ordinary fixture initialization. Each path retains its existing ledger, authority and exact target. Readback requires the signed plan and checks both copies of the operation and scope, the exact key, the expected size and storage evidence. Three bounded reads may verify uncertainty. An explicit pre-write rejection records noncompletion, while missing or unavailable readback retains uncertainty without resubmitting the write. Customer save publication continues through the existing independent operation status and verification path. [Engine and API documentation](../../../latest/right-click-rules/ENGINE-AND-API-DOCUMENTATION.md)

Hosted Windows passed the 44-case qualification on `0c91e5b4eb1fc6be7bb87d32b24d0c0723830767`. It covered all 30 mode and scenario combinations and deliberately dropped the warm probe reply in all 15 applicable combinations. Isolated Cases 52, 65 and 83 passed. Both dedicated warm failure controls stopped before scenario dispatch, including the control where independent readback succeeds. Case 52 retained its uncertain reply, matched the same signed probe ID and published once under the original save ID with the expected reopened SHA-256. The 100-case Linux campaign passed on the same revision. The tightened Python oracle also checked the original warm-scenario save identity against all 147 recorded cases. Focused tests additionally exercise explicit noncompletion, unresolved writes, an authorization change during reconciliation, and concurrent preparation. [Windows job](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46128832622/job/140929311578) · [Windows receipts](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46128832622/artifacts/15256429760) · [Evidence](CASE_52_EVIDENCE.json)

Cloudflare documents Miniflare as a local Workerd runtime. The pinned Miniflare dispatcher sets `options.reset = true` for each runtime request. Undici 7.28.0 responds to that option with HTTP/1.1 `Connection: close` and ends the socket after the response. Telemetry showed first-use sockets for all 69 hosted Windows and 127 Linux probe requests. Case 52 ran before any fixture retirement and read back bytes from the same runtime. Case 65 recreates the extension-side host during preparation and keeps Workerd running. The fresh-socket behavior and lifecycle narrow the expected path. The hosted and Linux runs observed zero uninjected transport errors. The reference-machine receipts lack socket and runtime timelines, so the peer that reset those connections and the effect of the environment remain unresolved. The upstream same-port Workerd-to-Workerd restart report describes a different path. [Cloudflare local development](https://developers.cloudflare.com/workers/local-development/) · [Upstream Workerd restart report](https://github.com/cloudflare/workerd/issues/1376)

Each probe receipt now records the runtime ordinal and age, the socket ordinal and previous route when available, the response status, error and cause codes, and relative times of runtime disposal and sanitized reset warnings. On the next naturally failing request, compare its `loopbackProbes` row with the readback and `runtimeLifecycles` in `observations.json`. An unchanged runtime with successful readback distinguishes a per-request interruption from process loss. A socket ordinal of one establishes a fresh recorded socket. A socket with a higher ordinal calls for checking the installed dependency versions and the recorded previous route. If attribution is still needed after recurrence, hold the Git revision, seed, Node version and pinned dependencies constant across both Windows environments and correlate the failure timestamp with Windows TCP and process events for the local fixture. Retain connection metadata only. Keep `fixture.log`, `progress.ndjson` and `summary.json` from the same run. [Evidence](CASE_52_EVIDENCE.json)

The Windows requalification of `3cf219c` passed all 47 scheduled cases. Simple Case 36 used a `/probe-status` read after the replacement probe had returned HTTP 200. It wrote once and published once with the original save ID and verified SHA-256. Its receipt recorded neither the interpreted probe result nor an exception from the loopback fetch. The fixture now captures the sanitized production probe and status outcomes under `readinessProbes`, and listens for Undici request errors even after response headers arrive. Case 65 verifies retention of its original uncertain reply and the successful status result in addition to the unchanged publication assertions. [Windows requalification receipt](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46129800140/artifacts/15257377016)

The full JavaScript suite passed 890 tests, Python passed 29 with two Windows-only skips, the build and API documentation checks passed, and the Shelf DOM fixture passed 19 checks. Local packaged Chromium timed out waiting for the unpacked extension service worker, and the Chrome for Testing download returned HTTP 403. The other two CI jobs failed in the same steps as the baseline. [Candidate CI](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46128832622) · [Baseline CI](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46107422525)

```cmd
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127 --case 52 --timeout-seconds 90
call 11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd right-click --seed 271127 --cases 100
```

Checkpoint 2B.1 remains open for the reference Windows campaign and the existing installed-browser, authorized live first-use and inherited acceptance gates.
