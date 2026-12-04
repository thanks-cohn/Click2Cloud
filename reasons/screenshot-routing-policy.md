# Screenshot routing policy — owner direction, not implemented

Baseline: [127-entry source-derived logic baseline](screenshot-routing-baseline.md), runtime 65356b6. This document records desired behavior separately; it is not evidence that the runtime already conforms.

| ID | Customer action / condition | Required observable result | Baseline comparison |
|---|---|---|---|
| P01 | Select Local as destination | Local for that selection; no hidden remote substitution | R04, R06, R10 |
| P02 | Select Google Drive | Google Drive, selected account and intended location | R04, R06, R10 |
| P03 | Select Dropbox, OneDrive or R2 | That provider and selected destination | R04, R06, R10 |
| P04 | Explicit provider fails authorization | Report actual failure; preserve selection; never silently substitute Local or another cloud | A08, A10, H17 |
| P05 | ReDown Folder unavailable | Existing approved safe same-account General Cloud fallback only; expose reason and effective destination | L04–L06 |
| P06 | Upload outcome uncertain | Reconcile original operation, never create another copy merely to show success | U09–U14 |
| P07 | Select Automatic deliberately | Apply documented Automatic selection policy; make chosen destination visible; no implicit Local | A01–A09 |
| P08 | Customer intentionally sets multiple destinations | Preserve explicit fan-out, explain which rules apply and show per-output outcomes | R02–R03, R11, L09–L14 |
| P09 | Top default and independent website/shortcut rule overlap | No hidden or misleading precedence; exact contract needs owner decision before implementation | R10, C07 |
| P10 | Reconnect, refresh, restart, failure or retry | Preserve explicit configuration; retry original admitted intent | H06–H07, U17 |
| P11 | Codex journey executes production selector and capture | Independently assert requested/effective/confirmed destinations and error outcomes; deterministic given same relevant inputs and provider state | E06, Q01–Q14 |

## Qualification

Use actual production selection APIs, commands and receipts; verify remote parent/object/bytes or local Downloads and absence of unintended outputs. Cover every provider, overlapping rules, authorization loss, folder fallback, duplicate claims, retries and restarts. Compare row IDs before and after each future change. A verified folder delivery does not establish full routing correctness. Do not implement an unapproved global default override that destroys intentionally configured independent rules. No runtime change in this commit.
