# Active screenshot cards per shortcut — binding logic contract

Owner direction, December 3, 2026. Supersedes the earlier blanket four-card cap. This is a specification, not implemented runtime evidence.

## Settings

Add exactly one ordinary row to existing Settings, retaining its visual language, spacing and layout:

| Active cards per shortcut | 3 (default) |
|---|---|

Use one numeric input (integer), with concise help: “Cards without a specific shortcut count toward both shortcuts.” Customers may deliberately increase the number within a bounded, stress-qualified range. The upper bound has not been approved; qualify candidate higher limits, report evidence and seek owner decision if unresolved. Do not expose arbitrary or unlimited values. No editable shared counter, separate per-command settings, new dashboard or Settings redesign. Use actual configured shortcut labels where reporting conflicts, stable command IDs for logic.

## Invariants

Let L = committed positive integer limit (factory default 3), S = active cards without a specific command, A = active cards assigned only to screenshot.capture.alt-q, B = active cards assigned only to screenshot.capture.ctrl-shift-y. Valid iff S+A<=L AND S+B<=L. Free slots in a valid state: L-S-A and L-S-B; maximum total active cards at fixed S = 2L-S. Count logical routing cards, not individual destination claims, website conditions, DOM projections or deduplicated files. A shared card needs a free slot in both groups. Count conservatively regardless of website restrictions, provider availability and physical key assignment. Count a representative default exactly once in each command scope where it can participate, even if its contribution is conditional; if shared, reserve one slot in both. Retired generated records contribute zero. The budget must not create routing authority or settle the separate advanced/default precedence question.

| ID | Card state or scope | First command contribution | Second command contribution |
|---|---|---:|---:|
| B01 | Active, no assigned command (absent/null/None) | 1 | 1 |
| B02 | Active, first command only | 1 | 0 |
| B03 | Active, second command only | 0 | 1 |
| B04 | Inactive, any scope | 0 | 0 |
| B05 | Retired generated record | 0 | 0 |
| B06 | Representative default, active/shared | 1 | 1 |
| B07 | Representative default, active/dedicated | Per B02/B03 | Per B02/B03 |
| B08 | Unestablished, nonparticipating default | 0 | 0 |
| B09 | Active multi-target or multi-website card | By scope | By scope |
| B10 | Active but provider unavailable/key unassigned | By scope | By scope |

| ID | L | S | A | B | First usage | Second usage | Result |
|---|---:|---:|---:|---:|---:|---:|---|
| B11 | 3 | 0 | 3 | 3 | 3 | 3 | Allow six total |
| B12 | 3 | 1 | 2 | 2 | 3 | 3 | Allow five total |
| B13 | 3 | 2 | 1 | 1 | 3 | 3 | Allow four total |
| B14 | 3 | 3 | 0 | 0 | 3 | 3 | Allow three total |
| B15 | 3 | 3 | 1 | 0 | 4 | 3 | Reject |
| B16 | 3 | 2 | 1 | 2 | 3 | 4 | Reject |
| B17 | 3 | 0 | 4 | 0 | 4 | 0 | Reject |
| B18 | 4 | 3 | 1 | 1 | 4 | 4 | Allow if 4 qualified and selected |
| B19 | 3 | 1 | 2 | 0 | 3 | 1 | Second command has two free slots |
| B20 | 3 | 1 | 3 | 0 | 4 | 1 | Reject; cannot borrow other command capacity |

## Mutation and admission truth table

| ID | Event | Required behavior |
|---|---|---|
| B21 | Create/activate dedicated card | Validate prospective configuration, commit only valid result |
| B22 | Create/activate shared card | Must fit both groups |
| B23 | Save inactive card | Retain data without slot use |
| B24 | Deactivate/delete | Free applicable slots; do not modify others |
| B25 | Reassign shared to dedicated | Recalculate both groups; free one slot |
| B26 | Reassign dedicated to shared/other | Validate both groups atomically |
| B27 | Increase L | One committed change, preserve all cards and intent; qualified integer only |
| B28 | Lower L below either usage | Reject; preserve old L and all cards; report group needing slots |
| B29 | Competing writes | Serialize against latest revision; only valid writes commit |
| B30 | Missing setting | Factory default 3; qualify over-budget legacy state |
| B31 | Invalid/fractional/out-of-range input | Reject; never unlimited |
| B32 | Import | Preview restored intent and limit policy; atomic validation; no silent deactivation |
| B33 | Default establishment or scope edit | Count logical default once in prospective state; preserve ownership and exact target, resolve collision explicitly |
| B34 | One-off direct capture | No card created; shares existing operation gate |
| B35 | In-flight capture/retry after configuration changes | Keep original immutable admitted plan, no dropped destinations |
| B36 | Remap/unassign physical keys | Counts unchanged; stable IDs |
| B37 | Existing legacy state over budget | Preserve data; permit repair actions and unaffected valid flows; qualify migration and notify customer |
| B38 | Disjoint website patterns | Count conservatively by scope |
| B39 | Duplicate destinations or dedup disabled | Count cards by scope, separately measure actual output count |
| B40 | Restart, stale editor, persistence failure | Committed state authoritative; rejected writes do not change routing or limit |

Suggested notice: “This shortcut has reached its active card limit. Deactivate another card or increase the limit in Settings.” For shared card or limit lowering identify the affected group(s) and actual usage. Apply the same invariant across create/edit/toggle/import/default establishment/Settings writes, under existing serialized config and revision boundaries; not only in GUI. Admission should defend against invalid prospective plans without arbitrary winner selection. Existing over-budget configurations require a migration decision, not a global configuration read failure or silent automatic deactivation. Allow data export, edits reducing usage, and unaffected valid commands/one-offs. Explicitly define what happens if first default establishment would exceed a full budget; preserve first-provider ownership and pending intent, no hidden fourth claim. For manifest portability explicitly choose device-local or portable performance setting after compatibility qualification; preview any conflict, never silently increase a limit or discard authored cards.

## Resource protections

Retain two active screenshot operations globally (new captures and retries), existing PNG byte limit, retry-cache bounds and delivery verification fences. This is concurrency, not a timed cooldown. Three cards per command imply at most three outputs only for one destination per card with no other output authority; two overlapping such captures could deliver six. Multi-target cards and dedup-disabled rules may exceed this output count. Direct Cloudflare screenshot delivery uses R2 PUT/readback, not assumed remote fan-out. Qualify peak delivery concurrency, memory, CPU, bandwidth, responsiveness, cache/receipt growth, provider throttling, repeated bursts, slow/error recovery and worker restart. Additional output caps/global delivery scheduling are assessment items, not authorization to truncate or redesign. Report safe supported range; do not claim crash-free performance from the counting invariant. Execute B01–B40 and relevant production-path/negative-control tests.
