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
