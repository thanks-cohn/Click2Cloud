# Campaign 005 — ReDown unified engineering reference, discovery and verification

Owner-authorized execution request, December 6, 2026. Not completed evidence.

## 0. Authority and protected baseline

Execute Campaign 005 ONLY. Campaign 004 (Universal Operational Accessibility) is preserved but not authorized to execute, resume, merge or complete in this round. Its existing evidence and access ledger are inputs, not proof of delivery. Missing programmatic access is a documented gap for later separately authorized implementation.

Repository: thanks-cohn/Click2Cloud. Request branch: codex/redown-agent-native-qualification. Create a new isolated branch, codex/redown-campaign-005, from the exact request-bearing revision containing this assignment, after verifying its shipped source matches synchronized runtime d2dda49245b12fad1a15a895c4709c3c2907d163 / graft-3 6107d8e55616c37c2c842c9dc07ffff0812cddba. Record exact source SHA, build inputs, package member hashes and inherited campaign status. Historical 1.0.9 Alpha 1 revision deadeed78990e575a176eb30af06b02936d2f271 is historical evidence only. Never mix facts from different revisions without explicit provenance. If the intended research branch already exists with divergent work, preserve it and report the conflict; do not reset it.

Production freeze: no changes to shipping code or comments, runtime behavior, permissions, manifest, assets, shipping dependencies, existing tests, interfaces, version metadata, release workflows or package inputs. Research-only documentation, extraction/index/query code, isolated fixtures and tests are allowed. No releases, tags, Main merge, force push, deployment, live provider mutations, metered services, credentials or customer data, real user profiles, or browser policy bypass. Check workflow triggers before pushing; do not trigger publication workflows. Preserve all other branches. Verify shipping source and package members against baseline before every milestone; report any non-reproducible build differences rather than pretending byte identity.

## 1. Objective and settled design principles

Deliver one neat, tidy, organized and efficient engineering environment for programmers, agents and authorized scripts to discover, understand, inspect, invoke, verify and maintain ReDown using its canonical machinery. The quality target is practical accessibility and discoverability comparable in spirit to mature projects, not a replica of their architecture or a claim of equivalent certification.

The principles are already selected. Apply them directly; no comparative research campaign, technology shopping, or imitation of external infrastructure:
- SQLite: precise testable requirements, traceability, independent verification and fault injection (https://www.sqlite.org/testing.html, https://www.sqlite.org/requirements.html).
- PostgreSQL: structured, queryable metadata and predictable reference organization (https://www.postgresql.org/docs/current/catalogs.html).
- IndexedDB: explicit operation contracts, state transitions, exceptional conditions and transaction semantics; distinguish standard guarantees from implementation assumptions (https://www.w3.org/TR/IndexedDB/).
- LLVM: predictable developer entry points, navigable source references and reusable test instruments (https://llvm.org/docs/).
- MongoDB and conventional technical documentation: version applicability, practical examples, reference organization and clear supported interfaces (https://www.mongodb.com/docs/).

Use conventional Markdown, stable identifiers, machine-readable facts, reproducible commands and existing repository conventions. Inspect README.md, AGENTS.md, engineering charter, Campaigns 001–004, existing documentation and laboratory/agent-native/ before extending anything. Reuse the existing atlas.tsv, state.tsv, access-map.json, topology.json, topology.py, query.py, tests and Python laboratory. Consult the pinned Zig donor e1f1634b693aae7e208921ec3d4caeafaf1efb02 only for a specific demonstrated missing capability; no separate donor research.

One authoritative model, one query entry point, one documentation hierarchy, reusable invocation and verification recipes. Existing compatibility files may be generated views or explicitly owned inputs; define their ownership and precedence. Do not create a second manually maintained graph, API, framework, service, database platform or documentation site. Prefer existing language runtimes and dependencies; only add a research-only dependency when a demonstrated gap cannot reasonably be met otherwise. Pin it separately, record the reason, license and cost, and ensure it cannot enter the shipped package. A local documentation build/index is sufficient; no hosted infrastructure.

## 2. Breadth-first inventory and source-linked knowledge

First establish independently derived inventories from the pinned Git tree and actual package/build inputs. Classify first-party runtime, assets, generated/vendor files, tests, documentation and research, with explicit exclusions and reasons. Cover Local, all Basic providers, R2, right-click, screenshots, History, Downloads, Queue, settings, navigation, auth, recovery, notifications, appearance, diagnostics and every transport.

Inventory discoverable files, declarations/functions, imports/exports, entry points, dispatch methods, message channels, DOM/Chrome events and listeners, state/storage keys, owners, adapters, permissions, errors, timers/lifecycle, HTML/CSS/fonts/images and manifest/dynamic resources. Then record discoverable relationships: calls, dependencies, event producers/consumers, state reads/writes, ownership, access routes, assets, contracts and tests. Record data/control flow and concurrency where useful to explain actual operations. Use source path, symbol, span, blob/revision and evidence class; stable IDs and typed relationships. Distinguish definite, possible, observed and unresolved relationships; dynamic dispatch and external boundaries must be explicit. Do not treat a file list as relationship coverage.

Define denominators and independent cross-checks before extraction. Separate discovery/classification, relationship resolution, callable access, fixture availability and verified outcomes. Count unresolved and excluded sites without turning them into successes. Target complete inventory of explicitly defined discoverable universes, not impossible exhaustive JavaScript behavioral proof. If the true denominator cannot be established, report it as unknown with the available lower bound and reason. Preserve breadth before deep investigations; prioritize consequential operations for detailed verification.

## 3. One usable query instrument

Extend the existing query.py interface; preserve existing commands and machine-readable compatibility. Provide a clear help/orientation entry point and predictable exact lookup by path, symbol, operation, feature, error, state, event, API, requirement and common aliases. Support dependencies/dependents, callers, state ownership, event chains, bounded impact paths, access routes, fixtures, coverage, unresolved sites and conformance. Use the same model for human-readable concise output and stable JSON for agents/scripts. Include exact revision, source locations, relationship direction, ambiguity, unknown counts, pagination and explicit truncation. Never silently substitute a similarly named operation.

Derive reverse lookups, reachability and diagrams from the same facts when useful; do not build graph infrastructure for its own sake. Use straightforward relationship traversal, source extraction and validation rather than mandatory new graph/query languages. Provide deterministic full rebuild and practical stale-fact detection. Incremental rebuild is desirable only if demonstrably simpler or faster; if adopted, prove equivalence with clean rebuild. Reject or prominently flag stale/cross-revision facts and dangling IDs; never present stale facts as current. Keep generated artifacts compact and avoid gratuitous duplication.

## 4. One official documentation hierarchy

Use existing README.md and AGENTS.md as entry points; preserve standing owner rules. README links to a concise quickstart, product architecture, version status and official reference index. AGENTS.md gives a short query-first orientation, canonical-owner discovery, protected boundaries, build/test commands and maintenance procedure. Do not require agents to reread all historical reports.

Organize existing docs into a navigable reference hierarchy without destructive relocation or broken links: getting started, how-to, operation/API reference, architecture and explanation, error/state reference, providers, Chrome boundaries, reliability/recovery, contribution and research. Use stable links and local search through the same index; a simple generated static reference is sufficient. Mark revision applicability, historical material, proposed contracts and supported current contracts. Do not invent licenses, support commitments or security contacts. No domain or deployment changes. Avoid restating machine-generated reference by hand.

For each operation provide canonical owner, exact invocation route and example (when accessible), input/output schema, prerequisites, authorization, side effects, errors, state/transaction boundaries, cancellation, concurrency, idempotency, durability, recovery and limits as applicable. Use concise decision/state tables for complex behavior. Assign stable IDs to actual owner-approved normative requirements; label observed behavior, defects and proposals separately. Trace requirements to source, fixtures, tests and evidence. No normative guarantees inferred solely from source.

## 5. Access, control and independent verification

Document every discoverable operational route, distinguishing trusted API, authorized Python bridge, module export, browser/human-mediated action, unsupported and blocked. Show exact supported commands and prerequisites, not merely registry entries or guessed APIs. Scripts and agents should be able to exercise all currently accessible machinery through existing authorized interfaces; Campaign 005 must not expand privileges, create blanket RPC, bypass consent or implement Campaign 004. Report inaccessible operations in a prioritized gap ledger with owner, evidence and proposed future work. Distinguish access from successful independent verification.

Reuse existing Python laboratory and fixtures. Add only research-side recipes/tests that invoke actual canonical owners through supported routes. Identify mocked boundaries, deterministic setup/teardown, independent oracles/readback, structured receipts and failure injection. No alternate implementation or circular tests. Use isolated synthetic data and explicitly authorized offline or controlled test environments; no real account writes. Record source-reviewed, controlled fixture, installed browser, live provider (historical only unless separately authorized) and unknown evidence separately.

Permanent architectural requirement: operations MUST NOT depend on optional notification/presentation availability. Map notification triggers, settings, lifecycle, renderer, priority, previews/dismissal and actionable buttons; buttons invoke existing authorized operations and do not own operational truth. Cover disabled notifications, missing/failed assets/renderers, bad quote data and delayed presentation in research tests or mark the gap. Browser consent remains required. No notification rewrite.

## 6. Acceptance by real engineering tasks and maintenance

Prove the environment is useful, not merely extensive. For each representative task, record exact commands, expected answer independently derived from source/evidence, returned source references, missing facts and time/read-volume cost. Compare with existing query tooling and ordinary source search using the same revision and fixed tasks; avoid answer-specific tuning. Include at minimum:
- Find a notification trigger, layout owner, preference, action handler and affected dependencies without changing production.
- Trace screenshot routing and verified result into History and Queue, distinguishing separate deliveries.
- Locate a History navigation/typography change and its impact.
- Find and invoke an existing authorized operation via Python or supported API in an isolated fixture; independently verify the result.
- Trace a storage/auth failure and recovery; identify blocked access and distinguish browser-owned behavior.
- Detect a changed source fact using an isolated synthetic change and show stale data cannot be mistaken for current.

Use a fresh-context reviewer or independent oracle when available. If unavailable, report NOT RUN; do not claim independence. Report tested platforms, tool versions, elapsed time, CPU/RSS where measurable, index size, retrieval cost and limitations. Supply reproducible Linux/Windows commands and distinguish tested from untested platforms. Use existing tools for validation; propose CI checks without editing workflows. Provide a compact machine-readable evidence manifest and sanitized evidence. No performance targets invented without baseline; report regressions and tradeoffs.

## 7. Milestones, completion and delivery

A: baseline, existing tools, inventory denominators and a minimal integration plan.
B: broad reconciled inventory and classified source relationships, explicit unresolved frontier.
C: working query/index, revision validation and representative lookup/impact checks.
D: organized documentation, operation/access/requirement/fixture crosswalk and reproducible recipes.
E: independent task trials, maintenance checks and final evidence.

Commit incremental milestones to the isolated research branch; keep each usable and preserve prior evidence. If scope or environment limits prevent completion, deliver the working subset plus exact known remaining denominators, unknowns, reason and next action. No indefinite research or speculative architecture. Do not declare all gates passed because a subset worked.

Report separate numerators/denominators per revision for inventory, classification, resolved relationships, callable operations, fixtures and verified effects. Report PASS/PARTIAL/FAIL/BLOCKED/NOT RUN with evidence, not self-reported counts. Explicitly report omissions, duplicate IDs, stale/dangling facts and negative-control results. Provide the exact entry point and practical command examples, final branch/commit, artifact paths, changes and proof of unchanged shipped source/package members. Deliver actual useful documentation and tools, not merely an audit report.

Success means an unfamiliar programmer, agent or script can quickly orient, search, understand, operate what is authorized and verify outcomes through existing ReDown machinery, with less rediscovery and no production burden. Extend before rebuilding; keep knowledge current and organized.
