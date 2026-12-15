# Communication contracts and recovery notes

For Mini 0.1.16 and Kit 0.1.19 at [a4ebe57c](https://github.com/thanks-cohn/Click2Cloud/tree/a4ebe57ccc6753535bd3d35db90f7b32e152516e). [Index](README.md) · [Inventory](catalog.md) · [Admission metadata](catalog.json) · [Observed dependencies](dependencies.json) · [Protection register](../../../../untouchable.md) · [Verification](VERIFICATION.md) · [Wire and storage shapes](contract.schema.json). Continue the [prior technical walkthrough](../onedrive/KNOWLEDGE.md), [Dropbox evidence](../dropbox/KNOWLEDGE.md) and [instrument notes](../../campaign13/KNOWLEDGE.md). Mini paths below are relative to [redown-mini/src](../../../../redown-mini/src). Kit paths are in [campaign13](../../campaign13). AS-IS line numbers belong to bda69656.

## What owns each result

```text
native leaf → generation + lane check → browser source ┐
Alt+Q → ticket + rule snapshot → capture              ├→ operations → local or provider proof
                                                      └→ output journal → History / reports
changed aggregate or admission → worker.outcome → recorder + action presenter
                                              → redown-outcome → existing Shelf presenter
                                                              → optional console listener
Shelf RPC reply → report or error → existing Shelf presenter
presenter → first match → gesture and duplicate check → optional paint gate → timeout
provider pushes → authoritative refresh → unchanged inline text → optional ready aside
```

The worker owns native selection, the screenshot command, reconciliation, title and badge. It never imports the new API. The sender makes no presentation acknowledgment a prerequisite. Shelf requests still wait for real RPC completion. Keep notification work downstream of those responses. The durable row, output IDs and evidence remain in the instrument and History. An admission failure may precede the first journal write. The action title and recorder see outcomes even when a configurable notice is blocked. The new settings key is outside the operations/config refresh filter in shelf.mjs. No new manifest permissions, network service, authentication surface, externally callable endpoint or diagnostic session.

| Baseline owner | Observed or source-supported rule | Protection and follow-up |
|---|---|---|
| worker.mjs 46–78, 138–223, 238–276, browser.mjs, config.mjs | Authorization, selection revision, generation and ticket precede execution. Native and screenshot choices are different domains. Admission may emit only a code. | No new menu or provider RPC. Verify real pinned action, current leaf and assigned shortcut after login. |
| operations.mjs 113–143, 319–465 | Mutate first. Journal and changed outputs are emitted separately. Any uncertain output dominates the presentation state. Completion with multiple outputs is distinct from partial or pending. | Never infer delivery or terminal evidence from a badge, trace or timeout. |
| downloads, google.mjs, dropbox.mjs, onedrive.mjs | Local download identity and file review, Google object evidence, Dropbox object and content hash, OneDrive object and byte readback remain provider-specific. | Treat unknown proofs as unresolved. Compare correct account, folder, name, length and bytes independently. No equivalence between Dropbox content hash and ordinary file SHA-256. |
| notifications.mjs 10–84 | First matching predicate wins. Suppression has no message. Success 3000, info 4000, warning 6500, error 8000 ms. Latest gesture wins, duplicate active operation and rule ignored. | The presenter still owns replacement and dismissal. No change to any predicate, title, timer, control or fallback rule. |
| shelf.mjs 11–27, 280, 509–544 | A muted admitted winner hides the old box without exposing a lower-priority message. Existing timer still runs. Protected rows paint normally. Operation ID is passed only during synchronous delivery. | Dynamic import or optional callback failure leaves baseline behavior. Early events before mount/read can still appear. Existing Escape and close handling remain. |
| observation.html and presentation-console.mjs | Subscribe only on the existing console page. Check runtime sender, event shape and exact document URLs, require a visible document and empty footer space. | No popup creation. A newer gesture, preference refresh, mouse-independent resize, Escape, hidden document, Shelf broadcast or diagnostic output can invalidate optional display. Original console output and logging take priority. |

In the open column each loaded Shelf keeps the original channel, including a temporarily hidden Shelf. Authentication is irrelevant to presence. In the closed column only one visible console with no enumerated Shelf in the extension qualifies. Title and badge remain separate in both. Calls with no context API, insufficient space, missing subscription or ambiguous windows have no extra closed delivery. Check context again after asynchronous work, discard superseded queries or waits at least one nominal lifetime. Each page loses its local cache on teardown. No replay queue. Mount and cross-window propagation can race. There is no globally atomic visibility snapshot, focus or occlusion proof. Multiple open Shelves retain legacy delivery. Test actual Chrome document enumeration and readability before relying on the added channel.

## API v1 for trusted extension pages

[Source](../../../../redown-mini/src/presentation.mjs) · [Generated shapes](contract.schema.json) · [Generator](contract.mjs). The JSON Schema describes normalized values. Regenerate with `node laboratory/agent-native/evidence/presentation/contract.mjs`. Runtime uses the module validators. Use only plain JSON objects. No custom code, arbitrary CSS, URLs, command channel, force option or text/timing mutation.

| Entry | Contract |
|---|---|
| discover(), inspect(id) | Frozen catalog, contexts, visual choices, groups and defaults, or one frozen row. Unknown ID throws UNKNOWN_ID. The null tail is suppression. Each timed row gives ID, order, matching facts, literal text, severity, lifetime, source, test, producer and anchor, audience, channel, class, reason, defaults, protected toolbar scope, mode and reach. Other rows describe source occurrences and have fewer fields. |
| signal(event, started = Date.now(), version = 1) | Frozen projection. Gesture time is a nonnegative safe millisecond integer. type required. kind, action, code, state and operationId are optional bounded ASCII tokens of 1–80 letters, digits, underscore, dot or hyphen. Null code on a real save means absent. Only boolean folderError, menuReady, unchanged and omitted flags are copied. Save additionally requires native or screenshot and a state enumerated in the schema. Other properties discarded. INVALID_SIGNAL on bad selected values or version. Correlation is optional when admission failed. |
| lookup(signal) | Revalidates and runs original decide. Returns catalog row or null. An unknown type alone suppresses. Existing general folderError/menuReady predicates can still win. Only supply authoritative facts. This adapter is used in the closed client and isolated preview. The existing Shelf consumes the original winning row to avoid replacing its decision logic. |
| validate(p), resolve(p,id,context) | validate returns the supplied object or INVALID_PREFERENCES. Pass a validated snapshot to resolve. Returns eligible, stored, reason and channel, or ineligible plus reason for a protected or unavailable path. INVALID_CONTEXT or UNKNOWN_ID on bad selectors. Eligibility is policy, separate from visibility or actual paint. |
| preflight(p,change), api.plan(change) | Same pure policy against a supplied or freshly read snapshot. Frozen result includes revision, next, affected with before/after and consumer rationale, excluded ID/context reasons, toolbar statement, confirm and allowed. Compare stored as well as effective reason. Visual changes appear in next.visual. Refusals throw before writing. Join inspect and the register for supporting evidence. |
| preferences(storage = chrome.storage, locks = navigator.locks) | Returns api. Async read and export return the same frozen snapshot. Missing key returns defaults without writing. watch(fn) reacts to that local key and returns an unsubscribe callback. Storage and Web Lock exceptions propagate to callers. |
| api.apply(change, revision, confirmed = false) | Clone, lock, read, preflight again, compare revision, require explicit true for groups and bulk, set the whole key once and read back. Returns the new snapshot. REVISION_CONFLICT, CONFIRM_SCOPE and WRITE_UNCONFIRMED are distinct. On a failed or interrupted write, reread before deciding. Cooperative locking cannot constrain external direct storage edits. |
| client(api = preferences()) | Cached page consumer. refresh() reads and publishes the latest generation. read() can return undefined until loaded. subscribe(fn) returns unsubscribe. stop() removes the storage listener. allowed(id,c,operationId) records a gate decision for supported paths. Cold open falls back to baseline, cold closed stays off. A failed later refresh can leave the last valid snapshot. |
| context(surface, facts), readyCopy(provider, status) | shelf returns open. observation requires visible (defaults true), shelves 0, consoles 1 and room true. Otherwise null. Readiness requires connected and folderReady with no connectionError, folderError or folderPending. Unknown providers have no approved phrase. |
| record(id,context,reason,operationId,selection), trace() | Internal trusted metadata only. Bounded 64-entry per-page FIFO. at is wall time. Only hexadecimal/hyphen operation IDs of length 8–80 are retained. trace returns a copy. No persistent global trace. No filename, path, account, raw content or credential should be passed. No public mutating RPC. |

### Preferences and the UI

Storage key `redown-mini.presentation.v1` holds exactly version 1, revision (starts at zero), open, closed and visual. All switches are booleans. Both master and consumer and each applicable severity start on. All 27 admitted open leaves start on. Six closed leaves start off, namely busy, empty, no-rule, pacing, pending and partial. Only info and warning have eligible closed members. A missing context is unavailable. The debug receipt is ordinary consumer feedback. There is no separate debug popup group. Diagnostic recording stays independent.

The order is winner → protection → context → master → consumer → severity.* → ID. First disabled key supplies the reason. No mutation on dry-run. Each accepted write advances revision including no-op writes. Use the following exact actions.

* `{action:"set",context:"open",id:"pending",value:false}` sets one boolean. Groups are master, consumer, severity.info, severity.warning, severity.error and severity.success where populated. Changing an ancestor leaves children stored.
* `{action:"mute"}` turns both configurable masters off. `{action:"defaults"}` restores only the notice columns. Neither touches visuals or operational settings.
* `{action:"visual",id:"edition",value:"cluddy"}` selects standard (default) or cluddy. palette is day (default) or night. title defaults to Finger Paint, description to Schoolbell. Both also permit standard and all five bundled fonts listed in the schema. Each reset button changes just its font.
* `{action:"import",value:snapshot}` replaces both columns and visuals after exact validation. Imported revision never overrides the current counter. Presentation exports are separate from portable operational manifests. The inventory download contains the catalog, while api.export returns preferences.

Invalid fields including force, unknown actions, unsupported modes and values are refused with UNSUPPORTED_FIELDS, UNKNOWN_ACTION, INVALID_VALUE, INVALID_VISUAL or validation errors. An unavailable context gives UNAVAILABLE. Protected IDs give PROTECTED with rationale. Use History, inline state or the established automation predicate. No protected preference exists to import. Invalid storage disables the initial UI and falls back to original delivery. Preserve the damaged value for diagnosis. No automatic destructive repair.

Read-only example from the Shelf extension page in a permitted local development profile.

```js
const p = await import('./presentation.mjs')
const api = p.preferences()
const original = await api.export()
const change = {action:'set',context:'open',id:'pending',value:false}
const plan = await api.plan(change)
console.log(p.inspect('pending'), plan, p.trace())
```

After reviewing those exact effects, an individual write and ownership-checked rollback use the revision returned by each operation. Stop on conflict.

```js
const written = await api.apply(change, plan.revision)
const restore = {action:'import',value:original}
const scope = await api.plan(restore)
if (scope.revision === written.revision) await api.apply(restore, written.revision, true)
```

presentation-ui.mjs mounts #presentation and #presentation-design above existing Settings. Search #notification-search under #notification-review. #inventory-expand, #inventory-collapse and #inventory-export operate on the map. Read #entry-ID and #presentation-row-ID. Native checkboxes with role switch use IDs notify-ID-open and notify-ID-closed. Use getElementById for dotted groups. Their accessible name is the exact displayed text followed by “ — Shelf open” or “ — Shelf closed”. Tab and Space work. Read checked for stored, aria-description and the adjacent text for effective state. Parent On can coexist with all children off. See #presentation-status for revision/error. Reacquire bounds after scroll or disclosure. #notification-mute and #notification-defaults confirm scope. #visual-options exposes visual-edition, visual-title and visual-description. #visual-palette toggles the header when enabled.

### Composition and evidence boundaries

compose(p,id,c,definition) checks the same eligibility first. Static returns the canonical message. Dynamic uses header fixed → quiet → cat, mixed → details → marks, or pooled → notes → details/quiet → marks/cat. marks holds cat and cloud. A 32-bit unsigned seed (default 0) drives deterministic draws. Quiet excludes cloud. The conflict fixture tries a forbidden direct cloud and falls back to Static. Only pending and partial have approved History details. Other eligible messages and invalid choices fall back with a reason. No mode creates a second notification ID.

preview(signal,p,c,definition,render,load) returns the composition or suppression reason synchronously. load(path) gets only the selected local asset. render(result,diagnostic,asset) receives the composition, ID/order/kind/state/operation ID and optional unresolved asset. Rejections are contained. Selection trace covers mode, header, secondary, PNG, exclusions, seed and fallback. Renderers must stay lightweight. This isolated demo has no operational queue, standalone popup or shipping Dynamic scheduler. Production uses the existing Static presenter. It does not offer full sequence replay, per-event suppression logs across restarts or a guaranteed record of pixels actually seen. Join operation IDs to existing worker notification, output and terminal evidence for factual reconstruction. A cold page or protected winner can lack a local trace.

```js
const s = p.signal({type:'save',kind:'native',state:'pending',code:null})
p.preview(s,p.discover().defaults,'open',{mode:'Dynamic',header:'pooled',seed:1000},
  (result, diagnostic) => console.log(result, diagnostic),
  path => { const image = new Image(); image.src = path; return image.decode() })
```

Cluddy frames the supplied original and outline as a 224-unit foreground in a 256-unit square, shown in a 64px header box with a 44px day/night control and 40px icon. It uses a local cat and provider marks. Font loading swaps to system fallbacks. Failure to decode the pair preserves original art. A failed icon uses text. Existing heading, account and error elements remain. Supplementary ready phrases are “My Drive is ready.”, “My Box is Ready!” and “OneDrive is Ready!” respectively for Google, Dropbox and OneDrive. Local has no cloud readiness text. See [day](runs/day.png), [night](runs/night.png) and [Settings](runs/settings.png). Mocked storage failures in these captures exercise disconnected/error presentation. No claim of full donor parity, complete contrast audit or Windows template compatibility.

## Kit reset decisions

[Operating guide](../../campaign13/README.md#recover--reset) · [Implementation](../../campaign13/reset.py) · [Test cases](../../campaign13/test_reset.py). Request from launcher.py 781–823 and 970–982 or research.py 89–90 and 706–708. The button, console and CLI share reset. Only --same-profile is accepted for confirmation. Existing recover and report exports retain their separate meanings.

```text
Recovering → request stop if active → exclusive run lock → no outstanding marker → Ready / UNCHANGED / NOT_CHECKED
                                                      → pending v2 → identity and human profile check
                                                        → bounded manual focus and open Shelf
                                                        → exact History settlement → independent domain restores
                                                        → expansion and catalog readback → Ready / VERIFIED / CATALOG_VERIFIED
any uncertain step → preserve evidence → Needs review or Blocked
```

The result has state, restoration, readiness, dispatches (new saves always zero), interrupted run or null when lock acquired, optional run, evidence directory, receipts, domains, blocker and guidance. A contradictory resolved flag with outstanding/pending rows or a pending domain requires review. A resolved clean marker is left alone. The Kit cannot authenticate the past profile from the machine UUID. Confirmation applies only to the same environment. There is no automatic acknowledgment of a lost save.

Match reports/RUN/start.json and plan.json to the version pins, private machine.json and restore.json. Each domain needs baseline, owned values, sorted route set, mode, revision, manifest revision and pending intent. Never cross a changed selection or pending click. The original checkpoint or last reset continuation must agree. Separate reset-TOKEN folders retain prior-restore.json, reset.jsonl and continuation checkpoint when a save occurs. The original report remains. Unresolved continuation, unknown journal, malformed evidence, missing current History identity, changed receipt, pending output or pending earlier run prevents confident release. An already terminal operation can still be REVIEW_PENDING. Reacquire Chrome only on the original catalog, ensure focus, one accessible document and open Shelf. On a conflict keep the owner edit and inspect both domains. After a partial restoration retry only when ownership and identity are established. Idle readiness does not inspect Chrome. No claim that a platform call cannot hang or that the original owner incident was reproduced.

## Interpreting the measurements

[Expanded records](channels.json) derive from the same [catalog](catalog.json) via [channels.py](channels.py). The table has two policy contexts for 45 timed IDs, two protected action contexts for 13 worker IDs, and 13 independent semantic mappings. A worker event records facts from which a matching rule can be derived. The recorder does not add a new rule ID field. No second list controls delivery. The non-timed occurrence rows retain their own channels and anchors in the catalog. These are reviewed source locations. Dynamically supplied text, external scripts, host browser UI, locale substitutions and stored owner templates can extend that set. Search results alone are leads.

The producer adds zero calls, waits or subscriptions on the worker path, enforced by unchanged worker and operations blobs. The additional work runs on receiving pages. One gate lookup and bounded trace insertion occur on an admitted Shelf paint. Additional closed delivery uses at most one asynchronous context enumeration per eligible event and drops results at or beyond a lifetime. The maximum observed six-operation diagnostic duration across the final seven trials was 85 ms with all lanes released. That workload includes service simulation and is too small to set a universal latency threshold. No isolated CPU or memory guarantee. Slow page JavaScript can still delay user interaction with that page.
