# Research Kit 0.1.14 for Mini 0.1.11

[Research kit ZIP](redown-mini-0.1.14-research-kit.zip) · [SHA256SUMS](SHA256SUMS) · [Manifest](manifest.json) · [Mini build receipt](build-receipt.json) · [Runbook](../../campaign13/README.md)

Kit SHA-256 `3d151f20ab4e906bc5207638f3f349a135dfc4b949d730c000f83a7f3e5a026e`

Extract to a new directory. Keep the installed Mini, its source directory and existing private reports. On the authorized profile assign **Toggle ReDown Settings** to **Ctrl+Shift+H** once at `chrome://extensions/shortcuts`, leave Alt+Q on binding 1 and pin ReDown for toolbar fallback. Leave any conflicting command alone. Launch **launch.cmd** or **sh launch.sh** and press **Start**. Leave the desktop awake, unlocked and available to the lab.

Start navigates automatically, reuses or launches Chrome and begins a five-image sweep. Each image gets separate original saves followed by individual screenshot choices. The lab restores the initial choices before J07 originals and thumbnails and the rest of the catalog. The default is two hours. For one pass without a timer use `run --count 5 --campaigns 1`. Add `--journey SWEEP` for the first journey alone. Of the 42 existing journeys, 14 have physical handlers. Remaining entries report NO_PHYSICAL_HANDLER. Read the runbook for per-action timings, limits and automatic recovery.

## What ran on the desktop

[Selected driver events and download checksums](desktop.json) come from an isolated 1920×1080 X11 display with Chromium 155.0.8059.79. We used the Bungle UI from [b596c0b](https://github.com/thanks-cohn/ReDown-Research-Site/commit/b596c0b054c6ab96e2ea759d45a7d87fdf6fc8bb) served on loopback with local technical images. These focused probes exercised the acquisition helpers during development.

* With Chromium closed, automatic handoff launched the test profile, navigated, searched for IMG-00C710176E and opened the viewer. The physical right-click found no ReDown entry and recorded MENU_MISSING. The test closed the tab, invoked handoff again, reacquired the same image in the same window and used [Chromium's Save image as menu](continued.png). Another probe put a Tk input field in front and hid Bungle behind a different tab. The kit reactivated the same browser and selected Bungle. The Tk field remained empty.
* Across probes, three original PNG downloads of the same fixture and [one WebP thumbnail](thumb-menu.png) matched the served bytes. All four used Chromium's own menu. The managed browser blocked installation of Mini. No installed ReDown leaf or Alt+Q output was verified.
* The production Shelf ran as a standalone page with simulated Chrome services and storage. Physical checkbox clicks and readback after reload went from ReDown Folder to [General Downloads alone](general.png), back to [ReDown Folder alone](redown.png) and confirmed the original selection. The PNGs are desktop grabs. Settings exposed the simulated manifest default Ctrl+Shift+8 and Alt+Q. Actual Ctrl+Shift+H assignment, conflicts, native side-panel fallback and live Google Drive delivery remain unverified.

## Fresh extraction and controlled run

* Python 3.12.14 passed 55 tests in 8.98 seconds, including Stop, budgets, recovery, interrupted choices, late receipts, menu layouts, count overrides, report validation and continuation. Desktop dependencies emitted file and X11 socket resource warnings at shutdown. Node 24.22.1 passed 54 tests in 8.97 seconds. The Linux launcher plan and Tk defaults, blocked-run report and validation checks passed.
* [Controlled export](controlled-research.json) and [paired recorder](controlled-recorder.json) use the Mini journal and recorder with simulated UI, History, downloads and Google services and actual temporary local files. An unresolved baseline marker was preserved and recovered. Five distinct image IDs each received four original and four singleton screenshot actions. J07 added four originals and four thumbnails. The intentional 48-file limit left 32 J07 actions. All 48 operations matched the recorder without gaps. Local checks passed for 24 files. The 24 simulated cloud results remain REVIEW_PENDING. No unsettled writes remained. Restoration was VERIFIED. Screenshot visual fidelity was not checked.
* Timed test commands including unsuccessful probes used 156 seconds in aggregate, rounded up. Allowing another two minutes for preliminary checks and verification keeps the total below the 1,260-second test budget.

## Deployment and reproducibility

The Pages host returned HTTP 403 from the test network. The expected release SHA-256 `75457260472b703eb88c10c8adb20232d09c031ecffc8b7339f666c89c1cfe89` was reconstructed from the specified site source and prior owner hashes for unchanged artifacts. The local build listed 1,040 photos and 38 technical resources and passed 36 search vectors. [Pin provenance and local differences](../../campaign13/photo-v2.json) are explicit. The live deployment could not be measured. The kit still requires matching live manifest and asset bytes before acquisition. A mismatch will block startup. The complete unattended Start path, Windows, Garuda and a full-duration rotation remain unverified.

Runtime source [d873153e9694eefb3845891ced6a2fcf5b2fd7a9](https://github.com/thanks-cohn/Click2Cloud/commit/d873153e9694eefb3845891ced6a2fcf5b2fd7a9) descends from the requested base `363198bb0f39fbf7c831a8b8aa6696c6180c536a`. Two independent builds from the source commit matched byte for byte. The standalone Mini ZIP matched the 0.1.13 delivery. From the repository root with Git history available, reproduce with

```sh
python laboratory/agent-native/campaign13/package14.py rebuild d873153e9694eefb3845891ced6a2fcf5b2fd7a9
cd rebuild && sha256sum -c SHA256SUMS
```
