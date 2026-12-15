# Consolidated architectural and Codex cross-audit — communication-only revision

**Date:** 2026-12-15  
**Status:** Current design audit; not an execution instruction, runtime acceptance report or new release gate.  
**Previously reviewed:** [Standalone Draft 1.10](https://github.com/thanks-cohn/Click2Cloud/blob/88e0eab9ea9570cbdb48708488a2b751378c1a20/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md), [revised next Codex proposal](https://github.com/thanks-cohn/Click2Cloud/blob/359dcca50621581dcd53ed1d8885f5a831b171ed/laboratory/agent-native/PRESENTATION-AUTOMATION-CARTOGRAPHY-PROPOSAL.md), [untouchable.md](../../untouchable.md), existing branch authority and previously inspected source seams.  
**Current disposition (2026-12-15, owner-approved activation revision):** Ready to submit the branch to Codex. The replacement root AGENTS.md is present; §13 records the final authority and source checks. The runtime, actual dependency classification, coverage and live OneDrive verification are not certified. Legacy dependency repair remains out of scope. Sections 1–11 retain historical audit context; §12 supersedes their prior activation-blocker statements and records the latest CI and visual-handoff findings.

## 1. Scope, archive and evidence

The owner requested removal of interactive notification components from the current planning branch after preserving the complete original proposals. The [original archive](../../presentation-API-original-proposal/README.md) contains exact copies of the three pre-revision documents at f784b150cedc94b7ec2a9ac7ebceb3297fa24d4e, with matching Git blob hashes. Historical findings and removed requirements remain there; they are not current campaign authority. Relative links in the frozen copies retain original bytes; the index provides pinned original paths.

Current documents were reconciled by removing the interactive component, example schema fields, action-reference dependency, command-interface research and demonstration requirements, and obsolete section references. Existing functional controls, original command paths, security/consent and recovery remain untouched. Normal notification dismissal, Notifications Settings controls and independently scoped Research Kit Recover & Reset remain required as before. This is a documentation audit, using targeted source observations from earlier inspection of the unchanged runtime, not an exhaustive source review or executed test campaign.

## 2. Canonical design and campaign scope

One authoritative semantic decision map and registry; one shared Presentation API, visibility/preference contract, lifecycle and delivery policy; Static and Dynamic are definition/variant properties under stable notification identities, not separate systems. Existing predetermined presentations are Static by default, with actual classification subject to inventory. No forced migration or aesthetic overhaul. Admit only demonstrated-independent paths; protected paths are cataloged but continue unchanged outside the new delivery gates. Eligible new definitions may be either mode, for any actual notification event.

For header-led compositions: actual event → position-independent primary header → secondary text → PNG → per-component styling/motion → validation/render. Both selection edges independently permit direct references or reusable pools; a shared default artwork pool is inherited by the secondary entry. No direct header-to-PNG link or reverse dependency. Existing surfaces without these slots remain valid. Hard exceptions win over aesthetic requirements, direct links, weights and fallbacks; mandatory event facts, current visibility and protected recovery remain independent constraints. No new app commands are invoked by a presentation definition.

The next campaign requires a working unified API, existing default parity, a bounded Static/Dynamic interchangeability demonstration with direct/pool routing and a hard pairing exception, inventory, shared two-context Settings and dependency guards. Advanced compound authoring, full motion orchestration, live Ani-Lab integration and statistical learning remain staged. Retain the existing isolated Research Kit Recover & Reset, four focused provider campaigns, and single aggregate 40-minute testing allowance. No extra live authorization or separate qualification gate.

## 3. Targeted source observations (unchanged runtime)

| Source at reviewed baseline | Observation and limitation |
| --- | --- |
| redown-mini/src/notifications.mjs, blob 5ecb7a60f86ac7b1a55044a760660e6e111e3fa6 | 45 explicit rule calls plus terminal null suppression; first-match decision and presenter timer/gesture/deduplication logic. Not a complete communication inventory or implemented context preference system. |
| redown-mini/src/worker.mjs, blob 04db7f8764fe0f5f3e0e7fb6bd93f64af871fad1, lines 46–58 | Worker badge/title presenter and best-effort redown-outcome message. Notification feedback is invoked before messaging; full call graph and exception/stall behavior need P0 verification. No claim of a demonstrated operational failure from this snippet. |
| redown-mini/src/shelf.mjs, blob 78b44dca77e295e8eedd9fd1050064a7d64451bf, lines 12–21, 503 | Existing notice rendering and local/runtime event consumers. Preserve intentional distinct channels; neither these anchors nor the worker alone establish an existing floating Shelf-free popup. |
| redown-mini/src/menu-preferences.mjs, blob bb43cd0c30ffd9fc36750d225f1f5bba071562be | Recognizes portable visual settings; validator/default comparisons do not establish actual active delivery behavior. Trace consumers and migration before defining effective defaults. |
| redown-mini/src/worker.mjs, lines 238–245; redown-mini/src/api.mjs, blob d52be6b3f3bf315a1e7a7f52f46e64083a1a5714, lines 99–110 | Existing ordinary runtime request sender checks and typed request validation. Preserve unchanged; notification delivery conveys no command authority. |
| root AGENTS.md, blob a1d8d4d37f47adf7a33a38e75aa83607479bec70 | Still directs the completed OneDrive campaign. Explicit next-campaign activation remains outstanding. |

## 4. Consolidated foreseeable collisions and dispositions

The entries below are design/implementation risks, not claims that all are observed runtime bugs. Design mitigations are recorded in the revised proposals; actual behavior remains to be verified.

| ID | Risk | Severity | Mitigation or required verification |
| --- | --- | --- | --- |
| R-01 | Notification failure, delay, acknowledgement or disabled rendering stalls or changes a save | Critical | Discover legacy coupling, document in untouchable.md and bypass without repair. Require nonblocking observation and fault isolation for admitted paths; preserve functional completion and records. |
| R-02 | Semantic IF/ELSE map and creative selection compete; muted first-match falls through | Critical | Decide semantic ID once, then gate and compose; no fallthrough or reclassification. |
| R-03 | Static/Dynamic split creates duplicate registry, preferences, scheduler or Settings rows | High | Mode is a definition/variant property; one canonical API and stored identity. |
| R-04 | Direct link, REQUIRE, weight, force, fallback, rollback or cached result overrides an exclusion | High | Union all applicable hard exclusions; reject incompatible compositions, keep factual state and independent recovery. No override by chance or preference. |
| R-05 | A PNG selects text or a header directly selects PNG | High | Mandatory acyclic header→secondary→artwork contract for header-led compositions; symmetric prohibitions do not reverse dependencies. |
| R-06 | Unsatisfiable artwork forces a fixed text relationship to be rewritten | High | Only explicitly configured bounded pre-render retries of genuinely random choices; otherwise declared eligible alternative or validated fallback. |
| R-07 | Competing rules choose different routes or a missing value triggers ELSE/NOT incorrectly | High | First match within a chain; explicit unique routing priority, accumulated exclusions; unresolved is distinct from absent/false, cannot silently select ELSE. |
| R-08 | Empty pool, zero/invalid weights, overlapping pools or anti-repeat rules distort behavior | Medium | Filter eligible candidates first; validate weights, deduplicate within pools, document overlapping route mass, relax only soft anti-repeat, report empty pools. |
| R-09 | Filename duplication, replacement, tag edits or rename invalidate exclusions | High | Stable asset IDs, exact scoped filename resolution, catalog validation and atomic revisions. No silent drop/broadening of rules. |
| R-10 | Text/PNG loading, unbounded retries, combination enumeration or animation stalls runtime | High | Cache relevant text within measured budgets; select metadata first and decode only chosen artwork; bounded search, resource caps and separate consumer context. |
| R-11 | Late async decode, stale snapshot, rollback or timer replaces current notice after mute/dismissal | High | Atomic approved snapshots, current gate/exception check at commit, cancel stale work; do not replay when enabled. |
| R-12 | Multiple windows, opening/closing Shelf, unknown context or intentionally separate channels create duplicates | High | Resolve context by actual target, preserve verified lifecycle and intentional delivery channels, deduplicate per channel. Unknown context must not be guessed. |
| R-13 | A fallback notification appears while OFF or unsupported | High | Current delivery gates apply to all fallbacks; suppress automatic notice when muted/unavailable. Independent mandatory status remains accessible. |
| R-14 | Master/group changes overwrite child preferences or old visual flags conflict | High | Stored/effective distinction, one migration and revision model; audit actual defaults and import/restore ownership. |
| R-15 | Disabling optional notifications hides essential status, recovery, security or evidence | Critical | Ordinary recovery advice remains configurable with existing defaults if independent required access is preserved. Sole necessary recovery path is protected and bypassed; no repair or force. |
| R-16 | GUI, console, import/reset or force bypasses guard or falsely reports persisted state | Critical | One API, guarded preflight, committed readback and revision validation; force override deferred, protected entries never mutable this run. |
| R-17 | Existing visual text, anchors, timing or visibility are consumed by physical automation | High | Source-backed crosswalk, preserve text/timing/geometry and existing anchors, bypass affected paths and shared seams without migration. Verify existing automation during final four-provider runs; arbitrary external dependencies remain unknowable. |
| R-18 | Styling/motion overlaps essential text, obscures controls or breaks reduced motion/accessibility | High | Independent slot geometry, bounded lifecycle, safe layout and accessibility checks; preserve existing functional controls. |
| R-19 | Imported config introduces executable code, arbitrary URLs or functional commands | Critical | Declarative allowlisted properties only; retain existing authorization boundaries; no command-capable notification components in current scope. |
| R-20 | Old archived request is treated as active or removed fields remain in examples | High | Archive explicitly non-authoritative; current references use revised sections and examples; reject unsupported schema fields. |
| R-21 | Broad control protection accidentally prohibits existing Settings switches or Research Kit reset | High | Explicit narrow exceptions in Codex §§5.2, 8, 9, 10; preserve unrelated controls and command paths. |
| R-22 | Full creative authoring, regression expansion or research consumes finite test allowance | High | Bounded composition fixture inside existing variant demonstration; one 40-minute aggregate allowance, four focused family campaigns, no multiplication by every variant. If incomplete, disclose, do not claim verified. |
| R-23 | Existing predetermined presentation is changed or a genuinely dynamic historical entry mislabeled | High | Inventory actual behavior; Static default only for predetermined definitions; preserve shipping appearance, event identities and automation. |
| R-24 | Seed alone fails to reproduce selections or diagnostic data exposes private content | Medium | Include approved revision, resolver version, stable ordering and relevant repetition state; redact, bound trace and preserve evidence semantics. |
| R-25 | Future statistical refinement changes hard rules or facts | High | Only approved soft-weight/candidate refinement, no autonomous permission or rule weakening; staged, not required now. |
| R-26 | Stale root AGENTS directs wrong campaign | Critical activation blocker | Explicit owner-approved replacement/supersession before execution; leave unchanged during this audit. |

## 5. Corrections made during this re-audit

- Removed interactive notification components and associated schema branches, examples, source discovery and optional simulated action demonstrations from the current design and next request; preserved originals unchanged.
- Replaced the previous audit with this current-scope consolidated risk register. Historical audit remains accessible in the archive.
- Reconciled broad functional-control prohibition with the already-authorized Settings switch and Research Kit reset exceptions; these are not new notification actions.
- Clarified that bounded retry never rewrites a fixed/direct text relationship, unresolved branch conditions cannot silently become ELSE, and fallback cannot bypass current visibility.
- Clarified declarative composition assignments are selection/filtering operations only, not app commands.
- Reconciled companion references and section numbering. Current execution scope remains defined by the next Codex proposal, not by historical or future design text.

## 6. Proposed focused acceptance crosswalk (not executed)

| Concern | Expected evidence |
| --- | --- |
| Existing Static parity | Before/after same semantic IDs, original default text/appearance, durations, supported surfaces, settings, functional receipt/state and physical anchors. Protected paths remain unchanged. |
| Dynamic example | Same semantic ID and API; demonstrate all four direct/pool relationships using a small fixture, fixed direct target, metadata-based selected image loading and a hard pair exclusion. No full editor or shipping theme required. |
| Exception/fallback | Exact candidate and tag restrictions as applicable, contradictory requirement rejected, empty eligible set handled safely, fixed relationship unchanged, no forbidden fallback or muted delivery. |
| Context/settings | Admitted entries: current defaults, reversible open/closed controls, all four combinations, stored/effective state, master/group scope, no fallthrough, duplicates or replay. Protected entries: read-only reasons and refusal without side effects. |
| Failure isolation | Controlled discovery of legacy coupling; record and bypass if found. Admitted paths: P0 delay/throw/stall tests, asset/decode failure, lifecycle cancellation, independent operation completion, evidence and subsequent operation. |
| Automation | Actual dependency discovery and preservation of known dependent paths; no consumer migration or override. End-of-run provider automation verifies text/timing/anchors, polling and settlement; no false persisted success. |
| Four-provider campaign | Existing two-fixture, one-pass All workload per family; verify route count rather than assume symmetry; retain nominal 48 total only if actual plan supports it. No multiplication across every presentation mode. |
| Recover & Reset | Separate kit-only feature, existing checkpoint/restore ownership, no duplicate saves or false readiness, preserve independent review status and baseline compatibility. |
| Budget and publication | Single aggregate 40-minute testing allowance, controlled/live/owner evidence distinguished, preserve immutable baseline and honestly report blocked/untested work. |

## 7. Remaining open decisions and blockers

The complete runtime communication inventory, actual channel/context defaults, legacy setting migration, exact schema, source dependency graph, resource budgets, event provenance, renderer isolation, consumer guard coverage, physical automation compatibility and recovery independence remain unproven. Source audit and implementation should follow the existing work order once explicitly activated. Do not treat this document as an added gate or broaden its scope.

The architecture is coherent after the documented corrections and the latest protected-path admission boundary. No fundamental contradiction is identified in the revised documents. The limited source observations are not proof of a working Presentation API or absence of regressions. Activation remains blocked by the stale inherited root AGENTS.md until the owner explicitly supersedes it. No runtime code, protected Base V4, prior packages, permissions or existing functional controls were modified; no runtime, provider or physical automation tests were executed in this documentation audit.


## 8. Latest owner revision — discover, label, bypass; preserve reversible defaults

The latest Codex §1.1 and companion §2.2 supersede any prior interpretation that the campaign must fix all legacy notification dependencies or migrate automation to enable muting. The purpose is to establish whether notifications affect operations, classify the affected paths, and integrate the safe remainder. If there is actual coupling, preserve it unchanged during this run. The register is a pre-campaign template, not a completed dependency finding. Do not treat the 45 rules as 45 independently safe units.

| ID | Additional collision / foreseeable failure | Severity | Disposition |
| --- | --- | --- | --- |
| U-01 | A global renderer/presenter refactor changes a protected path even if its individual notification is excluded | Critical | Inventory ID × producer/consumer × channel/context and shared code, timing, event and CSS seams. Bypass the entire affected seam if safe separation is unproven; no repair. |
| U-02 | Dropping a protected first-match row causes a later generic rule to win or sends both old and new notices | High | Preserve exact existing match order/suppression; protected match follows original path; admitted path alone enters new delivery gates. No duplicate. |
| U-03 | Legacy notification await/ACK discovered and repaired despite owner instruction | Critical | Record dependency, source and consequence in untouchable.md; preserve original behavior. Only new admitted paths must be proven independent. |
| U-04 | Diagnostic stall hangs a live operation or writes to a real provider | Critical | Isolated bounded disposable harness, controlled fixtures, settlement/cleanup and no live writes for injection; mark blocked/unknown if unsafe. |
| U-05 | Important warnings, error messages or recovery advice are all unnecessarily locked | High | Severity or useful guidance is not coupling. Preserve current default and give admitted entries reversible switches if necessary information/recovery is independently available. |
| U-06 | Switching ON is treated as restoration of missed events or failed work | High | ON restores future eligible delivery only; no replay, retry or functional state changes. Sole essential access paths remain protected. |
| U-07 | Master OFF, import, restore, force or alternate theme changes a protected notification indirectly | Critical | Protected paths never pass through new gates. Expose baseline read-only state/reason. Scope bulk writes explicitly to admitted entries, disclose exclusions, verify revision and atomicity; do not overwrite protected settings. Defer force. |
| U-08 | Known automation consumer is rewritten to make a regression pass | High | Preserve existing observed properties and consumer code; record/bypass, not migrate. Compare existing observation behavior in final four provider campaigns. Revert affected presentation change if regression appears. |
| U-09 | Unknown/shared dependency is mistaken for proven safe or protects all unrelated paths | High | Distinguish confirmed/suspected/untested evidence and granular affected scope; positive admission evidence for safe paths. Unknown arbitrary external consumers are a limitation, not a reason to freeze everything. |
| U-10 | Untouchable register, runtime admission metadata and actual bypass disagree | High | Cross-check IDs/scopes, reasons, source anchors, bypass and test evidence; validate no protected mutation on any client. Empty register not proof; report denominators and unknowns. |
| U-11 | Final verification discovers coupling after integration and a release is nevertheless certified | Critical | Narrowly revert affected changes without altering user data, update register, recheck related paths; report exact unverified coverage and preserve baseline if budget prevents proof. |
| U-12 | Existing context defaults are guessed or ON forces unavailable channels | High | Derive actual effective defaults and preserve previous preferences; new supported optional surface OFF, unavailable context labeled accurately. Verify persistence and OFF→ON with future controlled events. |

### Current-scope acceptance interpretation

- Discover and classify all identified paths using source evidence and controlled diagnostics within the existing budget. Publish root untouchable.md and matching machine-readable admission metadata. No repair of legacy functional coupling, no migration of notification-dependent automation and no false universal independence claim.
- Integrate only demonstrated-independent paths with original semantic IDs, shared preference and composition contracts, reversible switches and unchanged default behavior. Protected paths remain original, visible in inventory as read-only with reasons. Ordinary warning/error/recovery-advice notifications are not automatically protected. Preserve sole mandatory recovery paths.
- Test new admitted paths and scoped refusals in isolated fixtures. Ensure group/master/restore changes cannot bypass protection. Preserve the existing bounded Static/Dynamic demonstration, independent Recover & Reset and four short provider campaigns.
- At the end of the four provider campaigns, compare existing automation text, timing, visual anchors, polling, state/receipt correlation and settlement to baseline evidence. Finite smoke runs establish only covered paths, not universal compatibility. If a regression appears, revert the affected presentation change and report it; do not alter dependent consumers.
- One aggregate 40-minute testing allowance remains. No additional preliminary qualification gate or extra campaign. If protection prevents safe extraction or coverage is incomplete, report partial results honestly.

**Disposition:** The earlier risk register remains applicable subject to this narrower admission policy. The new 12 risks are planning/implementation risks, not newly observed runtime bugs. The work order is ready for owner approval at the document level; actual dependency discovery and proof are the work of Codex. Root AGENTS.md is still inherited from OneDrive and must be explicitly superseded to activate the campaign. No runtime code or tests were changed/executed in this audit.


## 9. Owner priority — conservative scope and complete knowledge

Latest Codex §1.2 and companion Draft 1.8 clarify that protection of existing functionality takes priority over admission count. No minimum integration quota. Where material uncertainty remains, protect the affected scope; distinguish precautionary protection from confirmed coupling. A larger untouchable.md is acceptable. Document all actual work, including investigations, failures, abandoned approaches, protected behavior and the separate Research Kit work.

| ID | Additional foreseeable issue | Severity | Disposition |
| --- | --- | --- | --- |
| K-01 | Pressure to integrate a large percentage of notifications encourages unsafe classification | Critical | No quota; positive admission evidence; conservative protection and honest partial outcome. |
| K-02 | A small safe result is misrepresented as a failed campaign or a mock as a working successor | High | Separate research, independently working API/fixture, actual runtime admission and release verification; report each accurately. |
| K-03 | Documentation describes only successful changes, concealing failed experiments or uncertainty | High | Cumulative change/investigation ledger including attempts, rejected alternatives, reversions, tests, limitations and evidence. |
| K-04 | Documentation and runtime diverge or lose revision provenance | High | Source-anchored indexed knowledge, machine-readable crosswalks, exact package/source revisions and schema/API examples; reconcile at publication. |
| K-05 | Pursuit of total transparency prompts invasive instrumentation or unrelated functional changes | Critical | Document protected internals from existing source and evidence; no invasive modification solely to explain or test them. |
| K-06 | Documentation expands scope, exhausts the testing allowance or exposes private data | High | Maintain records alongside work; reuse existing knowledge, bound and redact traces, preserve the existing testing allowance; explicitly report unexamined paths. |

Acceptance requires a navigable knowledge index, complete record of work actually undertaken, source-to-contract/dependency mappings, matching admission metadata and untouchable.md, exact changes and rollback, reproducible tests/evidence and a coverage/uncertainty report. No invented completeness. These are documentation obligations, not a new functional refactor or testing campaign. Existing defaults, reversible switches for admitted paths, automation preservation, isolated Recover & Reset, four provider verification campaigns and the single 40-minute testing allowance are unchanged.

**Disposition:** Conservative protection and comprehensive documentation are mutually consistent. This reduces pressure to migrate unsafe paths while increasing the value of research even when admission coverage is small. The actual classified dependencies and runtime evidence remain pending; this is a planning audit only. No campaign activation or functional changes.


## 10. Execution-order audit — research before source changes

The Codex request now begins with a governing Stage A–I execution sequence (§0). Its existing numbered requirements remain as detailed specifications rather than separate work streams to repeat. Companion §8 follows the same sequence. The initial read-only investigation must produce the discoverable AS-IS semantic IF/THEN/ELSE map, communication inventory, current defaults and dependency crosswalk, followed by conservative classification and untouchable.md, before implementation edits or implementation-related permission requests.

| ID | Sequencing risk | Severity | Resolution |
| --- | --- | --- | --- |
| S-01 | Code extraction precedes understanding actual conditions or functional/automation dependencies | Critical | Stages A–C precede source changes; positive admission evidence, protect uncertain scope, record proposed change boundaries. |
| S-02 | Inventory, decision map, Settings registry and implementation are independently rebuilt | High | One maintained source-anchored map, identity set and crosswalk; retain AS-IS snapshot and derive later outputs from same evidence. |
| S-03 | Protected rows are moved into new execution solely to create a uniform map | Critical | Comprehensive descriptive catalog can include protected behavior; runtime retains existing protected paths and first-match semantics. |
| S-04 | GUI/composition built before shared API and guard causes duplicate state or rework | High | Shared API foundation first, then Static/Dynamic and Settings consumers. |
| S-05 | Test budget spent early or identical tests repeated by multiple sections | High | Shared ledger, reuse revision-matched evidence, reserve final campaign allowance, repeat only invalidated tests. No added baseline campaign. |
| S-06 | Reset work or post-verification changes invalidate final provider results | High | Complete bounded Reset and focused checks, freeze candidate and matching kit before four final campaigns; later changes need affected-scope verification or explicit limitation. |
| S-07 | A generic smoke test is substituted for provider-specific verification | High | Four separate final All workloads, at least two distinct genuine photos per family, one pass, all supported original/thumbnail/screenshot paths and both destinations, actual receipt and automation evidence. Verify planned counts, not assumed symmetry. |
| S-08 | Research completeness becomes an unlimited prerequisite or forces dangerous diagnostics | High | Complete discoverable map within scope; explicitly protect unknowns, use safe bounded isolated diagnostics, preserve partial outcomes and existing 40-minute allowance. |

**Disposition:** Ordering resolves the identified rework and premature-edit risks at the document level. No new release gate or approval checkpoint is introduced; the existing requirements are sequenced to reuse earlier outputs. Final campaigns are explicitly after implementation and focused verification, with at least two photos per provider. Actual source research, dependency classifications and execution remain pending. No runtime change or test performed by this audit.


## 11. Owner-authorized provider access skip

Latest Codex §15 supersedes earlier interpretations requiring all four live/end-to-end provider campaigns to finish before continuation or partial-coverage publication. Plan all four; run the accessible families. If a provider is inaccessible, document the blocker, skip its workload, continue the others and supply owner verification instructions. No forced login, authentication repair, repeated retries or mandatory substitute campaign. Prior Google Drive difficulty is an example, not evidence of present inaccessibility.

| ID | Foreseeable issue | Resolution |
| --- | --- | --- |
| P-01 | One inaccessible provider consumes the shared testing allowance or blocks all other verification | Brief readiness check, explicit skip and continuation; no mandatory alternate campaign. |
| P-02 | A product regression or untested family is mislabeled as a pass/access issue | Record actual cause/evidence, distinguish failed, access-blocked and unknown, apply existing reversion rules for regressions. |
| P-03 | Access skip is mistaken for permission to skip source research or admit unproven paths | Complete discoverable source/dependency research; protect affected scope if evidence is insufficient. |
| P-04 | Owner later cannot reproduce the omitted verification or pending settings affect the next provider | Publish exact candidate/kit versions, commands or steps, expected evidence and restoration status; preserve pending work and conclude affected testing on common safety blockers, then complete publication and the owner handoff. |

The two-image All workload remains required for accessible families. All four families receive a report/status record. The single aggregate 40-minute testing allowance, preservation requirements, cumulative documentation and protected-path rules remain unchanged. An access-blocked family is not a verified family, but its missing live result alone does not prevent publication of a safely tested partial-coverage candidate for owner verification. No runtime changes or tests were performed in this audit.


## 12. Final cross-audit — execution authority, inherited CI and Cluddy Edition

**Reviewed:** prior branch head [2a8b80e3](https://github.com/thanks-cohn/Click2Cloud/commit/2a8b80e3fa068dabd49a1391ddba311d4c6c4e78), [reconciled execution proposal at 878dc9c3](https://github.com/thanks-cohn/Click2Cloud/blob/878dc9c32eaa5735a03fc0c82daa73544216fd7d/laboratory/agent-native/PRESENTATION-AUTOMATION-CARTOGRAPHY-PROPOSAL.md), [pinned Cluddy visual reference](../../laboratory/agent-native/cluddy-edition-reference/README.md), [accepted baseline evidence](../../laboratory/agent-native/evidence/onedrive/README.md) and [baseline CI run #3186](https://github.com/thanks-cohn/Click2Cloud/actions/runs/49486529268). Owner explicitly authorized applying the activation and audit corrections on this branch. Root AGENTS.md is to name the new work order, branch and pinned Mini 0.1.15 / Kit 0.1.18 baseline, superseding prior OneDrive execution instructions. Historical sections that say activation remains outstanding describe their original revision, not a second gate.

| ID | Foreseeable collision or observed finding | Disposition |
| --- | --- | --- |
| F-01 | Root AGENTS.md previously instructed the completed OneDrive extraction | Replace root authority; align proposal status and §8. No provider re-extraction, no historical work-order gate. Verify the final branch head before submission. |
| F-02 | Inherited CI failures mistaken for either new regression or harmless obsolete checks | Observed #3185/#3186 failed at baseline; #3186 passed Windows right-click Case 83, Cluddy aesthetic, focused/module tests and builds, but failed browser appearance, Rename, File Explorer, screenshot, History and persistence checks. The suite's applicability and root causes are unresolved. Proposal §7 now requires comparable evidence and explicit classification; protect uncertain affected seams. No blanket repair or weakening of tests. |
| F-03 | Controlled OneDrive receipts or owner observations presented as independent live remote proof | Baseline records 16/16 controlled physical receipts, with zero independent live checks in that run. Owner-reported live results remain separately attributed; do not infer independent verification. Provider skip remains available. |
| F-04 | New Cluddy text, geometry, font or assets collide with machine-visible anchors | §16.1 subjects affected changes to dependency protection; scoped styling, preserve original defaults and protected anchors, defer conflicting details. Do not change existing automation to hide a regression. |
| F-05 | Visual donor mock supplies false readiness or substitutes working controls | Use artwork/layout/style as donors only; real functional state determines text; retain real controls, accessible names and state transitions. |
| F-06 | Theme changes alter notification visibility, reset font choices, or introduce flashing/fetch dependencies | Independent persistent variant/title/description settings; preserve stored choices, guard mutations, test day/night round-trip, reload, local font/asset fallback and notification gate independence. No external font fetch. |
| F-07 | Late-added Cluddy work bypasses the research-first order or becomes a second project | Stages E/G explicitly include §16; reuse the common preferences and existing focused test ledger. No extra provider permutations, testing phases or budget. |
| F-08 | Reset-only instruction to preserve extension files interpreted as prohibition on the separate Presentation successor | §9 clarifies that only Reset track must leave extension source/baseline packages untouched; separately report authorized Presentation-track diffs and matching compatibility. |
| F-09 | Archived proposals or full advanced composition model silently expand current implementation | Root and active execution proposal govern; standalone composition model is a compatibility reference; archive and future authoring, learning and interactive components remain non-authoritative/deferred. |
| F-10 | Scope of 40 minutes prevents full coverage, or external account access is blocked | One aggregate budget remains; preserve positive-evidence admission, skip access-blocked providers with exact owner handoff, publish honest partial outcomes, do not declare unknown paths safe. |

**Final design disposition:** No unresolved fundamental design contradiction identified after the execution-authority, baseline-CI, stage-order and Reset-track clarifications, with the new root AGENTS.md committed and verified (see §13). The next campaign is ready to initiate, not a certified release. Remaining work is actual source cartography, admission/classification, scoped implementation, controlled and accessible provider verification, visual parity, and evidence publication. The risk register describes plausible collisions, not claims that all are existing bugs. No runtime or kit source change, new tests, provider writes, production deployment, merge, permission expansion or Base V4 change was made by this documentation audit. Do not use this audit as an additional gate or repeat its research as a separate campaign.


## 13. Final owner clarification and source verification — existing OneDrive, not new integration

Verified the actual branch at [c0f44c0c](https://github.com/thanks-cohn/Click2Cloud/commit/c0f44c0c353efd292d660d33feb76f77c6992a72) against completed OneDrive baseline `5d151d7538807af87b007eb356cdeb8ea98da818`: 67 commits ahead, zero behind, no changes to Mini runtime or campaign13 kit source. Read branch worker.mjs (OneDrive import, construction, readiness, operations and restore), api.mjs (connect/disconnect/folder, provider destinations and state), shelf.mjs (OneDrive error and recovery display) and the pinned OneDrive package/evidence README. This establishes existing source integration, not new live-account verification. The owner explicitly confirms OneDrive is already integrated. Root authority at [407cd941](https://github.com/thanks-cohn/Click2Cloud/commit/407cd9410fff2b620a1765adac4806b29a44785a) and the active proposal now explicitly prohibit provider extraction, integration, reintegration, OAuth reconfiguration and unrelated provider repair. Preserve all four existing providers; only communication cartography, safe presentation changes and accessible regression workloads are in scope. An inaccessible provider is a test limitation, not absent integration.

Additional cross-check: the optional Cluddy variant is optional for the user to activate, not optional for Codex to attempt safely. The Shelf variant/day-night/font controls are expressly authorized presentation-only exceptions alongside Notification Settings and isolated kit Reset; they do not authorize interactive notification command controls. The bounded Static/Dynamic fixture does not conflict with the separately authorized Shelf appearance. Stage A checks applicable nested instructions; common candidate ancestor paths were not found through the GitHub contents API, which is not exhaustive repository-wide discovery. Root execution authority is verified, and any conflicting historical instructions must not restart an old campaign.

**Disposition:** Ready for owner-started Codex execution; no remaining identified document-level blocker. Existing CI failures, actual safe admission, visual/automation compatibility, independent remote verification and finite test coverage remain implementation/evidence risks, not reasons to redo OneDrive integration. No new runtime edits, package replacement, provider tests or deployment were performed in this audit.


## 14. Mandatory owner handoff — final execution wording audit

Owner direction: remove ambiguous campaign-termination wording from active execution documents. [Revised work order §17](../../laboratory/agent-native/PRESENTATION-AUTOMATION-CARTOGRAPHY-PROPOSAL.md#17-mandatory-final-handoff--including-partial-and-blocked-outcomes) and [root authority](../../AGENTS.md) require Stage I publication and an owner-facing final response for every outcome, including partial, blocked or unpublishable results. Testing limits apply to testing, not final documentation or delivery. Safety limits still prohibit unsafe activity; proceed with the remaining safe work. Preserve exact existing runtime control labels, status IDs and historical records; the documentation clarification is not a request to rename controls or modify evidence. No additional testing allowance, provider work, runtime changes or deployment is authorized. If publication is unavailable, report exact available artifact locations and limitations without claiming nonexistent releases.
