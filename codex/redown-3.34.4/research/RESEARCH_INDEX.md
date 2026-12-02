# ReDown 3.34.4 future-feature research

The research uses the exact partially qualified reliability checkpoint `9a7755305fe7b718d89eff92732512ad0d200a61`, compared with `d4924354c4d49e549f404cb55d055e5e884bac39` and the prior evidence tip `d970d9e86ccfb03d4357b7613c5bc210cf3fe924`. The prototypes use separate MV3 extensions or in-memory fixtures. The production source, packaged entry points, Chrome shortcut registrations and owner profiles were never modified for research. Part A qualification is separate. [Part A audit](../AUDIT.md) · [Scope and roadmap](../ROADMAP.md)

| Questions | Answer register | Leading decision |
| --- | --- | --- |
| SC-01–SC-09 | [Shortcuts architecture and implementation handoff](SHORTCUTS_ARCHITECTURE_AUDIT.md) | Keep History, Search and screenshot assignments. Start with exact pointer modifiers and explicit site scope. |
| DL-01–DL-10 | [Local Downloads feasibility and implementation handoff](LOCAL_DOWNLOADS_FEASIBILITY.md) | One Local destination option across editors, existing transfer engines, terminal metadata adapters across all routes. |
| PA-01–PA-05 | [Private Alpha qualification and distribution plan](PRIVATE_ALPHA_PLAN.md) | Owner decides after the engineering, privacy and physical/live gates. No distribution occurred. |

## Evidence matrix

| Probe | Environment, fixture and oracle | Status and limits |
| --- | --- | --- |
| SC browser ownership and collision | Chrome for Testing 143.0.7499.4 on Linux disposable profiles, unchanged default assignments queried through `chrome.commands.getAll()` for four temporary manifest variants. Independent CDP and Linux XTest input captured by the content script and command events. Local PNG, linked and editable images, open and closed shadow, frame, denied Chrome page and simulated click. | **PASS** for observed Alt+Click with all four commands, no benefit from releasing either or both, one count per deliberate eligible click, and expected editable/frame/protected rejections. **NOT_TESTED** for physical Windows/macOS, AltGr software layouts, real site listeners and final save admission. [Browser results](results/browser.json) |
| DL direct-local triggers | New disposable MV3 profile with only a loopback fixture. XTest pointer chord, registered Alt+Q, and actual native browser right-click menu. Native Downloads IDs and local file readback. | **PASS** for isolated routes with no provider activity and exact ordinary/chord PNG bytes, plus a PNG from the packaged visible-tab capture helper. The test uses a small bounded local transfer and no production destination editor, accounting, failure midpoint or coupling to remote behavior. [Direct Local results](results/direct-local.json) |
| DL current History/receipt native completion | Packaged `withHistoryDownload` and `downloadUploadReceipt` inside disposable installed MV3. Existing helpers execute, readback checks exact content. Controlled native complete, canceled, server failure, repeated ID and erasure, and unrelated browser action. | **PASS** for tested native evidence. The record must bind the returned ID. Six creation events had zero owner fields, while six later ID lookups reported the extension as owner. Native Windows Save As and browser-held automatic restrictions remain **NOT_TESTED**. [Browser results](results/browser.json) |
| DL native Explorer job | Existing `verify-durable-local-download.mjs` with real Chromium Worker/OPFS, local provider fixture. Empty and nonempty originals, multi-file/recursive ZIP, bounded retry, verified bytes after Shelf disappears. | **PASS** for the tested OPFS transfer path. This output is independent of the Chrome Downloads API. A picker-specific cancellation or OS disk error is untested here. [Explorer results](results/explorer-opfs.json) |
| DL pagination | Installed IndexedDB index, ordered equal timestamps, 0/1/39/40/41/80/81 records, independent filter and insertion between pages. | **PASS.** 40 rows per page, maximum 41 cursor visits, complete ordered results. The same-profile Chrome reopen retained the newest indexed record. The terminal native ID and prior native erasure survived restart. [Browser results](results/browser.json) |
| DL reconciliation, masking and isolation | Pure deterministic script with route tags, one simulated publication, post-publication record fault, durable proof replay, lost proof, erasure without replay, unsafe path sentinels and frozen destination edits with mixed failures. | **PASS, model-only.** The protocol distinguishes outcome and record write. No browser quota, crash timing, live-provider or packaged-feature acceptance follows from it. [Model results](results/model.json) |
| PA qualification and sharing | Read-only design and prior evidence audit. | **Design delivered.** Implementation, physical and live gate results, owner authorization and consent remain future. [Plan](PRIVATE_ALPHA_PLAN.md) |

Initial browser experiments encountered two harness problems. Node's URL class returned a null origin for a Chrome extension URL, and a synthetic click activated the fixture link's actual default behavior. The final probe builds the extension URL from its worker’s known path and dispatches its synthetic control on an unlinked image. An unrelated-download control also used an invisible empty anchor before a visible gesture was added. The corrected run asserts actual outcomes. No production change addressed any of those harness failures.

## Replay

Use the current branch checkout for the scripts and extract the [exact package](../package/redown-3.34.4-9a77553.zip) to a fresh directory. Run scripts with Node 22+ from the repository root. Use only disposable profiles. Set `C2C_CHROME_EXECUTABLE` to Chrome for Testing and `REDOWN_RESEARCH_PACKAGE` to the unpacked candidate path when using the Chrome probes. Create a local `work` directory for output. The installed probes require a disposable X11 display. The extended pointer and local trigger cases also need Python Xlib. The native context-menu case additionally uses ImageMagick `import` and Tesseract.

```sh
mkdir -p work
node codex/redown-3.34.4/research/probes/model.mjs work/research-model.json
node codex/redown-3.34.4/research/probes/browser.mjs all
node codex/redown-3.34.4/research/probes/browser.mjs all --extended
node codex/redown-3.34.4/research/probes/direct-local.mjs
node scripts/verify-durable-local-download.mjs
```

Use `shortcuts` or `downloads` in place of `all` for a targeted replay. `REDOWN_RESEARCH_EVIDENCE` or `REDOWN_DIRECT_LOCAL_EVIDENCE` can set the results path. Browser and direct-local harnesses validate the exact package revision and close/delete only their disposable fixtures. Chrome is launched with a disposable Playwright download directory. No browser shortcut preferences are overwritten. Expected logical counts and file bytes are assertion-backed. Intermediate proof records contain only sanitized IDs, counts or hashes.

## Before future implementation

1. Retest on the eventual fully qualified release artifact. Recheck same-profile state, native menu, both screenshot commands, provider login/logout and pending account/path fencing. Do not assume safety gates from the 3.34.4 checkpoint are sufficient for a changed runtime.
2. Ask the owner to approve the explicit gesture/permission scope, linked-image interception policy, eligible Windows/macOS/Linux layouts, and minimal Shortcuts view before adding any binding. Preserve current browser assignments unless a specific future conflict requires a separate decision.
3. Freeze a metadata ownership and retention contract before adding Local. Prove native path handling, pre-ID or unknown outcomes, any overlapping debug view workflow, and bookkeeping failure without transfer replay across restart. Exercise all current computer-download entry points.
4. Complete privacy/export and user-gesture validation, manual owner gates, rollback and only then consider private voluntary use. Parallel cloud/Local outcomes must remain independently verified.

The permanent agent-native objective applies to reusable validated actions and observable proof. Browser authorization, capture, native windows and local filesystem actions retain legitimate user gesture boundaries. [Current API reference](../../../docs/api/API-COMMAND-REFERENCE.md)
