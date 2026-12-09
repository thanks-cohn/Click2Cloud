# Campaign I.2 engineering reference

ReDown 1.0.14 Alpha 1, Chrome 3.35.14, internal candidate. Exact shipping source `987fe3d4c228443814f7a1f2206c15a64f14d1fe`, tree `31436d15b58ffebc926b86bbed78f13c46f37458`. Knowledge release `graft-4.knowledge.2`, schema 1. API 3+1.1, remote protocol `click2cloud-remote-2`, extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. Build receipts carry their own revision, source digest and unpacked file hashes. [Version catalog](version-catalog.json) · [Package receipt](evidence/graft-4-i2/package.json) · [Active work order](../CODEX_GRAFT_4_CAMPAIGN_I2.md)

Use the existing [engineering contracts](GRAFT-4.md#operation-and-state-boundaries) for the Campaign I starting point and the [I.2 continuation](../../docs/engineering/graft-4-campaign-i2.md) for retained changes and new observations. [Divergence audit](../../docs/engineering/base-v4-divergence.md) · [Change-family matrix](CHANGE-FAMILIES.md) · [Issue register](../../bugs-and-issues/README.md) · [Documentation catalog](DOCUMENTATION.md)

## Query

```sh
python3 -B laboratory/agent-native/query.py current orient
python3 -B laboratory/agent-native/query.py current versions base-v4
python3 -B laboratory/agent-native/query.py current changes MANIFEST-DRAFT
python3 -B laboratory/agent-native/query.py current changes --snapshot incoming --limit 10
python3 -B laboratory/agent-native/query.py current changes --snapshot delivery --limit 10
python3 -B laboratory/agent-native/query.py current changes --snapshot final extension/basic-provider-cards.mjs
python3 -B laboratory/agent-native/query.py current related change:MANIFEST-DRAFT --depth 2
python3 -B laboratory/agent-native/query.py current issues B02
python3 -B laboratory/agent-native/query.py current access CF-SAVE-PREPARE
python3 -B laboratory/agent-native/query.py current get prepareCloudflareSave --type symbol --path extension/background.mjs
python3 -B laboratory/agent-native/query.py current related state:initialization:accountId --direction dependents
python3 -B laboratory/agent-native/query.py current related state:menuManifestState.undo --direction dependents
python3 -B laboratory/agent-native/query.py current get previewMenuManifest --type api
python3 -B laboratory/agent-native/query.py current unresolved --path src/manifest/service.mjs
python3 -B laboratory/agent-native/query.py base-v4 get previewMenuManifest --type api
python3 -B laboratory/agent-native/query.py base-v4 issues B02
python3 -B laboratory/agent-native/query.py campaign-i issues B02
```

The Base v4 and completed Campaign I profiles use independent, exact source index and package receipts. Use `graft3` on the matching Campaign 005 checkout. If the historical index predates the retained extractor fingerprint, run `graft3 rebuild` there and keep the original evidence snapshot. The original topology proof uses the Campaign 003 knowledge checkout at `e4e780fe` with runtime `deadeed7`. `current` retains existing exact ID, alias, type, path, pagination and graph syntax. Exit 1 means no match, 2 means ambiguity or usage, and 3 means invalid or stale. `--format text` immediately after the profile gives human output. Reverse relationship lookup exposes dependents. The change matrix source locators include source blobs and line witnesses. Impact is the effect on machinery. Confidence and likelihood are independent.

Each syntax fact has its source span and resolution class. Reviewed paths explicitly mark possible or known calls, external ownership and unresolved endpoints. The number of unresolved syntax sites is a count of those sites, without an estimate of total behavioral dependencies. A historical issue with no recorded version applicability returns no match. A source edge points to actual code or an indexed contract. It does not establish a dynamic receipt, Chrome acknowledgement, or external provider readiness.

## Maintenance

```sh
npm --prefix laboratory/agent-native/parser ci --ignore-scripts --no-audit --no-fund
node laboratory/agent-native/graft4-refresh-reference.mjs . --check
python3 -B laboratory/agent-native/query.py current rebuild
python3 -B laboratory/agent-native/query.py current rebuild --check
python3 -B laboratory/agent-native/query.py current validate
python3 -B laboratory/agent-native/query.py base-v4 validate
python3 -B laboratory/agent-native/query.py campaign-i validate
python3 -B laboratory/agent-native/test_graft4_knowledge.py -v
```

Use a matching disposable checkout for a fresh package build. Run `npm run build:extension`, `npm run check:cluddy` and `npm run check:api-docs`. Then run `query.py current verify --runtime <checkout>` against the actual unpacked package. Every member is hashed. Only the documented embedded checkout revision may differ for builds with identical protected inputs.

When an owner authorizes a changed source, pin the new commit, tree, and exact unpacked package before rebuilding. Keep prior snapshots and package receipts. Update the existing version catalog, primary issue record, explicit per-version status, applicable claims and source witnesses. Verify the resulting protected source scopes, catalog links, registry/evidence hashes, deterministic outputs and priority backlog. Evidence is historical unless reviewed for the new source and environment.

The canon has one issue registry plus historical Git snapshots. Claim decisions and source applicability live in the documentation sidecar. The comparison index joins exact Git paths to reviewed change families and the same issue/evidence IDs. The original claims and old evidence retain their identifiers and text. [Source review and coverage](DOCUMENTATION.md) · [Qualification history](evidence/graft-4-i2/qualification.json)
