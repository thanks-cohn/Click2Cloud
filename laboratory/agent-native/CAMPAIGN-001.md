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
