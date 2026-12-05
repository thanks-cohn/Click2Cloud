# ReDown 3.34.3 qualification audit

Candidate for owner acceptance. Evidence was collected on Linux using Chrome for Testing 143.0.7499.4 and disposable profiles. The installed extension and native menus ran against fixture provider boundaries. Physical Windows and live provider acceptance remain open.

| Build identity | Value |
| --- | --- |
| Branch | `codex/redown-3.34.2b` |
| Runtime commit | `d4924354c4d49e549f404cb55d055e5e884bac39` |
| Manifest version and version name | `3.34.3` |
| Extension ID | `ajppphdiamdobknpamcheohmdbdbeoal` |
| Runtime source SHA-256 | `ebc6d2be1c6d0e9c846124a237b71c7540b0b53ee9368810eb781bde27e87783` |
| Worker SHA-256, base64url | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` |
| ZIP SHA-256 | `881dd28f7643bdabc8ac29c562097cba55b183c847839b43b7af54e59f9e2304` |
| Package | 816,619 bytes and 246 files. [Unpacked extension ZIP](package/redown-3.34.3-d492435.zip) · [SHA-256 file](package/redown-3.34.3-d492435.zip.sha256) |

## Windows CMD installation

Run this from a parent folder where `Click2Cloud-3.34.3` is available as a new directory. Git and Node.js 22 or newer are required.

```cmd
git clone --single-branch --branch "codex/redown-3.34.2b" https://github.com/thanks-cohn/Click2Cloud.git Click2Cloud-3.34.3 && cd Click2Cloud-3.34.3 && git checkout --detach d4924354c4d49e549f404cb55d055e5e884bac39 && npm ci && npm run build:extension
```

In `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select `Click2Cloud-3.34.3\dist\click2cloud`. For the ZIP, select the extracted folder that directly contains `manifest.json`.

For an in-place upgrade, keep the same profile and the existing unpacked extension path. Replace that path's files with the verified package, use **Reload** on the existing Chrome extension card and check that Chrome displays `3.34.3`. Keep a backup of the previous unpacked files and of the authorized profile data before upgrading. A rollback restores application files. It cannot undo confirmed cloud writes. ReDown 3.34.1 interprets newer navigation and artwork choices according to its original limits.

## Qualification gates

| Gate | Fixture result and acceptance boundary |
| --- | --- |
| Foundation and package | **PASS.** Exact ReDown 3.34.1 source and ZIP verified. Engineering passed 927 of 927 at the foundation and 929 of 929 on the rebuilt candidate. API reference validated 78 methods and three commands. Build key, manifest permissions, Worker digest and all candidate ZIP entries verified. Chrome displayed the version and the genuine Shelf returned the exact installed build. [Engineering](evidence/engineering.json) · [Installed identity](evidence/shelf-installed.json) |
| A · Authorized login and actual native first Save | **PASS.** On an installed Chrome Shelf, login alone prepared while Welcome stayed open and untouched. The first actual native Save was available during held Worker preparation. The accepted operation later produced one publication with independent byte verification and matching native generation and ACK. The matched ReDown 3.34.1 Welcome-open control also succeeded. [Native and baseline timelines](evidence/native-relay.json) |
| A · Welcome, actual Shelf close and restart fallbacks | **PASS.** Close, X, Skip and Start Saving each operated independently after valid OAuth, both with the admission transaction interrupted and with an admitted operation held before its alarm. The latter retained the original operation. Actual Shelf close required no dismissal or second right-click. Both cold restart boundaries recovered. Repeated true closures preserved an exhausted wake at attempt five. An unrelated browser window close did not admit setup. Stale session, wrong account, absent consent, concurrent relay, ready no-op and deliberate removal passed focused checks. A full installed denial and revocation permutation matrix remains open. [Native evidence](evidence/native-relay.json) |
| Native destination modes and Worker compatibility | **PASS for Simple and Depth. MIXED for Narrow.** One final matrix run made two deployment requests in Narrow and still published exactly once. The previous combined checkpoint qualified all three modes. The follow-up results are recorded below. [Native modes and upgrade controls](evidence/native-relay.json) |
| C · Uncertain receipt | **PASS for controlled read-only observation.** R2 contained verified bytes before inspection. Check receipt recovered the original operation without another save. A separate run recovered automatically through the existing wake. The causal explanation of the owner's Windows event remains **NOT_TESTED**. [Investigation](RECEIPT_INVESTIGATION.md) · [Evidence](evidence/receipt.json) |
| D · History geometry and visuals | **PASS for the measured geometry and access transitions.** At 280, 300 and 560 CSS px test widths, held retrieval and decode, access loss and reconnection preserved the same card, frame and adjacent-card rectangles and scroll position within 0.5 px. Harmonic, custom and plain loading were exercised. Transient retry and offscreen URL release passed. Ten-card render times are recorded without a latency gate. The same-profile upgrade retained Gallery bytes and revision. Actual portrait and landscape metrics across every provider, late logout reads through all provider adapters, the full media-format matrix in both contexts and OS-level reduced-motion were not exhaustively rerun. [Shelf and geometry](evidence/shelf-installed.json) · [Artwork maintenance](LOADING_ARTWORK.md) |
| E · Two-row Shelf | **PASS for the tested range.** The installed Shelf exposed all five default tabs in order and the same controls on the first row. At measured row widths, overflow preserved the ordered prefix and all saved placements. The six registered views could all be placed in Main. Reset, active state, focus transfer, appearance toggle and exact legacy-default migration passed. The fixture varies available header width in a real Shelf. Physical resize dragging, all theme/font combinations and every keyboard path remain **NOT_TESTED** as a full matrix. [Installed Shelf](evidence/shelf-installed.json) |
| F · Provider logout | **PASS.** Google Drive, OneDrive and Dropbox cards returned to Connect. Restart preserved disconnection and removed credentials. For each provider another connected provider completed a verified native save before reconnection. The existing Connect flow then completed a new verified native save. Scope and chronology retention were checked in the auth suite. The Google same-profile upgrade retained credentials, a verified screenshot receipt and preview. [Installed Basic evidence](evidence/basic-installed.json) |
| Fault segregation and screenshot defaults | **PASS for the tested cuts.** During fresh Workers preparation held at the Cloudflare HTTP boundary with Welcome open, Google Drive completed a native Save with verified History and both screenshot commands with exact byte readback. All four providers passed installed screenshot fixture paths. Mixed faults held Cloudflare refresh and R2 while unrelated saves or previews continued. The screenshot routing and default source files match ReDown 3.34.1. Automatic and explicit targets, website rules, partial outcomes, retry and mixed previews were exercised. [Basic and screenshot matrix](evidence/basic-installed.json) · [Screenshot Queue](evidence/screenshot-queue.json) |
| Local transfer regression | **PASS** for the matched 32-file browser upload and the independent local download controls. **FAIL** for a separate, unpaired 4,000-file stress checkpoint, which reached its polling deadline with 2,008 verified items. Its relevance to the candidate has not been established. [Local transfer results](evidence/local-transfers.json) |

The isolated Narrow repeat passed on the final runtime and on exact ReDown 3.34.1 with one deployment and one publication each. The extra deployment request from the combined matrix was not reproduced, and its cause remains open. A same-path upgrade from the exact ReDown 3.34.1 package reused the existing fixture Worker, retained its identity and verified the next native save with zero extra bucket creates, deployments or probe writes. An exploratory non-virgin package pair did not reach its migration assertion because its source profile had no provider-default route. That run is retained separately. [Native mode and upgrade outcomes](evidence/native-relay.json)

## Scope and remaining acceptance

The [ReDown 3.34.1 audit](../redown-0.3.34-functionality-first/AUDIT.md) remains the record of the exact legacy qualification and its open cases. Key inherited gaps include the owner's real Google token error and real provider consent sequence, physical Windows native notification dismissal, a separately held earliest native Chrome ACK, the owner's existing profile migration, live compatible Worker behavior, every Basic fault combination and every explicit routing-default transition in one installed profile. The new package does not establish those untested legacy outcomes.

No real provider resources, Windows customer profiles or production credentials were modified. The receipt investigation is documented separately. The source and package changes, storage effects, compatibility choices and file inventory are in the engineering ledger. No public release or Base V3 designation was made. [Change ledger](CHANGE_LEDGER.md) · [Receipt audit](RECEIPT_INVESTIGATION.md)

## Fixture reproduction

Use Chrome for Testing 143.0.7499.4, Node.js 22 or newer, a disposable X11 display with Python Xlib, ImageMagick and Tesseract. Run one native-input fixture per display. Each fixture uses private temporary browser profiles and local fixture endpoints.

- `npm test` and `npm run check:api-docs` perform engineering and API contract checks.
- `node scripts/test-right-click-readiness-browser.mjs` with `REDOWN_NATIVE_INPUT=1 REDOWN_RIGHT_CLICK_MODE=virgin REDOWN_FIRST_IMAGE=1` uses a native menu selection with local Workerd/R2. Set `REDOWN_PREPARATION_TRIGGER` to `login`, `close`, `x`, `skip`, `start` or `restart`. For the relevant fallback, set `REDOWN_PREPARATION_FAULT` to `admission` or `wake`. Use `C2C_RIGHT_CLICK_PACKAGE_ROOT` for the exact ZIP extraction or matched legacy package. Omit the virgin parameters for Simple, Narrow and Depth. The same fixture observes lost save responses with `REDOWN_RECEIPT_OBSERVATION=manual` or `automatic`.
- `node scripts/test-screenshot-basic-installed.mjs` exercises Basic native saves and built-in screenshot rules. Set `C2C_PROVIDER_LOGOUT=1 C2C_HELD_CLOUDFLARE_REFRESH=1` for scoped logout and held refresh. Set `C2C_HELD_CLOUDFLARE_SETUP_ONLY=1` for the independent fresh Workers hold. Set `C2C_SCREENSHOT_UPGRADE_BASE` to the unpacked ReDown 3.34.1 archive to check same-profile retention.
- `C2C_SCREENSHOT_QUEUE_ONLY=1 node scripts/test-screenshot-browser.mjs` exercises Screenshot Queue, partial confirmation, receipt inspection, download and previews.
- `node scripts/test-redown-3343-shelf-installed.mjs` drives a genuine Chrome Shelf. Set `REDOWN_SHELF_PACKAGE` to the extracted candidate ZIP and `REDOWN_SHELF_BASELINE` to the extracted ReDown 3.34.1 ZIP for same-path upgrade.
- `node scripts/verify-durable-local-upload.mjs` and `node scripts/verify-durable-local-download.mjs` cover existing local transfer continuations at their fixture boundaries.
