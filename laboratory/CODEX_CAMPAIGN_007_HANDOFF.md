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
