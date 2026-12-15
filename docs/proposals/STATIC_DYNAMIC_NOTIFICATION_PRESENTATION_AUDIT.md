# Architectural audit — Static and Dynamic Notification Presentation

**Date:** 2026-12-15  
**Status:** Standalone design audit, not a Codex request or runtime acceptance certificate.  
**Reviewed:** Draft 0.7 at f1fae39076700b02b8a9d11c5ae63609781d8bbe and refinements in [Draft 0.8](https://github.com/thanks-cohn/Click2Cloud/blob/4e807a0b3729fa07dca37cb32bcbda04ee6090fa/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md).  
**Latest reviewed revision:** [Draft 1.2](https://github.com/thanks-cohn/Click2Cloud/blob/21fba321380980b2a442d7afe1c1e72b04ca7f55/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md). Earlier findings and revision-specific notes below are retained as audit history.
**Decision:** Conceptually coherent after the documented refinements. Ready for owner review and a later source-level feasibility audit; not ready for unconditional implementation/release approval.

## 1. Audit scope and evidence

Reviewed the complete standalone proposal, owner-approved text-first sequence, simple and weighted pools, independent component/candidate properties and animation, conditional routing, exact filename/tag targeting, and the invariant that applicable explicit exclusions always win. Checked consistency with the previously inspected Ani-Lab workshop README and branch-local AGENTS.md context. The workshop is a preview and design-authoring environment, not proof of production resolver behavior. This audit did not inspect the full production runtime dependency graph, run code, execute browser/provider tests, or prove failure isolation. No functional files, active work orders, permissions or Base V4 changed.

## 2. Findings and dispositions

| ID | Risk if left undefined | Severity | Design disposition in Draft 0.8 |
| --- | --- | --- | --- |
| P-01 | REQUIRE or preference resurrects a forbidden pair | Critical | Exclusion wins; reject the conflicting composition; hard constraints accumulate. |
| P-02 | Static fallback, cached result, rollback or preview bypasses prohibition | Critical | Validate every active rendering path against applicable exclusions; safe minimal factual fallback. |
| P-03 | Presentation failure blocks transfer or duplicates a functional action | Critical | Existing operational completion and action handlers remain outside the resolver; source/fault-injection verification required. |
| P-04 | Text and PNG routing form a dependency loop | High | Text-first acyclic selection; symmetric pair constraints; bounded pre-render retry only. |
| P-05 | Conflicting IF/ELSE and independent pool assignments | High | First matching branch per chain; unique explicit routing priority or reject conflicts; exclusions accumulate separately. |
| P-06 | Every candidate excluded, or REQUIRE has no feasible match | High | Bounded feasible alternatives, then validated static/minimal fallback. No prohibited pairing permitted. |
| P-07 | Duplicate filename, replacement, rename or tag drift defeats exception | High | Stable ID and scoped reference resolution; snapshot validation; reject ambiguity and report changes. |
| P-08 | Mixed configuration revisions, async decode or stale cache | High | Atomic validated snapshots; revalidate pending/cached/visible decoration on new prohibition; no stale asset after dismissal. |
| P-09 | Arbitrary imported code, unsafe CSS/URL, oversized assets | High | Declarative allowlisted inputs, bounded resources, trusted asset sources, isolation; source security verification pending. |
| P-10 | Combinatorial explosion or unbounded backtracking | High | Filter pools instead of enumerating the Cartesian product; bounded search; measurable budgets remain to be specified. |
| P-11 | Text/animation/layout collision, clipping, lost accessibility or recovery action | High | Per-slot constraints; shared lifecycle bounds; reserved text/control space; reduced motion and responsive validation. |
| P-12 | Unknown optional slot incorrectly matches NOT or ELSE | Medium | Explicit ABSENT vs unresolved state; validate references and dependency order; formal truth table pending. |
| P-13 | Weighted routes, overlapping pools or repetition distort probabilities | Medium | Per-route probability mass and per-candidate weighting; deduplicate within pool; document overlap; relax only soft repetition constraints. |
| P-14 | Replaying seed gives different composition after revisions | Medium | Pin resolver version, snapshot, order, seed and relevant repetition state; redact sensitive inputs. |
| P-15 | Authoring complexity defeats simple randomization | High | Simple pool workflow uses same model; optional tags, exceptions, weights and animation configuration. |
| P-16 | Existing Static notifications changed unintentionally by new architecture | High | No silent migration; static parity and explicit adoption gates; active dynamic fallbacks are subject to active rules. |
| P-17 | Automated feedback weakens owner prohibitions | High | Learning may propose candidates or adjust approved soft weights only, not alter hard constraints or facts. |

Disposition is design-level mitigation, not evidence that a defect exists in current runtime or has been repaired.

## 3. Required precedence

Actual event facts and mandatory security/accessibility/recovery requirements cannot be overridden. All applicable explicit hard prohibitions are accumulated across definition, family and library scope. Hard exclusion takes precedence over aesthetic REQUIRE, inclusion, routing, weights, soft preferences, anti-repeat and fallback. Conflicting hard requirements make the composition unsatisfiable; they do not weaken the exclusion. If the user-supplied constraints and mandatory facts cannot coexist, omit conflicting optional decoration or reject the design while preserving the existing truthful recovery path. Only an explicit authorized configuration change can remove a prohibition.

## 4. Proposed acceptance matrix (not executed)

| Case | Expected result |
| --- | --- |
| Fixed Success! + 3 text entries + 4 PNGs, all feasible | 12 nominal pairs, no per-pair authoring required. |
| Ban one exact text/PNG pair | 11 eligible pairs, both candidates remain usable with other partners. |
| Reverse operands in the same pair prohibition | Identical exclusion; no dependency cycle. |
| Ban tag with two matching PNGs for one text | 10 eligible pairs, assuming no other constraints. |
| Exact-file and tag bans overlap | Union of exclusions; no duplicate subtraction or re-inclusion. |
| Same candidate in overlapping weighted routes | Explicit documented probability accounting; forbidden candidates still zero probability. |
| REQUIRE forbidden PNG, even with 100% weight | Reject that composition, no override. |
| Global ban and local INCLUDE | Global applicable exclusion wins. |
| All PNGs forbidden for selected text | Bounded valid alternative or safe fallback. |
| Static fallback contains same prohibited pair | Reject fallback; use minimal truthful presentation if available. |
| IF/ELSE chain plus independent exclusion | First applicable route; independent exclusions still enforced. |
| Unknown optional field in NOT predicate | No false-positive true result; distinguish absent from unresolved. |
| Add valid untagged PNG to simple approved pool | Eligible without requiring aesthetic tags. |
| Newly tagged PNG matches a prohibition | Excluded after validated activation. |
| Duplicate basename or renamed asset | Resolve exact stable identity or reject; no silent broadening/dropping. |
| Change hard exception while decode is pending | Stale composition cannot render. |
| Old snapshot rollback | Current active exclusions remain enforced. |
| Same approved snapshot, seed and replay state | Reproduce the same selection or report inability. |
| Reduced motion, long text, small viewport, missing PNG | Readable facts/recovery and bounded presentation behavior. |
| Renderer exception/timeout during successful or failed operation | Existing operational result, receipt and recovery semantics preserved. |
| Repeat notification or action click | No duplicate operational action caused by presentation. |

## 5. Open decisions requiring source inspection

Identify exact Unified Notification API, Presentation API, renderer/event ownership, existing static surfaces, notification scheduling and authorized recovery action entry points on the intended recipient revision. Determine whether existing modules can support the proposed boundaries without a parallel bus or framework. Confirm source-of-truth for IDs/catalogs, schema migration, allowed rule grammar and unknown-value truth table, timing and cancellation contract, performance budgets, minimal factual fallback ownership, and atomic activation/rollback mechanism. Establish actual evidence for operational isolation and static parity before integration. Determine whether every new feature belongs in the first iteration; default to basic pools and hard pair/tag exceptions first, leaving sophisticated compound routing, weights, layout/motion coordination and learning for separately approved increments where warranted.

## 6. Conclusion

The design preserves the owner's goals: throw eligible assets and text into pools, enjoy independent recombination, add exceptions only when desired, and keep the working extension insulated from aesthetic decisions. There is no unresolved conceptual contradiction requiring abandonment, but implementation feasibility and containment remain unproven. Do not treat this document or Draft 0.8 as an instruction to implement. Keep active Codex requests and source code unchanged.

## 7. Owner clarification — Draft 0.9

Reviewed [Draft 0.9](https://github.com/thanks-cohn/Click2Cloud/blob/029ed42499676e12cd1396eabb62d6d566fad775/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md). Section 4.9 governs the mandatory chain: event → primary header text → bottom text → PNG. **Only the bottom-text entry directly links to a PNG. The primary header text selects bottom text (directly or through a text pool), never a PNG.** A direct bottom-text-to-PNG link bypasses random artwork pools and repeats the exact linked asset, subject to mandatory eligibility and every hard exclusion. Shared inherited pools remain the simple default. Entire relevant text pools, including large ones, may be cached; PNG pools remain metadata indexes, with only selected assets read/decoded. No eager combination enumeration.

Additional proposed tests (not executed): fixed bottom text always yields the same linked PNG irrespective of weights/repetition; direct asset outside default random pool works; hard exception against direct link rejects it without silent substitution; fixed top-to-bottom relationship is never rewritten by artwork; ordinary pooled text inherits default artwork pool; large text pool loads with measured memory overhead; image read/decode instrumentation shows only selected assets requested, with bounded cache; exception metadata filters candidates before image reads. Confirm actual resource budgets and runtime behavior in later source audit. No functional changes or implementation authority.

## 8. Owner clarification — Draft 1.0

Reviewed [Draft 1.0](https://github.com/thanks-cohn/Click2Cloud/blob/fa2099ec7031d3bc32459b94dbe2569043b680d8/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md). Primary header and secondary (bottom) text identify logical roles, not physical coordinates. The header may be anywhere. The mandatory chain is event → primary header → secondary text → PNG; only secondary text can directly bind the PNG. Header may additionally determine whether a modular Liquid Button is included and which already-permitted action it represents. This is a separate dependent branch, not authority to perform an operation or change the PNG dependency.

| Additional risk | Proposed mitigation |
| --- | --- |
| Moving header changes selection rules | Stable logical slot IDs independent of geometry. |
| Header or rule grants arbitrary app access | Event-scoped allowlisted action capabilities; trusted handler bridge and dispatch-time validation. |
| Label/handler mismatch | Validated action-specific labels and bindings. |
| Optional button rules or artwork errors hide essential recovery | Functional owner retains mandatory recovery controls; safe fallback preserves recovery. |
| Stale account/provider context or repeated click triggers incorrect action | Revalidate context and honor existing single-flight/idempotency semantics. |
| Animation, randomized preview or imported configuration executes an operation | Explicit authorized user activation only; simulated Ani-Lab actions. |

Additional proposed acceptance cases (not executed): header moved to left/right/center produces same dependencies; header enables a permitted reconnect or login control; success omits optional control; unauthorized or stale action rejected; mandatory recovery remains available despite presentation exclusions; keyboard activation and repeat clicks; render/animation/preview cannot invoke handler; action failure returns actual functional outcome rather than presentation-invented success. Identify real action IDs, action eligibility, validation and lifecycle ownership in source audit. No arbitrary access to app internals is proposed. These refinements are documentation only, not an active implementation request.

## 9. Owner clarification — Draft 1.1: Liquid Button segmentation

Reviewed [Draft 1.1](https://github.com/thanks-cohn/Click2Cloud/blob/c049cc4421bcb008b5bb720c782965d9a89c14d6/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md), Section 4.10.1. Liquid Button presentation must be independently contained and replaceable; the trusted action bridge remains app-owned and independently validated. No button failure may propagate to notification text, PNG, sibling controls, lifecycle or unrelated functional operations. Optional controls may degrade independently; mandatory recovery must retain an existing functional fallback. Choose the simplest sufficient isolation mechanism based on source review and fault injection rather than assuming a new framework or process is necessary.

Additional proposed fault-injection tests (not executed): failed mount, thrown event listener, animation error, asynchronous timeout/rejection, cleanup failure, stale results after dismissal, one failed button alongside a working sibling, and failed mandatory recovery control with an independently owned recovery path. Verify that other notification components remain readable and responsive, operations complete independently, and no duplicate dispatch or false success is produced. Actual containment, existing fallback ownership and the appropriate implementation boundary remain to be verified. Documentation only; no implementation authorization.

## 10. Draft 1.2 — full text consistency and event-agnostic review

Reviewed the proposal text against the owner's latest relationship decisions. Corrected the following drafting issues (not proven runtime bugs):

| Finding | Disposition |
| --- | --- |
| Repeated Success! examples could imply success-only support | Explicit scope covers any eligible existing notification event, including errors, warnings, information, progress, connection/recovery, cancellation and future authorized events. Examples are illustrative, not an asserted event inventory. |
| Earlier header rules appeared to select artwork directly | Clarified inherited default as a secondary-entry route; revised pseudocode, routing table and sample schema. Only the selected secondary entry owns PNG selection. |
| Earlier illustrative schema showed unrelated independent slots instead of the required chain | Replaced it with an explicit primary-header → secondary-text → PNG relationship and an independently authorized Liquid Button branch. |
| Direct and pool choices might be interpreted as mutually exclusive at whole-notification level | All four combinations explicitly allowed. Each edge independently uses one selected route mode; fixed target bypasses random selection only for its edge. |
| Reusing text or image pools across notification families might be mistaken for forbidden cross-event mixing | Shared eligible pools are allowed; event facts and entry eligibility remain mandatory. No needless duplicate libraries. |
| Requiring this layout for all existing notifications could cause regressions | Preserve surfaces that lack header, secondary text, artwork or buttons. Apply the mandatory dependency chain to header-led compositions, not force a new layout everywhere. |

Additional acceptance scenarios (not executed): exercise all four direct/pool combinations for non-success events; pending never displays completed-success facts; failure/warning may reuse neutral artwork but not incorrect factual copy; reconnect header selects secondary text and independently permits a validated recovery button; an exact PNG link remains stable across random draws; a forbidden direct link never bypasses the exception; moving header does not affect selection; existing notification without artwork or header retains its behavior. No source implementation or live verification performed.

Remaining source-audit tasks: inspect actual event inventory and event ownership; determine which existing families can adopt the contract without changes to functional semantics; confirm trusted action bridge and independently owned recovery fallback; define precise configuration/schema and resource budgets; prove selected-only image loading and failure containment. No new functional events or permissions authorized. Draft 1.2 is ready for further source-level feasibility review, not an active Codex request.
