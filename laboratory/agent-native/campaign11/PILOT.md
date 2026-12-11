# Owner Local pilot

Use a disposable Chrome profile where unpacked extensions are allowed. Install from a fixed test path for an update or use a distinct absolute test path for side-by-side. Set Downloads to an empty directory you control. The Shelf identifies Mini version and current readiness. Assign each Chrome-owned shortcut manually and record both exact chords and the extension ID shown in Chrome Extensions.

From the checked-out XI root on Windows CMD, build and package with separate verified tools.

```cmd
node redown-mini\build.mjs && py -3 -B redown-mini\package.py
py -3 -B laboratory\agent-native\campaign11\package-check.py HEAD
```

Compare the member and ZIP digests with [qualification](../evidence/campaign-xi/qualification.json). The installed product has no operating-system command bridge. For a read-only observation, open the Shelf's Command console and enter the exact operation ID from controlled activity. This outputs build/extension and Chrome version, requested basename, candidate basename where ownership permits, observed state/size, URL presence, marker comparison and failed predicate.

```text
diagnostics {"operationId":"copy-the-exact-id-from-activity"}
```

If only a previous V1 installation can reproduce the issue, use Chrome Downloads and the owned folder manually. Record actual basename and size, and reopen the file. Report the operation ID, visible item status, package digest, Chrome version, and file SHA-256 only when the file is an authorized fixture. Do not share a profile, absolute private path, data URL or browser history.

## Calibrated PyAutoGUI journey

The tester has a desktop with existing PyAutoGUI available. Start the fixed loopback fixture from the checkout.

```cmd
py -3 -B laboratory\agent-native\campaign11\physical.py fixture
```

Use the displayed loopback address in the disposable profile. Make two tightly cropped PNG templates from the actual display, one of the selected fixture image and one of the rendered native menu item. Retain those in the test directory with a plan JSON. Set the test directory marker named `.redown-fixture-downloads` inside the owned download directory. Use the actual viewport dimensions and two interior calibration samples from distinct colors on the fixture page. The template below illustrates the typed shape. Replace example values with observations from the test lane.

```json
{
  "schemaVersion": 1,
  "profile": "mini-v2",
  "version": "0.1.5",
  "extensionId": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "downloadRoot": "C:\\ReDown-Test\\downloads",
  "fixtureLocator": "fixture.png",
  "nativeMenuLocator": "native-menu.png",
  "shortcuts": ["alt+q", "ctrl+shift+y"],
  "viewport": [1280, 720],
  "markers": [[10, 200, 55, 163, 144], [40, 450, 222, 127, 73]]
}
```

Run `check-plan` first. For each physical invocation, confirm the disposable profile and switch back to the authorized fixture before the five-second countdown ends. Perform one action at a time. After a natural idle and browser restart, use the read-only diagnostic and optional explicit refresh, then verify the old file remains singular.

```cmd
py -3 -B laboratory\agent-native\campaign11\physical.py check-plan C:\ReDown-Test\plan.json && py -3 -B laboratory\agent-native\campaign11\physical.py native C:\ReDown-Test\plan.json
py -3 -B laboratory\agent-native\campaign11\physical.py binding-1 C:\ReDown-Test\plan.json && py -3 -B laboratory\agent-native\campaign11\physical.py binding-2 C:\ReDown-Test\plan.json
```

A row reporting browser completion, a DOM click and a verified physical file have separate receipts. Repeat native source, screenshot binding and no-match controls with the same portable Manifest inputs on each applicable profile. Authorize no live provider effects for this pilot.
