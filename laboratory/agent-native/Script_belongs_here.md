# Script_belongs_here

Runtime `987fe3d4c228443814f7a1f2206c15a64f14d1fe` · knowledge `graft-4.knowledge.2`

Find safe entry points and evidence for a source question. Runner authorization comes from the active work order.

| Capability | Domain | Access | Status | Exact entry |
| --- | --- | --- | --- | --- |
| `cap:authentication` | authorization | source-only | existing-unverified | [src/auth/cloudflare-oauth.mjs:48](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/auth/cloudflare-oauth.mjs#L48) |
| `cap:basic-adapters` | basic | synthetic fixture | existing-verified | [src/basic/providers/index.js:178](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/basic/providers/index.js#L178) |
| `cap:cloudflare-root` | cloudflare | synthetic fixture | existing-verified | [extension/background.mjs:645](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L645) |
| `cap:current-ack` | current | source-only | existing-unverified | [src/persistence/current-store.mjs:21](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/persistence/current-store.mjs#L21) |
| `cap:explorer-search` | explorer | source-only | existing-unverified | [src/explorer/directory-search.mjs:35](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/explorer/directory-search.mjs#L35) |
| `cap:installed-chrome` | native | unavailable | blocked | [extension/background.mjs:1270](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L1270) |
| `cap:manifest-plan` | manifest | source-only | existing-unverified | [src/manifest/service.mjs:12](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L12) |
| `cap:manifest-undo` | manifest | synthetic fixture | existing-verified | [src/manifest/service.mjs:12](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L12) |
| `cap:native-save` | native | synthetic fixture | existing-verified | [src/chrome/registrar.mjs:48](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/registrar.mjs#L48) |
| `cap:notices` | notifications | source-only | existing-unverified | [src/chrome/save-notice.mjs:10](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/save-notice.mjs#L10) |
| `cap:packaging` | packaging | source-only | existing-unverified | [scripts/build-extension.mjs:58](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/scripts/build-extension.mjs#L58) |
| `cap:python-client` | api | source-only | existing-unverified | [11.25.2026/live-python-lab/streaming-reference/clients/python/redown/client.py:27](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/11.25.2026/live-python-lab/streaming-reference/clients/python/redown/client.py#L27) |
| `cap:receipt-delivery` | transfers | synthetic fixture | existing-verified | [src/chrome/receipt-delivery.mjs:19](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/receipt-delivery.mjs#L19) |
| `cap:restoration-control` | packaging | synthetic fixture | existing-verified | [package.json:2](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/package.json#L2) |
| `cap:screenshot-dispatch` | screenshot | synthetic fixture | existing-verified | [extension/screenshot-background.mjs:11](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/screenshot-background.mjs#L11) |
| `cap:settings-shortcuts` | settings | source-only | existing-unverified | [src/api/shortcuts.mjs:67](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/api/shortcuts.mjs#L67) |
| `cap:trusted-api` | api | source-only | existing-unverified | [src/api/service.mjs:116](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/api/service.mjs#L116) |

## Recipes

### Why does Undo fail after a rejected Apply?

`recipe:manifest` · verified-in-parts

Measure private preimage, CURRENT readback and durable retry independently.

`cap:manifest-undo`

### Does exact Cloudflare root use ordinary readiness?

`recipe:readiness` · verified-in-parts

Compare sibling, clean root and stale marker; keep provider calls as stubs.

`cap:cloudflare-root`

### Where does native admission end and receipt delivery begin?

`recipe:native-receipt` · verified-in-parts

Run each fixture independently. Their operation identities cannot be joined across runs.

`cap:native-save` → `cap:receipt-delivery`

### Does a recognized shortcut double-dispatch or silently fall back?

`recipe:screenshot` · verified-in-parts

Read command assertions and the authority-loss assertion before interpreting the capture result.

`cap:screenshot-dispatch`

### Which Basic adapter preserves the transport contract?

`recipe:basic` · verified-in-parts

Check each provider assertion separately; fixture transport is synthetic.

`cap:basic-adapters`

## Query catalog

```sh
python3 -B laboratory/agent-native/query.py campaign2 capabilities state:menuManifestState.undo
python3 -B laboratory/agent-native/query.py campaign2 capabilities --domain cloudflare
python3 -B laboratory/agent-native/query.py campaign2 recipes recipe:native-receipt
python3 -B laboratory/agent-native/query.py campaign2 decisions cap:manifest-undo
python3 -B laboratory/agent-native/query.py campaign2 errors NO_PENDING_SETUP
python3 -B laboratory/agent-native/query.py campaign2 instrument screenshot
python3 -B laboratory/agent-native/query.py campaign2 gaps --domain current
```

[Generated routes](campaign2/ROUTES.md)
