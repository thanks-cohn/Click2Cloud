# Script_belongs_here

Runtime `92e7c980afa7925f8c452aa9ef1b15cee567154e` · knowledge `graft-4.knowledge.7`

Find safe entry points and evidence for a source question. Runner authorization comes from the active work order.

[Current Version](CURRENT-VERSION.md) links current evidence and research continuation.

[Campaign X · ReDown-Mini](campaign10/README.md) adds the pinned Local replay, independent byte checks and installed Chromium gate. [Instrument records](campaign10/catalog.json)

[Campaign XI instruments](campaign11/INSTRUMENTS.md) extend the profile and byte oracles with Manifest/API, Local evidence, clean checkout and a calibrated [physical pilot](campaign11/PILOT.md). [Instrument records](campaign11/catalog.json)

[Campaign XII instruments](campaign12/README.md#reproduction-and-gates) cover browser history prefixes, provider isolation, portable Manifests and bounded saves. [Windows pilot](campaign12/PILOT.md)

| Instrument | Invocation | Observable result |
| --- | --- | --- |
| XII same-client parity and negative authority | `node --test laboratory/agent-native/campaign12/package-identity.test.mjs` | Golden public key and client, original shortcut suggestions, and rejected key/client/scope/permission changes. |
| XII controlled first-action and save evidence | `node --test laboratory/agent-native/campaign12/*.test.mjs` | Exact operation and effect counts, managed folder reuse, restored first action, partial failure and evidence tiers. |
| XII five single-destination workloads | `node laboratory/agent-native/campaign12/single-destination.mjs [source-root]` | Lane-specific accounting with fixed fixture byte length and Drive latency, no network or real download. |
| XII isolated Shelf and installed smoke | `bash laboratory/agent-native/campaign12/shelf.sh [installed]` | Controlled packaged UI by default. With `installed`, the first observed managed Chromium stage and actual ACK/shortcut readback when permitted. |


| Capability | Domain | Access | Status | Exact entry |
| --- | --- | --- | --- | --- |
| `cap:authentication` | authorization | source-only | existing-unverified | [src/auth/cloudflare-oauth.mjs:48](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/auth/cloudflare-oauth.mjs#L48) |
| `cap:basic-adapters` | basic | synthetic fixture | existing-verified | [src/basic/providers/index.js:178](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/basic/providers/index.js#L178) |
| `cap:cloudflare-root` | cloudflare | synthetic fixture | existing-verified | [extension/background.mjs:645](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L645) |
| `cap:current-ack` | current | source-only | existing-unverified | [src/persistence/current-store.mjs:21](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/persistence/current-store.mjs#L21) |
| `cap:explorer-search` | explorer | source-only | existing-unverified | [src/explorer/directory-search.mjs:35](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/explorer/directory-search.mjs#L35) |
| `cap:history-projection` | transfers | source-only | existing-unverified | [src/queue/store.mjs:87](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/queue/store.mjs#L87) |
| `cap:installed-chrome` | native | unavailable | blocked | [extension/background.mjs:1270](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L1270) |
| `cap:local-save` | native | source-only | existing-unverified | [src/chrome/local-save-downloads.mjs:117](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/local-save-downloads.mjs#L117) |
| `cap:manifest-plan` | manifest | source-only | existing-unverified | [src/manifest/service.mjs:12](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L12) |
| `cap:manifest-undo` | manifest | synthetic fixture | existing-verified | [src/manifest/service.mjs:12](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L12) |
| `cap:native-save` | native | synthetic fixture | existing-verified | [src/chrome/registrar.mjs:48](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/registrar.mjs#L48) |
| `cap:notices` | notifications | source-only | existing-unverified | [src/chrome/save-notice.mjs:10](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/save-notice.mjs#L10) |
| `cap:operational-appearance` | current | synthetic fixture | existing-verified | [extension/background.mjs:759](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L759) |
| `cap:packaging` | packaging | source-only | existing-unverified | [scripts/build-extension.mjs:58](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/scripts/build-extension.mjs#L58) |
| `cap:python-bridge` | api | source-only | existing-unverified | [src/chrome/python-lab/session.mjs:75](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/python-lab/session.mjs#L75) |
| `cap:python-client` | api | source-only | existing-unverified | [11.25.2026/live-python-lab/streaming-reference/clients/python/redown/client.py:27](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/11.25.2026/live-python-lab/streaming-reference/clients/python/redown/client.py#L27) |
| `cap:receipt-delivery` | transfers | synthetic fixture | existing-verified | [src/chrome/receipt-delivery.mjs:19](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/receipt-delivery.mjs#L19) |
| `cap:recorder` | notifications | source-only | existing-unverified | [src/recorder/host.mjs:7](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/recorder/host.mjs#L7) |
| `cap:restoration-control` | packaging | synthetic fixture | existing-unverified | [package.json:2](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/package.json#L2) |
| `cap:screenshot-dispatch` | screenshot | synthetic fixture | existing-verified | [extension/screenshot-background.mjs:11](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/screenshot-background.mjs#L11) |
| `cap:screenshot-manifest` | screenshot | source-only | existing-unverified | [src/screenshot/rules.mjs:76](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/screenshot/rules.mjs#L76) |
| `cap:settings-shortcuts` | settings | source-only | existing-unverified | [src/api/shortcuts.mjs:67](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/api/shortcuts.mjs#L67) |
| `cap:transfer-recovery` | transfers | source-only | existing-unverified | [src/chrome/local-upload-batch.mjs:40](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/local-upload-batch.mjs#L40) |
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

## Future entry points

### 1. proposal:manifest-preimage-readback

Observe private and durable checkpoint identity around Apply without relying on a closed-over mock.
The controlled one-test reproduction independently found unchanged CURRENT, a retained receipt and displaced Undo.
A non-shipping fake IndexedDB and synthetic Chrome storage harness first; any installed instrumentation needs separate approval.

### 2. proposal:root-readiness-correlation

Correlate exact root/sibling and readiness without logging account or object data.
Five stub cases separated ordinary readiness, setup resume, missing pointer and revoked authority.
Prefer the existing transport and onboarding injection seams. No new production API or live access without approval.

### 3. proposal:native-ack-receipt-readback

Connect admitted native gesture and actual Chrome generation to independent durable receipt.
The 100/500/1,000 synthetic click cohorts and receipt interruption probe use separate operation identities.
Keep actual Chrome native and Windows work separately authorized; retain injected generation continuity fixture.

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

## Campaign VIII differential behavior

The [versioned behavior reference](CAMPAIGN-VIII.md) inventories the exact Base v4 and 1.0.20 logic, formats and source-to-evidence links. Use `current navigate --kind logic` to find forward and reverse relationships. The [replayer](campaign8/replay.py) verifies the two pinned profiles against one independently defined Local byte and storage oracle.

## Campaign III discovery

Use the planner and evidence chains from the [Campaign III guide](CAMPAIGN-III.md).

| Capability | Offline lifecycle | Next step |
| --- | --- | --- |
| `cap:authentication` | reviewed | Select mock OAuth restart and revocation with independent grant-state readback; verify that fixture imports stay offline. |
| `cap:current-ack` | reviewed | Use injected afterCommit and beforeCommit with raw CURRENT readback. Installed native ACK and strict archival upgrade remain open. |
| `cap:explorer-search` | reviewed | Check cancellation and stale authority against the injected provider page boundary. |
| `cap:history-projection` | reviewed | Check visibility and independent screenshot receipt binding; expand legacy pagination next. |
| `cap:local-save` | reviewed | Check original marker across lost native acknowledgement and reject reused download identity. |
| `cap:manifest-plan` | reviewed | Check exact plan resume, concurrent uncertain readback, and draft release after restart. |
| `cap:notices` | reviewed | Check lost acknowledgement, renderer window isolation, and selected notice surface. |
| `cap:packaging` | reviewed | Use the unpacked parity receipt; compare optional aesthetic failures without altering the mandatory resource check. |
| `cap:python-bridge` | reviewed | Run permission denial, late cancellation and restart against the synthetic host. |
| `cap:python-client` | reviewed | Trace the archived client framing using Python AST first; require a host-free transport stub for behavioral evidence. |
| `cap:recorder` | reviewed | Check failed archive and cross-epoch observations without equating recorder rows to save receipts. |
| `cap:restoration-control` | reviewed | Verify mount and process cleanup, synthetic writes denied and kernel socket denial. |
| `cap:screenshot-manifest` | reviewed | Run the invalid, cancelled and stale-input fixture against exact saved rule state. |
| `cap:settings-shortcuts` | reviewed | Run the canonical command and concurrent storage fixtures; require installed Chrome for physical collisions. |
| `cap:transfer-recovery` | reviewed | Check stable child identity and exactly one publication owner before adding delivery joins. |
| `cap:trusted-api` | reviewed | Recheck exact-account, expiry, approval and revocation grants at the local gate. |

## Campaign IV evidence production

The [Campaign IV guide](CAMPAIGN-IV.md) links the coverage, acquisition and qualification views.

## Campaign V direct review

The [Campaign V guide](CAMPAIGN-V.md) links exact source reviews, unresolved relationships and reusable probes. Use `campaign5 catalog` for reviewed research entry points.

| Discovery chain | Stages | Continuation |
| --- | --- | --- |
| `chain:manifest-current` | `iii:manifest-readback` → `iii:manifest-replay` | Seed a prior successful Apply and observe two overlapping drafts against the same CURRENT transaction, with independent preimage, retry, native and preference readback. |
| `chain:native-receipt` | `iii:native-identity` → `iii:native-delivery` | Trace the actual optional export call site and use an installed disposable profile to test real Chrome ACK, real download and remote proof as separately scoped observations. |
