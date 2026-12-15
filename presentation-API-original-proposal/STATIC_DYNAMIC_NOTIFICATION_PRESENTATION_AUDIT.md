# Architectural audit — Static and Dynamic Notification Presentation

**Date:** 2026-12-15  
**Status:** Standalone design audit, not a Codex request or runtime acceptance certificate.  
**Reviewed:** Draft 0.7 at f1fae39076700b02b8a9d11c5ae63609781d8bbe and refinements in [Draft 0.8](https://github.com/thanks-cohn/Click2Cloud/blob/4e807a0b3729fa07dca37cb32bcbda04ee6090fa/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md).  
**Latest reviewed revision:** [Draft 1.5](https://github.com/thanks-cohn/Click2Cloud/blob/1e7e78a1865171ca7a0da61b9053f4583d59945a/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md). Earlier findings and revision-specific notes below are retained as audit history.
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

## 11. Draft 1.3 — consolidated visibility and Codex work-order cross-audit

**Scope:** Read the standalone proposal and its audit, branch-local [AGENTS.md](https://github.com/thanks-cohn/Click2Cloud/blob/b450572792c8ac7e334ce4c9d3f49a057988f1c6/AGENTS.md), the existing OneDrive extraction request, and [Universal Presentation API & Communication Cartography proposal](https://github.com/thanks-cohn/Click2Cloud/blob/b450572792c8ac7e334ce4c9d3f49a057988f1c6/laboratory/agent-native/PRESENTATION-AUTOMATION-CARTOGRAPHY-PROPOSAL.md) (sections 1–15). Branch comparison against completed onedrive-extraction at 5d151d7538807af87b007eb356cdeb8ea98da818 showed three added documentation files only before these refinements. This is a cross-document architecture/scope audit plus limited source inspection, not exhaustive repository dependency verification or an executed campaign. Earlier historical requests are not separately active gates; the audit does not claim to have reviewed every historical Codex instruction in every branch.

### Source observations at the reviewed branch

- `redown-mini/src/notifications.mjs` blob 5ecb7a60f86ac7b1a55044a760660e6e111e3fa6: mechanically counted 45 explicit rule calls plus one terminal null-ID suppression row. decide uses first-match predicates; presenter has gesture-time stale suppression, active operation/rule deduplication and timer replacement. This is not proof of all communication coverage. The current table does not implement the proposed context preference contract by itself. The rule named debug reports a saved preference, not necessarily developer-audience feedback.
- `redown-mini/src/worker.mjs` blob 04db7f8764fe0f5f3e0e7fb6bd93f64af871fad1, lines 48–56: toolbar badge/title updates and presenter, plus redown-outcome runtime message. `redown-mini/src/shelf.mjs` blob 78b44dca77e295e8eedd9fd1050064a7d64451bf, lines 12–21 and 503: notice-text/hidden handling, local notifications and runtime outcome consumer. These are existing potentially distinct channels; no evidence from these anchors alone of an existing floating webpage popup or complete independent visibility settings. Retain intentional multi-channel delivery while preventing duplicates per channel and lifecycle.
- `redown-mini/src/menu-preferences.mjs` blob bb43cd0c30ffd9fc36750d225f1f5bba071562be: portable validators recognize visualFeedback flags including notificationMaster, notificationsWhileOpen, connectionLost and debugPopups; the module expressly says it has no product UI/storage effects. Schema recognition or an inactive baseline comparison cannot establish runtime delivery or actual defaults. Audit live consumers, import/restore ownership and existing login/reconnect controls before assigning categories.

### Cross-document collision and disposition matrix

| ID | Collision/risk | Severity | Resolution or remaining work |
| --- | --- | --- | --- |
| C-01 | Separate Static/Dynamic notification registries or switches diverge | High | One semantic map, registry, preference store/API, lifecycle, delivery and trace; Static/Dynamic is only composition mode. Draft §2.1. |
| C-02 | Muted first-match falls through to generic notice, or fallback changes severity | High | Match once; suppress, never fall through/reclassify. Apply current gates to all variants and fallbacks. |
| C-03 | Shelf close/open, multiple windows or stale context creates duplicate/replayed notice | High | Relevant target context, same identity, current gate recheck, one delivery per authorized channel, existing lifecycle; unresolved transition behavior needs source verification. |
| C-04 | Existing toolbar and Shelf outputs accidentally consolidated into a single physical channel | High | One policy/registry does not mean one physical renderer. Preserve intentional supported channels and defaults. |
| C-05 | Optional Shelf-free popup presumed already implemented or enabled | High | Inspect actual channels; narrowly implement only previously authorized supported optional surface, OFF by default, no permissions expansion, no inert switch. |
| C-06 | Master/group OFF overwrites child switches or login/reconnect preference | High | Gate effective delivery without overwriting stored values; distinguish audience, severity and event purpose; reconcile existing independent authentication controls from source/owner decisions. |
| C-07 | Turning OFF removes the only recovery path or affects save completion | Critical | Persistent factual status and recovery are independent of optional notification; known functional dependency is a P0 blocker, not force-overridable. |
| C-08 | GUI/console/import/force bypasses dependency guard or reports a rejected switch as saved | Critical | Same guarded API and current revision for all clients; explicit preflight and bounded informed override only for nonessential observation risk. |
| C-09 | Full Liquid Button extraction conflicts with campaign §2/§8 protected functional controls | High | Future separately authorized design only. Preserve existing control paths, buttons and labels in immediate campaign; do not add new action capabilities or broad extraction. |
| C-10 | New composition IF/ELSE authoring mutates existing semantic predicates/outcomes | Critical | Separate logical stages within same API: protected event map vs declarative aesthetic selection; no imported executable logic or semantic mutation. |
| C-11 | Full random-pool editor, live Ani-Lab integration or statistical learning interpreted as immediate mandatory scope | High | Preserve current limited interchangeable-renderer demonstration and inventory; advanced composition and lab authoring remain staged pending explicit authorization. |
| C-12 | New test matrix adds a second budget or multiplies 48 nominal regression actions per preference | High | Existing one aggregate 40-minute allowance, four focused family campaigns and separate controlled fault-injection tests; nominal count depends on actual route planning. No new execution gate. |
| C-13 | Presentation campaign absorbs Research Kit Recover & Reset or repeats OneDrive extraction | High | Keep isolated Reset track and compatibility/acceptance; prior OneDrive work order stale for next campaign; do not change functional scope. |
| C-14 | Old AGENTS.md still directs OneDrive even though new proposals exist | Critical activation blocker | Explicitly replace/supersede instruction before any next campaign execution. Neither proposal alone authorizes execution. No AGENTS.md edit in this documentation audit. |
| C-15 | Existing presenter updates UI synchronously or async asset commits after replacement | High | Audit boundaries, isolate nonblocking consumer work, catch errors, recheck current gate and cancellation generation before display; actual runtime failure isolation unproven. |
| C-16 | Mandatory factual/permission constraints and hard owner exclusions collide | High | Both must hold; reject incompatible design or retain independent truthful functional surface, never weaken either or bypass mute. |
| C-17 | Portable visual flags, stored defaults and new preferences disagree on import/rollback | High | Audit existing ownership, define one migration/precedence and revision model; preserve committed defaults/settings; no duplicate source of truth. |

### Reconciled work-order scope

The immediate Cartography campaign already requires actual executable presentation extraction, one typed API, inventory/ordered rule mapping, two-context switches and dependency guards, nonblocking regression tests, independently isolated Recover & Reset, and four small provider-family campaigns within one aggregate 40-minute testing allowance. It protects existing provider operations, controls, identity, settings, evidence and default visible behavior. Draft 1.3 is a future composition extension to that system, not a second implementation campaign or mandatory expansion of the next campaign. Static/Dynamic contract can inform extensible schema seams without requiring full dynamic authoring or Liquid Button extraction now. Retain active campaign boundaries and do not modify the previously approved Cartography text or inherited OneDrive instructions merely to record this cross-audit. The explicit activation decision remains outstanding.

### Additional acceptance scenarios (proposed, not executed)

Exercise all four open/closed combinations for representative existing Static and Dynamic entries, independent group/master/individual gates and stored/effective readback, no fallthrough on mute, unsupported contexts, multiple windows, transition during decode, settings revision conflict, active dismissal and no replay on enable, current-policy fallback/rollback, shared category identity under variant changes, intentional multiple channels vs duplicate delivery, protected recovery path with all optional notices muted, cross-client guarded refusal/override, and unchanged receipts/queue/operations with stalled or absent presentation. Verify baseline default equivalence before enabling new optional channels. Use current campaign test budget and phased scope; do not require future features for immediate acceptance. No code changed or tests executed by this audit.

**Conclusion:** No unresolved conceptual requirement for two competing systems. Draft 1.3 resolves the identified text-level visibility and scope ambiguities by reference to the single existing presentation contract. Source completeness, actual runtime containment, exact context/channel mapping, prior preference migration and consumer dependency compatibility remain unproven. Activation is blocked until explicit owner instruction replaces stale AGENTS authority; full future composition authoring remains independently staged.

## 12. Draft 1.4 — composition modes inside the actual next campaign

Owner clarification supersedes the earlier future-only staging interpretation of Static/Dynamic in Section 11. The updated [Cartography campaign proposal, Sections 5.1–5.2](https://github.com/thanks-cohn/Click2Cloud/blob/f45cfc3d20f5e398a5ab28000e427265a3b3b434/laboratory/agent-native/PRESENTATION-AUTOMATION-CARTOGRAPHY-PROPOSAL.md) now requires both modes in the actual API contract and a small working controlled Dynamic demonstration as part of the already-required interchangeable presentation proof. Existing predetermined notifications are classified Static by default, subject to inventory verification and preservation of existing dynamic behavior if discovered. Neither mode changes semantic message IDs, Settings rows, preferences or default shipping output. Direct/pool routing, a hard exception, text caching and selected-only image loading are explicit acceptance concerns. Full advanced authoring and production Liquid Button integration remain staged; no second system or separate testing allowance.

Liquid Button is not inherently in conflict with the architecture. The existing scope prohibition concerns extracting/redesigning functional controls. An optional presentation-owned button can use an app-owned authorized handler through a narrow bridge, without changing its functional logic. Section 5.2 records the design seam and permits a controlled inert/simulated example; it does not authorize production integration or new action capabilities. A separately approved narrow implementation may follow. Existing functional controls, recovery and all previously established isolation requirements remain protected.

Audit disposition: mode classification and scope alignment corrected in both documents. Actual runtime implementation, existing classification completeness, compatibility, containment and handler ownership remain unverified; no code or tests executed. AGENTS.md remains unchanged and campaign activation still requires explicit authorization. Preserve the single 40-minute aggregate testing budget and existing Recover & Reset and four-provider regression obligations.


## 13. Draft 1.5 — next Codex request integration and Reconnect seam cross-audit

**Reviewed authority and scope:** [Next Cartography proposal, §§1–15, especially updated §§5.1–5.3 and §8](https://github.com/thanks-cohn/Click2Cloud/blob/7455a88037359e8fe6ded5e66965385a8a62a630/laboratory/agent-native/PRESENTATION-AUTOMATION-CARTOGRAPHY-PROPOSAL.md), [companion Draft 1.5](https://github.com/thanks-cohn/Click2Cloud/blob/1e7e78a1865171ca7a0da61b9053f4583d59945a/docs/proposals/STATIC_DYNAMIC_NOTIFICATION_PRESENTATION.md), previous audit findings and the inherited root AGENTS.md/OneDrive work order. The next request now expressly references the companion design and audit as required design references with explicit scope precedence. The standalone design is not an independent execution authority. This is a cross-document audit with targeted source verification, not an exhaustive runtime audit or test campaign.

### Evidence from existing functional interfaces

- redown-mini/src/shelf.mjs blob 78b44dca77e295e8eedd9fd1050064a7d64451bf, lines 128–135: request(operation, params) sends typed runtime requests and checks version/success. Lines 451–474: provider-card click handlers choose connect or disconnect based on state, use local connectionBusy and disable the clicked control, then call request(action, {confirmed:true}), report outcome and refresh. Therefore a future Reconnect button must not blindly click the existing toggle. A local busy flag cannot establish functional serialization across surfaces.
- redown-mini/src/api.mjs blob d52be6b3f3bf315a1e7a7f52f46e64083a1a5714, lines 47–55: separate google.connect, dropbox.connect, onedrive.connect and disconnect/folder commands with confirmed:true for writes; lines 99–110 validate request shape and params; lines 182–188 delegate provider action and reconcile menu projection; lines 277–297 implement the provider-specific commands. These are candidate existing seams, not proof of a dedicated Reconnect command or an approved future surface. Actual provider-level concurrency, account binding, consent and error behavior require deeper source inspection.
- redown-mini/src/worker.mjs blob 04db7f8764fe0f5f3e0e7fb6bd93f64af871fad1, lines 238–245: ordinary runtime requests are rejected unless sender ID is the extension ID and sender URL equals shelfUrl; a separate narrow console observation path precedes that check. Consequently a Shelf-free visual surface must not be assumed to have ordinary command authority. Future implementation needs an explicitly approved narrow trusted path that preserves validation, without generic webpage/content-script relays or expanded privileges. This finding does not establish that real cross-surface Reconnect is currently possible.
- Same worker lines 46–58 show outcome() invoking notification feedback before sending a best-effort runtime message; actual observer throw/stall isolation and critical-path invocation still need the existing P0 fault tests. No defect is claimed solely from this snippet.

### Integration findings and dispositions

| ID | Foreseeable issue | Severity | Design resolution / execution boundary |
| --- | --- | --- | --- |
| I-01 | Companion mistaken for a second work order or mandatory full feature rollout | High | Required design references in §5.3; next campaign scope is explicit and bounded. Full advanced authoring, live Ani-Lab, learning and real Liquid Buttons remain staged. |
| I-02 | One-way observer architecture misread as prohibiting any future user command, or future command bridge misread as permission for reverse functional dependencies | Critical | Explicit user-initiated app-owned command path is separate from passive presentation; no functional wait or automatic command from rendering. |
| I-03 | Reconnect visual control clicks an existing state-dependent toggle and disconnects a valid session | Critical | Resolve explicit intended provider action, revalidate state and consent, never simulate a blind click. |
| I-04 | Shelf-free button bypasses current exact-Shelf sender validation | Critical | Preserve sender checks. Future trusted action surface requires separately approved design; no current rollout or broad relay. |
| I-05 | Imported definitions fabricate confirmed:true, provider/account identity or action ID | Critical | Allowlisted descriptors, trusted context, explicit authorized activation, app-owned validation; no arbitrary callbacks or inferred consent. |
| I-06 | Concurrent card/button requests circumvent Shelf-local connectionBusy | High | Investigate shared functional admission, provider single-flight/cancel semantics; no duplicate auth tabs, account drift or automatic save replay. Do not claim serialization from UI flag. |
| I-07 | Muting/dismissing a button cancels an in-flight functional action or permits stale click | High | Cancel visual work and invalidate future activations; already authorized functional operation continues according to existing app contract. |
| I-08 | Button failure removes only recovery path or blocks siblings | Critical | Independently contained button and existing app-owned recovery; no force override of mandatory recovery. Fault injection later; seam-only now. |
| I-09 | Aesthetic composition rules compete with actual first-match semantic rule or reclassify notification settings | High | Existing semantic map decides once; composition only chooses compatible variants under stable ID. A muted semantic match never falls through. |
| I-10 | Direct link, fallback, alternate pool, rollback or force overrides exclusion or OFF | High | All applicable hard exclusions and current visibility gates remain enforced; no silent replacement of fixed relationships; preserve independent required factual recovery. |
| I-11 | Additional modes create duplicate Settings rows or misclassify existing factual templates | High | Mode is definition/variant property; existing fixed presentations default Static subject to source verification; factual substitution alone not Dynamic. |
| I-12 | Candidate caches, async rendering or animation introduce main-thread/worker pressure or stale delivery | High | Cache relevant text data within measured budgets; PNG metadata only until selection; bounded resolution and cancellation; recheck live policy. No complete combination enumeration. |
| I-13 | New fixture interpreted as production action verification or expanded test matrix exhausts the shared budget | High | Minimal working Dynamic example within existing interchangeable-renderer demo; optional inert/simulated button only; preserve one aggregate 40-minute allowance, four focused provider regressions and independent Recover & Reset. |
| I-14 | Existing functional control protection, prior settings, provider paths or automation contracts weakened by broad companion reference | Critical | §§2, 3, 8, 12 and 14 remain binding. Preserve default behavior and dependencies; use same guards/registry/receipt truth; no broad refactor, new action capability or permissions. |
| I-15 | Stale root AGENTS.md activates OneDrive instead of Presentation | Critical activation blocker | Explicitly supersede it before execution; not changed by this documentation update. |

### Consolidated next-campaign acceptance interpretation

The immediate scope is the actual unified Presentation API with existing Static defaults, a small controlled working Dynamic example using both direct/pool relationships and a hard pairing exception, shared Shelf-context preferences and existing guard/lifecycle/trace, plus the mandatory inventory, source cartography, regression and separately scoped Recover & Reset obligations already in the Codex proposal. The future Liquid Button contract and source-anchored handler-discovery record are required, but production button integration, actual Reconnect dispatch from notifications and new functional commands are not. A simulated button is optional and must never be labeled proof of working reconnect. Existing auth flows and controls are protected. No new testing allowance or release gate has been added.

At later production integration, verify identical authorized functional path and outcome for provider card vs Liquid Button, explicit intended action rather than state-dependent toggle, denied untrusted senders, genuine activation and consent, stale provider/account context rejection, repeated/concurrent requests, failure/mute/dismissal isolation, and continued operation/recovery access. These are proposed tests, not executed results. Do not introduce a general command bridge or silently loosen sender restrictions to satisfy future functionality.

**Audit disposition:** The new text resolves the identified integration-scope and action-interface ambiguities without requiring a second notification system. No identified conceptual contradiction requires redesign. Actual event inventory, renderer and provider dependency graph, cross-surface authorization, provider concurrency, performance, default parity, recovery ownership and physical regression remain to be verified. No code changed, no runtime or live tests executed, no campaign activated. Root AGENTS.md remains the outstanding execution-authority blocker. The source-level observations are limited to the cited seams and are not evidence of implemented Dynamic or Liquid Button support.
