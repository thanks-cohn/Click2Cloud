# Current Version

**ReDown 1.0.19 Alpha 1, Chrome 3.35.19**

[Machine-readable reference](current-version.json) · [JSON Schema](current-version.schema.json) · [Issue register](../../bugs-and-issues/README.md) · [Operation and state reference](REFERENCE.md)

## Identity

**Qualified local checkpoint** · verified  
The identity commit is `60fadf284a690db606868045a1b62736b7fc0c55`, tree `4e31a59d985a2bdfd4d452b01706b6c897051d58`. The completed incoming handoff is `664350c464d4d73dadc7f68d9736427c1101abad`. The qualification checkout is `0476973ac2947d0ea372282b8c922e6cfff71fd7`. API 3+1.1, remote protocol click2cloud-remote-2 and the existing extension ID were preserved. The owner-installed build is unknown.[^build-info][^identity-prior][^qualification][^package-proof]

**Unpacked artifact** · verified  
The package member manifest SHA-256 is `98518bb40571d479299adce15ed63786c1b5f8b2b44031fdd92fea4c70295ec4`. The generated source fingerprint is `4e5b9ab56ee528f4afe1b688e5be5ccbd387b4cef5e24354886b6d872ba015fa`. Of 363 package members, only the manifest copies and generated build metadata differ. Worker bytes and the 16-module digest and all package modes matched.[^package-proof][^worker-build]

## Architecture and contracts

**Shelf and trusted-local authority** · verified  
The Shelf sends engine requests through the MV3 background. The background validates browser-supplied sender identity and page URL, then hands the request to the engine API. Trusted-local clients pass a host grant and the API’s own method and affected-account checks. Confirmation is tied to exact request parameters.[^message-owner][^api-gateway][^api-policy][^operations-main]

```sh
python3 -B laboratory/agent-native/query.py current get recoverOperations --type api
```

**Durable configuration and native generation** · verified  
CURRENT commits product, mode changes, the journal and a retry receipt in IndexedDB. Revision and fingerprint checks fence stale or changed intents. Recovery binds a preview to evidence and keeps its marker in the same reset transaction. Native callback acknowledgement and independent rendering are separate evidence.[^current-product][^recovery-evidence][^recovery-write][^native-ack]

**Appearance preference ownership** · verified  
The Shelf and recovery both use Chrome Storage Local key `aestheticPreferenceV1`. Shelf restoration accepts and migrates older preferences and verifies its CSS package. Manifest preferences may also update this key. CURRENT theme and the Shelf paint hint use separate records. Recovery has its own read/write/readback path.[^appearance-handler][^appearance-store][^appearance-shelf][^appearance-manifest][^shelf-state]

## Capabilities

**Reset & Recover** · partial  
A recovery operation can commit CURRENT, acknowledge a Local-only native menu and remain partial when appearance is blocked. Once a pending marker exists, a new recovery attempt can use packaged mode even while configuration is READABLE. In the synthetic controls, correcting the appearance fault cleared the marker without another configuration commit.[^shelf-click][^api-recovery][^preview-mode][^recovery-run][^component-errors][^marker-clear][^appearance-matrix]

```sh
python3 -B laboratory/agent-native/query.py current refs CV-RECOVERY
```

**Native Local save during partial recovery** · works  
The acknowledged Local action reached the actual download adapter in the synthetic Chrome fixture. The storage owner was reopened independently, the row remained complete, and the harness independently hashed the nine delivered fixture bytes while the recovery marker remained. A physical filesystem write is unverified.[^native-click][^localsave][^local-oracle][^appearance-byte-readback]

**Screenshot Local routing** · works  
The packaged fallback creates one active Local screenshot rule and supplies it to normal Screenshot settings recovery. The capture plan chooses configuration and website-matched destinations. Controlled routing and manifest cases passed on the exact .19 runtime.[^local-defaults][^appearance-handler][^screenshot-rules][^sweep]

**Cloudflare save continuity** · partial  
The Cloudflare save path dispatches through the remote adapter with exact current route and live authorization checks. Scoped readiness, verification and restart cohorts passed offline. The exact-root stale-marker issue and installed/provider acceptance stay open.[^remote-delivery][^sweep][^transfer-witness]

**Basic providers and reconnect** · partial  
The native registrar routes Basic-provider actions to their own authorization owner. On .18 the synthetic Google owner replacement can retain a connection while failing to acquire a passive token. The installed logout report remains unresolved. Real provider-side receipt verification is open.[^native-click][^google-witness]

**Manifest Apply and Undo** · broken  
A qualified prior Apply can keep CURRENT and its receipt while a second failed Apply displaces the single private Undo preimage. The controlled .18 run reproduced the issue and the participating source blobs carry forward. The prior Apply’s successful receipt is insufficient proof of Undo.[^manifest-undo][^undo-witness][^current-product]

**Installed Chrome, physical native menus and live providers** · unverified  
These qualification results exercised synthetic browser and provider boundaries. The current package has no owner-profile, physical native menu or live-provider qualification attached.[^qualification][^sweep]

## Failure and recovery

**Partial appearance response** · verified  
Packaged recovery writes Onyx defaults when storage differs and rereads the value. A missing or malformed record alone recovered in the fixture. A dropped write, disagreeing readback, rejected storage read and multiple error shapes reproduced the blocker under the same generic public code. A missing registration omitted the component entirely.[^appearance-handler][^component-errors][^appearance-matrix][^json-comparison]

**Storage classification** · verified  
The coordinator reads error code before error name. In the fixture a quota DOMException carried numeric code 22 and yielded RECOVERY_COMPONENT_UNAVAILABLE. A name-only quota error and a true probe deadline yielded RECOVERY_STORAGE_UNAVAILABLE. The reported free space does not settle store quota, browser error shape or physical I/O.[^error-normalization][^appearance-matrix]

**Receipt and Shelf gates** · verified  
The recovery result says saveVerification not-run by construction. It checks CURRENT, storage components, native acknowledgement and recorder persistence. The Shelf projects a pending marker into a recovery issue and withholds normal Explorer and Settings. Downloads, Queue, History and Screenshot have independent view paths.[^recovery-run][^receipt-owner][^shelf-issue][^shelf-state][^shelf-gate][^appearance-byte-readback]

**Repeated clicks and state reconciliation** · verified  
Concurrent attempts in the same worker are refused. A successful retry starts under a new operation ID while a committed CURRENT revision is retained. A completed exact request replays in the worker, and a changed intent conflicts. A deferred first read released after deadline was fenced before any late write. A follow-up held a submitted write past deadline and released it after a successful retry and a newer Shelf preference. This synthetic write ordering restored the old default while the marker stayed cleared. Actual Chrome scheduling remains open.[^recovery-run][^marker-clear][^preview-mode][^appearance-matrix][^appearance-late-write]

## Setup and verification

**Build and verify from the repository root** · verified  
Use Git, Node 22 or later, npm and Python 3.12 or later. Install lockfile dependencies, build the unpacked extension, and run the full, focused, API, API documentation and aesthetic gates. Confirm exact profile before interpreting output.[^test-commands][^worker-build][^qualification]

```sh
npm ci && npm run build:extension && npm test && npm run test:focused && npm run test:api && npm run check:api-docs && npm run check:cluddy
```

**Run the bounded appearance and Local save case** · verified  
The allowlisted Linux runner stages read-only source in Bubblewrap with sockets denied. The fixture uses one synthetic source and independently reopens IndexedDB and checks the handed-off download bytes. The record includes raw witness hashes and cleanup proof.[^appearance-matrix][^appearance-byte-readback][^test-recovery]

```sh
python3 -B laboratory/agent-native/campaign6/recovery.py --revision 60fadf284a690db606868045a1b62736b7fc0c55 --case partial-save --output "$(mktemp -d)"
```

**Windows package preflight** · verified  
From a built checkout the collector reads only dist/click2cloud, checks the matching reference and writes one sanitized JSON file outside the checkout. Linux preflight passed. Windows execution and owner-installed package identity are open. The CMD recipe is in the handoff.[^owner-collector][^package-proof]

## Version history and continuation

**Appearance lineage from Base v4** · verified  
The recovery producer was introduced in 26f73e4e, before Base v4 .12. The same handler and recovery coordinator blobs were confirmed at .12, .17, .18 and .19. The compared .12/.17/.18 cases behaved identically in the structured observations. The first divergence in the owner’s actual profile remains unknown.[^initial-handler][^appearance-lineage][^appearance-matrix]

**Next evidence and review batch** · deferred  
Start with independent Chromium restart and Chrome Storage writer interleavings, then finish uncovered CURRENT, native registration apply, screenshot rule writers and Cloudflare continuity. Only use owner-side collection when the remaining question needs the owner environment. Repairs remain separately authorized.[^recovery-evidence][^appearance-manifest][^native-ack][^remote-delivery][^owner-order]

```sh
python3 -B laboratory/agent-native/query.py campaign5 queue --revision 60fadf284a690db606868045a1b62736b7fc0c55 --role runtime-or-build --limit 20
```

[^build-info]: `60fadf284a690db606868045a1b62736b7fc0c55` · `src/build-info.mjs` L1–L1 · `3.35.19` · source · [checkout file](../../src/build-info.mjs).
[^identity-prior]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/build-info.mjs` L1–L1 · `3.35.18` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/build-info.mjs#L1-L1).
[^qualification]: `dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5` · `laboratory/agent-native/evidence/campaign-vi/runtime-gates.json` L1–L1 · `"testPass":1119` · controlled · EV-VI-QUALIFICATION · SHA-256 `ce36cc3364adf500b95bade78a6f37fc6bc35fb2c445fc40e73b238ec8a6dfca` · [checkout file](evidence/campaign-vi/runtime-gates.json).
[^package-proof]: `dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5` · `laboratory/agent-native/evidence/campaign-vi/protected-parity.json` L1–L1 · `"members":363` · controlled · EV-VI-PACKAGE-PARITY · SHA-256 `74fe625c920f9aa14b3834e536d7e4223b84adb7a1f8520e898f65da7f293eff` · [checkout file](evidence/campaign-vi/protected-parity.json).
[^appearance-matrix]: `dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5` · `laboratory/agent-native/evidence/campaign-vi/appearance-19.json` L1–L1 · `"instrument":"VI-P0-appearance"` · controlled · EV-VI-APPEARANCE-19 · SHA-256 `6ad98b1a59c5e99221a1760fc1c5002279192d57fe1a952c80a04f2f7bd94d08` · [checkout file](evidence/campaign-vi/appearance-19.json).
[^appearance-byte-readback]: `dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5` · `laboratory/agent-native/evidence/campaign-vi/appearance-19.json` L1–L1 · `2a040b0881c18593d21859f4107cee1c9c5f40521161b2acdf3b392b8158e05a` · controlled · EV-VI-APPEARANCE-19 · SHA-256 `6ad98b1a59c5e99221a1760fc1c5002279192d57fe1a952c80a04f2f7bd94d08` · [checkout file](evidence/campaign-vi/appearance-19.json).
[^appearance-lineage]: `cd3e2b61a5ab5b680ff3286a483541bd4e2ede02` · `laboratory/agent-native/evidence/campaign-vi/appearance-comparison.json` L1–L1 · `"observationsIdentical":true` · controlled · EV-VI-APPEARANCE-COMPARISON · SHA-256 `c8f3064fd6456abf1fed6552bed9663dc636b86348839d563773fd2960c9655c` · [checkout file](evidence/campaign-vi/appearance-comparison.json).
[^sweep]: `b053018aea17fcff00d582155750a07a2804aacc` · `laboratory/agent-native/evidence/campaign-vi/sweep-19.json` L1–L1 · `"PASS":39` · controlled · EV-VI-SWEEP-19 · SHA-256 `9910315982c0b3c02d7e831c2673a62d1a09b329a8052f75e1860e23768ca36b` · [checkout file](evidence/campaign-vi/sweep-19.json).
[^undo-witness]: `cd3e2b61a5ab5b680ff3286a483541bd4e2ede02` · `laboratory/agent-native/evidence/campaign-vi/manifest-undo-displacement-18.json` L1–L1 · `second-failure` · controlled · EV-VI-MANIFEST-18 · SHA-256 `fb8f56bd6f52e31f07ae138becf5996f450349923eedbadc2a014eeea8d0485d` · [checkout file](evidence/campaign-vi/manifest-undo-displacement-18.json).
[^google-witness]: `cd3e2b61a5ab5b680ff3286a483541bd4e2ede02` · `laboratory/agent-native/evidence/campaign-vi/google-lifetime-18.json` L1–L1 · `replacement-missing` · controlled · EV-VI-GOOGLE-18 · SHA-256 `4be97fd361bebde1f342065fc5dd38b5acfe5988791ed9e825bae4a2b1d13926` · [checkout file](evidence/campaign-vi/google-lifetime-18.json).
[^transfer-witness]: `cd3e2b61a5ab5b680ff3286a483541bd4e2ede02` · `laboratory/agent-native/evidence/campaign-vi/transfer-outcomes-18.json` L1–L1 · `uncertain-precedes-retry` · controlled · EV-VI-TRANSFER-18 · SHA-256 `87859b0ef21d18202f73acbe3b04dc4f9dd178d99fbd9cabe4d0b9a54cd88aeb` · [checkout file](evidence/campaign-vi/transfer-outcomes-18.json).
[^owner-collector]: `b053018aea17fcff00d582155750a07a2804aacc` · `laboratory/agent-native/evidence/campaign-vi/collector-linux.json` L23–L23 · `"outcome": "PASS"` · controlled · EV-VI-COLLECTOR-LINUX · SHA-256 `6bef0e8a7d05eaa78db750c87df1d7ab336722bbf00699931b49a7a9147a0d04` · [checkout file](evidence/campaign-vi/collector-linux.json).
[^owner-order]: `c64e06be0576d2ef70cee64eab29dc9d04a77bec` · `laboratory/CODEX_CAMPAIGN_VI_COMPOUNDING_TRANSPARENCY.md` L4–L10 · `0. Authority and exact baseline` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/c64e06be0576d2ef70cee64eab29dc9d04a77bec/laboratory/CODEX_CAMPAIGN_VI_COMPOUNDING_TRANSPARENCY.md#L4-L10).
[^initial-handler]: `26f73e4e22df0e5ab973439629ac0ff40f831f02` · `extension/background.mjs` L750–L767 · `async appearance(` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/26f73e4e22df0e5ab973439629ac0ff40f831f02/extension/background.mjs#L750-L767).
[^shelf-click]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `extension/app.mjs` L312–L339 · `async function resetAndRecover` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/app.mjs#L312-L339).
[^shelf-issue]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `extension/app.mjs` L292–L302 · `Recovery is incomplete` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/app.mjs#L292-L302).
[^shelf-gate]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `extension/app.mjs` L862–L866 · `RECOVERY_PARTIAL` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/app.mjs#L862-L866).
[^shelf-state]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `extension/app.mjs` L369–L370 · `operationalRecoveryPending` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/app.mjs#L369-L370).
[^message-owner]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `extension/background.mjs` L1174–L1203 · `appSenderDecision` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/background.mjs#L1174-L1203).
[^api-gateway]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/api/gateway.mjs` L2–L14 · `api.invoke` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/api/gateway.mjs#L2-L14).
[^api-policy]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/api/permissions.mjs` L12–L28 · `function authorize` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/api/permissions.mjs#L12-L28).
[^api-recovery]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/api/service.mjs` L509–L521 · `operationalRecovery.execute` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/api/service.mjs#L509-L521).
[^current-product]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/current-store.mjs` L209–L250 · `async function commitProduct` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/current-store.mjs#L209-L250).
[^recovery-evidence]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/current-store.mjs` L269–L294 · `async function inspectOperational` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/current-store.mjs#L269-L294).
[^recovery-write]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/current-store.mjs` L319–L355 · `async function commitOperational` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/current-store.mjs#L319-L355).
[^marker-clear]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/current-store.mjs` L371–L376 · `operationId` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/current-store.mjs#L371-L376).
[^preview-mode]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/operational-recovery.mjs` L28–L55 · `snapshot.marker` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/operational-recovery.mjs#L28-L55).
[^recovery-run]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/operational-recovery.mjs` L59–L94 · `saveVerification` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/operational-recovery.mjs#L59-L94).
[^component-errors]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/operational-recovery.mjs` L97–L121 · `RECOVERY_COMPONENT_UNAVAILABLE` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/operational-recovery.mjs#L97-L121).
[^error-normalization]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/operational-recovery.mjs` L5–L25 · `error?.code??error?.name` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/operational-recovery.mjs#L5-L25).
[^receipt-owner]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/glaciaring/breadcrumbs.mjs` L13–L35 · `receiptEvidence` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/glaciaring/breadcrumbs.mjs#L13-L35).
[^appearance-handler]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `extension/background.mjs` L736–L771 · `async appearance` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/background.mjs#L736-L771).
[^appearance-store]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/aesthetic/host.mjs` L3–L9 · `aestheticPreferenceV1` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/aesthetic/host.mjs#L3-L9).
[^appearance-shelf]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/aesthetic/host.mjs` L123–L151 · `const migrate` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/aesthetic/host.mjs#L123-L151).
[^appearance-manifest]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/manifest/local-preferences.mjs` L94–L110 · `storage.set` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/manifest/local-preferences.mjs#L94-L110).
[^native-click]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `extension/background.mjs` L566–L609 · `localSaves.click` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/background.mjs#L566-L609).
[^native-ack]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/chrome/registrar.mjs` L275–L321 · `cloudflareRouteAcknowledged` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/chrome/registrar.mjs#L275-L321).
[^localsave]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/chrome/local-save-downloads.mjs` L178–L224 · `downloads.download` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/chrome/local-save-downloads.mjs#L178-L224).
[^local-oracle]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/chrome/local-save-downloads.mjs` L141–L177 · `function ownership` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/chrome/local-save-downloads.mjs#L141-L177).
[^screenshot-rules]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/screenshot/rules.mjs` L375–L398 · `function capturePlan` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/screenshot/rules.mjs#L375-L398).
[^local-defaults]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/persistence/recovery-manifest.mjs` L5–L24 · `onyxArcadePreference` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/recovery-manifest.mjs#L5-L24).
[^remote-delivery]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/core/engine.mjs` L122–L159 · `TRUE_REMOTE_ONLY` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/core/engine.mjs#L122-L159).
[^manifest-undo]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/manifest/service.mjs` L131–L153 · `saved.undo` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/manifest/service.mjs#L131-L153).
[^worker-build]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `scripts/build-extension.mjs` L55–L63 · `workerCodeDigest` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/scripts/build-extension.mjs#L55-L63).
[^test-commands]: `60fadf284a690db606868045a1b62736b7fc0c55` · `package.json` L6–L24 · `test:focused` · source · [checkout file](../../package.json).
[^test-recovery]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `tests/operational-recovery.test.mjs` L78–L106 · `saveVerification` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/tests/operational-recovery.test.mjs#L78-L106).
[^operations-main]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `docs/api/API-COMMAND-REFERENCE.md` L40–L49 · `receipt` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/docs/api/API-COMMAND-REFERENCE.md#L40-L49).
[^appearance-late-write]: `563c0c2da5c5950ff17ebbdd70301a4d7e5e81c8` · `laboratory/agent-native/evidence/campaign-vi/appearance-late-write-19.json` L1–L1 · `"reorderedWriteResult":"onyx"` · controlled · EV-VI-LATE-WRITE-19 · SHA-256 `f852d54a65e533715d2ec237f950256d3470fcfc3eef941c6df6a37ea01e34cd` · [checkout file](evidence/campaign-vi/appearance-late-write-19.json).
[^json-comparison]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/core/json-value.mjs` L1–L8 · `sameJSON` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/core/json-value.mjs#L1-L8).
