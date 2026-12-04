# ReDown 3.34.7 Part 1 engineering audit

## P1-A baseline

| Check | Result |
| --- | --- |
| Branch and foundation | PASS. Start tip `0d98edc74aab70ac2aa6d343912c207a47c24306`. Verified ancestry from runtime `9a7755305fe7b718d89eff92732512ad0d200a61` through evidence `26ea2daa3124e3097b038f7b8ec090f1c806f261` and combined-spec tip `a2a35db36408e83aa6578c061b6a4b817fd2fc96`. Source, extension, right2cloud module, manifest, package metadata, Worker configuration and build script match the inherited runtime. |
| Exact historical package | PASS. Read-only detached fixture at the historical runtime, built using `npm ci` dependencies, `npm run build:extension` and the inherited archive builder. `cmp` verified byte equality to the archival ZIP. 247 entries, 820019 bytes, SHA-256 `d0ceb6685d8bf12e35e1d7e44b7a3e619d5008453b02af3b2d8db86f53d499e1`. Rebuilding inherited source at the Part 1 documentation tip produces a different embedded Git revision, the only differing entry. |
| Automated baseline | PASS. `npm test` at the branch start with inherited runtime source, Node 24.22.1, npm 11.9.0, Linux. 939 passed, 0 failed, 0 skipped, 0 canceled. `npm run check:api-docs` verified 78 methods and three commands. |
| Historical installed and owner evidence | See the [.4 audit](../redown-3.34.4/AUDIT.md) for installed Linux fixture results and open physical/live gates. |

## Baseline location and dispatch contracts

| Provider | Ordinary upload and account proof | Folder capability required for Part 1 |
| --- | --- | --- |
| Google Drive | `drive.file`. `probe` reads `about.user.permissionId`; resumable upload uses the authorized My Drive `root` alias. The adapter checks ID, name, size, trash state and checksum or bytes. Screenshot recovery lists the unique capture filename under the original parent. | App-readable folder metadata, exact verified ID under My Drive, ownership evidence for the owned folder, and a generated ID persisted before create. Names in unrelated parents are irrelevant. Multiple visible unowned matches and folders inaccessible to `drive.file` cannot establish folder readiness. |
| Dropbox | Existing scopes include `account_info.read`, `files.metadata.read` and `files.content.write`. Auth identifies account and `home_namespace_id`; its default-root probe checks the same inherited effective root used by ordinary upload. Commit uses an absolute root-relative path and proof associates ID, revision and content hash. Screenshot recovery checks acknowledged ID or its capture path. | Canonical root-relative `/redown` and provider folder ID in the verified namespace. Use exact metadata and conflict-safe creation with autorename disabled. A tagged authoritative absence has different meaning from a generic 409, rate limit, or failed read. |
| OneDrive | Existing `Files.ReadWrite`, `User.Read` and offline grant. Auth verifies account and root item ID. Upload session is anchored below that root. Proof checks object ID, parent item ID, size and checksum or bytes. | Verify the exact canonical child, folder facet, drive and root/parent item IDs. Use conflict behavior `fail` and retain durable uncertain creation evidence across restarts. |

`createAdapters` owns provider networking and byte transfer. The inherited runtime contains no Basic folder preparation path. `createBasicHost` connects existing authorization, native coordinator and screenshot transport. `createCoordinator` persists native states, marks interrupted uploads uncertain and avoids automatic replay, but has no native readback for a lost acknowledgment. `createBasicScreenshotTransport` persists a pre-final-write fence and can read back only the original output. These are the extension points for folder preparation, original-target reconciliation and safe fallback.

`rules.mjs` deduplicates Basic selectors at the provider/account/root key, and `connections.mjs` binds the same key. `capture.mjs` chooses locally persisted connection order for unmatched Automatic and has a distinct R2 default resolver. The initialized-default helper has no production invocation in the .4 tree. The production Shelf's `save-default` is a user-confirmed configuration operation. No inherited durable field proves an existing Basic card was automatically generated. Explicit card name alone cannot establish provenance.

Native action identities currently encode provider only. The registrar protects independent Basic provider actions, but selected account/location must be carried in new actions and checked at delivery. Existing action authorization and native/source capture engines remain the entry points.

## Remaining qualification

P1-B, P1-C, P1-D and owner physical Windows/live-provider results are pending. The archived .4 package is baseline evidence.
