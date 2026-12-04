# Codex assignment audit — December 3, 2026

Specification review against current branch runtime a66228c, screenshot engine baseline 65356b6, and owner distillation in thissucks.md. No Codex execution or runtime implementation of card budget performed in this documentation change.

| ID | Severity | Finding | Required treatment |
|---|---|---|---|
| A01 | High | Rule compiler permits multiple destinations and dedup-disabled copies; card budget is not upload or memory cap | B39/T29; measure real workload. No silent truncation. Assess scheduling/output cap separately. |
| A02 | High | Existing generated rule can claim independently, default fallback runs when no claims. Replacement projection could drop legitimate additive behavior or append hidden output | T13/T22: resolve exact custom/default interaction explicitly; no invented mode or silent precedence change. |
| A03 | High | First authorization and location verification can complete out of order; old chronology may be absent | Existing serialized establishment, explicit customer edit wins, preserve pending identity and truthful readiness; no fabricated history. |
| A04 | High | Old and imported active cards can exceed default 3 | Preserve records, support repair/reductions and unaffected flows; no automatic deactivation or global read failure. Explicit migration. |
| A05 | High | Rule, Settings, manifest and default writes can race | One prospective-state validator under serialized authoritative writer, revision fences and defensive admission. |
| A06 | Medium-high | Physical key changes and unassigned commands could change apparent count | Count stable command IDs and shared scope regardless of website/availability; UI reports actual key labels. |
| A07 | Medium-high | Existing manifest schema has strict allowlist; portability of numeric performance setting unresolved | Explicit device-local versus portable policy, backward compatibility, over-budget preview and round-trip. |
| A08 | Medium-high | First default establishment could collide with a full budget; lowering can conflict with active cards | Reserve default once; preserve first identity and selection, require explicit resolution; lowering invalid state rejected. |
| A09 | Medium | Two-operation gate is in-memory admission, not cooldown or proof against crashes; direct R2 readback consumes resources | Test actual concurrency, bursts, restart, memory, retry and responsiveness. |
| A10 | Medium | Exact supported upper numeric limit not qualified | Test higher candidates and report safe range; no arbitrary/unlimited choice. |
| A11 | Medium | Resetting to Exp06 would discard later accepted Connect repair and UI candidates | Work from current branch; pinned old source is comparison only. Preserve accepted behavior; independently qualify UI candidates. |
| A12 | Medium | Admitted captures/retries must not be reinterpreted when limit changes | Retain immutable plans and commit fences. |
| A13 | Medium | Advanced multi-target/website settings may not be expressible by simple selector | Single authoritative writer, truthful projection; owner decision if irreconcilable. |
| A14 | Medium | Scope creep in Settings | Exactly one existing-style numeric row with concise help; no new settings architecture or UI dashboard. |
| A15 | High | Fixture tests do not establish live provider reliability | Independent byte/destination evidence, negative controls, actual test results and owner Windows/live acceptance. |

## Disposition

The per-command counting invariant is internally consistent. The assignment is ready for an independent engineering audit and narrow implementation of unambiguous requirements. It is not unconditional release approval: upper range, legacy/manifest migration, default-at-cap behavior, and advanced/additive precedence need explicit qualification or owner decision before any incompatible runtime behavior is enabled. No unrelated rewrite, unapproved limits or fabricated test results. If a replacement is demonstrably more dependable and preserves intended results, the owner distillation allows it after regression qualification. Retain rollback references and separately qualify Experiment 09b visual behavior.

## Comparative experiment review requirement (owner clarification)

A16: treating provisional experiments as untouchable or replacing them without comparative proof creates regression risk. The binding remedy is to inventory and independently test each surviving experiment, compare justified alternatives against equivalent baseline/targeted/regression cases, keep the better implementation, and record every decision (including retained originals and failed alternatives) in [ledger-codex-changed.md](ledger-codex-changed.md). Experiment 10 and its follow-up are included. Documentation only; no independent audit results yet.

## Mirror reassessment after owner clarification (superseding earlier unresolved recommendations)

| ID | Finding | Revised disposition |
|---|---|---|
| A17 | Additive/default precedence ambiguity | Resolved: visible matching active cards union, one logical default, dedup, no hidden fallback. T13/T22/T41/T42. |
| A18 | Full-budget automatic default | Removed as normal scenario by virgin eligibility invariant; race tests T37–T40; no special migration state machine. |
| A19 | Historical compatibility | Narrow to current manifest and actual Golden Graft development upgrade, reject invalid inputs atomically; no customer downgrade or abandoned format support. |
| A20 | Latent sudden-pop risks | Separate read-only source/evidence report with recovery and blast radius; no unauthorized fixes. |
| A21 | Agent journey gap | Separate read-only GUI-to-existing-API coverage report; minimal extensions recommended, no parallel API or unauthorized runtime implementation. |
| A22 | Explicit Automatic and multi-target quick edit semantics | Remaining narrow product decision if existing UI cannot represent them without hidden state or lost intent. |
| A23 | Card limit not output limit; supported upper range and portability | Still qualify actual workloads and manifest/device policy; no arbitrary cap, truncation or silent increase. |
| A24 | Golden Graft upgrade and visual/performance test quality | Compare same actual revisions/test identities/viewports/themes and output evidence; keep real Windows/live gate. |

Ready for Codex execution of unambiguous approved work and separately read-only investigations. The remaining narrow decisions A22/A23 must not be guessed; report them if qualification cannot resolve them. No runtime changes or tests performed by this specification audit.

### Final source-derived edge checks

A25 (high): `src/screenshot/rules.mjs` replace-manifest path currently returns early for identical serialized data (around lines 161–168 at Golden Graft); diagnostics also increment the configuration revision. Neither equality nor revision alone establishes virgin eligibility. Require T46, atomic intent persistence and a late-completion fence; no parallel writer. A26 (medium): location proof can remain pending after connection; require visible pending/unavailable state (T47) with no hidden delivery. These are requirements to qualify in the approved routing implementation, not a newly authorized runtime patch. Updated B01–B45 references. Remaining decisions: explicit Automatic, advanced multi-target quick edits if ambiguous, qualified numeric range and limit portability. Ready for independent Codex work, not a release or assertion of tested code.
