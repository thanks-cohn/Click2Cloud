# ReDown Mini 0.1.11 · Research Kit 0.1.13

Use the **research-kit.zip** for both the Shelf and the laboratory. The separate **unpacked.zip** is the same extension alone. These are unsigned development builds. The previous releases and their evidence remain in Git. The Windows and live Drive paths still need physical confirmation. The X11 checks used Debian and Chromium with controlled data.

## Update from 0.1.12

Extract the new kit separately. Keep your installed Mini 0.1.11, Chrome profile, shortcuts, X11 setup and previous kit. No extension reload is needed. To reuse Python and private state, set the two variables in the platform section below to your 0.1.12 installation before launching. Finish outstanding recovery there first.

## Start once and export

1. Launch the console with **launch.cmd** or **sh launch.sh**. Installation and environment reuse are below.
2. In a dedicated, unlocked Chrome profile, load Mini and open [the photo catalog](https://thanks-cohn.github.io/ReDown-Research-Site/). Use **Images → All formats**, clear any search and close the viewer. Maximize Chrome on the primary screen, with room for the Shelf. Use the English controls. Keep the desktop visible and let the lab use the mouse, keyboard and text clipboard during the run.
3. In **Providers** connect to Google normally if you want Drive. In **Settings → Right Click +** enable the leaves to exercise. For full coverage choose Local General Downloads, Local ReDown Folder, Google General Cloud and Google ReDown Folder. In **Screenshots** choose your destinations independently. One Alt+Q can create several files. You can use just Local. Disable Chrome's per-download location prompt in the test profile. **Setup** is only needed to override the detected Downloads folder or change optional settings.
4. To collect both reports, enable **Debug Mode** in Settings, then choose **Recording Sessions → Start Recording** yourself. Close the Shelf. Select **Rounded Campaign**, **All Journeys** or individual journeys. Enter **Active seconds** and leave **Campaign cap** blank to repeat until time expires. Clear seconds for a count-only run. Click **Start** once. Return focus to the Chrome catalog during the startup delay. Leave the pointer away from screen corners. Startup delay and handoff timeout each default to 10 seconds. **Inspect** is an optional read-only handoff. It reports visible controls, with unavailable or hidden state marked unknown.
5. Hold **F8** to stop. **F9** pauses or resumes on a new press. Both work with the console minimized when the desktop exposes function keys. Hold until the command is observed. The console buttons and commands `pause`, `resume` and `stop` use the same session. Let a pending save settle. A PyAutoGUI failsafe corner, focus change or screen lock can interrupt cleanup. The lab never unlocks a session.
6. When the console returns, click **Export JSON**, select the session's `report.json` and choose a new filename. In the Shelf select **Stop Recording**, choose the session and **Export JSON**. Keep this original recorder file private. The two files can be correlated offline using the commands below.

**Ctrl+Shift+8** opens Settings, or closes the current window's Shelf from any tab on Chrome with both panel events and close support (142+). The toolbar remains a toggle. On older Chrome (minimum 116), use the native close button if the shortcut only opens. If the Shelf does not appear after dispatch, assign **Ctrl+Shift+8** to Toggle ReDown Settings and **Alt+Q** to Save screenshot using binding 1 at `chrome://extensions/shortcuts`. Verify the Shelf actually opens and closes. **Expand All (Development)** is at the end of Settings, even with Debug Mode off. It remembers its state. **Collapse All (Development)** restores individual disclosure control. The lab temporarily expands for History when necessary and restores that preference. It leaves route choices and recorder consent to you.

## Windows 11 · Command Prompt

Use a new extraction folder and the ZIP and SHA256SUMS from the same delivery. Compare the printed SHA-256 with the research-kit entry before extracting. Change the paths for your machine.

```cmd
set "LAB=%USERPROFILE%\ReDownLab-0.1.13"
set "ZIP=%USERPROFILE%\Downloads\redown-mini-0.1.13-research-kit.zip"
certutil -hashfile "%ZIP%" SHA256
mkdir "%LAB%" && tar -xf "%ZIP%" -C "%LAB%"
cd /d "%LAB%" && call launch.cmd
```

To reuse XIII or XIV, run the following **before** the first launch, replacing the example path. Use the private directory for this same test machine and profile, especially if recovery is outstanding. Back it up locally first. An active compatible venv is also detected. Keep these variables in the same CMD window when issuing commands.

```cmd
set "OLD=C:\ReDownLab-0.1.12"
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
LAB="$HOME/ReDownLab-0.1.13"
mkdir "$LAB" && unzip -q redown-mini-0.1.13-research-kit.zip -d "$LAB"
cd "$LAB" && sh launch.sh
```

For optional reuse, set these before launch or activate a compatible existing venv.

```sh
export REDOWN_PYTHON="$HOME/ReDownLab-0.1.12/.venv/bin/python"
export REDOWN_LAB="$HOME/ReDownLab-0.1.12/private"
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

For an existing unpacked Mini, finish outstanding saves and export recordings first. Back up its entire source folder. With Chrome closed, place the new extension files at the same loaded path, reopen Chrome and choose **Reload**. Keep the research kit in its own directory. To roll back, finish pending work, restore the previous source folder at that path, reload, and run its matching kit. Keep private state on the original machine. Never uninstall to refresh or copy account credentials. Isolate test Downloads and serialize runs sharing a Drive destination.

## Workload and evidence

These are console commands. Prefix each with `call launch.cmd` in CMD or `sh launch.sh` in a shell. The first command matches the console default. The second adds a campaign cap. The third is optional A14 and uses the first enabled Local leaf and the actual screenshot choices. With one Local screenshot destination it produces six files.

```text
run --max-seconds 330
run --campaigns 24 --max-seconds 7200 --count 12
acquire --count 2 --kind all
```

The CLI defaults to one campaign when both limits are omitted. `run --all --max-seconds 7200` selects all 42 entries. Use `run --journey J07 --journey J08 --campaigns 3` for a count-only selection. The physical handlers cover J00, J03–05, J07–08, J14, J15, J28, J32–33, J36 and J38. J14 repeats mixed acquisitions under the selected limits. Other entries remain visible as NO_PHYSICAL_HANDLER. A selection containing only unsupported entries ends after reporting them.

Campaigns and photos per campaign accept positive counts. The active budget spans the entire session. Startup, pause and restoration are separate. At the time or count limit no new save is admitted. Pending settlement can extend elapsed time. A short workload can finish early. Rounded rotates through JPEG, PNG and WebP from the photo-v2 catalog pinned at 3175e4142a7769fef17d4e58fbdebb2c469d565c. With the default 12 photos and all routes ready it attempts 12 originals, 7 thumbnails and 7 screenshots. Each native action chooses one leaf. Screenshots follow the actual selection or active rules. Coverage, skips, failures and incomplete attempts remain in the report.

Use `--downloads "PATH"` for a custom Chrome download directory. Optional `--max-files`, `--disk-mib`, `--reserve-mib` (default 192 MiB available RAM and free disk) and `--requests` bound admission. File and byte totals use completed receipts plus separate local artifact sizes. Unknown rules fan-out and a last file can exceed an estimate. Request counts cover the lab's own site and witness HTTP calls. Browser and provider traffic is separate. Plan for screenshot sizes, existing files and cloud space. Watch available RAM on 4 GB systems.

Machine-local evidence defaults to `private/reports/RUN/`. The redacted export includes timestamps, IDs, coverage, results, file evidence and artifact hashes. Supply the raw report path to select a run or omit it to export the latest. Choose a fresh output name. These examples use local filenames for the owner's manual recorder export.

```text
export --session recorder.json --out research.json
export --session recorder.json --targeted --out drive-review.json
validate private/reports/RUN/report.json
reconcile private/reports/RUN/report.json recorder.json
```

The browser recorder defaults to four hours and eight retained sessions. Export prior sessions before reaching capacity. Detail decreases after 16,000 events, with a 20,000-event session limit. For long research, export completed sessions and manually start another as needed. Missing, reduced or partial recorder coverage does not interrupt the lab. Export without `--session` if recording stopped or a file is unavailable. Look at the recorder's state, gaps and warnings before relying on any pair.

Local verification correlates destination, operation and output IDs, filename, byte count and SHA-256 with History. Screenshots must decode as PNG and include dimensions. Visual fidelity is NOT_CHECKED. Unknown badges allow a native menu probe. The lab only selects an observed enabled leaf. Confirmed disconnection skips that cloud route. An unresolved write with no unique terminal History match stops further writes to protect attribution. A terminal cloud receipt is **REVIEW_PENDING** until independently checked. Source SHA-256 describes what Mini sent. **MATCHED** means corroboration by the recorder. The default retrospective mode needs no additional token. A separately configured independent read-only witness is optional with `--drive-witness`. No kit command automatically uploads reports or invokes a connector.

Keep the targeted export private. It includes available Drive object, requested parent, provider parent, operation and output IDs, filenames, sizes, source evidence and run times. For authorized review use exact object IDs in the right account. Check the parent, size and available checksums, allow for delayed visibility, and never infer missing IDs, bytes or pixels from names or time alone. Later presence cannot establish pre-run absence or exact causality.

**Recovery** applies only to an unresolved `private/restore.json`. Inspect History and the actual destinations first. Do not retry uncertain writes. Return to the unfiltered catalog, then use `recover --review RUN` for pending preference recovery. Add `--resolved` only after independently resolving any outstanding write. A routine review-pending receipt requires no recovery. A cleanup warning may simply require closing the Shelf, clearing search or returning Machine Vision to its recorded state.

Maintainers can reproduce both ZIPs with `python package14.py NEW_DIRECTORY SOURCE_COMMIT` from this directory in the repository. Use the source commit in manifest.json. The packager reads tracked Git blobs including the existing XIII test library, checks the extension receipt and refuses to overwrite different release bytes.
