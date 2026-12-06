# Campaign 003 checkpoint

[Request](../CODEX_AGENT_NATIVE_CAMPAIGN_003.md) · [Frozen comparison and frontier](CAMPAIGN-003-DESIGN.md) · [Inherited campaign](CAMPAIGN-002.md)

| Stage | Gate | Evidence |
|---|---|---|
| 0 | PASS, offline | Assigned remote and clean isolated worktree both started at `285cd1cec48cb0200079e22dc31bc43d0fa96126`, descended from Campaign 002 and frozen runtime `deadeed78990e575a176eb30af06b02936d2f271`. The normal detached build and API documentation check passed. Workflow inspection found ordinary branch CI, Main-only package/publication push triggers and manual dispatch. Zig Reference remains at the inherited evidence pin `e1f1634b693aae7e208921ec3d4caeafaf1efb02`; donor was unused. |
| 1 | PASS | The inherited oracle passed contradictory prose despite recording five one-capture attempts. The bound oracle failed that same expectation with a fresh receipt. The unchanged product behavior passed all four original obligations and 25 research tests. |
| 2–5 | NOT RUN at foundation checkpoint | See the frozen comparison and frontier for the next offline scope. |

[Baseline commands and resource costs](evidence/campaign-003/baseline.json) · [Before/after falsification receipts](evidence/campaign-003/expectation-falsification.json) · [Qualified receipt and test output](evidence/campaign-003/foundation.json)

The expectation returned by `get --type claim` is the structured observation compared by the oracle. The admitted field set and test ID identify the existing probe. Verification compares the exact package digest, file fixture digest or inline probe identity, attempt UUID, raw response hash and strictly typed observation. Each result points to the hashed obligation and raw attempt. A prior attempt's bytes cannot satisfy a current receipt with a different UUID. These controls protect against mismatched evidence, with the checked-in probe and runner as trusted inputs. `verify --runtime <built-frozen-tree> --claim SS-ROUTE-002` limits execution to the indicated probe.

## CURRENT and authorization

| Gate | Finding | Boundary |
|---|---|---|
| 2 PASS | `query.py coverage` derives inventoried files, explicit source edges, unknowns and obligation counts from existing inputs. The [frontier](CAMPAIGN-003-DESIGN.md#initial-rank) records prerequisites and blocked installed work. | An obligation count describes the scope available for verification. |
| 3 CURRENT PASS for controlled scope | A fresh fixture reads revision zero. `commitConfigChange` reached `commitProduct`, wrote revision 1 and returned partial native status. Independent raw IndexedDB transaction readback matched the reopened `getConfiguration` read and journal. Replay and stale/conflicting requests left the raw digest unchanged. An injected precommit abort left no retry receipt and preserved state, journal and checkpoints byte for byte under the fixture. | Fake IndexedDB reproduces application transaction handling. Actual disk crash, Chrome eviction and native ACK remain open. |
| 3 authorization PASS for controlled grant and storage boundary | Reused the CURRENT loss fixture. A grant missing full-configuration scope was rejected before CURRENT read. Permitted reads passed request, resolved and response checks. A revocation between resolved and response checks exposed no configuration. After removal of the established fixture DB, configuration failed with `CONFIGURATION_RECORD_MISSING` and login status completed without a CURRENT read. | Login status used a synthetic OAuth dependency. Separate unmodified OAuth, Basic, boot and sender tests passed 110/110. Browser owns popup, sender metadata and provider consent. |

CURRENT pins `product`, three mode rows, `generation`, integrity/provenance, journal/checkpoints and the replay record to a single durable transaction. Legacy reads can normalize embedded mode rows, but conflicting established rows and positive native generations with missing configuration are explicit failures. Native registration and the Chrome-local establishment marker are distinct from the IndexedDB product. The initial probe validated missing established state with a retained marker, so the authorization follow-on reused its setup and sole deletion. The recorded denial took zero additional CURRENT reads. The source map now joins the worker, API, permissions and OAuth owners. [CURRENT and authorization receipt](evidence/campaign-003/auth-current.json) · [Original auth, boot and sender tests](evidence/campaign-003/auth-original.txt.gz)

```bash
python3 -B laboratory/agent-native/query.py related getConfiguration --type method
python3 -B laboratory/agent-native/query.py related operation:ANC-CURRENT-03 --topology --direction dependencies --depth 2
python3 -B laboratory/agent-native/query.py related src/api/service.mjs --topology --direction dependencies
```
