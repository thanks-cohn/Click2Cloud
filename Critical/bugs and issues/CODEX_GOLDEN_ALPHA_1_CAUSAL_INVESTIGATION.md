# Codex assignment — Golden Alpha 1 causal investigation

P0 • Investigation only • November 29, 2026

Work exclusively on `codex/redown-11-29-2026-critical-default-save-regression`. Read [Golden Alpha 1 reliability objective](GOLDEN_ALPHA_1_RELIABILITY_OBJECTIVE.md), [original P0 report](P0_DEFAULT_SAVE_ACTIVATION_REGRESSION.md), [empty-account audit](P0_EMPTY_BUCKET_AND_DEFAULT_SELECTION_AUDIT.md), AGENTS.md and its vision-first reading list. This owner-directed investigation takes precedence on this branch over the general roadmap's next implementation task. No production repair without separate approval.

## 1. Recover the actual incident evidence

Inventory available sanitized diagnostic receipts, owner observations, actual loaded path/commit, browser and profile state, account/bucket state and environment. Recover the exact original Debug response (currently UNKNOWN); quote its message and code verbatim with provenance. If unavailable, identify the missing artifact and a precise method for capturing it on recurrence. Do not substitute the separate Rename `WORKER_SETUP_REQUIRED` response or native-menu audit. Preserve later successful save with popup open as a positive control.

## 2. Establish baseline and positive controls

Use pinned known-good `9119f6a22971d6ee234e166d432e6a3841742432` and candidate `8c3fd4d4b380049da8efb0e96404e242b225c326`. Verify source/build identity, profile and loaded extension path. Compare source changes and existing diagnostic routes. Trace the exact sequence from login through complete inventory, creation/reuse, suggested versus durable default, preparation, readiness, native ACK, admission, dispatch, readback, History and counter. Identify the actual Save control implicated. Compare successful and failing runs with matched initial conditions; use independent destination and byte checks.

## 3. Test discriminating hypotheses

Use existing bounded, isolated production-path fixtures, seeded scenarios and Laboratory where compatible. Vary one factor at a time before testing interactions: disk/quota/write failure, memory/commit pressure and worker lifecycle, timing/interleaving, immediate versus delayed first save, popup states X/Skip/Start Saving/untouched, fresh/established profiles, empty/one/multiple/public buckets, saved default, existing Worker, authorization and provider/network failures. Include cold/warm starts, restart, and Simple/Narrow/Depth where applicable. Preserve explicit configuration choices and denial controls. Do not exhaust the owner's disk or RAM or delete real account data. Use approved live tests only; distinguish actual OS/browser input and live provider evidence from fixtures and injected failures.

## 4. Require causal proof, not plausible closure

For each hypothesis record experiment, exact initial state, seed, environmental metrics, predicted observation, observed results, first divergent boundary, responsible source owner and confidence. Where possible reproduce a failure and remove/reintroduce the suspected condition under matched controls. Use independent evidence or an equivalent discriminating mechanism to establish causation. Distinguish causal mechanism proven in a fixture from attribution to the historical incident. If historical attribution is not proven, retain OPEN status and explicitly identify the next required observation. No "probably low RAM/storage" closure.

## 5. Deliverables

- Evidence ledger of the exact witnessed debug response(s), or a marked missing artifact and capture procedure.
- Comparative event traces for the initial failure and successful experience, or explicitly documented gaps.
- Hypothesis matrix with supported, ruled out within tested scope, or unresolved results.
- Root cause and minimal proposed repair, with evidence and impact assessment, or honest unresolved report.
- Reproducible commands, permanent proposed/test-only regression coverage using existing APIs and production mechanisms, and independent acceptance evidence.
- Clear handoff, exact commit, no speculative production edits, no unrelated roadmap advancement.

After separate approval of a proven repair, require positive and negative regressions plus actual installed Chrome/Windows and authorized live provider acceptance as applicable. Preserve candidate and baseline. No false claim of zero defects or guaranteed universal reliability.


## 6. Controlling branch-local forensic audit protocol

This protocol applies to this investigation branch alone. It is not a global policy change, a roadmap advancement, or authorization to repair production. Keep the pinned candidate, baseline tag, owner's installation and every other branch unchanged.

### The golden behavior: explicit positive control

The owner witnessed an ordinary save succeed while the Welcome to True Remote popup remained visibly open and untouched. No Start Saving, Skip, X, or additional Save click was necessary; the Shelf displayed "Saved and independently verified." This is the experience we wish to preserve and make ordinary for all supported customers. Establish independently what was actually loaded and saved; the screenshot and subsequent checkout confirmation are not by themselves independent byte readback.

The required product invariant is: install/connect and genuinely authorize → discover or create the intended destination under existing policy → durably establish the authorized, unambiguous default → prepare/reuse infrastructure → accept the original eligible right-click → verify the exact saved bytes and publish one completion. Informational popup interaction must be irrelevant. Genuine authorization, explicit choices where necessary and real configuration edits remain meaningful. No added customer ritual, unexplained wait, second click, false success, duplicate publication, or silent loss of admitted work.

Test fresh browser profile with established Cloudflare account separately from a genuinely virgin/empty authorized Cloudflare account. Include existing private redown, multiple existing buckets and alphabetical suggestion versus actual committed default, incomplete inventory and public/ambiguous selection cases. Do not infer that a virgin browser profile means a virgin cloud account. Preserve the successful candidate behavior, not the error.

### Preserve A versus B — experimental state custody

Before experiments record investigation HEAD, working-tree status, package/build digest and production-source diff against the pinned candidate. Use disposable isolated workspaces/profiles; do not reset the owner's data or modify the references. Preserve the original, unmodified starting condition A and the experimental modified condition B separately. For each run record exact source identity, browser/version/profile, sanitized account/inventory/default/Worker state, relevant authorization and readiness, disk/quota/RAM/commit metrics where available, input and expected destination/hash, seed, command, relevant timings and diagnostic provenance. Record the exact delta or patch, what was changed, why this change is necessary to distinguish the hypothesis, expected result, actual result, and how the state was restored. Verify restoration; run A again where feasible. Temporary test-only instrumentation or counterfactual source modifications must be isolated, reversible and excluded from production; no production modifications without separate explicit approval.

Prefer A → B → A comparisons and independent repetitions; use matched controls with the same source/build and initial conditions, varying one factor at a time before justified interaction tests. Randomize or balance order when useful to distinguish timing/warm-up effects. Avoid arbitrary exhaustive matrices; prioritize discriminating experiments based on the first divergent boundary. Reuse existing production APIs, test hooks and Laboratory; do not invent a competing engine. Record negative, contradictory, failed and inconclusive experiments, not only successes.

### Error dossier and causal proof

Produce a dedicated incident dossier that describes the witnessed failure, the exact original Debug message/code (UNKNOWN until recovered), why this failure is unacceptable to customers, its first divergence from the golden behavior, and its consequences. Distinguish the observed symptom (extra Save click), internal error, provider response and root cause. Do not import the unrelated Rename code. If historical evidence cannot be recovered, explicitly say so and supply the smallest practical capture procedure on recurrence.

For each credible hypothesis, describe the proposed mechanism and an observation that would distinguish it from alternatives before running the experiment. Trace the causal chain from trigger to affected production owner/state transition to customer-visible outcome. Determine whether the trigger is necessary or sufficient only within demonstrated conditions; do not infer it from correlation or a similar symptom. Test removal/reintroduction where possible, including whether it restores the untouched-popup success. If disk/RAM, distinguish actual measured pressure, quota or storage exceptions, eviction and delayed persistence; low free space by itself is not causation. If a race, identify competing events and ordering, not merely elapsed time. If confirmation logic, identify the actual gate and compare authorized states. Use independent readback and outcome counts.

### Required written findings: conditional claims backed by evidence

For every conclusion, write a plain-language conditional statement in this form, filling each field with evidence rather than speculation:

> If [exact initial conditions and trigger], then [precise observed outcome]. We have demonstrated [bounded causal finding] because [matched control, changed factor, first divergent boundary, repeated or reversal evidence, independent outcome and exact receipt references]. This explains [customer-visible symptom] through [responsible mechanism]. It applies to [tested scope]; [remaining uncertainties or counterexamples].

Also state the converse when tested:

> When [the condition is absent or restored], under [matched conditions], the golden behavior [does/does not] occur, evidenced by [receipts]. This supports [specific conclusion], but does not establish [untested generalization].

These are report templates, not findings. Do not claim the original incident was explained merely because a synthetic experiment recreates a similar failure. Distinguish a reproduced mechanism from historical attribution; mark the latter OPEN if the exact evidence is missing. No “probably RAM,” “probably storage,” or “could not reproduce” as closure.

### Deliverable package on this branch

Create a concise executive causal audit report and inspectable supporting artifacts under this critical issue directory (or a clearly linked evidence subdirectory):

1. INCIDENT_AND_GOLDEN_BEHAVIOR.md — exact observed error and successful behavior, customer impact, provenance and missing evidence.
2. EXPERIMENT_LEDGER.md (plus machine-readable manifests/receipts where useful) — starting and changed state, rationale, commands, exact deltas, predictions, observations, reversals and evidence paths.
3. CAUSAL_FINDINGS.md — conditional if/then/because claims, causal chain, hypothesis verdicts, confidence/limits, alternative explanations and historical attribution.
4. HANDOFF.md — exact branch/commit, unchanged production-source verification, tests and their evidence classes, next smallest discriminating experiment or minimal proposed repair for separate approval, and proposed permanent regression coverage.

Retain the original candidate and baseline. Demonstrate via Git diff that production code remains unchanged in the audit deliverable. Do not mark the issue resolved or advance the roadmap automatically. The audit succeeds by producing knowledge supported by evidence, not by inventing certainty or altering working software.

**Do not make the error a normal customer experience. Make the golden behavior the rule.**
