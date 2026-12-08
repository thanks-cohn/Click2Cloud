# P0 forensic audit — Cloudflare root destination save readiness
**Date:** 2026-12-08 (UTC; owner CST UTC−6). **Disposition:** OPEN, promising diagnostic, NOT release-approved. **Scope:** right-click save continuity and root initialization, manifest parity, related duplicate feedback. **Owner instruction:** preserve maximum evidence for Codex; repair existing machinery, not reinvent. No runtime changes in this audit.

## 1. Executive finding and confidence
Two original recorder exports were independently reopened and parsed. The old installed build recorded 8 CLOUDFLARE_PREPARING outcomes among 19 connected-generation Cloudflare attempts; the diagnostic build recorded 0 among 15. Both had 11 independently verified R2_HEAD_VERSION_SIZE receipts. Git tree comparison proves that the single changed runtime file is extension/background.mjs; its only diagnostic edit replaces prepareCloudflareSave's special redown-root branch with ordinary ensureSaveReady. All 16 deployed Worker source modules and deployment.mjs have identical Git blob identities across the old installed build, experiment base, diagnostic, and stable 1.0.11 baseline. This is strong preliminary evidence of an extension-side readiness-routing problem; not proof of a stale initialization record, .12 causation, or exact root/Study success. Do not ship the bypass as the permanent solution without qualification.
 
## 2. Immutable provenance and evidence custody
| Item | Identity |
|---|---|
| Old installed build (recorder) | eb79a35cbb31fb4a740bdd8750f5404af1273d85 |
| Experiment base | ca295b22dd2716fabbc15452cabdbce89f29f56b |
| Diagnostic branch | diagnostic/root-save-readiness |
| Diagnostic installed build (recorder) | b205c7c82828fa7a53111d10e6883937b1555549 |
| Stable Worker reference | db93a10e30e644edaf75bcc1150b6115d3d0ffce |
| Product / installed manifest | ReDown 1.0.13 Alpha 1 / 3.35.13 |
| Audit parent | 27c31af4b496d1162a3a236fda262b0b16799811 |
| Original archive A | Click2Cloud-right-click-save-RAW-4a432329-0066-4e4c-bb40-eed7dd57210f.zip |
| SHA-256 A | 3640ee301e3c7064417a44e34eb476f8422c7104fa0fdd82493596d174aaf006 |
| Original archive B | Click2Cloud-right-click-save-RAW-8f487116-3555-4740-a0d5-3c7019e1f15f.zip |
| SHA-256 B | 365ce482fcf4df37c6a671c705f9870122867999df4ddf1a10f35376c4493905 |
| Test fixture 1 SHA-256 (redown-right-click-test.json) | 85bd7e2dc72d50dd3ff0e60af64c171329b9560118ddf8c835032e644c95cd10 |
| Test fixture 2 SHA-256 (redown-manifest-mixed-test.json) | 333016589afcf52aa79c16944053981284c1c8e8f701d23d1a51f9d5c6986e3b |

Both archives: 7/7 member SHA-256 hashes listed in MANIFEST.json matched actual ZIP members; 8 members including MANIFEST.json itself. Archive A: 21 committed basic rows, 0 rich events. B: 43 committed basic rows, 0 rich events. Rows 1–21 identical between A and B (comparison excludes snapshotPosition); use B once, not 64 observations. Both coverage statuses COMPLETE, no declared gaps/eviction, but explicitly lastCommitRisk=UNKNOWN, unreceivedEvents=UNKNOWN; COMPLETE refers to retained committed metadata, not live certification or total completeness. Recorder health counters are session counters, not the retained-row denominator. Both full-events.jsonl files empty. Neither provides exact destination path, setup journal, local initialization pointer, typed inner preparation cause, or raw R2 object readback. The verified rows report authoritative-receipt/independently_verified; these are recorded claims, not fresh independent reads performed by this auditor.

Raw archives remain owner-provided originals; do NOT put RAW exports, account identifiers, signed URLs, source paths or secret material into Git. The sanitized evidence table below and archive hashes preserve reproducible references; original files must be supplied to Codex privately if byte-level reanalysis is needed. No original archives uploaded to repository.

## 3. Cohort analysis (computed from JSONL, not aggregate summary)
| Measure | Old connected gen 89, seq 10–28 | Diagnostic gen 96, seq 29–43 |
|---|---:|---:|
| All Cloudflare attempts | 19 | 15 |
| Image context | 17 | 13 |
| Video context | 2 | 0 |
| Page context | 0 | 2 |
| Independently verified | 11 | 11 |
| CLOUDFLARE_PREPARING (uncertain) | 8 (42.1%) | 0 (0%) |
| Image-context preparing | 8/17 (47.1%) | 0/13 (0%) |
| SOURCE_DENIED (image) | 0 | 2 |
| SOURCE_UNAVAILABLE (page) | 0 | 2 |
| Verified bytes | 9,738,334 | 343,344 |
| Median click-to-verified (ms) | 3,886.6 | 2,882.0 |
| Min–max verified (ms) | 2,191.9–11,221.1 | 2,184.7–4,256.1 |
| Distinct verified remote operation IDs | 11 | 11 |

First export's generation 89 subset seq 10–21: 12 image attempts, 5 verified, 7 preparing. Later original-build seq 22–28 adds 1 preparing and 6 verified. Early seq 1–9 are separate login/permission/other-provider contexts; not a matched baseline. Earlier permission denials seq 4, 6, 8 precede gen 89. Do not conflate them with preparation. A preparing row has no recorded remoteOperationId and is marked uncertain (recorder outcomeCompleteness=terminal describes recorder attempt, NOT necessarily the durable continuation). It cannot prove no remote publication occurred later. All 22 verified rows have nonempty distinct remote operation IDs within each cohort; this alone does not prove absence of duplicated destination objects. No assertion of all saves succeeding.

Confounders: old source host is one external image/video host; diagnostic sources are search thumbnails, video thumbnails, page and absent source hosts. Exact source URL and chosen destination missing. Different bytes, context, time, menu generation and extension worker epoch; no controlled source or profile-state capture. Median change is descriptive, not a speed benchmark. 0/15 is not a reliability guarantee.

## 4. Sanitized per-attempt evidence
UTC on 2026-12-08. Elapsed rounded to nearest millisecond. Dash = no verified byte count, not zero bytes written. CF=Cloudflare. R2_HEAD_VERSION_SIZE=verified; CLOUDFLARE_PREPARING=uncertain; LOGIN_REQUIRED/WORKER_PERMISSION_DENIED/SOURCE_DENIED/SOURCE_UNAVAILABLE=blocked; early SAVED and LOCAL_DOWNLOAD_REQUESTED rows are uncertain in this export, not independently verified. Every row from B included.
| Seq | UTC | Build | Gen | Provider | Context | Reason | Verified bytes | Elapsed ms |
|---:|---|---|---:|---|---|---|---:|---:|
| 1 | 13:36:26.418 | 195790e | 1 | CF | image | LOGIN_REQUIRED | — | 55 |
| 2 | 13:36:30.334 | 195790e | 1 | Local/other | image | LOCAL_DOWNLOAD_REQUESTED | — | 178 |
| 3 | 14:43:59.108 | 0796c7d | 46 | CF | image | LOGIN_REQUIRED | — | 28 |
| 4 | 14:44:25.350 | 0796c7d | 47 | CF | image | WORKER_PERMISSION_DENIED | — | 1638 |
| 5 | 14:44:36.859 | 0796c7d | 47 | GDrive | image | SAVED | — | 2162 |
| 6 | 14:44:43.486 | 0796c7d | 47 | CF | image | WORKER_PERMISSION_DENIED | — | 1623 |
| 7 | 14:44:49.725 | 0796c7d | 47 | GDrive | image | SAVED | — | 2194 |
| 8 | 14:47:02.207 | 09f47e8 | 48 | CF | video | WORKER_PERMISSION_DENIED | — | 2498 |
| 9 | 16:08:43.316 | eb79a35 | 88 | CF | video | LOGIN_REQUIRED | — | 478 |
| 10 | 16:09:31.969 | eb79a35 | 89 | CF | image | CLOUDFLARE_PREPARING | — | 19094 |
| 11 | 16:09:42.890 | eb79a35 | 89 | CF | image | CLOUDFLARE_PREPARING | — | 16260 |
| 12 | 16:09:52.175 | eb79a35 | 89 | CF | image | CLOUDFLARE_PREPARING | — | 22430 |
| 13 | 16:10:13.608 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 278899 | 4173 |
| 14 | 16:10:24.516 | eb79a35 | 89 | CF | image | CLOUDFLARE_PREPARING | — | 22892 |
| 15 | 16:10:35.114 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 278899 | 3887 |
| 16 | 16:10:43.773 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 278899 | 6808 |
| 17 | 16:10:55.873 | eb79a35 | 89 | CF | image | CLOUDFLARE_PREPARING | — | 17966 |
| 18 | 16:11:35.590 | eb79a35 | 89 | CF | image | CLOUDFLARE_PREPARING | — | 14684 |
| 19 | 16:11:56.371 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 68939 | 2192 |
| 20 | 16:12:24.238 | eb79a35 | 89 | CF | image | CLOUDFLARE_PREPARING | — | 18725 |
| 21 | 16:12:35.047 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 30591 | 5043 |
| 22 | 16:16:44.221 | eb79a35 | 89 | CF | image | CLOUDFLARE_PREPARING | — | 19761 |
| 23 | 16:16:52.659 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 103177 | 5847 |
| 24 | 16:18:09.573 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 252819 | 3271 |
| 25 | 16:18:26.232 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 771340 | 2805 |
| 26 | 16:18:55.852 | eb79a35 | 89 | CF | image | R2_HEAD_VERSION_SIZE | 204723 | 2564 |
| 27 | 16:19:05.529 | eb79a35 | 89 | CF | video | R2_HEAD_VERSION_SIZE | 3811901 | 2740 |
| 28 | 16:20:03.022 | eb79a35 | 89 | CF | video | R2_HEAD_VERSION_SIZE | 3658147 | 11221 |
| 29 | 16:27:53.112 | b205c7c | 96 | CF | image | SOURCE_DENIED | — | 68 |
| 30 | 16:28:08.206 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 14716 | 2882 |
| 31 | 16:28:57.327 | b205c7c | 96 | CF | image | SOURCE_DENIED | — | 32 |
| 32 | 16:29:08.004 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 14716 | 2794 |
| 33 | 16:29:19.020 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 14716 | 2528 |
| 34 | 16:29:30.904 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 37465 | 2185 |
| 35 | 16:29:34.682 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 32049 | 3622 |
| 36 | 16:29:41.121 | b205c7c | 96 | CF | page | SOURCE_UNAVAILABLE | — | 3728 |
| 37 | 16:29:45.785 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 94681 | 3316 |
| 38 | 16:29:51.153 | b205c7c | 96 | CF | page | SOURCE_UNAVAILABLE | — | 1732 |
| 39 | 16:29:55.906 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 19681 | 2409 |
| 40 | 16:30:03.436 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 8851 | 4062 |
| 41 | 16:30:07.646 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 8851 | 4256 |
| 42 | 16:30:15.740 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 12485 | 2524 |
| 43 | 16:30:19.966 | b205c7c | 96 | CF | image | R2_HEAD_VERSION_SIZE | 85133 | 3216 |

## 5. Exact code isolation
Git recursive tree comparisons (non-truncated): old installed → experiment base = delta-ledger.md only. Old installed → diagnostic = delta-ledger.md and extension/background.mjs only. Base and diagnostic each have 3,115 tracked blobs. The stable reference has 3,013; this comparison is limited to the Worker bundle, not an assertion of whole-tree equality.
- Compare: https://github.com/thanks-cohn/Click2Cloud/compare/ca295b22dd2716fabbc15452cabdbce89f29f56b...b205c7c82828fa7a53111d10e6883937b1555549
- Before: extension/background.mjs at experiment base, prepareCloudflareSave (approx lines 647–669). Nonroot → ensureSaveReady. Exact redownRoot → pendingInitialization; if pending pointer or product.cloudflare.pending includes account, check authorize, admitInitialization(reuseApprovalOnly), resumeCloudflare. NO_PENDING_SETUP has a fallback only when pending flag absent and cf_default present.
- After: same function body is reduced to a diagnostic comment and `return cloudflare.ensureSaveReady(target,options);`. Login, explicit initialization, transport, save continuity, config engine, manifest, Worker code, and notification runtime are unchanged.
- Consequence: the diagnostic bypass changes root-specific initialization handling during saves; it does not erase local state or prevent other startup/setup paths. Normal ensureSaveReady may perform authorized repair if truly needed. Do not promise no cloud writes solely from the code diff.
- The old path consults root initialization before ordinary readiness; a stale pending flag/unfinished pointer could make an already healthy root unnecessarily revisit initialization. Need real profile evidence to prove. Initial setup on virgin profiles and partially initialized profiles may legitimately need special behavior; production must not blindly bypass.

## 6. Relevant source boundaries and audit hypotheses
All source anchors refer to experiment base unless stated otherwise.
| Boundary | Observed behavior / question |
|---|---|
| extension/background.mjs prepareCloudflareSave / isCurrentCloudflareRoute | Special root branch vs normal recovery; exact configured/visible enabled route and native generation authorization remain mandatory. Test pending initialization plus live-ready root. |
| src/cloudflare/onboarding.mjs pendingInitialization (155 onward) | Reads initialization:<account> pointer and referenced record; recognizes unfinished initialDefault root only. Product pending flag can outlive recognized record; measure, do not assume. |
| onboarding.mjs ensureSaveReady (435 onward) | Per session + target cache/flight; authorizeReady on cached proof, otherwise recoverDestination; rechecks authority. |
| onboarding.mjs recoverDestinationLocked (495 onward) | Exact configured scope; live status READY returns before setup. Non-ready path can use owned per-bucket lock, approvals, pending probe identity, legacy initialization ledger; unknown outcome reconciled rather than replayed. |
| src/cloudflare/transport.mjs preparedDestination, authorizeReady, save (18,190,213 onward) | Same bucket verified code-digest proof allowed within exact signed scope; live capability and authorization checks before dispatch; readiness failure returns before write. |
| src/chrome/cloudflare-save-continuity.mjs | Preflight delays 250/750/2000ms; transient codes collapsed into CLOUDFLARE_PREPARING; lastCode retained in active journal; max 5 attempts, wake 30s, retention 5min. Submitted stage reconciles by original operation ID and Worker URL rather than re-publication. Check original cause and eventual outcome. |
| src/persistence/current-store.mjs | readCloudflareSaves / advanceCloudflareSave / readRemoteResult retain and fence continuation; inspect safely without printing raw URLs. |
| src/cloudflare/manifest-locations.mjs inspect/plan/create | Read-only scope/account/bucket and transport.status; empty R2 virtual prefix may be valid. Materialization absence is not absence of an authorized destination. Creation is separately consented; no automatic marker objects. |
| src/manifest/service.mjs commitMenuManifest | Fresh inspect, revision/preview token, candidate commit then native applyCurrent refreshTargets/depth; remoteSave NOT_VERIFIED. Native ACK is not proof that an actual source saved. |
| src/manifest/import-plan.mjs buildImportCandidate | Default skip-identical and applyPreferences=false; additive import preserves existing default and, when nonempty, preferences unless explicitly applied. Empty config behavior differs; replace-all is distinct. |

Ranked hypotheses: H1 stale root initialization diverts otherwise ready root into retry/recovery (plausible, strongest experiment support, not proven). H2 real transient transport/authority/lock or stale journal prevents readiness across some exact targets (possible; capture lastCode and timings). H3 manifest activation exposes or triggers latent state/race (possible; exact root not included in fixture, no evidence import corrupts state). H4 aborted .12 left stale metadata (possible historic association, no current profile record to establish causation). H5 Worker mismatch is less supported by identical source bundle and interleaved verified saves, but live deployment/plan identity still must be checked read-only. H6 source denials are distinct; don't weaken source validation. No evidence of irreparable profile state.

## 7. Manifest fixtures and behavior
Both files schema 1, kind click2cloud.menu-manifest, purpose personal-restore, exportedProductVersion 1.0.13, same existing account/connection and redown bucket; account values omitted intentionally.
- Fixture 1: one simple Study/ row, flat=true, no narrow/depth, defaultTarget=null.
- Mixed fixture: Study/ and REDOWN_MANIFEST_UI_TEST_20261208/ (label Manifest UI Test), flat=false, placement.cloudflare=direct, defaultTarget=null, no narrow/depth.
- Both have same enabled provider visibility and show simple/nested=true, depth=false. Neither defines the root as a new destination. In a nonempty configuration, ordinary additive import with preferences off should not replace an existing root or change Flat. Applying preferences explicitly or replace-all has different effects; actual user selection not recorded here.
- The label demo-missing-location does not itself prove the prefix is missing or that a new resource must be created; inspect may regard an empty prefix as ready. Do not use that fixture as proof of resource creation.
- Test manual add and import of the same existing target, as well as real missing bucket case under explicit authorization, separately. Keep pending manifest draft/consent UX work out of P0 runtime experiment.

## 8. Worker-source identity evidence
Each Git blob SHA below matched across old installed eb79a35, base ca295b2, diagnostic b205c7c and stable db93a10e. These are Git blob SHA-1 identities, not deployed code digest or new live Cloudflare verification.
| Deployed module path | Git blob SHA |
|---|---|
| src/cloudflare/worker.mjs | 7978c65c1272cc92fefd1794644827791410a19f |
| src/cloudflare/files.mjs | ab1e50e7e954e354ba7cb9e79806ddf8649c3455 |
| src/cloudflare/screenshot-wire.mjs | ec4c90f7bea4897007f78159aaf2fc38180623d1 |
| src/cloudflare/screenshot-worker.mjs | fbad438bb49260d7c93eb40cd06b06dbf334b54f |
| src/cloudflare/wire.mjs | 9c2fb8bb507be004b845c56bc1f7cc977c3d4d3a |
| src/cloudflare/resources.mjs | e4981f7616095d14fdda3debc36ae7a6e8d70484 |
| src/cloudflare/writer-registry.mjs | 28a06bbe60d8dd47c26449b2cee0f98b5183b218 |
| src/cloudflare/public-egress.mjs | c0b1f1b45f2b216093f9d8cdaba86f85692a5ad2 |
| src/cloudflare/public-address.mjs | 1653829987f904f46dadf170f19c1f3460afb773 |
| right2cloud-module/src/cloudflare-worker.mjs | 62c199c43cb336f090627a4a2215d3e2f3bb741c |
| right2cloud-module/src/cloudflare-r2-writer.mjs | 136c03c31fc2dead95363ea09b0f95164fee1dfc |
| right2cloud-module/src/source-fetch.mjs | 525c38b9534dfa2ab168eb2816c83b9e0feffe5d |
| right2cloud-module/src/verification.mjs | ae03e4264ff5e001d138b21ecbfa7dad6bc8ffa4 |
| right2cloud-module/src/common.mjs | 847e78f8fbbd536290706edadb687d2dabe0e8f6 |
| right2cloud-module/src/public-address.mjs | 900e311edaf77d2f92ea89b37552d90cfdcd44cf |
| right2cloud-module/src/provenance.mjs | dd0048ec2fde23a4979ff3b3643576aff162f89d |
Deployment owner src/cloudflare/deployment.mjs also identical: 8cf67a1cf9d97a536241564a72dd8762b6b7a7b4. The proven complete-source digest constant in transport.mjs is ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI. This audit did not query live deployment versions or recompute the bundle digest. Existing verified Worker history is context, not a fresh Cloudflare audit. No Worker deletion, redeployment, signing renewal, R2 deletion, or profile reset authorized by this audit.

## 9. Non-destructive next evidence collection (Codex)
Before changing runtime, privately project CURRENT config revision, generation, exact redown root and sibling routes, product.cloudflare.pending membership, provider default, initialization:<account> pointer, referenced setup stage/result/probeOutcome/operation ID, destination-recovery:<bucket digest> pointer and referenced record, plan state and opaque Worker identity/digest/scope/proof coverage, active continuation stage/attempt/lastCode/nextAt, eventual durable receipt. Preserve raw originals privately; log aliases, boolean equality, safe typed codes, timings, operation-ID correlation. Never print access tokens, signing secret, raw source URL, or full storage dump. No blanket clearing. A pending probe or submitted save with unknown outcome must be reconciled by original identity. If missing record/ownership, surface actionable blocked state. Confirm whether root path actually selected and what inner code failed. Compare to sibling same bucket and another known ready bucket. If live READY and initialization is stale, design minimal canonical reconciliation of settled state without changing the user-selected default, widening scope or creating resources. If real initialization remains necessary, preserve it. Do not suppress errors or falsely mark readiness.

## 10. Existing regression anchors (inspected test names; NOT run)
- tests/cloudflare-continuity.test.mjs: exact authorized setup survives lost wake; cancel before dispatch; uncertain publication survives restart, inspection only.
- tests/cloudflare-destination-recovery.test.mjs: unconfigured roots/siblings and missing grants never provision; mandatory post-probe READY; lost completion by probe identity; legacy exact-bucket initialization; per-bucket sibling probe/pre-probe recovery; stable pending identity; removed Depth authority.
- tests/cloudflare-onboarding.test.mjs: approved first setup, custom default retained, no missing custom bucket recreation, denied capability, login and native ACK, no silent fallback.
- tests/portable-menu-manifest.test.mjs: additive default preservation, virtual prefix distinction, preview/commit/replay, exact consent, concurrent lost probe ACK, lost local reply, native parent tree.
- Also inspect tests/menu-manifest-workerd.test.mjs, tests/cloudflare-deployment.test.mjs, tests/cloudflare-integration.test.mjs, tests/shelf-notifications.test.mjs, tests/attention-notification.test.mjs. Add narrowly scoped tests rather than replacing coverage.

## 11. Required qualification / stop conditions
1. Record current profile/Worker/readiness state without destructive changes; obtain same exact accessible public fixture image; choose actual root redown/ and Study/ manually via native image-context menu; record target and unique intent identifier. Alternate 10 root + 10 Study, wait for durable completion, inspect receipt and actual provider object identity/bytes. Use distinct intended test names if necessary, keep intentional repetitions distinguishable; don't mistake repeated source content for duplicate operation.
2. Compare diagnostic and unchanged baseline if safe, same profile and source/context, record ordering and intervening state changes. Do not re-trigger unsafe uncertain operations. If original is failing, stop after sufficient evidence rather than flood Queue. Repeat after valid additive import and manual edit Save, then restart; reconnect only after preserving original profile evidence. Log native menu generation and actual entries in same context; page/link/image/video/audio differ intentionally.
3. Unit/integration cases: stale pending flag with live-ready root; missing/dangling/complete pointer; genuine first setup; legacy probe uncertain; wrong session/account/scope; cache invalidation; revoked authorization; no native ACK; concurrent root/sibling clicks; bounded retry and wake recovery; submitted read-only reconciliation; permission vs quota 10037; source denied/unavailable; terminal notification. Assert no duplicate publication per operation, no new unnecessary Workers, no silent Local fallback, no root default changes, no false verified states. Confirm exact durable proof and native acknowledgment, not just UI.
4. Run full and focused tests and publish commands, counts, failures and commit SHA. Verify deployed module identity against stable reference and read-only current deployment state; any proposed Worker changes require separate explicit owner review. Preserve authorization and existing provisioning consent. Use existing API-first engine and bounded continuity; no parallel engine.
5. Rollback experiment (if needed): same unpacked extension ID, fetch graft-4, checkout exact original base ca295b22dd2716fabbc15452cabdbce89f29f56b, rebuild and reload. No uninstall, logout, browser storage deletion, or cloud deletion. This restores code, not a prior runtime journal snapshot; reconcile pending jobs rather than replay.

Acceptance: 20/20 alternating accessible-source root/sibling saves verified on permanent candidate, repeat after import and restart; separate manual creation evidence; full/focused green or explicit accounted failure; zero unintended new Workers, duplicate publications or config regressions. Document any denied/unavailable source separately, do not exclude errors silently. Owner acceptance and installed evidence required. Current diagnostic is not acceptance.

## 12. Separate notification regression
Owner screenshot 10:28 CST: floating Saving remotely… and in-flow Saving remotely · accepted below Manage Destinations. Source extension/app.mjs quietFeedback, status, syncDiagnosticNotice and remote-result handler; app.css #status is flex-flow, #feedback-stack absolute. Debug-enabled status plus notification can explain duplicate/displacement; screenshot not a measured layout trace. The experiment does not modify these files' presentation functions. Ledger 722d54b records separate repair: one notification per operation, debug detail in recorder/inspection, no layout shift, respect Off/position/size, terminal cleanup; tests both debug states and finishes. Do not mix this with readiness causality or claim fixed.

## 13. Open findings and decisions
- Confirmed: archive integrity/overlap, cohort counts, exact Git isolation, Worker source identity, source-code routing distinction.
- Unconfirmed: chosen prefix per attempt, current setup pointer/lastCode, causal link to aborted .12, eventual completion of eight uncertain rows, live Worker identity/digest, source error mechanism, actual no-duplicate object readback, performance improvement.
- No tests executed in this audit; no live profile or Cloudflare access used; no runtime modifications. Evidence from original files plus Git source inspection, not hypothetical runtime execution.
- Codex must use this document as the P0 evidence reference, update with new evidence and explicit disposition. Maintain existing delta ledger as index. Do not declare resolved on the basis of 0/15 alone.
