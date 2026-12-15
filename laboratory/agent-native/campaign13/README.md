# ReDown Mini 0.1.16 · Research Kit 0.1.19

## Start once

Extract the research kit in a new folder. Update Mini in place and point the new launcher to the existing private directory as described below. Launch **launch.cmd** on Windows or **sh launch.sh** on Linux. On the prepared desktop press **Start** once. Chrome can be closed or in the background. Leave the desktop unlocked, awake and available to the kit. Keep the pointer away from the corners. The kit uses the mouse, keyboard and text clipboard.

**Research rotation** and **Navigate automatically** are the defaults. The lab activates the prepared Chrome window, launches Chrome only when absent, selects or opens [Bungle Research Lab](https://redown-research-lab.pages.dev/), verifies the address and returns to Images / All formats. Use a dedicated English-language profile on the primary display. The normal system Chrome and its default profile are used unless configured. For a special installation, set `REDOWN_CHROME` to the executable path and, as needed, `REDOWN_USER_DATA_DIR` and `REDOWN_PROFILE_DIRECTORY` to the same Chrome launch options used for your test profile. For running Chrome, those directory options must agree with its process. The kit leaves an ambiguous window or profile alone. Manual navigation and the optional **Inspect** command expect you to focus the catalog during the delay.

**Pin ReDown before the first run** or open the Shelf first. The lab reads the actual Settings binding (default Ctrl+Shift+8) and uses a supported assigned chord or the pinned button. Keep Alt+Q assigned for captures. Preserve existing assignments.

**OneDrive** — Connect in Providers and confirm the displayed Microsoft account first. Choose Research rotation, OneDrive, Right-click only, one image and one pass. Use Screenshots only for two isolated Alt+Q captures or All for six actions. Leave the Google witness off. From laboratory/agent-native/campaign13 run `python research.py run --provider onedrive --action right-click --count 1 --campaigns 1`. Change right-click to screenshot, original, thumbnail or all. Check both settings groups after cleanup. Review the actual files in root and /redown. The extension reads bytes back and the kit retains REVIEW_PENDING until independent review. Targeted exports contain private IDs and paths.

**Dropbox** — In Mini Providers, Connect and approve REDOWN. Confirm the account, then choose Dropbox in the kit, Research rotation, Right-click only, one image and one pass. Start exercises each authorized destination and restores the original choices. The CLI equivalent is `python research.py run --provider dropbox --action right-click --count 1 --campaigns 1`. Originals, thumbnails and screenshots can also be isolated. Review History and the actual files. The kit reports REVIEW_PENDING for Dropbox, including when the extension has matched the provider checksum. A targeted private export includes file identity, revision, path and content hash. Never enter Dropbox credentials into the Drive witness.

## Isolated research

Keep **Research rotation** selected. Choose **Provider** (All, Local, Google Drive, Dropbox or OneDrive) and **Action** (All, Right-click only, Screenshots only, Originals only or Thumbnails only). Press **Start**. All + All keeps the existing rotation, beginning with SWEEP originals and screenshots, followed by the original journey order. A filter selects individual destinations. Right-click includes originals and thumbnails. An isolated All actions pass includes both and one screenshot per destination per fixture. Five distinct fixtures with two available destinations give 30 planned actions. An unavailable destination remains in the denominator. Compare like counts, formats and action sets.

Connect Google in Providers normally before Drive trials. Leave the native boxes as they are. The kit reads authorization, remembers both sets of choices, and enables missing authorized native destinations for the focused work. It leaves unrelated native leaves present and follows Chrome's actual nesting. Each focused capture uses a single checked screenshot destination. An active imported screenshot manifest blocks isolated captures. Native saves can continue. Screenshot and native settings are restored separately. A changed or unconfirmed write can leave a checkpoint for review. Avoid concurrent edits. Disable per-download prompts and use **Setup** to identify the Chrome Downloads directory if necessary.

The CLI uses the same plan. For example, try `plan --provider google --action right-click --count 3`, then replace `plan` with `run`. The action values are `all`, `right-click`, `screenshot`, `original` and `thumbnail`. The provider values are `all`, `local`, `google`, `dropbox` and `onedrive`. Use `--route` for a narrower choice. Explicit filtered journeys intersect supported kinds and destinations. A multi-provider single capture, an all-off probe or a custom script cannot promise isolated dispatch. Use All + All for those. Replay and remaining use their own recorded scope. An incompatible combination returns a filter conflict before input.

**Images** defaults to 5 per image journey. **Active seconds** defaults to 7200. Leave **Passes** empty to repeat for the selected time. For count alone, clear Active seconds and set Passes to 1 or more. Hold **F8** to stop, or press **F9** to pause or resume. The console also has Pause, Resume and Stop. Already admitted writes may settle after a limit. Reports go to `private/reports/RUN/`. After cleanup, **Export Latest** saves this run. **Choose Run** lists retained earlier runs. For optional browser evidence, start Recording Sessions in Mini before Start, then stop and export the recording yourself.

## Upgrade and rollback

Stop the old launcher, wait for settlement and close it. Back up the complete old private directory and unpacked extension files privately. Keep the same machine, Chrome profile, settings, anchors, restore marker, checkpoints, reports, streams and previous exports. Extract the kit separately. **Before launching**, set REDOWN_LAB to the original absolute private directory as shown below. Confirm the Reports path in the launcher. Without this override each kit uses its own private directory. A new empty path starts a new history. Never combine unrelated histories or run two desktop operators. For rollback, finish recovery and export using the matching new kit first. Older validators and recovery readers cannot interpret the new evidence. Stop the new kit, restore the previous unpacked files in the same directory, Reload, and launch the previous kit with the same override. Export newer evidence using its matching kit. Never discard unresolved work.

## Website

Cloudflare is preselected. Press Start normally. For another compatible photo-v2 mirror, Add its display name and HTTPS base URL or select an existing entry. Selection persists. **Edit** on a built-in creates a separate entry. For example, use `website add Mirror https://example.org/photos/` with your actual URL. Use `website list`, `website select ID` or a one-run `--website ID`. Use `website select photo-v2` to switch back. The canonical and local legacy profiles retain their original workflows.

Start snapshots the URL and resolves release-checksums.json and its inventory.json during existing site acquisition. The kit validates the supported version, declared photo count, IDs, formats, inventory digest, sizes and expected file hashes. Relative originals and thumbnails use the selected origin. Source attribution can still name S3. An unrecognized release is site-declared. A digest from that same site cannot independently authenticate it. The shipped references cover Cloudflare 2.0.1 and historical GitHub Pages 2.0.0. Replay checks the recorded URL and release when observed. A changed or unavailable historical deployment may prevent new acquisition. Existing reports remain exportable offline.

## Stop and evidence

Use Stop or hold F8 at any point, including setup, pauses and the first action. Wait for the worker to finish settlement and safe restoration. Export Latest names the returned run and time. Choose Run refreshes history, including missing, invalid and partial entries. Each export contains the entire run across all started passes. You can export during RESTORE_PENDING after the worker exits. A partial export is explicitly unvalidated and contains only available evidence. If a start record could not be written, no export can reconstruct it. Use a new filename on a volume supporting atomic hard links. The kit refuses existing destinations.

Mini Settings → **Pop Out Console** opens or raises the single console. Immediately below, **Open Console**, **Restore Console** or **Minimize Console** follows the actual window state. A window behind Chrome is still restored. Minimize preserves the interval. X ends it. Export before X if you need the old capped buffer. CAPPED keeps the last 5,000 events or 10 MiB. The next capped interval replaces disposable capped history. UNCAPPED retains its own interval subject to real storage and queue limits. Mode changes or close end the interval. Python identifies the window separately, can wheel through its event region at a settled boundary and verifies Chrome again. If unavailable, use structured exports. Recording and console are optional. For both instruments, use Settings → Debug Mode → Recording Sessions → Session Reports. Select the desired session and export JSON or JSONL during or after capture. Keep the panel open while saving. UNCAPPED needs a writable file picker. Forget requires confirmation for an ended session. Recorder files are private and can include filenames and Drive identifiers. Review them before sharing.

## Windows 11 · Command Prompt

Use a new extraction folder and the ZIP and SHA256SUMS from the same delivery. Compare the printed SHA-256 with the research-kit entry before extracting. Change the paths for your machine.

```cmd
set "LAB=%USERPROFILE%\ReDownLab-0.1.19"
set "ZIP=%USERPROFILE%\Downloads\redown-mini-0.1.19-research-kit.zip"
certutil -hashfile "%ZIP%" SHA256
mkdir "%LAB%" && tar -xf "%ZIP%" -C "%LAB%"
```

To reuse XIII or XIV, run the following **before** the first launch, replacing the example path. Use the private directory for this same test machine and profile, especially if recovery is outstanding. Back it up locally first. An active compatible venv is also detected. Keep these variables in the same CMD window when issuing commands.

```cmd
set "OLD=C:\ReDownLab-0.1.16"
set "REDOWN_PYTHON=%OLD%\.venv\Scripts\python.exe"
set "REDOWN_LAB=%OLD%\private"
cd /d "%LAB%" && call launch.cmd
```

Without a venv the launcher uses `py -3` or `python` to make one. Use Python 3.10 or newer with Tcl/Tk and pip. The Windows adapter uses comtypes, UI Automation and Win32. There is no need to replace a working Python 3.14 environment. On a small display keep the window stable. If controls are reported offscreen, maximize Chrome and check scaling before retrying.

## Linux · Shell

Use a graphical session with Python 3.10+, venv, pip, Tk, AT-SPI2, X11 input (XTEST), a working Pillow screen grab and either xclip or xsel. Use your distribution's normal package manager **only for missing components**. Example package names follow.

| System | Command for prerequisites |
| --- | --- |
| Debian / Ubuntu | `sudo apt install python3-venv python3-tk at-spi2-core xclip unzip` |
| Fedora | `sudo dnf install python3 python3-pip python3-tkinter at-spi2-core xclip unzip` |
| Garuda / Arch | `sudo pacman -S --needed python python-pip tk at-spi2-core xclip unzip` |

From the folder with both ZIPs, manifest.json, build-receipt.json and SHA256SUMS, verify and extract into a fresh directory. If using only the kit, compare its `sha256sum` to the corresponding line instead.

```sh
sha256sum -c SHA256SUMS
LAB="$HOME/ReDownLab-0.1.19"
mkdir "$LAB" && unzip -q redown-mini-0.1.19-research-kit.zip -d "$LAB"
```

For optional reuse, set these before launch or activate a compatible existing venv.

```sh
export REDOWN_PYTHON="$HOME/ReDownLab-0.1.16/.venv/bin/python"
export REDOWN_LAB="$HOME/ReDownLab-0.1.16/private"
cd "$LAB" && sh launch.sh
```

Both launchers check the packaged files and install missing Python imports in the chosen environment via pip. With a suitable existing checkout you can instead run the launcher inside `laboratory/agent-native/campaign13`. Keep the extension sources byte-identical to the build receipt. No Node installation is needed to run a campaign.

### Session and accessibility

```sh
echo "$XDG_SESSION_TYPE"
plasmashell --version
sh launch.sh inspect --delay 10 --timeout 10
```

The Plasma command applies to KDE. Focus the Chrome catalog during the delay. If Chrome's document is unavailable, enable desktop accessibility and restart the test browser normally with renderer accessibility enabled, for example `google-chrome --force-renderer-accessibility` or `chromium --force-renderer-accessibility`. On an existing X11 session you can also use `--ozone-platform=x11`. Use the executable installed on your system. The Linux adapter reads Chrome's accessible controls through the system AT-SPI library. It uses Xlib for the foreground window, PyAutoGUI for input and Pillow for capture. No browser driver is needed.

A Wayland label alone does not disable the CLI, GUI or research. XWayland may expose only part of the desktop. Missing focus, XTEST, accessible bounds, clipboard or capture prevents the affected input. Check that screen size, scaling and foreground window agree and that xclip or xsel is on PATH. Full native Wayland automation remains unverified.

On Garuda or another distro, prefer an existing native X11 session if these capabilities are missing. Log out and choose that session in the login screen's session menu. [Plasma 6.8 removed the native X11 session](https://blogs.kde.org/2025/11/26/going-all-in-on-a-wayland-future/). An optional alternative is a current distro-supported Xfce or Cinnamon X11 session alongside Plasma, selected at login. Leave KDE, updates, permissions and the current desktop intact.

## Load or update the extension

For an upgrade, extract the standalone Mini ZIP directly over the **same** unpacked directory containing manifest.json. In `chrome://extensions` click **Reload** on the existing ReDown card. Check the version and preserved settings. Never uninstall, reset or remove the card. For a first installation only, in the dedicated profile visit `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select the extracted kit's `redown-mini/src` directory (or the root of the standalone unpacked ZIP). Verify version **0.1.15** and ID **ajppphdiamdobknpamcheohmdbdbeoal**. Regular and Mini have the same identity. Use separate profiles. A managed browser can disallow unpacked extensions. Use a profile and host where this is permitted.

## Runs and timing

Type these in the console, or prefix each with `call launch.cmd` on Windows or `sh launch.sh` on Linux.

| Purpose | Command |
| --- | --- |
| Normal two-hour Start | `run` |
| First journey only, five images, no timer | `run --journey SWEEP --count 5 --campaigns 1` |
| One complete rotation with no timer | `run --count 5 --campaigns 1` |
| Native originals and thumbnails only | `run --journey J07 --count 3` |
| Limit by both passes and time | `run --count 8 --campaigns 2 --max-seconds 7200` |
| Optional profiles | `run --profile rounded --campaigns 1` or `run --all --campaigns 1` |
| Sequential Local experiment | `acquire --count 2 --kind all` |

The first journey samples distinct JPEG, PNG and WebP fixtures where available. For each image, a new right-click selects each enabled native destination separately. Then the lab selects and reads back one screenshot destination at a time before Alt+Q. Two routes each for Local, Drive, Dropbox and OneDrive give up to 80 attempts with five images. J07 follows with native original and thumbnail coverage. The catalog contains 42 registered journeys. J05 requires all eight baseline choices. J06 checks the all-off rejection on an empty saved selection. J03 and J04 require the corresponding baseline providers. The other physical handlers are J00, J08, J14, J15, J28, J32, J33, J36 and J38. Unsupported entries are listed as NO_PHYSICAL_HANDLER. Use `--all` for just the original registry. The optional Rounded and sequential modes retain their sampling patterns.

An explicit count or campaign cap alone has no time limit. A time limit alone repeats the selection. Startup, pauses and restoration are outside active seconds. Counts apply only to image journeys. If fewer distinct fixtures exist, the report records the shortfall. Estimates assume available routes and never impose a deadline. The active case records its selected images and progress. Failures, unsettled actions and remaining work stay separate. `--navigation manual` is optional.

Use `run --help` for the CLI and `plan` or `run --preview` for the effective plan. Timings accept units such as `500ms` or `0.5s`. Delay, handoff and total time also accept bare seconds. Optional delays and settling times can be zero.

| Flag | Default | Purpose |
| --- | --- | --- |
| `--max-seconds` | 7200 on ordinary Start | Active session ceiling |
| `--delay`, `--timeout` | 10s, 10s | Initial delay and Chrome handoff timeout |
| `--menu-settle`, `--menu-timeout` | 2s, 5s | Initial menu settling and observation per level |
| `--submenu-settle` | 1s | Delay after hovering a parent |
| `--view-timeout`, `--shelf-timeout` | 12s, 4s | Fixture and Shelf readiness |
| `--settings-settle`, `--readiness-timeout` | 400ms, 120s | Stable choice readback and change settlement ceiling |
| `--screenshot-settle` | 500ms | Allow capture before reopening the Shelf |
| `--history-timeout`, `--output-timeout` | 15s, 3s | Terminal receipt and independent output observation |
| `--retry`, `--max-retries` | 10s, 2 | Retry spacing and additional safe attempts |
| `--poll-interval`, `--ui-settle` | 160ms, 200ms | Observation interval and control settling |
| `--action-delay` | 0s | Extra delay before each action for slow motion |

Example after verifying your desktop with the defaults

```text
run --journey J07 --count 2 --delay 0 --menu-settle 500ms --menu-timeout 2s --submenu-settle 0.5s --retry 750ms --max-retries 1
```

Use `--downloads "PATH"` for a custom Chrome download directory. Optional `--max-files`, `--disk-mib`, `--reserve-mib` (default 192 MiB available RAM and free disk) and `--requests` bound admission. File and byte totals use completed receipts plus separate local artifact sizes. Unknown rules fan-out and a last file can exceed an estimate. Request counts cover the lab's own site and witness HTTP calls. Browser and provider traffic is separate. Plan for screenshot sizes, existing files and cloud space. Watch available RAM on 4 GB systems.

Machine-local evidence defaults to `private/reports/RUN/`. The redacted export includes timestamps, IDs, coverage, results, file evidence and artifact hashes. Supply the raw report path to select a run or omit it to export the latest. Choose a fresh output name. These examples use local filenames for the owner's manual recorder export.

```text
export --session recorder.json --out research.json
export --session recorder.json --targeted --out drive-review.json
validate private/reports/RUN/report.json
reconcile private/reports/RUN/report.json recorder.json
```

The browser recorder defaults to four hours and eight retained sessions. Export prior sessions before reaching capacity. Detail decreases after 16,000 events, with a 20,000-event session limit. For long research, export completed sessions and manually start another as needed. Missing, reduced or partial recorder coverage does not interrupt the lab. Export without `--session` if recording stopped or a file is unavailable. Look at the recorder's state, gaps and warnings before relying on any pair.

Local verification correlates destination, operation and output IDs, filename, byte count and SHA-256 with History. Screenshots must decode as PNG and include dimensions. Visual fidelity is NOT_CHECKED. Unknown badges allow a native menu probe. The lab only selects an observed enabled leaf. Confirmed disconnection skips that cloud route. A pending write blocks overlapping work until attributable. Unrelated routes and read-only journeys can continue. A terminal cloud receipt is **REVIEW_PENDING** until independently checked. Source SHA-256 describes what Mini sent. **MATCHED** means corroboration by the recorder. The default retrospective mode needs no additional token. A separately configured independent read-only witness is optional with `--drive-witness`. No kit command automatically uploads reports or invokes a connector.

Keep the targeted export private. It includes available Drive object, requested parent, provider parent, operation and output IDs, filenames, sizes, source evidence and run times. For authorized review use exact object IDs in the right account. Check the parent, size and available checksums, allow for delayed visibility, and never infer missing IDs, bytes or pixels from names or time alone. Later presence cannot establish pre-run absence or exact causality.

**Recovery**. Inspect both `domains.native` and `domains.screenshot` in the private restore marker. Each records the baseline, last owned values, revisions, pending intent and restoration result. Preserve the marker if another edit, interrupted write or missing readback prevents safe rollback. Check the current Shelf and History against the marker. A conflicting edit belongs to the owner. Never delete the marker to force another Start. Ordinary Start preserves an unresolved marker as `prior-restore.json` in the new run before changing it. The lab checks reversible preferences and History and continues distinguishable work. After losing focus or a tab, it reacquires the verified target and fixture. A closed browser can be relaunched while the run is active. A pending click or Alt+Q is never blindly repeated. A changed owner setting or uncertain write may leave `RESTORE_PENDING` for review. To run only recovery, use `recover --review RUN`. Add `--resolved` only after independently accounting for all outstanding writes. A normal cloud REVIEW_PENDING needs no recovery command.

Maintainers can reproduce both ZIPs with `python package14.py NEW_DIRECTORY SOURCE_COMMIT` from this directory in the repository. Use the source commit in manifest.json. The packager reads tracked Git blobs including the existing XIII test library, checks the extension receipt and refuses to overwrite different release bytes.

## Recover & Reset

Pause preserves the current run. Resume continues it. Stop or F8 interrupts and allows settlement. **Recover & Reset** stops an active or paused run, waits for exclusive ownership and reviews the current marker without repeating a click or screenshot. The Research Console accepts `reset`. From the extracted directory use `call launch.cmd reset` or `sh launch.sh reset`. No run ID is required. Ready with UNCHANGED / NOT_CHECKED means the instrument is idle, without a Chrome readiness claim. Keep workload, recording and private evidence. Reset never ends a recording.

For RESTORE_PENDING use the original private directory. Confirm the original Chrome profile and provider accounts. Focus the original Bungle catalog with Images, All formats, no search and the Shelf already open. Expand Save evidence in History for outstanding rows. After reviewing the displayed run, confirm the same-profile dialog or use `reset --same-profile` and switch to Chrome within three seconds. This flag attests only to the profile and accounts, never to completion of a save. Reset accepts the 0.1.15 and 0.1.16 Shelf contracts. Ordinary successor campaigns require 0.1.16. Journal v2 identifies the machine directory, not a Chrome profile. Do not confirm if unsure.

Check both domain results, original run ID and reset evidence folder in the console. VERIFIED / CATALOG_VERIFIED means settings and catalog readback succeeded. Recheck current login and workload before Start. Needs review or Blocked means stop and follow the reported guidance. Preserve the marker, originals and all reset subdirectories. Check every outstanding operation and output ID against History and files before manual resolution. A missing acknowledgment, changed revision, inaccessible document, unexpanded proof, older page or unresolved prior run may require further review. Do not replay a save. Ordinary REVIEW_PENDING is independent storage review, not permission to retry. Existing `recover --review RUN` remains available. Never use --resolved without independent accounting of every outstanding operation.
