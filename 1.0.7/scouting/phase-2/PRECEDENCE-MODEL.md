# Screenshot precedence

Apply the [binding owner clarification](../../../reasons/CODEX-deterministic-screenshot-default.md#binding-owner-clarification--visible-routing-virgin-onboarding-only) after the [vision](../../VISION.md). The representative card is the top selector's committed rule. Active matching cards are additive. Selection, binding, and delivery use separate precedence checks.

| ID | Interaction | Controlling decision | Status |
| --- | --- | --- | --- |
| P01 | Virgin, no provider, no authored rule | Empty rule list yields a no-match on ordinary activation. Explicit Local needs no grant. Native right-click Local is a different path | Pinned source and planner. Founder journey leaves the untouched default question open |
| P02 | First verified connection versus slow first location proof | Reserve first qualifying event, retain same pending slot until proof/explicit edit. Basic needs folder proof; R2 needs exact bucket/session. A pending-only operation can report readiness reason | Binding policy and fixture |
| P03 | More providers while pending or after confirmation | Neither displaces reservation or established intent. Simultaneous Basic keys in one event use provider list order before Cloudflare. Cloudflare batches may reserve a provider-only placeholder. Current choices sort by timestamp and former Cloudflare-first order; this is presentation ordering | Event tie policy needs founder decision |
| P04 | Explicit Local, explicit cloud or confirmed import versus late proof | Successful committed edit/import wins. Canceled or failed action leaves earlier state. A menu-only import has its separate contract | E-WRITER-RECOVERY, E-IMPORT-PROOF, order fixtures |
| P05 | Default card versus advanced card | Both produce claims if active and matching. No suppressive priority. Inactive representative still appears as configured; toggling it changes participation only | Binding policy, E-ORACLE-FINITE |
| P06 | Shared versus dedicated | Shared applies to both stable commands, dedicated to its one command. A dedicated card does not suppress a shared card | Binding policy, E-ORACLE-FINITE |
| P07 | Matching versus nonmatching website | Empty or any All succeeds for eligible URL; exact URL, exact host or exact domain/subdomain clauses combine with OR. Inactive and retired cards are excluded before output | Binding policy, E-ORACLE-FINITE and domain/URL edge tests |
| P08 | Matching cards share destination or specify distinct ones | Optional dedup groups equal canonical keys and retains all contributors. Otherwise separate logical outputs per rule. Physical coalescing can also join explicit General Cloud and folder fallback on same root | Binding policy, source and fixture |
| P09 | Multiple accounts/providers | Exact provider and authorized account/root, with validated legacy Dropbox account-only compatibility. No alternate account/provider or implicit Local | Binding policy, transport fixtures |
| P10 | General Cloud, linked folder and unavailable folder | General Cloud selects its exact root; a ready folder selects its verified identity. Missing readiness or definitive precommit rejection permits reasoned same-root fallback. Ambiguous write, account mismatch and auth failure keep their respective failures | Binding policy and source/fixture. Legacy absent location identity and duplicate physical-output boundary remain open |
| P11 | Configured-empty, missing and invalid | Confirmed empty prevents election. Missing preference currently looks virgin. Corrupt record errors. Existing identity is not enough to recover a prior route | Source and E-PREFERENCE-LOSS |
| P12 | Representative scope versus quick edit | Quick edit changes only destination of existing single-target card. It retains inactive or restricted scope. Null Automatic and quick edit of multi-target card reject; advanced editor remains available | Source and fixture. New behavior needs founder approval |
| P13 | One-off versus ordinary route | Runner's explicit one-off target bypasses configured matching and budget, keeps normal eligible tab/binding/transport checks. No ordinary GUI/agent entry for arbitrary one-off was verified at this graft | Source and E-ORIGINAL-PLAN |
| P14 | Retry versus newly committed settings | Retained operation, output, original exact binding and bytes/fence win. Verified outputs are not replayed; ambiguous Basic commit stays read-only until evidence supports resolution | Binding policy and suite |
| P15 | Budget overrun versus otherwise valid matching request | A stored over-cap command blocks before planning; active budgets count scope-restricted/unavailable cards too. An improving mutation can proceed under the prior-budget rule | Provisional owner policy plus source and budget fixture |

```mermaid
flowchart TD
  A[Chrome command or deliberate one-off] --> B{Slot and eligible tab}
  B -->|Invalid or busy| X[Typed feedback]
  B -->|Admit| C{Separate one-off target}
  C -->|Yes| F[Form explicit request]
  C -->|No| D[Read committed rules and check command budget]
  D --> E[Collect all visible active command and site matches]
  E -->|None| N[No match or pending proof reason]
  E -->|Claims| F
  F --> G[Exact binding and safe same-root resolution]
  G -->|All unbound| U[Block before PNG]
  G -->|Some bound| H[Capture one PNG]
  H --> I[Per-output live authorization and dispatch]
  I --> J[Verify actual object or Downloads completion]
  J --> K[Publish applicable receipt and feedback]
```

A retry starts at the original receipt and retained PNG or read-only evidence. The customer's current routing changes affect future admissions. See [source and exceptions](LOGIC-TABLES.md) and [owner decisions still needed](UNKNOWNS-REGISTER.md).
