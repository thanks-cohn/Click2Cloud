# Audit scope and denominators

Reviewed executable source is `be70f58ff281bd06b69f342f80fae965db506c0d`. The version-only checkpoint is `8fc00de12d087973428c065ea59d6c70a7d2adfa`. The owner-approved protocol and starting revision are `b0c07ec1963805b3019682c11a1136f3e0cb2ab2`. This freeze precedes scored lookups and construction of the linked records.

- Production includes all tracked `src/`, `extension/` and `right2cloud-module/src/` paths. Maintained build inputs also include package/lock, Worker configuration and build/import-check entry points. Runtime text, binary assets and callable declarations are counted separately. Generated `dist`, dependencies, archives, dated donors and historical snapshots are excluded from production counts. The active Python package and referenced CMD launchers are a separate execution surface.
- Meaningful symbol census uses named function/class declarations, exported constant declarations and named arrow declarations at a statement boundary in active JS. Aliases, anonymous callbacks, object methods, dynamic edges and private closure values beyond this grammar remain outside the census. An exact source anchor may still refer to those operations. The existing workings map is the canonical legacy inventory. Its 95 behavior IDs and 64 transition references are carried forward through the current file/symbol check with source-only status.
- The 37 decision IDs below stratify current verification. Working tests are independently written fixtures with explicit outcome assertions. Existing case names and old production evidence are reviewed separately. Status per row means source-supported, observed matched, observed conflict, untested or blocked. Scope counts cover independently meaningful actions, with variants in decision tables.
- Methods are the exact 82 canonical registry keys, excluding shortcut descriptors and separate browser/native messages. Diagnostics denominator uses the unique tokens and path/code pairs from the existing lexical workings error inventory. Those tokens include states and are neither a runtime enumeration of every diagnostic branch nor a count of emitted errors.
- Transfer denominator is a frozen 16-route matrix spanning Local, Cloudflare and Basic providers. Basic Google Drive, Dropbox and OneDrive are checked as separate providers where their contracts apply. The Python bridge is a separate subset. No large live campaign, destructive operation or new bridge. Active installed/live acceptance and independent cold-agent execution are separate.
- Lookup strata are the frozen [16 prompts](sti/tasks.tsv), with separate source/contract/evidence oracle. Budget 5 seconds and 6 lookups per trial, two deterministic repetitions per condition per cold/warm stratum, seed 109. No independently scored human/agent trial was available. Single-process descriptive measurements, 25 minutes implementation/indexing target, four minutes for lookup trials and 15 minutes for regression/packaging, with justified extensions logged. No token or CPU-saving estimate.

| Domain | Decision IDs fixed before scoring |
| --- | --- |
| Notifications | N01–N08, plus N09 (timing risk) |
| Native and readiness | J01 Simple, J02 Narrow, J03 Depth, J04 visibility/Flat, J05 ACK, J06 reconnect, J07 readiness |
| Screenshot | V01, V03, V06, V07, V08, V09, V10, V11 from the historical 1.0.8 table, reviewed for current applicability |
| Transfers and recovery | X01 Local save, X02 upload, X03 existing-object download, X04 Basic History download, X05 Python authority, X06 cancellation/reconciliation, X07 CURRENT |
| History, Queue, Downloads, Explorer | S01, S02, P01, A06, D09 (Downloads count), J08 (queue receipt) |

Transfer rows frozen at this gate: X01-L1 Local native save, X01-L2 Local screenshot, X02-R1 Cloudflare public source, X02-R2 Cloudflare resident file, X02-R3 Cloudflare durable selection, X02-R4 Cloudflare direct screenshot, X02-B1 Basic native save, X02-B2 Basic screenshot, X03-R1 exact Cloudflare read, X03-R2 Cloudflare single file publish, X03-R3 Cloudflare ZIP, X04-B1 Basic History object, X04-B2 Basic History screenshot, X05-P1 approved lab upload, X05-P2 pre-existing lab download, X05-P3 lab roundtrip.

Added V11 before any trials after reading the established no-match contract. Initial substantive denominator 36, final 37. This separates the configured no-match guard from missing/corrupt storage.

Added X03-A1 as an explicit unsupported registry disposition after reviewing `dispatchExplorerSave` at the actual engine boundary. The transfer denominator stays at 16 applicable rows, plus one unsupported row. Multiple Basic providers share row structure but are counted independently where applicable.


## Measured coverage

| Denominator | Observed coverage |
| --- | --- |
| 304 tracked production files, 237 own JS, 2,604 lexical named declarations | 293 existing fingerprint paths, 79 directly linked production paths, 123 exact named declarations linked. The separate corpus includes 114 tracked Node test files, 90 scripts, 24 Python files and four dated laboratory launchers. |
| 37 current decision rows | 37 source-anchor-validated. 35 exercised with a discriminating outcome, 34 matches and one policy conflict. One source-only recovery gap and one installed blocker. |
| 82 trusted registry methods | 82 scoped and schema-checked. 16 controlled method-test links, one controlled adapter link and 65 source/schema dispositions. The bridge directly forwards zero registry methods. |
| 16 applicable transfer rows, 24 provider/route cells if Basic providers are expanded | 15 controlled route rows plus one controlled adapter row. One further unsupported dispatch route is outside the applicable denominator. Fixture proof covers specific paths reflected in each row. Installed/live acceptance is separate. |
| 95 workings behaviors, 64 transition references, 10 entrypoints, 64 historical GUI journey IDs | Existing source-path/symbol and registry parity checks passed. There is partial crosswalk coverage of the historical journeys and no claim that all 64 were replayed. |
| 904 distinct inherited lexical diagnostic/status tokens in 1,624 path-token pairs | The existing source inventory remains available. Current rule records directly connect three tokens from that historical set and additional newer notice/bridge codes. Emission for every path/token is untested. |

[Exact census](evidence/inventory.json) · [table validation](evidence/index-validation.json)
