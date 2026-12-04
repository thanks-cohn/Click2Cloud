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

## Owner clarification — explicit selection is authoritative

December 3, 2026: the owner reiterates that if the customer selects something, that is the destination, and the initial automatic routing is to the first cloud they connect. Explicit intent must win over generated defaults, cached readiness, stale rules and connection chronology. Interpret “first reroute” as initial Automatic selection, not authorization-failure substitution. Do not invent an implicit Local fallback. Preserve the already approved same-account ReDown Folder to General Cloud exception with observable evidence.

Proposed implementation boundary: for ordinary captures under an explicit top selection, resolve that selection first, and do not let an ordinary rule silently substitute or append another destination. Keep saved website/shortcut/multi-target rules intact; a separately intentional rule invocation or clearly indicated rule-routing mode may use them. The exact UI for that mode is not yet implemented or approved. First-connected-cloud chronology applies to Automatic, not explicit selection. A temporary failure must not silently change the selected provider. Distinguish an explicit user disconnect/removal from temporary authorization failure in the eventual Automatic recovery specification.

This is a target contract and a proposed narrow authority change, not a runtime implementation. Preserve successful graft 06 and compare against R01–R13, A01–A13 and L01–L14 before/after. Qualify explicit selection against conflicting active rules, failed authorization, reload, reconnect, both commands and actual saved outputs. Do not delete customer rules or change provider adapters to achieve routing precedence.

## Owner refinement — default card is the representation of committed default

The top screenshot destination selector is the controller; the Default Screenshots card is the representation of the same overall persisted default state. A successful selector commit automatically updates the displayed card and ordinary default capture behavior. Do not require a separate Save button or a second edit of the card. Cloudflare directory selection retains its existing explicit directory confirmation. Do not present an uncommitted or failed selection as saved. Establish initial default from the first successfully connected cloud only when no default has been established; thereafter only deliberate customer changes in Screenshots may modify it. Provider failure, subsequent connections, refresh and reload must not rewrite that default. Keep the prior safe same-account folder fallback observable as an effective destination, not as a preference change.

Preserve the default card's existing aesthetic and customer-created rule data. Inspect generated provenance, legacy manually created cards and manifest round trips before deciding how to bind the card to the default; do not identify a card solely by display name or silently repurpose independent customer rules. The generated card should read the committed default, not a separate stale destination list. Preserve explicit custom-rule functionality and settle its invocation/precedence without hidden overrides. Use one serialized commit, with the renderer reading the committed response; test failure and reload, as well as selector/card/actual receipt agreement. Historical rationale: 18f09cb introduced rule-driven captures, 334670e added default card, a6145ec introduced fallback selector, 70089ee corrected generated rule routing but did not synchronize its displayed destinations. No runtime changes in this refinement.

## Owner decision — separate provider defaults from global default; controlled legacy retirement

December 3, 2026. Cloudflare retains redown/screenshots/ as its provider-specific default. It does not own the global screenshot default. The first successfully connected provider establishes the global default once, provided no customer selection exists. Persist that exact target; do not recompute it on subsequent connections, temporary auth failure, logout/disconnect, restart, refresh, or capture/upload failure. If unavailable, preserve it and report unavailability. A deliberate change in Screenshots changes it; a previous intentional Local selection is not overwritten by first cloud connection. Approved same-account safe folder fallback changes the effective output, not the preference. No implicit cross-provider or Remote-to-Local substitution. For Cloudflare retain explicit bucket/directory selection and existing confirmation semantics.

Keep the historical generated rule programmatically for compatibility, but retire its matching, claims and Automatic suppression authority for new default captures. Do not hide an active competing rule. Render a replacement Default Screenshots card as a projection of the committed top selection; the GUI must never present a different destination from the one used by the engine. Do not identify legacy records by display name alone. Manually authored default-named records or edited generated records that lost provenance require explicit migration handling, not silent retirement. Preserve intentionally authored custom rules and their saved data. November 20 frozen additive matching contract is a separate intentional feature; exact interaction with the new authoritative default must be explicitly qualified rather than accidentally changing that feature. One-off selected destination remains independent.

First-connection persistence must be performed in existing serialized configuration machinery, with race-safe first-writer/explicit-selection precedence; no dependence on opening Screenshots or on a visual card existing. Older profiles with missing connection chronology cannot prove historical first connection; distinguish migration policy from virgin behavior. Portable manifest import is a deliberate user-authorized configuration operation; preserve schema/legacy provenance and historical receipt readability. No runtime change in this increment.

## Owner requirement — location proof, automatic representative card and Codex truth tables

First cloud connection establishes initial provider ownership; the representative default card forms automatically when the intended location is proven. Thereafter the top selector alone controls ordinary default changes (or explicitly authorized configuration restore). Require before/after logic tables, routing tables, truth tables, invariant and manifest round-trip qualification in the next Codex assignment. See [CODEX-deterministic-screenshot-default.md](CODEX-deterministic-screenshot-default.md). First-connection versus location-proof timing is a race to qualify; reservation is a proposed safeguard, not a new approved schema. No runtime change.
