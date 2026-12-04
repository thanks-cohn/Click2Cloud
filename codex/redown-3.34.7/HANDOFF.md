# ReDown 3.34.7 — persistent execution handoff

Read [CODEX_REQUEST.md](CODEX_REQUEST.md) and [ROADMAP.md] first. This is the continuation index, not a replacement specification or a claim of completed engineering. Update it incrementally and at every session boundary. Link the actual ledger, audit, test evidence and artifacts instead of duplicating them.

## 1. Current checkpoint

- Branch: `codex/redown-3.34.7`.
- Latest specification/evidence commits before this handoff-only commit: assignment `a8b278b9b8856518b9c2cf376eb22777a8056854`; roadmap `bb31d0dc37c5567a714793208f1083992df0eaf7`. Verify current HEAD at session start; subsequent sessions replace these references with actual implementation/evidence commits.
- Exact inherited .4 evidence tip: `26ea2daa3124e3097b038f7b8ec090f1c806f261`; inherited runtime: `9a7755305fe7b718d89eff92732512ad0d200a61`.
- Last known inherited baseline: .4, not newly reproduced or qualified in this assignment. No new .7 runtime or package has been produced.
- Current milestone: A1 (not started). Specification finalized; implementation and engineering qualification NOT RUN.
- Production files changed by specification preparation: none.

## 2. Completed preparation and preserved decisions

Assignment and roadmap record final scope, dependency order, four destination families, Local independence, native menu behavior, prepared inactive cards, first successfully connected default priority (not first-ready) only when uninitialized, durable pending priority distinct from uninitialized, valid inactive card materialization only under current reservation, default-card-only switch, derived defaultTarget, preserved custom rule matching, independent Downloads records (25/page), single publication/debit for same-capture General Cloud/ReDown Folder convergence regardless of dedup, account-scoped convergence without delaying healthy legs, Local startup/input availability without remote initialization, stable stale-menu action validation, native worker restart reconciliation without repeat publication, behavior-preserving network-independent forward migration (unresolved historical implicit Automatic retains intent but unmatched routes use Local; explicit cloud intent preserved; unresolved previously explicit active fallback remains unavailable until Local/clear/replacement without requiring remote resolution; no late activation; valid Local writes persist/read back/restart alongside retained unresolved remote records), transitive fault segmentation, Local-first initialization, intent-first dispatch, independent destination validation, capability-specific GUI/API recovery, short authoritative commits without remote awaits, and resumable execution. Owner clarification: repair rather than rewrite; preserve working machinery, document demonstrated blocking boundaries and prove first-use Local in a never-activated/no-remote-init virgin profile, not merely remote-failure recovery; preserve harmless registration, instrument actual initialization, keep investigation focused and justify changes to shared working components in the ledger. The .4 source and feasibility research have been inspected for specification preparation; that inspection is not runtime verification.

Source audit anchors to verify in A1: `src/screenshot/rules.mjs` (target validator/key, rule UUIDs, defaultTarget, legacy initialization, serialized writes, capturePlan); `src/screenshot/capture.mjs` (connection lookup before planning, maxActiveScreenshots, binding, record/progress/retry-cache/notify callbacks and delivery); `extension/app.mjs` (debug Downloads view), `extension/screenshot-page.mjs` (existing rules and default selector), [Local Downloads feasibility](../redown-3.34.4/research/LOCAL_DOWNLOADS_FEASIBILITY.md). These are investigation starting points, not conclusions that all transitive dependencies have been mapped.

## 3. Remaining work — dependency order

| Milestone | Scope | Current status |
|---|---|---|
| A1 | Verify exact .4 baseline, actual dependencies, build/package/evidence and acceptance contracts | NOT RUN |
| B2 | Final destination, identity, metadata, screenshot configuration and migration contracts | NOT RUN |
| B3 | Real Local and cloud delivery, native ownership/terminal metadata, folder readiness/fallback, fault boundaries | NOT RUN |
| B4 | Existing native menu and screenshot inputs using final routing, installed evidence, held-fault qualification | NOT RUN |
| C5 | Connection lifecycle, inactive cards, default lifecycle, consent and serialized configuration operations | NOT RUN |
| C6 | GUI, default switch, Downloads view, preserve debug jobs | NOT RUN |
| D7 | Integrated regression, exact package, complete documentation and handoff | NOT RUN |
| Owner gate | Physical Windows and live provider acceptance separate from fixture tests | NOT RUN |

Next action: start A1 using the exact inherited foundation and referenced research. Do not begin GUI first. Establish actual callback dependencies and the final contracts before implementation. Follow Section 7; no temporary routing or duplicate metadata.

## 4. Evidence and acceptance

No commands executed, tests run, package produced or implementation experiments undertaken during this specification-only preparation. Historical .4 evidence is a reference, not a new PASS. Record actual commands, environment, expected/actual results, test artifacts and evidence commit references here or link CUSTOMER_JOURNEY_TESTS.md. Use PASS/FAIL/BLOCKED/NOT RUN for every requirement; identify invalidated evidence and remaining gates.

## 5. Risks, blockers, experiments

No confirmed runtime blocker investigated during this preparation. Known inspection targets: existing remote startup/module initialization/listener registration/menu and migration/readback barriers; per-destination validation (rules.mjs read/validatedRule/screenshotTarget) and whole-record write/normalization/persistence with unresolved records; unavailable explicit legacy fallback without valid card and actionable Local selection; remote awaits under serialized configuration writes; app.mjs refreshState/getConfiguration/configurationIssue/renderConnection/show(next) and recovery gates; unresolved legacy Automatic with remote reconciliation held or never invoked; callback awaits, slot and staging/resource occupancy; stale Cloud acceptance after already-inactive Local click; first-connected pending readiness and replacement; safe existing consumers across intermediate checkpoints; local terminal evidence/lost acknowledgment and worker suspension at ID association/completion; stale menu IDs across plan revisions; account-scoped convergence during unrelated healthy outputs; dedup identity for Basic folder intents; active legacy All Websites cards versus fallback; lifecycle metadata for explicit clear; debug view identifier collision. No failed implementation experiment to report. Preserve actual findings and failed/reverted approaches as sessions proceed.

## 6. Every session boundary

Begin handoff by minute 35 and commit/push by minute 45 or earlier as limits approach. Commit viable work and evidence throughout. Record exact implementation/evidence commits, safe buildable checkpoint, any partial/unqualified changes, affected files, commands/reproduction, actual failures and outstanding prerequisites. Link ledger/audit/test docs; record completed research with exact paths/functions, dependency chain, evidence, decision and next action (separate hypotheses from findings); retain prior valid evidence, identify superseded PASS and targeted requalification, and avoid repeated work. Commit sanitized evidence only; no live credentials, tokens, private file contents or sensitive diagnostics. Include package path/hash/inventory and exact one-line Windows build command when produced. Do not claim completion or reduce requirements just to fit a session. Next explicitly initiated agent verifies checkpoint and resumes the earliest outstanding dependency. Final engineering qualification and owner acceptance remain separate.
