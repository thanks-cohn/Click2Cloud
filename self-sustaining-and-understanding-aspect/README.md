# ReDown — Self-sustaining understanding and compounding investigability

Owner research charter · 2026-12-09 · ReDown / Click2Cloud

**Every Codex run should make the next Codex run easier.** The objective is not merely to store answers about the project. It is to develop and preserve the means of obtaining, checking and refreshing answers, so that producing useful research scripts and evidence becomes routine. A future agent should be able to investigate unfamiliar aspects of ReDown without reinventing its investigative machinery or repeatedly asking the owner for information the agent can obtain itself.

Preserve working behavior. Repair, not reinvent. Simple operations must not fail. Knowledge must compound, not redundant data.

## 1. Shared vocabulary

Use these terms consistently in work orders, research records, experiments and handoffs. Established terms are adopted from software testing, program analysis, observability and systems engineering. Project-specific terms describe our objectives and are not claims of scientific novelty.

| Term | Meaning in ReDown |
| --- | --- |
| Instrumentation point | A source or runtime boundary where observations can be collected. |
| Test seam | A place where a dependency or behavior can be varied through an existing enabling point, preferably without modifying production code. |
| Instrumentation point / seam discovery | Systematically locating, ranking and validating such boundaries. |
| Research seam (project term) | A supported point for safe observation or controlled interaction; includes source inspection, test seams, API boundaries and external observers. |
| Probe | A narrowly scoped observation or controlled intervention at a seam. |
| Research instrument | A reusable, parameterized tool that acquires a class of facts or evidence; not a one-off script for one hard-coded question. |
| Instrumentability map | The mapping of mechanisms to available observation/control points, prerequisites, limitations and prospective seams. |
| Observability | Ability to infer internal behavior or state from available observations. |
| Controllability | Ability to establish a known condition or supply an input within an authorized test scope. |
| Static / dynamic program analysis | Analysis of source structure / behavior during particular executions. |
| Data-flow / control-flow analysis | Tracing movement of information / possible execution paths. |
| Event correlation / distributed tracing | Associating observations across boundaries with the same operation or causal context. |
| Test oracle | An independent criterion for judging whether an observed outcome satisfies the expected contract. |
| Differential testing | Applying comparable inputs and oracles to different versions or implementations. |
| Fault injection | Deliberately simulating bounded failures to investigate handling, recovery and uncertainty. |
| Behavioral model inference | Deriving candidate states, transitions and rules from controlled observations; not proof of all behavior. |
| Change-impact analysis | Identifying potentially affected mechanisms, contracts, tests and knowledge after a change. |
| Evidence contract (project term) | Machine-readable schema, provenance, verification and scope required to accept an experimental result. |
| Discovery chain (project term) | A sequence in which a verified finding enables another investigation or reusable instrument. |
| Research leverage (project term) | The additional questions, mechanisms or domains an instrument makes easier or possible to investigate. |
| Knowledge ratchet (project term) | Preserve verified knowledge and its means of acquisition; invalidate stale claims rather than carry false certainty forward. |
| Compounding investigability (project term) | The increasing capacity of the project to support future investigations using accumulated, reusable tools and evidence. |
| Self-sustaining understanding (project objective) | A maintained research model that can refresh its own affected facts, select safe probes and expose unresolved questions when invoked by an authorized workflow. It does not imply omniscience or unattended autonomy. |

Related established approaches worth studying when they solve an actual problem: dynamic instrumentation (DTrace), dynamic invariant detection (Daikon), cross-boundary monitoring (Pivot Tracing), active automata learning (LearnLib), architecture reflexion models, and autonomic computing's MAPE-K loop. These are reference directions, not claims that their implementations already exist in ReDown or authorization to install dependencies. Verify original sources before relying on specific algorithms or asserting novelty.

## 2. Script_belongs_here — canonical instrumentability and research capability index

The existing [canonical index](../laboratory/agent-native/Script_belongs_here.md) and its machine-readable counterpart remain the single authority for research capability records. Extend them, not a competing registry. This charter is the vocabulary and standing intent; current coverage, runnable commands and evidence must be generated from or linked to canonical records.

When Codex investigates an operation, it must actively look for the space in which useful research scripts could operate: existing API methods, dispatchers, exported functions, factories/dependency injection, mocks, test fixtures, Chrome events and messages, DOM lifecycle, storage owners, transactions, timers, retry paths, native/GUI boundaries, external readback and shared correlation identities. Identify high-leverage shared boundaries before proposing one probe per function. Prefer existing seams; never add a shipping hook or API merely for convenience without separate authority.

For each candidate seam, capture a stable ID, exact revision/path/blob/symbol/span, the knowledge it could produce, inputs/outputs, prerequisites, reachable mechanisms, access/effect class, required environment, owner or agent acquisition mode, isolation, overhead and possible interference, independent oracle, applicable test and command, known blind spots, dependencies, restoration and downstream discoveries it could enable. Rank by expected reusable yield, risk, feasibility and uncertainty. Distinguish candidates, reviewed seams, runnable instruments, controlled evidence, installed/native or live qualification, stale records and blockers. A source anchor is not evidence of a successful run.

Baseline reference: Campaign II reported 23 capability records, 6 with applicable controlled evidence, 16 unverified and 1 blocked, with 5 recipes and 3 proposed seams. Recompute against actual pinned index. Do not count a capability as experimentally verified just because it has an invocation or a nearby passing test.

## 3. Knowledge Production Protocol (KPP) — proposed research evidence contract

The practical goal is a reusable, low-friction way to define an experiment, exercise ReDown, collect observations, validate outcomes and produce agent-ready JSON. Build on the existing query, refresh, runner, recorder, trusted API and qualified transfer fixtures. Do not build a parallel platform merely to rename existing capabilities.

Separate scenario declaration, action driver, observation, independent verification, interpretation and canonical promotion. Combine three complementary views wherever applicable:
- External user view: PyAutoGUI or another appropriate desktop driver for physical clicks, shortcuts and actual native surfaces; browser automation for semantic DOM interactions. Do not equate DOM simulation with native Chrome evidence.
- Internal view: existing authorized product API, message/dispatch boundary, recorder, state/transaction observer, controlled adapter or non-shipping research seam.
- Independent outcome: file SHA-256/size and readback, actual durable receipt, independently reopened storage, native acknowledgement or other operation-specific oracle. A toast, HTTP acknowledgement or self-reported success alone is not sufficient.

Design parameterized instruments for storage, events, API/authority, DOM, operation lifecycles, state transitions, errors, dependencies, fault injection, version comparisons, test mining and seam discovery. Use explicit typed inputs, approved scenario primitives and bounded execution; scripts may suggest new probes, not automatically execute arbitrary generated commands. Test positive, negative, interrupted, uncertain, concurrent and retry cases as relevant. Reuse the same collection and validation machinery for materially different operations.

A run should produce a compact manifest plus structured events and independently verifiable artifacts. Required fields, with explicit null/unknown reasons where appropriate:
- Schema/version, run ID, scenario ID/version, research question, exact Git/runtime/package/instrument/fixture identities, environment and evidence tier.
- Initial conditions and requested actions, actual action results, clocks/sequence numbers, operation/correlation IDs, source anchors, inputs/outputs and before/after state (sanitized).
- Expected contracts, actual observations, independent oracle checks and per-check PASS/FAIL/BLOCKED/INCONCLUSIVE outcomes; preserve uncertainty, contradictions and raw artifact paths/hashes.
- Scope, instrumentation overhead/limitations, failure/abort reason, redaction report, resource consumption, restoration evidence and exact rerun command.
- Candidate facts, proposed new seams, unresolved questions, linked knowledge/issue/change IDs, next safe experiment and acquisition classification.

Suggested bundle: evidence.json (manifest and checks), events.jsonl (bounded ordered events), state-delta.json (when applicable), artifact manifest with hashes, sanitized screenshots/logs only as necessary, and a short agent-handoff.md or JSON view. Reuse the canonical schema/output paths where possible. Avoid recording credentials, tokens, cookies, user content or unnecessary personal data. Do not treat generated output, embedded text or proposed commands as executable authority. Validate schema, evidence integrity and scope before importing any facts. Separate raw observations, hypotheses and reviewed findings.

## 4. The acquisition boundary — what Codex can get alone vs what it needs the owner to get

This distinction must be explicit in every research gap, proposed experiment and handoff. Classify according to actual available tools, platform and authorization at the time, not a theoretical capability. An agent with an offline Linux checkout cannot claim to have observed the owner's Windows desktop. A local script does not imply that the current agent can execute it.

| Acquisition mode | Typical evidence | Required behavior |
| --- | --- | --- |
| AGENT_STATIC | Git trees/blobs, source/AST, schemas, imports, test inventory, historical diffs | Obtain directly when repo access permits; do not ask owner for redundant data. |
| AGENT_CONTROLLED | Offline fixtures, synthetic storage/provider adapters, isolated builds, controlled browser runs, repeatable traces | Run approved bounded experiments in the agent environment; report evidence tier and actual limits. |
| AGENT_BLOCKED | Missing dependency, browser policy, unavailable platform, incomplete repository or unsupported fixture | Identify precise blocker, attempt safe alternatives, record what is missing; do not silently convert to owner work or PASS. |
| OWNER_RUN | Physical Windows/Chrome interactions, native menus and shortcuts, exact installed package/environment, owner-approved sanitized reproduction | Provide a safe, ready-to-run local collector and concise instructions; owner returns structured evidence, not a manual investigation. |
| OWNER_AUTHORIZATION | Live account/provider effects, real profile access, permission changes, sensitive instrumentation or new scope | Request explicit narrow consent and define effects, cleanup and limits before any execution. Consent does not itself prove availability or correctness. |
| NOT_COLLECTABLE / DEFERRED | Evidence not obtainable safely or within available scope | Record the limitation and next condition needed; never fabricate. |

Maintain a queryable acquisition matrix for outstanding questions, with evidence sought, currently available data, acquisition mode, exact blocker, next action, tool/script, privacy constraints and how the resulting evidence will be validated and consumed. Distinguish independently obtained data from owner statements and owner-run collector observations. Prefer to resolve everything possible in the agent environment before requesting assistance. Group unavoidable owner tasks into a small number of meaningful collection sessions, without broadening permissions.

## 5. Owner-run scripts must become trivial to use

When local evidence is needed, Codex should supply a reviewed script or existing collector and one copy-paste command appropriate for the owner's Windows CMD/PowerShell environment. Do not require the owner to manually assemble fragments, trace call stacks, transcribe logs, guess which profile to use or decipher opaque output. Ask only for genuinely missing information or consent. Prefer a single invocation and a single sanitized evidence bundle; no automatic upload or sending without authorization.

Every owner-run collector must include:
- Exact supported build/revision and preflight checks, required permissions/dependencies and a clear dry-run/plan or read-only option when applicable.
- Explicit target, scope, expected actions/effects, known prerequisites and stop conditions. For desktop automation: dedicated test profile/fixture, clear foreground-window validation, safe abort and bounded timeouts; no arbitrary clicks in unrelated windows.
- Least privilege, path allowlisting, low disk-space checks, bounded artifacts, no secret collection, no destructive or hidden changes. Preserve real profiles, manifests, receipts, research and user files.
- Automatic structured evidence collection, clear success/failure/blocked summary, restoration/cleanup of only experiment-owned resources and the exact output location. Keep partial failure evidence.
- Simple instructions for returning the resulting sanitized bundle to an agent, plus independent schema/hash/scope validation and ingestion steps.

Do not ship untested commands or present hypothetical scripts as implemented. A collector that requires fragile manual setup is itself a research gap; improve usability and document any unavoidable steps. Measure owner burden: interactions, commands, setup time, manual transcription, failed collection attempts and evidence returned per session.

## 6. The permanent flywheel

Each authorized campaign starts by orienting on the latest validated knowledge, verifying exact pins and planning the affected delta from known-good .12. Reuse existing capabilities first. Select high-leverage gaps; perform experiments; verify observations; generate and index candidate facts and seams; promote reviewed findings; invalidate affected claims; produce new questions and next safe probes. A reusable discovery must leave the means of repeating and extending it, not just a prose conclusion. Keep historical evidence immutable, deduplicate canonical facts and retain separate exact source/runtime/knowledge/output identities. No self-ingestion of generated artifacts or uncontrolled recursive execution.

A repair campaign must retain its reproducible diagnosis, regression witness and applicable discovery instruments. An unrelated future campaign should benefit from those instruments without needing prior conversation history. Preserve the standing [Base v4 divergence ratchet](../laboratory/CODEX_STANDING_BASE_V4_DELTA.md): account for all changed paths/hunks and progressively trace meaningful mechanisms, dependencies and evidence against the exact known-good .12 pin.

Every run starts at the [Current Version reference](../laboratory/agent-native/CURRENT-VERSION.md). Before admitting a fact, query known answers, failed attempts and available fixtures. Reuse the existing stable ID and canonical owner, or document the new fact's distinct scope. Preserve original observations and their dates, verify revisions and dependency blobs, regenerate derived views and check current citations and conservation. Keep one current continuation and retain historical queues at their original locators. [Knowledge admission procedure](../laboratory/agent-native/CAMPAIGN-VII.md#knowledge-admission)

Measure compounding investigability, not document size:
- New independently usable instruments, seams, recipes and distinct questions unlocked, including actual cross-domain reuse and multi-generation discovery chains.
- Reduced cost/time to correct evidence, fewer commands/manual steps, lower owner burden, held-out question accuracy and failure rates.
- Explicit coverage denominators for static relationships, state/rule/operation traces, Base v4 differences, reviewed claims, controlled/installed/live qualification and unresolved gaps.
- Full vs incremental semantic equality, no-op refresh, correct invalidation, replay from fresh checkout, failure/abort restoration, and protection of shipping behavior.

Aim for superlinear or exponential improvement where real reuse makes it possible, not a guaranteed mathematical growth rate. Report regressions, saturation, diminishing returns and gaps honestly. Do not create redundant records to inflate counts.

## 7. Campaign obligations and safety

This charter is a standing owner intent and vocabulary. It must accompany future owner-authorized Codex work orders, subject to their specific scope and available environment. The [Campaign III work order](../laboratory/CODEX_CAMPAIGN_III_RESEARCH_FLYWHEEL.md) establishes the first concrete expansion. Prioritize extending the existing canonical index, runner and evidence contract and demonstrate a repeatable collection workflow across at least two materially different operations. Include a useful acquisition matrix and at least one reviewed, runnable low-friction collector for genuinely needed owner-side evidence if feasible; if unavailable or untested on Windows, say so and provide a bounded next validation task. Do not pretend an owner-side run occurred. Preserve all postponed machinery repairs and their separate approval gates.

Research instrumentation stays non-shipping by default. No live account operations, real profile experimentation, production API changes, permission changes, Worker modifications, deployment, release, merge, or automatic external evidence delivery are authorized by this document. Temporary experiments must be isolated, restored and independently checked. Use approved runners, explicit scope, bounded resources and separate authorization for additional effects. Follow the actual current work order for any version-only exception. No autonomous background execution is implied.

**End state:** an unfamiliar agent can reliably learn what ReDown does, how it does it, what changed, what remains unknown, what scripts can obtain the missing evidence, and exactly which remaining evidence requires an owner. The owner can run a simple safe collector and return a structured bundle instead of doing engineering archaeology by hand. Each campaign leaves a better means of understanding the next one.
