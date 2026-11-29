# ReDown virgin-account handoff

The November 29 follow-up covers the live `TRANSPORT_UNAVAILABLE` incident, autonomous recovery qualification and current Windows CMD reproduction. [Autonomous onboarding recovery handoff](HANDOFF_AUTONOMOUS_ONBOARDING_RECOVERY.md)

**Branch** `codex/redown-11-28-2026-virgin-account-onboarding`

**Implementation checkpoint** `428a6b6ab87ea37b73a93c691ef9d01f089d8db7`

**Diagnostic ratchet checkpoint** `7e102108ea3aae36b57c8cb848e454bc144182a9`

**Parent checkpoint** `f276e1996c3c66a13d9b89fd1543e7381289131e`

The candidate joins both deliveries of the OAuth callback and continues the verified GUI Connect in the background through private bucket setup, Worker deployment or reuse, exact-binding verification and native registration. A first click received during preparation joins that work and keeps the intended account, source and operation. A saved destination always takes precedence. No live resources were written to during this session. [Feasibility and incident findings](VIRGIN_ACCOUNT_FEASIBILITY.md)

## Qualification checkpoints

| Layer | Result |
| --- | --- |
| Full and focused JavaScript | 893/893 and 757/757 after the diagnostic vocabulary update. |
| Right2Cloud and Python | 49/49 Right2Cloud. 29 Python passed with two Windows-only skips. |
| Established-account Laboratory | 100/100 on the candidate, seed `271127`, using the paired Linux relay, production registrar and signed Workerd/R2. Hosted Windows continuation also passed its 44-case set and Cases 52, 65 and 83. |
| Seeded virgin-account Laboratory | 100/100 in installed Chromium, seed `281126`, with 100 terminal checkpoints matching the final receipts. Independently reopened the first save in 94 cases. The remaining six correctly refused a pre-existing public bucket. Ordinary fresh cases had zero additional setup interventions. The activation, account choice, permission correction and explicit recheck cases exercised their disclosed recovery actions. |
| Linux physical native Chrome input | Virgin immediate save to the verified root, same-profile restart and one publication of the original click. Independent bytes matched. Isolated established Simple, Narrow and Depth each passed first physical native save to the exact nested file. All used pinned Chrome for Testing and local Workerd/R2. |
| Portable manifest | Chromium passed ordinary export and Save, exact round trip across all three modes, restart-resumed import, preservation, one-click provisioning and Apply, and picker cancel. API tests cover authorized unique mapping and refusal when matches or grants are ambiguous. The scoped CLI export smoke returned the canonical manifest and preserved its exact nested prefix. |
| Filename search | All seven candidate browser gates passed. The 320px header now retains the required six-pixel inset without moving the nav or theme controls onto different rows. |
| CURRENT and connection lifecycle | IndexedDB/native-authority recovery and the current boot/login and verified workflow fixture reruns passed locally. The hosted composite step includes additional gallery and composition checks. |

[Machine-readable candidate evidence](VIRGIN_ACCOUNT_EVIDENCE.json) · [Hosted candidate qualification](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46230254202) · [Hosted boot-selector follow-up](https://github.com/thanks-cohn/Click2Cloud/actions/runs/46230566800)

### Remaining browser CI

| Existing check | Candidate finding |
| --- | --- |
| Live History burst regression | The test selects the retired top-level History button and then its former direct result stream. Port the pagination, source privacy, export, focus and burst assertions to the Archive and the current Queue/accounting events. |
| REDOWN P1 Shelf appearance and isolation | The fixture rejects the approved seventh Chrome theme. Partial local selector reconciliation exposed additional stale title, branding and direct-navigation assumptions. Preserve geometry, provider isolation and appearance persistence assertions when porting them. |
| REDOWN filename search in the Shelf | Candidate local pass with the one-pixel inset repair. The hosted candidate check passed. |
| CURRENT persistence and native-authority regression | The selected CURRENT recovery, standard boot, 50-reload, and verified login/save/restart fixtures passed. Current Shell selectors were reconciled for those suites. The composite hosted step remains open. Locally, the historical loss fixture reproduced its expected result. Temporary selector updates exposed a 50.5px landscape gallery frame shift and a disabled File Explorer control in the older Narrow fixture. The existing assertions remain in place. |
| Installed Chrome screenshot save and retry | A candidate rerun reproduced verified native capture and two confirmed outputs of a three-target run, then reached the old grouped History selectors. The reference follow-up confirmed the recoverable output lacks a Queue Retry control and the direct API retries only that exact output. Keep the blocked-output UI gate for its Part 2B.3 recovery checkpoint. |
| Compare palette and layout browser evidence | The current comparison rejects the seventh theme and uses old provider and Archive controls. Initial current-side palette/font persistence checks passed after local selector reconciliation, and the remaining comparison is open. Preserve the pinned historical side and qualify the current side independently. |

The seed orders 16 fault and lifecycle variants across isolated profiles. The installed suite uses Chrome's real packaged service worker, application and registrar. Interactive Cloudflare authorization and management responses are fixtures. The physical Linux run adds OS-level input. Earlier development runs exposed an activation API status mismatch and a welcome rendering race. The full final campaign includes both paths.

## Windows CMD reproduction

Start in an existing clone. Use a new worktree and new browser profiles. Run each command separately and stop on a nonzero exit. The disposable Laboratory does not need Cloudflare credentials.

```cmd
git fetch origin refs/heads/codex/redown-11-28-2026-virgin-account-onboarding
git worktree add --detach "%TEMP%\redown-virgin-acceptance" FETCH_HEAD
cd /d "%TEMP%\redown-virgin-acceptance"
git rev-parse HEAD
git log -3 --oneline
npm ci --ignore-scripts --no-audit --no-fund
npm run check:api-docs
npm test
npm run build:extension
mkdir lab-local
```

Use Node 22 or newer, Python 3 and OpenSSL. OpenSSL can come from Git for Windows. Run `where openssl` and `openssl version` before launching the browser fixture. If Git is installed at its conventional location and OpenSSL is absent from PATH, run this in the same CMD window.

```cmd
set "PATH=%ProgramFiles%\Git\usr\bin;%PATH%"
where openssl
```

Run the original established-account campaign on the candidate and preserve its structured receipt directory.

```cmd
set "P2=11.25.2026\alpha-three-runs\02-universal-cloud-compatibility"
py -3 -m venv lab-local\.venv
lab-local\.venv\Scripts\python.exe -m pip install -e 11.25.2026\live-python-lab\python
set "NODE_OPTIONS=--trace-warnings"
call "%P2%\part2-lab.cmd" right-click --seed 271127 --cases 100 --timeout-seconds 2400 1>lab-local\established-candidate.json 2>lab-local\established-console.log
echo Exit code %ERRORLEVEL%
type lab-local\established-candidate.json
set "NODE_OPTIONS="
```

Use Chrome for Testing so an isolated test binary can load the unpacked candidate. The pinned build below matches the hosted Linux browser version used to qualify the extension.

```cmd
curl.exe -fL --retry 3 "https://storage.googleapis.com/chrome-for-testing-public/158.0.8127.36/win64/chrome-win64.zip" -o "lab-local\chrome-win64.zip"
tar -xf "lab-local\chrome-win64.zip" -C "lab-local"
set "C2C_CHROME_EXECUTABLE=%CD%\lab-local\chrome-win64\chrome.exe"
"%C2C_CHROME_EXECUTABLE%" --version
set "REDOWN_VIRGIN_SEED=281126"
set "REDOWN_VIRGIN_CASES=100"
call "%P2%\part2-lab.cmd" virgin 1>lab-local\virgin-candidate.json 2>lab-local\virgin-console.log
echo Exit code %ERRORLEVEL%
type lab-local\virgin-candidate.json
```

The test opens one disposable persistent profile per case and prints its receipt directory. Keep `summary.json`, `progress.ndjson` and the redirected log. To replay an individual variant, set `REDOWN_VIRGIN_CASE` to `fresh`, `activation`, `opaque`, `lost-ack`, `restart`, `permission`, `multiple`, `transient`, `concurrent`, `expired`, `unrelated`, `existing`, `public`, `nested`, `depth` or `reinstall`. Clear it with `set "REDOWN_VIRGIN_CASE="`. This Windows browser fixture exercises the installed product's registrar delivery and signed local Workerd/R2. Windows physical input must be exercised through the next steps.

## Owner acceptance with real Cloudflare and physical input

Use the preserved virgin account or a newly authorized equivalent with no pre-existing ReDown resources. Do not clear or repurpose the reference profile. If the preserved account already contains resources from earlier attempts, record that condition and use a separately authorized virgin account for the zero-resource gate.

1. Privately record the starting Cloudflare R2 activation status and counts of buckets, Workers and account subdomain presence. Keep dashboard account identifiers local.
2. Open a disposable Chrome profile with the unpacked directory `dist\click2cloud`. Enable Developer mode in `chrome://extensions`, load the folder, and verify version `0.3.32.6` and the registered extension identity in the built manifest. Keep the previous profile available.
3. In ReDown, use **Connect to Cloudflare** and complete the provider authorization. If R2 is inactive, use **Activate R2**, complete provider checkout, then return to ReDown. Leave the browser open through the start of preparation. Record any account choice or further provider action.
4. Dismiss **Welcome to ReDown!** with Thanks, Skip or ×. Close the Shelf. With physical mouse input, right-click the source page and choose the native Cloudflare save action immediately after authorization returns. Use one click for the first accepted attempt. Verify the Shelf does not need to reopen, the operation goes to the authorized `redown` root, and the verified outcome appears in Archive. If preparation finishes rapidly, repeat the timing-specific trial with a separate authorized virgin fixture profile.
5. In the Cloudflare dashboard, independently download that exact object to a new local file. Compare it byte-for-byte with the source reference. Retain only the redacted key, byte count, SHA-256, result, and extra intervention count when sharing this evidence.
6. Close the disposable Chrome profile, reopen it with the same profile path, and physically right-click a different known source. Verify the exact new key and downloaded bytes. Confirm the same account infrastructure was reused and the welcome did not recur.

```cmd
curl.exe -fL "https://www.ietf.org/rfc/rfc2606.txt" -o "lab-local\owner-source-rfc2606.txt"
curl.exe -fL "https://www.ietf.org/rfc/rfc3986.txt" -o "lab-local\owner-source-rfc3986.txt"
start "" "%C2C_CHROME_EXECUTABLE%" --user-data-dir="%TEMP%\redown-virgin-owner" "chrome://extensions" "https://www.ietf.org/rfc/rfc2606.txt"
certutil -hashfile "lab-local\owner-source-rfc2606.txt" SHA256
certutil -hashfile "lab-local\owner-download-rfc2606.txt" SHA256
fc /b "lab-local\owner-source-rfc2606.txt" "lab-local\owner-download-rfc2606.txt"
certutil -hashfile "lab-local\owner-source-rfc3986.txt" SHA256
certutil -hashfile "lab-local\owner-download-rfc3986.txt" SHA256
fc /b "lab-local\owner-source-rfc3986.txt" "lab-local\owner-download-rfc3986.txt"
```

Running the download checks requires putting the actual owner-downloaded R2 objects at the two indicated destination filenames. If Chrome supplies a different object key, verify the exact key from the save receipt. The externally authorized acceptance remains open until both physical clicks and both independent byte comparisons pass.

## Portable manifests

Customer import uses Upload and a single Apply. When the displayed plan can satisfy all bindings, Apply provisions the reviewed missing locations and commits through the existing API. If some locations remain unresolved, the durable draft is retained. Existing destinations and preferences remain the default. Export opens the ordinary browser Save flow from the user gesture.

Advanced API owners are `previewMenuManifest`, `inspectManifestBindings`, `provisionMenuManifest`, `commitMenuManifest`, `getMenuManifestDraft`, `undoMenuManifest` and `exportMenuManifest`. Inspection is the dry run, with optional `autoMap`, explicit `mapping`, replacement policy, and preference restoration. Automatic mapping inspects up to 64 exact account/bucket comparisons. Larger plans can use explicit mappings. `provisionMenuManifest` requires the reviewed plan and provision authority. `commitMenuManifest` accepts partial activation and a revision fence. Read the operation receipts and pending draft before repeating an interrupted operation.

```cmd
node scripts\agent-client.mjs --help
node scripts\agent-client.mjs trusted-host.mjs --method inspectManifestBindings --params-file manifest-inspection.json
```

The trusted host module is the existing in-process API integration with scoped grants and host-owned confirmation. The params file is JSON containing the draft ID and chosen options. [Programmatic contract](../../../docs/api/API-COMMAND-REFERENCE.md)

## Remaining acceptance

- Capture the real virgin extension OAuth grant and provider responses. The authorized connector only established read capability against an established account. It cannot substitute for the registered extension's production authorization.
- The original virgin RAW/SECURE incident archive and four-bucket reference manifest were unavailable. If available, share a sanitized event table with occurrence times, HTTP status, numeric provider codes, grant presence, phase and final result. Keep account identities, full URLs and raw credentials local.
- Account provisioning survives browser restart after verification. A first click already waiting in memory cannot survive browser process exit before durable job ownership. The original-source scheduler and individual job recovery remain their assigned Part 2B.2 gates.
- The screenshot Queue Retry control for a recoverable blocked output remains a known Part 2B.3 recovery defect. The reference verified only the exact direct-API retry. Do not advance the continuation out of unaccepted prerequisites.

[Original 2B.1 acceptance](FINAL_ACCEPTANCE_2B1.json) · [Execution index](PART_2_EXECUTION_INDEX.md)
