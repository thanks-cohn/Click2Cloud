# Customer Journey Laboratory — agent-native protocol v0.1

Status: documentation-only seed, December 3, 2026. No runner, new API, product change or test execution authorized here.

## Isolation and future transplant
This is an independent documentation branch based on 1.0.4-golden-graft-baseline (2085bd3a597d08a38c5fae5b47b76acb74de2b4a). The original branch and codex/test-google-drive-folder-recovery (1.0.5 work) remain untouched. Develop the laboratory specifications here first. When the owner authorizes it, transplant only the relevant laboratory documents to the qualified 1.0.5 branch or its successor; pin that actual revision, reconcile its actual capabilities and review the document diff. Do not merge the older product tree over 1.0.5. No automatic transplant or runtime changes now. The laboratory belongs outside shipped product code.

## Objective
Complexity belongs in the experiments, not the product. Reduce the browser experience to versioned, repeatable contracts, fixtures, actions, journeys, evidence and regression cases. Use existing production APIs and native browser interactions rather than duplicating engines. The agent is a first-class operator, not just a test-script author. Aspire to systematic coverage of every representable browser/customer state and transition; finite campaigns cannot establish exhaustive coverage of unbounded behavior or external services. Document unreachable states, unknowns and uncovered transitions. Use established testing methods; no novelty claim needed.

## Six reusable units
| Unit | Required information |
|---|---|
| Consistency | Stable ID/version, applicability, approved expected invariant, independent oracle |
| Fixture | ID/version, deterministic setup, initial state, validation, isolation, cleanup |
| Action | ID/version, typed parameters, preconditions, production entry point, effects, deadline, observation |
| Journey | Pinned build, fixture, ordered actions, seed, contract IDs, expected outcomes, evidence, bounds |
| Evidence | Expected/actual, environment and source revisions, action results, independent proof, sanitized artifacts |
| Regression | Defect ID, minimal reproducer, assertion, comparison revisions, permanent regression reference |

Use a small canonical machine-readable JSON representation, stable IDs, documented schema and ordinary files. The accompanying example is illustrative; action names are laboratory vocabulary, not newly created ReDown APIs. Validate schemas and semantics before implementation. Replay must not depend on an agent remembering the original conversation.

## Agent-native closed loop
1. Load versioned owner-approved contracts, capability catalog, fixtures, pinned build and campaign bounds.
2. Discover available production entry points and reachable transitions. Generate bounded valid journeys and explicit negative controls; persist concrete actions, seed and expected assertions before execution.
3. Validate fixture setup. Execute through real production entry points or trusted browser actions. Observe intermediate and terminal states with bounded waits and independent evidence.
4. Compare against fixed approved oracles. Classify PASS, FAIL, BLOCKED, NOT_RUN, INCONCLUSIVE or SPECIFICATION_GAP. Distinguish product defects from fixture/environment failures.
5. Minimize a failing journey while retaining its failure signature and preconditions. Replay and measure reproducibility; retain original and reduced sequences.
6. Propose a permanent regression test and evidence package. Re-run accepted regressions on subsequent pinned versions within approved campaign limits.
7. Record coverage and gaps; choose next reachable untested state/transition or boundary. Stop at campaign limits, missing authorization, unsafe effects or an ambiguous oracle.

Agents may eventually operate and regress-test independently within explicitly configured execution bounds. They must not rewrite expected outcomes, assertions, baseline references or fixture semantics to turn failures into passes. Treat ambiguous expectations as specification gaps; separate discovery, repair and acceptance. This protocol does not implement or schedule an autonomous runner.

## Initial consistency catalog
| ID | Requirement |
|---|---|
| C001 | Visible configuration agrees with admitted routing; no hidden destinations |
| C002 | Deliberate intent survives unrelated operations and restarts |
| C003 | Failure of one component does not disable unrelated healthy capabilities |
| C004 | Transient failures recover when cause disappears; lost durable data is not invented |
| C005 | GUI and agent share production authority and consent boundaries |
| C006 | Success requires independent destination/content evidence |
| C007 | Uncertain delivery does not create unintended duplicates |
| C008 | Routine feedback preserves geometry and responsiveness |
| C009 | Configuration changes are atomic; stale writes fail truthfully |
| C010 | Admission and resource use are bounded |
| C011 | Approved color mode/finish semantics agree across applicable tabs |
| C012 | Authorization determines availability, not hidden preference changes |

Golden Graft is a behavioral comparison reference, not an oracle for known defects. Include the reported Platinum color-mode discrepancy as a candidate discovery case; do not label it independently reproduced. Treat the 1.0.5 visible-card contract as target behavior, not evidence of current compliance.

## Initial fixtures
F001 virgin installation; F002 one connected provider; F003 four connected providers; F004 imported screenshot configuration; F005 expired/revoked authorization; F006 controlled storage exhaustion and recovery; F007 bounded large History/Queue; F008 interrupted operation; F009 concurrent configuration and save; F010 finish/color-mode matrix. These are proposed fixture IDs, not implemented fixtures. Specify setup, cleanup, isolated environment and independent initial-state verification.

## Coverage and reproducibility
Cover onboarding permutations, tabs/themes/finishes, provider identity and auth transitions, default/cards/manifest/shortcuts, right-click, previews, queue/history/downloads, interruption/restart, storage faults, concurrency, UI geometry and long-running resource behavior. Use exhaustive small sets, transition and pairwise coverage, seeded randomized journeys, targeted fault injection and regression replay. Record reachable and excluded cases and rationale. Bound steps, repetitions, elapsed time, resource use and side effects. Distinguish pure model, mocked provider, packaged browser, physical browser and authorized live provider evidence; never imply equivalence.

## Existing interfaces and safety
Map actions to registered API methods, shared validators, production handlers and native interactions; list missing capabilities. Expand existing interfaces only under separate approval, not new API families or parallel engines. Honor user consent, browser trusted gestures, account scope and secret handling. Use isolated synthetic fixtures by default; no unauthorized live mutations, credentials in evidence or destructive testing of real user data.

## Replication package
Use journey.json, fixture.json (or catalog reference and hash), environment.json, expected.json, observed.json, evidence/ and findings.md. Record exact source/package digests, browser/OS/runtime versions, fixture and protocol versions, seed, resolved actions, timings, actual errors, assertions, independent output evidence and artifact hashes. Sanitize secrets and identifiers. Preserve a minimal reproducer and original journey. Report blocked/unrun cases explicitly. A second laboratory should be able to reconstruct and verify the same experiment without private conversation context.

## Next document work
Define machine-readable schemas and action/fixture catalogs; map existing APIs and browser constraints using 1.0.5 agent-surface audit when available; specify independent oracles, coverage metrics, campaign bounds, reproducible package and acceptance format. Review specification before authorizing runner implementation. Keep documentation changes separate from product repair.
