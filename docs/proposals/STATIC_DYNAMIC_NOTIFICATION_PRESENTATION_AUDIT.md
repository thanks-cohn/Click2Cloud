# Consolidated architectural and Codex cross-audit — communication-only revision

**Date:** 2026-12-15  
**Status:** Current design audit; not an execution instruction, runtime acceptance report or new release gate.  
**Reviewed:** [Standalone Draft 1.6](https://github.com/thanks-cohn/Click2Cloud/blob/711f73bb297dbab2b1160392e40319f7a9b7fd6a/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md), [revised next Codex proposal](https://github.com/thanks-cohn/Click2Cloud/blob/26a8f828b13140b6b4c4f930e6718c3274c21eb7/laboratory/agent-native/PRESENTATION-AUTOMATION-CARTOGRAPHY-PROPOSAL.md), existing branch authority and previously inspected source seams.  
**Disposition:** Communication-only scope is coherent at the design level and suitable for owner approval. Runtime feasibility, coverage and activation remain outstanding.

## 1. Scope, archive and evidence

The owner requested removal of interactive notification components from the current planning branch after preserving the complete original proposals. The [original archive](../../presentation-API-original-proposal/README.md) contains exact copies of the three pre-revision documents at f784b150cedc94b7ec2a9ac7ebceb3297fa24d4e, with matching Git blob hashes. Historical findings and removed requirements remain there; they are not current campaign authority. Relative links in the frozen copies retain original bytes; the index provides pinned original paths.

Current documents were reconciled by removing the interactive component, example schema fields, action-reference dependency, command-interface research and demonstration requirements, and obsolete section references. Existing functional controls, original command paths, security/consent and recovery remain untouched. Normal notification dismissal, Notifications Settings controls and independently scoped Research Kit Recover & Reset remain required as before. This is a documentation audit, using targeted source observations from earlier inspection of the unchanged runtime, not an exhaustive source review or executed test campaign.

## 2. Canonical design and campaign scope

One authoritative semantic decision map and registry; one shared Presentation API, visibility/preference contract, lifecycle and delivery policy; Static and Dynamic are definition/variant properties under stable notification identities, not separate systems. Existing predetermined presentations are Static by default, with actual classification subject to inventory. No forced migration or aesthetic overhaul. Eligible new definitions may be either mode, for any actual notification event.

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
| R-01 | Notification failure, delay, acknowledgement or disabled rendering stalls or changes a save | Critical | One-way nonblocking observation; preserve functional completion, receipts, queue release and errors. Existing P0 delay/failure injection before acceptance. |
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
| R-15 | Disabling optional notifications hides essential status, recovery, security or evidence | Critical | Retain independent authoritative access; unresolved functional dependency blocks unsafe suppression, not force-overridable. |
| R-16 | GUI, console, import/reset or force bypasses guard or falsely reports persisted state | Critical | One API, guarded preflight, committed readback and revision validation; override only for disclosed nonessential observation risk. |
| R-17 | Existing visual text, anchors, timing or visibility are consumed by physical automation | High | Source-backed dependency crosswalk, preserve existing anchors until tested migration; guard unresolved identified consumers. Arbitrary external dependencies remain unknowable. |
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
| Existing Static parity | Before/after same semantic IDs, original default text/appearance, durations, supported surfaces, settings, functional receipt/state and physical anchors. |
| Dynamic example | Same semantic ID and API; demonstrate all four direct/pool relationships using a small fixture, fixed direct target, metadata-based selected image loading and a hard pair exclusion. No full editor or shipping theme required. |
| Exception/fallback | Exact candidate and tag restrictions as applicable, contradictory requirement rejected, empty eligible set handled safely, fixed relationship unchanged, no forbidden fallback or muted delivery. |
| Context/settings | Open-only, closed-only, both, neither; independent stored/effective state, master/group guards, no fallthrough, no duplicate delivery, no replay on enabling, stale update/readback refusal. |
| Failure isolation | Existing P0 delay regression, throw/stall/absent consumer, asset/decode failure, lifecycle cancellation and shared resource behavior; actual operation completes independently, durable evidence and next operation remain correct. |
| Automation | Actual dependency discovery and supported anchor compatibility; guarded mutation and explicit informed override only within existing policy; no false persisted success. |
| Four-provider campaign | Existing two-fixture, one-pass All workload per family; verify route count rather than assume symmetry; retain nominal 48 total only if actual plan supports it. No multiplication across every presentation mode. |
| Recover & Reset | Separate kit-only feature, existing checkpoint/restore ownership, no duplicate saves or false readiness, preserve independent review status and baseline compatibility. |
| Budget and publication | Single aggregate 40-minute testing allowance, controlled/live/owner evidence distinguished, preserve immutable baseline and honestly report blocked/untested work. |

## 7. Remaining open decisions and blockers

The complete runtime communication inventory, actual channel/context defaults, legacy setting migration, exact schema, source dependency graph, resource budgets, event provenance, renderer isolation, consumer guard coverage, physical automation compatibility and recovery independence remain unproven. Source audit and implementation should follow the existing work order once explicitly activated. Do not treat this document as an added gate or broaden its scope.

The architecture is coherent after the documented corrections. No fundamental contradiction is identified in the revised documents. The limited source observations are not proof of a working Presentation API or absence of regressions. Activation remains blocked by the stale inherited root AGENTS.md until the owner explicitly supersedes it. No runtime code, protected Base V4, prior packages, permissions or existing functional controls were modified; no runtime, provider or physical automation tests were executed in this documentation audit.
