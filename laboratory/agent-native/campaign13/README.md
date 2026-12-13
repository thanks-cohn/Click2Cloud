# ReDown Mini 0.1.11 · Research Kit 0.1.14

## Start once

Extract the research kit in a new folder. Keep the installed Mini 0.1.11, its source folder and your previous reports. Launch **launch.cmd** on Windows or **sh launch.sh** on Linux. On the prepared desktop press **Start** once. Chrome can be closed or in the background. Leave the desktop unlocked, awake and available to the kit. Keep the pointer away from the corners. The kit uses the mouse, keyboard and text clipboard.

**Research rotation** and **Navigate automatically** are the defaults. The lab activates the prepared Chrome window, launches Chrome only when absent, selects or opens [Bungle Research Lab](https://thanks-cohn.github.io/ReDown-Research-Site/), verifies the address and returns to Images / All formats. Use a dedicated English-language profile on the primary display. The normal system Chrome and its default profile are used unless configured. For a special installation, set `REDOWN_CHROME` to the executable path and, as needed, `REDOWN_USER_DATA_DIR` and `REDOWN_PROFILE_DIRECTORY` to the same Chrome launch options used for your test profile. For running Chrome, those directory options must agree with its process. The kit leaves an ambiguous window or profile alone. Manual navigation and the optional **Inspect** command expect you to focus the catalog during the delay.

**One-time shortcut migration**. In the dedicated profile open `chrome://extensions/shortcuts`. Under ReDown set **Toggle ReDown Settings** to **Ctrl+Shift+H** and keep **Save screenshot using binding 1** on **Alt+Q**. Leave conflicting commands alone. Pin ReDown to Chrome's toolbar for fallback. The lab reads the Shelf's Chrome assignment, checks for actual panel changes and uses the accessible toolbar and native side-panel close control when needed. The extension bytes and manifest shortcut suggestion are unchanged. The test environment blocked an installed Mini, so check the H binding on your profile once.

In Settings / Right Click +, enable the native destinations you want. The lab leaves them unchanged. Connect Google in Providers for Drive testing. Disable per-download prompts. **Setup** lets you override the Downloads folder. Screenshots have independent choices. During the first journey the lab can temporarily enable unchecked, authorized choices. It records the original set and restores it before legacy work and during cleanup. Active imported screenshot rules stay intact and skip individual trials. The original rules can still apply to legacy captures.

**Images** defaults to 5 per image journey. **Active seconds** defaults to 7200. Leave **Passes** empty to repeat for the selected time. For count alone, clear Active seconds and set Passes to 1 or more. Hold **F8** to stop, or press **F9** to pause or resume. The console also has Pause, Resume and Stop. Already admitted writes may settle after a limit. Reports go to `private/reports/RUN/`. Choose **Export JSON** to save a portable copy. For optional browser evidence, start Recording Sessions in Mini before Start, then stop and export the recording yourself.

## Windows 11 · Command Prompt

Use a new extraction folder and the ZIP and SHA256SUMS from the same delivery. Compare the printed SHA-256 with the research-kit entry before extracting. Change the paths for your machine.

```cmd
set "LAB=%USERPROFILE%\ReDownLab-0.1.14"
set "ZIP=%USERPROFILE%\Downloads\redown-mini-0.1.14-research-kit.zip"
certutil -hashfile "%ZIP%" SHA256
mkdir "%LAB%" && tar -xf "%ZIP%" -C "%LAB%"
cd /d "%LAB%" && call launch.cmd
```

To reuse XIII or XIV, run the following **before** the first launch, replacing the example path. Use the private directory for this same test machine and profile, especially if recovery is outstanding. Back it up locally first. An active compatible venv is also detected. Keep these variables in the same CMD window when issuing commands.

```cmd
set "OLD=C:\ReDownLab-0.1.13"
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
LAB="$HOME/ReDownLab-0.1.14"
mkdir "$LAB" && unzip -q redown-mini-0.1.14-research-kit.zip -d "$LAB"
cd "$LAB" && sh launch.sh
```

For optional reuse, set these before launch or activate a compatible existing venv.

```sh
export REDOWN_PYTHON="$HOME/ReDownLab-0.1.13/.venv/bin/python"
export REDOWN_LAB="$HOME/ReDownLab-0.1.13/private"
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

In the dedicated profile, visit `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select the extracted kit's `redown-mini/src` directory (or the root of the standalone unpacked ZIP). Verify version **0.1.11** and ID **ajppphdiamdobknpamcheohmdbdbeoal**. Regular and Mini have the same identity. Use separate profiles. A managed browser can disallow unpacked extensions. Use a profile and host where this is permitted.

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

The first journey samples distinct JPEG, PNG and WebP fixtures where available. For each image, a new right-click selects each enabled native destination separately. Then the lab selects and reads back one screenshot destination at a time before Alt+Q. Local General Downloads, Local ReDown Folder, Google General Cloud and Google ReDown Folder give up to 40 attempts with five images. J07 follows with native original and thumbnail coverage. The catalog contains 42 registered journeys. J05 requires four baseline choices. J06 checks the all-off rejection on an empty saved selection. J03 and J04 require the corresponding baseline providers. The other physical handlers are J00, J08, J14, J15, J28, J32, J33, J36 and J38. Unsupported entries are listed as NO_PHYSICAL_HANDLER. Use `--all` for just the original registry. The optional Rounded and sequential modes retain their sampling patterns.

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

**Recovery**. Ordinary Start preserves an unresolved marker as `prior-restore.json` in the new run before changing it. The lab checks reversible preferences and History and continues distinguishable work. After losing focus or a tab, it reacquires the verified target and fixture. A closed browser can be relaunched while the run is active. A pending click or Alt+Q is never blindly repeated. A changed owner setting or uncertain write may leave `RESTORE_PENDING` for review. To run only recovery, use `recover --review RUN`. Add `--resolved` only after independently accounting for all outstanding writes. A normal cloud REVIEW_PENDING needs no recovery command.

Maintainers can reproduce both ZIPs with `python package14.py NEW_DIRECTORY SOURCE_COMMIT` from this directory in the repository. Use the source commit in manifest.json. The packager reads tracked Git blobs including the existing XIII test library, checks the extension receipt and refuses to overwrite different release bytes.
