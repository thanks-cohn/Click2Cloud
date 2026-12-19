# RRI and TTL policy draft 0.1

The offline [readiness evaluator](readiness.py) consumes exact-source, exact-unpacked-tree evidence and the committed [provisional policy](qualification-policy.json). It performs no build, browser invocation, authorization, installation or release action. The owner must approve target platforms and thresholds before treating this as a release policy.

## Standards and practices adopted

- ISO/IEC 25010:2023 provides a product quality model. Campaign dimensions mirror functional suitability, reliability, performance, compatibility and interaction quality, with separate integrity and regression evidence. The mapping is selective and carries no certification. [ISO/IEC 25010:2023](https://www.iso.org/standard/78176.html)
- ISO/IEC 25023:2016 provides product-quality measures. Adopt explicit units, denominators, evidence sources and comparable conditions. Its measures predate the 2023 model, so calibrate the crosswalk against this product. [ISO/IEC 25023:2016](https://www.iso.org/standard/35747.html)
- ISO/IEC/IEEE 29119-2 and -3:2021 describe test processes and documentation. Adopt requirements-to-case links, intended environment, actual attempt, result and incident evidence. Allocate extra repetitions and live coverage by risk after the mandatory floor is frozen. Approval requires person-originated evidence bound to the artifact. [Test processes](https://www.iso.org/standard/79428.html) · [Test documentation](https://www.iso.org/standard/79429.html)
- DORA defines change lead time from commit to production deployment and measures delivery instability separately. Assignment start to readiness and actual launch are ReDown internal measurements. Keep restore-service timing separate from failed-deployment recovery. [DORA delivery metrics](https://dora.dev/guides/dora-metrics/)

## Evidence and exit semantics

The policy freezes each required `testId × environmentId`, dimension and gate before scoring. Each required machine gets the full applicable clean and upgrade core journeys, resource, recovery and visual checks. Eight live representative provider × platform cells are required at first. The remaining provider/machine combinations are open risk-based extension cells. Current thresholds and the 30-day evidence age are author-selected proposals. Calibration should use reviewed incidents and repeat measurements under unchanged artifacts. Until then the weights and grade bands are explicitly provisional.

A document lists `schemaVersion`, `policyId`, SHA-256 of the exact policy file bytes, `sourceRevision`, `artifactSha256` for the actual unpacked file tree, `evaluatedAt` in UTC, exact environments, attempts and optional owner attestations. Environment needs stable `id`, `osFamily`, `osVersion`, `browserFamily`, `browserVersion`, `tier` and `profileMode`. Evidence attempts require `testId`, `environmentId`, `runId`, `attemptId`, `sequence`, `priorAttemptId`, same source/artifact, UTC `observedAt`, `status` and SHA-256 of retained evidence. Bind digest references to trusted stored result files when collecting submissions. The evaluator verifies consistency, time and applicability. It relies on authentic input evidence and does not attest the test host itself.

A fresh passing first attempt satisfies its cell. Preserve retry lineage. Fail then pass is flaky. Missing, blocked, skipped, stale, flaky, not applicable and exception have distinct outputs and leave required gates open. One run chain per cell is intentional draft policy. Reapproval after a confirmed fix uses a separately identified artifact or a later reviewed requalification policy, preserving first evidence. Contradictions, incorrect package, run or policy revision return invalid. Incomplete dimensions or non-binary evidence yield U. A complete cohort can yield a provisional weighted grade even while gates remain open; a failed critical gate overrides that grade.

```bash
python3 -B laboratory/agent-native/test_readiness.py -v
python3 -B laboratory/agent-native/readiness.py laboratory/agent-native/evidence/readiness-baseline-input.json --brief
```

Exit 0 means all frozen release qualification gates and trusted human acceptance passed. Exit 1 means open, and 2 means invalid input. JSON is the default. Qualification, separate owner release authorization, and actual publication are separate states.

### Owner acceptance record

Use the following exact fields for a genuine owner-originated signed or independently verified approval record. The digest in a reviewed policy is the trust anchor. An automated job or researcher must never add a pin solely on the strength of an agent-created record. The committed draft policy has no owner pins. Defense against altered evidence requires an independently distributed/verified policy hash. See the test fixture for synthetic examples only.

| Field | Data |
|---|---|
| `kind` | `human-acceptance` or separately issued `release-authorization` |
| `decision` | `approved` following completed owner review |
| `ownerOriginRef` | Verifiable owner message, signed artifact or independently reviewed approval URI |
| `sourceRevision` | Full Git commit of the tested candidate |
| `artifactSha256` | Hash of the exact delivered content tree as defined by package check |
| `checklistSha256` | Canonical compact sorted UTF-8 JSON digest of the accepted policy requirements array |
| `environmentIds` | Exact tested environment IDs listed in the frozen policy |
| `approvedAt` | Owner-provided UTC time, YYYY-MM-DDTHH:MM:SSZ |

Only after confirming provenance may an authorized policy revision pin the canonical record SHA-256. Any material artifact, matrix, or evidence-age change requires a fresh applicability check and valid owner acceptance. Publication remains a separate explicit action outside this evaluator.

## TTL and TTRS

Record append-only events with `assignmentId`, `eventKind`, UTC timestamp, optional host monotonic offset from a recorded origin, `runId`, source and exact artifact identities, evidence, actor role and outcome. Use event kinds `assignment-start`, `build`, `automated-qualification`, `human-test-ready`, `accepted`, `release-ready`, `release-authorized`, `published`, plus incident/open, verified/restored and repair/retry events. Keep the original assignment start across resumptions. Leave unreached milestone times absent. Measure elapsed wall time and separately union active/wait spans to prevent double-counting concurrent tools. Record resource use and interventions with their own measured boundaries. For an incident measure first recorded customer impact to independently verified recovery across the affected environment, and report uncertainty in incident start. This is a methodology, not an SLA.
