# Codex independent experiment audit and change ledger

Status: awaiting next Codex execution. Prepared as a mandatory deliverable, not a completed audit. Frozen full regression reference: 2085bd3a597d08a38c5fae5b47b76acb74de2b4a on test-google-drive-folder-recovery. Codex-only working branch: codex/test-google-drive-folder-recovery. Target candidate: ReDown 1.0.5 / Chrome 3.35.5. Pin actual execution revision separately; do not modify original branch.

## Authority
Follow the final distillation and mandatory comparative audit in [thissucks.md](thissucks.md) and [CODEX-deterministic-screenshot-default.md](CODEX-deterministic-screenshot-default.md). The [graft experiment ledger](graft-experiment-ledger.md), reports, owner evidence, and before/after logic tables are historical evidence; retain them unchanged. This new document is the independent Codex decision trail. Its name does not restrict it to changed code: retained, rejected, superseded, failed, and blocked cases must be included.

## Method and decision gate

1. Inventory every experiment and later correction from the historical ledger and source commits. Establish exact runtime ancestry, intended result, observed field result, affected components, and current status. Include older failed and reverted experiments.
2. Reproduce the relevant baseline behavior, measure the actual defect/risk, and execute existing targeted and regression tests on a pinned baseline. Identify pre-existing failures. Use equivalent environments, fixtures, input cases, and pass criteria for fair comparisons; report differences when parity is impossible.
3. If a better alternative is justified, record the hypothesis and mechanism before changing code; isolate it in a reversible commit. Compare behavior, failure recovery, resource consumption where relevant, complexity, dependencies, and longevity. Execute targeted tests, negative controls, and relevant regression suites on both baseline and candidate; run the final integrated regression suite on the retained result. Where live provider verification is necessary, use authorized journeys and independent destination/byte evidence.
4. Retain a candidate only if it demonstrably improves the intended result or reliability, preserves established behavior and does not introduce detected regressions. If the original is better or the comparison is inconclusive, retain the original or keep the candidate provisional outside the accepted baseline. Revert regressing alternatives. Do not resurrect superseded/known-broken historical behavior. An untested proposal is not a better implementation.
5. Record actual results (pass/fail/blocked/not run), exact commands, counts, evidence references, test environment, risks, open gaps, owner field confirmation and rollback reference. Distinguish absence of detected regressions from proof of universal safety.

## Experiment inventory (seed rows; expand from actual history)

| Experiment | Intended outcome / historical context | Independent decision | Evidence |
|---|---|---|---|
| 01 | Recent Google grant experiment | Pending | Historical ledger |
| 02 | Google folder transaction experiment | Pending | Historical ledger |
| 03 | Revert prior problematic candidate | Pending | Historical ledger |
| 04 | No implicit Local fallback | Pending | Historical ledger |
| 05 | Google folder preparation and stage evidence | Pending | Historical ledger |
| 06 | Google screenshot authorization continuity; owner reported folder delivery success | Pending | Historical ledger / 65356b6 |
| 07 | First-click Connect; owner-confirmed field success pending independent review | Pending | experiment-07-first-connect-click.md / 0828ed1 |
| 08 | Connected caption overlap candidate | Pending | experiment-08-connected-caption.md |
| 09 | Compact feedback, stable card layout; top placement superseded | Pending | experiment-09-stable-feedback.md |
| 09b | Bottom floating notifications above fixed footer | Pending | experiment-09-stable-feedback.md / a66228c |
| 10 and follow-up | Storage-full quota evidence/mascot, local expandable receipt, preserved uncertainty and Local notice ownership | Pending | experiment-10-screenshot-storage-receipt.md / dc2b6cc |
| 11 | Bare close glyphs on Welcome and dismissible Shelf notices | Pending | experiment-11-bare-notification-close.md / 2085bd3 |

Seed summaries are not independent findings. Verify exact historical scope, outcomes and commits, and add any missing experiments before declaring inventory complete.

## Required entry per experiment / alternative

- Experiment ID, historical report and pinned source:
- Intended customer result and relevant truth-table IDs:
- Existing implementation / evidence / limitations:
- Baseline revision, environment, commands and actual results:
- Concrete alternative considered (or reason no alternative is warranted):
- Candidate revision and files/functions changed (if any):
- Before/after logic and observable behavior:
- Targeted, negative-control and regression comparison:
- Reliability, longevity, resource use, dependency and complexity tradeoffs:
- Disposition: RETAIN / REPLACE / REJECT-REVERT / SUPERSEDED / BLOCKED-PROVISIONAL
- Reason and supporting evidence links:
- Remaining risks, owner acceptance and rollback reference:

Record each failed or abandoned alternative separately even when no changes survive. No fictional tests or placeholder results marked as passed.

## Final consolidated ledger

| Experiment / change | Original revision | Retained revision | Decision | Reason / evidence | Regression status | Rollback |
|---|---|---|---|---|---|---|
| Awaiting execution | — | — | Pending | — | Not run | — |

## Completion gate

Before final handoff: all historical experiments inventoried and dispositioned; every candidate/reversion documented; actual comparable targeted and regression results recorded; final integrated build and tests reported, including baseline failures; unresolved contract decisions and blocked tests explicit; original and final revisions plus rollback references recorded; owner Windows/live-provider verification pending where not performed. No unconditional release approval on missing evidence. Preserve historical ledger and original working references. No merge or publish unless separately authorized.

## Incoming owner evidence (not independent Codex qualification)

December 3, 2026: owner reports “works!” following Experiment 10 candidate dc2b6cc handoff. See experiment-10-screenshot-storage-receipt.md. Preserve this field observation; independently reproduce and qualify exact cases before final disposition. #needs-codex-approval #no-further-issues-not-proven-yet

## Owner baseline freeze and mirror handoff

December 3, 2026: owner reports current branch is beautiful, responsive and has resolved many issues. Full regression baseline frozen at 2085bd3a597d08a38c5fae5b47b76acb74de2b4a; mirror created from that exact SHA. This is overall owner feedback, not individual test execution or independent release acceptance. Compare full baseline against 1.0.5 candidate, log all actual results and preserve original branch. Owner may manually push annotated tag 1.0.4-golden-graft-baseline. No runtime/version changes or test execution in this handoff commit.

## Owner contract clarification — pending independent execution

Visible matching active cards are the sole normal capture authority; representative default is one logical card, intentional additive claims preserved. Virgin first-cloud establishment ends after successful deliberate screenshot routing edit or confirmed screenshot manifest import; no hidden rearm. Current format and actual Golden Graft upgrade only, no broad historical migration. Separate read-only longevity and agent surface reports required; no unrelated API or runtime implementation. Record revised T01–T45/B01–B45 test results, baseline failures, visual/performance comparisons and open decisions here. This entry records assignment changes, not test results.
