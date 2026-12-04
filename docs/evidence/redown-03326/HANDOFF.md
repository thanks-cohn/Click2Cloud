# REDOWN 0.3.32.6 candidate handoff

The integrated runtime is `55df1287279cc376ae26e1408b4ab2100df3240f` on
`codex/redown-03326-virgin-onboarding-and-media`. It is a descendant of
`f276e1996c3c66a13d9b89fd1543e7381289131e`, with new behavior taken from
the exact golden reference `8c3fd4d4b380049da8efb0e96404e242b225c326` where
the comparative audit showed a gain. The archive contains the exact tested
runtime files. The branch's later test and evidence commits leave those
runtime bytes intact. [Package identity](package.json) · [Unpacked ZIP](REDOWN-0.3.32.6-55df128-unpacked.zip) · [Windows CMD and owner acceptance](WINDOWS.md)

The candidate is available for owner acceptance. Physical Windows,
authorized live providers and substitution of unavailable historical
artifacts remain open. No release stage has advanced.

## Verification on the exact candidate

| Gate | Result | Evidence |
| --- | --- | --- |
| P/G matched starting points | PASS for baseline custody. P's 890 main and 754 focused JavaScript tests pass. G's 804 main tests and 14 golden onboarding fixtures pass. P also saves under the matched absent-Welcome positive control after preparation. P fails the controlled duplicate-callback, independent peer ACK, pre-discovery continuity, public bucket and early-default controls. | [Audit](AUDIT.md) · [Protected happy path](protected-onboarding.json) · [Golden onboarding](golden-onboarding.json) |
| Virgin onboarding, workspace Chromium and local Workerd/R2 | **15/15 PASS.** Touch, skip, dismiss, untouched and absent Welcome, combined cases, private reuse, public explicit choice, R2 activation, pre- and post-discovery restart, lost probe, cold first click and missing Workers.dev subdomain. Each verified exact bytes, one publication, one unified History record and badge `1`. | [Onboarding receipts](onboarding.json) |
| Independent first use in Simple, Narrow and Depth | **3/3 PASS.** Installed Chrome for Testing 158 on X11, real native menu input, one save, matching independent local R2 bytes and Shelf closed per mode. Account and provider HTTP are controlled. | [Native first-save receipts](native-first.json) |
| Installed Shelf and default native rendering | **PASS.** Actual Chrome for Testing side panel, real Chrome registration and native input. The managed Chromium initially refused unpacked loading. An additional stale-build check was corrected by running the exact runtime pin with identical archive bytes. | [Installed Shelf](installed-shelf.json) · [Native menu](native-menu.json) · [Managed browser result](installed-managed-blocker.json) · [Stale-build check](installed-stale-check.json) |
| Multi-provider menu burst | **125 callbacks PASS.** 118 verified and seven expected denials. Drive 32/1, OneDrive 31/1, Dropbox 26/4 and Cloudflare 29/1. Includes Basic isolation before Cloudflare, four-provider coexistence, varied contexts, Shelf closed, browser restart and no new prompts or duplicate writes. | [Seed 271127 burst receipts](burst.json) |
| Established account with four buckets | **116/116 PASS in fixture.** Forty Simple, forty Narrow and thirty-six Depth routes use four independent Workerd/R2 buckets. Exactly 29 objects in each bucket with matched paths and hashes. Historical owner live manifest remains unavailable here. | [Per-route receipts](established-116.json) |
| Python Laboratory | **100/100 PASS** on P and exact candidate with seed 271127, including 52, 65 and 83. Uses the original paired protocol and independent local R2 oracle. | [Candidate run](python-candidate-run.json) · [Candidate full campaign](python-candidate-campaign.json.gz) · [P run](python-baseline-run.json) |
| Saved-media playback | **14 positive files PASS** in History and Explorer. Twelve Checkpoint 1 mode-and-format combinations plus PCM WAV and AAC M4A in Simple. Decoded frame delivery or measured audio signal, pause/seek, video fullscreen, no autoplay, exact reopened SHA-256 and object URL cleanup. Corruption, replacement, expired/denied/offline and truncated data are handled. A parallel ordinary save completed while a media read was held. | [Playback receipts](playback.json) · [Bound and identity unit cases](media-unit.log) |
| Source acquisition | **PASS.** Incomplete 206 rejected at headers, zero published files. Twelve ordinary controls, complete 206 and 100 MiB streaming passed independent byte readback. | [Candidate replay](source-replay.json) · [P/G comparison](PG-source-replay.log) |
| Interactive wait | **PASS.** Packaged Basic cards do not warn while the mocked original connect remains valid before five minutes, accept its completion, and clear a timed-out reconnect message on verified late status. P's control produces `BASIC_MESSAGE_TIMEOUT` earlier. Cloudflare duplicate callback waits for the held exchange and verifies once. | [Candidate](basic-window.json) · [P control](basic-window-baseline.json) · [OAuth trace](first-patch.log) |
| Main, focused, Right2Cloud and API documentation | **PASS.** 902/902 main, 766/766 focused, 50/50 Right2Cloud, API registry 78 methods and three referenced shortcut commands, package build successful. | [Main](final-full.log) · [Focused](final-focused.log) · [Right2Cloud](final-right2cloud.log) |
| Native Alt+Q and inherited browser runners | **Alt+Q PASS** for exact PNG and R2 readback with Shelf closed. Full screenshot runner **FAIL** on both P and candidate at its old History row selector. Product, release-browser and image-gallery runners **FAIL** on both at the old Remotes heading selector. The older broad Basic runner also stops at a stale readiness label. These attempts remain visible and receive no overall PASS. | [Candidate screenshot](final-screenshot.log) · [P screenshot](P-screenshot.log) · [Product candidate](C-product.log) · [Product P](P-product.log) · [Gallery candidate](final-gallery.log) · [Gallery P](P-gallery.log) · [Release runner candidate](final-release-browser.log) · [Release runner P](P-release-browser.log) · [Basic broad attempt](basic-broad-attempt.json) |
| Physical Windows, genuine login and real provider bytes | **BLOCKED.** This environment has no physical Windows Chrome or authorized live QA provisioning credentials. This applies to fresh/established Cloudflare, the three Basic providers individually and together, the user's originally reported MP4, and the owner's 116 live target inventory. | [Windows and live acceptance procedure](WINDOWS.md) |
| Original intermittent default activation | **OPEN.** Historical debug response and correlated loaded build/account evidence remain missing. The repaired mechanisms were reproduced in matching fixture controls. | [Causal audit](AUDIT.md) |

## Reproduce the integrated verification

Run from the branch checkout after `npm ci --ignore-scripts --no-audit --no-fund`.
Build the exact runtime in a worktree at `55df128` for a byte-identical
runtime origin. To run the permanent fixture commands on the active branch,
copy that unpacked build to `dist/click2cloud` or assign
`C2C_BOOT_PACKAGE_ROOT`. Runtime test proofs above identify the exact
package revision. The strict installed-Shelf script requires the checkout
and build to have the same commit identity.

```sh
npm test
npm run test:focused
node --test right2cloud-module/tests/module.test.mjs
npm run check:api-docs
C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGED=1 C2C_RECONSTRUCTION_CASES=x,skip,start,open,absent,concurrent,ready,existing,public,activation,recovery,r2-recovery,cold-save,lost-probe,virgin-subdomain node scripts/test-boot-login-browser.mjs
C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGED=1 C2C_RECONSTRUCTION_CASES=playback-simple,playback-nested,playback-depth node scripts/test-boot-login-browser.mjs
C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGED=1 C2C_BURST_COUNT=10 C2C_RECONSTRUCTION_CASES=burst-google,burst-onedrive,burst-dropbox,burst-cloudflare,burst-mixed-nested node scripts/test-boot-login-browser.mjs
C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGED=1 C2C_BURST_COUNT=25 C2C_RECONSTRUCTION_CASES=burst-mixed-depth node scripts/test-boot-login-browser.mjs
C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGED=1 C2C_BURST_COUNT=50 C2C_RECONSTRUCTION_CASES=burst-mixed-simple node scripts/test-boot-login-browser.mjs
C2C_BASIC_INTERACTIVE_ONLY=1 node scripts/test-basic-reliability-browser.mjs
C2C_REPLAY_BUILD=dist/click2cloud C2C_REPLAY_LARGE=1 node scripts/replay-reconstruction-media.mjs
C2C_REPLAY_BUILD=dist/click2cloud C2C_ESTABLISHED_116=1 node scripts/replay-reconstruction-media.mjs
PYTHONPATH=11.25.2026/live-python-lab/python python3 -m redown_live_lab right-click-fixture --seed 271127 --cases 100 --timeout-seconds 2400
REDOWN_NATIVE_INPUT=1 xvfb-run -a -s "-screen 0 1400x1000x24" node scripts/test-right-click-readiness-browser.mjs
```

Set `C2C_CHROME_EXECUTABLE` to Chrome for Testing as needed. The native
command also needs Python Xlib, ImageMagick and Tesseract. Package and provider
claims use their respective real or controlled evidence layers. The exact
historical live 116-target artifact and original incident diagnostic are
marked **HISTORICAL_ARTIFACT_MISSING**. The new four-bucket fixture covers
the same routing and byte properties locally. Substituting it for owner
acceptance needs the owner's decision.

[Human preservation ledger](PRESERVATION.md) · [Machine-readable requirement and path ledger](ledger.json)
