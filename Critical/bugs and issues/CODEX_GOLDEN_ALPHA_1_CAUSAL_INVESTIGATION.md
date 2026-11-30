# Codex assignment — Golden Alpha 1 causal investigation

P0 • Investigation only • November 29, 2026

Work exclusively on `codex/redown-11-29-2026-critical-default-save-regression`. Read [Golden Alpha 1 reliability objective](GOLDEN_ALPHA_1_RELIABILITY_OBJECTIVE.md), [original P0 report](P0_DEFAULT_SAVE_ACTIVATION_REGRESSION.md), [empty-account audit](P0_EMPTY_BUCKET_AND_DEFAULT_SELECTION_AUDIT.md), AGENTS.md and its vision-first reading list. This owner-directed investigation takes precedence on this branch over the general roadmap's next implementation task. No production repair without separate approval.

## 1. Recover the actual incident evidence

Inventory available sanitized diagnostic receipts, owner observations, actual loaded path/commit, browser and profile state, account/bucket state and environment. Recover the exact original Debug response (currently UNKNOWN); quote its message and code verbatim with provenance. If unavailable, identify the missing artifact and a precise method for capturing it on recurrence. Do not substitute the separate Rename `WORKER_SETUP_REQUIRED` response or native-menu audit. Preserve later successful save with popup open as a positive control.

## 2. Establish baseline and positive controls

Use pinned known-good `9119f6a22971d6ee234e166d432e6a3841742432` and candidate `8c3fd4d4b380049da8efb0e96404e242b225c326`. Verify source/build identity, profile and loaded extension path. Compare source changes and existing diagnostic routes. Trace the exact sequence from login through complete inventory, creation/reuse, suggested versus durable default, preparation, readiness, native ACK, admission, dispatch, readback, History and counter. Identify the actual Save control implicated. Compare successful and failing runs with matched initial conditions; use independent destination and byte checks.

## 3. Test discriminating hypotheses

Use existing bounded, isolated production-path fixtures, seeded scenarios and Laboratory where compatible. Vary one factor at a time before testing interactions: disk/quota/write failure, memory/commit pressure and worker lifecycle, timing/interleaving, immediate versus delayed first save, popup states X/Skip/Start Saving/untouched, fresh/established profiles, empty/one/multiple/public buckets, saved default, existing Worker, authorization and provider/network failures. Include cold/warm starts, restart, and Simple/Narrow/Depth where applicable. Preserve explicit configuration choices and denial controls. Do not exhaust the owner's disk or RAM or delete real account data. Use approved live tests only; distinguish actual OS/browser input and live provider evidence from fixtures and injected failures.

## 4. Require causal proof, not plausible closure

For each hypothesis record experiment, exact initial state, seed, environmental metrics, predicted observation, observed results, first divergent boundary, responsible source owner and confidence. Where possible reproduce a failure and remove/reintroduce the suspected condition under matched controls. Use independent evidence or an equivalent discriminating mechanism to establish causation. Distinguish causal mechanism proven in a fixture from attribution to the historical incident. If historical attribution is not proven, retain OPEN status and explicitly identify the next required observation. No "probably low RAM/storage" closure.

## 5. Deliverables

- Evidence ledger of the exact witnessed debug response(s), or a marked missing artifact and capture procedure.
- Comparative event traces for the initial failure and successful experience, or explicitly documented gaps.
- Hypothesis matrix with supported, ruled out within tested scope, or unresolved results.
- Root cause and minimal proposed repair, with evidence and impact assessment, or honest unresolved report.
- Reproducible commands, permanent proposed/test-only regression coverage using existing APIs and production mechanisms, and independent acceptance evidence.
- Clear handoff, exact commit, no speculative production edits, no unrelated roadmap advancement.

After separate approval of a proven repair, require positive and negative regressions plus actual installed Chrome/Windows and authorized live provider acceptance as applicable. Preserve candidate and baseline. No false claim of zero defects or guaranteed universal reliability.

**Do not make the error a normal customer experience. Make the golden behavior the rule.**
