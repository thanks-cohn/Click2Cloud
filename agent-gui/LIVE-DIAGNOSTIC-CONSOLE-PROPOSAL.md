# Agent GUI proposal — live diagnostic console for ReDown-Mini

**Status:** Design contract; implementation authority is in [CODEX-REQUEST.md](CODEX-REQUEST.md) when submitted by the owner.
**Date:** 2026-12-13
**Target:** ReDown-Mini and its Python research laboratory; future original ReDown adoption only by separate authorization.
**Updated execution baseline:** [autonomous-research / kit 0.1.13](https://github.com/thanks-cohn/Click2Cloud/tree/363198bb0f39fbf7c831a8b8aa6696c6180c536a); its [runbook](../laboratory/agent-native/campaign13/README.md) still documents manual recording and exports.
**Reference:** [Mini 0.1.11 / Research Kit 0.1.12 runbook](../laboratory/agent-native/campaign13/README.md) ([pinned reference](https://github.com/thanks-cohn/Click2Cloud/blob/c716c16894e772b49da7515b75ee9756c68c3797/laboratory/agent-native/campaign13/README.md)).

## 1. Objective

Make ReDown's internal behavior continuously observable to humans, Python and Codex through the existing Debug Mode. Combine the existing Recording Sessions controls, live readings, a constrained diagnostic command prompt and quick export into one self-describing, floating console. Preserve the Settings route. Enable repeatable campaigns that correlate internal evidence with Python's independent physical and external observations, then inform subsequent experiments. Mini means minimal machinery, not reduced observability.

At the reference checkpoint the runbook requires the user to start and stop recording and export the recorder JSON manually; Python separately exports its report and can reconcile the two. This is the documented baseline, not proof that every later implementation lacks automation. Audit the exact target revision before implementing; reuse any existing automation.

## 2. Interface and expressions

Debug Mode off: no floating console and no new live subscription. Retain existing recorder consent and retention behavior; explicitly communicate recording state if Debug Mode is disabled during a session. Do not silently discard evidence or start persistent recording.

Debug Mode on: keep the floating console hidden by default. At the very bottom of Settings, expose a native, keyboard-accessible, agent-discoverable **Show Diagnostic Console Pop-Out** button. Activation sequence: open Settings, scroll to the bottom, enable Debug Mode if needed, click Show Diagnostic Console Pop-Out, and immediately see the miniature card with actual live readings. While visible the Settings control becomes **Hide Diagnostic Console Pop-Out**. The card persists across extension pages until explicitly hidden or Debug Mode is disabled; hiding never stops persistent recording. A newly shown card defaults to miniature. Preserve its expression during in-window navigation. Render inside the extension Shelf/window only, never injected into third-party pages. Use existing visuals; do not disturb surrounding layout. Debug Mode, pop-out visibility and persistent recording are three independent states.

| Expression | Required contents and behavior |
| --- | --- |
| Miniature (default) | Diagnostic Console heading, latest actual live reading, live/paused/unavailable indicator, recorder status, event count, warning/gap indicator, Expand Console, and quick Export Diagnostic Recording where a session exists. |
| Expanded | All contents and functions of the existing Recording Sessions card (session selection, start/stop, export and any other existing controls); scrollable live console immediately underneath, command prompt, filters and explicit size controls. |
| Full height | Expanded console occupies the entire available extension viewport height; no browser chrome or host web page takeover. Retain all controls, provide maximum scrollable console space and keep the prompt accessible. |

Minimize, expand, maximize, restore, navigate and close/reopen the Shelf without inadvertently starting/stopping sessions or losing committed records. Full height must restore to expanded; Minimize Console returns directly to miniature. Only follow the live tail when enabled; inspecting older entries must not be disrupted by new events. Never show fabricated green readings: distinguish idle, live, paused, unavailable, stale, dropped and error conditions. Prevent overlap with critical controls, clipping, keyboard traps and duplicate focus targets; qualify small windows and scaling. Provide keyboard operation and readable contrast across supported themes.

## 3. Agent-readable GUI contract

Every visible button names both its action and target, not just an ambiguous verb or icon. Use native buttons, matching accessible names and stable machine identifiers independent of styling, position or resolution. Icons may supplement text, not replace it. Proposed IDs below are a contract to qualify, not claims about current source. If existing IDs are already stable, preserve compatibility through documented mappings rather than needlessly replacing them.

| Exact visible label | Proposed stable identifier |
| --- | --- |
| Show Diagnostic Console Pop-Out | diagnostics.console.show |
| Hide Diagnostic Console Pop-Out | diagnostics.console.hide |
| Expand Console | diagnostics.console.expand |
| Minimize Console | diagnostics.console.minimize |
| Expand Console to Full Height | diagnostics.console.maximize |
| Restore Console Size | diagnostics.console.restore |
| Start Diagnostic Recording | diagnostics.recording.start |
| Stop Diagnostic Recording | diagnostics.recording.stop |
| Export Diagnostic Recording | diagnostics.recording.export |
| Export Diagnostic Snapshot | diagnostics.snapshot.export |
| Pause Live Readings | diagnostics.stream.pause |
| Resume Live Readings | diagnostics.stream.resume |
| Clear Console View | diagnostics.console.clear |
| Run Diagnostic Command | diagnostics.command.run |

Use a named Diagnostic Console region, Recording Sessions region, Live Diagnostic Readings log and Diagnostic Command prompt. Expose selected session, disabled state and reasons, active recording state, and completion/error status semantically. Where both Settings and the floating panel are mounted, scope locators to their respective regions and ensure unique DOM IDs; preserve logical action IDs and identical behavior. Pause Live Readings pauses the presentation only; Clear Console View never deletes retained recordings. Start/Stop affect persistent recording only.

## 4. One diagnostic authority

Inventory and extend the existing recorder, diagnostic APIs, event schema, storage and export paths first. Settings remains a supported fallback. Floating panel and Python access the same canonical observation and recording authority; no second recorder, divergent state store or redundant instrumentation stack.

Distinguish live observation (bounded transient stream) from explicitly consented persistent recording. Capture real timestamped events, decisions, state transitions, routes, lifecycle, errors, recovery, verification, warnings and relevant operation outcomes. Include schema/build identity, event sequence, source/context, session/run and operation identifiers where supported, correlation keys and coverage/gap indicators. Distinguish provider acknowledgement, internal success claims and independently verified effects. Report unknowns honestly.

Use bounded buffering, incremental delivery, batching/backpressure as needed, cursor/reconnect and gap signaling across MV3 service-worker suspension and UI reload. No artificial keepalive, continuous debugger attachment or unbounded console history. Persist only through the authorized recorder. Document exact capture boundaries, overhead and any observed timing effects. At the reference checkpoint, detail is reduced after 16,000 events and a session is limited to 20,000; detect and report truncation, and retain explicit session rotation/consent policy rather than silently relaxing limits.

## 5. Console prompt

An optional narrow, typed, allowlisted diagnostic interpreter, not a shell or JavaScript evaluator. Suggested commands: status, providers, queue, trace <operation-id>, errors, health, coverage, export, help. Support only source-backed commands; unsupported data must be reported as unavailable, not invented. Read-only inspection by default; export is an explicit bounded local action. Recording controls stay explicit. Validate input, report usage and errors, and expose a structured result alongside the human-readable view. No arbitrary code execution, OS commands, provider mutation, account access, public listener, external RPC or unapproved native host.

Redact secrets, authorization headers, signed URLs, tokens, cookies and private content before presenting or exporting. Minimize personal filenames/paths; use existing explicitly authorized targeted private export for evidence requiring identifiers. No automatic upload or connector calls. Respect existing sender, permission, profile, retention and consent boundaries.

## 6. Python and Codex workflow

Phase A: qualify Python operation of the existing Settings controls first, including enabling Debug Mode and start/stop/export only under explicit owner-authorized campaign recording consent. Preserve user control and previous preferences. Confirm readiness and successful recorder/export receipts, not merely button clicks. Use native accessibility and supported physical GUI routes; report unavailable access and use manual fallback instead of bypassing browser/OS restrictions.

Phase B: add the floating expressions as another view of the same authority, and teach Python both region-scoped routes. If one route fails, use the verified fallback and log the reason. Do not require the console to remain open to record.

Phase C: expose structured, bounded, authorized live observation through existing safe interfaces where supported. Prefer machine-readable events/cursors rather than screen-scraping the terminal. Physical GUI validation remains independent. Any new local bridge/transport or permission requiring additional authorization is a separate decision, not authorized by this proposal.

For each campaign: establish exact extension and kit identity, consent and scope; start/confirm recording; execute controlled workload; observe events and record physical evidence; settle pending work; stop or snapshot per policy; obtain both exports; validate and reconcile; identify discrepancies, missing coverage and candidate follow-up experiments; retain exact evidence and reusable regressions. Use common run/operation identifiers or explicitly qualified correlation; do not infer causality from timestamps alone. An adaptive follow-up must stay within preauthorized action, time, storage, network and provider-effect budgets. Never retry uncertain writes without reconciliation; abort safely on gaps, focus loss or unverified state when applicable.

Register instruments in the existing canonical Script_belongs_here catalog/index and link them to Current Version, schemas, knowledge, issue and coverage records. Version documentation and actual evidence as acquired. Preserve historical evidence and supported invocations. No second research registry.

## 7. Qualification and acceptance

- Debug off preserves normal UX and behavior; no new live capture without authorized Debug Mode/consent.
- Debug on alone does not show the pop-out. At the bottom of Settings, Show Diagnostic Console Pop-Out opens it in miniature; Hide Diagnostic Console Pop-Out hides it without stopping recording. Real readings update; status accurately reflects recording and gaps.
- All three expressions, exact action-target labels and semantic locators work across navigation, keyboard, themes, scale and constrained viewports.
- Expanded and full-height modes expose all existing Recording Sessions functions; Settings remains usable and synchronized.
- Start/stop, live pause/resume, clear-view and export are tested independently; size changes do not alter recorder state or drop committed evidence.
- Quick export works without navigating away or stopping a session, using a consistent snapshot of retained data; explicit errors for unavailable or partial data.
- Stream/order/reconnect, rollover, worker suspension, missing/dropped events, concurrent exports, invalid commands, denied sender and privacy redaction have positive and negative tests.
- Run Python through both interfaces and demonstrate paired JSON acquisition and reconciliation with independent physical/file evidence; distinguish actual installed browser tests from synthetic fixtures and blocked platform paths.
- Measure CPU, memory, event throughput, latency and save correctness with Debug Mode off/on and miniature/full-height; report overhead and regressions, never claim zero overhead without evidence.
- No new provider behavior, production permissions, original ReDown edits, identity changes, release, deployment or unrelated aesthetic modifications. Scope to a future separately authorized Mini campaign. Keep code changes minimal and preserve existing proven behavior.

## 8. Deliverables

Audited baseline and exact implementation pin; UI and diagnostic contract; versioned event/export schema and compatibility mapping; Python automation and fallback route; reproducible tests, negative controls, evidence and explicit limitations; concise human/agent runbook and canonical instrument registration. An implementation campaign must report actual coverage and unresolved issues rather than declaring complete observability solely because the console exists.

**Principle:** The console is another window into existing machinery, not a competing system. Human readability, agent discoverability and independently verified evidence reinforce one another.
