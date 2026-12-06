# Transfer and Python laboratory crosswalk

The [transfer matrix](transfers.tsv) covers 16 applicable direction/route/mode rows and one explicit unsupported route, including separate evidence limits for Local, Cloudflare R2 and Basic Google Drive, Dropbox and OneDrive. The current [registry](../src/api/service.mjs) and [typed contracts](../src/api/service.d.ts) are authoritative for trusted calls; `describeCapabilities` reports the availability of that layer. Provider values in that result do not describe every Basic browser adapter.

## Entry points, proof and gaps

- **Upload only**. Native Simple, Narrow and Depth go through current menu resolution and exact authorization. Cloudflare public-source ingestion uses signed remote transport. Explicit resident File/folder uploads enter the Shelf upload port and the shared R2 adapter. The batch keeps relative path, stage/commit checkpoints and an independent readback boundary. The Basic native provider path uses its own scoped browser capture and upload adapter. The deployed Shelf initializes the engine without a general streaming Explorer-save adapter. `dispatchExplorerSave` checks an exact authorized Cloudflare source and requires a compatible destination streaming adapter. Cloudflare true remote refuses resident Explorer byte sources. Unsupported paths surface `REMOTE_EXPLORER_SOURCE_UNAVAILABLE` or `STREAMING_PROVIDER_REQUIRED`. `fileAction` has no upload action.
- **Download existing content**. `readFile` returns bounded resident data, and `readFileChunk` exposes offset, ETag, total and completion with exact key validation. Caller-owned byte sinks are independent. The durable browser job runs against a granted file handle and reopens it for size confirmation. Directory archives carry reconciliation manifests, CRC and partial dispositions. Recent Basic History reads use retained original identity/hash, provider grant and OPFS staging before local delivery; the route is scoped to a saved object rather than an arbitrary Basic directory browser. Local Downloads are owned by the browser and the product's record distinguishes successful, pending, failed, interrupted and canceled.
- **Recovery**. Keep exact authorization and stable intent across read retries and interrupted/ambiguous writes. Inspect the existing operation and durable state before repeating. A changed ETag, missing original, wrong account, scope loss, insufficient storage or uncertain publication are different outcomes. An archive finalization receipt covers archive construction. A Chrome completion or reopened file size covers its own boundary. Only observed checksum equality establishes exact bytes. [Controlled evidence](#reproduce-the-controlled-evidence) uses independent fixture hashes where available.
- **Missing parity**. R2 arbitrary supported key selection is through scoped installed Chrome/Python. Basic uploads from a general local file picker, arbitrary folder downloads across all Basic providers, a Local host filesystem transfer RPC and universal Engine API forwarding over Python have no supported route here. Unsupported bridge procedures (copy, move, rename, delete, mkdir, search, preview, public URL, true remote save and parallel transfer) retain existing restrictions. Consent, account selection, file/directory pickers and native notifications require browser/human continuation.

## Python wire and actual CLI

Python runner `0.3.32.6` uses protocol `1.0.0`. The manifest host `com.click2cloud.redown_live_lab` uses Chrome native framing plus private bounded local relay and one-time pairing for the existing extension ID. [Session and query handlers](../src/chrome/python-lab/session.mjs) enforce exact scope and expiry, one active transfer, bounded approval budgets, stable identity and typed outcomes. [Spool](../src/chrome/python-lab/spool.mjs) is offset-bound 128 KiB framing with size and digest checks. Standard lab limits include 8 MiB per file, 8 MiB staging/disk, 250 files, 640 MiB traffic and concurrency one. Campaign policy has separate approved budget ceilings and audit bounds.

| Actual command or handoff | Existing path | Authority and proof |
| --- | --- | --- |
| `doctor`, `doctor --session --diagnostics` | [CLI](../11.25.2026/live-python-lab/python/redown_live_lab/cli.py) → [transport](../11.25.2026/live-python-lab/python/redown_live_lab/transport.py) → `describe` and browser diagnostics | Offline only verifies declared capabilities. Fresh local state gives `EXTENSION_UNAVAILABLE/NATIVE_ENDPOINT_MISSING`; fixture paired session proves startup/first failure projection. |
| Settings → Python Laboratory, `pair --code` | [native host](../11.25.2026/live-python-lab/python/redown_live_lab/native_host.py) → scoped session | Extension and current authorized QA account/bucket, one-time code, local ticket and explicit approved window. Never copy credential state to a report. |
| `right-click-inspect --mode ... --prefix ...` | `rightClickInspect` into read-only exact scoped menu/operation evidence | CLI does not produce a native gesture. Current Chromium/native and physical Windows results remain distinct. |
| `run`, `corpus`, `campaign` | [inventory](../11.25.2026/live-python-lab/python/redown_live_lab/inventory.py), [runner](../11.25.2026/live-python-lab/python/redown_live_lab/runner.py), [owner campaign](../11.25.2026/live-python-lab/python/redown_live_lab/owner_campaign.py) → upload spool and production owner | Exact path, bounded file count, size, SHA-256 and approval; preserve source identity and reconcile uncertain commit. |
| `audit-location`, `download-campaign`, `download-selection` | [inventory audit](../11.25.2026/live-python-lab/python/redown_live_lab/location_audit.py) → exact inventory/key → `readOpen`, `poll`, `pull` | Read selection requires a read-only scope and inventory digest. A campaign can independently verify retained outputs; the pre-existing case adds fixed external source expectations. |
| `check-downloads`, `check-location` | [output owner](../11.25.2026/live-python-lab/python/redown_live_lab/download_output.py) and offline audit replay | Read actual retained local copies and recorded identity. Integrity and path assertions are independent of a success flag. |

Current launchers are under [part 2](../11.25.2026/alpha-three-runs/02-universal-cloud-compatibility/part2-lab.cmd) and [part 1](../11.25.2026/alpha-three-runs/01-reliability-foundation/). An authorized future parity change should start with a single verified unsupported journey, extend the existing scoped session and domain owner only if the current browser handoff is insufficient, and retain method-specific resource and authorization checks. Broad bridge/runtime work remains deferred.

## Reproduce the controlled evidence

Run from repository root after `npm ci --ignore-scripts --no-audit --no-fund`, Node 22+ and Python 3.12+:

```sh
node --test tests/explorer-upload.test.mjs tests/basic-history-download.test.mjs
REDOWN_GUI_FIXTURE_FILES=12 REDOWN_GUI_FIXTURE_HISTORY=1 node scripts/verify-durable-local-upload.mjs
node scripts/verify-durable-local-download.mjs
node scripts/verify-python-lab.mjs
REDOWN_OWNER_FIXTURE_FILES=3 node scripts/verify-python-lab.mjs
REDOWN_OWNER_FIXTURE_FILES=4 REDOWN_RELIABILITY_FAULTS=1 node scripts/verify-python-lab.mjs
python3 1.0.9/sti/diagnostic.py
```

The [upload browser](evidence/upload-browser.json) proves 12 persisted File identities, terminal rows and one History batch after closing the Shelf fixture with a simulated provider. The existing production upload adapter independently reads back through the provider fixture. [Download browser](evidence/download-browser.json) proves 4 published OPFS outputs, including an empty file, range retry, selected files ZIP and recursive ZIP. The browser fixture checks file sizes and ZIP signatures. Separate fixtures check archive payloads and SHA-256.

The production native transport over loopback with local workerd/R2 exercised [upload-only and roundtrip](evidence/lab-corpus.json) for the same three-file corpus, [pre-existing download-only plus independent local SHA-256](evidence/lab-preexisting.json), and [4-file interruption/retry](evidence/lab-faults.json). The three synthetic pre-existing files had zero additional publication writes. Provider records show exact scopes and counts within the fixture. An ordinary outside-fixture [session check](evidence/lab-offline-blocker.json) remained blocked. No live provider mutations or physical Windows pairing were performed.
