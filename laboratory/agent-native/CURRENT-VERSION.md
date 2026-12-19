# Current Version

**Mini 0.1.11 · Research Kit 0.1.12** · [Owner runbook](campaign13/README.md) · [Packages and evidence](evidence/simplify4gui/)

**Historical Mini 0.1.10 · Campaign XIII partial candidate** · [Archive](evidence/campaign-xiii/) · [Knowledge](campaign13/KNOWLEDGE.md) · [Coverage](campaign13/coverage.tsv) · [Evidence](evidence/campaign-xiii/)

## Preserved Mini baseline

**Mini 0.1.9 · Campaign XII.3** · [Install](../../redown-mini/README.md) · [Engineering and issues](campaign12/XII.3.md) · [Windows pilot](campaign12/PILOT.md) · [Notifications](campaign12/NOTIFICATIONS.md) · [Evidence](evidence/campaign-xii/0.1.9/qualification.json)

Runtime `0b1c6562e757d980e9519a849be90bbb8e6b25d4`. Controlled candidate. Installed Chrome and live Google remain unverified.

## Regular and earlier Mini references

**ReDown 1.0.21 Alpha 1, Chrome 3.35.21**

[Campaign X · ReDown-Mini](campaign10/README.md) is the separate experimental Local implementation. [Mini installation](../../redown-mini/README.md)

[Campaign XII · 0.1.8 historical](campaign12/README.md) · [XII qualification](evidence/campaign-xii/completion/qualification.json)

[Campaign XI · ReDown-Mini V2](campaign11/README.md) · [Venture coverage](campaign11/venture.tsv) · [RCBS review](rcbs/README.md) · [Qualification](evidence/campaign-xi/qualification.json)

[Machine-readable reference](current-version.json) · [JSON Schema](current-version.schema.json) · [Issue register](../../bugs-and-issues/README.md) · [Operation and state reference](REFERENCE.md)

[Reconstruction Reference](RECONSTRUCTION-REFERENCE.md) · [Golden comparisons](evidence/campaign-ix/golden-trees.json) · [Reconstruction contracts](campaign9/contracts.jsonl)

## Versioned behavior and minimal profiles

[Screenshot API](CAMPAIGN-VIII.md#screenshot-api-and-routing) · [Screenshot Manifest](CAMPAIGN-VIII.md#screenshot-manifest-v1) · [Right-Click API](CAMPAIGN-VIII.md#right-click-api-and-ordered-dispatch) · [Menu Manifest](CAMPAIGN-VIII.md#menu-manifest-v1)

[Behavior tables and reverse relationships](campaign8/logic.jsonl) · [Minimum behavioral profiles](CAMPAIGN-VIII.md#minimum-behavioral-profiles) · [Reproduction](CAMPAIGN-VIII.md#campaign-viii-behavioral-reference)

## Identity

**Qualified local checkpoint** · verified

The .21 identity commit is `92e7c980afa7925f8c452aa9ef1b15cee567154e`, tree `07b5904f8503594512fce8f777e4c5f6c6df58d1`. Incoming .20 delivery is `631e59c690c81049f51f063ca7253979012eb29a`. The runtime gate checkout adds two generated qualification records. API 3+1.1, remote protocol click2cloud-remote-2 and extension ID stayed byte-compatible across the checkpoint. Owner-installed identity and physical acceptance remain open.[^build20][^build-info][^identity-prior][^qualification20][^package20][^build21][^qualification21]

**Unpacked artifact** · verified

The .21 unpacked member manifest SHA-256 is `2ef1e64915fe7db32c472ca54d5684bd2c3cd4b87d6139751a800daca23c3f4a`. The two manifest copies and generated build metadata contain the identity delta. All 363 members and modes, the key and the 16 Worker modules passed comparison against the rebuilt .20 package.[^package20][^package-proof][^worker-build][^package21]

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

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

## Capabilities

**Reset & Recover** · partial

A recovery operation can commit CURRENT, acknowledge a Local-only native menu and remain partial when appearance is blocked. Once a pending marker exists, a new recovery attempt can use packaged mode even while configuration is READABLE. In the synthetic controls, correcting the appearance fault cleared the marker without another configuration commit.[^shelf-click][^api-recovery][^preview-mode][^recovery-run][^component-errors][^marker-clear][^appearance-matrix]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

```sh
python3 -B laboratory/agent-native/query.py current refs CV-RECOVERY
```

**Native Local save during partial recovery** · works

The acknowledged Local action reached the actual download adapter in the synthetic Chrome fixture. The storage owner was reopened independently, the row remained complete, and the harness independently hashed the nine delivered fixture bytes while the recovery marker remained. A physical filesystem write is unverified. Campaign VII repeated the .19 control and matched the same fixture byte hash.[^native-click][^localsave][^local-oracle][^appearance-byte-readback][^partial-save-replay]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

**Screenshot Local routing** · works

The packaged fallback creates one active Local screenshot rule and supplies it to normal Screenshot settings recovery. The capture plan chooses configuration and website-matched destinations. Controlled routing and manifest cases passed on the exact .19 runtime. Behavior source carries forward in the .20 identity-only delta.[^local-defaults][^appearance-handler][^screenshot-rules][^sweep]

**Cloudflare save continuity** · partial

The Cloudflare save path dispatches through the remote adapter with exact current route and live authorization checks. Scoped readiness, verification and restart cohorts passed offline. The exact-root stale-marker issue and installed/provider acceptance stay open.[^remote-delivery][^sweep][^transfer-witness]

[`C2C-CF-PREPARING`](../../bugs-and-issues/registry.json) · reproduced

**Basic providers and reconnect** · partial

The native registrar routes Basic-provider actions to their own authorization owner. On .18 the synthetic Google owner replacement can retain a connection while failing to acquire a passive token. The installed logout report remains unresolved. Real provider-side receipt verification is open.[^native-click][^google-witness]

**Manifest Apply and Undo** · broken

A qualified prior Apply can keep CURRENT and its receipt while a second failed Apply displaces the single private Undo preimage. The controlled .18 run reproduced the issue and the participating source blobs carry forward. The prior Apply’s successful receipt is insufficient proof of Undo.[^manifest-undo][^undo-witness][^current-product]

[`C2C-MANIFEST-UNDO`](../../bugs-and-issues/registry.json) · reproduced

**Installed Chrome, physical native menus and live providers** · unverified

The .20 test suites exercise controlled browser and provider boundaries. The .19 bounded Chromium attempt stopped at service-worker discovery. Physical Windows, native menu rendering and live-provider acceptance remain unverified.[^qualification20][^qualification][^sweep][^availability][^visual-historical][^qualification21]

## Failure and recovery

**Partial appearance response** · verified

Packaged recovery writes Onyx defaults when storage differs and rereads the value. A missing or malformed record alone recovered in the fixture. A dropped write, disagreeing readback, rejected storage read and multiple error shapes reproduced the blocker under the same generic public code. A missing registration omitted the component entirely.[^appearance-handler][^component-errors][^appearance-matrix][^json-comparison]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

**Storage classification** · verified

The coordinator reads error code before error name. In the fixture a quota DOMException carried numeric code 22 and yielded RECOVERY_COMPONENT_UNAVAILABLE. A name-only quota error and a true probe deadline yielded RECOVERY_STORAGE_UNAVAILABLE. The reported free space does not settle store quota, browser error shape or physical I/O.[^error-normalization][^appearance-matrix]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

**Receipt and Shelf gates** · verified

The recovery result says saveVerification not-run by construction. It checks CURRENT, storage components, native acknowledgement and recorder persistence. The Shelf projects a pending marker into a recovery issue and withholds normal Explorer and Settings. Downloads, Queue, History and Screenshot have independent view paths.[^recovery-run][^receipt-owner][^shelf-issue][^shelf-state][^shelf-gate][^appearance-byte-readback]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

**Repeated clicks and state reconciliation** · verified

Concurrent attempts in the same worker are refused. A successful retry starts under a new operation ID while a committed CURRENT revision is retained. A completed exact request replays in the worker, and a changed intent conflicts. A deferred first read released after deadline was fenced before any late write. A follow-up held a submitted write past deadline and released it after a successful retry and a newer Shelf preference. This synthetic write ordering restored the old default while the marker stayed cleared. Actual Chrome scheduling remains open.[^recovery-run][^marker-clear][^preview-mode][^appearance-matrix][^appearance-late-write]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

**P0 Shelf opening after recovery** · unverified

The owner reported an ineffective toolbar action and a reload affordance. Installed identity and cause remain unknown. The isolated .19 Chromium check stopped at worker discovery. The matched partial appearance replay preserved CURRENT and synthetic Local output at a different boundary.[^availability-report][^toolbar][^panel][^bootstrap][^availability][^partial-save-replay][^availability-note]

[`C2C-SHELF-AVAILABILITY`](../../bugs-and-issues/registry.json) · investigating · [`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

```sh
python3 -B laboratory/agent-native/query.py current issues P0-toolbar
```

## Setup and verification

**Build and verify from the repository root** · verified

Use Git, Node 22 or later, npm and Python 3.12 or later. Install lockfile dependencies, build the unpacked extension, and run the full, focused, API, API documentation and aesthetic gates. Confirm exact profile before interpreting output.[^test-commands20][^test-commands][^worker-build][^qualification20]

```sh
npm ci && npm run build:extension && npm test && npm run test:focused && npm run test:api && npm run check:api-docs && npm run check:cluddy
```

**Run the bounded appearance and Local save case** · verified

The allowlisted Linux runner stages read-only source in Bubblewrap with sockets denied. The fixture uses one synthetic source and independently reopens IndexedDB and checks the handed-off download bytes. The record includes raw witness hashes and cleanup proof.[^appearance-matrix][^appearance-byte-readback][^test-recovery]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

```sh
python3 -B laboratory/agent-native/campaign6/recovery.py --revision 60fadf284a690db606868045a1b62736b7fc0c55 --case partial-save --output "$(mktemp -d)"
```

**Windows package preflight** · verified

From a built checkout, the package collector reads dist/click2cloud and checks that version’s member reference. Use py -3 laboratory/agent-native/campaign4/owner_collect.py collect --version 21. The read-only Shelf collector records availability separately. Physical Windows execution remains unobserved.[^owner-collector][^package-proof][^package20][^availability-collector]

## Version history and continuation

**Appearance lineage from Base v4** · verified

The recovery producer was introduced in 26f73e4e, before Base v4 .12. The same handler and recovery coordinator blobs were confirmed at .12, .17, .18 and .19. The compared .12/.17/.18 cases behaved identically in the structured observations. The first divergence in the owner’s actual profile remains unknown.[^initial-handler][^appearance-lineage][^appearance-matrix]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced

**Next evidence and review batch** · deferred

Use Current continuation below. Begin at the first unobserved startup boundary and then reuse the recovered state and fixture evidence for the next authorized semantic batch.[^recovery-evidence][^appearance-manifest][^native-ack][^remote-delivery][^owner-order][^campaign-vii-order]

[`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced · [`C2C-MANIFEST-UNDO`](../../bugs-and-issues/registry.json) · reproduced · [`C2C-CF-PREPARING`](../../bugs-and-issues/registry.json) · reproduced

```sh
python3 -B laboratory/agent-native/query.py current navigate --kind task
```

## Scripts (Full-Coverage)

[Canonical script catalog](Script_belongs_here.md) · [Machine-readable instrument index](Script_belongs_here.index.json) · [Controlled fixtures](campaign4/cohorts.json)

The index owns 24 capability records. See the Snowball ledger for the distinct sweep denominator and the continuation below for uncovered mechanisms.

```sh
python3 -B laboratory/agent-native/query.py current navigate --kind script operational-recovery
```

## PyAutoGUI

[Historical journey groups](journey-groups.tsv) contribute 11 source and fixture candidates. Each still needs exact journey and modality validation.

### JOURNEY-SHELF-OPEN · Toolbar and Shelf bootstrap

In Chrome toolbar, activate REDOWN — Remotes. The panel should contain `#shell[data-view="remotes"]`, an enabled header and the Remotes heading. Browser controls and native focus require a desktop driver. The fixture looks for a genuine SIDE_PANEL context and independently checks startup and reload. Worker discovery timed out on .19.

**blocked · AGENT_BLOCKED**. Use the owner status collection or retry the existing offline fixture where unpacked extensions are enabled.

[toolbar](../../extension/background.mjs) · [panel](../../src/chrome/provider-panel.mjs) · [bootstrap](../../extension/app.mjs) · [shelf-html](../../extension/app.html) · [availability](evidence/campaign-vii/real-shelf-receipt.json) · [shelf-fixture](../../scripts/test-shelf-extension.mjs)

[`cap:installed-chrome`](Script_belongs_here.md)

```text
python3 -B laboratory/agent-native/query.py current issues P0-toolbar
```

### JOURNEY-RECOVERY · Reset & Recover and gated Settings / Explorer

Start at the Shelf recovery card. Match Reset & Recover and the visible Recovery is incomplete marker. Reopen CURRENT independently, inspect native generation and compare appearance readback before calling recovery complete. The appearance schedule witnesses are synthetic.

**partial · AGENT_CONTROLLED**. Reuse the controlled replay, then isolate browser-worker restart and the ordering of submitted Chrome Local writes.

[shelf-click](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/app.mjs#L312-L339) · [shelf-issue](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/app.mjs#L292-L302) · [appearance-matrix](evidence/campaign-vi/appearance-19.json) · [appearance-late-write](evidence/campaign-vi/appearance-late-write-19.json) · [partial-save-replay](evidence/campaign-vii/partial-save-replay.json)

[`cap:operational-appearance`](Script_belongs_here.md)

```text
python3 -B laboratory/agent-native/query.py current refs CV-RECOVERY
```

### JOURNEY-LOCAL-SAVE · Native Local save and Downloads

Native right-click Local reaches the actual download adapter in the synthetic fixture. It independently reopens the journal and hashes the nine fixture bytes. The OS menu labels and physical file readback remain unverified here.

**works · AGENT_CONTROLLED**. Reuse the same source and oracle in an authorized physical fixture with the original operation identity.

[native-click](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/extension/background.mjs#L566-L609) · [local-oracle](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/chrome/local-save-downloads.mjs#L141-L177) · [partial-save-replay](evidence/campaign-vii/partial-save-replay.json)

[`cap:native-save`](Script_belongs_here.md), [`cap:local-save`](Script_belongs_here.md)

```text
python3 -B laboratory/agent-native/query.py current refs CV-LOCAL-SAVE
```

### JOURNEY-SHELF-REMAINDER · Remaining Shelf controls, providers and shortcuts

Use the inherited GUI/native journey groups and operation reference for onboarding, providers, history, queue, uploads, media, screenshots and settings. Existing DOM and synthetic fixture scopes vary. PyAutoGUI, remote browser agents, TinyFish and Dots have no new qualification in VII. Native browser chrome and OS surfaces differ from extension DOM.

**unverified · AGENT_STATIC**. Partition unreviewed locators and keyboard paths by shared view lifecycle. Validate each modality separately.

[history-views](journey-groups.tsv) · [screenshot-ui](../../extension/app.mjs) · [operations-main](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/docs/api/API-COMMAND-REFERENCE.md#L40-L49) · [visual-historical](evidence/campaign-iv/qualification/installed-shelf.json)

```text
python3 -B laboratory/agent-native/query.py current access
```

## Snowball ledger

### VIII-REUSE-01 · Reuse the Local byte and durable ownership oracle

Screenshot command and native click share the Local output owner. The same pinned PNG digest and independently reopened store witnessed two distinct outputs at both pins.

**verified · AGENT_CONTROLLED**. Reuse the input/state/effect vector with a restart before Chrome supplies the owned numeric download ID.

[qualification21](evidence/campaign-viii/runtime-gates.json)

```text
python3 -B laboratory/agent-native/query.py current navigate VIII-LOCAL --kind logic
```

### REUSE-APPEARANCE-LOCAL · Recovery state and independent Local output

The existing VI containment and partial-save fixture answered whether a named appearance blocker can coexist with a verified synthetic output. VII reused one scenario and independent oracle. The replay did not resolve toolbar availability.

**verified · AGENT_CONTROLLED**. Reapply the startup and storage discriminators after the first installed stage is known.

[appearance-byte-readback](evidence/campaign-vi/appearance-19.json) · [appearance-late-write](evidence/campaign-vi/appearance-late-write-19.json) · [partial-save-replay](evidence/campaign-vii/partial-save-replay.json) · [availability](evidence/campaign-vii/real-shelf-receipt.json)

[`cap:operational-appearance`](Script_belongs_here.md)

```text
python3 -B laboratory/agent-native/query.py current refs partial-save-replay
```

### REUSE-QUALIFICATION · Prior qualification as a rebuild comparator

Reused the .19 member list, 16 Worker hashes and protected source checks to compare .20. The .18 and .19 sweeps exercised the same 39 instruments and returned 103 observations each. Those are revalidations on two revisions.

**verified · AGENT_CONTROLLED**. Reuse the allowlisted cohort and witness with the corresponding exact runtime when affected behavior changes.

[qualification](https://github.com/thanks-cohn/Click2Cloud/blob/dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5/laboratory/agent-native/evidence/campaign-vi/runtime-gates.json#L1-L1) · [package-proof](https://github.com/thanks-cohn/Click2Cloud/blob/dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5/laboratory/agent-native/evidence/campaign-vi/protected-parity.json#L1-L1) · [qualification20](evidence/campaign-vii/runtime-gates.json) · [package20](evidence/campaign-vii/protected-parity.json) · [sweep](evidence/campaign-vi/sweep-19.json)

```text
python3 -B laboratory/agent-native/query.py current refs package20
```

## Current continuation

### VIII-NEXT-01 · Locate the first failing startup boundary

Physical toolbar open and submitted appearance writes need distinct observations.

**deferred · OWNER_RUN**. Use the owner status collector only if the installed card is available. Preserve worker registration, panel readiness and local bytes as separate witnesses.

[qualification21](evidence/campaign-viii/runtime-gates.json)

```text
py -3 laboratory/agent-native/campaign7/owner_status.py
```

### VIII-NEXT-02 · Deepen remote and restart dependency closure

Basic families and exact R2 readback need per-lane restart, revocation and receipt coverage.

**deferred · AGENT_CONTROLLED**. Start from the shared Local byte oracle and test one exact remote binding per provider before mixed partial outcomes.

[qualification21](evidence/campaign-viii/runtime-gates.json)

```text
python3 -B laboratory/agent-native/query.py current navigate VIII-SS-RETRY --kind logic
```

### VIII-NEXT-03 · Close remaining semantic and visual scope

Maintain Base v4 path/hunk accounting. First review live binding, Depth placement and transfer/recovery causal edges.

**deferred · AGENT_CONTROLLED**. Use the branch-pinned direct ledger and the unresolved profile rows. Preserve owner-specific access boundaries and earlier failures.

[qualification21](evidence/campaign-viii/runtime-gates.json)

```text
python3 -B laboratory/agent-native/query.py campaign5 queue --revision 92e7c980afa7925f8c452aa9ef1b15cee567154e
```

### VII-NEXT-01 · Identify the first failed Shelf stage

The previous Chromium attempt observed no service worker. The owner report gives no exact installed identity or extension error. P0 availability remains open.

**blocked · OWNER_RUN**. Collect allowlisted observations from the existing extension card. With separately authorized dedicated Chrome, compare extension card, worker, SIDE_PANEL context and Remotes shell.

[availability-note](CAMPAIGN-VII.md) · [availability-collector](campaign7/owner_status.py) · [availability](evidence/campaign-vii/real-shelf-receipt.json) · [availability-report](../../laboratory/CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md)

```text
py -3 laboratory\agent-native\campaign7\owner_status.py
```

### VII-NEXT-02 · Resolve restart and submitted-write ordering

The prior matched recovery matrix separated malformed preferences, error shapes, timeouts and a late submitted write. Native ACK and external verification have separate oracles.

**deferred · AGENT_CONTROLLED**. Run the existing submitted-write case and compare independently reopened Chrome Local and CURRENT in a supported dedicated fixture. Add worker restart, concurrent Shelf/Manifest writers and interrupted commit only after the stage is isolated.

[appearance-late-write](evidence/campaign-vi/appearance-late-write-19.json) · [appearance-manifest](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/manifest/local-preferences.mjs#L94-L110) · [recovery-write](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/persistence/current-store.mjs#L319-L355) · [partial-save-replay](evidence/campaign-vii/partial-save-replay.json)

[`cap:operational-appearance`](Script_belongs_here.md)

```text
python3 -B laboratory/agent-native/campaign6/recovery.py --revision d0d2d3857811c4080af9c0c6f21cb447fb988f9c --case submitted-write --output "$(mktemp -d)"
```

### VII-NEXT-03 · Resume current semantic extraction by mechanism

Start with CURRENT startup and state transactions, then native registration and ACK, Screenshot state writers, transfer receipts and Cloudflare continuity. Carry forward Google lifetime, Manifest Undo and Cloudflare root findings. The Campaign 001 queue remains historical.

**deferred · AGENT_STATIC**. Read exact uncovered spans and close one source-to-outcome slice. Reuse the state driver and independent oracle for two distinct downstream investigations if safely feasible.

[old-queue](continuation.json) · [campaign-vii-order](../../laboratory/CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md) · [native-ack](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/chrome/registrar.mjs#L275-L321) · [screenshot-rules](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/screenshot/rules.mjs#L375-L398) · [transfer-witness](evidence/campaign-vi/transfer-outcomes-18.json) · [undo-witness](evidence/campaign-vi/manifest-undo-displacement-18.json) · [google-witness](evidence/campaign-vi/google-lifetime-18.json)

```text
python3 -B laboratory/agent-native/query.py campaign5 queue --revision d0d2d3857811c4080af9c0c6f21cb447fb988f9c --role runtime-or-build --status UNREVIEWED --limit 20
```

[^build-info]: `60fadf284a690db606868045a1b62736b7fc0c55` · `src/build-info.mjs` L1–L1 · `3.35.19` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/60fadf284a690db606868045a1b62736b7fc0c55/src/build-info.mjs#L1-L1).
[^identity-prior]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/build-info.mjs` L1–L1 · `3.35.18` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/build-info.mjs#L1-L1).
[^qualification]: `dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5` · `laboratory/agent-native/evidence/campaign-vi/runtime-gates.json` L1–L1 · `"testPass":1119` · controlled · EV-VI-QUALIFICATION · SHA-256 `ce36cc3364adf500b95bade78a6f37fc6bc35fb2c445fc40e73b238ec8a6dfca` · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5/laboratory/agent-native/evidence/campaign-vi/runtime-gates.json#L1-L1).
[^package-proof]: `dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5` · `laboratory/agent-native/evidence/campaign-vi/protected-parity.json` L1–L1 · `"members":363` · controlled · EV-VI-PACKAGE-PARITY · SHA-256 `74fe625c920f9aa14b3834e536d7e4223b84adb7a1f8520e898f65da7f293eff` · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/dff37a7152c9112bc5bc550d1ecc0241f1a7cbf5/laboratory/agent-native/evidence/campaign-vi/protected-parity.json#L1-L1).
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
[^test-commands]: `60fadf284a690db606868045a1b62736b7fc0c55` · `package.json` L6–L24 · `test:focused` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/60fadf284a690db606868045a1b62736b7fc0c55/package.json#L6-L24).
[^test-recovery]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `tests/operational-recovery.test.mjs` L78–L106 · `saveVerification` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/tests/operational-recovery.test.mjs#L78-L106).
[^operations-main]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `docs/api/API-COMMAND-REFERENCE.md` L40–L49 · `receipt` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/docs/api/API-COMMAND-REFERENCE.md#L40-L49).
[^appearance-late-write]: `563c0c2da5c5950ff17ebbdd70301a4d7e5e81c8` · `laboratory/agent-native/evidence/campaign-vi/appearance-late-write-19.json` L1–L1 · `"reorderedWriteResult":"onyx"` · controlled · EV-VI-LATE-WRITE-19 · SHA-256 `f852d54a65e533715d2ec237f950256d3470fcfc3eef941c6df6a37ea01e34cd` · [checkout file](evidence/campaign-vi/appearance-late-write-19.json).
[^json-comparison]: `7a8ca6c6582b84f324e2f1751048a42cc224450e` · `src/core/json-value.mjs` L1–L8 · `sameJSON` · source · [repository permalink](https://github.com/thanks-cohn/Click2Cloud/blob/7a8ca6c6582b84f324e2f1751048a42cc224450e/src/core/json-value.mjs#L1-L8).
[^build20]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `src/build-info.mjs` L1–L1 · `3.35.20` · source · [checkout file](../../src/build-info.mjs).
[^test-commands20]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `package.json` L12–L12 · `"test:focused"` · source · [checkout file](../../package.json).
[^qualification20]: `a4a931fbf2635984a2cee441140250e652d45b68` · `laboratory/agent-native/evidence/campaign-vii/runtime-gates.json` L1–L1 · `"testPass":1119` · controlled · EV-VII-QUALIFICATION · SHA-256 `c2d8c7b59da0541e2c1211cf7f9549a23950741cb4f94af36d48730cbe23758e` · [checkout file](evidence/campaign-vii/runtime-gates.json).
[^package20]: `e71a22613d6522eb8edb019113dc30e5cca79688` · `laboratory/agent-native/evidence/campaign-vii/protected-parity.json` L1–L1 · `"members":363` · controlled · EV-VII-PACKAGE-PARITY · SHA-256 `ea617f9d214af248f7fbb2ea75167a8a59bb93766de12adf9afd17e035aacf51` · [checkout file](evidence/campaign-vii/protected-parity.json).
[^toolbar]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `extension/background.mjs` L1205–L1205 · `chrome.action.onClicked.addListener` · source · [checkout file](../../extension/background.mjs).
[^panel]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `src/chrome/provider-panel.mjs` L29–L29 · `manual(tab){` · source · [checkout file](../../src/chrome/provider-panel.mjs).
[^bootstrap]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `extension/app.mjs` L2330–L2330 · `async function bootstrap(){` · source · [checkout file](../../extension/app.mjs).
[^shelf-html]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `extension/app.html` L35–L35 · `<script type="module" src="app.mjs"` · source · [checkout file](../../extension/app.html).
[^availability]: `e71a22613d6522eb8edb019113dc30e5cca79688` · `laboratory/agent-native/evidence/campaign-vii/real-shelf-receipt.json` L29–L29 · `while waiting for event` · controlled · EV-VII-CHROMIUM-STARTUP · SHA-256 `9aa73a204985a23565d53ba886262b7cd24e68611da47e2b355240b544349a3b` · [checkout file](evidence/campaign-vii/real-shelf-receipt.json).
[^availability-report]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `laboratory/CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md` L14–L14 · `Owner reports previous installation` · reported · EV-VII-OWNER-AVAILABILITY · SHA-256 `49f4112f87cef724178e8e471416bed39f83f73715b686281c3b0ec8cdbcc678` · [checkout file](../../laboratory/CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md).
[^availability-note]: `a4a931fbf2635984a2cee441140250e652d45b68` · `laboratory/agent-native/CAMPAIGN-VII.md` L5–L5 · `## P0 · Shelf availability` · source · [checkout file](CAMPAIGN-VII.md).
[^availability-collector]: `e71a22613d6522eb8edb019113dc30e5cca79688` · `laboratory/agent-native/campaign7/owner_status.py` L49–L49 · `def main():` · source · [checkout file](campaign7/owner_status.py).
[^partial-save-replay]: `e71a22613d6522eb8edb019113dc30e5cca79688` · `laboratory/agent-native/evidence/campaign-vii/partial-save-replay.json` L1–L1 · `"fixtureBytes":9` · controlled · EV-VII-LOCAL-REPLAY · SHA-256 `ed0b4959371eb9002887f388e2474f92afd313c9efab0d3ec72ea9d58e324269` · [checkout file](evidence/campaign-vii/partial-save-replay.json).
[^shelf-fixture]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `scripts/test-shelf-extension.mjs` L59–L59 · `genuine-Shelf-startup-and-reload` · source · [checkout file](../../scripts/test-shelf-extension.mjs).
[^screenshot-ui]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `extension/app.mjs` L24–L24 · `createScreenshotPage` · source · [checkout file](../../extension/app.mjs).
[^visual-historical]: `84c0d24816f868ac3eec281539f891b9f772fc0e` · `laboratory/agent-native/evidence/campaign-iv/qualification/installed-shelf.json` L27–L27 · `UNPACKED_EXTENSION_DISABLED_BY_ADMINISTRATOR` · source · [checkout file](evidence/campaign-iv/qualification/installed-shelf.json).
[^history-views]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `laboratory/agent-native/journey-groups.tsv` L4–L4 · `GUI` · source · [checkout file](journey-groups.tsv).
[^old-queue]: `84c0d24816f868ac3eec281539f891b9f772fc0e` · `laboratory/agent-native/continuation.json` L3–L3 · `"campaignId": "001"` · source · [checkout file](continuation.json).
[^campaign-vii-order]: `d0d2d3857811c4080af9c0c6f21cb447fb988f9c` · `laboratory/CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md` L87–L87 · `## 11. Breakthrough objective` · source · [checkout file](../../laboratory/CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md).
[^build21]: `92e7c980afa7925f8c452aa9ef1b15cee567154e` · `src/build-info.mjs` L1–L1 · `3.35.21` · source · [checkout file](../../src/build-info.mjs).
[^package21]: `476d35cd5e91dbe2753b3a20c8da9246a674ea68` · `laboratory/agent-native/evidence/campaign-viii/protected-parity.json` L1–L1 · `"members":363` · controlled · [checkout file](evidence/campaign-viii/protected-parity.json).
[^qualification21]: `476d35cd5e91dbe2753b3a20c8da9246a674ea68` · `laboratory/agent-native/evidence/campaign-viii/runtime-gates.json` L80–L80 · `"retry-test"` · controlled · [checkout file](evidence/campaign-viii/runtime-gates.json).
