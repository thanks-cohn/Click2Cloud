# Reconstruction Reference

[Current Version](CURRENT-VERSION.md) · [Owner work order](../CODEX_CAMPAIGN_IX_GOLDEN_REFERENCE_EXTRACTION.md) · [Standing charter](../../self-sustaining-and-understanding-aspect/README.md) · [Release Register](../../RELEASE-REGISTER.md)

[Campaign X · ReDown-Mini](campaign10/README.md) links the reconstruction contract, Mini source, comparative observations and remaining scope.

[Campaign XII](campaign12/README.md) links newly reviewed Regular menu and Google destination spans, controlled Chrome/Drive proof and the new Mini Manifest semantics.

[Campaign XI](campaign11/README.md) adds dedicated Regular and Mini acquisition views, the [venture coverage ledger](campaign11/venture.tsv), [canonical RCBS review](rcbs/README.md) and [permanent instruments](campaign11/INSTRUMENTS.md).


Campaign IX uses Base v4 as the historical positive reference, .14 for substantive product and UX, and .21 for current engineering evidence. The rejected .12 is a negative comparison. The preserved system includes Local, Screenshot, native menus, all Basic and R2 routes, file management, Python Lab, settings, diagnostics and artwork. The inventory below is the scope for future reconstruction. Individual records state what an implementer can already predict. Proposals are pending owner approval.


The [XII.1 Regular review](campaign12/README.md#regular-redown-1) adds independently referenced source contracts for browser shortcuts, Explorer coalescing, exact History navigation, queue proof, backup, Dropbox and OneDrive. [Semantic anchors](campaign5/semantic-review.json)

## Start here

| Reader | Ordered route |
| --- | --- |
| File-only or remote | Read Current Version at the authorized immutable delivery revision. Follow its link here. Read the relevant compact record below and only then its evidence or dependency. Relative links resolve within the same checkout or pinned GitHub tree. The evidence JSON names an exact source commit and tree. |
| Portable CLI | From a checkout run the Current Version entry point. File-only orientation and bounded contract lookup use repository text and the Python standard library. Validated reads need exact Git objects and return an explicit read-only acquisition command for missing pins. |
| Controlled execution | Select a typed route in [Script_belongs_here](Script_belongs_here.md) or the [IX temporal instrument](#reproduction-and-fault-lanes). Confirm the exact runtime and fixture, acquire locked dependencies first and run inside the existing containment. Owner and desktop routes require their own preconditions. |

```sh
python3 -B laboratory/agent-native/query.py current orient --file-only
python3 -B laboratory/agent-native/query.py current navigate IX-LOCAL-OWNERSHIP --kind contract --limit 5
python3 -B laboratory/agent-native/query.py current navigate IX-NATIVE-AUTHORITY --kind contract --limit 5
python3 -B laboratory/agent-native/query.py current get getShortcutBindings --type api
python3 -B laboratory/agent-native/query.py current validate
```

The native-authority lookup returns consuming records when they refer to it. The selected result also exposes `dependents` for reverse impact. The lookup indexes fields, operation names, version pins and exact error literals present in the records. A no-match is exit 1. For proof, compare exact paths, blobs and spans. See the [query's status and usage contract](REFERENCE.md#getting-started).

### Canonical dataset map

| Dataset | Owner and reading behavior |
| --- | --- |
| [Scope](campaign9/scope.tsv) | Campaign IX domain crosswalk. Tab-separated, UTF-8, one stable `IX-SCOPE-*` row per domain. `partial` means the domain has a locator and remaining task. Use the listed knowledge entry for the actual contract. |
| [Contracts](campaign9/contracts.jsonl) | Campaign IX owners are named per row. Version 1, one UTF-8 JSON object per line, keyed by `id`. Find a record by that key, then inspect implemented and proposed requirement, pre/post conditions, effects, rejection, verifier and limitations. Each `relations` edge gives direction, endpoint, condition and zero-based source anchor index; reverse views derive from these edges. See [Campaign VIII logic](campaign8/logic.jsonl) for linked VIII endpoints. |
| [Field index](campaign9/fields.tsv) | Source-accounted field bundles for the two controlled workflows. Search by stable field ID or error/state in contracts. These rows describe current wire and logical ownership; the proposed requirement can preserve behavior using another storage representation. |
| [Profiles](campaign8/profiles.json) and [vectors](campaign9/vectors.json) | VIII owns canonical profile/format input examples; IX adds bounded temporal schedules. In a Local vector the result tuple is state, code or null, download requests, verification callbacks. In a Google vector it is state, code or null, PUTs, verification mode or null. The optional later tuple applies after the separate subsequent observation. |
| [Structural source index](evidence/campaign-viii/source-index.json.gz), [topology](topology.json), [access map](access-map.json), [state](state.tsv) | Existing extractor and reviewed ownership. Use the local CLI for bounded machine reads. A syntactic import or candidate edge does not establish behavioral necessity. The direct semantic review ledger records applicable source spans and remaining work. [Semantic ledger](campaign5/semantic-review.json) |
| [Issues](../../bugs-and-issues/registry.json) and [Script_belongs_here](Script_belongs_here.md) | Existing failure/evidence and instrument authority. Look up exact issue or capability ID. The P0 toolbar, P0 appearance, Manifest Undo, Google lifetime and Cloudflare root concerns retain their original evidence. |
| [Golden trees](evidence/campaign-ix/golden-trees.json) and [qualification](evidence/campaign-ix/qualification.json) | Exact Git and package comparisons, test and knowledge qualification, with archive member locators. Distinguish source, package, runtime test checkout and research delivery. |
| [Continuation](continuation.json) | Start at `IX-NEXT-*` records and follow the ready prerequisite and stop conditions. Earlier tasks remain historical inputs or outstanding issues as documented. |

## Golden comparison

The [exact Git comparison](evidence/campaign-ix/golden-trees.json) confirms 360 paths on each side in the specified .14/.21 runtime scope. 358 are exact path/blob/mode matches. The differing paths are the extension manifest and source build info. In the separately compared build/test/repository scope, 288 of 292 match. The four differences are root package identity, lockfile root identity, the identity test and Git text attributes for historical package receipts. Build scripts, test membership and lockfile dependency resolution agree within that comparison. Generated qualification metadata and runtime checkout identities are separated from package inputs.

Both rebuilds matched their historic package member lists, all 363 members and modes. The two manifest copies and generated build info differ; keys, permissions, API 3+1.1, protocol click2cloud-remote-2, extension ID and all 16 Worker hashes agree. Live provider/Chrome scheduling and profile/platform behavior retain their independent gates. [Package evidence](evidence/campaign-ix/qualification.json)

The substantive Base v4 to .14 shipping/build/test/CI comparison has 66 changed paths under its specified direct Git scope. The exact repository-wide denominators use the standing ratchet's rename/copy-aware diff. Read the [Campaign I.2 evidence](CAMPAIGN-I2.md) before re-investigating a known change.

| Family | Base v4 to .14 source and evidence |
| --- | --- |
| Manifest draft settlement | Exact replacement ID and release guard; approved plan remains authoritative across refresh; unresolved provisioning fences option edits and Apply; UI adds Details, explicit confirmation, partial choice and cancellation. This adds draft lifecycle controls while the later failed-Apply Undo witness persists in its separate boundary. [IX-MANIFEST-SETTLEMENT](campaign9/contracts.jsonl) · [I.2 qualification](evidence/graft-4-i2/qualification.json) |
| Provider camera and onboarding | Canonical Screenshot destination settings replace older per-card intent; legacy choice is fenced from live auth. Changes include success presentation and camera-failure placement. A camera control and screenshot command are separate journeys. [Camera evidence](evidence/graft-4-i2/camera.json) |
| Explorer and History | New default splitter 46 percent, visible search, portrait sizing and wrapped text; upload success floats with manual dismissal. History keeps accessible captions, an unavailable-image scene and reconnect guidance. [Explorer evidence](evidence/graft-4-i2/explorer-visual.json) |
| Cluddy and themes | Marked asset pool, transparent outlines and protected regions, bounded optional placement and independent opacity qualification; Midnight Violet rails, tab and text changes. Core packaging can degrade optional art independently of aesthetic qualification. Chuteys animation association remains an owner decision. [Cluddy placement](evidence/graft-4-i2/placement.json) · [Asset pool](../../extension/cluddy-outlines/pool.json) |
| Negative reference and undisposed differences | Rejected .12 has its own exact tree; reuse original negative controls. The [standing ratchet](../CODEX_STANDING_BASE_V4_DELTA.md) classifies hunks and exposes unresolved mechanisms; a linked family is a retrieval aid. |

## Local temporal contract

Read `IX-LOCAL-OWNERSHIP`, then `VIII-LOCAL-DISPATCH` and `VIII-LOCAL-READBACK` if the source admission or earlier long-path witness matters. Both .14 and .21 gave the same observed result at each of two adapter entry routes over five schedules. These are ten observations per pin. Earlier VIII source-to-effect vectors cover routed capture and native save; here the seam begins at the actual Local adapter. Independent store reopen checks that the durable row is dispatching before the numeric reply. Decode the handed-off bytes and compare the retained SHA-256, then inspect browser item ownership and the known length check separately.

`preparing → dispatching → browser request → owned observation → committed receipt → presentation` is the normal order. A numeric acknowledgement may arrive before or after a matching browser observation; it carries no byte validity by itself. Missing or multiple exact matches produce unconfirmed, and a later unique matching observation can settle the original row. Restart never reissues a download for that row. A length disagreement produces failed. The native browser's file hash still requires an authorized physical reopen. [Controlled current proof](evidence/campaign-ix/temporal-engineering.json)

## Provider contracts

| Route | Proof and uncertainty |
| --- | --- |
| Google Screenshot, General Cloud | `IX-GOOGLE-PUBLICATION` covers a host transport and actual adapter with no real grant. A final PUT requires the fence first. ACK is retained separately from metadata and streamed byte proof. Lost response keeps the output uncertain; exact unique root/name readback plus content match can settle using the original digest without a second PUT. Ambiguity or altered bytes prevents confirmation. [Controlled proof](evidence/campaign-ix/temporal-engineering.json) |
| Google native and managed folder | Basic host reuses account/adapter substrate, but destination reserve, folder parent, passive token, upload consent and native route have separate tests. Prior Google lifetime report remains open. [Provider owner](../../src/basic/host.mjs) · [Existing coverage](CAMPAIGN-VIII.md#provider-evidence-boundaries) |
| Dropbox | Preserve account and namespace identity, exact filename/path or returned ID/revision, and Dropbox's SHA-256 of concatenated 4 MiB block SHA-256 digests. Session append and final cursor/commit precede independent metadata/hash verification. History read authorization is separate. [Existing provider suite](../../tests/basic-providers.test.mjs) |
| OneDrive | Preserve account and drive/root identity, exact next-range rules and aligned nonfinal fragments. Opaque resumable URL has its own restrictions and carries no OAuth bearer. Prove returned identity/parent and SHA-256 or exact content. [Existing provider suite](../../tests/basic-providers.test.mjs) |
| R2 direct Screenshot | `IX-R2-DIRECT` records conditional write, length plus SHA-256 GET, retry on observed absence, conflict/no-overwrite and distinct evidence. [Direct source](../../src/cloudflare/screenshot-direct-upload.mjs) |
| Worker remote R2 | Preserve exact account, root, bucket/key and Worker scope, current grant and original intent. Scoped Worker acknowledgement and independent object or receipt readback are distinct. Platform contract and verification are separate from direct Screenshot PUT. Preserve root initialization and readiness issues. [Protocol](../../right2cloud-module/API_CONTRACT.md) · [Scope and transfers](REFERENCE.md#providers-and-transports) · [Root risk](../../docs/engineering/p0-cloudflare-root-save-readiness-audit-2026-12-08.md) |

The trusted API capability descriptor reports Basic adapters as unimplemented in its own envelope. The independent Basic host supports user paths. The planned catalog separates surface, sender, scope, operation and actual provider; descriptor literals alone cannot enumerate user capabilities. [Trusted descriptor](https://github.com/thanks-cohn/Click2Cloud/blob/92e7c980afa7925f8c452aa9ef1b15cee567154e/src/api/service.mjs#L507-L508) · [Basic host](../../src/basic/host.mjs)

## Explorer and private Python Lab

- `IX-EXPLORER-RENAME` distinguishes startup candidate preference and the explicit write of saved navigation. Rename uses the selected file's actual parent, including a search descendant, and requires a reserved operation and exact result scope. Existing tests check ordinary rename, collision, no authorized plan, revoked authority, lost response and wrong destination. Folder/batch/archive and final UI behavior stay open. [Scoped operations](../../docs/api/API-COMMAND-REFERENCE.md#file-explorer-and-filename-search)
- `IX-R2-WORKER` records the signed operation and separate accepted, written and verified states. Proof compares exact operation, destination, key, size, ETag and version, plus provenance when available. The physical/live byte oracle still belongs to a separately authorized run. [Transport protocol](../../right2cloud-module/API_CONTRACT.md)
- `IX-PYTHON-PAIRING` documents the private native route's expiring, target-bound client, scope, distinct read/write modes and bounded diag/selection access. Authorization and actual desktop proof remain separate. Begin from the existing instrument, with no new native endpoint. [Python and trusted use](REFERENCE.md#python-and-trusted-usage)

## Formats and state

Use the [official Screenshot Manifest schema](campaign8/screenshot-manifest.schema.json) and [Menu Manifest schema](campaign8/menu-manifest.schema.json) with [semantic and round-trip controls](CAMPAIGN-VIII.md). A structurally valid portable document still needs exact runtime account/binding, normalization, confirmation or preview checks before any effect. State schema, API version, remote Worker envelope and installed product are distinct namespaces.

The [field index](campaign9/fields.tsv) covers the Local and Drive slices. The committed journal, retry receipt, browser ACK, provider proof and UI feedback have different owners and lifetimes. CURRENT's atomic commit can precede partial recovery. Preserve correction obligations for delayed submitted appearance writes and displaced Undo preimages. The proposed contracts preserve the observable behavior and compatibility independently of the current IndexedDB and DOM representation. Storage and profile compatibility, missing legacy fields and evidence provenance still need wider field-by-field tracing. [P0 evidence](evidence/campaign-viii/p0-late.json) · [Current reference](CURRENT-VERSION.md#failure-and-recovery)

## User journeys and assets

In the Shelf's Application navigation, **Files** has accessible label **File Explorer** and **Settings** appears in the **More** menu. Startup initially disables these controls; recovery can keep Settings and Explorer unavailable while Downloads and Screenshot remain reachable. The side-panel launch is browser chrome. Use `screenshot.capture.alt-q` and `screenshot.capture.ctrl-shift-y` with the actual assigned keys. A missing binding is null. Separately qualify Chrome's native context-menu structure, hierarchy, route ID and gesture source. [Journey registry](CURRENT-VERSION.md#pyautogui) · [Manifest command declarations](../../extension/manifest.json) · [Shelf markup](../../extension/app.html)

Preserve appearance and notification triggers and optional degradation. The age, rights and provenance of every artwork/font/raw asset still require exact acceptance work. Current package hash parity preserves files without verifying every animation, focus sequence, error state or owner preference. [History and optional presentation](REFERENCE.md#notifications-and-optional-presentation) · [Historical aesthetic evidence](evidence/graft-4-i2/visual.json)

## Reproduction and fault lanes

Prepare the pinned lockfile in the IX checkout with `npm ci --ignore-scripts --no-audit --no-fund` before any isolated probe. For each invocation select a fresh output directory outside the checkout. The allowlisted adapter replay stages Git source read-only, denies sockets and removes its temporary tree with matching original-byte digests. It uses synthetic Chrome, IDB and HTTP only. Inputs include the previous PNG vector, uppercase/lowercase error spelling, case schedule, fixed synthetic clock and observed operation correlation. The receipt pins executable, vector, library, environment and raw output. Runtime and seven-day coverage are separate.

```sh
python3 -B laboratory/agent-native/campaign9/replay.py golden-engineering "$(mktemp -d)"
python3 -B laboratory/agent-native/campaign9/replay.py golden-ux "$(mktemp -d)"
```

The [seven-day design](https://github.com/thanks-cohn/Click2Cloud/blob/868f6d04bd64ed90884c8a543b89d24e5aefb777/laboratory/automation-7-day-certified/README.md) is proposed and NOT_RUN. These vectors inform ordinary Local/native/Screenshot and single-provider actions, plus distinct loss, ambiguity, byte-corruption and authorization fault lanes. Future actual sessions use assigned commands, controlled gallery/link/media sites, approved manifest rotation, exact action and output IDs, independent reopening of Local files or provider objects, natural idle/restart, declared resource limits, fail-safe foreground/abort checks and operator-owned restoration. The intended schedule is 168 continuous hours plus five hosts at 2 hours per day for seven days, totaling 238 scheduled machine-hours; no physical sessions were run in IX. [Exact design plan](https://github.com/thanks-cohn/Click2Cloud/blob/868f6d04bd64ed90884c8a543b89d24e5aefb777/laboratory/automation-7-day-certified/plan.json)

## Readiness and open work

Ten contracts and 17 typed edges deepen scoped portions of the 20 crosswalk domains. At the exact .21 runtime, the direct review ledger now covers 6,230 distinct lines in 162 applicable spans across 48 paths, including 22 whole files. The inherited VIII scope was 5,945 lines, 151 spans, 44 paths and 21 whole files. The added 285 lines and 11 spans cover Explorer startup/rename and the file facade, Worker transport and proof, and Python Lab scope/pairing. The structural census includes 1,763 candidate paths and 564,552 candidate lines. Those denominators include other first-party artifacts and do not measure workflow conformance. Corpus depth, POSIX fixture observations, partial reconstruction planning, physical/live verification and release status remain separate. [Accessibility trials](campaign9/ASSESSMENT.md) · [Qualification and open gates](evidence/campaign-ix/qualification.json) · [Continuation](continuation.json)

### Identity qualification and handoff boundaries

ReDown 1.0.21 Alpha 1 / Chrome 3.35.21 remains the qualified local identity. The disposable .22 trial changed nine literals on eight lines and passed 1,119 full, 864 focused and 16 API tests plus build, API documentation, aesthetic and 363-member package comparison. The preserved exact .21 runtime independently passed the same runtime gate counts. The activity never adopted a .22 knowledge refresh, validated Current Version/dispatch profile or package collector. Those compatibility gates, and the still-open whole-product semantic and retrieval gaps, control any later identity advancement. Campaign IX preserves protected bytes and modes on the execution branch.

The 135-case domain cohorts passed independently on both .14 and .21. That includes the current Basic provider tests and direct R2 and native/manifest/Local cohorts, with the shared adapter witnesses reported independently. The Local marker, Google byte readback, native ACK and actual Chrome desktop remain distinct tiers. No physical Windows, live provider, owner acceptance, promotion or endurance run was observed.

The [frozen incoming inventory](evidence/campaign-ix/incoming-manifest.json.gz) is version 1 with path, mode, kind, blob, size, disposition, owner and nested record inventory. Read it with Python's standard `gzip` and `json`; search the first column for a path, then use its archive/member details and exact Git blob at the incoming pin. Explicit [admissions](campaign9/admission.json) bind changed paths to immutable source hashes, canonical records and documentation. The [qualified receipt](evidence/campaign-ix/qualification.json) declares the runtime/baseline log archive SHA-256, bounded member paths, sizes and hashes. Open only the member named by the relevant gate. The failed expectation run and its [original vectors](evidence/campaign-ix/vectors-first.json) independently retain the two incorrectly predicted Google error names. [First temporal run](evidence/campaign-ix/local-google-first.json) · [Initial accessibility run](evidence/campaign-ix/access-first.json)

```sh
python3 -B laboratory/agent-native/campaign9/conservation.py check
python3 -B laboratory/agent-native/campaign9/references.py ratchet /path/outside/checkout/ix-ratchet.json.gz
python3 -B laboratory/agent-native/query.py current rebuild --check
```
