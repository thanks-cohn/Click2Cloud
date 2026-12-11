# Windows CMD pilot · ReDown 0.1.7

Use a disposable Chrome profile that permits unpacked installation and a new Downloads directory that you control. Use the exact delivered ZIP, or build the recorded runtime revision with the following commands. Compare both digests with the [delivery receipt](../evidence/campaign-xii/qualification.json).

```cmd
node redown-mini\build.mjs && py -3 -B redown-mini\package.py
py -3 -B laboratory\agent-native\campaign11\package-check.py HEAD
py -3 -B laboratory\agent-native\campaign11\physical.py fixture
```

In Chrome Extensions, load the exact `redown-mini\dist\unpacked` folder. Record Chrome version, extension ID and whether this is a fresh install or an update at the same path. In ReDown Settings, assign both Chrome shortcuts. Start with empty Downloads and leave only Local ReDown enabled. Use native right-click on the fixed loopback image and activate one menu item. Use both Screenshot shortcuts. Verify the first save works with the Shelf closed and with Google Drive disconnected. Add Local General Downloads by applying the [two-Local menu sample](fixtures/menu-local.json). Repeat for both native leaves. Apply the [two-Local Screenshot sample](fixtures/screenshot-local.json). A screenshot gesture should produce exactly two distinct files in the intended relative locations. For the four-position fixtures in this unregistered build, only the two Local positions can deliver.

For the field-specific short and long JPEG observations, serve the deterministic JPEG fixture in a second CMD window. Use the printed loopback address. Verify both independent SHA-256 values against the printed oracle after Chrome save and again after restart. Use the inherited PNG fixture for automated single-output screenshot checks.

```cmd
py -3 -B laboratory\agent-native\campaign12\jpeg-fixture.py
```

For calibrated PyAutoGUI clicks, follow the [XI fixture and calibration](../campaign11/PILOT.md#calibrated-pyautogui-journey). The historical script calls its Mini instrument profile `mini-v2`. Use version `0.1.7`, the actual v0.1.7 extension ID, and fresh screenshots of each displayed native label. Use the authorized controlled fixture and one exact selected leaf per plan. Keep short, large, repeated and unrelated-image controls separate.

```cmd
py -3 -B laboratory\agent-native\campaign11\physical.py check-plan C:\ReDown-Test\plan.json && py -3 -B laboratory\agent-native\campaign11\physical.py native C:\ReDown-Test\plan.json
py -3 -B laboratory\agent-native\campaign11\physical.py binding-1 C:\ReDown-Test\plan.json && py -3 -B laboratory\agent-native\campaign11\physical.py binding-2 C:\ReDown-Test\plan.json
certutil -hashfile "C:\ReDown-Test\downloads\ReDown\FIXTURE-BASENAME.jpg" SHA256
```

Record requested and actual basename for synthetic fixtures only. In History, find the operation, then enable Debug Mode in Settings and run `diagnostics {"operationId":"YOUR-CONTROLLED-OPERATION-ID"}`. Take one observation immediately and another after a natural worker idle and complete Chrome restart. Refresh existing history, check that a second physical file did not appear, and independently reopen and hash the fixture. A new verified prefix tier still uses Chrome source metadata and reported size. Preserve unknown results, disk full, cancellations and failed evidence as separate outcomes.

Use each advanced diagnostic only with explicit synthetic fixtures. The package has no registered Drive client. Registration, connection to an actual Google account, hosted testing and store review remain separately authorized work.

## XII.1 pilot

Use Windows CMD at the repository root on `redown-mini-xii-1-polish`. Start with the plain package in a disposable Chrome profile that allows unpacked extensions:

```cmd
git branch --show-current && git rev-parse HEAD && node redown-mini\build.mjs && py -3 -B redown-mini\package.py
type redown-mini\dist\build-receipt.json && certutil -hashfile redown-mini\dist\redown-mini-0.1.8-unpacked.zip SHA256
start "" chrome.exe --user-data-dir="C:\ReDown-Test\Chrome-XII1" chrome://extensions
```

Enable Developer mode for the disposable profile and choose **Load unpacked**. Select the exact absolute `redown-mini\dist\unpacked` directory. Verify its path, version `0.1.8`, and recorded ID in the Details view. Run the update comparison with the same unpacked path and disposable profile after recording the prior package hash. Keep the owner’s regular profile and download files separate.

1. Set Chrome Downloads to a clean directory. In Settings, inspect both assignment rows before changing anything. Assign each binding in Chrome’s shortcut page, checking for existing collisions. Return to Settings and compare the displayed assignment with Chrome.
2. Import a [v1 Local fixture](../campaign8/scenarios.json) using its `screenshotManifest` member as the JSON file and then the [v2 two-Local fixture](fixtures/screenshot-local.json). Observe preview readiness, exact paths, Apply, export/reimport and Undo. For v1 expect `Downloads\ReDown-Mini\`. For v2 expect one file per selected, usable canonical destination. Include the separate [v2 four-target fixture](fixtures/screenshot-all.json), where unregistered cloud outputs are unavailable. Use both deliberately assigned shortcuts, restricted page and changed active-tab negative controls, with History open after each gesture. Observe identical bytes for both Local outputs after one v2 capture. Compare file names and paths to the receipt and inspect the actual PNG.
3. Repeat after Chrome restart. Match freshly saved synthetic file hashes using `certutil -hashfile "C:\ReDown-Test\downloads\ACTUAL-FILE.png" SHA256`. For native right-click, use [the calibrated instrument and existing fixture](#windows-cmd-pilot--redown-017) and both Local targets, plus the retained JPEG cases. Distinguish bytes and location on disk from Chrome's completion evidence.
4. Measure the actual Shelf viewport with DevTools `({width:innerWidth,height:innerHeight,devicePixelRatio})`. At fixed widths hover during slow and rapid transitions, cross to the adjacent card, tab and Escape, manually disclose and test touch and reduced motion where available. Note file paths and screenshot evidence on failure. Normal frames keep footer and top navigation fixed while content scrolls. Very short viewports scroll naturally. Record device and viewport rather than assuming the owner's screenshot widths.

After separate Chrome OAuth setup and authorization, build and package the registered profile in the same CMD session:

```cmd
node redown-mini\build.mjs --registered "C:\ReDown-Test\oauth-profile.json" && py -3 -B redown-mini\package.py --registered
type redown-mini\dist\registered\build-receipt.json && certutil -hashfile redown-mini\dist\registered\redown-mini-0.1.8-registered-unpacked.zip SHA256
```

Use a separate disposable profile and load `redown-mini\dist\registered\unpacked`. Compare version, absolute path, extension ID and scope to the receipt before authorizing consent. Test exact root and prepared-folder writes and readback, logout, revocation and changed actor, interrupted publication or ambiguous reply, restart, duplicate prevention, both bindings, and Local independence before and after each transition. Inspect exact names, parent IDs and independent file bytes for the authorized synthetic input. [Separate Console setup](PUBLIC-REVIEW.md#xii1-registration-and-review)
