# AGENTS.md — ReDown 1.0.9 traceability and laboratory crosswalk

Current assignment: [1.0.9 work order](laboratory/CODEX_1.0.9_TRACEABILITY.md). Work only on `codex/redown-1.0.9-traceability-and-lab-crosswalk` from `5e83a0f3b561517f292811bf9ca7b8c1ab32c329`. Inherited Graft-2 work order and evidence are protected contracts, not instructions to redo four repairs. N07/N08 are the first P0 repair gate after baseline; follow the controlling phased execution gates in the work order. No Main/source/-lab changes or automatic release. Read permanent vision, STI practice, research protocol and lab charter.

## Standing owner regression instruction — History artwork (2026-12-05)

For future Codex assignments involving or inheriting the Graft-2 History unavailable artwork, investigate any possible regression in `extension/history-preview-unavailable.mjs` and its integration with `extension/history-v2-cards.mjs` before declaring acceptance. This is a standing verification requirement, not a new independent implementation assignment or permission to modify protected systems. Review `laboratory/GRAFT-2-AESTHETIC.md` for the latest owner-approved behavior. Prove gallery open/close (including repeated and rapid cycles), disclosure collapse/reopen, scroll in both directions, viewport boundaries, image load/error and late callbacks, hidden tab, reduced motion, and teardown. History access-unavailable artwork has exactly TWO presentations: the existing plain black CSS frame or one of the existing provider motion assets. No static Cluddy, PNG, still SVG or alternative artwork fallback, even for reduced motion; reduced motion is black. Newly encountered slots stay black during scrolling; genuinely visible existing motion may retain identity. Hard cap three mounted motion elements (including loading elements) and one existing cancellable 250 ms settle timeout. Remove obsolete still-image machinery, references and exclusively used assets after dependency audit; do not remove unrelated mascot/notification artwork. See the approved artwork contract in the release work order. Verify no orphan image elements, listeners/timers, unbounded memory growth, duplicated reads or gallery preview regressions. Distinguish browser cache retention from leaks; profile CPU/RAM and low-disk behavior on physical Windows/Chrome and report unverified cases explicitly. Preserve auth, storage, queue, history receipts, right-click and provider logic; do not widen the work merely to change decoration. Carry this standing regression note forward when transplanting this feature or its instructions into later branches.


## Standing owner rule — notification opt-out

Automatic popup presentation must obey committed customer notification switches. Master OFF suppresses all automatic notification popups, including debug; disabled notice types cannot reappear through legacy/plain/debug fallback. Debug popup switch defaults ON when unset during current development, remains user-configurable and persistent, and does not disable diagnostic recording or inspection. Honor saved OFF immediately. Change the unset default to OFF only on explicit owner direction for customer release; preserve saved choices. Preserve truthful inline status and user-initiated required dialogs, not unsolicited fallback popups. See the P0 work order for exact acceptance matrix. Carry this rule forward when inheriting this release.

## Laboratory scope — 1.0.9

Owner authorizes repository-wide mapping, laboratory/customer journey/API crosswalk, existing controlled tests and cold-start diagnostic demonstration. Imported charter stays immutable. Full lab implementation, broad bridge expansion and live campaigns remain deferred. Current 1.0.9 work order controls; no historical branch assignments or blanket lab merge.

## Standing owner engineering principle — extend before rebuilding

**Don't rebuild what you can extend.** Trace the existing production machinery, API, programmatic interfaces, preference owners and lifecycle contracts first. Reuse or narrowly extend them when a demonstrated gap requires it. Do not create duplicate API methods/engines, controllers, persistence, listeners or state owners for an existing capability. A replacement requires concrete evidence that extension is unsuitable and explicit scope justification. Prioritize presentable, lightweight product behavior and measured reliability over decorative completeness.

## Permanent owner rule — maximum practical programmatic coverage

**Maximum practical programmatic coverage with minimum architectural expansion.**

As more and more work is done on ReDown, every part that can practically be made accessible to scripts or authorized agents should be opened up. We do not unnecessarily increase complexity, computational overhead, or the programmatic surface prone to errors; we consistently make existing entry points easier to discover, reach, and use from whichever supported direction a programmer, script, or agent needs to approach the machinery.

**We do not increase complexity or computational overhead. We simply increase accessibility.**

Treat this as a standing engineering requirement for every future Codex run, not a separate feature project. Make existing capabilities discoverable, callable where appropriate, observable and independently verifiable through the canonical production API, existing module exports, typed schemas and authorized script interfaces. Extend the existing owner or thin adapter only when a demonstrated in-scope gap requires it. Do not create a new endpoint, abstraction, listener, polling loop, service, state owner, cache, dependency or duplicate engine merely to increase the number of accessible entry points. Prefer direct reuse and static documentation; no extra background computation, telemetry, startup work, package weight or idle resource use solely for accessibility. A genuinely distinct necessary operation or transport boundary requires explicit rationale, preserved security, and measured overhead where relevant; no speculative expansion. Requested work still incurs its inherent execution cost. Access means authorized access, not bypassing consent, isolation, data minimization, browser constraints or provider scopes.

Preserve the distinction between semantic operations, observability, internal implementation/test seams and purely visual/browser-owned interactions. Expose a supported contract where meaningful; use existing browser-mediated or human-mediated handoffs where required. Do not turn every private function into public RPC. Do not silently break existing script consumers. If a useful entry point cannot safely be opened within current scope, record its exact owner, limitation and smallest proposed extension for later authorization. Each checkpoint should maintain or improve practical access without increasing unnecessary complexity or reducing verified reliability.

For every substantive Codex checkpoint, maintain a machine-readable operation/change map according to [PROGRAMMATIC_ACCESS_MAP.md](docs/engineering-vision/PROGRAMMATIC_ACCESS_MAP.md). Map the affected production owners, callers, supported entry points, schemas, access boundaries, evidence and gaps; verify the map against actual source and executed tests. Keep documentation and map tooling outside the shipped extension. Carry the permanent vision, this instruction and the map convention forward in future branches; do not widen the current assignment or activate the lab.

## Traceability and order

Preserve inherited decision IDs N01–N08, A01–A06, P01, S01–S02, T01–T04 and L01; assign stable IDs to new 1.0.9 decisions in its linked register or ledger. Record every substantive implementation change and test outcome in the destination ledger and reasons/thissucks.md, including source revision, rationale, protected contracts, exact tests/evidence, failures and blockers. Update progressively, never rewrite history. Preserve already repaired pagination and anchoring. Full lab implementation/qualification is DEFERRED; the 1.0.9 mapping, integration study and scoped diagnostic demonstration are active. Existing protected regression checks remain required where executable. No new lab runtime, separate preference store or duplicate API. Owner authorizes candidate version 1.0.9 / Chrome 3.35.9 in this assignment only; no public release.


## Next Codex checkpoint — N07: installed notification delivery across extension updates

Owner physical Windows report, December 5, 2026, runtime 9a5337d3: after reloading the extension, success notifications appeared inside the Shelf but not on an existing website with the Shelf closed. Owner subsequently confirmed a newly opened website DOES display the notification. This narrows the issue to a possible pre-existing-tab/content-script lifecycle or upgrade compatibility problem; stale or invalidated content-script context is a hypothesis, not a confirmed root cause. Refresh of the original tab has been suggested but not yet reported. Do not treat closed-Shelf delivery as universally broken or undo the working preference wiring.

See N07 in the inherited Graft-2 release work order and the active 1.0.9 work order. Preserve both ON and OFF semantics across supported surfaces and extension upgrades. No speculative runtime changes.

## Permanent STI and standardization rule

**Transparency, transparency, transparency. The enemy is wasting time and compute on rediscovery.** Read [STI practice](docs/engineering-vision/SPEED_OF_TRACING_TO_ISSUE.md) and [research protocol](docs/engineering-vision/STI_RESEARCH_PROTOCOL.md). Use established terminology, interoperable formats and established reproducible methods; prefer existing mechanisms and tooling over boilerplate. Maintain bidirectional traceability and measured lookup accuracy/cost. No extra runtime overhead merely for accessibility. Carry forward.

## Permanent behavioral transparency rule

Truth tables, logic/decision tables, routing tables and customer-facing rules are mandatory, tied to actual source, working API routes and independent verification. Keep a sibling conflict/error/regression register (including potentially resurfacing historical fixes). Distinguish intended, implemented and observed behavior; never make a patch or stale historical table authoritative over approved policy. Follow [verified behavioral tables](docs/engineering-vision/VERIFIED_BEHAVIORAL_TABLES.md). Maintain touched rows in every future run. Broad extraction is authorized for 1.0.9; unrelated repairs are not. Reuse existing formats and tooling, zero additional runtime machinery.

## Binding 1.0.9 STI-API and N08

[Rule-to-API and notification contract](laboratory/RULE_API_AND_NOTIFICATION_CONTRACT.md) is mandatory. Maintain a concise bidirectional Rule-to-API reference with verified applicability, canonical schemas, source, tests and evidence for cold/warm agents. N08 is active scoped P0: repair confirmed notification delivery/settings issues, including debug/native paths, using the existing preference owner and common admission semantics; consolidate logical contracts, not duplicate API or presenters. Preserve transfer and debug diagnostic recording, saved choices and security. No new runtime overhead solely for traceability. Report physical acceptance separately.

## Permanent version provenance and transfer API audit

Every feature/rule/API method/route must have current applicability, introduced/last substantively implemented/last contract change/last verified product version and exact Git provenance, where verifiable. Keep protocol versions independent; document unknowns, never guess. Required upload/download API and Python crosswalk, independently verify actual routes and gaps. See [versioned feature, API and transfer provenance](docs/engineering-vision/VERSIONED_FEATURE_API_PROVENANCE.md). Maintain touched records in every future run. No runtime expansion solely for version metadata.

## Permanent dual-version chronology rule

Preserve original labels alongside a separately assigned normalized reference version (NRV) based on verified chronological lineage. Follow [Versioning system](docs/engineering-vision/VERSIONING_SYSTEM.md). Actual product, Chrome and API protocol identities remain distinct. Establish and validate the historical crosswalk during 1.0.9; maintain it in future runs. No guessed assignments or silent historical renumbering.

## Controlling owner rule — isolated notification signals

Existing events and intended routes remain the triggers. Settings control presentation only: wanted and eligible -> show; otherwise suppress. No change to Worker, provider, transfer, receipt, Queue/History/Downloads, diagnostics or recovery semantics due to any notification switch. Prefer direct reuse and simplification, not more machinery. Verify paired ON/OFF operation equivalence and actual visible delivery. See [N08 contract](laboratory/RULE_API_AND_NOTIFICATION_CONTRACT.md). Follow phased gates and canonical reference location 1.0.9/RULE-API-REFERENCE.md when created.
