# ReDown Graft-4 engineering contracts

Product **1.0.13 Alpha 1**, Chrome **3.35.13**, MV3, extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. Trusted API **3+1.1** has 82 packaged methods. Python lab protocol **1.0.0** is separate from Worker protocol **click2cloud-remote-2**. The exact package and 16 Worker-module blobs are in the [package receipt](evidence/graft-4/package.json).

Source authority `2dcbcba4bb4a6b7801605cb47071bcdb940279b0`. Build candidate `2b4c8861ef93c54c84653d714542aa8dc13f0cd2`. Owner scope and interface facts use the pinned inputs. Evidence has its own exact attempt and environment. Campaign 005, prior 1.0.9, .13 and prepatch references retain their historical scope. [Owner scope](../../AGENTS.md) · [Investigation](../../docs/engineering/graft-4-investigation.md) · [Catalog](DOCUMENTATION.md)

## Operation and state boundaries

| Operation | Preconditions and owner | Durable effect and safe continuation |
|---|---|---|
| Native menu registration and exact activation | Shelf settings and scoped API feed the canonical engine. Compiled MenuSpec is generation-bound. Chrome ACK belongs to the registrar. The background verifies current enabled/visible target and exact route. | Desired configuration, native ACK and actual write are separate. Reconcile a stale native generation before offering retry. Use the same generation, exact source context and operation identity as permitted by the dispatcher. [Registrar](../../src/chrome/registrar.mjs) · [Engine](../../src/core/engine.mjs) |
| Local and Basic saves | Browser download ownership for Local. Google Drive, Dropbox and OneDrive require Basic host consent and verified account/root identity. Media access and browser permission can block independently. | Local terminal download identity and reopened bytes are separate proof. Basic provider receipts join local projections after independent acceptance. Reconcile an uncertain provider write by its original identity. [Local](../../src/chrome/local-save-downloads.mjs) · [Basic](../../src/basic/host.mjs) |
| Cloudflare exact save | Background root-specific dispatch, onboarding proof/lock and remote transport authority fence readiness. R2 target identity includes account, connection, bucket, prefix and current row. | Preflight and submitted uncertainty differ. Continuity persists stage and lastCode, bounds retries and wakes, and checks an original submitted operation at its original Worker address. A Worker or browser acknowledgement alone cannot establish independent readback. [Continuity](../../src/chrome/cloudflare-save-continuity.mjs) · [Transport](../../src/cloudflare/transport.mjs) |
| Manifest stage and provision | Trusted inspect/configure/provision scopes and exact effective targets. Preview requires current expected revision, and creation uses an approved feasible plan under explicit consent. Additive import preserves existing selections by default. | Draft and approval/progress live in private `menuManifestState`. Reinspection of the same unsettled approved plan preserves consent for that plan. Missing receipt and unknown provider effect stay fenced. R2 prefixes can be valid before any object occupies them. [Manifest service](../../src/manifest/service.mjs) · [Location owner](../../src/cloudflare/manifest-locations.mjs) |
| Manifest Apply and Undo | Exact preview token, CURRENT revision, actor and relevant replacement approval. Source owner writes private preimage before CURRENT commit. Native apply follows receipt; preference write is independently fallible. | CURRENT receipt is durable configuration evidence. Verify native ACK and later save independently. Replay with the same actor/request key and fingerprint. GUI uses a fresh UUID on a fresh Apply. Undo checks matching receipt and expected revision. A rejected following Apply can displace the prior valid Undo checkpoint. [CURRENT](../../src/persistence/current-store.mjs) · [Issue B02](../../bugs-and-issues/registry.json) |
| Screenshots | Chrome command and active tab; exact committed screenshot rules determine an output plan. The background binds provider, scope and route. | Local and remote receipts have different owners. A single capture can deliver several output IDs and produce partial or uncertain results. Reuse retained original bytes and output identity only when the recovery contract permits. Optional presentation cannot retain admission after terminal completion. [Rules](../../src/screenshot/rules.mjs) · [Capture](../../src/screenshot/capture.mjs) |
| Explorer, transfers, History, Queue and Downloads | Explorer R2 file API owns account, key and permission checks. Upload/download services fence transfer and object versions. History and Queue consume projections. | Read/export must preserve exact version or ETag across continuation. Browser Downloads and cloud write receipts represent different effects. Queue dismissal is a visibility action. [Explorer](../../src/explorer/file-api.mjs) · [Queue store](../../src/queue/store.mjs) · [Projectors](../../src/queue/receipts.mjs) |
| CURRENT recovery and Whole Cloud | Existing validated recovery preview, revision and exact directory/account grants. Whole Cloud is a resumable authorized listing/crawl. | IDB stores configuration and journal/receipts. External checkpoints require filesystem validation. Neither a storage open nor a UI toast proves durable recovery or native readiness. [Recovery](../../src/persistence/external-recovery.mjs) · [Whole Cloud](../../src/api/whole-cloud.mjs) |
| Settings, presentation and recorder | Shelf and Aesthetic owners consume persisted preferences. Optional Cluddy controller attaches lazily. Recorder independently witnesses engine boundaries. | Keep required consent, attention, diagnostic visibility and projected UI separate from commit/readback. No animation or debug layer owns authorized state. [Settings and appearance](../../src/aesthetic/host.mjs) · [Recorder](../../src/recorder/host.mjs) |
| Trusted API and Python | The trusted host supplies actor and exact scope under the supported envelope `{version:"3+1.1",method,params}`. The native Python bridge owns pairing/framing for admitted operations. | There is no general public command channel. Inspect schemas, permissions, access and fixtures with the query. The bridge does not imply parity with every registry method. [API types](../../src/api/service.d.ts) · [Command reference](../../docs/api/API-COMMAND-REFERENCE.md) · [Python session](../../src/chrome/python-lab/session.mjs) |

IndexedDB 3.0 uses scoped transactions and commit/abort semantics. ReDown CURRENT transaction and durable retry rules are application contracts. Separate browser storage areas and native Chrome or provider callbacks have no shared transaction. Browser eviction, shutdown persistence and external checkpoints each require independent evidence. IndexedDB 3.0 §2.7 covers transaction lifetime, rollback and atomically committed changes. [IndexedDB 3.0, transactions](https://www.w3.org/TR/IndexedDB/#transaction-construct)

## Lookups

```sh
python3 -B laboratory/agent-native/query.py current issues B01
python3 -B laboratory/agent-native/query.py current access CF-SAVE-PREPARE
python3 -B laboratory/agent-native/query.py current get capturePlan --type symbol --path src/screenshot/rules.mjs
python3 -B laboratory/agent-native/query.py current get menuManifestState --type state
python3 -B laboratory/agent-native/query.py current get commitMenuManifest --type api
python3 -B laboratory/agent-native/query.py current related issue:C2C-MANIFEST-UNDO --depth 2
python3 -B laboratory/agent-native/query.py current related src/screenshot/rules.mjs --direction dependents --depth 2
python3 -B laboratory/agent-native/query.py current conformance REQ-DURABLE-APPLY
python3 -B laboratory/agent-native/query.py current documents README.md
python3 -B laboratory/agent-native/query.py current unresolved --path extension/background.mjs
```

The existing source extractor indexes statically recognizable syntax, declared resources and the package API. An unresolved callback or browser effect remains unresolved despite indexed syntax. The atlas and state TSV give inherited orientation. Curated access entries carry their own revision/evidence labels. Graft-3 witnesses were rechecked by line or unique literal. That confirms source anchors. Behavior described in the inherited recipes still requires applicable evidence. Graph directions are actor-to-object. Reverse lookup shows dependents. Span end is exclusive and coordinates are one-based. Current lookups fence protected-input, catalog, extractor and evidence drift. JSON is the default. Put `--format text` after `current` for concise human output. Exit 1 means no match or proof, 2 ambiguity or usage, 3 invalid/stale. Use limit and offset for explicit pagination.

## Maintenance

Use Git, Python 3.12+, Node 22+ and npm. The source extractor installs its existing isolated parser dependency. From the branch or an exact owner-approved re-pin, obtain a clean detached build and retain exact test attempts. Inside a credential-free environment, use loopback-only fixture networking.

```sh
npm --prefix laboratory/agent-native/parser ci --ignore-scripts --no-audit --no-fund
node laboratory/agent-native/graft4-refresh-reference.mjs . --check
python3 -B laboratory/agent-native/query.py current rebuild
python3 -B laboratory/agent-native/query.py current rebuild --check
python3 -B laboratory/agent-native/query.py current validate
python3 -B laboratory/agent-native/test_graft4_knowledge.py -v
```

For a fresh build, run `npm ci --ignore-scripts --no-audit --no-fund`, `npm run build:extension`, `npm run check:cluddy` and `npm run check:api-docs` in the disposable checkout. Point `query.py current verify --runtime <checkout>` at it. The package verifier checks every unpacked member. The sole normalized field is the intentionally embedded Git revision. Archival ZIP entry timestamps or CI-generated installation text are outside this local comparison.

When runtime changes are authorized, establish the new source, exact build metadata, package hashes and evidence applicability before repinning. Reassess owners, witnesses, issue status, retry lineage, documentation errata and affected contracts. Use `current impact <before> <after>` and preserve the old package and attempt receipts. A new artifact starts a new evidence cohort. A rerun on the same artifact retains its earlier failed attempt. Rebuild writes repeatable sorted JSON and gzip with timestamp zero. Source and knowledge revisions are independent. The knowledge digest includes named canonical inputs and current document bytes, plus manifest references to hashed evidence. It excludes generated views, indexes and its own output. Observation time is retained metadata from the immutable evidence manifest, independent of rebuild time. Preliminary qualification continues to use the [readiness evidence policy](READINESS.md), which remains a draft.

Decisions recorded for this release use the existing extractor and graph traversal, retain one canonical issue registry, and derive the documentation census from the pinned Git tree with explicit claim-review overrides. This applies SQLite’s requirement/test and fault-injection practices, and PostgreSQL 18 §52’s catalog principle of queryable metadata. These references describe engineering methods. [SQLite requirements](https://www.sqlite.org/requirements.html) · [SQLite testing](https://www.sqlite.org/testing.html) · [PostgreSQL 18 system catalogs](https://www.postgresql.org/docs/18/catalogs.html)
