# STI navigation trial

This is a deterministic, descriptive retrieval comparison. Question: can the current source-linked records improve correct traces under equal bounds? Hypothesis: the linked index improves complete traces and reduces rediscovery effort. The protocol preserves accuracy, time, volume and failure outcomes independently.

## Reproduce

1. At the candidate checkout install Node dependencies with `npm ci --ignore-scripts --no-audit --no-fund` if exercising API/tests. Python and Git suffice for the retrieval benchmark. Source `be70f58ff281bd06b69f342f80fae965db506c0d` for both conditions, initial index `80b6f4171f489fb1eace9722a2a52dc0db0b520a`, scoring implementation frozen at `55125ecce19c660f3c27ce131c7ac00d71f3f0d6`. Both revisions must be present in Git.
2. Inspect [tasks](tasks.tsv), [scoring oracle](oracle.tsv) and [scope](../SCOPE.md). The frozen expectation uses separately checked current source/contract/test references. No independent human or agent replication took place. The scripted comparison makes no repair-time or generalized agent-efficiency claim.
3. Run `python3 1.0.9/sti/benchmark.py work/sti-reproduction`. For the deterministic Python diagnostic run `python3 1.0.9/sti/diagnostic.py`. The latter actually calls the offline/isolated-session CLI and scores fixture evidence against fixed independent hashes. The [transfer reproduction commands](../TRANSFERS.md#reproduce-the-controlled-evidence) regenerate the underlying runtime observations. Independent cold-agent diagnostic acceptance is OPEN.
4. To review a changed path, run `python3 1.0.9/trace.py impact <before> <after>`. Use `trace.py validate` for exact referenced paths and symbols, stable IDs, known relationships, unchanged pinned runtime and registry scope. Run `trace.py chronology` on the full Git milestones and `npm run check:api-docs` for canonical schema fingerprints. Revalidate directly affected downstream tests and evidence before carrying any status forward. Dynamic callers and causal dependencies require manual review beyond a direct file match. Use `trace.py inventory` to regenerate the census.

The executor is Linux x86-64 with Python 3.12.14, Git from the managed Cloud environment, Node 24.22.1, npm 11.9.0 and Chromium 155.0.8059.79. Both conditions use the same 16 prompts and frozen cue terms. Baseline uses pinned Git search over current source, tests and previous navigation aids, excluding the 1.0.9 index. Indexed trials use the tabular reference plus the same Git aids. The benchmark uses two repetitions, seed 109, alternating condition order and shuffled task order. Warm trials first retrieve related context for the first cue and reuse that cache. Cold trials have an empty per-trial result cache; OS cache remains shared. The index tables are loaded once for the paired run. The 8 KiB/6-step/5-second bounds apply to each scored trial. One lookup call counts as one step, excluded prior-context lookups are measured by reuse, repeated identical snippets count as duplicate retrieval, and a false lead is an excerpt matching none of the three scored dimensions.

Scoring requires all three dimensions (exact owner, applicable contract and evidence locator or documented gap) within the retrieved response. Alternative allowed anchors appear in the oracle. A missing dimension, wrong trace or timeout fails. This lexical scorer verifies retrieval of reviewable anchors. It cannot establish a person or agent's interpretation. Reproduction was verified separately using the linked harnesses. Context bytes measure actual retrieved excerpts. Model tokens, CPU and reader time were unmeasured.

## Recorded results

| Condition | Complete | Correct ms median (range) | Miss ms median (range) | Steps | False leads | Context bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Conventional cold | 10/32 | 445 (302–948) | 427 (293–693) | 76 | 124 | 124,596 |
| Conventional warm | 10/32 | 228 (151–583) | 216 (149–592) | 44 | 124 | 124,596 |
| Index-assisted cold | 28/32 | 438 (311–744) | 417 (308–501) | 150 | 208 | 217,664 |
| Index-assisted warm | 28/32 | 214 (149–413) | 229 (151–393) | 86 | 208 | 217,664 |

All 128 attempts and retrieved excerpts are in [raw observations](observations.jsonl), with [machine-readable totals](summary.json). No timeouts. The index improved complete traces in this trial. It retrieved more material, generated more false leads and required more lookup steps. The correct-time medians compare different success sets. Neither a general speed advantage nor lower compute follows from those medians. The indexed runs missed the Classic fallback and Simple first-save questions under this exact scoring and cue set. Raw failures and partial matches stay in the record.

[Index maintenance](maintenance.json) records approximately 1,018 seconds of elapsed index construction and associated inspection/transfer work, not isolated authoring time. The representative N08 before/after change flags directly related rows via Git. Index validation took about 680 ms. Both measurements exclude revising judgments and executing affected product tests. Full reindexing is unnecessary for ordinary lookups. Runtime changed after the initial bump only at the N08 presentation admission seam; later documentation and test work preserves the scored source pin.

Fixtures and observations use synthetic paths, local workerd/R2 and approved repository source. Adaptation to another repository requires a fixed source, typed relationship records, predeclared independent prompts and scoring, existing navigation comparators, explicit trust boundaries and independent evaluation. External sharing requires owner approval.
