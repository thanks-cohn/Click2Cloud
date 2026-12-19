# Graft-2 release decision register — pre-Codex handoff

Owner-approved application of audit recommendations, December 5, 2026. Source inspection revision: `31e3827343779dc976ab18c4764002727fa518e2`; runtime baseline `551bfe0dfd9bf84eec5b993b4a008c8666668b50`. Current work order: [CODEX_GRAFT_2_RELEASE.md](CODEX_GRAFT_2_RELEASE.md). This register tracks decisions and tests, not implementation success. Source blob/file links at pinned revision remain reproducible. No runtime change or executed test is implied. The implementation details below are audit recommendations authorized by the owner to be included in the work order; validate the actual seam before writing code.

| ID | Risk / evidence (source at audit revision) | Binding solution and rationale | Required discriminating proof | Status |
| --- | --- | --- | --- | --- |
| N01 | `src/aesthetic/visual-feedback.mjs`: existing notifications flag is success-specific | Preserve that key and add master + applicable category controls and debug in the same owner; avoids changing saved success meaning | Existing false only disables success; master off blocks all; saved category values survive reload/migration | OPEN |
| N02 | `src/chrome/local-preference.mjs`: initial normalize(), ready catches failed read | Distinguish confirmed missing record from failed read; optional popups silent until confirmed; reuse storage events/retry, no polling or blocking operations | Delayed/failed read, saved OFF, empty record, concurrent change, recovery; no startup flash | OPEN |
| N03 | `src/chrome/local-preference.mjs` and `extension/visual-feedback-settings.mjs`: full normalized record writes | Retain absence or same-record provenance for new debug key, persist intentional choice even when equal to inherited value; default ON now, future OFF only by owner direction | Unrelated Save leaves inherited; explicit ON/OFF; failed write/readback; simulated future default change | OPEN |
| N04 | `extension/welcome-notification.mjs`, `extension/first-cloud-notification.mjs`, `extension/first-cloud-state.mjs`: independent one-shot state | Confirmed disabled events cannot replay; use existing notification-only state, never affect operational onboarding; unknown preferences do not consume pending | Disable before/during event, re-enable/reopen, newly occurring event; first-save readiness unaffected | OPEN |
| N05 | `extension/notification-previews.mjs` calls live show/showFooter for some samples | Deliberate sample exception only, no live side effects, keep existing presenter and dedup | Master OFF sample works, real event suppressed, no stored onboarding changes/transfer/native notification | OPEN |
| N06 | `extension/shelf-notifications.mjs` and other producer paths; independent renderers | Common committed admission semantics, at most one representation, no fallback bypass; debug-only event requires master+debug; inline truth independent | Full admission table, active dismissal, pending/late/replay, all actual popup surfaces; error and receipt unchanged | OPEN |
| A01 | `extension/history-preview-unavailable.mjs`: window rect and scroll capture; observer in cards | Existing actual viewport/observer, positive intersection, no new allocations during scroll; black idle and settle gate; no new polling | Real fast/slow scroll and nested scroll, clip geometry and active counts; no compositor residue; settled <=3 | OPEN |
| A02 | Same file: error removes image but active set retains allocation; cleanup paths differ | Release failed allocation and stale wrappers; bounded legitimate retry, cap three mounted motion elements, release before reallocating | Failure, late callback, replaced wrapper, mode change, gallery, hidden/collapse/teardown; actual node and timer counts | OPEN |
| A03 | `extension/history-v2-cards.mjs`: previewAccessDenied includes scope, permission, account mismatch | Preserve art/title, distinguish accurate access guidance using existing error map; no auth semantics change | All providers, login-needed versus permission/wrong-account, ordinary errors, tooltip/live text, existing retry | OPEN |
| A04 | Native details, bottom clamp, pager layout; user reports header jump | Fix pager first, then measure stationary top where possible, native layout before bounded reserve or one correction | First/middle/last and repeated toggles, mouse/keyboard/touch, measured Y and clamp, no blank-space workaround without evidence | OPEN |
| A05 | Typography and layered artwork; low memory field history | Fixed frame, no clipping outside, black or motion ONLY, reduced-motion black, no static fallback; preserve separate real preview read | Narrow/zoom/themes/font load, CPU/RAM and DOM counts, no extra reads; no assertion without measurement | OPEN |
| A06 | Final owner supersession; History still-image branches and package assets remain in baseline | Remove retired static URL map, paintStatic, CSS, fallback paths and exclusively unused files after reference audit; no replacement static icon; preserve four motion assets and unrelated mascot artwork | Zero still image requests/mounts in every History state incl. reduced motion, unknown provider, scroll, error; package/source reference audit, asset byte accounting, existing lifecycle tests updated without weakening | OPEN |
| P01 | `extension/queue-page.mjs` reveal gate and `extension/themes/onyx.css` opacity/pointer-events and <=560px Manage collision | Keep single existing pager visible/operable; remove obsolete reveal-only machinery after checking uses; ordinary layout if needed | 0/1/25/26/83/100, four pages for 83, themes, resize, keyboard/touch, Manage hover/focus, clamping/no gaps; Downloads 40 | OPEN |
| S01 | `src/queue/store.mjs` normalizes and OR-matches filename and website | Single parsed grammar: filename phrase only unless single valid site token; site AND phrase; existing safe host/source fields and bounded scan | Exact grammar examples including malformed/multiple, false hostname suffix, case, absent/invalid fields, both scan paths, counts/page/range | OPEN |
| S02 | `extension/queue-page.mjs`: refresh catch generic History unavailable | Typed invalid-input handling, no scan or stale misleading results; preserve cancellation and valid recovery | Invalid site shows guidance not DB error, correction restores, rapid query races, no mutation | OPEN |
| T01 | Broad requirements and interacting layout/search behavior | Ordered narrow commits: baseline, N, P, S, A, protected tests; no unrelated rewrite | Each commit maps to IDs, exact diff/why and before/after proof; failure/blocked retained | OPEN |
| T02 | Previous simulated tests and crash reports do not establish real browser/Windows results | Test tiers, exact package identity, resource preflight and bounded profiling; no destructive cleanup or actual disk exhaustion | Actual commands/exit, package digest, baseline versus candidate, Windows/live limitations explicitly open if unavailable | OPEN |
| T03 | Historical evidence and future maintenance | Append-only ledger + reasons/thissucks.md entries with exact source, decisions, tests, evidence links, status and rollback/next action | Review record completeness and immutable revision links; no secret data or fabricated result | OPEN |
| T04 | Future agents/scripts need a reproducible map of touched machinery; existing canonical registry and permanent vision already require reuse | Maintain incremental machine-readable operation/access map, linking actual owners, callers, contracts, entry paths, auth limits and test evidence; prefer existing exports/contracts, no duplicate API or runtime overhead; defer out-of-scope gaps | Map actual touched semantic surfaces and immediate dependencies; source/revision and JSON validation, before/after routes, explicit gap/coverage counts, real existing command results; map outside shipped package | OPEN |
| L01 | Imported lab docs contain future implementation and acceptance gates | Preserve exact source imports, mark lab runtime/qualification DEFERRED; reuse current harness only, extend canonical machinery if scoped gap | No lab source/runtime changes, no new runner/campaign; existing protected tests where authorized | DEFERRED (scope guard active) |

## Recording template (repeat per substantive implementation commit)

- Decision IDs / gate:
- Prior revision / new revision / branch:
- Source files, functions, affected call sites / exact diff:
- Reproduced symptom or hypothesis (label explicitly); baseline evidence:
- Chosen repair, alternatives rejected, reason existing machinery was sufficient or necessary extension:
- Preserved contracts and protected controls:
- Exact test/build commands, environment, exit status, counts, failures; before/after evidence paths and package/source digest:
- Resource measurements (if available), constraints and rollback/checkpoint:
- Verdict: OPEN / PARTIAL / VERIFIED (specify tier) / BLOCKED / DEFERRED; remaining work and next action:

Record in destination laboratory/LEDGER.md and reasons/thissucks.md with stable references to this register. Do not alter imported archival documents. Document every substantive change, including failed attempts and reversals. Use short coherent commits, no credentials or personal diagnostics in Git. Update verdicts only with actual evidence. Reproduce real customer use with existing authorized harness and physical owner acceptance where available. No automatic release.

## Pre-handoff documentation verification criteria

Check all decision IDs appear in the active work order or linked register, no old debug OFF or static artwork allowance (including reduced motion) overrides latest policy, grammar is deterministic, source/target branches are immutable except assigned branch, and lab qualification is deferred. All runtime gates remain OPEN until executed evidence. Check tree diff is documentation-only and all source import blob identities are preserved.

## Final supersession provenance

At f027c75f6dc8233d81f4a457e8888e619a3ead10 the audit recommendations had been documented but allowed settled reduced-motion static Cluddy. Owner expressly withdrew all static History artwork. A06 and updated A01–A05 supersede that earlier allowance. The four provider motion assets remain; at most three mounted concurrently, existing 250 ms settle gate. Asset deletion is conditional on references, not blanket deletion. No runtime test or repair claimed.

## Executed checkpoint

The [release ledger](LEDGER.md), [access map](GRAFT-2-ACCESS-MAP.json) and [observations](evidence/graft-2/index.json) record verification of the four implemented gates at runtime `9a5337d3`. Controlled browser/module criteria passed as recorded. The exact baseline reproductions and supplemental matched failures are retained. Installed and physical Windows/live acceptance remains open. L01 remains deferred.


## N07 — owner physical upgrade follow-up (OPEN)

Owner report: existing website fails closed-Shelf success notice, new website works. Root cause unconfirmed; refresh result pending. Compare installed pre-update tab, refreshed tab and new tab; prove saved ON/OFF behavior and exact receipt without unnecessary overhead. See current work order N07. Earlier controlled evidence remains valid within its tier.
