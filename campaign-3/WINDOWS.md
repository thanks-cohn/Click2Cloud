# Twelve Windows smoke attempts

**Blocked on the cloud host.** Use a dedicated, authorized English-language Chrome profile on the primary Windows display. Keep both accepted installations intact. Use a new private directory for this qualification. Do not reuse a profile with an unresolved save. Never bypass a managed installation policy.

The branch's last instrument update was 5c4cee98. Kit 0.1.20 still pins 0.1.17 in plan14.py. Both acquire.verify_build and chrome_images.Driver.start check the version and hashes. [windows-kit.mjs](windows-kit.mjs) copies the instrument into a new temporary folder, sets only the copied BUILD value to the test target 0.1.18.30 and supplies its actual receipt and members. The Python sources in Git are unchanged. The installed hash checks still apply. The current release is an internal candidate.

## Prepare once from repository root in PowerShell

Use Node 24 and Python 3 with the Windows dependencies supported by the kit. Keep this same terminal open. Use a path without spaces for the private profile or retain the quoting below. Quit the dedicated browser when finished. Its debugging port is local and temporary. Do not expose it or share the user-data directory.

```powershell
$kit = node campaign-3/windows-kit.mjs
if ($LASTEXITCODE) { throw "Kit preparation failed" }
$lab = Join-Path $kit 'laboratory\agent-native\campaign13'
$env:REDOWN_LAB = Join-Path $kit 'private'
$env:REDOWN_USER_DATA_DIR = Join-Path $kit 'ChromeQA'
$env:REDOWN_CHROME = Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'
$env:PYTHONUTF8 = '1'
py -3 -m venv "$kit\venv"
$python = "$kit\venv\Scripts\python.exe"
& $python -m pip install -r "$lab\requirements.txt"
if ($LASTEXITCODE) { throw "Resolve dependencies before continuing" }
Set-Location $lab
& $python -B -c "import research,acquire; acquire.verify_build(research); print(research.BUILD)"
if ($LASTEXITCODE) { throw "Build mismatch" }
& $python -B research.py preflight
Start-Process $env:REDOWN_CHROME -ArgumentList @("--user-data-dir=`"$env:REDOWN_USER_DATA_DIR`"", "--remote-debugging-port=0", "--no-first-run")
Write-Output "$kit\redown-mini\src"
```

Adjust REDOWN_CHROME for the installed executable if necessary. In chrome://extensions enable Developer mode and load the directory printed above. Confirm ID ajppphdiamdobknpamcheohmdbdbeoal and version 0.1.18.30. In the shelf connect each authorized provider and configure the right-click destination and screenshot route to a disposable folder. Confirm Local remains available. Skip a disconnected provider. Complete the lab's requested setup and calibration before physical input. Keep one window, visible, and leave mouse and keyboard alone during each lane. No purchase is required.

## Run one lane at a time

The site, count, scroll and timing are command arguments. The viewport action has no image selection prerequisite. Preview with an extra `--preview` before executing. Save private reports outside Git. For each lane review the result and restoration before the next command. If any commit is uncertain, inspect the destination and report before doing anything else. Do not repeat it. Skip a blocked provider and continue with other ready providers when safe.

```powershell
$opts = @('--url','https://commons.wikimedia.org/wiki/Commons:Featured_pictures','--count','2','--max-attempts','2','--scroll-distance','500','--scroll-delay','1s','--timeout','40s','--max-retries','0')
& $python -B research.py run --google --right-click @opts
& $python -B research.py run --google --viewport-screenshots @opts
& $python -B research.py run --dropbox --right-click @opts
& $python -B research.py run --dropbox --viewport-screenshots @opts
& $python -B research.py run --onedrive --right-click @opts
& $python -B research.py run --onedrive --viewport-screenshots @opts
```

Retain each run's summary.md, report.json and attempts.jsonl in REDOWN_LAB/image-runs. Record verified, failed, uncertain, blocked and skipped separately with durations and independent destination readback where available. For viewport-only work use viewport_count and viewport outcomes, since the image planner totals only image actions. Share only sanitized counts, timings, failure stage and restoration status. These twelve samples cannot establish a provider reliability percentage.

## Current evidence

[Original previews](evidence/saves.txt) and [six candidate commands with timings](evidence/physical.txt) are separate. All six candidate commands exited 3 at DEDICATED_PROFILE_REQUIRED with unchanged restoration. No physical interaction occurred. Each provider has two unattempted right-click saves and two unattempted viewport captures. The raw instrument reports six blocked image slots and three interrupted viewport lanes. Aggregated against the requested workload, 12 planned, 0 attempted, 0 verified, 0 failed deliveries, 0 uncertain and 12 skipped due to preflight. Durations are CLI elapsed time only. Native Chromium also [denied unpacked installation](evidence/native.txt). Browser fixtures and the owner's previous Google Drive and Local observations are separate from these results.
