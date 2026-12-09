# Graft-4 — independent Codex audit of provisional ChatGPT patches

## Owner correction and authority
The owner intended an audit and a handoff to Codex. ChatGPT misunderstood and implemented six patches directly. The owner explicitly instructed **do not revert**, but did not approve the implementations as correct. Preserve the history; independently inspect all patches. This document supersedes any earlier statement that ChatGPT's implementation was authorized. This is a handoff for review, not a release approval or new execution authorization.

## Exact commits
- Pre-patch baseline: `4783343f4cdfda6d9fefa2d6e4fcfac702466982`.
- `3c39c7df78d81584e87e86c3305d814461c42a5b`: History unavailable image preview provider reconnect subtitle and test.
- `c8483ec8b671fd17e9204c8cc05cd401816ed118`: simplified Manifest journey, Release Previous Draft, optional replaceDraftId API, old/new authorization, journal checks, tests/type/reference changes.
- `c6ab30069d2d41e4be4da7b549cad40eb383fde3`: lazy Cluddy runtime boundary, error quarantine, timer/layout/lifecycle cleanup, preference wiring, focused tests.
- `def50b743a9ffb24e8fa95a08391df9b0261cf57`: optional asset build degradation, bounded PNG decompression, separate report/check command and tests.
- `3aa7cc0361358d248e681803dc243ebffb3c7b8b`: unresolved creation exact-plan reconciliation and UI controls, journal fencing, tests.
- `2b4c8861ef93c54c84653d714542aa8dc13f0cd2`: asset identity comparison, packaging and CI aesthetic gate.
- `c3d65080fe3116f2f4280c5f4eb58b1afc4c3ea0`: documentation only; its implementation-authorization assertion is corrected here.

[Exact implementation diff](https://github.com/thanks-cohn/Click2Cloud/compare/4783343f4cdfda6d9fefa2d6e4fcfac702466982...2b4c8861ef93c54c84653d714542aa8dc13f0cd2). Six implementation commits, 20 files; no changes to Worker, OAuth owner, save continuity, background.mjs or right2cloud-module. Version remains 1.0.13.

## Independent audit obligations
Do not assume ChatGPT's tests establish correctness. Compare baseline and candidate for errors, conflicts, regression risk, foreseeable failure, unnecessary complexity and blast radius. Identify responsible files/functions and evidence. Specifically:
- Manifest: review exact replacement identity, authorization, queue serialization, journal and Undo preservation, uncertain local commit recovery, legacy drafts, stale preview/late response, simultaneous Shelf/agent calls, previous plan scope validation, honest state messages, complete consent journey. Review whether added API field, schema digest and contracts are correct. Test permanently blocked or conclusively failed plans, restart and store failures. Do not erase uncertain evidence.
- History: verify the label appears in expanded History only for the correct saved provider/auth classification, never stale across arrows/reopen; ensure media variants, accessibility and existing immersive behavior remain correct.
- Cluddy: independently evaluate the lazy module boundary and fail-closed behavior, preference selection (ChatGPT chose cardPulse AND notificationMaster), skipped fast confirmations, visibility/reduced-motion behavior, resource cleanup, stale geometry, async faults, core availability. Preserve owner-approved simultaneous login effects. Audit actual code responsible for camera-error expansion and measure layout performance before editing.
- Packaging: review optional asset quarantine versus core integrity, profile validation, corrupted PNG decode, runtime inventory, report accuracy, package identity, separate aesthetic qualification, CI changes. Ensure no hidden release degradation or build-policy regression.
- Explicitly identify any newly introduced defect, even if the new tests pass. Do not reflexively rewrite architecture or revert the entire patch set. Recommend minimal evidence-based fixes; follow owner-authorized execution scope.
- P0 Cloudflare preparation, duplicate save-operation notification/footer displacement, prior browser failures and inherited integrity gates remain open; they were not repaired by the six patches.

## Observed CI evidence
[Runtime candidate CI 48198312878](https://github.com/thanks-cohn/Click2Cloud/actions/runs/48198312878): focused 862 passed, 2 failed, 864 total, confirmed from job logs 147943791212. Failures: workings source-map and reliability ownership artifact integrity. Cluddy aesthetic job and Windows Case 83 job passed; full browser qualification was not complete at last inspection. Earlier runs have the same inherited red browser steps. New Manifest and Cluddy tests and History reconnect label test passed; no full-suite run, real installed owner acceptance, live cloud qualification, or release was completed by ChatGPT. All test claims refer to exact commits, not an inferred pass of HEAD.

## Required Codex deliverable
An independent audit with confirmed defects vs hypotheses, per-commit review, collision matrix, tests and evidence, residual risks, and repair recommendations. Record exact SHAs, commands and outcomes. Preserve all evidence and owner decisions. No deployment, release, version bump, merge, or indiscriminate refactor. No further runtime edits by ChatGPT.
