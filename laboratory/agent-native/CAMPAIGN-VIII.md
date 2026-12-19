# Campaign VIII behavioral reference

[Current Version](CURRENT-VERSION.md) · [Owner authority](../CODEX_CAMPAIGN_VIII_VERSIONED_LOGIC_EXTRACTION.md) · [Version catalog](version-catalog.json) · [Operational reference](REFERENCE.md) · [Issue registry](../../bugs-and-issues/README.md)

The behavior pins are Base v4 `fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4` and ReDown 1.0.20 `d0d2d3857811c4080af9c0c6f21cb447fb988f9c`. `631e59c690c81049f51f063ca7253979012eb29a` identifies the incoming knowledge delivery. The extracted records use format version 1 and review date 2026-12-10. The engine envelope remains `3+1.1`, the Worker protocol remains `click2cloud-remote-2`, and both portable documents retain independent format version 1. See [checkpoint evidence](evidence/campaign-viii/) for the identity, package and test checkout distinction.

[Behavior and relationship records](campaign8/logic.jsonl) give ordered predicates, outcomes, actual source pins and evidence keys. They extend the semantic ledger and the existing reference. [Executable vectors](campaign8/scenarios.json) express expected outcomes outside the implementation and carry the sanitized Local examples. [Replayer](campaign8/replay.py) uses the existing read-only Bubblewrap and seccomp sandbox. Prepare the repository's locked dependencies before containment. Run it against one of the two named Git pins with a fresh external output directory.

```sh
python3 -B laboratory/agent-native/campaign8/replay.py base-v4 "$(mktemp -d)"
python3 -B laboratory/agent-native/campaign8/replay.py 1.0.20 "$(mktemp -d)"
python3 -B laboratory/agent-native/query.py current navigate VIII-SS-MATCH
```

## Screenshot API and routing

| Order | Predicate or state | Required observation |
| --- | --- | --- |
| 1 | Chrome forwards either of the two registered command IDs; a third concurrent capture encounters two active slots | `SCREENSHOT_BUSY` before another capture. Browser owns the actual key assignment. |
| 2 | Observe focused normal window, active top-level tab and document, ordinary HTTP(S) URL without credentials | Ineligible page has no capture. A changed document, focus, or tab fences bytes. Settings failures have separate codes. |
| 3 | Explicit internal one-off, then virgin Local, then visible configured rules | One-off has null configuration revision. Legacy retired Automatic is excluded, even if active. A visible explicit default is an ordinary participating rule. |
| 4 | Applicable card count exceeds configured limit for that command | Block with `SCREENSHOT_CARD_LIMIT_EXCEEDED` before capture. Default budget 3, supported 1–4. Unrestricted defaults and command assignment interact with budget and validated edits. |
| 5 | Rule active, shortcut missing/null or matches, website list empty or any entry matches | Host exact, domain exact or dot-bound subdomain, URL exact normalized href including fragment and query. The native tab boundary still applies to unrestricted rules. |
| 6 | No claims, or all planned targets unavailable | Zero capture in these branches. For no claims report `SCREENSHOT_NO_MATCHING_RULES`. Unavailable configured destinations do not elect Local. |
| 7 | Ordered claims have the same destination identity | Dedup on coalesces across rule IDs and collects contributors. Dedup off uses destination plus rule identity. Basic physical fallback to a previously admitted root has separate same-provider coalescing. |
| 8 | One or more targets admitted | Capture the visible tab once, validate PNG bytes (8 bytes through 12 MiB), hash, fan out the immutable plan. Target identity, planned destination, effective destination, attempted target and verified result can differ, especially Basic folder fallback. |
| 9 | Result reconciliation | All confirmed yields confirmed; a mixture with confirmed yields partial; zero confirmed with pending/unknown yields unknown; all blocked yields blocked; remaining cases fail. Coalesced rows do not count as separate effects. |

Chrome keys enter through the background command listener. `screenshotHost.onCommand` deliberately returns before completion. The internal channel accepts only the allowed sender and operations. Export, validate and apply are the trusted engine's Screenshot Manifest methods. Only the existing host gate may issue a grant or consume a matching apply confirmation. Screenshot capture is not a public method in that API. A Local result belongs to Downloads; cloud snapshots exclude Local outputs even in mixed captures. Operational receipts are distinct from diagnostics, Queue projections, and notification delivery. The background's notices are asynchronous and cannot reserve a capture or retry slot.

Local uses the Chrome download acceptance and identity checks below. Basic binds Google, Dropbox and OneDrive to exact account and allowed root/location; OneDrive requires a root, Google disallows a root field in a screenshot target, and legacy Dropbox may pin its observed root. Keep request/commit uncertainty and provider-specific readback semantics. R2 direct PUT plus independent GET compares the exact key, size and SHA-256 under current account/session authority. A successful PUT or resumable acknowledgment alone is insufficient. Retry preserves the original capture/output IDs, plan and checked bytes, skips confirmed/coalesced outputs and honors the retry lifetime and commit fences. Read-only reconciliation does not resend bytes. Changed configuration affects subsequent admissions, not the prior immutable outputs.

## Screenshot Manifest v1

[Historical format and original downloads](../../codex/redown-3.35/SCREENSHOT_MANIFEST_SCHEMA.md) · [Historical JSON Schema](../../codex/redown-3.35/SCREENSHOT_MANIFEST_V1.schema.json) · [As-implemented structural schema](campaign8/screenshot-manifest.schema.json)

| Field | Accepted at both pins | Emission and semantic constraints |
| --- | --- | --- |
| `schemaVersion`, `rules` | Required exact integer 1 and ordered array | Unknown fields rejected. Rule IDs/settings revision are runtime-owned. |
| `dedup`, `diagnosticsEnabled`, `defaultHandled` | Optional Booleans, defaults true, true, false | Emitted explicitly. An import can retire virgin eligibility even when portable fields compare equal. |
| `defaultTarget` | Legacy optional target or null | Normalized into visible default provenance or dismissal. Export emits modern rule index when there is one. Historical Automatic description is stale at both pins. |
| `automaticRule`, `defaultRule` | Optional zero-based valid array indices | Must differ. Explicit default also excludes even a null `defaultTarget`. Automatic index is retained as retired provenance and filtered out by runtime routing. |
| `defaultOrigin` | Optional `first-connection` with `defaultRule` | The rule has exactly one non-Local destination with the Basic ReDown folder selector or R2 `redown/screenshots/` shape. Readiness proof belongs to the runtime owner. |
| `activeCardLimit` | Optional integer 1–4 | Omission inherits receiver budget during import. Historical closed schema lacks this field and both modern default fields. |
| Rule fields | Nonblank name, active Boolean, website array, nonempty destinations, optional shortcut or null | Duplicates canonicalize within each rule. Export omits null shortcut, strips derived connection IDs, keeps canonical order, and adds one newline. |

The parser counts UTF-8 bytes through 2 MiB and strips one leading BOM. It reports unsupported integer versions separately. Validation and Apply compare prior/incoming account scope and serialized settings under revision and configuration fences. Changed content receives new rule IDs; normalized equivalence keeps existing identity, subject to the virgin-handled transition. Import does not create provider locations or trigger capture. Use export/readback for lost replies. The Menu draft and Undo lifecycle described below is separate. Early invalid, canceled and stale requests were covered across both pinned suites.

## Right-Click API and ordered dispatch

| Phase or exception | Behavior |
| --- | --- |
| Compile | Simple uses explicitly selected destinations. Narrow projects selected paths with ancestors and per-level presentation. Depth requires live or retained bounded folder coverage; unavailable inventory does not prove folder absence. Flat changes composition, with Quick still visible. |
| Composite projection | Mode show flags and provider visibility affect presentation. Hidden rules and preserved config remain distinct. Active Cloudflare choices after Quick promotion and Default de-dup choose attention, one direct save or a branch. Basic actions are independently projected; Local stays at the tail. |
| Native registration | Validate unique ordered IDs, existing branch parents, sibling indices, contexts and flags. Journal desired rows, mutate Chrome, then recognize callback ACKs. A missing callback is uncertain. Children require parents; later independent siblings may proceed. Cold worker rechecks the current registry. |
| Selection | Browser context prioritizes audio/video, then image/source, then link, then page. Local has image/link/video/audio only; its source adapter picks `srcUrl` before `linkUrl`. Page context is distinct and other rows may allow it. |
| Full ACK | Require current and desired generation parity. Resolve item role, visibility, state and context; exact save action and bound target; then current grant. Stored registration is a repair journal. |
| Partial ACK | Independent targetless Basic actions may still dispatch under a persisted current partial result and exact installed evidence. Scoped Cloudflare save requires persisted partial state, exclusively independent failed rows, a visible enabled non-attention save and exact current row and ancestor ACKs, plus engine-owned authorization. |
| Attention and reconnect | Confirmed non-independent provider attention can open without save source. Missing or rejected Cloudflare authority can yield a reconnect-only invocation; this is a provider action, with no implicit alternate write destination. |
| Dispatch | For `dispatchOwnsAuthorization`, the engine checks live CURRENT, ACK, exact route, context, target and grant. For the other registrar dispatch path, resolve with the grant before the dispatcher. Depth can enter dedicated per-gesture gating. |
| Finish | Local browseable receipt, Basic provider-owned result or R2 Queue/History receipt. These have different state machines and authorities. ACK and browser acceptance alone do not settle file bytes or remote authority. |

The native click is a browser callback. Trusted methods include `previewNativeMenu`, `previewContextMenu`, `inspectNativeACK`, `reconcileNativeMenu` and the separate engine save and Explorer paths. Inspect the [operation catalog](REFERENCE.md) for exact names and request envelopes. Synthetic registration witness checks emitted Chrome row properties, handles a rejected CURRENT read, and verifies the same independent Local output boundary used by Screenshot. It observed the Local row's four contexts and corrected the initial five-context hypothesis. It did not view a physical Chrome context menu.

## Menu Manifest v1

[Existing portable Menu evidence](../../docs/evidence/portable-menu-manifest/) · [As-implemented structural schema](campaign8/menu-manifest.schema.json) · [Standard API reference](../../docs/api/API-COMMAND-REFERENCE.md)

Input accepts a closed plain object of kind `click2cloud.menu-manifest`, integer schema version 1 and purpose `personal-restore`. `exportedProductVersion` is an opaque nonblank bounded string, and the exporter actually supplies Chrome version. Bindings contain slot, provider, account and connection hints, and bucket name. A target refers to a slot and an already canonical prefix. Simple and Narrow have portable IDs, presentation IDs where present, labels, order, hidden and Quick, with Narrow-only visibility mode. Depth has exact root scope and positive max depth. Preferences include mandatory booleans for views and visibility, placement and nullable default target. The format also carries optional product preference groups and validated local preferences, including appearance. Semantic validation delegates to native mode/config/preference owners.

The parser rejects documents above 2 MiB UTF-8, nesting beyond depth 16 and more than 100,000 walked nodes. It rejects pollution keys recursively, duplicate binding slots/scopes, duplicate route IDs, duplicated presentation IDs per mode, noncanonical prefixes, route totals or bindings above 4,096, and nonexportable configuration objects. Leading BOM differs from Screenshot and fails. A binding can contain logical account hints and paths, while credentials, native registration, runtime revisions, setup journals, captured sources and receipts stay out. Runtime route IDs may change on import. Use normalized semantic equivalence.

| Transition | Authority, state and effect |
| --- | --- |
| Export or preview | Exact scope required. Preview saves one durable draft in Chrome Storage Local key `menuManifestState`, separate from CURRENT. Invalid syntax never creates a draft. |
| Inspect and rebind | Authorize prior and proposed scope, inspect locations and ancestors, generate a token pinned to expected revision, plan and candidates. Ready-only and replace-all semantics differ. |
| Provision | Optional exact plan approval authorizes resource creation. Check live authority, plan identity and CURRENT revision before each action; progress is durable, and provisioning still requires Apply to activate routes. |
| Commit | Exact preview and expected revision, fresh readiness, prior/incoming scopes and applicable confirmation. Write private Undo preimage, commit CURRENT with request fingerprint and retry receipt, then reconcile native and optional preference effects. Lost reply can replay an exact committed request. |
| Discard or replace | Base v4 refuses a second draft and can discard an ambiguous draft. .20 permits named replacement only after old scope authorization and reconciliation. Unsettled provisioning, missing/mismatched Apply receipt or pending preferences fence release. |
| Undo | Requires original durable Apply receipt and exact after revision, prior/restored scope and fresh confirmation. The single preimage is separate from CURRENT and can be displaced by a later failed Apply. Keep the reproduced issue open. |

The Menu parser, exporter and portable shape match across pinned blobs. The Menu service and API schema differ. In the new controlled probe, an ambiguous precommit draft with no associated receipt was discarded by Base v4 and preserved with `MANIFEST_DRAFT_RECONCILIATION_REQUIRED` by .20. The test checks writes and draft/preimage independently. .20 also persists empty progress before starting a resumed approved plan and freezes draft edits and Apply while that plan is unsettled. Exact network behavior and real provisioning remain outside controlled proof.

## Minimum behavioral profiles

These profiles define acceptance requirements for later design work. Each row classifies what is necessary for that workflow. Compatibility, security and durability constraints stay in force in every applicable profile.

| Profile | Input and state | Required effect and evidence | Current proof and open closure |
| --- | --- | --- | --- |
| Local screenshot | Valid tab/document, admitted command and active Local rule or virgin default | One valid PNG capture and one requested output per planned identity; durable owned download, zero remote effects; zero capture for no matching Local rule; changed page rejects | Both pins exercised command, Local adapter, exact bytes and reopened storage; actual installed capture, recovery and delivered physical bytes open |
| Local right-click | CURRENT readable, compiled Local row with native ACK, supported source/gesture | Only exact owned row dispatches; read source and request download; unreadable CURRENT and page click do not download; restart does not resend ambiguous accepted output | Both pins exercised compiler, registrar, handoff and reopened storage; native rendering and physical source/file remain open |
| Joint Local | Both operations with independent IDs and same browser profile | Shared download adapter keeps two distinct durable rows, scoped ownership and correct bytes. Reverse download lookup fences IDs reused by other extensions | Same fixture/hash oracle verified twice per pin. Existing Local suite covers reused ID, pending/restart and mismatched sizes; crash ordering across both operations together remains open |
| One remote | One valid account/root binding and one configured remote destination | Revalidate exact scope, preserve admitted destination, verify committed bytes with the provider's own independent comparison. Uncertain effect permits exact reconciliation only; revoked scope cannot cause fallback | Existing synthetic Basic and R2 tests plus format/route contract. Per-family installed expiry, restart and all captured source classes remain open |
| Multi-provider / multi-output | Several explicit eligible destination claims | Freeze operation, target, collected contributors and output identifiers; operate each lane, isolate failure and count verified rather than planned effects. Keep Local Downloads separate from remote History | Both pinned controlled suites cover representative fanout, partial results, changed session and exact retries. Full per-provider scheduling and physical combinations open |

### Shared data and state

| Entity | Owner and minimum contract |
| --- | --- |
| Rule and screenshot settings revision | `screenshotRulesV1` in Chrome Storage Local. Rule UUID, active/name/website/shortcut/destinations and per-rule revision. Configuration owns dedup, active budget and default provenance. A retired provenance ID is not an eligible route. |
| Route, presentation and binding | Menu compiler produces stable item IDs and separate target-bound action IDs with exact parent and generation. Provider/account/connection/bucket/prefix or Basic account/root/location are authorization boundaries. Menu Manifest slots and presentation IDs are portable references, with runtime bindings derived at the receiver. |
| Source | Chrome gesture tab/frame/media or trusted authorized source. Screenshot captures one document-bound image; right-click selects typed source from the native event and delegates acquisition. Synthetic URLs and bytes in the vectors never call a provider. |
| Configuration and generation | IndexedDB `click2cloud-current-v1` owns configuration, journal, idempotency and recovery checkpoints. Atomic revision and fingerprint checks fence stale writes. `nativeRegistration` and `currentProvenance` establish journal/history signals; current callback ACK and independently observed behavior are separate. |
| Operation/capture/output identity | Operation correlates caller, effects and receipt. A screenshot capture UUID plus 1-based output ordinal binds planned outputs and filename. Chrome download ID alone has no authority over a ReDown output. |
| Downloads | IndexedDB `redown-local-downloads-v1`, store `outputs`. Preparing → dispatching → pending → complete/interrupted/canceled/failed/unconfirmed. Ownership via both extension ID and attached data-URL marker. Recovery queries Chrome and never re-issues ambiguous requests. Size conflicts fail. |
| Transfer/Queue/History | Provider-owned remote operations retain target-specific evidence and uncertain outcomes. Queue schedules/reconciles; History reports retained operational records; Local Chrome Downloads uses its own index and lifecycle. Projections are not authorization. |
| Appearance and Recovery | CURRENT and its recovery marker can commit while appearance is partial, with Downloads still independently available. Shelf startup initiates attention/bootstrap; disabled controls or worker discovery failure cannot identify the cause on the owner's installed build. |
| Notifications and UI | UI reads and renders independent state. Terminal feedback follows confirmed evidence. Appearance preference, diagnostics and notice failures are outside the underlying effect's authority and verification path. Consider UI availability independently in every physical acceptance scenario. |

### Dependency and uncertainty

Current-only mechanisms include Chrome callback shape, IndexedDB layout, specific rendering and placement. Necessary behavior includes exact source/target admission, CURRENT and generation fencing for native action, stable operation identity, byte integrity, durable ownership and effect reconciliation. Dependencies verified by negative controls include a readable CURRENT for native routing, a matching website for configured Screenshot, and a matching persisted receipt for .20 draft release. A static dependency provides a trace lead. It does not settle minimality. See [typed relationships and reviewed source](campaign8/logic.jsonl), [topology](topology.json), [access](access-map.json), [state](state.tsv), [scope census](evidence/campaign-vii/review-runtime.json.gz) and [the incremental continuation](continuation.json).

| Adjacent domain | Knowledge and next evidence |
| --- | --- |
| Startup, UI/native and visual journeys | Partial at Chrome worker/panel boundary. Owner's installed build and first failing startup boundary unknown. Use the read-only Windows collector indexed in Current Version. |
| CURRENT, Recovery, appearance | Partial synthetic closure. .20 repeated the partial-save case and the submitted late-write case, preserving separate marker and preference evidence. Compare actual Chrome ordering before any repair. |
| Authorization, Basic and Cloudflare | Partial. Owner dossiers retain Google token lifetime and stale Cloudflare exact-root fences. No live entitlement or network acceptance is claimed. |
| Transfer, Queue, History, Explorer and notifications | Available inherited capability/fixture entries. Need per-provider source/transfer state joins, physical bytes, and failure-specific recovery causality. |
| Build and test | Exact identity comparison and generated qualification metadata are separate from application evidence. Candidate runtime qualification does not test live provider, native visual or Windows state. |

## Portability and observed limits

Read-only navigation now avoids importing Linux resource or lock modules at startup. Experimental execution still requires Linux, Bubblewrap or the existing seccomp limits. If a validation read lacks a Git object, it reports the exact missing pin and an explicit read-only fetch command. `current orient --file-only` is available as unverified orientation. Use `py -3 -X utf8 -B laboratory\agent-native\query.py current reference --section Identity` on Windows CMD. Linux clean-process simulation actively denied Unix-only imports. The Current Version reader accepts uniformly CRLF materialization of exact pinned text evidence. Broad generated-artifact validation still compares canonical bytes and needs a checkout retaining LF where Git attributes leave it unspecified. Physical Windows execution remains open.

The same new fixture exercises both native gestures at an independently reopened Downloads boundary with an expected PNG digest known before execution. Its proof ends at bytes passed to a synthetic Chrome download API and the durable owned rows. The incoming .20 P0 receipt adds reopened CURRENT plus nine separately hashed Local bytes during partial recovery. Toolbar-open remains a distinct unresolved field report. Existing Manifest Undo, Google lifetime and Cloudflare exact-root cases carry their earlier status.

Conservation uses an exact incoming manifest, finite path admissions and documented dispositions. Campaign VII remains frozen at its original audit revision. The owner release register retains RC1 and Base references with their original standing. See [Campaign VIII conservation](campaign8/conservation.py) and the [Base v4 ratchet](../../docs/engineering/base-v4-divergence.md).

Physical Chrome, real provider and full-system behavioral coverage remain open. Profile rows state their tested boundary. The Campaign VIII reference does not certify a complete minimal implementation or change any product behavior.

## Provider evidence boundaries

| Destination | Transport and independently evaluated terminal evidence |
| --- | --- |
| Local | Resolve an admitted public HTTP(S) source with browser permission at each redirect and no credential forwarding. The shared source owner bounds redirect count, size and deadline. The download owner sanitizes filename, uses Chrome's conflict uniquification and waits for exact owned state. No physical-file hash is claimed from Chrome's callback. |
| Google Drive | Persist exact reserved item identity where supported. Match object, name, parent, size and provider SHA-256 when returned, or read content and compare independent digest. |
| Dropbox | Preserve exact Dropbox account and root namespace. Upload or upload-session commit is separate from metadata verification. Compare Dropbox content hash, which differs from a plain SHA-256 of the full payload. Use exact saved item/commit evidence to reconcile. |
| OneDrive | Bind account and drive/root. Require the returned item under the intended parent and exact size. Compare provider SHA-256 when available or read back the content. Keep resumable session transport and final object verification distinct. |
| Cloudflare R2 | Screenshot's direct item endpoint binds bucket, exact object key and current OAuth session. PUT under item write scope and GET under read scope. Uncertain PUT uses exact GET first and rejects conflicting bytes. The Right-Click Worker transport and claim protocol are separate and retain their existing scope/receipt gates. |

The common adapter confirms only a result with a matching byte-verification class and size. Error-specific admission, retry, idempotency and live acceptance remain provider-specific. The captured source path and Local native HTTP source path have distinct trust assumptions. [Typed routes and verification owners](campaign8/logic.jsonl)

## Evidence totals

Both runtime pins passed 108 finite Screenshot predicate combinations and six routing controls. Each passed the eight Screenshot Manifest controls and four Menu Manifest syntax/boundary controls. Each produced two independently hash-checked Local download requests and two distinct durable rows. The pinned domain suites passed 98 cases on Base v4 and 102 on 1.0.20. Test membership differs between pins. The checked delta is limited to the reviewed slices and retains source differences and open integration questions. [Retained witnesses](evidence/campaign-viii/) · [Reproducible scenarios](campaign8/scenarios.json)

The exact incoming delivery contains 3,838 tracked paths. The isolated identity runtime contains 3,839. At that runtime the direct review ledger covers 5,945 lines in 151 applicable spans across 44 paths, including 21 whole files. Compared with the inherited 4,975 lines in 133 spans and 33 paths, this adds 970 lines, 18 applicable spans and 11 paths. The identity variants preserve earlier stable IDs and provenance. The versioned logic register carries 30 source-to-contract rows and 30 checked typed edges. The scoped registry has zero dangling endpoints. Explicit unknowns in the records cover conditional and external edges beyond that denominator. Structural census counts, installed/browser evidence and workflow conformance have separate scopes.

The repeated incoming .20 Chromium attempt reached the same worker-discovery timeout in a disposable private network namespace, before a Shelf document was observed. Its script copy omitted debug loading and was removed. That outcome leaves the cause of the installed toolbar-open report unresolved. [Installed fixture receipt](evidence/campaign-viii/shelf-availability.json) · [Temporary fixture diff](evidence/campaign-viii/shelf-fixture.diff)

## Cross-domain rejection and recovery

| Boundary | Required result | Recovery or investigation |
| --- | --- | --- |
| Browser tab, document or native CURRENT changes | No source/control state substitution. Screenshot reports the failed observation, native save rejects stale generation or noncurrent authority. | Observe a fresh gesture and current generation. A previous ACK or capture plan is historical. |
| Chrome accepts a Local download and loses its reply | Record pending or unconfirmed under the original output. An unowned or reused numeric ID cannot settle it. | Reopen the output store and match extension ID and marker against the existing download. Do not resend an uncertain effect. |
| Screenshot settings validation or confirmation fails | Settings unchanged and no capture, provision or upload. Stable transport-level wrapper distinguishes malformed requests from document invalidity. | Validate the same bytes against the fresh settings revision and confirm when appropriate. |
| Menu draft has unsettled exact provisioning or ambiguous Apply | .20 retains draft progress/preimage and returns `MANIFEST_DRAFT_RECONCILIATION_REQUIRED`. Base v4 has the documented scoped discard difference. | Re-read approved plan, current receipt and exact scopes. Consent and current receipt govern separate effects. |
| Remote write acknowledgement is lost, or readback disagrees | Acknowledgement plus verified byte evidence can settle an exact output. Uncertainty stays explicit if byte comparison is absent. | Retry/reconcile only the original operation and source/binding. Do not silently overwrite a conflicting remote object. |
| Recovery returns partial after durable CURRENT | Show a separate recovery issue. Confirmed Local downloads can coexist with unresolved appearance and a retained marker. | Observe storage read, write and readback independently, including writes that were already submitted when deadline expired. |

The native menu context, durable manifest state, admitted byte source and actual provider authorization cross separate process boundaries. The acceptance vectors test those joins under synthetic scheduling. Per-provider cancellations, transport limits, and physical Chrome/Windows scheduling still require their own fixture and remaining direct review.

## Base v4 accounting and retrieval

| Exact Git comparison | Paths | Hunks |
| --- | ---: | ---: |
| Base v4 to 1.0.20 runtime | 786 | 1,179 |
| Base v4 to incoming 1.0.20 delivery | 821 | 1,250 |
| Base v4 to 1.0.21 identity runtime | 822 | 1,255 |

The archived [hunk inventory](evidence/campaign-viii/base-v4-delta.json.gz) records exact commits, modes, blobs, five comparison pairs and dispositions. The incoming net delta still carries 101 hunks classified as unresolved mechanisms at this census depth. A family match locates the next investigation. The runtime identity's exact five-file and package proof is separate. The [admission manifest](campaign8/admission.json) accounts for changed canonical paths relative to the exact incoming delivery.

The scripted retrieval walk recovered all eight inherited answers through both local and file-only routes on both versions. Four held-out checks exercised reverse Local dependencies, Screenshot Manifest field search, Menu draft reconciliation, and rejection of an unknown term. A single-branch shallow clone could read unverified orientation and find the correct Manifest record. A validated read identified the missing immutable pin and returned the exact read-only Git acquisition command.

[Portable profile vectors](campaign8/profiles.json) include examples for the Local Screenshot, Local native save, joint Local, one exact R2 destination and mixed Local/Google/R2 workflows. The `profiles` suite runs the actual manifest parsers and verifies normalized Screenshot export and exact planned destinations at both runtime pins. It covers configuration and planning. The controlled delivery, restart and rejection boundaries in the profile acceptance table retain their own proof and open cases.

```sh
python3 -B laboratory/agent-native/campaign8/replay.py base-v4 "$(mktemp -d)" --suite profiles
python3 -B laboratory/agent-native/campaign8/replay.py 1.0.20 "$(mktemp -d)" --suite profiles
```

## Checkpoint and qualification

The isolated 1.0.21 Alpha 1 / Chrome 3.35.21 identity passed all local runtime gates. The full suite passed 1,119 tests, the focused suite passed 864, and the API suite passed 16. Build, API documentation, and aesthetic checks also passed. The protected package comparison verified 363 members and modes with the same 16 Worker modules and Worker digest. The runtime, test checkout, package digest, audited knowledge, and evidence identities are recorded separately. The earlier runtime run and its harness and workerd failures remain in the archive. [Runtime gates](evidence/campaign-viii/runtime-gates.json) · [Protected package parity](evidence/campaign-viii/protected-parity.json)

Current Version validation, exact historical VII conservation, six new research test methods, and the clean regenerated outputs passed. The 69-test research suite reproduced the same 13 inherited legacy Graft-3 failures as the exact incoming 63-test suite. Four opaque archives and triage-required historical artifacts retain their original Git identities. New source locators in the change-family view advance only when their exact bytes match the incoming locators. [Research checks and raw archive inventory](evidence/campaign-viii/research-checks.json)

A fresh research rebuild uses the repository's locked Acorn setup with `npm ci --prefix laboratory/agent-native/parser`. File-only reads and the validated Current Version reference require no npm installation. Read-only fetch diagnostics identify missing Git pins. Leave installed Windows, physical Chrome menu and output, all provider outcomes and final owner acceptance open.
