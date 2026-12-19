# ReDown Laboratory — programmatic parity and chaos engineering charter

Owner directive, December 5, 2026. Applies to the -lab branch. This is a specification, not a claim that the proposed interfaces or campaigns are already implemented.

## 1. The product must be programmable

Anything a customer can meaningfully do in ReDown should be accessible to an appropriately authorized program: Python, another language, an automation system, or an AI agent. The laboratory is a consumer of that same interface. It is not a privileged alternate implementation. Agent-native means agents CAN use the product, not that an agent is necessary to run the product or its tests.

The existing canonical production API, registry and typed schemas in src/api/service.mjs and src/api/service.d.ts are the starting point. Extend the existing native messaging/Python entry point and existing production services only where the crosswalk proves a gap. Existing redown_live_lab transport and session contracts are narrower than the production API and must not be misrepresented as already universal. Reuse the existing pairing, identity, grants, authorization, resource budgets, and operation ownership. No second save engine, parallel credential store, shadow configuration authority, arbitrary command execution endpoint, or unprotected local listener.

### Required parity crosswalk

For each customer action record the visible UI entry point, canonical production service and method, machine-readable input/result schema, authorization and prerequisites, supported providers, observable result, independent verification, error and retry semantics, and test case ID. Identify operations with no programmatic entry point, and close these gaps through the existing authority.

| Customer capability | Target programmatic behavior and oracle |
| --- | --- |
| Login, status, reconnect, logout | Inspect verified identity and state; request human consent where required; observe completion and subsequent access without exporting tokens |
| Destinations, defaults, provider folders, configuration | Read, validate, apply authorized changes with revision checks; read back actual committed configuration and destination |
| Right-click save, native menu, shortcuts | Invoke identical save semantics; verify native menu separately in browser and exact intended target independently |
| Screenshot and Alt+Q | Invoke capture in approved real browser context; verify captured bytes and selected destination |
| File and folder upload | Transfer via production path; enumerate independently and compare exact names, sizes and content hashes |
| File and folder download | Read existing objects independently of upload; reopen actual output and compare contents |
| Explorer, search, listing, rename, move, copy, delete | Use actual supported operations, authorize mutations, verify resulting directory and object identities |
| History, Queue, Downloads, previews | Inspect durable outcome, operation ID, state, metadata and content where supported |
| Cancel, retry, reconcile, recovery | Observe state transitions and uncertain commits; no blind replay or duplicate writes |
| Settings, shortcuts, manifests, notifications | Read and write supported preferences; verify persistence and UI effects in appropriate browser tier |

These are target categories, not a claim of present capability. Inventory all remaining customer actions. Distinguish API-direct, browser-mediated, user-mediated, presentation-only, unsupported and missing. Browser-owned pickers, consent screens, gestures, and visual rendering cannot always be replaced by direct API calls: expose a documented handoff and observable continuation, and test real browser parity separately. Never bypass Chrome or provider security. Coverage denominator is the inventoried meaningful customer actions, not number of RPC aliases.

### Contract requirements

Language-neutral, versioned JSON requests and responses; discovery lists methods, schemas, scopes, providers, side effects, prerequisites, and supported lifecycle semantics. Python SDK/CLI is the reference client; any authorized client can speak the same contract. Stable operation IDs, typed errors, idempotency for supported mutations, optimistic revisions where applicable, status, cancellation and reconciliation; preserve explicit unsupported or uncertain results. Inspection must be safe by default. Writes require scoped approval, destructive actions require precise confirmation, and production permissions must be checked server-side. Separate test grants from ordinary customer grants. Never expose access/refresh tokens, session tickets or private profile data in reports.

## 2. Standalone laboratory: no AI runtime dependency

The finished runner must be ordinary software. Python scripts, versioned scenario manifests, deterministic seeds, fault schedules, assertions, and independent oracles decide and record outcomes. No LLM calls, model keys, Codex session, chat, or AI judgment is required to execute, retry, report or replay an ordinary fixture campaign. An agent may develop or launch it but can be removed entirely afterward. Live provider authorization and browser consent remain explicit human prerequisites.

Deliver runnable Windows CMD launchers and a portable Python CLI with dependency/capability doctor, discovery, smoke, transfer, regression, fault, soak, comparison, replay, and report modes. Preserve existing CLI compatibility. Example desired commands (proposed syntax; implement and document actual working commands):
- redown-lab doctor --target graft-2
- redown-lab run --target graft-2 --suite upload-download --seed 42
- redown-lab chaos --target graft-2 --suite transfer --seed 42 --cases 1000
- redown-lab compare --targets graft/1.0.8-aesthetics graft-2 --suite regression --seed 42
- redown-lab replay --bundle <failure-bundle>
- redown-lab report --run <run-id>

Support bounded long-duration campaigns, periodic checkpoints, resume, cancellation, deterministic exit status, and incremental results. No endless unbounded provider calls. Dry-run/read-only first, fixture tier for volume, explicit live consent and budget for real writes. Resource caps for time, provider requests, cost, concurrency, bytes, storage, artifacts, and logs; configurable evidence drive, free-space preflight, no real disk exhaustion. Retain only lab-owned files under controlled roots; never delete customer files or browser profiles. Failure bundles should be compact enough for a low-storage Windows machine.

## 3. Chaos engineering: controlled experiments, not random destruction

Inspired by Netflix-style chaos engineering: define a healthy steady state and explicit invariants; establish a no-fault control; deliberately inject bounded faults at actual production boundaries; measure degradation, blast radius, recovery, and final state; record the experiment and make it replayable. Faults belong in test-only seams, fixtures, isolated profiles or emulated transport, not in shipped production behavior. No arbitrary access to customer accounts or deliberate provider disruption.

| Fault family | Controlled experiments | Required observations |
| --- | --- | --- |
| Network | Delay, timeout, temporary disconnect, interrupted bytes, 429/Retry-After, 5xx, truncated response | Bounded retries, no silent success, correct retry/reconcile state, bytes and latency |
| Commit/ACK | Commit succeeds but response lost, duplicate or late receipt, repeated command | No duplicate object, no false failure/success, independent reconciliation |
| Authorization | Simulated expired token, rejected consent, wrong identity, provider revocation, failed passive recovery | Account/scope fences, no unauthorized write, accurate state and recovery |
| Storage | Simulated quota, unavailable IndexedDB, partial/corrupt record, temporary low-space boundary | Preserve durable data; no silent reset or new identity; recovery when capacity returns |
| Lifecycle | Shelf closure, worker restart, tab change, extension reload, browser restart in test profile | Consistent operation ownership; correct restoration, no orphan/duplicate |
| Concurrency | Overlapping saves, competing preference revisions, late stale results, queue pressure | Correct target and revisions, isolated operations, no cross-talk |
| Transfer integrity | Short read/write, altered bytes, size mismatch, range discontinuity, partial batch | Exact independent byte verification; truthful partial/uncertain outcome |
| Presentation | Notification suppression, overlaps, stale UI, false connected status | Committed settings and actual state agree; visual changes do not affect transfer |

Run single targeted faults before combinations, reproducible seeded schedules, then bounded repeated and soak campaigns. A seed alone is not enough: preserve the resolved action and fault sequence, trigger event, ordering, time offsets and fixture digests. Faults must be observable, prove injection actually happened, and have explicit recovery conditions. Compare identical no-fault and faulted journeys. Distinguish expected temporary degradation from violated invariants. Include stop conditions when unexpected writes, data loss, unauthorized access, unsafe resource use or budget exhaustion is observed. Do not mutate real provider credentials or intentionally fill a real drive.

## 4. The evidence is the valuable output

Every run records lab revision, exact target build SHA and digest, API/manifest versions, scenario IDs and hashes, seed, fault schedule, test tier, environment and provider, approved scope/budget, input corpus identity, timestamps, expected and observed outcomes, operation IDs, receipt reason codes, relevant sanitized traces, independent proof and cleanup results.

Independent oracle: hash source bytes before upload, enumerate committed object(s) at the intended target independently of the write receipt, read back bytes where supported, reopen actual downloaded files and hash them. Provider metadata-only evidence is weaker and must be labeled. A successful HTTP response, green UI, or API success alone is insufficient. Record PASS, FAIL, BLOCKED, UNSUPPORTED, UNCERTAIN or SKIP; differentiate infrastructure failures from product defects and baseline failures from regressions. No pass by omission. Reconcile uncertain commits before replay; never blindly re-upload.

Metrics: coverage by customer action/provider/tier, pass/fail and blocked denominators, integrity violations, missing/duplicate/unexpected writes, recovery rate and time, attempts per operation, latency p50/p95/p99, throughput, verified bytes and counts, peak memory/temp disk where measured, request/cost usage, and fault blast radius. Report exact sample sizes and measurement limitations. Store structured JSON/NDJSON, CSV comparison and human-readable summary, plus minimal replay bundle for each defect. Stable machine-readable exit codes; generated report requires no agent interpretation. Never claim statistical confidence or production reliability without adequate evidence.

## 5. One lab, both grafts

Keep runner, scenarios and evidence schemas on -lab. Test original graft graft/1.0.8-aesthetics (observed 13549d6d5263a76e2abca9a3ff859ae23c47f590) and graft-2 (observed 7ec87d9b41746f09c42aec96700d27445a95d6ee). These are starting observations, not permanent pins. Resolve exact candidate heads at campaign time and record them. Same runner revision, corpus, seeds, scenarios, fault schedules and environment/budget where comparable. Use isolated worktrees/build directories and test profiles, sequential execution by default to conserve disk. Do not merge the lab into a target merely to run it. Missing API capabilities in older targets must appear explicitly as gaps; thin compatibility adapters may map existing supported operations, never replace semantics or silently patch targets to pass. Compare matched outcomes and differences; preserve the target branches. Repairs require separate owner-approved changes and a replay against the original failure.

## 6. Execution and acceptance

P0 remains upload AND download, each tested independently and round-trip. First reproduce minimal failure, inspect actual production boundary, repair rather than invent another subsystem, and rerun both no-fault and injected-fault cases. Then broaden the programmatic crosswalk and campaign library. Deliver the actual scripts, schema, launchers, example manifests, evidence/reporting, tests and runbook. Record every change and honest limitations in laboratory/LEDGER.md and reasons/thissucks.md. Demonstrate a complete agent-free run and replay, then execute the same suite against both grafts and provide a side-by-side report. Fixture, installed browser and authorized physical Windows/live-provider results are distinct. Owner verifies live acceptance. No merge into main or grafts without explicit approval. No assertion that this framework already works until executable evidence exists.
