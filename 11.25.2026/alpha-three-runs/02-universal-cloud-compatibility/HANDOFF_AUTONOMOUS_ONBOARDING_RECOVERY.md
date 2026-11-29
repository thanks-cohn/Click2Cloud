# ReDown autonomous onboarding recovery

- **Working branch** `codex/redown-11-28-2026-virgin-account-onboarding`
- **Incident reference** `4991629a86705f8920280a26a09a898a538e7d33`
- **Implementation** `70d5246`
- **Runtime** ReDown 0.3.32.6

ReDown now retries the same authorized Connect after a temporary initialization failure. The deployed Worker and approved bucket stay in place. Once ReDown verifies the private destination and receives Chrome's menu acknowledgement, an eligible waiting click resumes with its original source and target. The existing connection disclosure covers this preparation. [Machine-readable qualification](AUTONOMOUS_ONBOARDING_EVIDENCE.json)

The established-account addendum includes the owner's provider-visibility recovery, the independent native acknowledgement and Worker-proof findings, Windows replay commands and its own qualification. [Established Cloudflare save recovery](HANDOFF_ESTABLISHED_ACCOUNT_RECOVERY.md)

## What caused the live blockage

| Question | Finding |
| --- | --- |
| Why was the Worker prepared while saving was unavailable? | `provisioner.prepare` records a ready deployment plan after script upload and route-enable acknowledgement. `setupLocked` then saves `worker-prepared`. A separate signed capability request verifies the running Worker and exact binding. A readiness write and independent readback are still required before CURRENT can establish the default. The live OAuth outcome stopped at that separate capability boundary. |
| What triggered `TRANSPORT_UNAVAILABLE`? | The live report establishes the code, followed later by a reachable Worker in `PREPARED` state. At the reference revision, the transport could emit that code for rejected Fetch or an unexpected non-success HTTP response with parseable JSON. The available evidence cannot distinguish route propagation, DNS, TLS, redirect rejection, timeout, or HTTP. The Laboratory injects closed connections and measures this specific failure class. |
| Did the first retry budget expire? | The code allows eight post-deploy capability reads with 9.75 seconds of total scheduled delay. Each Fetch can also wait up to 30 seconds, plus authority checks. With a repeated `TRANSPORT_UNAVAILABLE` result and unchanged authority, the eighth failure returns the blocked outcome. No original attempt times or per-attempt results are available to establish the elapsed live window or when reachability returned. |
| Why did the setup ledger lack the failure? | The deployment diagnostic field accepted control-plane evidence. `setupLocked` deleted it when deployment succeeded and wrote `worker-prepared`. The capability failure used an early return before the probe and never wrote a diagnostic or passed the initialization observer into the capability requests. OAuth retained only state, code and stage. |
| Why did it never continue? | `initializationIntent` treated a saved non-completed outcome as terminal on ordinary background activation unless the caller supplied explicit resume. Startup and native first-click joining called `prepareGuiCloud` without that flag. There was no durable wake for the saved outcome. GUI `initializeCloudflare({resume:true})` took the same authorized setup back through capability verification, readback, CURRENT and Chrome registration. |
| Why did right-click not open the destination guide? | At revision 0 there was no saved assignment, initialized-account marker, or removal history. The empty native action sent authorized incomplete setup to Cloudflare attention, while the Manage Destinations intent was for a known configuration with no usable assignment. The Shelf also no longer consumed that view intent by opening the manager. [Historical empty-cloud route](https://github.com/thanks-cohn/Click2Cloud/commit/1918a4af938de9b5d2ef316812415d5f0f3c379f) |
| Why did the previous campaign pass? | The held-upload case interrupted control-plane preparation. Lost acknowledgements were reconciled before the capability check, and the transient case affected R2 inventory. The earlier restart did not leave a persisted blocked OAuth outcome after every post-deploy capability attempt had failed. A new permanent replay holds the outage through that exact checkpoint. |
| Could another failure strand setup? | Yes. Retained retryable API failures, unconfirmed bucket creation or readiness writes, and failed native acknowledgement used the same terminal-outcome gate. The new schedule admits bounded recovery for known recoverable states and keeps reads separate from writes when their outcome is uncertain. Permission denial, changed destination or authorization, and unexplained HTTP 403 still require the applicable correction. |

The live manual resume reported `CLOUDFLARE_READY`, and the owner confirmed subsequent native saves. The prior diagnostic review reported 34 attempts, 30 blocked with `SETUP_RESUME_REQUIRED` and four verified saves across Simple 1/1, Narrow 1/1 and Depth 2/2. It also reported 236 forensic events, 365,107 bytes per verified save and a mean click-to-verified time of about 2.11 seconds. The original SECURE archive was unavailable in the workspace and branch. These remain prior reported findings, with partial coverage from an unknown service-worker epoch and application verification receipts. Independent live byte comparison remains open. [Owner's incident and recovery](CODEX_REQUEST_AUTONOMOUS_ONBOARDING_RECOVERY.md)

The historical empty-cloud entry opened the manager through a location hash in `1918a4a`. `9ebaf3b` replaced the hash with the Shelf attention view and still called the manager. `45661da` simplified Shelf startup and kept the attention request without that manager call. The current branch ancestry gave no source evidence for the recalled prefilled shimmering Save. This change restores the automatic destination view for genuine choices and gives the affirmative control focus and a short outline animation with reduced-motion support. A unique verified private alternative is selected in advance when the existing `redown` bucket is public. That Save uses the existing authorized default-destination workflow. [Attention change](https://github.com/thanks-cohn/Click2Cloud/commit/9ebaf3b) · [Startup change](https://github.com/thanks-cohn/Click2Cloud/commit/45661da)

## What ships in this checkpoint

- The existing OAuth session records automatic attempt state. Backoffs are 30 seconds, 1 minute, 2 minutes, 4 minutes and 8 minutes, with at most six attempts in a recovery window. Chrome's one-shot alarm and startup wake the same initializer. Concurrent callers join the current work without resetting its automatic backoff. An interrupted running attempt stays bounded and is reclaimed on startup.
- Initialization uses the existing CURRENT setup pointer, exact account and target fences, account approval and deployment records. The route's control-plane state is read before replaying an uncertain acknowledgement. An uncertain bucket creation is checked by inventory. An uncertain readiness write is inspected by operation ID before any further write. Native completion checks the acknowledged route for a new default.
- The public readiness API reports `PREPARING` during scheduled initialization. `inspectCloudflare` exposes the checkpoint, first and latest failures, time and category for the first and last capability attempts in the retained window, HTTP status if received, and the latest recovery outcome. Lifecycle traces include upload acknowledgement, route acknowledgement or readback, capability verification, retry exhaustion, scheduling, recovery and native acknowledgement. Raw exceptions, request URLs, signing secrets and OAuth tokens are excluded from those new fields. A legacy failure can be retained with an unknown time and cause.
- The original first-click source, exact destination, and operation remain with the invoking dispatcher for up to eight minutes in that service-worker lifetime. Chrome exit or forced worker eviction before durable remote acceptance still loses the waiting gesture. Once admitted, the existing signed Worker claim and receipt path own the transfer. Part 2B.2 retains the obligation to extend durable source/job ownership and replay with readback before retry. A source that vanishes before fetch keeps its truthful failure and publishes no object.
- Welcome dismissal leaves preparation running. Account selection, verified missing permissions, and R2 activation surface their actual required action. Choosing **Activate R2** schedules a bounded recheck when the Shelf is closed. The approved connection does not change provider permissions or complete Cloudflare checkout.

The timeout, network-category and HTTP observations are best effort within browser Fetch. Chromium often supplies an opaque TypeError. An unavailable readiness object after an uncertain write remains inspectable, and the system keeps that uncertainty if readback cannot prove the write. The bounded automatic window can finish with an actionable state if the external condition does not clear.

## Qualification results

| Layer | Observed result |
| --- | --- |
| Reference replay at `4991629` | Expected failure. Eight closed capability connections left authorized setup at `worker-prepared` with `TRANSPORT_UNAVAILABLE`, no retained failure in the operation ledger, and no registered save destination after endpoint restoration. |
| Candidate replay at `70d5246` | The same initial fault produced eight failures. The scoped inspection API showed `PREPARING` and a scheduled wake. The alarm resumed the same setup identity and the first click verified at the exact destination. One bucket, one Worker deployment and one publication. |
| Prolonged fault and concurrent saves | With the endpoint held down for another 125 seconds after the first window, both original clicks completed with distinct operation IDs. Both destination objects independently matched their source bytes. |
| Browser restart and MV3 stop | A full Chrome restart during the blocked checkpoint recovered the setup after the endpoint came back. An explicit MV3 stop produced a different registrar epoch, and the alarm reached the endpoint before the observation page reopened. A subsequent exact-target save verified in both cases. The stopped pre-admission clicks did not publish. The MV3 follow-up used the scoped `dispatchSave` API against the Chrome-acknowledged route. |
| Source and authority | A vanished source produced no object or verified receipt. Revoked credentials stopped recovery without a readiness write or publication. Lost route acknowledgement was reconciled by readback with exactly one route write. |
| Customer actions | R2 activation continued with the Shelf closed. Account selection used the automatically opened destination dialog. Public-root fallback preselected the unique verified private bucket and succeeded after one Save. |
| Existing campaigns | Seed `271127` passed 100 established-account cases through Python, the production registrar and local Workerd/R2. Seed `281126` passed 100 virgin-account scenarios in packaged Chrome. The 94 saving scenarios independently checked bytes and six public-root scenarios correctly refused the unsafe automatic destination. |
| Physical Linux Chrome | The outage replay verified the original native right-click. Individual Simple, Narrow and Depth runs each verified their first physical save to the expected nested destination with one deployment and one publication. An earlier combined-mode run observed a second Depth deployment request. That assertion remains in the fixture. |
| Build and compatibility | The extension build and API documentation check passed. Portable manifest browser round trip, restart-resumed Apply and picker cancellation passed. Test counts, hashes and case receipts are in the JSON. |

## Windows CMD reproduction

Use a fresh worktree from the designated branch. Node 22 or newer, Git, Python 3 and OpenSSL are needed. The Laboratory redirects provider traffic into disposable local fixtures and needs no Cloudflare credentials. Run from an existing repository clone.

```cmd
git fetch origin refs/heads/codex/redown-11-28-2026-virgin-account-onboarding
git worktree add --detach "%TEMP%\redown-recovery-20261129" FETCH_HEAD
cd /d "%TEMP%\redown-recovery-20261129"
git rev-parse HEAD
set "REDOWN_ROOT=%CD%"
set "P2=11.25.2026\alpha-three-runs\02-universal-cloud-compatibility"
npm ci --ignore-scripts --no-audit --no-fund
npm run check:api-docs
npm test
npm run build:extension
mkdir lab-local
where openssl || set "PATH=%ProgramFiles%\Git\usr\bin;%PATH%"
openssl version
curl.exe -fL --retry 3 "https://storage.googleapis.com/chrome-for-testing-public/158.0.8127.36/win64/chrome-win64.zip" -o "lab-local\chrome-win64.zip"
tar -xf "lab-local\chrome-win64.zip" -C "lab-local"
set "C2C_CHROME_EXECUTABLE=%CD%\lab-local\chrome-win64\chrome.exe"
"%C2C_CHROME_EXECUTABLE%" --version
```

Replay the live failure class first. This candidate should exit 0 with `PASS`. It requires eight failed capability attempts, the same setup checkpoint after recovery, one deployment and independent verification of the first save.

```cmd
set "REDOWN_VIRGIN_CASE=capability-outage"
call "%P2%\part2-lab.cmd" virgin >"lab-local\outage-candidate.json" 2>"lab-local\outage-candidate.log"
echo Exit code %ERRORLEVEL%
type "lab-local\outage-candidate.json"
```

For the before/after control, use the new fixture script against the unmodified reference runtime. It should exit nonzero with `worker-prepared`, `TRANSPORT_UNAVAILABLE`, eight failures and a timeout waiting for autonomous native registration.

```cmd
git worktree add --detach "%TEMP%\redown-recovery-baseline-4991629" 4991629a86705f8920280a26a09a898a538e7d33
cd /d "%TEMP%\redown-recovery-baseline-4991629"
copy /y "%REDOWN_ROOT%\scripts\test-right-click-readiness-browser.mjs" "scripts\test-right-click-readiness-browser.mjs"
npm ci --ignore-scripts --no-audit --no-fund
npm run build:extension
mkdir lab-local
set "REDOWN_EXPECT_NO_RECOVERY=1"
call "%P2%\part2-lab.cmd" virgin >"lab-local\outage-reference.json" 2>"lab-local\outage-reference.log"
echo Expected nonzero exit code was %ERRORLEVEL%
type "lab-local\outage-reference.json"
set "REDOWN_EXPECT_NO_RECOVERY="
cd /d "%REDOWN_ROOT%"
```

Run both campaigns and the focused interruption and customer-action variants. Preserve each run's `summary.json` and `progress.ndjson` plus `observations.json` for the paired Laboratory. The printed receipt locates them.

```cmd
set "REDOWN_VIRGIN_CASE=capability-outage-restart"
set "REDOWN_VIRGIN_OUTAGE_HOLD_MS=65000"
call "%P2%\part2-lab.cmd" virgin >"lab-local\outage-restart.json" 2>"lab-local\outage-restart.log"
set "REDOWN_VIRGIN_CASE=capability-outage-concurrent"
set "REDOWN_VIRGIN_OUTAGE_HOLD_MS=125000"
call "%P2%\part2-lab.cmd" virgin >"lab-local\outage-concurrent.json" 2>"lab-local\outage-concurrent.log"
set "REDOWN_VIRGIN_OUTAGE_HOLD_MS="
for %S in (capability-outage-worker-restart capability-outage-source-gone capability-outage-revoked activation-closed public-alternative route-lost-ack) do (set "REDOWN_VIRGIN_CASE=%S" & call "%P2%\part2-lab.cmd" virgin >"lab-local\%S.json" 2>"lab-local\%S.log")
set "REDOWN_VIRGIN_CASE="
set "REDOWN_VIRGIN_SEED=281126"
set "REDOWN_VIRGIN_CASES=100"
call "%P2%\part2-lab.cmd" virgin >"lab-local\virgin-100.json" 2>"lab-local\virgin-100.log"
py -3 -m venv lab-local\.venv
lab-local\.venv\Scripts\python.exe -m pip install -e 11.25.2026\live-python-lab\python
call "%P2%\part2-lab.cmd" right-click --seed 271127 --cases 100 --timeout-seconds 2400 >"lab-local\established-100.json" 2>"lab-local\established-100.log"
```

The Windows browser fixture uses the installed extension and production registrar dispatch with local Workerd/R2. Physical Windows menu input and the provider are distinct acceptance steps. Trusted API clients can read `inspectCloudflare` with empty parameters through the existing scoped host. [API contract](../../../docs/api/API-COMMAND-REFERENCE.md)

## Owner's live virgin-account acceptance

1. Keep the recovered installation intact. Use a separately authorized Cloudflare account with activated R2, zero R2 buckets and no ReDown Worker or destination. Use a disposable Chrome profile.
2. Build with the Windows commands above. Start Chrome for Testing and use **Developer mode → Load unpacked** in `chrome://extensions` to select `%REDOWN_ROOT%\dist\click2cloud`.
3. Click **Connect to Cloudflare** and complete the normal authorization. If R2 needs activation, use **Activate R2** and complete that provider step. Dismiss Welcome with **Thanks!**, **Skip**, or **×**. Close the Shelf.
4. Use physical mouse input on the first source page and choose the native Cloudflare save action once. Allow preparation and recovery. Record post-Connect intervention count and whether the original click completes at the exact `redown` root with a verified Archive receipt. Record any genuine extra permission or account choice.
5. Independently download the actual saved object from the Cloudflare R2 dashboard. Put the result at the comparison filename below. Record the actual key, byte count, matching hashes and `fc /b` result.
6. Close that Chrome profile, reopen it with the same path, open the second source and make one new physical save. Repeat the independent download and comparison. Confirm the destination and existing infrastructure are reused.

```cmd
curl.exe -fL "https://www.ietf.org/rfc/rfc2606.txt" -o "lab-local\owner-source-rfc2606.txt"
curl.exe -fL "https://www.ietf.org/rfc/rfc3986.txt" -o "lab-local\owner-source-rfc3986.txt"
start "" "%C2C_CHROME_EXECUTABLE%" --user-data-dir="%TEMP%\redown-recovery-live-20261129" "chrome://extensions" "https://www.ietf.org/rfc/rfc2606.txt"
certutil -hashfile "lab-local\owner-source-rfc2606.txt" SHA256
certutil -hashfile "lab-local\owner-download-rfc2606.txt" SHA256
fc /b "lab-local\owner-source-rfc2606.txt" "lab-local\owner-download-rfc2606.txt"
start "" "%C2C_CHROME_EXECUTABLE%" --user-data-dir="%TEMP%\redown-recovery-live-20261129" "https://www.ietf.org/rfc/rfc3986.txt"
certutil -hashfile "lab-local\owner-source-rfc3986.txt" SHA256
certutil -hashfile "lab-local\owner-download-rfc3986.txt" SHA256
fc /b "lab-local\owner-source-rfc3986.txt" "lab-local\owner-download-rfc3986.txt"
```

## Remaining acceptance

- Live acceptance with a separate virgin account, production extension grants, exact destination and byte readback, and a subsequent physical save after restart.
- Installed Windows physical input and the inherited browser CI gates listed in the previous handoff. The previously verified four-bucket campaign remains reference evidence. [Prior acceptance and CI](HANDOFF_VIRGIN_ACCOUNT.md)
- Original SECURE archive and transport cause. A sanitized per-attempt timestamp, Fetch error category or HTTP status, route acknowledgement and the subsequent reachability time would narrow the remaining hypotheses.
- Part 2B.2 durable admission for native source intents before remote acceptance. Part 2B.3 retains the existing Queue Retry controls and screenshot retry gate. No checkpoint advancement or production release is part of this handoff.
