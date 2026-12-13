# Simplify4GUI verification

**Start with [the installation and operation guide](../../campaign13/README.md) and [Research Kit 0.1.12](redown-mini-0.1.12-research-kit.zip).** It includes [Mini 0.1.11](redown-mini-0.1.11-unpacked.zip). Both are development candidates. The live 330-second ReDown demonstration is still open.

## Physical attempt

[physical-blocked.json](physical-blocked.json) records run `20261213-093939-96fae670` from the extracted kit. The normal `run --campaigns 1 --max-seconds 330` command stopped during retrieval of release-checksums.json with SITE_UNREACHABLE. Zero active seconds, zero actions, zero pending writes and unchanged preferences. The network denied access to the GitHub Pages site and the image mirror. Managed Chromium also reported “Loading of unpacked extensions is disabled by the administrator.” No policies or profile permissions were changed. No live recorder session or ReDown cloud outputs exist for this run.

## Separate desktop observations

The available host ran Debian 13, X11 on an isolated Xvfb display with Xfwm, 1360×900, and Chromium 155.0.8059.79. Input went through PyAutoGUI and Xlib. The lab read native accessible controls and captured pixels with Pillow.

* [Research Console](research-console.png) shows the packaged GUI at 900×680. The launcher smoke test exercised an isolated setup and a blocked run with report validation. F8 and F9 were detected separately on X11.
* The research-site checkout at `3175e4142a7769fef17d4e58fbdebb2c469d565c` produced the pinned catalog SHA-256 `5f2aa28e00f9d03346e964c0f6a4a8726e7bd09d54c0b84dc82a3b590b2ed411`. The local page exposed 1,040 photo entries. The desktop path toggled Machine Vision, found the individual result for IMG-03077178A0 and cleared search. The full photo inventory was unavailable. This local check did not replace the deployed site in the runner.
* A real Chromium [right-click menu](chromium-native-menu.png) and [download](chromium-native-download.png) used the browser's **Save link as** on a locally served technical fixture from that checkout. The [downloaded 49-byte file](chromium-native-doc-002.txt) matched the fixture byte for byte. This checks native input and file delivery only. The PNGs are desktop observations. No ReDown menu or Alt+Q result is credited.
* [Standalone Shelf](controlled-shelf.png) shows the production page served as HTML with simulated browser API responses. Native desktop input reached the bottom of Settings with Debug Mode off. The lab read all four route choices, expanded the disclosures, read 25 operation and output IDs on the first page of a 27-row History, observed persistence after reload and collapsed again. This checks rendering and accessible controls. The actual Chrome panel lifecycle was exercised by controlled API tests.

## Controlled pair

[Research JSON](controlled-research.json) and [recorder JSON](controlled-recorder.json) come from one offline integration run `20261213-093942-a57cfb77`. The fixture used the production journal, recorder and Python campaign loop, temporary files, simulated input, simulated Chrome Downloads and Drive responses, and test images. It completed in 11.909 active seconds without duration padding. No account was contacted.

| Measurement | Observed |
| --- | --- |
| Action mix | 12 originals, 7 thumbnails, 7 screenshots |
| Destinations | All four native leaves across actions, Local ReDown and General Cloud on screenshots |
| Output correlation | 33 exact joins, 261 recorder events, 0 gaps |
| Action verdicts | 9 Local passes and 17 with cloud review pending |
| Restoration | Verified in the fixture |

The independent reconcile command linked every output. MATCHED describes recorder corroboration only. The redacted file includes the SHA-256 of its paired recorder. Controlled test IDs cannot be used for Drive review.

## Reproduction and remaining checks

The work order is `bbeae02d66e04616ea73d52a94bbbc8f23d1c3c8`. Mini was built at `b0f337b8131f5afec95eb1dbee3ef9869254b4d9`. The first internal kit at `c806a5dc555d7b9f8e51a97862637e0663e4085d` had SHA-256 `993f284a3f6a517c589e620db0a2abafb6201da8bd1dbddb4a8c14d613574abc`. Its standalone identity test needed Git history. The delivered kit at `65b1fe7148553fdabd041659c4bcb48f0c78c332` includes the pinned reference and build scripts. Two builds in separate directories matched byte for byte. The unpacked ZIP also matched Mini's own packager. See [manifest](manifest.json), [build receipt](build-receipt.json), [package hashes](SHA256SUMS) and [evidence hashes](EVIDENCE-SHA256SUMS).

On Python 3.12.14 and Node 24.22.1, from the extracted kit's laboratory/agent-native/campaign13 directory, with the checkout removed from the Python import path, these commands passed.

```sh
python -m unittest test_xiv test_engine test_rounded
node --test *.test.mjs ../campaign12/*.test.mjs
python gui-check.py
```

46 Python tests, 54 JavaScript tests and the Tk check passed. PyScreeze and the desktop libraries emitted resource warnings on Python exit. A 24-campaign, 7,200-second plan was accepted without running a soak.

The real ReDown menu, Alt+Q, installed panel toggle, account sign-in and independent Drive file verification remain untested on this host. Windows 11, Garuda, other Linux distributions and native Wayland were unavailable. Installation guidance covers them by capability. No desktop success on those platforms is inferred from these tests.
