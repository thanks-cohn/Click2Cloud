# ReDown 1.0.9 Rule-to-API reference

Runtime review and STI source pin `be70f58ff281bd06b69f342f80fae965db506c0d`. See [scope and coverage](SCOPE.md), [behavior and precedence](BEHAVIOR.md), [conflicts](RULE-CONFLICTS.md), [notifications](NOTIFICATIONS.md), [transfer and Python proof](TRANSFERS.md), [provenance](PROVENANCE.md), [STI results](sti/README.md) and [candidate qualification](QUALIFICATION.md).

## Start from a rule, operation, symptom or file

| Start with | Follow |
| --- | --- |
| Settings, notification, delayed claim, update | N01–N09 in [current decisions](decision-rows.tsv) and the [producer map](NOTIFICATIONS.md) |
| First save, account readiness, destination or native ACK | J01–J07, X06 and the active [workings inventory](../11.2026/workings/right-click-workings.json) |
| Capture, virgin behavior, routing, exact destination | V01, V03, V06–V11 and X01 in [current decisions](decision-rows.tsv) |
| Upload, pre-existing download, roundtrip, Local | X01–X06, [transfer routes](transfers.tsv) and [lab crosswalk](TRANSFERS.md) |
| History, gallery, Queue, Downloads and recovery | S01, S02, P01, A06, D09, J08, X07 and the [conflict register](conflicts.tsv) |
| A method or authorization question | [82 registry dispositions](api-methods.tsv), the exact [registry](../src/api/service.mjs), [typed contracts](../src/api/service.d.ts), and [per-method examples and fingerprints](../docs/api/API-COMMAND-REFERENCE.md#method-index) |

Run `python3 1.0.9/trace.py lookup N08`, `python3 1.0.9/trace.py lookup readFileChunk`, `python3 1.0.9/trace.py lookup HISTORY_INVALID_SITE_QUERY` or `python3 1.0.9/trace.py lookup src/chrome/local-save-downloads.mjs`. Tab-separated records stay usable with `rg -n -F '<key>' 1.0.9 --glob '*.tsv'`. Rule rows link the actual entry point or a browser/human route, and method rows link the applicable rule IDs where mapped. Inherited tests and exact occurrence paths remain in the original workings/decision files. [Validation and incremental review](sti/README.md) describe stale evidence detection.

## Authorized use and boundaries

`describeCapabilities` is the registry projection. Its reliability section links each method to an existing invariants/ownership/test family. `getEngineHealth` adds independently scoped CURRENT, startup, storage, native ACK and recovery status. Both were invoked through the production `createEngineApi` using injected read-only fixture authority. The 82 schema/fingerprint checks cover the registry, and [controlled discovery](evidence/api-discovery.json) exercises both capabilities projections and permission denial.

In the authorized Shelf document, use the canonical Chrome runtime transport:

```js
const invoke = (method, params = {}) =>
  chrome.runtime.sendMessage({channel: 'engine', version: '3+1.1', method, params});
const capabilities = await invoke('describeCapabilities', {section: 'reliability'});
const health = await invoke('getEngineHealth');
```

[The host-authorized client](../src/api/client.mjs) uses an expiring handle, authenticated actor, method/account grants and required confirmation. Chrome additionally [validates sender identity and document](../src/chrome/trusted-sender.mjs). Inspect returned state, code and nested data. An invocation receipt alone confirms the API observation and has a different meaning from native ACK, local-file delivery and independently verified provider publication.

Separate owners handle native menus, Chrome screenshots and user picker/permission prompts, Local browser records, the Basic provider channel, and scoped native Python. `fileAction` allows its closed list of file mutations. File picker staging and bulk/local publication traverse their current browser handlers. All 82 registry methods have scope and owner dispositions. The bridge-analogue column only calls out bounded equivalents with a different envelope and grant; the bridge accepts zero registry methods as direct RPCs. A cue in an existing family test is not proof a particular operation succeeded on any physical provider.

`npm run check:api-docs` validates exact methods, scope, schema fingerprints and examples. `npm run test:api` and `npm run test:engine-api` exercise bounded trusted-host paths; [transfer commands](TRANSFERS.md#reproduce-the-controlled-evidence) run independently. Installed Chrome and OAuth require a browser session with a valid user grant.


## ReDown 1.0.12 stabilization

The [1.0.12 behavior and authority crosswalk](../laboratory/STABILIZATION_1.0.12_BEHAVIOR.md) and [operation map](../laboratory/STABILIZATION_1.0.12_ACCESS.json) apply to this branch. This 1.0.9 reference keeps its original runtime pin and evidence.
