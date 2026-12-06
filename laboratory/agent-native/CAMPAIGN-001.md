# Campaign 001

## Phase 0 — scope freeze

| Item | Frozen value |
|---|---|
| Started | 2026-12-06T08:30:21Z first recorded UTC observation during preflight |
| Work / handoff | Work through about 09:05Z, then evidence, validation and branch handoff by about 09:15Z. 45-minute ceiling from recorded start. |
| Runtime / starting branch head | `deadeed78990e575a176eb30af06b02936d2f271` / `131973fe5973d840a6bb47fc714aa23e0bfaa274` |
| Checkout | Linked worktree on `codex/redown-agent-native-qualification` from exact remote head. Original checkouts preserved. Build and tests use a detached scratch worktree. |
| Approved staging ancestry | `0749bc6` stages charter, scope and AGENTS pointer. `131973f` stages Addendum 1. Diff from runtime has only those three documents. |
| Shipping inputs | All of `src/`, `extension/`, `right2cloud-module/src/`, package/lock, build/import policy, Worker configuration and active adapter/native/package wiring. Build recursively copies the three source roots including untracked files. Review every changed path across the full Git diff and inspect all three roots for ignored/untracked files before comparison. Active Python/CLI/bridge contracts and workflows are protected. |
| Generated shipping output | Ignored `dist/click2cloud`; normal builder deletes and regenerates it. Output includes a root manifest, registry JSON and generated `src/build-info.mjs` with Git HEAD and source/Worker digests. Build in a disposable checkout. |
| Tools and authority | Debian 13 x86-64, Node 24.22.1, npm 11.9.0, Python 3.12.14, Chromium 155.0.8059.79. Synthetic profiles/data. No live provider accounts or physical Windows machines authorized for this run. |
| Push triggers | `test.yml` runs ordinary CI on any branch. Package and prerelease workflows target `main` pushes or explicit dispatch. Python lab special CI targets a different branch. Push assigned ref only. |

## Owner decision order

| ID | Source and approval order | Scope | Effect |
|---|---|---|---|
| ANC-01 | Historical 1.0.9 work order and supplements | Original candidate | Historical affirmative permissions to repair wiring and sync versions superseded for this campaign. Standing behavioral expectations still apply to verification. |
| ANC-02 | Revision 4, staged in `0749bc6` | Research branch | Production, runtime contracts and shipping inputs read-only. Offline tools, scratch profiles and experimental verification authorized. C01–C08 apply. |
| ANC-03 | Addendum 1 at `131973f` | `UI-TRANS-01`, `SS-SHORTCUT-01` | Adds required investigation and smallest future repair/feature proposals. Retains Revision 4 scope. |
| ANC-04 | Permanent instructions in AGENTS.md | Cross-campaign | Extend existing owners, preserve customer behavior, maintain operation/evidence map, owner authority, provenance and inherited failures. Any explicit conflict is resolved by latest applicable owner instruction on that scope. |

## Frozen denominators and scoring boundaries

Reuse the [inherited census](../../1.0.9/evidence/inventory.json) and [protocol](../../1.0.9/SCOPE.md). Initial denominators are 304 production paths, 2,604 named lexical declarations, 37 decision rows, 82 registry methods, 16 applicable transfer routes / 24 expanded provider cells, 64 historical GUI journeys, 904 diagnostic tokens / 1,624 path-token pairs, and 89 chronology milestones. Confirm the comparable census against Git before reporting any delta. Anonymous callbacks, dynamic edges and object methods remain outside the historical lexical subtotal. Count separate new cohorts for owner addendum operations and expanding journey disposition without changing those initial denominators.

PUI `0.1` (provisional, frozen before expansion) reports separate counts within each cohort: inventoried, semantic mapping, source/contract validated, authorized callable, exercised, independently verified, installed/live qualified. For each rule distinguish approved expected, source-derived, and directly observed. Unknown and unsupported stay visible; a fixture invocation cannot qualify an installed or live route. Scores use stable operation/journey IDs, treat environment cells separately, and exclude aliases as new entities. No weighting or aggregate grade. Priority classes are critical (auth, integrity, authorized customer operations, protection of preferences), high (owner-reported presentation, lifecycle, recovery), and normal (inventory enrichment, secondary research); a critical unknown remains open regardless of other evidence.

Use the [frozen 16-task STI protocol](../../1.0.9/sti/README.md) in a historical worktree. An active deterministic exact-key experiment will use frozen owner/contract/evidence expectations, retain misses across the complete matched cohort, and seek lower context and false leads without loss of completeness. Author-selected tasks cannot establish holdout or independent-agent acceptance. Report script-level wall time and context size. Preserve raw 1.0.9 results.

`PASS`/`FAIL` require a result with known source and scope. `OPEN` denotes pending or unresolved evidence. `BLOCKED` names a concrete prerequisite, and `NOT APPLICABLE` identifies a scope boundary. First attempt is primary. Any rerun must retain its predecessor and include a reason. Development-only direct/fixture execution, controlled installed, physical and live remain separate. Git-based identity, validated registry coverage and build success do not grant qualification.

## Campaign closeout

| Phase | Cumulative disposition |
|---|---|
| 0 — floor and freeze | Completed for the controlled environment. Both pins, authoritative scope, versions, package inputs and workflows checked. [Historical validation](evidence/index-validation.json) |
| 1 — atlas | Partial. 15 source-anchored domains, 304/304 package-source file dispositions, 9 state keys, 4 diagnostic anchors and 64/64 historical journey locators with grouped candidates. Exact callbacks, dynamic edges, case-level mapping and provenance beyond touched records remain open. [Entry point](README.md) |
| 2 — reference | Partial. 82/82 registry records, trusted/Python dispositions, exact queries, bidirectional links and direct impact. 57 methods remain source/schema only. [Access](ACCESS.md) |
| 3 — behavior | Partial. Two addendum probes, eight newly exercised methods, controlled browser/transfer/lifecycle checks and full/focused suites. Installed/live, physical and policy gaps remain. [Replays](#executed-replays) |
| 4 — STI | Partial. Historic replay, fixed-task comparator and real knowledge revision check complete. Independent cold/hot agent and held-out tasks open. [STI](STI-001.md) |
| 5 — readiness and TTL | Partial. Offline draft evaluator, seven test groups, owner acceptance template and TTL methodology. U/open; no owner, physical or live qualification. [Readiness](READINESS.md) |
| 6 — lab and continuity | Partial. Portable runner/envelope, six proposed hosts, 365-day design, rdata policy register and continuity sources. Physical/live rollout and production changes deferred. [Lab](LAB.md) |
| 7 — handoff | Evidence, package check, progressive branch commits and prioritized continuation recorded. Elapsed deadline missed during session gap. [Continuation](continuation.json) |

### Coverage and cost

The inherited denominators remain 2,604 lexical declarations, 123 exact linked declarations, 904 legacy diagnostic tokens and 1,624 token-path pairs. Four new controlled diagnostic records augment that lexical cohort. The 64 GUI locators indicate grouped candidates, with individual cases and actual execution still to map. Active validation covers 1,285 records across mixed evidence tiers. Eight of 65 previous source/schema-only methods gained trusted in-process evidence (four store readback, four scripted projections). Sixteen inherited method and one adapter links remain. Remaining source/schema-only methods are 57/82. Transfer scope remains 16 routes / 24 expanded provider cells. The new fixtures advanced zero installed/live provider cells. Whole-system PUI is ungraded; these counts measure distinct tiers.

Active query validation took 181 ms wall, 138 ms user CPU and 36 ms system CPU. Five query tests took 1.84 s wall, and seven evaluator groups took 98 ms. These checks exclude authoring, behavioral reruns and evidence judgment. Model tokens/compute and independent evaluator time were unavailable. [Active validation](evidence/active-validation.json) · [Measured maintenance](evidence/tool-maintenance.json)

### Executed replays

Run existing commands from a disposable runtime checkout after the [normal build](README.md#repeat-the-controlled-build-and-smoke-checks). Use Chromium 155.0.8059.79 through `C2C_CHROME_EXECUTABLE=/usr/bin/chromium` for the Linux browser examples. Test counts from overlapping suites are distinct.

| ID | Command or case | Observation |
|---|---|---|
| ANC-SUITE-FULL | `timeout 420 npm test` | First campaign run 1,054/1,054 with no skips (132.43 s). Inherited Basic first run was 1,053/1,054 before serial retry. [New run](evidence/full-attempt1.txt.gz) · [Inherited attempts](../../1.0.9/evidence/final-tests.json) |
| ANC-SUITE-FOCUS | `timeout 420 npm run test:focused` | First campaign run 825/825, no skips (106.32 s). [New run](evidence/focused-attempt1.txt.gz) |
| ANC-REGISTRY | `npm run check:api-docs` | 82 registry methods and three shortcut command descriptors compared to documentation. |
| ANC-HISTORY-GRAFT | `C2C_GRAFT_EVIDENCE=/new/path node scripts/test-graft-2-browser.mjs` | HTTP fixture passed. 83 rows produced 25/25/25/8, with no retired still-art requests. [Evidence](evidence/graft-http.json) |
| ANC-N07-INST | Same command with `C2C_GRAFT_INSTALLED=1` | Exit 1 at extension page load with `ERR_BLOCKED_BY_CLIENT`. Old/refreshed/new/update cases remain blocked. [Attempt](evidence/graft-installed-attempt1.txt) |
| ANC-LEGACY | `node scripts/test-release-0320-browser.mjs` | Exit 1, startup heading locator timeout after 8 s. [Attempt](evidence/legacy-browser-attempt1.txt) |
| ANC-NOTICE | `node scripts/test-console-save-notice-browser.mjs` | Passed controlled Classic/Cloud, opt-out and Local side effect equivalence. Early fallback rendered; late fallback after two artwork requests returned ACK-unconfirmed. [Evidence](evidence/notice-browser.txt) |
| ANC-UPLOAD | `REDOWN_GUI_FIXTURE_FILES=3 REDOWN_GUI_FIXTURE_HISTORY=1 node scripts/verify-durable-local-upload.mjs` | Three verified fixture files and receipts after Shelf closure. [Evidence](evidence/upload-replay.json) |
| ANC-DOWNLOAD | `node scripts/verify-durable-local-download.mjs` | Independent pre-existing fixtures, empty file and archive outputs verified. The a.txt record retained two application attempts. [Evidence](evidence/download-replay.json) |
| ANC-PY-DIAG | `python3 1.0.9/sti/diagnostic.py` | Deterministic diagnostic PASS, installed native session blocked by missing endpoint. [Evidence](evidence/diagnostic-replay.json) |
| ANC-API-01 | `node laboratory/agent-native/trusted-api-probe.mjs <built-runtime>` | 13 cases after preserving first harness failure and correcting the expected authorization stages. [Evidence](ACCESS.md#direct-method-regression-anc-api-01) |
| UI-TRANS-01 / SS-SHORTCUT-01 | [Owner probes](OWNER-ADDENDUM.md#reproduce) | Two viewport widths after retained locator failure. Controlled Settings pre-mount and re-entry effects repeated. Screenshot probe separates capture and outputs. Original owner report and invitation acceptance open. |

### Safeguards

| ID | Outcome |
|---|---|
| C01 | PASS. Branch diff allowlists assigned research documents, non-shipping tools/evidence, AGENTS pointer, ledger and reasons. Runtime and shipping inputs unchanged. Test DOM mutation used a disposable host. |
| C02 | PASS. Historical source search and replay preserve the original protocol, oracle and raw observations. Active reports carry runtime and knowledge identity. [Revision check](evidence/hot-revision.json) |
| C03 | BLOCKED for installed lifecycle. Disposable fixtures completed. Installed navigation failed before old/new/refreshed phases. [Attempt](evidence/graft-installed-attempt1.txt) |
| C04 | PASS. Builds in detached worktrees, recursively copied roots checked for ignored/untracked files, and 306 expected package members compared. Normalization of the embedded Git revision yields zero content differences. [Package comparison](evidence/package-checkpoint.json) |
| C05 | PASS. The query returned a synthetic side-effecting command without creating its marker. Separate explicit execution created the marker in a temp directory. [Query tests](evidence/query-tests.txt) |
| C06 | OPEN. Deterministic known-cue evaluation only. Independent cold/hot agent, held-out tasks and assessment outstanding. [STI limits](STI-001.md) |
| C07 | PASS for mapped scope. Proposed, unsupported, source and direct results stay distinct. Validator rejected a synthetic promotion of a proposed route. [Access map](access-map.json) · [Tests](evidence/query-tests.txt) |
| C08 | FAIL for elapsed handoff target after session interruption. Start 08:30:21Z, last observed substantive run 08:49:40Z, resume and handoff began 10:08:48Z after the 09:15:21Z deadline. Post-resume work confined to preservation, validation and Git handoff. |

### TTL and qualification

Original assignment start 2026-12-06T08:30:21Z. Baseline package at 08:31:15Z. Full suite finished 08:37:49Z. Last substantive run 08:49:40Z. This is an observed work window of 19 minutes 19 seconds. Active and wait times within it are uninstrumented and overlapping subprocess durations are not summed. Whole-candidate automated qualification, human-test readiness, acceptance, release authorization and launch have no milestone timestamps. Pinned build grade U/open remains, with newer research-head packages eligible only for the independently repeated identity check. [Evaluator report](evidence/readiness-baseline-report.json)

Open cases include installed N07, both addenda, physical Simple/Narrow/Depth and Basic timing, legacy startup, Downloads 30/40 policy, History sustained resource behavior, mandatory separate pre-release security review and physical/live provider acceptance. Start with [continuation](continuation.json), the [Linux and PowerShell quickstart](README.md#repeat-the-controlled-build-and-smoke-checks), and the inherited [disposable Windows test installation reference](../../1.0.9/WINDOWS-INSTALL.md).
