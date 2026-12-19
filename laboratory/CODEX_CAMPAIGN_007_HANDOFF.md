# Campaign 007 handoff

| Identity | Value |
|---|---|
| Repository | `https://github.com/thanks-cohn/Click2Cloud.git` |
| Dedicated branch | `codex/redown-campaign-007-transfers-and-explorer` |
| Verified starting ref | `d82902fe4e1ab608644efc1b4fc0b64d471f9d0a` |
| Shipping source covered by this handoff | `1916e16bf5752e7e299b38ebb940647b0aed6f2e` |
| Product and Chrome | ReDown 1.0.11 Alpha 1 / 3.35.11 |
| Extension ID | `ajppphdiamdobknpamcheohmdbdbeoal` |
| Trusted API, native lab wire, remote protocol | `3+1.1`, `1.0.0`, `click2cloud-remote-2` |

The engineering timer started December 7 at 4:34:20 a.m. Central. The required handoff deadline was 5:09:20 a.m. Central. Execution resumed at 6:34 a.m. Central and this is the first committed handoff. The required minute-35 push was missed. Final acceptance remains open.

## Checkpoint

- `8c65c7ef` synchronized package and lock metadata, both Chrome manifest versions, build metadata and active version tests as the first implementation commit. The installed ID and OAuth redirect matched the baseline.
- `e0e5b0d0` made an R2-first installation consume its existing automatic tutorial state and hid older R2 pending state before the Shelf can render it. Focused tests and the packaged Chromium onboarding/History replay passed.
- `74a2123c` moved duplicate signed R2 upload receipt checks into the existing File API and bound the shared R2 stream to the advertised object size before handing excess data to either sink. The baseline reproduced the excess-byte defect and the candidate rejected it. Native workerd/R2 fault and separate read-only runs passed.
- `95b9733a` routes the Shelf text viewer through verified 64 KiB ranges. The supported limit is 2 MiB of UTF-8. The old trusted `readFile` contract remains available to existing callers. The first broad browser run stopped at a historical Providers selector before reaching text checks. Focused document qualification was in progress at handoff.
- `1916e16b` adds operator commands for a seeded mixed-size corpus and measures the active transfer window separately from preparation and final audit. The controlled native smoke passed all three modes. Each mode independently verified 8 files and 11,374,592 bytes. The download-only case produced zero transfer writes. The 2,700-second run is open.

The exact imported retry-message patch has the same stable patch ID `408f9c139a893021f4faa89ecb04bc265b799b6c` as `761746444393465a97e02afbdc4145c0d57fc2ce` over the three presentation/test files. The pinned 1.0.10 baseline passed 1,077/1,078 tests. The existing `tests/workings.test.mjs` source-inventory mismatch was the sole failure. The exact candidate build and final test counts belong in the post-handoff verification record. Installed Chromium returned `ERR_BLOCKED_BY_CLIENT` at the Shelf URL. Controlled Chromium remains a separate evidence tier.

## Reproduce and continue

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build:extension
npm test
npm run test:focused
node scripts/verify-python-lab.mjs --campaign-007
REDOWN_OWNER_FIXTURE_FILES=8 REDOWN_RELIABILITY_FAULTS=1 node scripts/verify-python-lab.mjs
REDOWN_OWNER_FIXTURE_FILES=4 node scripts/verify-python-lab.mjs
REDOWN_GUI_FIXTURE_FILES=12 REDOWN_GUI_FIXTURE_HISTORY=1 node scripts/verify-durable-local-upload.mjs
node scripts/verify-durable-local-download.mjs
python3 -B laboratory/campaign-007-transfer.py --help
```

The wrapper emits `redown.campaign-007-qualification/1` in the current receipt window. Start with `prepare` for the deterministic corpus, then a smoke `run upload`, `run download` or `run round-trip` on an explicitly authorized scope. Select `--profile sustained` for a target window of 2,700 seconds. The existing native CLI enforces session, provider, disk, request, operation and cost ceilings. Keep the manifest outside its input tree. A read-only run requires an independently prepared, existing matching corpus. See the work order for the acceptance boundaries.

| Gate | Handoff verdict and continuation |
|---|---|
| Shared R2 transfer proof and interruption | Controlled PASS for focused units and native fixtures. Physical Windows, actual native Chrome pairing and approved live R2 remain OPEN. |
| Numbered naming | OPEN. Existing deployed R2 Worker keep uses operation-ID suffix, and Explorer exact save handles cannot enumerate siblings. Preserve atomic nonreplacement and original operation binding. |
| Explorer TXT | PARTIAL. Finish packaged-browser verification of full scroll, encoding, changes and cancellation. |
| Explorer PDF | OPEN. Verify safe native rendering in installed MV3. Existing Download remains available. Dependency approval is required if the native route cannot be qualified. |
| Video and Onyx Arcade only | OPEN at this checkpoint. Continue focused browser and migration verification. |
| Five owner checks | PARTIAL. Local/Cloudflare onboarding/parser tests and initial History replay passed. Full visual and runtime matrix still needs qualification. |
| Resources and 2,700-second workload | OPEN. Preserve matched before/after resource receipts and exact package member reconciliation. |

No Main merge, release, publication or provider mutation was performed. Keep any subsequent work on the same dedicated branch.

## Post-handoff candidate

The shipping source is `db93a10e30e644edaf75bcc1150b6115d3d0ffce`. The exact clean build has 320 members, 28,429,257 bytes and package-tree SHA-256 `72e54171c41874364df7acfed84a5d55e515271c45cb1f58e28656d39bef4156`. The source AST and package inventory agree on 241 parsed production files, 52,049 facts and 82 trusted API methods. ReDown remains 1.0.11 Alpha 1, Chrome 3.35.11. The installed ID, manifest authority, trusted API, remote protocol and Worker digest match their pinned contracts. Subsequent commits record evidence and tests for this shipping tree. [Exact package evidence](agent-native/evidence/campaign-007/package-final.json) · [Validated index](agent-native/evidence/campaign-007/source-index-db93a10e.json.gz) · [Version provenance](CAMPAIGN_007_PROVENANCE.json)

### Transfers and accepted limits

The controlled Shelf picker run confirmed Upload files, Upload folder, Upload multiple folders, single Download, three numbered save suggestions, selection ZIP and recursive folder ZIP. It independently checked provider bytes, reopened each local output, hashed every ZIP payload and verified the recursive directory receipt. The signed workerd/R2 fixture separately confirmed numbered remote publication, occupied names, an external publication race and persisted allocation retry. The three native directional smokes each independently verified 8 files and 11,374,592 bytes through the actual native framing. The download-only fixture observed zero writes. Native exact-key upload plans retain their sealed destination contract. Installed Windows picker collisions, native Chrome pairing, live provider limits and the broader retained-files matrix remain open. [Shelf picker](agent-native/evidence/campaign-007/explorer-pickers.json) · [Native smoke](agent-native/evidence/campaign-007/native-smoke.json) · [Controlled faults](agent-native/evidence/campaign-007/native-faults.json) · [Read-only native collisions](agent-native/evidence/campaign-007/native-collisions.json)

Explorer TXT scrolls the full supported UTF-8 object through verified 64 KiB reads, up to 2 MiB. The owner authorized locally packaged PDF.js 6.5.438 and the candidate includes its render-only worker, bounded scrolling and zoom with Download. Chromium rendered all 18 pages in the fixture. Explorer and History video use one player with verified play state, seek, volume, same media node and zero extra reads across expansion. Onyx Arcade cold paint passed the ten combinations of finish and color mode. [Documents and video](agent-native/evidence/campaign-007/documents-final.json) · [PDF qualification](CAMPAIGN_007_PDF.md) · [Cold paint](agent-native/evidence/campaign-007/first-paint.json)

### Five owner-directed checks

| Owner change | Controlled evidence and verdict |
|---|---|
| `1f4aeb8` Local feedback | Focused presentation and screenshot fixture tests exercised neutral pending/unknown, failed/partial and remote warning paths, authoritative progress and saved notification choices. |
| `3a2d4ce` first Cloudflare greeting | The serialized tracker and packaged History/onboarding replay cover eligibility, suppression and no resurrection after an R2-first connection. Durable R2-first and Basic-first cases are exercised separately. |
| `e790341` First Cloud rectangle | The actual capture and Success renderers covered 24 size, placement, mode and width cases. Basic pending tutorial restored when eligible. The R2-first one-shot remained consumed. |
| `5da8f5b8` compact Search | A direct nested SVG click opened the single search field. Refresh priority, More overflow, Escape, resize/split, Enter-only search, scoped cache and pagination passed in Light and Dark. |
| `76174644` setup retry sentence | Exact initial import was checked by stable patch ID. Paired pre-patch and candidate fixtures passed both Debug states, temporary retry, inactive R2, terminal failure and readiness. The original import left the retry scheduler, provider authority, Worker and transfer sources byte-identical. |

The inherited #22 guard passed the controlled byte fixture with both optional acknowledgments pending. Capture released both slots and a third capture completed. Issue #22 remains open for owner acceptance. [Owner regression evidence](CAMPAIGN_007_ACCESS.json) · [Exact packaged Graft replay](agent-native/evidence/campaign-007/graft-final.json) · [Behavior and acceptance matrix](CAMPAIGN_007_BEHAVIOR.md)

### Verification and work still open at 7:25 a.m. Central

- **PASS, exact shipping source.** Full Node suite 1,084/1,084. Sequential focused suite 839/839. Python suite ran 31 tests with two skips. The exact shipping source passed another upload-only, round-trip and download-only native smoke. The concurrent focused attempt hit a Recorder ZIP shared-file CRC error and the sequential rerun passed. [Test log](agent-native/evidence/campaign-007/suite-regressions.txt) · [Exact native smoke](agent-native/evidence/campaign-007/native-smoke-final.json)
- **PASS on the earlier controlled runtime.** The native run at `0f0fc845812c087297161a2af36927a06044edc2` completed its 2,700-second admission window and stopped at the configured cutoff. It independently verified 1,084 uploads and 1,084 reopened local downloads, 1,537,933,312 bytes in each direction, with zero mismatches. This is 24.09 verified round trips per minute. The remaining 316 planned files were pending at cutoff. The accumulated active transfer time was 2,694.283 seconds within the 2,700-second measured window. A full-duration run of the final shipping source remains **OPEN**. [Sustained receipt](agent-native/evidence/campaign-007/native-sustained.json)
- **OPEN, installed and physical.** The exact packaged candidate's Chrome extension URL returned `ERR_BLOCKED_BY_CLIENT`. Installed PDF, actual Chrome/native pairing, desktop picker behavior, physical Windows and hardware resource measurements remain pending. Controlled matched resource observations were inconclusive. [Installed result](agent-native/evidence/campaign-007/installed-chrome.json) · [Resource observations](agent-native/evidence/campaign-007/resource-local-on.json)
- **OPEN, authorized live execution and native exact-key uploads.** Live R2 needs a separately approved disposable scope and budgets. Native sealed upload plans retain their exact-key conflict behavior. Authorizing an alternate native destination key remains a separate change. [Operator runbook](CODEX_CAMPAIGN_007_RUNBOOK.md)
- **FAIL, handoff timing.** The original minute-35 push deadline was missed. The pushed checkpoint was `199f7b5e058fefef4669b9cc37ee3f6165543595`.
