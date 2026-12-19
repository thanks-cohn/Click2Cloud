# ReDown Mini 0.1.10 • desktop research kit

**Partial candidate.** The Linux launcher and controlled browser checks ran. The managed browser blocked installation, so live saves, Google consent, Drive readback, full desktop journeys and Windows remain unqualified. This is a test kit for a dedicated profile. Keep the known working profile and 0.1.9 package. Never install alongside Regular in the same profile.

## Install once

1. Use Python 3.11+ including venv and Tk, internet for the initial pinned pip installation, an X11 session with an EWMH window manager and xclip on Linux, or Windows with the Python launcher. No sudo in this package. Wayland is blocked. Use one primary monitor at the calibrated display scaling. Allow desktop input and an empty or plain-text clipboard. Address checks temporarily use Ctrl+L and Copy, then restore text. Rich clipboard formats cannot be preserved. Keep unrelated apps and private tabs out of the selected test window.
2. Extract the complete ZIP to a writable path. In an authorized Chrome 116+ test profile use chrome://extensions → Developer mode → Load unpacked → redown-mini/src. Check version 0.1.10 and ID ajppphdiamdobknpamcheohmdbdbeoal. If managed policy forbids installation, stop. Chrome 137+ branded builds require the UI. Confirm Alt+Q, Ctrl+Shift+Y and Ctrl+Shift+8 in chrome://extensions/shortcuts. Assign missing bindings there. The current desktop driver uses Alt+Q and Ctrl+Shift+8. Keyboard layout changes need fresh calibration.
3. Set Chrome to an isolated test Downloads directory without a Save As dialog. Prepare the desired test account, destinations, rate and optional recording yourself. Use only ordinary simple routes for this pilot. Close private content. In the launcher use Setup to confirm the dedicated installation, mark that directory, declare exact routes and available Drive capacity. Repeat after configuration changes. Setup stores private settings locally. It cannot attest Chrome identity remotely. For CLI setup, supply the same locally reviewed installation.json using setup PATH. Setup must be completed separately for an isolated qualification profile.
4. Calibrate tight unique PNG crops on the exact safe site and UI at your DPI. Keep every anchor free of private data. In the console use calibrate site X Y WIDTH HEIGHT --delay 10 with actual integer screen coordinates of the Research Laboratory header. After launch focus the browser. The tool checks the site and crop. Alternatively save the exact crop as private/anchors/site.png. Existing calibration files are never overwritten. Replace stale crops manually. Use a fresh calibration when theme, zoom, window geometry or language changes. Keep the pointer off hoverable controls. Never calibrate or capture consent screens.

## Start

Run these commands from the extraction root. First launch checks kit hashes and installs dependencies in .venv. Later launches reuse the environment. The first command in each block opens the GUI. Each subsequent line is a separate example.

Linux X11

```sh
sh launch.sh
sh launch.sh preflight && sh launch.sh plan --all
sh launch.sh calibrate site 28 107 175 41 --delay 10
sh launch.sh run --journey J03 --delay 30
sh launch.sh run --all
sh launch.sh run --profile standard --navigation automatic --delay 30
sh launch.sh run --qualification --connection-mode fresh-connection --all
sh launch.sh validate private/reports/RUN/report.json
sh launch.sh compare private/reports/OLD/report.json private/reports/NEW/report.json
```

Windows CMD

```cmd
launch.cmd
call launch.cmd preflight && call launch.cmd plan --all
call launch.cmd calibrate site 28 107 175 41 --delay 10
call launch.cmd run --journey J03 --delay 30
call launch.cmd run --all
call launch.cmd run --qualification --connection-mode fresh-connection --all
call launch.cmd validate private\reports\RUN\report.json && call launch.cmd compare private\reports\OLD\report.json private\reports\NEW\report.json
```

Calibration coordinates are an example from the controlled Linux window. Use your measured rectangle. GUI defaults to Already Connected, Standard, manual navigation, 30 seconds and minimize. Run All Journeys selects all 42. Choose individual journeys or a trusted custom file independently. Click the intended Chrome window and bring the chosen lab tab to the foreground during the delay. Default site is https://thanks-cohn.github.io/ReDown-Research-Site/ . Only approved exact addresses and documented fragments pass. Automatic opens a dedicated tab. No focus stealing. No owner recorder changes unless you explicitly enable separate qualification. A wrong window, changed focus, unrecognized crop, site mismatch or failed prerequisite blocks work. Compare selected setup and budget with plan before starting. Stress requires --profile stress --approve-stress. Never treat a blocked case as completed.

Use Pause, Resume, Stop or a second terminal running sh launch.sh stop. PyAutoGUI corner fail-safe stays on. Stop is cooperative. Do not have other apps receive input. A changed target ends the run. During an explicit Connect, complete genuine authorization manually, return to the same safe lab tab and only then Resume after confirming the same account. No photos or inputs are attempted while awaiting consent. On interruption, check receipts and any partially changed test settings before continuing. Never retry ambiguous deliveries. Use run --remaining private/reports/RUN/report.json for unstarted interrupted cases, or run --replay private/reports/RUN/plan.json to intentionally repeat a reviewed built-in selection with new outputs. Match original website and connection mode. Replaying creates new files.

## Visual contract

The default path needs site.png and Setup. Add the following crop names as appropriate, each ending in .png. All action targets are the centers of unique visible matches.

| Action | Crops and owner assertions |
|---|---|
| Native menu | resource on an authorized fixture, native on the **single** visible chosen leaf. Multi-level physical submenus need further support. Configure nativeSha256 in the setup file from checksums.json. |
| Local PNG | For full file assertions add viewport [width,height] and markers [[x,y,r,g,b], …] for known fixture pixels to private/setup.json. Physical file hashes alone cannot show the intended frame. |
| Shelf | settings heading, history-tab, history, providers-tab, disconnected, connect, connected, folder-ready and auth-required as applicable. Terminal recovery needs the matching authCode and disconnected flag in an isolated setup. |
| Qualification recording | debug-off, heavy, name, hours, start, recording, stop, completed, export-json, export-jsonl. Start with Debug off on a separate profile. Inspect exports after completion. |
| Qualification routes | screenshots-tab, saved-choices, fixture-focus (a neutral region), general-off, general-on, redown-off, redown-on, general-cloud-off, general-cloud-on, redown-folder-off and redown-folder-on. Include each unique checkbox and label. All four must be visible. |

## Reports and private evidence

Python writes private/reports/RUN/plan.json, report.json, summary.txt, independent actions.jsonl and files.jsonl, plus checkpoints when cases execute. Use reports to find exact paths. Override REDOWN_LAB to keep state outside the extraction. Preserve those files and acquired outputs. Recording Sessions under Debug is a separate opt-in extension feature. Blank duration means four hours. Lightweight retains essential events. Detailed adds decisions. Explicit Stop closes admission then allows up to 15 seconds for settlement on observed wakes. Export JSON and JSONL from Session Reports. Incomplete means a gap, write failure or unresolved operation. Forget removes finalized report data only. Private exports contain cleanup identifiers.

```sh
sh launch.sh session session.json
sh launch.sh attach private/reports/RUN session.json
sh launch.sh attach private/reports/RUN session.jsonl
.venv/bin/python laboratory/agent-native/campaign13/drive.py session.json drive-observations.json --root ROOT_ID --folder FOLDER_ID
sh launch.sh attach private/reports/RUN session.json --drive drive-observations.json
```

Run the optional independent Drive tool only on a dedicated session containing authorized test outputs. Use separately authorized read-only metadata access, never a token from Chrome. Use actual parent IDs. No login flow or permission expansion in the tool. A separate client may lack visibility. Unknown, missing checksums, incomplete listings and wrong-parent cases need manual review. Attachment preserves the original and creates a separate comparison per import. The 250 ms candidate window assumes the same host. Ambiguity, missing streams and clock jumps preclude causal conclusions. No automatic verdict promotion or report upload. Exit codes are 0 success for requested checks, 1 test failure, 2 command error and 3 blocked or incomplete.

## Website profiles and commands

The integrated Research Console accepts the same argument list as launch.sh, without the script name. Use help, status, list-journeys, reports, clear, plan --all and run --journey J03 --journey J07. Website commands include website list, website add "Video Laboratory" "https://example.org/", website show ID, website validate ID, website select ID, website edit ID NAME URL, website remove ID confirm and website import PATH. New names and URLs alone remain unqualified. Adapt site-template.json with an approved revision, digest, fragments and compatible bindings. Only reviewed public HTTPS sites are supported outside the local fixture. Registration and validate are offline. The run verifies pinned core asset bytes separately from Chrome, so an old cached tab is still possible. Default protected profiles cannot be removed.

For the pinned local control tier run .venv/bin/python laboratory/agent-native/campaign13/fixtures.py in a separate terminal. Use .venv\Scripts\python.exe on Windows. Select Pinned loopback controls or --website local, manually open http://127.0.0.1:8765/ and calibrate with --website local. Stop the fixture server with Ctrl+C. Only loopback is bound. This is a built copy of upstream main at 3c52f80d574a8da8c6b1cb2818f492a4bad91206. Non-photographic controls are available. The inventory mixes authored and NASA images. No verified photo-only claim.

## Custom journey API 1

Choose Custom Python Journey and enter load "/absolute/path/example.py" in the console. For CLI use sh launch.sh load laboratory/agent-native/campaign13/example.py then run --custom FILE --trust SHA256 with the displayed hash after review. The sibling .journey.json declares identity, capabilities and bounds. Copy both example files and change the ID under custom. Adapt existing code to def run(sdk) and sdk.action('assert_site'), 'screenshot', 'native' or 'settings'. Only self-contained scripts with no third-party dependencies are supported. One run permits 32 calls. Static validation never imports the file. Child execution uses the current user's full privileges. It can read files, access credentials and use the network. It is **not sandboxed**. Never trust an unreviewed script. Detached descendants and out-of-band input cannot be guaranteed contained or audited. SDK success covers calls only.

## Knowledge and reproduction

Use laboratory/agent-native/campaign13/KNOWLEDGE.md, coverage.tsv and knowledge.json. From the repository use python laboratory/agent-native/query.py xiii J10 or python laboratory/agent-native/campaign13/knowledge.py --check. The latter works in the kit too. The controlled suite and evidence are separate from desktop execution. See coverage.tsv for each journey's tested slice and open obligations. The current engine cannot automatically perform every fault, manifest, lifecycle, high-rate and platform permutation. Controlled entries have explicit prerequisites in the desktop plan.

For an independent controlled run install Node 22+ and execute sh launch.sh controlled or call launch.cmd controlled. The kit includes fake-indexeddb 6.2.4 for tests only. This command executes the pure scenarios, sixteen worker cases and packaged Campaign XII–XIII tests except the history-dependent Git identity check. Standard, All and Stress also run the pure generator after the desktop attempt when Node is available. Its verdict is separate in report.json. For source reproduction use npm install --no-save --no-package-lock fake-indexeddb@6.2.4 in an isolated dependencies folder and point NODE_PATH at its node_modules. Run node --test "laboratory/agent-native/campaign1[0123]/*.test.mjs" from the repository. Build the pinned upstream checkout using its own workflow and supply its dist and the installed fake-indexeddb folder as the two arguments to campaign13/package.py after building Mini. Never copy your profile or private reports into an archive.
