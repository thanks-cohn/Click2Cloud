# Golden Calf instrument handoff

**Partial qualification, 17 December 2026 UTC.** Local image saves and viewport screenshots worked on Linux X11. Use the original Mini pair to keep the existing runtime and recorder. Choose the research pair for unlimited ordinary recording. Live cloud delivery, the preset sites and cross-platform operation remain unqualified.

## Download one matching pair

| Purpose | Unpacked extension ZIP | Python kit ZIP | Identity and integrity |
|---|---|---|---|
| Original Golden Calf | [Mini 0.1.17](legacy/redown-mini-0.1.17-unpacked.zip?raw=1) | [Kit 0.1.21](legacy/redown-mini-0.1.21-research-kit.zip?raw=1) | [SHA-256](legacy/SHA256SUMS) · [manifest](legacy/manifest.json) · [receipt](legacy/build-receipt.json) |
| Research recorder | [Mini 0.1.18](research/redown-mini-0.1.18-unpacked.zip?raw=1) | [Kit 0.1.22](research/redown-mini-0.1.22-research-kit.zip?raw=1) | [SHA-256](research/SHA256SUMS) · [manifest](research/manifest.json) · [receipt](research/build-receipt.json) |

Use the **[installation and command reference](../../campaign13/INSTRUMENT.md)**, also inside the kit. [Download the sanitized campaign evidence](golden-calf-campaign-evidence.zip?raw=1) · [checksums](SHA256SUMS) · [measurements and procedure](qualification/NOTES.md) · [physical stage timings](qualification/physical.md) · [discovery results](qualification/dist-external.md) · [work order](../../CODEX-GOLDEN-CALF-INSTRUMENT.md).

**Replace any early 0.1.18 test download from this branch.** The final recorder preserves loss when a second storage transaction also aborts. Check the full digest even if the version matches. The four current SHA-256 values are

~~~text
8e4d3a48e6773c642d3253c58a75bd3b03e96ffb0b46bef1680f24cfd9e28c56  redown-mini-0.1.17-unpacked.zip
634aefaa0c145592e5ee6511af189bf0f92975cfba33901b88f42a06a5a4fef6  redown-mini-0.1.21-research-kit.zip
ce6a0a9bd06db5ed9708a89cd6f443e58ad309327b480b6b617881bad87e02db  redown-mini-0.1.18-unpacked.zip
2f0c5b9db803fc62efcc884b103b91451660cde8a7a9bc8a22ba1a5d122a09d7  redown-mini-0.1.22-research-kit.zip
~~~

A separate repository fetched commit `1c153f1091f3db3953581c794a15f4389646d926` from GitHub. All eight checksum entries, four ZIP CRC checks, packaged source hashes, receipts and all 33 extension members per pair matched. [Artifact comparison](qualification/artifact-check.json). The proxy prevented verification of direct raw HTTP downloads. An authenticated Git checkout also provides every file.

~~~sh
git clone --single-branch -b codex/golden-calf-instrument https://github.com/thanks-cohn/Click2Cloud.git
cd Click2Cloud/laboratory/agent-native/evidence/golden-calf
sha256sum -c SHA256SUMS
~~~

On Windows use `Get-FileHash -Algorithm SHA256 .\research\*.zip` in PowerShell for the research pair. Unzip into separate empty folders. Load only the extension folder containing manifest.json. Run the launcher from the kit root. Use a dedicated Chrome profile with remote debugging, matching downloads directory and one visible native window. The launcher creates its own venv and installs dependencies. No Node, paid API or model download is needed to run the instrument. For Windows use `launch.cmd` in place of `sh launch.sh`. Linux needs a working X11 input path and AT-SPI bus on that display. The [guide](../../campaign13/INSTRUMENT.md) includes both startup commands and environment variables.

~~~sh
sh launch.sh campaigns status
sh launch.sh run --all --right-click --preview
sh launch.sh run --discover-only --url https://go.dev/blog/gopher --url https://pypi.org/ --scroll-count 2
sh launch.sh run --discover-and-save-screenshots --screenshot-providers local --url https://go.dev/blog/gopher --scroll-count 1 --screenshot-target viewport
sh launch.sh campaigns export latest
~~~

The fourth command actually saves two Local screenshots. Add `--preview` first for a dry run. Opening the launcher with no arguments starts Tk. The GUI console and CLI share the parser. Set `REDOWN_LAB` to a private location before launching if runs and defaults should survive a kit folder replacement.

## Qualification gates

Run labels below index [campaigns.json](qualification/campaigns.json). A PASS applies only to the named scope. Early and final builds are separated in [NOTES](qualification/NOTES.md).

| Gate | Result | Observation |
|---|---|---|
| Protected refs, original bytes and runtime isolation | PASS | Original extension ZIP matches milestone blob. Only manifest version, recorder, reports UI and Shelf changed between Mini pairs. Same ID, key, permissions and OAuth declaration. |
| Linux clean extraction, launcher and regressions | PASS | Fresh venv for both final kits. Tk checks, preview, status, export, 99 Python tests per kit and 150 JS tests. [Log](qualification/regression.txt). |
| Physical Local native image save | PASS | Original-rc, delivered-rc and two public Go repeats. Same 35,704 bytes as the five-hotfix baseline. Recorder match and independent file verification. |
| Physical ownership across desktops | BLOCKED | Positive X11 native menu proof, fail-closed accessibility and focus cases. No Windows, native Wayland, XWayland or owner's Garuda desktop here. |
| Lab, Commons, Unsplash, Pexels, Met, MDN | BLOCKED | Proxy CONNECT 403 and Chrome ERR_TUNNEL_CONNECTION_FAILED. First lab trial could not reach an image. |
| 18-slot cloud right-click | BLOCKED | Original-cloud and fixed-cloud each skipped 18, attempted zero. Google, Dropbox and OneDrive disconnected in Mini. No cloud object or credential changed. |
| Independent and exact-source selection | PASS | Local independent repeats and explicit paired Local 2/2. Pre-click blocks stayed separate from committed results. |
| Same-source comparisons across providers | BLOCKED | No connected providers. No cross-provider parity inference. |
| Legacy limits and safe reclamation | PASS | Full at 8, REPORT_LIMIT before dispatch. Archive verified, one matching Local save followed. Active session and failed archive preserved originals. |
| Research capacity and restart | PASS | 24 retained sessions including 21,003 events, 21,000 heavy signals, 5,001 detail rows beyond sequence 16,000. [All 35 reports](qualification/reopen.json) streamed after later reopen, including one incomplete report. |
| Configurable duration and settlement | PASS | Overrides, reset and clock tests. Real IndexedDB, 300 controlled operations, terminal events after 16 seconds, finite expiry and unlimited restart. [Details](qualification/NOTES.md). |
| Real provider delivery longer than 15 s, multi-hour live recording | NOT RUN | Only controlled events and accelerated clocks exercised long waits. |
| Incremental evidence and streamed export | PASS | Both adapters use sequence pages. Final browser benchmark reopened and streamed 500,038 rows. Python indexing peak about 25 MiB in isolated trials. |
| Whole-instrument bounded memory at arbitrary scale | NOT RUN | Browser RSS increased. Large campaign plans, outstanding IDs, attempts and offline validation have remaining costs. No end-to-end memory guarantee. |
| Quota loss and failed archive | PASS | Before fix a recovered session could say Completed. Final test reported QUOTA_EXCEEDED, Incomplete/Error and 372 missing signals. |
| Interruption, reconciliation, rollback | PASS | Stop after 1 of 3, read-only reconciliation, same-folder reload both directions and configuration/report digests. No automatic replay. |
| Preserving logged-in provider sessions | BLOCKED | Rollback tested with disconnected accounts. |
| Workload controls, preview and separation of budgets | PASS | Larger plans, invalid combinations, finite/zero/unlimited, unchanged discovery state. [Tests](../../campaign13/test_instrument.py). |
| Arbitrary-site discovery and scroll evidence | PASS | Six public pages and five fixtures loaded. 22 diagnostic PNGs, no save gestures. Default 18 cap still visited all 11. Short page had zero movement. |
| Viewport, image and prefer-image | PASS | Text-only and image fixtures. Image required blocked two text slots, verified two image slots. Prefer-image verified 4/4 with two separate diagnostics. |
| Local real screenshot campaign | PASS | Fixed-local18 verified 18/18, 585 events and zero gaps. Route change and restoration separately verified. |
| Mixed destination schedule | PASS | 18 planned slots across 11 sites. Blocked slots advanced the rotation. No substitution. |
| Mixed real delivery | BLOCKED | 14 disconnected cloud slots, 3 verified Local, one Local FOCUS_UNKNOWN on NuGet, no input issued there. |
| Manual selection and stop | PASS | X11 input on the controlled fixture. F9 verified one Local save, F8 stopped a fresh prompt with zero attempts. |
| Physical focus-loss matrix, kill between destination writes | NOT RUN | Tk, mocked ownership, concurrent change and cancellation checks cover subsets. No claim of complete crash recovery. |

## What changed and what remains

The kit preserves the owner PID and process creation checks, native hit ancestry, final popup leaf authorization, pre-popup image anchor, OpenCV proposals and independent provider choice. The driver reads committed sequence ranges in pages of 128, indexes evidence by gesture and operation in SQLite, logs attempt transitions and checkpoints, verifies output independently for Local, and streams private JSONL. A receipt alone cannot verify a save. Mini 0.1.17 retains its 8 reports, 20,000 events, 16,000 detail threshold, four-hour default and 15-second settlement grace. Explicit `--auto-archive` allows recycling only verified complete ended reports when needed at preflight. Mid-session capacity stops work. Split large legacy runs at safe boundaries.

Research defaults give unlimited ordinary reports, events, heavy detail and duration, with 120 seconds for finalization. This timeout does not change save deadlines. Use `campaigns defaults --finalization-timeout unlimited` to wait for tracked operations until cancellation. Buffer overload, exhausted storage, representation limits and restarts can still cause gaps. The separate CAPPED console retains its intentional limits. No automatic pruning is needed for ordinary research mode.

The live index and export tests do not cover every memory path. Plans and attempt objects, distinct URLs, pairing maps and pending IDs consume memory. Final report generation, re-export of old campaigns and older offline validators can materialize entire documents. Initial indexing, archive and full export scale with history. Dynamic layouts can require rescans. Browser scrolling observes the page or a central nested container. Cross-frame anchors, canvas, CSS backgrounds and posters lack general native image proof. Native Wayland alone is unsupported. No alternate provider is silently selected.

## Continuity and owner checks

The original NOT_CHROME cause on KDE was never independently isolated. The owner's 1/1 Local and 16/18 cloud results (16 attempts, receipt plus recorder) remain the physical reference. The later nine receipt-only outcomes with REPORT_LIMIT and nine RECONCILIATION_REQUIRED slots remain unresolved. Do not repeat those operations on the assumption that delivery failed. Compare original History, operation IDs, outputs and available recorder evidence first.

1. Back up the closed, dedicated profile and unpacked folder. Use a disposable copy. Stop and export existing sessions before upgrading. Replace the unpacked folder contents at the same path and Reload. Verify ID `ajppphdiamdobknpamcheohmdbdbeoal`, receipt, account state, reports, shortcut and settings with the matching kit. Reverse those steps for rollback. Never load the legacy build over an active research session.
2. On a reachable network try `run --url https://redown-research-lab.pages.dev/ --local --right-click --count 1` first. Confirm the original bytes and recorder match. Repeat on Commons and Unsplash. Exercise manual selection, F8 cancellation, F9 and the intended desktop.
3. Connect each intended provider inside Mini. Confirm the route and preview `run --all --right-click --preview` before running it independently. Run paired only when a matched-source comparison is needed. Check actual destination objects and preserve the private bundle. Repeat the mixed screenshot command from the guide with authorized sites and review restoration.
4. For uncertain operations stop new saves, retain the private report and ledger, and use `campaigns reconcile RUN_ID` on kit 0.1.22 for the matching retained session. Review the private output and History. A missing report cannot be reconstructed from a receipt. Resolve RESTORE_PENDING by comparing current settings against the saved revision and restoring only the choices still owned. See the [recovery procedure](../../campaign13/INSTRUMENT.md#recovery-and-privacy).

## Source and protected references

The starting commit was `c63dced8ffb61fb12671d70eb35c2b2b3c9caf83`, including hotfixes through `2fc3a9ec` and installer `ed653f01`. [Exact source patch](source.diff.gz) covers campaign13 and Mini source. [GitHub comparison](https://github.com/thanks-cohn/Click2Cloud/compare/c63dced8ffb61fb12671d70eb35c2b2b3c9caf83...1c153f1091f3db3953581c794a15f4389646d926) includes staged packages. Recreate the patch from the repository root with `git diff --binary c63dced8 1c153f10 -- laboratory/agent-native/campaign13 redown-mini/src`.

| Identity | Commit |
|---|---|
| golden-calf-instrument-repair | 439cdd2819ba1a4f8e7b2999e3617ef59b171535 |
| milestone/golden-calf-0.1.17 | 0a4eee978e377f18e9df90781ce19c835fab7c07 |
| milestone/great-golden-calf-candidate | 204b9aef2d07b7b4dd1b7f48f1d9a209349975a9 |
| Kit 0.1.21 source | d5bacc64fb1db27158ba81a6125b3b5607359196 |
| Research extension source | ae7cbeaba391ecc36ceb62375fa643e158589bcd |
| Kit 0.1.22 source | 6c55cfef4615302a5e9471cd56b4f5a541735d41 |

Only the designated working branch was published. No merge, release, reference update or owner profile migration.
