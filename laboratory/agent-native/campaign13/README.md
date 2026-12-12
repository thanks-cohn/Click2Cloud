# ReDown Mini research kit 0.1.11

**Campaign XIV Windows candidate. Physical qualification is open.** The extension stays at 0.1.10. The kit can plan all 42 inherited journeys and run the photo-v2 acquisition workflow. A Full Journey Suite run does **not** complete all qualification. It retains every exclusion, unstarted case and missing witness in the report.

Start here for operation. See [the audit and unresolved work](AUDIT.md), [all 17 requirements](requirements14.json), [42 journeys](coverage.tsv), [source and event lookup](knowledge.json), [the research notes](KNOWLEDGE.md) and [the controlling request](../CAMPAIGN-XIV-REQUEST.md). The repository folder remains named campaign13 so the original launchers, fixtures and cross-references still work. [Historical XIII commands](XIII.md) apply only to that revision and its original ZIP. Keep the old installation, evidence and private configuration separate.

## Clean install or upgrade

1. Check the ZIP with `certutil -hashfile redown-mini-0.1.11-research-kit.zip SHA256` against the published checksum. Extract into a **new** short writable directory such as `C:\Lab14`. Do not overlay XIII, move Chrome credentials or copy a different computer's private directory. Keep at least 320 MiB free before installation, plus space for the planned test. Close the launcher and return to the untouched previous folder for rollback after reconciling pending state.
2. Use Windows 10/11 x64, Python including Tk, venv and the py launcher. The target is CPython 3.14.7. From CMD in the extraction root run `launch.cmd preflight`. First launch verifies the kit and installs pinned dependencies into .venv with pip caching off. Check the reported toolkit, then run `.venv\Scripts\python.exe -m pip check`. A successful bootstrap does not verify input, Chrome, the account or the site. Linux users can run `sh launch.sh preflight` and the controlled checks. The new accessibility observer requires Windows. The old X11 driver remains in the XIII path.
3. Use an isolated, already authorized **test** Chrome 116+ profile and test content only. Keep the existing Mini 0.1.10 if installed. If genuinely needed, use Developer mode → Load unpacked → redown-mini/src in the extracted folder. Check ID `ajppphdiamdobknpamcheohmdbdbeoal` and version. Do not load Regular or a second copy. Respect installation policy. Assign Alt+Q, Ctrl+Shift+Y and Ctrl+Shift+8 at chrome://extensions/shortcuts. Pin the extension for visible badge observations. No automatic Connect, sign-out or consent.
4. Choose an isolated local Downloads root for this test installation, turn off Save As prompts and keep other transfers idle. Use a different directory per machine. File IDs and before/after snapshots delimit runs within it. For stronger isolation choose a fresh root in Chrome and Setup between runs. Use a plain-text or empty clipboard, one primary display and an unlocked interactive desktop. Use English Chrome, an unoccluded window, default Concurrency policies and the intended enabled Right Click + items. Leave the Shelf closed. No remote input, private tabs, lock screen, simultaneous user input or mixed test traffic. Keep the same window, scaling and profile through restoration.
5. Run `launch.cmd` and open **Setup → Starting Extension State**. Mark the actual saved screenshot destinations, routing mode and dedicated directory. The confirmation distinguishes unknown from intentionally all off. Saved means no active imported rules. Paused means the existing Shelf says “Resume imported rules”. Active imported rules or unknown states block ordinary runs. Keep previews, rule changes and Undo experiments in disposable profiles. Timing and Drive have separate pages. Confirm the installed Chrome version. Setup writes a .redown-test marker and private JSON. CLI alternative after review is `launch.cmd setup private\installation.json`. A migrated XIII declaration requires confirmation. Use one extraction per dedicated profile or set REDOWN_LAB to a separate absolute private path before launching.
6. Open [the research catalog](https://thanks-cohn.github.io/ReDown-Research-Site/) in the dedicated window. Select Images, All formats, clear search, return to the top and wait for 1,040 resources. Close the viewer. Check that Machine Vision can expose green markers and Windows can read controls. The initial preference is recorded. Run `launch.cmd pin` to check live raw bytes before a pilot. If a pin fails, check network and deployment. A controlled reload of the correct site is reasonable for stale browser content. Stop on persistent disagreement. Never substitute downloaded reference files.

## First two photos

The CMD lines below are independent commands. In the GUI Research Console omit `launch.cmd`. Direct CLI starts after the preflight and delay. The default delay is 30 seconds. Focus the designated Chrome tab during handoff. The tool will not steal focus. Use the Preview button in Acquire, or append `--preview`. Verify planned routes, count, file budget and timing before running. Capture creates real files.

```cmd
launch.cmd acquire --sequential --count 2 --kind all --route general --preview
launch.cmd acquire --sequential --count 2 --kind all --route general
launch.cmd acquire --sequential --count 2 --kind original --route general --format png
launch.cmd acquire --sequential --count 2 --kind original --route general --format webp
launch.cmd acquire --sequential --count 2 --kind thumbnail --route general
launch.cmd acquire --sequential --count 2 --kind screenshot --route redown --clean
```

Start with the first two commands. Inspect six independently observed outputs, the History joins and restoration before widening coverage. The first two unfiltered records are external JPEGs. Verify local variants separately. The original and thumbnail commands use the native menu. The screenshot command uses Alt+Q and an independent visible-tab pixel reference. Clean mode physically disables markers for the capture and restores them when safe. No resource crops or OCR setup are required by the Windows path. Inaccessible controls, unreadable labels or missing markers block the run.

| Alias | Provider | Expected parent | Native label |
|---|---|---|---|
| general | Local | Downloads root | General Downloads |
| redown | Local | Downloads/ReDown | ReDown Folder |
| general-cloud | Google Drive | My Drive root | General Cloud |
| redown-folder | Google Drive | My Drive/redown | ReDown Folder |

The Setup checkboxes declare a baseline. They do not enable menu items. A mismatch is reported before acquisition. Correct the declaration or deliberately choose **Match starting state** to authorize alignment. CLI equivalent is `run --journey J00 --match-start`. The confirmed baseline becomes the restore target. Switching uses the Screenshots card only, one changed row at a time. The Shelf persists each change automatically. There is no Save button. Repeat --route for an explicitly planned multi-output screenshot. Only one native leaf is clicked per save. No menu, rate, imported rule, account or provider fallback is applied.

## Drive read-only witness

Local requires no cloud configuration. An existing ReDown login and a chat connector are insufficient to establish independent file visibility on the test machine.

* Use a dedicated test account. With an organization-approved separate OAuth client and manual consent, request `https://www.googleapis.com/auth/drive.metadata.readonly` for native validation. This allows reading metadata across the authorized Drive, including names. A separate drive.file grant may not see ReDown files. For screenshot comparisons only, explicitly approve `https://www.googleapis.com/auth/drive.readonly` and select content verification. That scope can read **all** files visible to the account. Do not use a personal or production account. The kit has no OAuth broker or renewal service.
* In that client's read-only interface obtain the permission ID from Drive v3 about.get with fields=user(permissionId), root ID from files.get(root), and the existing managed redown folder ID if testing it. Confirm its parent. Select one existing ReDown UUID-named test output with a SHA-256 checksum for the visibility probe. If absent, create a dedicated test output manually outside measured work. Enter only these IDs, available MiB and exclusive-slot consent under Setup → Independent Drive verification. Never enter tokens in Setup fields, command flags, scripts, manifests, exports or chat.
* Use **Test saved Drive visibility** or `launch.cmd witness`. Enter a fresh separate read-only access token in the hidden prompt. The test checks identity, parent and probe visibility. The result includes a pseudonymous account and mode. Use the witness checkbox or --drive-witness for each cloud run. One token may serve the whole run in memory. On expiry or denial reconcile outstanding writes, obtain a fresh grant from the approved client and recheck visibility. Close the launcher to release its process, clear witness IDs in Setup to disconnect locally and revoke the independent client in Google Account permissions. Leave the extension login intact.
* Serialize shared parent tests across computers. Reserve an exclusive slot through final listings and recorder reconciliation. No local lock coordinates other machines. Overlapping or unrelated writes invalidate attribution. Use separate verified accounts for parallel work. A grant lacking visibility, an expired token, a missing checksum, blocked readback or a partial listing leaves proof open.

```cmd
launch.cmd acquire --sequential --count 2 --kind original --route general-cloud --retry=1000ms --drive-witness
launch.cmd acquire --sequential --count 2 --kind all --route redown-folder --drive-witness
launch.cmd acquire --sequential --count 2 --kind all --route general-cloud --drive-witness
launch.cmd acquire --sequential --count 2 --kind all --route redown
```

## Daily, full, recovery and evidence

```cmd
launch.cmd daily --route general
launch.cmd daily --route general-cloud --drive-witness
launch.cmd plan --all --retry=10s --readiness-timeout=120s --max-retries=2
launch.cmd run --all --retry=10s --readiness-timeout=120s --max-retries=2
launch.cmd run --journey J03 --journey J07 --route general
launch.cmd lookup J04
launch.cmd lookup "section 17"
```

Daily uses J00, J36, J38, J28, J07 and J03 for Local or J04 for Drive. The two-photo baseline uses the same inputs on 4, 8 and 16 GB systems. Repeat manually once daily for five days at approved nonoverlapping times. No scheduler, elevation, wake or background job is installed. Use **Daily** on a supervised interactive desktop. Aim for three consecutive independently verified days on each 8 and 16 GB machine and a comparable 4 GB baseline if storage permits. Restart an affected streak after material changes. Missing mandatory journeys still block qualification. Full Journey Suite lists every inherited case. Add --drive-witness for cloud evidence. Disruptive tests require separate consent and preparation. See [the actual coverage and intervention table](AUDIT.md).

Use the report path printed at completion. Replace RUN, SESSION and FILE below with actual paths or IDs. Preserve the whole run directory. Replaying a plan deliberately creates new files.

```cmd
launch.cmd validate private\reports\RUN\report.json
launch.cmd acquire --count 5 --route general --kind all --smoke private\reports\RUN\report.json
launch.cmd run --remaining private\reports\RUN\report.json --review RUN
launch.cmd run --replay private\reports\RUN\plan.json --preview
launch.cmd reconcile private\reports\RUN\report.json SESSION.json
launch.cmd sanitize private\reports\RUN\report.json
launch.cmd merge FILE1.json FILE2.json
launch.cmd blind private\reports\RUN\report.json
launch.cmd score private\reports\RUN\report.json observations.json
```

A larger run must match the smoke report's machine, package manifest, site, variant filter, destination and screenshot marker mode. A different Downloads directory, Drive account or parent needs a new two-photo check. Use the same dedicated directory for a smoke and its follow-up. Do not use an older package's smoke to qualify this build.

Merge accepts sanitized summaries. The days field counts UTC dates seen, including blocked attempts. Use dailyBaselines for completed two-photo days, grouped by installation and comparable workload. A changed package, account, destination, scaling, timing or settings baseline starts a separate series. Multiple passes on one day count once. A failed or incomplete daily run in the same series interrupts that day. Missing dates break the streak. Version 1 summaries retain their case counts only. Inspect the originals for failures on other series or hosts before accepting a day. No rollup certifies a release.

Pause, Resume and Stop use the existing lock and control files. The mouse-corner fail-safe remains enabled. Pause consumes the deadline. If the window changes or an outcome is uncertain, stop and inspect private/restore.json, the case journal, History and both actual targets. **RESTORE_PENDING** blocks new physical runs. Resolve any outstanding deliveries first. Close menus and the Shelf, return to the verified catalog and use `recover --review RUN` with the ID from restore.json. Add --resolved only after independently reviewing an outstanding output. Recovery rereads configuration and restores the approved choices and preference. It never repeats a save. A route, mode, revision or focus conflict requires manual review. A machine interruption can leave only a checkpoint. Preserve it even if the final report is missing.

The recorder remains owner-controlled. If authorized, start it manually before the test, stop after settlement and export complete JSON via the existing Shelf. Keep owner recordings separate. Use reconcile for exact IDs, parent and digest. This also writes the private J24 comparison with input hashes, recorder sequences and independent clock candidates. Treat ambiguous or unmatched candidates as unresolved. The inherited attach command is for XIII evidence. Store only sanitized summaries off-machine after reviewing them. Inspect the dedicated test files by UUID against outputs before any manual cleanup. Nothing is auto-deleted or uploaded.
