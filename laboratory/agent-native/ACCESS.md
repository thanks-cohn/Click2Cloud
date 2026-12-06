# ReDown execution surfaces

Find a registry method by exact name with `query.py get NAME --type method`. The trusted 3+1.1 methods use the effect-specific schemas in [service.mjs](../../src/api/service.mjs), [typed contract](../../src/api/service.d.ts) and [command reference](../../docs/api/API-COMMAND-REFERENCE.md). `createEngineApi().invoke` expects `{version,method,params}` and an authorized actor. Authorization occurs on the incoming request, resolved target bindings and response. Effect confirmation is method-specific. Treat a result envelope as a report of dispatch, with separate readback for durable effects. Use the [transfer crosswalk](../../1.0.9/TRANSFERS.md) for proof and failures by route.

| Surface | Entry and authority | What this campaign can establish |
|---|---|---|
| Internal ES modules | Import the pinned owner with explicit dependencies | Existing isolated rules/store/capture module evidence. No customer route inferred from an export. |
| Trusted in-process API 3+1.1 | `createEngineApi().invoke`, local grants, resolved account bindings, method-specific confirmation | 82 schema and registry records. Eight formerly source-only methods exercised through the real dispatcher in this campaign. |
| Shelf runtime messages | `extension/app.mjs` and feature modules → `extension/background.mjs`, trusted browser sender | Read and trace the actual route. Use browser fixture evidence only at observed boundary. No registry-to-message parity inferred. |
| Worker / provider | Scoped Cloudflare remote protocol `click2cloud-remote-2`; Basic provider authorization remains separate | Existing controlled R2/transport evidence retains independent readback. Live scopes and platform cells remain open. |
| Python lab 1.0.0 | Native messaging and private relay with pairing, explicit grants, expiry and budgets | Existing offline and authorized fixture proof. It exposes bounded lab operations, not arbitrary 3+1.1 dispatch. |
| Browser / UI | Chrome context menu, commands and permission windows; Shelf page | Chrome owns actual key assignment, active tab, native ACK, consent and capture. Use existing browser/human handoff. |
| Development harness | Explicit Node/Python commands from a disposable worktree | Readback and safe synthetic scenarios. No credential or provider authority implied. |
| Diagnostics | Existing Glaciaring and recorder seams, receipts and source tokens | Lexical diagnostic paths are candidates. Require an emitted observation from a deliberate case before asserting a real status route. |
| Proposed operations | Addendum shortcut invitation and visit-ticket Settings commit | Requirements only. No production callable route or acceptance results. |

## Direct method regression ANC-API-01

The [script](trusted-api-probe.mjs) uses the pinned `createEngineApi` and real CURRENT owner over fake IndexedDB. For History preferences and loading visual selectors, it checks exact returned fields and independent store readback, the untouched Gallery context and stale write rejection. For provider connections, login status, Shelf attention and backup roots it checks dispatcher projection against scripted dependencies. Provider session, active Chrome notification and external backup volume are separate proof.

| Test coverage | Count / tier |
|---|---|
| Methods with real store effect or readback | 4 / 82 registry methods |
| Methods with scripted dependency projection | 4 / 82 |
| Cases across the eight methods | 13, including unsupported protocol, denied writer and stale revision |
| Inherited controlled links | 16 methods + 1 adapter, unchanged |
| Remaining inherited source/schema only | 57 / 82 |
| Runtime-message route invocation in this new probe | 0 / 8 |
| Installed / live invocation in this new probe | 0 / 8 |

First attempt failed the harness's authorization oracle. It expected two calls; the existing dispatcher also authorizes the response. Updated the expected order against source and reran. [First result](evidence/trusted-api-attempt1.json) · [Passing result](evidence/trusted-api-attempt2.json)

Run the [quickstart](README.md#repeat-the-controlled-build-and-smoke-checks) with a 30-second cap and a fresh process. Store data lives in memory, inputs are fixed synthetic values and no live providers are contacted. JSON includes the exact package build ID, method, actor, result and authorization stages. Exit 0 indicates all cases completed as expected. Exit 1 preserves the first failed assertion. Remaining per-method transport work should exercise the existing canonical route in a disposable browser with source-owned authorizations, keeping before/after effects and request identities. Ordinary Python should use the documented native profile or stop with the actual capability blocker.
