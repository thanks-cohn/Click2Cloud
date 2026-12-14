# PRE-DROPBOX KNOWLEDGE CHECKPOINT — Mini 0.1.13 / Research Kit 0.1.16

**Historical research marker, 2026-12-14. Not an active work order, acceptance gate, provider freeze, or instruction to change functionality.** The owner explicitly wants to proceed with working Dropbox login and right-click, while preserving this baseline for a future knowledge reconstruction campaign. Do not mistake unfinished documentation for a proven product defect. Do not delay provider implementation for this checkpoint.

## Immutable identities

- Published baseline: 20ead73456fe4338ff5179c91492ce634d75795b
- Mini 0.1.13 release source: b718c0dc20c063983a1e4e47d77a86089ab40425
- Research Kit 0.1.16 source: 84744563250bfacae72e2e1cc63cbbe52f95a644
- Protected Base V4: fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4
- Extension ID: ajppphdiamdobknpamcheohmdbdbeoal
- Dropbox-first instructions (separate branch): 854944c1e8e4e850f939bc90cabf9ea3ac5f87ed
- This checkpoint branch starts from the published baseline and adds this note only. Its source and release bytes must remain unchanged. The baseline SHA, not a mutable branch head, is the immutable historical authority.

## Measured knowledge-index staleness

Compare campaign13/knowledge.json at the published baseline with the final Mini build-receipt.json, matching SHA-256 for the 25 shipped JS/JSON/HTML/CSS members. The index identifies Mini 0.1.10 / Kit 0.1.11. Main Mini README identifies 0.1.11. The published pair is 0.1.13 / 0.1.16.

| State | Count | Members |
|---|---:|---|
| Matching hashes | 9 | contract.mjs, destinations.mjs, filename.mjs, google.mjs, menu-preferences.mjs, notifications.mjs, policy.mjs, portable.mjs, rate-ui.mjs |
| Outdated hashes | 12 | api.mjs, browser.mjs, config.mjs, manifest.json, navigation.mjs, operations.mjs, recorder.mjs, reports.mjs, shelf.css, shelf.html, shelf.mjs, worker.mjs |
| Missing index entries | 4 | disclosures.mjs, observation-ui.mjs, observation.html, observation.mjs |

36% matching / 48% stale / 16% missing is **index freshness only**. It is not a percentage of software understood, documented or working. Matching bytes do not establish understanding. Changed files may be explained in subsequent campaign notes. Assets were excluded from this 25-member comparison. No claim of a complete semantic audit.

## Extension opacity register (qualitative investigation priorities)

| ID | Area / priority | Current source anchors | Known mechanisms and unresolved knowledge |
|---|---|---|---|
| OP-01 | Recorder and event persistence / HIGH | redown-mini/src/recorder.mjs, operations.mjs, worker.mjs | Single recorder queue, operation/output IDs, IndexedDB, independent recording sessions and console intervals, CAPPED 5,000 events or 10 MiB and UNCAPPED. Reconstruct complete write/commit/eviction/retention/sequence contracts, storage quotas, restart/shutdown gaps and concurrency. Existing notes describe many mechanisms; comprehensive current state model not established. |
| OP-02 | Diagnostic export and reconciliation / HIGH | reports.mjs, recorder.mjs, observation-ui.mjs, operations.mjs; campaign13/evidence.py, witness.py, daily14.py | Export and correlate evidence by operation/output identity; receipt is not independent file proof. Reconstruct snapshot consistency, rolling export race fixes, gap/pending classifications, privacy filtering, cancellation, interrupted exports and exact criteria for attempted/completed/verified/unknown. Do not equate a timing match with identity. |
| OP-03 | Settings revision and ownership / HIGH | config.mjs, api.mjs, shelf.mjs, menu-preferences.mjs, portable.mjs; campaign13/routes.py and acquire.py | Native menu manifest revision, separate screenshot choiceRevision, manifest Apply/Undo and research restoration ownership. Map migration, readback, concurrent writes, missed acknowledgements, independent domains, and safe recovery; restoring selections does not rewind counters or folder side effects. Historical restore markers may lack native ownership. |
| OP-04 | Console window lifecycle / MODERATE | observation.mjs, observation-ui.mjs, observation.html, reports.mjs, worker.mjs | Serialized window discovery/actions, exact popup identity, delayed registration and duplicate prevention, focus/minimize/restore/close, worker restart and interval ownership. Prior status-query vs explicit-action race fixed in release; precise physical timeout cause not proven. Map events, failure classifications, interval continuity and evidence lifecycle. |
| OP-05 | Native menu synchronization / MODERATE | browser.mjs, destinations.mjs, menu-preferences.mjs, api.mjs, config.mjs, worker.mjs, shelf.mjs | Actual acknowledged menu generation tracks revision/value/readiness; empty differs from pending; full topology differs from filtered research targets. Map Chrome creation callbacks, readiness changes, flattening/nesting, authorization and concurrency. Live mixed-cloud nesting and precise original WRONG_CARD cause not verified. |
| OP-06 | Persistent Expand All / LOW | disclosures.mjs, shelf.mjs, shelf.html | redown-mini.expand.v1 storage preference and generation protection; expands visible details and maintains state across changes. Map storage failure rollback, hidden sections and interaction with shelf navigation. Missing from old index, source is short and accessible. |

Priorities indicate uncertainty and stateful complexity, not proven severity or defect counts. This is an investigation backlog, not a defect verdict. Core Google transport, destination resolution, filename generation, notifications, policy and portable machinery have matching index hashes, but still require normal behavior verification. No major wholly undocumented subsystem identified in the reviewed materials; full function-level understanding has not been established.

## Research instrument observations (secondary; defer exhaustive Python investigation)

Relevant modules: campaign13/acquire.py, windows14.py, linux14.py, routes.py, daily14.py, launcher.py, research.py, desktop.py, witness.py, plan14.py, console14.py. Known mismatch in this baseline: Mini manifest suggested Ctrl+Shift+8, driver hardcoded Ctrl+Shift+H. Linux key_safe rejects missing focus or edit/menu/item roles. Owner reported one-result retained search and apparent Ctrl+Shift+R recovery; plausible trigger, not proven root cause. Pause followed Stop in a reported run, causation not established. RESTORE_PENDING and CLOSE_CONTROL_UNKNOWN require evidence and safe reconciliation. Raw owner logs stay private; redacted facts and historical work-order observations may be used. Do not generalize owner reports to independently verified candidate results. Future research can inspect the exact prior reliability request at commit 1bec81dc8059d3baeb0e6fac899659417947063e as technical history only.

## Evidence boundary at checkpoint

Published campaign reports 76 Python / 62 Node passing on final pair, six independently verified Local outputs (four native and two screenshot), and 18 controlled Google actions without independent live cloud proof. Full acceptance was not established; live Google not verified by Codex. Owner later reported all four Google native steps reached REVIEW_PENDING with restoration VERIFIED; no independent file proof established in reviewed summary. Windows/Wayland, live cloud behavior and some recovery/timing causes remain unverified. Tests and source availability are evidence, not proof of exhaustive understanding. No new test execution performed for this checkpoint.

## Primary sources (at the immutable baseline)

- [Release and installation/evidence links](README.md)
- [Isolation maintenance notes](KNOWLEDGE.md)
- [Actual run evidence and limitations](runs/README.md)
- [Build receipt](build-receipt.json)
- [Earlier diagnostic console notes](../diagnostics-export/CONSOLE.md)
- [Earlier diagnostic publication](../diagnostics-export/README.md)
- [Historical knowledge index](../../campaign13/knowledge.json)
- [Knowledge query and validation instrument](../../campaign13/knowledge.py)

## Future reconstruction guidance

Begin from this pinned snapshot, compare subsequent Dropbox/OneDrive changes and standalone technical knowledge against it, trace shared mechanisms and provider-specific deltas separately. Preserve source-to-target provenance, causal notes and failed experiments. Reconstruct actual callers, dependencies, inputs/outputs, ownership, state transitions, side effects, retry boundaries, failure/recovery and verification evidence before updating current indexes. Distinguish source-derived facts, controlled results, physical results and unknowns. Do not rewrite working functionality simply to make documentation easier. No secrets or private raw reports. This is deferred research, not a prerequisite for present or future provider extraction.
