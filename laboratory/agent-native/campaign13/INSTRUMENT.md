# Golden Calf research instrument

Match the extension to the kit using kit.json and build-receipt.json. Kit 0.1.21 uses original Mini 0.1.17. Kit 0.1.22 uses research recorder 0.1.18. Never load both into one profile. Both use ajppphdiamdobknpamcheohmdbdbeoal. Check SHA256SUMS before extracting into separate empty folders. Keep the Python kit outside the unpacked extension.

## Setup

On Linux use interactive X11 with a window manager, XTest, AT-SPI2, Python 3.10+ with venv and Tk, and Chrome supporting unpacked MV3 extensions. XWayland requires visible X11 window ownership and accessible menu hit evidence. Native Wayland alone cannot drive saves. Windows requires an interactive desktop and UI Automation. Use an isolated, non-default Chrome user data directory. Examples assume the kit root as working directory. The launcher checks the kit and installs missing Python packages on first use. No separate Node or model installation is needed.

~~~sh
export REDOWN_USER_DATA_DIR="$PWD/private/chrome"
export REDOWN_DOWNLOADS="$HOME/Downloads"
google-chrome --user-data-dir="$REDOWN_USER_DATA_DIR" --remote-debugging-port=0 --force-renderer-accessibility &
sh launch.sh campaigns status
~~~

~~~bat
set "REDOWN_USER_DATA_DIR=%CD%\private\chrome"
set "REDOWN_DOWNLOADS=%USERPROFILE%\Downloads"
start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%REDOWN_USER_DATA_DIR%" --remote-debugging-port=0 --force-renderer-accessibility
launch.cmd campaigns status
~~~

Before status or saving, open chrome://extensions, enable Developer mode, Load unpacked and select the folder containing manifest.json. Confirm the ID. Allow site access only for authorized tests. Match REDOWN_DOWNLOADS to Chrome and disable prompts in this profile. Connect each intended cloud provider through Mini. Confirm Alt+Q is assigned to binding 1. Keep one browser window on screen, free of dialogs and overlays. The Shelf must be reachable. Status reads storage and recorder metadata, temporarily enabling debug if necessary. Discovery-only needs just the dedicated CDP browser. Use a private REDOWN_LAB directory to share runs and defaults across extractions. Never share that folder.

## Commands

Use the same command after sh launch.sh or launch.cmd or type it in the GUI console. No arguments opens the GUI. Hold F8 to stop. Use campaigns help for this guide. See PARITY.md for legacy grouping, hand selection, other original commands and prior qualification. The settings below supersede its older campaign limits.

~~~
run --url https://go.dev/blog/gopher --local --right-click --count 1
run --all --right-click --preview
run --all --right-click --pairing paired
run --discover-only --url https://go.dev/blog/gopher --url https://pypi.org/ --scroll-count 3
run --discover-only --screenshots-per-site 0 --scroll-pixels 500 --max-scans 8
run --discover-only --screenshot-target image --max-screenshots unlimited --max-sites 2
run --discover-and-save-screenshots --url https://go.dev/blog/gopher --screenshot-providers local --screenshot-target viewport --preview
run --discover-and-save-screenshots --screenshot-target prefer-image --screenshot-providers google,dropbox,onedrive,local --provider-order round-robin --diagnostic-screenshots-per-site 1
campaigns list
campaigns run C04 --preview
campaigns defaults --max-scans 80 --scroll-distance 1.5 --count 3
campaigns defaults
campaigns defaults reset
campaigns export latest
~~~

* --preview resolves settings without connecting. Explicit settings override saved policy which overrides mode defaults. Each defaults command with flags replaces saved defaults. Run-only choices include mode, sites, routes, provider/action selectors, --navigation, --total-seconds, --preview, --auto-archive and group boundaries. Saved screenshot pool applies only to combined mode. No saved policy authorizes combined saves or cleanup.
* Repeat --url HTTP(S) in order. Omission uses the lab, Commons and Unsplash. --discover-only never sends save gestures or touches Mini. --discover-and-save-screenshots uses real Alt+Q saves. The default rotation is google,dropbox,onedrive. Choose a comma-separated subset including local only by explicit request. Each planned slot advances the cycle even when blocked. Preview shows firstSlot (zero based), captures and one cycle or shorter prefix in rotation. Zero slots need no recorder.
* --screenshot-target viewport (multi-site default), image (legacy default) or prefer-image. The latter falls back to viewport. Image means a visible eligible anchor, while Alt+Q still saves the viewport. Right-click always requires native image proof. Diagnostics are private browser PNGs. --screenshots-per-site 2 and --max-screenshots 18 govern diagnostics in discovery-only and planned saves in combined. Combined diagnostics have separate --diagnostic-screenshots-per-site 0 and --max-diagnostic-screenshots 18. Zero disables that category. Totals and --max-sites accept unlimited. Sites continue after capture caps. Failed slots stay assigned.
* --count 2 specifies a distinct image goal per site in discovery or a finite slot count per action in ordinary runs. --scroll-distance 1.25 uses viewport multiples or select --scroll-pixels in CSS pixels. --scroll-count N or unlimited requests additional steps regardless of count. Automatic stops when targets and requested captures are met. --scroll-timeout 90 seconds, --max-scans 60 and --no-progress-limit 3 accept unlimited. --scroll-settle 2 seconds is a maximum adaptive allowance. A finite budget can leave slots unmet. Browser DOM scrolling records displacement, including centre nested containers on short outer documents. DOM visibility does not guarantee native save eligibility. Cross-frame multi-site anchors, backgrounds, canvas and posters are not treated as proven images.
* Ordinary campaigns support --local --google (also --drive or --google-drive) --dropbox --onedrive --all (three clouds), --right-click --screenshot, --route, --action and --provider. --global introduces inherited options before --next groups. --navigation manual uses F9. --format all|jpeg|png|webp filters URL suffix, --min-width 72 and --min-height 60 use CSS pixels. --vision auto uses OpenCV when DOM finds no main-frame candidates, always forces proposals, off disables. --sequential uses DOM order. --seed 13 controls shuffling. --pairing independent is default, paired requests identical sources across comparable ordinary lanes (also REDOWN_PAIR_IMAGES=1). Different selections do not prove matched-source parity.
* --max-attempts defaults to count times --max-source-failures (5). --max-retries 2 covers navigation. --max-groups, --max-lanes and --max-operations default unlimited. --total-seconds and --max-seconds are optional execution limits (run and group, per site in multi-site mode). --delay 0, --timeout 10 for profile discovery, --readiness-timeout 120, --retry 10, --history-timeout 150 and --output-timeout 30 are seconds. Timing overrides also accept ms and s. UI defaults in seconds are --poll-interval .16, --view-timeout 12, --shelf-timeout 4, --menu-timeout 5, --menu-settle 2, --submenu-settle 1, --settings-settle .4, --ui-settle .2, --screenshot-settle .5 and --action-delay 0.
* Mini 0.1.17 has eight reports, 20000 events, detail threshold 16000, four hours by default and 15 seconds for settlement. It rejects new limit flags. --auto-archive explicitly permits reclaim of ended complete reports when full after private JSONL readback, hash and manifest verification. Without permission REPORT_LIMIT blocks input. Incomplete or active reports stay. Reclamation never deletes acquired outputs.
* Research recorder only accepts --report-limit, --event-limit, --detail-limit, --recording-hours and --finalization-timeout. Use positive integer counts, positive hours or seconds, or unlimited. Fresh defaults are unlimited except finalization at 120 seconds. Example: campaigns defaults --recording-hours unlimited --finalization-timeout 300. Limits affect evidence only. Finite event/detail exhaustion blocks further work or marks gaps. Disk, quota, write throughput, clock and integer ranges remain real constraints. An interrupted worker may leave incomplete evidence.

## Simple-Start (opt-in source patch)

`run --url https://redown-research-lab.pages.dev/ --all --right-click --count 1 --simple-start --preview` previews a three-provider plan. Omit `--preview` **only after checking the previous campaign outputs and confirming all intended destinations are already enabled**.

The `--verify-history` flag also works on ordinary recorder-backed campaigns. In Simple-Start it is always enabled (so adding both flags is harmless). The `--simple-start` flag applies only to ordinary image campaigns. It uses an already-connected Mini profile and the operator's existing right-click/screenshot destinations. It does not toggle settings, start, stop, export, delete, or take ownership of a Mini recorder session. If the route is not enabled it blocks **before input** with `SIMPLE_START_ROUTE_NOT_ENABLED`. It still requires the extension's Shelf to be reachable through Chrome CDP.

Each dispatched save is correlated with Python's pre-gesture operation snapshot, timestamp and unique post-gesture operation, and checked for an exact provider/route/output identity. Simple-Start additionally opens the *rendered* Shelf History tab in the dedicated extension page, refreshes it and demands the matching completed History operation and output ID. It records `historyVerification: HISTORY_VERIFIED`. Missing or contradictory History is an error, never an automatic replay or a successful qualification. The extension may be recording separately; Python does not claim matched recorder events and marks `recorder: not-requested` for Simple-Start attempts. This is **History verification, not independent cloud-object readback**: cloud outputs remain externally reviewable; Local outputs retain the existing file hash check.

Normal runs **without** `--simple-start` are unchanged and still own their own extension recording session, requiring the existing recorder evidence. The current source patch is not included in the published Golden Calf 0.1.22 ZIP. Do not overwrite a verified extracted kit and bypass its integrity receipt. First rebuild and requalify a fresh kit or run from an isolated developer checkout. Tests should cover an active unrelated recording, UI History missing/mismatching, disabled routes, no duplicate saves, and unchanged recorder ownership after finishing.

### Build a separate patched kit from Git (do not modify the verified 0.1.22 ZIP)

From the repository checkout on branch `codex/golden-calf-owner-history-repair`, run:

```sh
python laboratory/agent-native/campaign13/package14.py "$HOME/GoldenCalf/hotfix-packages"
```

The builder uses the unchanged extension 0.1.18 bytes and creates a separate manifest/checksummed kit archive with updated Python code. Extract the **kit ZIP** to a new empty kit folder (not the original GoldenCalf/kit). Continue using the existing correctly installed Mini 0.1.18. Point `REDOWN_LAB` at the existing private laboratory folder to retain prior evidence. First run `sh launch.sh run --all --right-click --count 1 --simple-start --verify-history --preview`, inspect settings and make a single real save on a reachable URL only after checking unresolved prior operations. The patch requires physical testing on the owner's desktop; unit tests alone are insufficient. Do not call it qualified without actually checking History and destination objects.

## Recovery and privacy

Use campaigns export RUN_ID or campaigns export latest. Inspect image-runs/RUN_ID under REDOWN_LAB (private by default). Only summary.md is intended for sharing after review. The PRIVATE ZIP contains URLs or correlations, observations, screenshots, attempt transitions, report and recorder evidence. mini-session/2 JSONL begins with session metadata, complete and snapshot flags followed by one event per sequence. recorder.sqlite is a derived live index. If interrupted, inspect partial.json, checkpoint.json and the last row per ID in attempts.jsonl. Armed means dispatch is possible. Never repeat a save based on missing evidence. Compare operationId, gestureId, route, History, actual file or provider object, then export the matching session via the Shelf. Finish only your own recording. Wait for pending IDs before changing settings. If RESTORE_PENDING, compare image-restore.json expected and revision with current settings, preserve concurrent changes, restore original choices manually only after review, then move the resolved marker to a private backup. Restore debug to its prior state if interrupted.

For upgrade or rollback stop and export active sessions first. Back up the closed dedicated profile and the unpacked folder. Replace extension files in the same directory, reopen and Reload, verify identity and campaigns status with the matching kit. Use a disposable copy first. Never start old Mini against a live unlimited session. Old limits apply again on rollback. Keep archived data and the prior kit.

Kit 0.1.22 also provides `campaigns reconcile RUN_ID`. It reads the matching retained session and current operation journal, resumes indexing from disk, writes a new private review JSONL and refreshes the bundle. It never reissues input, promotes a receipt, finalizes another recording or changes an earlier claim. Missing IDs still require manual review. A truncated ledger is a blocker. Use the same profile. For example, a finite policy can be set with `campaigns defaults --report-limit 40 --event-limit 100000 --detail-limit 80000 --recording-hours 8 --finalization-timeout 180`. A run may override these individually, including `--finalization-timeout unlimited`. Use `campaigns defaults reset` to restore the fresh policy.
