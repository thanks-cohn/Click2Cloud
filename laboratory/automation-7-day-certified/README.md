# ReDown Automation-First Architecture and Seven-Day Endurance Laboratory

Design version 0.1 — 2026-12-10; status PROPOSED, not implemented or certified.
Canonical entry point for this separate design branch. Source baseline: completed 1.0.20 delivery 631e59c690c81049f51f063ca7253979012eb29a, qualified runtime d0d2d3857811c4080af9c0c6f21cb447fb988f9c. Base v4 historical reference fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4. Campaign VIII (.21) is running separately; consume its actual verified contracts when available, not predicted results. [Current Version](../agent-native/CURRENT-VERSION.md) remains authority for existing product. [Campaign VIII request](https://github.com/thanks-cohn/Click2Cloud/blob/c2aa3911a873e839e91249f566a7e8c289992d08/laboratory/CODEX_CAMPAIGN_VIII_VERSIONED_LOGIC_EXTRACTION.md).

**Everything should always be organized in the best manner possible, according to first principles, best practices, and standardized engineering formats and principles.** Preserve working behavior. Repair, not reinvent. Simple operations must not fail. Knowledge must compound, not redundant data.

## 1. Goal and boundaries
Design a future minimal ReDown to be understood, operated and verified from the beginning. Product, canonical behavioral knowledge and external laboratory form a closed feedback loop. Human and agent use the same real controls; observations are structured, scoped and independent where needed. No implementation of alternative product or live deployment is authorized by this design commit. No changes to production, protected Worker, existing qualification or Campaign VIII; no automatic execution, installation, credential access, publication, or physical-machine configuration. Future implementation and operation require owner approval, pinned candidate, explicit machine and destination consent. Keep the external laboratory outside the shipped extension and no new general-purpose execution endpoint.

## 2. Product architecture (future, proposed)
| Layer | Owns | Depends on / supports | Boundary and acceptance |
| --- | --- | --- | --- |
| Contracts | Versioned manifest, event, state, action and receipt schemas; invariants | Extracted Screenshot/Right-Click and shared requirements; all layers | Pure data; stable IDs; compatibility and clear unknowns |
| Deterministic core | Eligibility, route selection, plan, validation and decisions | Contracts; supports GUI and operation machine | Same inputs produce same decision; no DOM, network, wall clock or hidden state; injected time/identity where needed |
| Durable operation state | Config revisions, operation identity, lifecycle, commit, reconciliation | Core and storage boundary; supports safe restart | Single owner per truth, atomic or explicitly fenced transitions, idempotency and unknown outcomes |
| Authority | Exact actor, gesture, scope, destination, consent | Contracts and current binding; guards effects | Deny stale/unauthorized action before effects; not inferred from visibility |
| Effect adapters | Chrome capture/native menu/downloads, Local and separately approved providers | Authority, admitted plan and state; returns effect evidence | Typed bounded calls, timeouts, no silent retry of uncertain writes |
| UI | Accessible Shelf, rules, manifest controls, native menu and feedback | Core decisions, state projections, authorized actions | Semantic names/roles, stable locator mapping, keyboard paths, no automation-only bypass |
| Observation | Bounded health, transition observations, traces and receipts | Actual owners; supports diagnosis and external controller | Read-only by default, no duplicated truth, no secrets, no effect on liveness or outcome |

Layer dependency direction is from presentation/adapters toward explicit contracts; runtime event cycles are real and documented, not disguised imports. Admission and outcome are distinct. Prefer independently testable pure decisions; extract necessity, optionality and source-backed behavior from VIII rather than presuppose any implementation can be removed. Local-only right-click and screenshot are first profiles; add one remote, then multiple only after conformance. Preserve essential failure/recovery/security semantics. Design each feature with purpose, rationale, dependencies/reverse impact, state and error tables, versioned docs, observations and independent conformance tests before declaring complete.

## 3. External laboratory architecture
```mermaid
flowchart TD
  K[Versioned contracts and scenario catalog] --> C[Coordinator: plan, budgets, assignment]
  C --> R[Per-machine local runner]
  R --> A[Physical mouse and keyboard controller]
  R --> O[Read-only observation adapters]
  A --> B[Actual Chrome and installed ReDown]
  B --> F[Controlled fixture websites]
  B --> D[Isolated test destinations]
  B --> O
  F --> V[Independent oracle]
  D --> V
  O --> J[Local action and evidence journal]
  V --> J
  J --> Q[Qualification and regression review]
  Q --> K
```
Coordinator issues only immutable approved scenario IDs and bounded parameters (not arbitrary remote commands), collects status and artifact manifests, does not directly inject clicks or act as authority. First iteration can be manual assignment and local file-based evidence; a server is not required. Per-machine runner persists local journal, uses monotonic timing plus UTC timestamps, seeded scheduling, bounded action deadlines, target allowlist, focus checks and fail-safe. No dependence on continuous coordinator connectivity; finish only preapproved safe steps or stop on lease expiry; never silently repeat a possibly effectful action. Restart reconstructs pending actions from journal and reconciles before replay. One interactive runner per isolated desktop, no control of personal sessions. Machine identity, OS/browser versions, display scaling, locale, actual shortcut allocation, extension/package fingerprint, resource budgets, fixture and scenario digests recorded before start.

## 4. State-aware interaction and observability
| Surface | Intended mechanism | What it proves / does not prove |
| --- | --- | --- |
| Physical desktop | PyAutoGUI mouse, keyboard, screenshot; fail-safe enabled | Actual delivered interaction attempt; not application receipt |
| Native accessibility | Windows UI Automation, stable role/name/focus where available | Actual exposed control; native menu visibility distinct from ACK |
| DOM/accessibility tree | Scoped inspection of controlled pages and extension views | Semantic locator, enabled/visible state, geometry; not actual native menu |
| Trusted observation | Existing capabilities/health/trace/config/menu ACK/receipt routes where authorized | Owner-reported state and bounded observations; not independent effect |
| Recorder | Bounded structured events, attempt/operation/generation IDs | Causal evidence with gaps and correlation uncertainty |
| DevTools | Short-lived, separately labeled diagnosis | Exceptions and contexts; attachment can change worker lifetime, no persistent debugger in ordinary qualification |
| Independent oracle | Actual file reopen and hash; cloud exact readback with separate authorized observer; screenshot visual/dimension oracle | Effect and content verification scoped to actual observed output |

Use real GUI for user journey certification, not direct effect API in place of a click. APIs are allowed only as explicitly scoped observation or distinct separately labeled interface tests. No unrestricted eval or debugging listener, no bypass of user gestures or authority. A controller may observe its own action history and runtime state, never grant itself extra authority. Existing Python Lab has limited authorized methods, not general API forwarding or Local filesystem control. If an observation is unavailable, record UNKNOWN; do not fake it or install additional privileges silently.

Action loop: preflight window, build, fixture identity, expected state and permission -> obtain semantic locator (physical fallback only with known target and confidence) -> record action intent -> perform mouse/keyboard once -> observe matching event, state and receipt with bounded wait -> verify actual effects with independent oracle -> compare expected outcome -> record terminal result or reconcile/stop. Avoid busy polling, arbitrary sleep as proof, background debugger keepalive and unattended ambiguous menu clicks. Trace IDs are scoped per run/operation; associate timestamps only when attribution is unambiguous. Use state transitions rather than fixed sleeps, with explicit deadline and gap reporting.

Proposed event envelope: schema/version, machineId, runId, sessionId, scenarioId, actionId, operationId (nullable until actual correlation), native generation, UTC timestamp and local monotonic time, source/evidence tier, stage, expected/observed state, typed result code, correlation status, independent oracle reference, artifact hash, privacy classification. Never collect credentials, cookies, personal URLs, raw profile data or unbounded console output. Reuse actual product receipt IDs and canonical research schemas; do not invent a new product truth store.

## 5. Controlled fixture sites and manifests
Create deterministic versioned sites with fixture IDs, source bytes, MIME types, expected SHA-256, dimensions, version, generator/seed and safe local or owner-hosted origins. Own content only. Proposed pages: gallery (thumbnail vs full image), expandable images, linked images, file links, video/audio supported contexts, screenshot calibration (visual markers), dynamic/lazy loading, SPA navigation, responsive/zoom, frames, redirects, missing/slow resources, duplicate names, bounded large files. Expected source selection must come from extracted contracts, not assume a thumbnail and expanded image are identical. Screenshot verification accounts for viewport, scaling, rendering variability and known visual markers; use exact pixel hashes only where deterministic and justified. Host logs provide independent source-request evidence. Fixture server does not implement ReDown behavior or manufacture success. Controlled fault cases are separate from normal user workload.

Use both official manifest formats from Campaign VIII as immutable inputs. Include Local, single/multi destination, website/shortcut, dedup, Simple/Narrow/Depth/Flat where applicable, legacy, boundary and invalid profiles. A Menu Manifest and Screenshot Manifest have different scopes; do not assume all providers or preferences are representable by both. Each fixture has version, hash, validity expectation, normalized configuration, affected routes, intended effects, no-effect expectation for invalid inputs and round-trip oracle. Multiple approved manifest configurations each day, both formats across the shared cohort; deterministic schedule and recorded seed. Preview/confirm via real UI where available, verify commit and native generation, exercise selected workflows, export and compare semantically (account for regenerated IDs). No real provisioning or destructive Undo without separate safe fixture and authority.

## 6. Six-machine design and daily work
[Proposed machine plan](plan.json) is a design record, not runnable automation. All six share a daily ordinary-user baseline. Each specialist adds targeted coverage without replacing shared baseline. One machine stays available and runs realistic browsing and idle cycles through a continuous 168-hour window; five run at least 2 hours of active session daily for seven calendar days (14 hours each); 238 scheduled machine-hours total, not 238 hours of constant clicking. Machine 2 explicitly exercises ordinary Chrome close/reopen and daily restart as scheduled. Continuous machine allows natural service-worker dormancy and resumption; unplanned browser/process or controller failure is not hidden by automatic rescue. Stress/fault lane separate; planned restart tests on specialist machine cannot erase natural failures.

Illustrative 120-minute session: startup 10m; galleries/expand/right-click saves 20m; navigation/tabs/screenshots 15m; approved manifest 15m; idle/browse 15m; additional manifest/destinations/menu routes 25m; inspect outcomes 15m; reconcile and close 5m. Vary timing and paths reproducibly; no high-rate synthetic click storm. Establish per-scenario daily count targets and per-machine coverage after a one-machine pilot, freeze before certification; no post-hoc lowering. Track wall-clock availability, scheduled and actual active/idle minutes, attempted/completed/failed/uncertain/skipped actions, distinct manifest/route/context coverage, resource trends, independent verification and gaps. Six actual hosts, not six VMs on one host substituted without disclosure.

## 7. Safety and resources
Dedicated test OS user and Chrome profile, synthetic data, exact approved fixture origins and owned isolated test destinations, separate test credentials only when expressly authorized. Never alter personal profile or downloads. Explicit local operator start, stop/pause, PyAutoGUI fail-safe, watchdog that stops rather than silently repairs, foreground window guard and focus check before every action. Screen lock/unavailable display -> safe pause or stop; no bypass. User input or unexpected modal -> stop. No automatic unlocking, privilege elevation, disabling security or unapproved remote access. Machine must have adequate disk headroom; do not deliberately fill a drive. Per-run/per-action files, bytes, network, CPU/memory, runtime, cost and log budgets; owner-approved cleanup only inside test roots after evidence finalized. Retain compact success records; bounded diagnostic capture around failures, no continuous personal screen recording. Freeze numeric per-host thresholds after pilot and before qualification; monitor idle/workload baseline and trend, peak and sustained growth. On exceeded budget, stop admission, reconcile and preserve evidence. Any unaccounted action, unauthorized effect or data loss is a critical failure. No need to keep service worker awake.

## 8. Seven-Day Certified — internal qualification, not external certification
Exact candidate package member hashes, build/runtime/source, scenario/manifest/fixture/contract versions and digests, oracle version, platform and qualification policy frozen before run. All six nodes pass preflight and a short representative pilot. Progression: one physical normal-user session, fault-detection negative controls, multi-host pilot, 24-hour trial, then new seven-day window. No evidence reuse as a substitute for new candidate execution. One 168-hour continuous window, five 2-hour daily sessions x 7 days, shared workflows across all; verify actual measured coverage and required durations, not merely scheduled hours. No persistent debugger in normal cohort, no hidden keepalive. Every planned action has terminal disposition, complete required scenario coverage, independent effect verification or explicit no-effect oracle, and health/trace gaps accounted for. No unexpected incorrect/missing/duplicate/unauthorized effects, corruption, unresolved critical failures, unexplained interruptions, unplanned manual rescue, or exhausted resource budget. Expected negative tests pass only if predicted safe rejection/recovery and no unintended effect independently verified. Uncertain effects block certification. Any gap or interrupted continuous requirement invalidates the relevant claim; no stitching time across runs. Predeclared permissible transient failures and recovery limits (if any) must be approved and frozen after pilot; baseline proposal is zero unexplained unexpected failures.

Result states PROPOSED, NOT_RUN, RUNNING, INCOMPLETE, FAIL, PASS. Only PASS with all predeclared gates and owner review may receive the exact-scope internal Seven-Day Certified designation. A new build requires new qualification; old evidence stays historical. Include actual duration, operation counts, scenario coverage, failure taxonomy, resource trends, machine configurations, artifact manifest and gaps. Report rate denominators and uncertainty (correlated repeated operations do not establish a population failure probability). No claim bug-free or third-party certification. Never manufacture certificate from source inspection or schedule.

## 9. Existing assets to reuse (not new qualifications)
| Asset | Use and limit |
| --- | --- |
| [Current Version](../agent-native/CURRENT-VERSION.md#pyautogui), [journeys](../agent-native/journey-groups.tsv) | Existing locator candidates and scoped evidence; physical PyAutoGUI unqualified |
| [Operation reference](../agent-native/REFERENCE.md), [API reference](../../docs/api/API-COMMAND-REFERENCE.md) | Actual route, capability and observation contracts; no public listener |
| [Recorder host](../../src/recorder/host.mjs), [Python Lab](../../src/chrome/python-lab/session.mjs) | Existing bounded observations and authorized native interface; inspect consent and limits |
| [Historical Live Python Lab](../../11.25.2026/live-python-lab/HANDOFF.md), [endurance manifest](../../11.25.2026/live-python-lab/manifests/endurance.json) | Existing runner/fixtures/workload schema, resource/evidence and read-only reconciliation patterns; legacy manifest is 900-second draft, not seven-day qualification |
| [Script_belongs_here](../agent-native/Script_belongs_here.md) | Canonical instrument registry; register future qualified instruments here rather than rival registry |
| [Campaign VII owner collector](../agent-native/campaign7/owner_status.py) | Existing manual availability observations; not a physical automated runner |
| [Release register](../../RELEASE-REGISTER.md) | Existing standing and historical reference authority; no release changes here |

Reuse before build. Each addition must record what it does, necessity, dependencies/supports, boundary, exact version and evidence; prefer existing Python/Node/Git and established interoperable formats. Keep this design distinct from actual current runtime claims.

## 10. Implementation gates and roadmap (future authorization)
1. Consume completed VIII extraction and resolve necessary source/manifest/authority unknowns. Approve minimal profiles and observation contract before writing a new product. Keep reference behavior and candidate distinct.
2. Qualify existing instruments for read-only observation and safe desktop access, design action journal and independent oracle, test false success detection and missing evidence, prove debugger-free behavior.
3. Implement only approved fixture sites and external runner in nonshipping scope; validate schemas, deterministic seed replay, focus/stop/lease/recovery controls and cross-machine privacy. No effect on current production.
4. Separately authorize minimal ReDown reference implementation after contract review; test pure core and actual adapters with shared independent conformance vectors. Start Local-only, expand deliberately. Never assume smaller is more stable.
5. One-host physical qualification; freeze actual machine capabilities, budgets and case coverage; two-host then six-host pilot.
6. 24-hour trial; fix confirmed defects only in separately approved candidate, rerun applicable regressions, freeze new candidate.
7. Seven-day qualification using frozen plan and exact candidate. Independent verification; owner review; retain scoped results and counterexamples.
8. Each validated new capability joins canonical documentation and regression suite. New discoveries update the versioned knowledge, dependency and reverse-impact map, and the next approved investigation. No undocumented changes.

Open decisions: exact OS/hardware on each of six machines, interactive desktop availability, test-only profile/destination approval, candidate minimal feature set, observation method accessibility, fixture hosting, allowed provider cost, resource/latency thresholds, per-day case minima and certificate policy approval. All remain explicit blockers to physical certification, not to design review. This branch is a proposed architecture and plan; no runner, fixture server, alternate product or seven-day execution has been installed or certified.
