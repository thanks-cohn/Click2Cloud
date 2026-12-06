# CODEX REQUEST — Campaign 004: Universal Operational Accessibility

Execution request, not completed evidence. The immediate objective is to make ReDown's established trusted API genuinely usable by authorized Python scripts, Codex, other agents and deterministic automation. Complete the map by using it to operate the product, not by indefinitely expanding research infrastructure.

## 0. Authority, branch and baseline

Repository: thanks-cohn/Click2Cloud. Start at the request-bearing descendant of `73db0c9ade3457171900b189d58ac6966ac1703e` on `codex/redown-agent-native-qualification`. Create a new dedicated branch `codex/redown-universal-operational-accessibility` from that revision for implementation. Preserve the preceding campaign branch and Main.

Production baseline: 1.0.9 Alpha 1 / Chrome 3.35.9 / trusted API 3+1.1 / Python 1.0.0 / remote click2cloud-remote-2. Campaign 003 runtime evidence is pinned in [its checkpoint](agent-native/CAMPAIGN-003.md). Inherit 304 inventoried runtime files, 82 registered methods, 37 files with reviewed relationships, 99 reviewed edges, 12 controlled obligations, 36 methods beyond source/schema-only (46 remaining), 64 historical journey locators and 825/825 focused, 1,054/1,054 full checks as historical results, not fresh execution.

This request **supersedes Campaign 003's absolute production freeze only for the minimum changes necessary to enable legitimate operational accessibility**, associated client/bridge contracts, version metadata, tests and documentation. It does not authorize unrelated production changes. Keep the frozen reference intact for comparison. First establish a distinct unreleased candidate version (proposed product 1.0.10, Chrome 3.35.10; verify no collision and consistency with existing version conventions; version Python/protocol according to actual compatibility changes). Set version identity before implementation and exercise normal build/package/upgrade paths with it. Do not label the candidate released. Retain exact source/build/version provenance and mark historical, repaired, unreleased and released records accurately.

No publication workflow invocation, workflow modification, GitHub release, tag, Main merge, force-push or deployment. Verify triggers before pushing. Ordinary branch CI only. No paid TinyFish calls or new metered infrastructure; no live provider mutations, new resources, account credentials or policy circumvention. Installed trials only in already authorized disposable environments; stop at managed browser restrictions. No customer profiles. No secrets in logs/evidence. Preserve ordinary customer consent and security boundaries. If a change exceeds the narrowly authorized scope, document and defer it.

## 1. Primary objective — P0

**The existing Python laboratory does not provide general access to the entire trusted API. Eliminate every unnecessary restriction on legitimate programmatic access.**

The architecture must provide three distinct capabilities for every applicable supported operation:

| Level | Requirement |
|---|---|
| Readable | Discover its contract, owner, dependencies, invariants, authorization, prerequisites and limitations. |
| Observable | Inspect its actual state, operation lifecycle, results, side effects and independent evidence. |
| Executable | Invoke the supported operation through an established, authorized programmatic entry point. |

Aim for 100% accounted-for operations and 100% accessibility of safely eligible operations. Do not manufacture a numerical success target by excluding difficult methods. Explicitly distinguish directly callable, bridgeable, missing, native/browser-owned, human-consent-dependent, prohibited and blocked operations. One method can have distinct classifications by effect or input. Distinguish a call being supported from the actual effect being qualified.

General API access means a scoped external actor using the canonical dispatcher, not arbitrary code execution, internal function access, GUI impersonation, token extraction, unrestricted provider operations or wildcard grants. Never weaken security or change customer behavior to improve a coverage number.

## 2. Reference implementation and governing rule

**The existing Python upload/download laboratory is the foremost architectural reference.** Study the current lab's working upload-only, download-only, roundtrip, independent bytes/readback, resource evidence, error handling and session boundaries before designing a bridge. Reuse these strengths.

Read the [historical Python client](../11.25.2026/live-python-lab/streaming-reference/clients/python/README.md), the relevant historical quick/live and streaming implementations under `11.25.2026/live-python-lab/`, and current Python package/native relay, dispatcher, typed contract and [execution-surface map](agent-native/ACCESS.md). Trace actual current file owners rather than relying on historical names. Preserve original reference files. Determine which historical operations or patterns remain available, were narrowed, or are genuinely missing. Historical capability is not proof of current access.

Also inherit [Campaign 003](CODEX_AGENT_NATIVE_CAMPAIGN_003.md), [checkpoint](agent-native/CAMPAIGN-003.md), [entry point](agent-native/README.md), [continuation](agent-native/continuation.json), [physical lab](agent-native/LAB.md), [API command reference](../docs/api/API-COMMAND-REFERENCE.md) and [remote contract](../right2cloud-module/API_CONTRACT.md). Use [provider-neutral instruction format](../tinyfish/format/) and [Narrow pilot](../tinyfish/instructions/001-narrow-parity/) as research references, not shipping dependencies.

**Repair, extend and compose. Do not reinvent.** Python is an authorized client of the canonical engine; it must not implement a parallel product, provider auth, transfer engine, menu resolver, persistence layer or validation policy. Reuse actual runtime entry points, original grants, source/target ownership and independent outcome oracles. No new transport/server/daemon, general-purpose instruction interpreter, separate indexing system or provider driver unless proven indispensable and separately approved.

## 3. Establish the denominator and preflight

Verify ancestry, clean isolated worktree, actual registry/API version, Python package, native-message/relay protocol, supported profiles, normal build and release triggers. Establish baseline regression/transfer commands, version/package identity, existing security tests and installation status. Use existing query, inventory and exact Git search; no repeated full repository archaeology.

Derive the complete 82-method inventory from the actual registry, then inventory supported customer operations independently of methods, including any GUI-only actions or non-API surfaces. Keep the inherited denominator fixed for comparisons; record additions/removals separately. Never equate exports, registry presence, schema-only inspection or synthetic execution with installed external access.

For every method/operation record: canonical name and source owner; version/schema; entry point and callers; GUI/customer operation; actor/grants/target scope; consent; dependencies and state owner; read/write effects; response sensitivity; current external access; eligibility and reason; executable example or exact blocker; independent observable evidence and existing tests. Mark read-only, effectful, external/irreversible and native/consent boundaries. Derive views from canonical records; no duplicated fact forests.

## 4. Extend the existing Python bridge — priority before broad mapping

Inspect the current native messaging/private relay and Python lab implementation. Identify actual actor identity, pairing, grants, expiry, budgets, message-size limits, replay/idempotency semantics and dispatch/response paths. Design the smallest safe extension to expose the trusted API through that existing path.

Target conceptual client experience (names illustrative; use established naming/compatibility conventions):

```python
with approved_paired_client() as rd:
    methods = rd.describe()  # authorized capability/schema discovery
    config = rd.invoke("getConfiguration", {})
    ack = rd.invoke("inspectNativeACK", {})
    result = rd.invoke(method, params)
```

Provide a documented generic method invocation mechanism rather than 82 bespoke implementations. Reuse the actual dispatcher and canonical schemas; no dispatch to arbitrary function names or dynamic imports. Restrict dispatch to explicitly approved methods/actors and parameters. Discovery must not expose private configuration, provider identities, tokens, browsing data or forbidden response fields to unapproved actors. A method name/schema can be documented statically without granting execution.

Maintain per-method/effect grants, resolved target authorization and response authorization; no new broad default grants. Enforce pairing, session expiry, revocation, budgets, input/output bounds and confirmation at the real boundary. Preserve idempotency, uncertain-write reconciliation, cancellation semantics and truthful errors. Distinguish denied, unsupported, blocked, failed and uncertain outcomes; never automatically replay uncertain writes. Do not use a GUI actor as a workaround. Where the installed product legitimately requires user approval, return a bounded request for the existing consent flow, never simulate consent.

Qualify one read-only vertical slice first (discovery, configuration or native ACK through actual Python transport to canonical dispatcher). Then qualify one safe state-changing slice using disposable synthetic/local fixtures: before-state, authorized script invocation, independent durable readback, rejected stale/denied mutation with no effects, replay and cleanup. Expand method coverage by shared authority/dependency families only after these gates pass. Preserve current transfer commands and behavior; exercise backward compatibility or document explicit versioned incompatibility.

A development-harness direct import is useful but not a replacement for external Python bridge access. Do not report installed qualification without actual installed execution. If installed Chrome is blocked, implement/test the real relay/dispatcher boundary in isolated controlled fixtures where possible and clearly mark remaining installed proofs BLOCKED.

## 5. Complete readable, observable and executable coverage

Prioritize existing callable methods; expose eligible missing operations through minimal canonical entry points only if justified by supported product behavior and security review. Never create functionality merely to make a table green.

Account for Simple/Narrow/Depth, menu projection and registration, screenshot rules/capture, configuration, portable manifest preview/bind/provision/apply/undo (provisioning only simulated in this campaign), provider/session management, History/search, Downloads, Queue, transfer/readback, notifications/ACK, preferences/appearance, recovery and reconciliation, diagnostics. Treat Chrome-native menus, commands, active tab, capture and consent as distinct browser or human boundaries. Programmatic configuration and inspection do not prove physical interaction. Preserve Local availability, deterministic screenshot routing, no unauthorized fallback, native first-save continuity and all existing persistence/authorization invariants.

For each eligible operation:
- Document the callable contract and example.
- Invoke from Python over the admitted bridge or report the exact unsupported capability.
- Verify meaningful output, state and effects against an independent oracle; do not count dispatch envelope alone.
- Test authorization failures and absence of forbidden side effects, with shared fixtures where justified.
- Reuse existing probes and durable receipts; record controlled versus installed/native/live evidence distinctly.

Complete 100% runtime inventory classification, applicable structural mapping (imports, exports, callers, events, state owners and dynamic edges), registry mapping and customer-operation ledger. Use static extraction for routine edges and inspect genuinely ambiguous edges; identify unknowns explicitly. Do not imply exhaustive runtime causal proof. Accessibility takes precedence over further graph refinement.

## 6. Proof and security qualification

Reuse Campaign 003's binding of claim, artifact, fixture, attempt, observation and oracle. Test wrong version, unknown method, malformed input, absent/expired/revoked pairing or grant, wrong actor or resolved target, authorization revoked during execution, response data isolation, out-of-budget or oversized requests, duplicate/replayed writes, concurrent/stale revisions, transport interruption, uncertain outcomes and cleanup. Assert denied cases have zero prohibited effects and no secret leakage; no mock may supply the very effect being claimed.

Use existing upload/download laboratory as the reference for independent bytes, exact identity, durable readback, operation receipt, resource accounting and repeatability. Fresh controlled executions must be separately identified from inherited results. Preserve negative cases and unexpected failures. Rerun existing focused/full regression checks, Python tests, bridge protocol/security tests, API doc check and normal builds. Do not weaken or skip tests to meet the target. If counts change, report original test identities and additional tests separately; distinguish legitimate additions from regressions.

Compare original and candidate shipping trees, exact package members and hashes, dependencies, permissions, build inputs and version fields. Unlike Campaign 003, intended changes are expected; account for every difference and reject unrelated ones. Measure attributable shipping size, CPU/RAM, latency and security implications; no unbounded listener, polling or startup overhead. Keep the established UX and normal save/login paths intact.

## 7. Prove that the new accessibility is useful

After the bridge gates pass, select the existing four-bucket Narrow customer journey as the first demonstration. Start offline with approved fixtures; no live provider access. Use the same scenario definitions across Python, trusted API and GUI when admitted. The historical manual manifest contains 20 Narrow routes, five per bucket, with unique fixtures and independently checked target/bytes. Do not claim live proof from a synthetic provider.

Demonstrate an efficient deterministic script that discovers methods, reads configuration, stages/validates a permitted manifest or configuration, applies it through the canonical engine, inspects projected menus and durable state, verifies exact outcome and repeats/reconciles as supported. Use bounded seeded permutations on disposable state; no arbitrary large load on real accounts. Compare method calls, runtime, evidence and actual limitations. If native GUI is authorized and available, run the existing installed Shelf and first Simple save baseline before native Narrow replay. Otherwise mark it BLOCKED and continue offline. No new paid agent calls.

The purpose is to show that Codex can define experiments, delegate repeated operations to scripts and investigate exceptions, rather than spend reasoning on rediscovering each operation. Do not claim computational savings without actual measurements; no new benchmark framework needed.

## 8. Acceptance gates and delivery

| Gate | Required result |
|---|---|
| Readability | 100% of actual registered methods and inventoried supported customer operations accounted for, with contracts and limitations |
| Observability | 100% assessed; supported independent state/effect readback implemented or exact blockers documented |
| Execution | 100% of safely eligible methods exposed through the real authorized Python bridge; report achieved numerator/denominator and remaining gaps without relabeling |
| Security | Existing authorization, scope, consent, privacy and failure invariants preserved; positive and negative proofs |
| Structural mapping | 100% classified runtime inventory and applicable source relationships accounted for, unknowns identified |
| Compatibility | Existing transfer client, production behavior and all original regression checks preserved |
| Parity | At least one controlled multi-operation script with independently verified effects; installed/physical/live results separately classified |
| Preservation | Dedicated branch, unreleased version, complete diff accounting, no Main/release/workflow changes |

Each gate: PASS / PARTIAL / FAIL / BLOCKED / NOT_RUN, exact evidence and reason. A partially completed campaign remains useful; never claim 100% based on a schema or on omitting a hard case. If an operation is missing or blocked, record owner, dependency, actual reason and next smallest action.

Deliver:
1. Working branch and exact tested commit(s), version identities, build artifact location and Windows CMD build command.
2. Concise Python quickstart with discovery/invoke, scoped pairing, safe examples, error/consent handling and compatibility notes.
3. Canonical method/operation accessibility ledger and derived coverage view.
4. Security/authorization proof, actual invocation and independently verified results, transfer regressions, test logs and exact reproduction commands.
5. Architecture map delta, package diff and scope/cost/overhead accounting.
6. Campaign 004 checkpoint with PASS/PARTIAL/FAIL/BLOCKED/NOT_RUN, unresolved frontier, explicit blockers and concise next action.

Commit coherent milestones early and continue to the next eligible task within the execution envelope. Reserve time for validation, branch push and evidence. If constrained, prioritize a safe working generic bridge and accurate ledger over exhaustive static mapping or decorative reports. Push only the dedicated implementation branch; never merge or publish. Do not report successful pushes/builds/runs without verification.

**Goal: ReDown is readable, observable and executable by authorized scripts using one canonical engine. The working Python upload/download laboratory is the reference; broad trusted API access is P0; independently verified customer-journey parity is the proof.**
