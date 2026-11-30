# P0 — Default destination requires an extra Save click

**Status: OPEN — intermittent owner-reported P0; comprehensive investigation first, production repair pending evidence and owner approval.**
Reported November 29, 2026. Product version 0.3.24.
Candidate: `8c3fd4d4b380049da8efb0e96404e242b225c326`.
Owner-preserved known-good comparison: `9119f6a22971d6ee234e166d432e6a3841742432`, tag `redown-0.3.24-known-good-baseline-2026-11-29`.

## Owner's report and position

The default previously activated and ordinary saves worked without an additional manual Save action. On the new candidate, the owner reports that the items do not save unless the Save button is explicitly clicked to activate the default. This is a severe regression in the ordinary first-use workflow.

The owner explicitly suspects that newly introduced or altered so-called security measures, or an attempt to make an informational prompt's action mandatory, caused the regression. The owner rejects unnecessary confirmation rituals and requires restoration of the previously working experience. This is the owner's causal hypothesis, not a verified root cause. Identify the exact control and failing boundary before changing code.

## Subsequent owner observation — intermittent, not consistently reproduced

Later on November 29 the owner demonstrated a successful save while the Welcome to True Remote popup remained open, without pressing Start Saving, Skip or dismissing it. The screenshot showed "Saved and independently verified." The owner's local CMD subsequently confirmed the Checkpoint 1 checkout at `8c3fd4d`, clean detached HEAD, version 0.3.24. The exact extension path loaded during each observation and independent provider readback still need correlation. No intervening production change is known. The original failure remains open; do not infer that it is fixed or consistently reproducible. Preserve the successful behavior.

## Full investigation — resource pressure and other hypotheses

The owner additionally suspects insufficient local disk space or RAM. A Windows directory listing near the successful test reported 667,996,160 bytes free on C: (approximately 637 MiB); this is a concrete environmental risk, not proof of the cause of either observation. Available RAM and commit/pagefile pressure at the actual failure are unknown.

Investigate and distinguish:
- Disk/volume pressure, browser storage quota, IndexedDB transaction aborts or persistence errors, partial writes, stale or missing default assignment, and failure to persist initialization/recovery state.
- Physical memory and system commit pressure, paging, Chrome renderer/service-worker termination or eviction, interrupted initialization, concurrent profiles/tabs and recovery after wake/restart. Small installation size does not establish small runtime memory use.
- Timing/races between authentication, inventory, default selection, Worker preparation, durable commit, native ACK and the first right-click. Compare immediate versus delayed clicks without making delay a required user ritual.
- Differences in profile, account, bucket inventory, stored default, actual loaded build/path and existing provider infrastructure; distinguish a UI suggestion from a committed effective destination.
- Redundant confirmation/security-related gates, actual authorization failures, prompt lifecycle, provider errors and network delays. The earlier owner hypothesis remains in scope.

Collect time-correlated evidence using existing diagnostics and OS/browser observations: free disk, available physical memory, commit usage/limit where available, relevant Chrome process memory, browser storage estimate and actual storage exceptions, lifecycle transitions, initialization operation IDs, durable default state, menu generation/ACK, dispatch and provider verification. Record unknowns explicitly. A resource correlation alone is not proof of causation; compare successful and failing runs and isolate the first divergent boundary.

Compare the exact baseline and candidate using ordinary resource conditions and bounded, isolated resource-pressure/fault-injection cases, including quota/write failure, interruption and restart where technically feasible. Prefer deterministic existing fixture/Laboratory controls to filling the owner's system drive or exhausting RAM. Never intentionally destabilize the owner's machine, delete real profile/customer data, or manufacture unsafe live load. Record baseline and candidate evidence separately, including whether the earlier failure can be reproduced and which hypotheses remain untested.

**Investigation-first scope:** perform a comprehensive read-only source/history audit, existing diagnostics, isolated production-path reproduction and evidence collection now. No speculative production repair, security/permission change or new competing mechanism merely because a hypothesis sounds plausible. If a defect is demonstrated, report its responsible owner, reproduction, evidence, smallest proposed repair and regression coverage; obtain explicit owner approval before modifying production code on this branch. If not reproduced, retain OPEN / intermittent status and propose the most useful next observation. Do not mark it resolved based on a successful save or fixture alone. This later scope instruction supersedes any earlier immediate-repair wording in this report.

## Expected behavior

- When a default destination is legitimately authorized, unambiguous and established by the normal onboarding flow, it becomes effective automatically; no redundant Save click is required to activate it.
- Informational welcome/prompt dismissal, X, Skip, Start Saving, and leaving the prompt open must not become independent readiness or activation gates. Genuine required authorization or explicit destination/visibility choices remain distinct from informational controls.
- Preserve automatic preparation, existing durable default assignment, exact target identity, native menu acknowledgement and verified save. Resume the original admitted save intent where applicable; do not require a second click merely to compensate for a lost or delayed state transition.
- Explicit Save remains meaningful for genuine user-initiated configuration edits that require commitment; do not silently apply unrelated draft changes or alter an ambiguous choice.

## Investigation and repair

1. Reproduce the owner-reported regression on the exact candidate and compare with the preserved baseline, using the same legitimate account/profile conditions, exact destination and interaction sequence. Capture which Save control is involved (the report does not identify its exact UI surface).
2. Trace the original click, default assignment, authorization, preparation, readiness, prompt lifecycle, durable state, registrar acknowledgement, dispatch and final provider verification. Compare source and runtime evidence, including any newly introduced gating or altered confirmation semantics. Do not assume the media changes caused it merely because it appeared on that build.
3. Repair the smallest responsible production mechanism using existing APIs and authoritative state owners. Remove redundant application-level confirmation or activation dependencies, not genuine provider/browser authorization or security boundaries. Do not add a new mini-API, shadow default, competing readiness engine, synthetic success or unconditional bypass.
4. Preserve Checkpoint 1 private R2 playback, existing Basic save behavior, Onyx presentation, and established configuration semantics. Keep native menu disappearance and Rename investigations separate; this assignment authorizes the targeted default-activation regression fix, not unrelated repairs.
5. Add a permanent regression to existing production-path onboarding and browser/Laboratory suites. Report exact failing boundary, baseline/candidate comparison, fix, tests and independent receipts.

## Mandatory acceptance

Test fresh profile and established account/profile separately. Exercise the ordinary authorized default root and relevant nested destinations, Simple/Narrow/Depth, first save, subsequent saves, Shelf closed where supported, restart and service-worker wake. For applicable welcome choices, verify X, Skip, Start Saving and no interaction separately.

For every applicable case assert:
- No redundant Save/confirmation or additional click is required for an already authorized, unambiguous default.
- Exact intended default and destination are durable and effective.
- The original eligible save completes with independent byte readback, exactly one history/completion record and counter increment where applicable, no duplicate publication and no false success.
- Explicit denial, genuinely missing/revoked authorization and ambiguous destination choices remain correctly blocked or request the necessary action only.
- Explicit configuration edits still obey their intended commit semantics.
- Existing unaffected onboarding, media and provider regression suites remain green or discrepancies are clearly documented.

Distinguish fixture callbacks, packaged browser behavior, actual installed Chrome/physical Windows input, and authorized live provider evidence. Do not call this fixed based on a fixture alone. Preserve the known-good tag, original Checkpoint 1 branch and all historical evidence. Do not advance the roadmap or release automatically.

## Governing references

- [Permanent Engineering Vision](../../docs/engineering-vision/PERMANENT_ENGINEERING_VISION.md)
- [Active roadmap](../../docs/ACTIVE_EXECUTION_PATH.md)
- [Three-phase reliability contract](../../docs/THREE_PHASE_RELIABILITY_CONTRACT.md)
- [Checkpoint 1 handoff](../../docs/evidence/checkpoint-1-media/HANDOFF.md)

**Restore the original simple experience: once authorized, choose what to save and where. ReDown handles the rest.**
