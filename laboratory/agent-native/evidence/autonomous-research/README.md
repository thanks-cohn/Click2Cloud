# Research Kit 0.1.13 · Mini 0.1.11

[Download the kit](redown-mini-0.1.13-research-kit.zip) · [Launch and update instructions](../../campaign13/README.md) · [SHA-256](SHA256SUMS) · [Build manifest](manifest.json)

Source `10c65576ddac93a113eca020cecb204315202fda` on `autonomous-research` descends from the tested publication `c716c16894e772b49da7515b75ee9756c68c3797`. Two builds from this source matched byte for byte. Rebuild with `python laboratory/agent-native/campaign13/package14.py NEW_DIRECTORY 10c65576ddac93a113eca020cecb204315202fda` from a checkout with history. Mini's unpacked ZIP matches the prior publication. Keep the existing Mini installation and shortcuts.

The extracted kit passed 50 Python tests, 54 JavaScript tests, the X11 Tk launcher check and launch.sh plan preview. From the extracted campaign13 directory use `python -m unittest test_xiv test_engine test_rounded`, `node --test *.test.mjs ../campaign12/*.test.mjs` and `python gui-check.py`. The Python desktop dependencies emitted resource warnings on exit. The time-only regression checks continued operation after a blocked journey, settlement and export. The test initially expected external review for two local saves. The corrected expectation requires a local pass.

## Two short demonstrations

Total elapsed campaign time was 130.97 seconds by monotonic clock, including restoration. These checks used the evolving lab before final packaging. The public Pages host was denied by network policy. Managed Chromium 155 rejected unpacked extensions. Policies remained unchanged. Tests used an isolated Debian X11 display at 1920×1080, the research site's source at `3175e4142a7769fef17d4e58fbdebb2c469d565c` served on loopback, and local technical images in place of remote photographs. The shipped catalog pin remains unchanged.

* **A, 62.64 seconds.** Searched the catalog, opened the viewer, captured the desktop, saved a [JPEG original](A-menu.png) and a [WebP thumbnail](A-thumbnail.png) with Chromium's native Save image as command and restored Machine Vision. The first save went directly to the managed downloads folder, so the expected Save dialog was absent. Verified the existing file without repeating the click. Navigated Providers, History, Settings and Screenshots on the standalone Shelf. Both starting destinations were ReDown Folder.
* **B, 68.33 seconds.** Clicked the standalone Shelf controls to enable General Downloads, disable ReDown Folder for [right-click](B-settings.png), add General Downloads independently for [screenshots](B-screenshots.png) and enable Expand All. Read the selections back after tab changes. Searched, captured and saved [WebP](B-menu.png) and PNG originals. Restored and read back both ReDown-only selections, collapsed Settings and verified the unfiltered catalog with Machine Vision off. The Shelf exposed uppercase AVAILABLE and NOT CONNECTED. The candidate handles uppercase and mixed case, and treats missing labels as unknown.

All four [browser downloads](browser-saves.json) matched the locally served file hashes. Those saves used Chromium's own destination. The screenshots were desktop grabs. Neither establishes installed ReDown delivery.

## Controlled acquisition and export

The production Shelf ran as a standalone page with simulated Chrome services. Its History was empty. In each demonstration the read-back choices and captured desktop PNG were passed to a separate controlled test of the Python loop, Mini journal and recorder using simulated dispatch, History labels and downloads with real temporary files. These pairs explicitly carry the controlled tier.

| Pair | Native simulation | Screenshot simulation | Exact recorder matches | Gaps |
| --- | --- | --- | --- | --- |
| [A export](A-controlled-export.json) · [recorder](A-controlled-recorder.json) | Original and thumbnail to ReDown | ReDown | 3 of 3 | 0 |
| [B export](B-controlled-export.json) · [recorder](B-controlled-recorder.json) | Original and thumbnail to General | General and ReDown | 4 of 4 | 0 |

The PNGs decoded at 1920×1080 and the seven file hashes were verified. No write was pending. Visual fidelity was not checked. Recorder sessions were controlled fixtures. Installed ReDown menu dispatch, Alt+Q, native Shelf lifecycle, live Google Drive, the public photo inventory, Windows and Garuda remain open for owner verification. All 42 journey IDs are selectable. The guide lists the 13 physical handlers and unsupported entries are reported explicitly. No extended or all-journey demonstration was run.
