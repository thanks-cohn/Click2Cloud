# Native image saves · Mini 0.1.17 and Kit 0.1.20

[Setup](#setup) · [Commands](#commands) · [Proof](#proof) · [Source map](#source-map) · [Limitations](#limitations)

## Setup

For ordinary saving, extract `redown-mini-0.1.17-unpacked.zip`. In Chrome 116+ use `chrome://extensions` → Developer mode → Load unpacked. Choose the directory containing manifest.json. Updating an existing unpacked Mini? Back it up, wait for outstanding writes, replace files in the same directory and Reload. Keep the same Chrome profile and data. Verify version and ID `ajppphdiamdobknpamcheohmdbdbeoal`. Use a separate profile for Regular, which shares this ID. Chrome may prompt for broad site access or disable the upgrade pending approval. Allow the source and any redirect hosts. This grants the extension access to all HTTP and HTTPS origins when unrestricted, including the ability to observe request headers via webRequest. This build uses a temporary nonblocking response listener for redirects. Provider sign-in remains separate.

In Settings choose a Local destination under Right Click +. Right-click a displayed public image, choose ReDown and the desired leaf (a single leaf can appear directly), then verify History and the file in Downloads. Links and direct media work the same way. For screenshots configure Screenshots and press Alt+Q in the visible tab. No lab software is needed for normal use.

### Research desktop

Use a dedicated authorized test profile with a single English Chrome window on the primary display. Keep it unlocked and exclusive to the kit. Disable save prompts and use the actual Downloads path. Use a **non-default**, absolute user data directory. Run only on a trusted machine. Local debugging gives local programs control of this profile, so close that Chrome after the run and never expose its debugging port. Preserve the old private directory via REDOWN_LAB when upgrading that same test environment. Finish recovery before changing versions. Use a fresh directory for a separate lab. See [README](README.md) for system packages, legacy workflows, backups and rollback.

From the directory containing the two ZIPs, manifest.json, build-receipt.json and SHA256SUMS, verify both archives first. Example Linux X11 setup with Python 3.10+, venv, pip, Tk, XTEST, AT-SPI2 and xclip or xsel installed, desktop accessibility enabled, and an active desktop D-Bus session follows.

```sh
sha256sum -c SHA256SUMS
unzip -q redown-mini-0.1.17-unpacked.zip -d Mini017
unzip -q redown-mini-0.1.20-research-kit.zip -d Kit020
cd Kit020
export REDOWN_LAB="$HOME/ReDown-private"
export REDOWN_USER_DATA_DIR="$HOME/ReDown-test-Chrome"
export REDOWN_DOWNLOADS="$HOME/Downloads"
sh launch.sh run --all --preview
google-chrome --user-data-dir="$REDOWN_USER_DATA_DIR" --remote-debugging-port=0 --force-renderer-accessibility &
```

Windows 11 Command Prompt with Python 3.10+, pip, venv and Tcl/Tk follows. Compare both hashes to SHA256SUMS. Adjust Chrome's path if necessary.

```cmd
certutil -hashfile redown-mini-0.1.17-unpacked.zip SHA256
certutil -hashfile redown-mini-0.1.20-research-kit.zip SHA256
mkdir Mini017 && tar -xf redown-mini-0.1.17-unpacked.zip -C Mini017
mkdir Kit020 && tar -xf redown-mini-0.1.20-research-kit.zip -C Kit020
cd Kit020
set "REDOWN_LAB=%USERPROFILE%\ReDown-private"
set "REDOWN_USER_DATA_DIR=%LOCALAPPDATA%\ReDown-test-Chrome"
set "REDOWN_DOWNLOADS=%USERPROFILE%\Downloads"
call launch.cmd run --all --preview
start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%REDOWN_USER_DATA_DIR%" --remote-debugging-port=0 --force-renderer-accessibility
```

In that Chrome load Mini017 as above. Connect each authorized test account **in Mini** and verify account and folder readiness. The kit never supplies credentials. Confirm Alt+Q in chrome://extensions/shortcuts and use simple screenshot choices. Leave room for one recording under Debug Mode → Recording Sessions. Archive and Forget only ended sessions you no longer need. Keep only this test browser in the foreground. Allow one command to finish including restoration.

## Commands

From Kit020 run `sh launch.sh run --all` and then `sh launch.sh campaigns export latest` on Linux. On Windows use `launch.cmd run --all` then `launch.cmd campaigns export latest` (prefix with `call` in a batch file). Alternatively start the launcher without arguments and enter the same commands without the launcher prefix in the Research Console. GUI Start retains historical rotation. Launchers check kit member hashes and install missing requirements into .venv or the selected REDOWN_PYTHON / active environment. Initial setup needs package access. A preview performs no Chrome or save actions.

```text
campaigns list
campaigns run C04
campaigns run all --count 2 --provider all --action all --navigation automatic --export
run --all --preview
run --dropbox --onedrive
run --url "https://go.dev/blog/gopher" --local --count 1
run --url "https://example.com/a?x=1&y=2" --url https://unsplash.com --dropbox --preview
run --url https://unsplash.com --dropbox --right-click --count 2 --max-source-failures 3
run --global --dropbox --onedrive --count 2 --next --url https://unsplash.com --right-click --next --url https://commons.wikimedia.org --google --screenshot --count 3
run --global --all --max-source-failures 5 --next --url https://unsplash.com --max-source-failures 8 --next --url https://commons.wikimedia.org --dropbox
campaigns export latest
```

C01–03 use https://redown-research-lab.pages.dev/ with photo-v2 release and inventory verification. C04–06 use https://commons.wikimedia.org/wiki/Commons:Featured_pictures and C07–09 use https://unsplash.com/. Each trio selects Google Drive, Dropbox and OneDrive in that order. Two distinct displayed URLs per action × two actions × nine lanes gives 36 slots. Provider absence skips only that provider. With Google unavailable the other six rows still target 24. An inaccessible page or target leaves explicit open slots. No background rotation follows.

| Option | Effect |
|---|---|
| `--url` | Replaces defaults. Repeat distinct HTTP(S) URLs in desired order. Quote queries and use public, non-secret addresses only. Shell history and process arguments can contain the original. |
| `--all`, `--google` (also `--drive`, `--google-drive`), `--dropbox`, `--onedrive`, `--local` | Union in listed provider order. All means three clouds. Local is explicit. |
| `--right-click`, `--screenshot` | Default both. Each native slot selects exactly the displayed image. The screenshot is a visible-tab capture with that target visible. |
| `--global` immediately after run, `--next` | First block supplies defaults when groups follow. Local selections replace that dimension only. Each nonempty block starts from defaults. URLs can repeat across groups. At most 257 blocks including defaults, 1,000 lanes and 10,000 planned outputs. The seven-save example above plans four plus three. |
| `--count`, `--max-source-failures`, `--max-attempts` | Count 1–100 per action (2). Consecutive source failures 1–100 (5). Right-click ceiling per group/site/provider from count to 10,000 (count × failures). Applies independently across groups. |
| `--seed`, `--sequential`, `--format` | Seed 0–4294967295 (13), shuffled within visible batches unless sequential. Optional filename extension filter all, jpeg, png or webp. Dynamic content may change. |
| `--route` | One matching route, general/redown, general-cloud/redown-folder, dropbox-root/dropbox-folder or onedrive-root/onedrive-folder. Defaults to the last ready position, favoring the managed folder. |
| `--navigation manual` | After navigation point near the center of the requested visible image and hold F9, then release. Repeat on each prompt. Automatic is default. Hold F8 to stop and allow cleanup. |
| `--preview`, `--export` | Preview normalized plan, exact counts and resolved timings. Export is automatic for executing groups, including errors. |
| Legacy | Bare run, `--all-legacy`, `--website`, `--profile`, `--journey`, `--custom`, `--replay`, `--remaining` and legacy filters retain their own parser path. Use `--provider` or `--action` with a finite selector such as `--url` for finite work. Never mix singular forms with switches for the same dimension. No replay of generic live image reports. Review, reconcile and explicitly plan a fresh run. |

Existing timing controls accept seconds, s or ms up to 86,400 seconds. `--total-seconds` sets a single invocation ceiling, `--max-seconds` bounds each group. Both are optional. They gate new work. In-flight browser calls, pending operations, restoration and export can extend beyond them. `--delay` defaults to zero per group, `--timeout` to 10 seconds for initial attachment. `--max-retries` 0–20 defaults to two navigation retries with `--retry` 10 seconds between failures. `--readiness-timeout` defaults to 120 seconds per navigation or manual pick, `--shelf-timeout` 4 seconds for initial Shelf navigation, `--view-timeout` 12 seconds for page controls. Chrome's API bridge has its own 15-second response watchdog for individual status/config calls. `--history-timeout` 150 seconds polls for settlement then reconciles. `--output-timeout` 30 seconds allows Local file visibility after settlement. `--poll-interval` defaults to 160ms. Menu timeout/settle are 5s/2s, submenu settle 1s, settings settle 400ms, screenshot settle 500ms, UI settle 200ms, action delay 0. Use `--menu-timeout`, `--menu-settle`, `--submenu-settle`, `--settings-settle`, `--screenshot-settle`, `--ui-settle`, `--action-delay`. These observation controls never change the extension's acquisition deadline.

### Optional image campaign pacing

From `laboratory/agent-native/campaign13`, preview one lane or two groups with a shared minimum and a local override. Remove `--preview` to execute after research desktop setup on an authorized site.

```sh
python research.py run --url https://example.org --route general --viewport-screenshots --count 2 --min-delay 0.25 --max-delay 1.5 --seed 13 --preview
python research.py run --global --local --min-delay 0.1 --max-delay 1 --next --url https://example.org --right-click --next --url https://example.org --screenshot --max-delay 0.5 --preview
```

Run `python research.py gui`. In **Image campaign console**, set **Min delay (s)**, **Max delay (s)** and **Seed**. Enter `run --local --viewport-screenshots --url https://example.org --preview` in the console and click **Execute**. Review the lane settings, then repeat without `--preview` to run. Explicit console values override the fields. With `--global`, fields supply missing global values and each local group can override them. Otherwise fields apply to each group. Fields remain in the window for subsequent commands. The console has no saved campaign preferences. The legacy Start and Acquire workflows are separate.

* Both fields blank and no command bounds preserve the original behavior. Each effective lane needs either both bounds or neither. Use finite nonnegative seconds, including fractions, with minimum ≤ maximum. Equal bounds give fixed pacing. Zero/zero disables intentional action waits. The pair has no 86,400-second cap.
* Each lane starts a separate timing generator derived from the existing seed (default 13), including when continuing on a reused page. A uniform draw precedes each site navigation attempt, filter click, discovery or recovery scroll, continuation scroll and click, right-click, menu hover or selection, viewport positioning and screenshot shortcut. Identical seeds, bounds and action paths reproduce sampled delays. Discovery draws remain independent. Page state, actual elapsed time and human behavior are not reproducible from a seed.
* The pair replaces `--action-delay`. Group startup `--delay`, post-scroll and continuation settling (`--scroll-delay`, defaulting to the larger of 250 ms and `--ui-settle`), retry backoff, readiness, menu and screenshot settling, checks and verification remain in force. No randomized waits occur during polling, evidence collection, cleanup or between journal commit and dispatch. F8 and the existing stop control interrupt pacing. Pacing consumes group and overall budgets. Navigation, menu lookup and delivery timeouts retain their own windows. A page can still change during a wait and fail a fresh target check.
* In `report.json`, match `plan.lanes[i]` (effective `min_delay`, `max_delay`, `seed`) to `lanes[i].pacing`. Each ordered event gives the action, sampledSeconds, elapsedSeconds and, on interruption, the reason in `interrupted`. A wait records no delivery credit. Existing attempt durations include time spent pacing inside the attempt.
* [Foundation findings](../../../issues-and-bugs/5c4cee98572642140e67cdd3326dfd2286ccc02c.md) still apply. Standalone viewport routing can override a destination. Photography runs per lane and explicit acquisition count can limit viewport count. Without `--continuous`, new pages add navigation draws. These choices affect action order and remaining time.

## Proof

Each run writes under REDOWN_LAB/image-runs/RUN. Keep private. `report.json` includes the plan, source pins, actual Chrome version when reached, group and lane totals, slots and attempts. `summary.md` reports open reasons, failures and completion. `attempts.jsonl` appends revisions keyed by attempt ID before input and after observation. Use the final revision per ID. `partial.json` is a recovery snapshot. A process crash can leave only earlier revisions. `campaigns export latest` validates and returns the existing files read-only. `recorder.private.json` holds the validated extension session when available. Missing coverage, queue caps and failed cleanup are reportable gaps. Session count is limited to eight, with 20,000 events and a detail threshold of 16,000, queue limit 4,096 and default four-hour expiry. Export or Forget manually as appropriate. No automatic deletion.

For RESTORE_PENDING compare image-restore.json original and desired values with the indicated menu or screenshot choices in Mini. Refresh History and inspect actual files first. Restore original choices manually if necessary and verify them, including the intended account and Debug Mode. Archive that marker outside the active path only after resolution. Legacy restore.json has its own recovery flow. Do not retry a pending or ambiguous write. A terminal provider checksum or readback proves delivery at the extension tier. Independent Local proof additionally hashes the on-disk file, checks size and the expected destination, and verifies PNG structure/dimensions for screenshots. The provider proof is not an independent second account inspection. A source digest alone cannot prove delivery.

### Diagnostic dictionary

* `image-plan/1` carries version 1 site descriptors, requested URL and explicit caps. A private in-memory navigation string is removed before serialization. `image-report/1` → lanes → slots and `image-attempt/1` distinguish a requested output from each physical try. `image.displayed`, `image.host`, `image.frame` and `actualTop` are observed via Chrome. The extension event's `provenance` version 1 separately records `sourceUrl` from srcUrl or linkUrl, `hostUrl` from frame/page/tab, `topUrl`, `frameUrl`, `finalUrl` and up to five checked `redirects`. Chrome can supply the top page as frameUrl. A screenshot's sourceUrl is unavailable. The target remains an observation in Python.
* Each value is observed or unavailable. A redaction bit marks altered observed values. Credentials, fragments, known secret parameters, opaque identifiers, private paths and long strings are removed or condensed. Safe ordinary queries remain. Python uses SHA-256 correlation. JS uses bounded FNV-1a over up to 16,384 UTF-16 units for diagnostic joining, never authority or a byte checksum. Neither method guarantees anonymity. Review unfamiliar URL conventions manually before sharing. No telemetry grants site or destination access.
* Join gestureId from worker input through operations attempt and operationId to acquisition, output and settlement. A pre-admission denial may have no operation. Exact stage, code, HTTP status when observed and mechanism survive separately from delivery proof. A missing field is unknown. Browser network errors alone do not prove CORS. Source URL details live only in bounded recorder evidence when active and private kit files. History keeps IDs, stage, output names and proof.
* Replacement requires a matched gesture, operation and acquisition code at a source stage, rejected journal and zero outputs. Store the failed attempt before advancing. Success resets consecutive failures. Stop that native lane at SOURCE_FAILURE_LIMIT_REACHED, ATTEMPT_LIMIT_REACHED or candidate exhaustion. Unknown delivery triggers reconciliation without redispatch. Screenshots restart at the original image queue. Compare rightClickFirst and rightClickAll acquisition and delivery fractions separately from completion. Missing evidence earns no verified credit. An observed source rejection alone cannot establish a regression against Regular.

## Source map

Runtime paths below are under redown-mini/src at 415ef101e84c47df41000b7f2c790821b90c57d9. Kit paths are under laboratory/agent-native/campaign13 at kit.json source. Use `python knowledge.py acquireSource` from that directory for exact symbols. knowledge.json indexes paths, lines, hashes and producer locations. Historical handbooks describe prior builds. This delta supersedes older acquisition and planner instructions.

| Capability and status | Donor and Mini implementation |
|---|---|
| Menu intent, direct cross-origin image verified locally | Base fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4 src/basic/host.mjs:18–20,59,101 and src/basic/lib/common.js:41–52 → worker.mjs:188–240 and contract.mjs:21–35. Copy srcUrl first, otherwise linkUrl. Never switch to the enclosing link after failure. No injected reader, frame ID, click URL length ceiling or persistent document check on native acquisition. Stale generation, rate, account epoch and target checks remain. Direct audio/link paths implemented, live comparison open. |
| Network authority, live direct and redirect verified | Base extension/manifest.json:38–53 and src/basic/lib/source.js:7–64 → manifest.json:23–46, source.mjs:10–75, browser.mjs:75–91. Check Chrome access each hop. Keep Base literal ranges via public-address.mjs:1–16 from right2cloud-module/src/public-address.mjs. Reject embedded credentials, private literal ranges, dotless, trailing-dot and reserved local names. No DNS inspection. Strip fragments. Credential-free, no referrer, no-store GET. No new runtime package, content script, provider or OAuth scope. The separate right2cloud-module/src/source-fetch.mjs:4 idle timer and transfer model are outside Basic. |
| Redirect adaptation beyond the Basic Fetch implementation | source.mjs:218–270 observes Chrome's opaque manual redirect through webRequest. Filter to host, extension-initiated tabless XHR, GET, exact URL and one request ID. Serialize identical URLs through headers. Require a single Location, allow a queued event 50ms and remove the listener in finally. Direct Fetch still works if registration fails. Follow 301/302/303/307/308 with validated relative resolution, five hops maximum, no HTTPS downgrade. Unverifiable redirects fail explicitly. Base's real 302 produced no output in the comparison. Other statuses and hop limits have controlled coverage only. |
| Deadline and validation, controlled boundary and real delayed reads | Base src/basic/lib/source.js:103–241 → source.mjs:76–217. A 45s AbortController covers fetch and body across hops. Browser API pulse every 20s during acquisition supports worker lifetime. A restart can still interrupt. Preserve HTTP errors, reject 206 or Content-Range, HTML MIME or matching initial 4 KiB, empty, malformed length, oversized or incomplete payloads. Avoid comparing encoded length to decoded size. Count actual bytes through a reader and cancel it on exit. Allocate fixed declared length or grow and transfer to fixed storage, with a fixed 32 MiB fallback. No preview copy. Missing permission, access API failure, timeout and unclassified read failure have separate codes. |
| Output bytes and naming verified locally on samples | Base src/basic/lib/source.js:76–102 and src/chrome/local-save-downloads.mjs:105–118,178 → filename.mjs:1–76, operations.mjs:14–54,169–245,291–307,329–460,522–539. Prefer UTF-8 disposition then plain filename (header ≤8192) then decoded final segment. Normalize unsafe/reserved names, use known signature/type suffixes and append operation/output ID for correlation. Unknown MIME falls back to octet-stream. One Uint8Array, name, MIME and one claim go straight to SHA-256 and delivery. No worker FileReader. Local creates marked base64 data only for download. A full Chrome source match differs from truncated-prefix history evidence. Two active slots per provider plus one capture, bounded pending counts and 100 journal rows. Decoded-byte metrics exclude string, network, digest and browser copies. Two concurrent 32 MiB controlled transfers do not establish worst-case process memory. |
| Cloud implemented, live blocked | Same bytes and target authority reach existing adapters. Google checksum or readback (google.mjs:412–417), Dropbox content hash (dropbox.mjs:266) and OneDrive readback (onedrive-upload.mjs:119–182). Never reroute to another account, root or Local. Reconcile existing records after errors. Missing proof stays open. |
| Screenshot shortcut verified locally | worker.mjs:138–185, browser.mjs:5–73 and operations.mjs:379–382 preserve document watch, activeTab/scripting, capture pacing, routing, PNG decoding and separate authority. Capture can legitimately fail on a changed tab. |
| Diagnostic producer and consumer exercised | worker.mjs:138–140,194–233, operations.mjs:149,331,363,413–417,524, recorder.mjs:3–26,130,299,449–487 and provenance.mjs:1–48 → evidence.py:173–220 and session.schema.json. Guarded recording has no network or dispatch authority. Preparation retains the stage even when a later catch handles the error. source.test.mjs:1–92 includes actual recorder serialization. source-session.json is the synthetic fixture consumed by test_campaigns.py, separate from live reports. |

### Instrument decisions

* Pinned e6b183b4579a86899014f43a068362286f51fda5 registry and navigation files sites.py, photos.py, desktop.py and windows14.py already matched this branch. Retain photos.py:25–65,157–259 release/inventory checks on the structured lab only. Keep windows14.py:376,1167 OS menu targeting. No presentation/runtime import.
* Research-only Playwright 1.62.0 (Apache-2.0, Windows/Linux Python 3.10+) connects locally to installed Chrome with no_defaults. This preserves download settings. OS accessibility alone omitted empty-alt images. DOM currentSrc and elementFromPoint identify their actual resource and hit point. A vision dependency cannot reliably supply URL identity. No downloaded automation browser, model or API key is required. requirements.txt and check-kit.py install the pinned addition. Missing packages, policy or unsupported CDP can block physical work.
* research.py:59–76,707–715 and launcher.py:814–833 route the same parser. campaigns.py:63–143 sanitizes and selects the mode, :145–345 validates defaults, bounds, unions and independent lanes before effects. plan14.py:10–69,98, acquisition.schema.json and daily14.py:285–456 preserve recognized historical builds, route widths and focused proof. acquire.py:35–58 checks the matching receipt. gui-check.py, test_xiv.py and paired-control.mjs follow the new identities and legacy selector. package14.py assembles Git objects, checks member parity and includes test-only donor dependencies in the kit.
* chrome_images.py:24–124 joins trusted extension gestures to the requested document, image and operation. Driver.start:186 checks profile PID, actual flags, one context, extension ID/version and SHA-256 of every installed member. :273–373 starts private recording when possible, checks provider first and navigates. :374–477 reads current choices, writes by revision through the Shelf, checks topology/shortcut, persists a restoration marker, then restores and verifies. :478–633 scans up to 24 frames and 128 eligible images per frame per batch, minimum display 72×60, avoiding common icons and ads. Budget is min(120, 8 + 2 × max attempts). Scroll, recheck document identity, viewport, ancestors, foreground process and OS hit. Pair within group by source and seed, block if a paired target disappears. :634–829 sends only physical gestures and observes journal, provider proof and files. :830 onward ends the owned recording, restores debug and closes lab tabs.
* experiment.py:31–88 separates slots from attempts. :90–199 handles time, safety, replacement and recovery. :200–337 exports and checks reports. :338 onward owns the desktop lock, kit verification, append ledger, durable snapshots and final cleanup. test_campaigns.py covers counts, grouping, shell quoting, old syntax, reset, fifth failure, exhaustion, uncertainty, skip isolation and export. Full checkout verification uses `python -B knowledge.py --check`, `python -B -m unittest discover` here and `node --test laboratory/agent-native/campaign1{1,2,3}/*.test.mjs` in Bash at the repository root with fake-indexeddb available.

## Limitations

The branch evidence directory laboratory/agent-native/evidence/source-acquisition-parity contains the exact qualification record. Chrome Linux proved selected Local saves. Live cloud identity, upload and account changes, three target sites, Windows UI Automation, manual selection, real permission withholding and every media/server variant remain unqualified. HTTP 403, private or signed resources, unsupported streams, browser policy, consent and expiry can still prevent saving. The engine targets accessible HTTP(S) img elements. CSS backgrounds, canvases, shadow trees, obstructions, zoom, virtualized or changing content, localization and challenges can prevent targeting. Distinct URLs need not mean distinct content. A screenshot hash does not prove the visual meaning of the pixels. Verify uncertain output before further runs.
