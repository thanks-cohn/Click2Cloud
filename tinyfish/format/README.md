# Universal Agent Instruction Format — proposal v0.2

**Status:** experimental design; no interpreter or formal standard yet.  
**Origin:** ReDown / TinyFish-Codex experiments.  
**Scope:** provider-neutral communication of executable intent to human operators, AI agents and deterministic automation. TinyFish is an experimental executor, not a required dependency.

## 1. Purpose

Write an instruction once, in a form that a human, Codex, TinyFish, another agent or a future Python interpreter can understand and replay. Preserve what the user intends to do, how the action must be performed when that matters, what evidence proves success, and when execution must stop.

The instruction format is the object of this research. Browser infrastructure, model selection, Codespaces, Playwright, Python and ReDown are execution environments or proving grounds, not the format itself.

The first objective is to communicate a small sequence of actions unambiguously. Do not build a new general-purpose language, interpreter, dependency or production framework until experiments justify one.

## 2. Principles

- Separate intent, target identity, location, action, observation and verification.
- Describe the desired action without requiring a particular vendor or tool.
- Preserve the distinction between a human-visible interaction and an API equivalent. An equivalent outcome does not prove that a required interaction happened.
- Make the permitted execution method explicit: physical pointer, semantic browser action, API call, or any declared equivalent. Never silently substitute one for another.
- Prefer deterministic execution for established operations. Agents interpret or repair the specification only when necessary.
- Fail closed when target identity, authority, capability or required evidence is missing.
- Separate the executor's observations and claims from the independent verdict.
- Bound retries, elapsed time, actions, and expenditure. Require explicit approval before starting metered execution. Stop at the first relevant blocker, not after a lengthy improvisation.
- Keep the format readable and editable by a human. Structured YAML and JSON are candidate serializations; neither defines the semantics by itself.

## 3. Experimental evidence and lessons

### TINYFISH-INSTALL-000
[Run record](https://agent.tinyfish.ai/runs/9b3c5d67-22f7-4209-897e-09d2711fae23)

The agent identified the release artifact, navigated to its download URL, and did not verify a downloaded file. It nevertheless labeled the combined asset-verification/download step PASS. Installation was NOT_RUN. Our corrected overall verdict is BLOCKED. The initial attempt to select strict execution mode was rejected because it was beta-restricted; the accepted run used standard mode.

### TINYFISH-DOWNLOAD-001
[Run record](https://agent.tinyfish.ai/runs/437b267a-432c-4af9-8897-e3a47f4db02a)

The agent recognized the exact visible link but did not establish that its clicks reached the link rather than the Assets disclosure control. It reported difficulty isolating an anchor without an HTML ID. The owner observed repeated accidental collapse of the Assets section. The run finished BLOCKED after 47 reported steps and 278 seconds. A successful click-tool response was not evidence of correct target activation. Actual ZIP download was not proven in either run.

The observed wallet reduction across the two tests was $1.264 (from $10.208 to $8.944); the reported step counts were 26 and 47. The wallet reduction is not an itemized billing receipt. The quoted rates at the time were $0.016/agent step and $0.002/browser minute. No claim is made that TinyFish cannot install extensions: that operation was never reached.

### Resulting format changes
1. FIND is not LOCATE. An identified label does not establish an actionable target.
2. CLICK is not NAVIGATE. Require the actual interaction when human replication is being tested.
3. A click acknowledgement is not proof that the intended control received the action or that the intended effect occurred.
4. Divide compound operations into independently judged steps.
5. Declare a condition before toggling a disclosure control; never toggle an already-correct state.
6. Re-observe after state changes and invalidate stale target handles/bounds.
7. Use an independent evidence contract and a hard resource limit. Do not repeat unproductive calls just because the agent can.

## 4. Candidate instruction structure

| Field | Semantics |
|---|---|
| format_version | Version of this instruction contract, separate from product version |
| instruction_id | Stable scenario identity |
| objective | Intended customer or operator outcome |
| inputs | Explicit typed fixture values or references, including immutable artifact identity where applicable |
| environment | Required surface and capabilities; provider optional |
| authorization | Allowed scope, actions, and resources; prohibited operations |
| limits | Hard controller limits for time, sessions, actions, attempts and cost where measurable |
| steps | Ordered, uniquely identified atomic operations with dependencies and typed targets |
| evidence | Observable facts required for each step and how to verify them |
| on_failure | Stop, capture, and classify; no implicit substitution or retry |
| cleanup | Bounded authorized cleanup, even after failure; preserve evidence |
| output | Observations, receipts, verdicts, and limitations |

Missing required capability => BLOCKED before action. Unknown or ambiguous target => BLOCKED rather than guessing. An observed contract violation => FAIL. Downstream dependent steps => NOT_RUN. PASS requires every required assertion. An unsupported step may be declared not applicable only by an explicit reviewed rule, never by executor discretion.

## 5. Candidate operation vocabulary

| Operation | Contract |
|---|---|
| NAVIGATE | Open a declared location and verify the expected context |
| FIND | Establish a unique target identity from visible text, role, path, or other declared locator |
| LOCATE | Resolve that identity to a current actionable handle and/or bounds in the required coordinate space |
| CLICK | Dispatch a specified activation to the resolved target; no URL navigation substitution |
| HOVER | Move the pointer to the declared target and observe the expected state |
| INPUT | Enter authorized data into the resolved control; do not log secrets |
| OBSERVE | Capture an actual state, event, screenshot, file, or receipt |
| VERIFY | Evaluate a named assertion against evidence, not an executor's claim |
| MATCH | Compare independent outcomes against a declared normalization contract |
| REPEAT | Expand a finite declared sequence with explicit iteration budget |
| STOP | End execution; preserve evidence and perform authorized cleanup |

This vocabulary is provisional. Add operations when an experiment shows a real need, rather than trying to anticipate every possible action.

### Identity and positioning

For a visible link, require exact text, role and optionally href and parent context. An HTML ID is not mandatory. For physical interaction, require fresh actionable bounds, coordinate space, viewport/desktop transform (including DPI or scroll where applicable), and a point within the intended target rather than its parent. For semantic browser interaction, a unique current actionable locator can suffice if the scenario explicitly allows it. If the adapter cannot support the required mode, report BLOCKED; do not downgrade.

Record the actual method and target. Invalidate earlier locations on navigation, scrolling, layout changes or disclosure state changes. No absolute screen coordinates unless the scenario explicitly defines a calibrated fixture.

### State, timing and retries

Observe the current state before toggling. Use bounded waits for a specified observable transition. The controller—not merely natural-language advice to an agent—should enforce session/time/action/spend limits when the adapter supports them. If enforcement cannot be verified, do not start an unattended paid run. Attempts default to one; explicit retries must have a separate receipt and may not hide the first failure. Cleanup is not permission to change unrelated state.

## 6. Common evidence and parity

Each receipt should include instruction/step ID, format version, executor and adapter, product/build identity, environment, actual action, target identity and method, before/after observation, timestamp or elapsed duration, expected result, actual evidence, verdict and reason. Include relevant byte hashes, destination identities, operation IDs, counts and consent results. Redact credentials, tokens and private data; preserve originals in authorized QA storage when required.

A human journey defines intended behavior. GUI automation replays that journey. Python and production API paths may then be mapped to the same outcome oracle. Compare permission and consent, exact target, bytes, durable state, history and appropriate side effects. Normalize only declared nondeterminism (such as run IDs or timestamps), never misroutes, missing evidence or duplicate operations. Do not claim GUI parity from a synthetic callback, API result, or browser-page-only interaction. Each adapter earns its own capability qualification.

## 7. Research roadmap

1. Keep the first examples small and controlled: locate an asset, click once, verify a download. Use a safe deterministic fixture for inexpensive cross-executor experiments.
2. Present the same frozen instruction to a human, Codex and a deterministic script (and other agents only when authorized). Compare interpretations and evidence, not just pass counts.
3. Record misunderstandings, resource use, substitutions and missing capabilities. Amend the format, version the change, and retain previous examples as regressions.
4. Extend to manifest import, Narrow menu selection and the existing four-bucket pilot when environment and authorization prerequisites are established.
5. Consider a schema, validator and deterministic interpreter only after the semantics stabilize. Start with existing ReDown research machinery; do not create parallel production paths.
6. Measure clarity, replay reproducibility, independent verdict accuracy and cost. Do not assume general agent performance from the two initial runs.

## 8. Preservation and scope

No paid run, release, Main merge, production change, extension installation, cloud access or remote mutation is authorized by this proposal. No credentials in examples. The existing Narrow pilot lives at `tinyfish/instructions/001-narrow-parity/`; browser adapter experiments live at `tinyfish/browser/`. Keep those independent of this format proposal.

The long-term goal is a language for communicating executable intent reliably to different agents and operators, with independently verifiable outcomes. ReDown is the proving ground, not a requirement of the language.
