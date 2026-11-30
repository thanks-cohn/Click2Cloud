# Golden Alpha 1 — Make the successful experience the rule

Owner direction • November 29, 2026 • P0 qualification gate

## The outcome we are protecting

The owner regards Checkpoint 1 as a Golden Alpha 1 candidate because its later first-use experience was excellent: a save completed while Welcome to True Remote remained open, without clicking Start Saving, Skip, or closing the popup. The UI reported "Saved and independently verified." The local checkout was subsequently confirmed at `8c3fd4d`, version 0.3.24; exact loaded-path and independent provider evidence still require correlation.

The initial report that an extra Save click was required remains unresolved. Our goal is to make the good experience dependable for every supported, authorized ordinary customer, not to normalize, explain away or accommodate the failure. We aspire never to lose even one customer because this same unexplained failure returns. This is a product-quality objective, not a statistical guarantee of zero defects.

## Exact witnessed evidence

| Observation | Evidence |
| --- | --- |
| Initial failure | Owner reported items would not save unless Save was clicked to activate the default. |
| Initial failure debug response | **UNKNOWN — exact text/code not recovered.** Obtain the contemporaneous Debug/RAW receipt, screenshot or owner's exact quote. Do not invent or substitute a code. |
| Later success | UI displayed "Saved and independently verified" with welcome popup still open. |
| Separate Rename issue | Checkpoint 1 fixture reproduced `WORKER_SETUP_REQUIRED` and "This bucket has no ready file connection. Review this bucket in Remotes." before a Worker request. This is NOT established as the default-activation error. |
| Separate native menu issue | Previously reported menu disappearance and spontaneous recovery; not reproduced in Checkpoint 1 bursts. Not established as the same incident. |

Preserve the exact debug response verbatim with its operation ID, time, stage, build and context when recovered. Do not conflate a UI message, a provider code, and the internal failing boundary. Keep private diagnostic artifacts outside Git and use sanitized excerpts.

## The two questions are inseparable

Why did the earlier attempt apparently fail without an extra click? Why did the later attempt succeed without any welcome-popup interaction? Understand both at the level of actual state, event ordering, persistence, readiness and provider outcomes. Determine the first divergent boundary and establish why it diverged. A candidate that works once is valuable; a candidate whose ordinary success is demonstrably repeatable is the qualification objective.

## No probable explanations as closure

Low RAM, low disk space, browser quota, race conditions, security/confirmation logic, differing profiles/accounts, bucket selection, Worker readiness and network/provider conditions are hypotheses. None is an established cause. The owner's reported C: free space of approximately 637 MiB near the successful run does not establish the failure-time resource state.

Do not close the issue with "probably memory," "probably storage," "probably a race," or "could not reproduce." Do not confuse an exception capable of producing a similar symptom with proof it caused the historical incident. Establish the causal mechanism through the strongest available evidence: failing observation, matched successful control, exact responsible boundary, and controlled intervention or equivalent discriminating evidence. Document alternatives and evidence ruling them in or out.

If historical evidence is insufficient to establish the original incident conclusively, state exactly that, keep it open, identify missing observations and prepare targeted capture/reproduction. A proven vulnerability in a different experiment does not itself resolve the original incident. Never manufacture certainty.

## Customer experience invariant

For an authorized, unambiguous default in a supported environment, ReDown must establish the destination and complete the original eligible save without a redundant Save click, second attempt, or mandatory informational popup interaction. Preserve exact destination identity, verified file bytes, a single publication/completion, history and counter behavior, and automatic preparation/recovery. Genuine missing authorization, ambiguous/public choices or unavoidable resource limits require accurate, actionable handling. Preserve existing explicit configuration-commit semantics.

The ordinary path must remain dependable across fresh and established profiles, empty and existing bucket inventories, startup and restart, supported sources, Simple/Narrow/Depth and supported resource variation. Transient failures should be observed, contained and recoverable where technically possible.

## Protect the golden implementation

Preserve the owner-tagged baseline `9119f6a` and Golden Alpha 1 candidate `8c3fd4d` unchanged. Investigate on the dedicated descendant using existing production logic, APIs, diagnostics and Laboratory. No speculative production change, new readiness authority, unnecessary prompt or competing mini-API. A repair requires demonstrated evidence and explicit owner approval. Preserve working onboarding, native saves, Basic provider isolation and Checkpoint 1 playback. Keep root-cause finding, regression proof and real customer-facing qualification distinct. No automatic release or roadmap advancement while the P0 remains unresolved without explicit owner disposition.

## Companion documents

- [Codex causal investigation assignment](CODEX_GOLDEN_ALPHA_1_CAUSAL_INVESTIGATION.md)
- [Original intermittent P0 report](P0_DEFAULT_SAVE_ACTIVATION_REGRESSION.md)
- [Empty-account/default-selection audit](P0_EMPTY_BUCKET_AND_DEFAULT_SELECTION_AUDIT.md)

**The successful experience is the standard. The unexplained failure is what we must understand and eliminate.**
