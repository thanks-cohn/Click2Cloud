# ReDown engineering reference

The [Current Version reference](CURRENT-VERSION.md) is the maintained entry point. [Campaign II](CAMPAIGN-II.md) and the [Campaign I source and package contracts](GRAFT-4.md) retain their historical scope.

The original Campaign 005 reference below is retained as historical orientation at Graft-3 `6107d8e55616c37c2c842c9dc07ffff0812cddba`. For its original instructions, substitute the explicit `graft3` profile for `current` and use a matching checkout. Source links with old line numbers apply to that revision. [Original reference at the handoff](https://github.com/thanks-cohn/Click2Cloud/blob/2dcbcba4bb4a6b7801605cb47071bcdb940279b0/laboratory/agent-native/REFERENCE.md)

## Getting started

Work from the repository root with Git and Python 3.12+. The tracked index is ready to read. Node 22+ and npm are needed for a rebuild or controlled execution.

```sh
python3 -B laboratory/agent-native/query.py current orient
python3 -B laboratory/agent-native/query.py current get screenshotRulesV1 --type state
python3 -B laboratory/agent-native/query.py current get getHistoryPreferences --type api
python3 -B laboratory/agent-native/query.py current access SCREENSHOT-CAPTURE
python3 -B laboratory/agent-native/query.py current related extension/screenshot-background.mjs --direction dependencies --depth 2
python3 -B laboratory/agent-native/query.py current fixtures CURRENT-CONFIG
python3 -B laboratory/agent-native/query.py current conformance N08
python3 -B laboratory/agent-native/query.py current unresolved --path extension/background.mjs --limit 10
python3 -B laboratory/agent-native/query.py current unresolved --reviewed
```

PowerShell uses the same arguments with `py -3.12 -B` or the installed Python 3.12+ interpreter. For concise human output, put `--format text` immediately after `current`. JSON is the default. Query names and paths are exact. Supply `--type` or `--path` when symbols collide. Use `--limit` and `--offset` to page results. A result identifies its selected profile, source revision and witness blobs or columns where applicable. Exit 0 indicates a completed query, 1 a missing match or unsuccessful proof, 2 usage or ambiguity, and 3 stale or invalid evidence.

## Version and authority

| Identity | Applicability |
| --- | --- |
| Graft-3 runtime `6107d8e55616c37c2c842c9dc07ffff0812cddba` | Historical Campaign 005 index. ReDown 1.0.9 Alpha 1, Chrome extension 3.35.9, unreleased. |
| Synchronized runtime `d2dda49245b12fad1a15a895c4709c3c2907d163` | Same protected inputs and normalized package. |
| Trusted API `3+1.1`, Python lab `1.0.0`, remote protocol `click2cloud-remote-2` | Distinct interfaces. Python CLI distribution version is 0.3.32.6. The manifest and build carry product and Chrome identity separately. |
| Earlier 1.0.9 Alpha 1 runtime `deadeed78990e575a176eb30af06b02936d2f271` | Historical Campaigns 001–003 evidence and legacy query commands. Same display label as graft-3. |
| Campaign 004 | Preserved source material. Capability gaps remain proposals for separate authorization. |

Use the [owner assignment](../CODEX_AGENT_NATIVE_CAMPAIGN_005.md) and [standing rules](../../AGENTS.md) to determine policy. The pinned code and typed schemas determine what is implemented. Controlled observations and installed/physical observations carry separate applicability. The [historical version chronology](../../1.0.9/PROVENANCE.md) preserves original version names and normalized reference versions. Introduction and last contract-change revisions for many individual operations remain unknown.

## Product architecture

| Boundary | Canonical owner and accountability |
| --- | --- |
| Shelf UI and navigation | [app.mjs](../../extension/app.mjs) mounts views and controls visit identity. [navigation.mjs](../../extension/navigation.mjs) owns saved placement and overflow. History, Queue and Downloads have separate projections. |
| Worker and Chrome | [background.mjs](../../extension/background.mjs) dispatches Chrome events and trusted Shelf messages. [trusted-sender.mjs](../../src/chrome/trusted-sender.mjs) controls app admission. The manifest supplies initial entry points, page scripts, permissions and commands. Chrome owns actual binding, active tab, native menus and user consent. |
| Trusted operations and native menu | [service.mjs](../../src/api/service.mjs) validates API and effect-specific authorization. [engine.mjs](../../src/core/engine.mjs) resolves actions and current generations through the existing [registrar](../../src/chrome/registrar.mjs). |
| Configuration and receipts | [CURRENT](../../src/persistence/current-store.mjs) stores canonical configuration, journal and runtime receipts. [Queue and History](../../src/queue/store.mjs) store projections fed by [receipt projectors](../../src/queue/receipts.mjs). Browser download ownership is independent of remote transfer acknowledgement. |
| Providers | [Basic host](../../src/basic/host.mjs), [auth](../../src/basic/lib/auth.js) and [provider adapters](../../src/basic/providers/index.js) own the three Basic providers. [R2 transport](../../src/cloudflare/transport.mjs) communicates with the scoped Worker. [Local save](../../src/chrome/local-save-downloads.mjs) owns Chrome download receipts. |
| Python | [Private native session](../../src/chrome/python-lab/session.mjs) admits existing scoped operations. The CLI and native relay reuse canonical owners and require prior exact authorization. |
| Presentation and diagnostics | [Visual feedback preference](../../src/aesthetic/visual-feedback.mjs) admits optional renderers. [Recorder host](../../src/recorder/host.mjs) retains diagnostic observations independently. |

## Operation reference

- **Find a method and schema.** Use `current get NAME --type api`. All 82 package methods have real schema, scope, and declaration locators. [Typed protocol](../../src/api/service.d.ts) · [Existing command reference](../../docs/api/API-COMMAND-REFERENCE.md)
- **Find an operational route and evidence.** Use `current access ID` and `current fixtures ID`. For example, `current access GOOGLE-HISTORY-DOWNLOAD` locates authorization, the call path, independent outcome and scope. [Route and requirement data](access-map.json)
- **Trace a surface.** Use `current get notifications --type feature`, `current related event:chrome.commands.onCommand`, or `current get redown-basic-v1 --type channel`. The index shows candidate message fields and comparisons alongside reviewed relationships. [Reviewed graph](topology.json)
- **Trace a failure.** Use `current get CONFIGURATION_RECORD_MISSING --type error`, `current get product --type state --path src/persistence/current-store.mjs`, or `current conformance REDOWN-NOTICE-ISOLATION`. [Recovery and auth](#storage-auth-and-recovery)

The JSON route records specify each reviewed operation's input, output, gate, side effects and failure or retry semantics as applicable. A trusted host can invoke the typed API using its existing authorized actor and the envelope `{version:"3+1.1",method,params}`. There is no public API listener. Use documented browser or human actions for native methods, consent and local file pickers. A registry method returning a result does not guarantee that a specific provider or effect is available. For example, a private Explorer object still needs a compatible source transport for an actual save.

## Providers and transports

| Existing route | Owner and supported handoff | Independent evidence needed |
| --- | --- | --- |
| Local save and Local screenshot | Chrome native Local command, or configured screenshot shortcut. No cloud sign-in. The owner reconciles pending browser download IDs. | Exact owned item ID, terminal browser state and reopened file bytes where applicable. |
| Google Drive, OneDrive, Dropbox | Provider-specific Chrome consent. Basic host native click/transfer, permitted retained History download, and account validation in the corresponding adapter. Dropbox History read consent is separate from save consent. | Same exact account/root, original object identity and byte equality. Retry an uncertain write only after reconciling its original identity. |
| Cloudflare R2 native save | Rendered Simple, Narrow, Depth or Flat edition. Trusted `dispatchSave` uses the current generation, exact item/source and idempotency key. The remote path expects a prepared Worker and verified scope. | Actual menu registration ACK, scoped operation receipt and independent object readback. |
| R2 explicit local upload | Explorer picker or existing scoped Python campaign. The local upload owner stages an authorized file, uses the Worker and persists per-file checkpoint/receipt. | Reopen exact remote objects and measure payload equality. An ambiguous commit stays fenced until reconciled. |
| R2 read and local export | Explorer read/download or existing scoped Python read selection. Trusted `readFileChunk` uses exact key/offset/ETag and a bounded length. | Preserve ETag, account and output across continuation. Independently reopen final paths and compare digests. |
| Remote protocol and boundary | Cloudflare Worker receives scoped HTTP operations. Basic adapters speak each provider's HTTPS API independently. Python and Chrome native messages are separate transports. | Fixture Worker/R2 establishes controlled behavior. Use installed and live results only when separately authorized and positively observed. |

[Existing transfer crosswalk and limits](../../1.0.9/TRANSFERS.md) · [Remote contract](../../right2cloud-module/API_CONTRACT.md) · [Scope-specific bridge](#python-and-trusted-usage)

## Screenshot and result accounting

| Route or state | Flow |
| --- | --- |
| Native command | Chrome dispatch → background screenshot host → committed rules and active-tab check → single capture and per-destination plan. The two suggested shortcuts are only declarations until allocated in the profile. |
| Local-only | The screenshot host calls the local download owner. It omits a remote CURRENT write for a Local-only job. The Local owner supplies an independent Downloads receipt and Queue job. Its projector sets `includeHistory:false` for the History archive. |
| Remote-only | Basic or R2 bindings gate destination upload and readback. The screenshot host records the CURRENT screenshot result and supplies it to the remote Queue/History projector. |
| Mixed outputs | One capture can feed several output IDs. Local delivery remains separate, and the remote CURRENT row contains only non-Local outputs. A matching screenshot notice is separate from both receipts. |
| Failed or uncertain output | Browser capture authority, missing settings, missing connection, provider rejection and incomplete verification have distinct conditions. The existing retry path requires recoverable output and retained, unexpired original bytes. |
| Queue action | Trusted Shelf sends the existing `queue-control` route with exact record ID. The background routes eligible cancel/retry/reconciliation to the underlying owner. Dismiss only acknowledges the row. |

Run `current verify --runtime <graft-3-checkout> --claim SS-ROUTE-002` for the exact controlled capture and output-byte oracle. `HISTORY-RECEIPT-003` reads a retained remote result through the actual dispatcher and a separate raw store observation. The two probes establish separate obligations. Integrated installed screenshot capture, verified provider effect and corresponding Queue/History render on the same journey remain open.

Run `node laboratory/agent-native/screenshot-accounting-probe.mjs <graft-3-checkout>` to verify Local-only and mixed paths with the actual screenshot background, CURRENT, Local download and Queue/History owners. The controlled probe independently reopens PNG files, raw CURRENT and the archive. Local-only produced one verified Queue job and zero History rows. The mixed capture produced two verified Queue jobs and only the Basic cloud delivery in CURRENT and History.

## Notifications and optional presentation

| Case | Source rule and acceptance evidence |
| --- | --- |
| Trigger and truth | [Worker verified callbacks](../../extension/background.mjs) and [screenshot host](../../extension/screenshot-background.mjs) request optional render only through existing owners. Transfer, receipts, Queue/History/Downloads and diagnostic truth derive from their own stores. |
| Saved master OFF, category OFF, or preference read unknown | [Preference owner](../../src/aesthetic/visual-feedback.mjs) suppresses automatic rendering. Saved OFF takes effect immediately. An unconfirmed read is distinct from a valid unset preference. |
| Master and category ON, Debug OFF | Eligible branded customer notices may show, including the existing Classic fallback. True diagnostic fallback respects Debug and any associated category. |
| Renderers and lifetime | [save-notice.mjs](../../src/chrome/save-notice.mjs) selects and claims a qualifying surface, coalesces offers and enforces expiry and tab/window identity. [console-save-notice.js](../../extension/console-save-notice.js) owns page layout, animation, dismiss and priority signaling. [shelf-notifications.mjs](../../extension/shelf-notifications.mjs) owns Shelf transient/footer behavior. |
| Preview and action | [notification-previews.mjs](../../extension/notification-previews.mjs) handles explicit preview/disposal. The active reconnect notice forwards to the [Shelf login handler](../../extension/app.mjs#L509), which runs the established consent flow. The same action is available through Providers independently. |
| Failed assets, bad quotes, delayed delivery | [Source contracts](../RULE_API_AND_NOTIFICATION_CONTRACT.md) explain existing fallback and gates. Controlled tests cover preference readiness, several expiry and dismiss conditions and renderer errors. The screenshot probe verified unchanged bytes and terminal receipt under absent, rejected and invalid-quote presentation, and found delayed callbacks can retain active capture slots. Installed behavior and the other operation owners remain open. |
| N07 lifecycle | Inherited report observed an existing tab miss and a newly opened tab success after reload at an older revision. Compare ordinary save, pre-existing tab, refreshed tab and new tab after real installation/update to qualify graft-3. |

Run `current conformance N08` and `current conformance REDOWN-NOTICE-ISOLATION` for links from owner requirements to routes and fixture cases. Keep renderer observations separate from operation readback.

## History navigation and artwork

History opens through its visible Shelf button, More, or the current Chrome shortcut binding. [Navigation owner](../../extension/navigation.mjs) migrates, orders and fits destinations. [Shelf show](../../extension/app.mjs#L838) owns visit transitions. [History cards](../../extension/history-v2-cards.mjs) and [the viewport scene budget](../../extension/history-preview-unavailable.mjs) own artwork-related lifecycle. [App CSS](../../extension/app.css#L131) applies Rubik Broken Fax to the reconnect title and Geist Pixel to the provider subtitle. Use the reverse graph on the changed font or on the navigation module before touching a caller.

The current **Default Host URL** preference is `queueHistoryViewV1.hostUrlDefault`. Use `current access HISTORY-HOST-URL` for its exact owner and test. The targeted HTTP replay verifies the link from the retained record, explicit disclosure, persisted selection and reopen across a Chromium restart. The historical export matrix still needs migration to the current Queue export surface.

The [owner artwork requirement](../GRAFT-2-AESTHETIC.md#final-owner-direction--black-or-animation-active-contract) permits a plain black frame or existing provider motion. Reduced motion remains black. New scrolling entries stay black while currently visible motion can retain identity. Peak mounted or loading count is three, with one cancellable 250 ms settle timer. The controlled unit suite checks the gate, load/error, teardown and stale callbacks. The adapted HTTP replay passed the integrated artwork assertions after repairing the fixture JSON MIME and retiring an obsolete preview quote expectation in the research wrapper. The original failures remain in the evidence. Physical and installed acceptance remain open.

## Storage, auth and recovery

| Observed control boundary | Diagnosis and safe continuation |
| --- | --- |
| Established CURRENT record missing or corrupt | Inspect `getConfiguration`, health and provenance from a trusted host. An established missing result remains blocked instead of recreating defaults. Compare retained journal/checkpoints and only restore with an explicit recovery preview and directory/account grants. |
| Basic IDB blocked/timed out | Basic host coalesces durable open, reports `BASIC_STORAGE_UNAVAILABLE` and fences a late open. Retry the read after the blocking condition clears. Probe the provider before replaying any interrupted save. |
| Provider grant missing/expired/changed | Passive status may perform bounded noninteractive verification of the original grant. A required consent window or account change stays browser-mediated. Keep old identity and stored settings separate from new authorization. |
| Native registration changed or storage unavailable | Compare desired and applied generation (actual Chrome ACK) before reusing item or destination identity. Browser-managed permissions/persistence are independent of application status. |

Use `current verify --runtime <graft-3-checkout> --claim CURRENT-ATOMIC-003` to inject a commit failure and reopen raw IndexedDB rows as a separate oracle. `CURRENT-LOSS-003` verifies established-missing classification with no recreation. `AUTH-CURRENT-FENCE-003` checks an actual grant fence using fixture identity and time.

## Python and trusted usage

Use a disposable detached worktree and synthetic fixture data. These commands exercise existing canonical machinery.

```sh
git worktree add --detach /tmp/redown-graft3 6107d8e55616c37c2c842c9dc07ffff0812cddba
(cd /tmp/redown-graft3 && npm ci --ignore-scripts --no-audit --no-fund && npm run build:extension)
python3 -B laboratory/agent-native/query.py current verify --runtime /tmp/redown-graft3
(cd /tmp/redown-graft3 && REDOWN_OWNER_FIXTURE_FILES=3 node scripts/verify-python-lab.mjs)
(cd /tmp/redown-graft3 && REDOWN_OWNER_FIXTURE_FILES=4 REDOWN_RELIABILITY_FAULTS=1 node scripts/verify-python-lab.mjs)
```

On Windows PowerShell, use `$runtime = Join-Path $env:TEMP ("redown-" + [guid]::NewGuid())`, then `git worktree add --detach $runtime 6107d8e55616c37c2c842c9dc07ffff0812cddba`. Run npm commands after `Push-Location $runtime`, then `Pop-Location`. Use `py -3.12 -B laboratory/agent-native/query.py current verify --runtime $runtime`. To run loopback set `$env:REDOWN_OWNER_FIXTURE_FILES = '3'` and run `node scripts/verify-python-lab.mjs` from the detached checkout. Use a separate PowerShell process or clear those fixture environment variables before unrelated runs. PowerShell was reviewed for syntax and remains untested on a physical Windows host.

The controlled runner checks the exact package, fixture and attempt identity before comparing results to existing structured expectations. The Python loopback invokes the same native framing and runtime owners against local workerd/R2. It records reopened-file SHA-256 for a pre-existing read selection and verifies zero replay writes in the applicable recovery cases. It does not confer installed access. On an already paired authorized profile, use `redown-lab doctor --session --diagnostics`, `redown-lab right-click-inspect --help`, and `redown-lab download-selection --help` for the established commands and exact flags. The existing [lab transfer reference](../../1.0.9/TRANSFERS.md#python-wire-and-actual-cli) supplies consent, resource bounds and operation crosswalk. General API forwarding, Basic uploads/downloads and Local filesystem operation through Python remain blocked by the existing interface scope.

## Contributor maintenance

The compact generated [source index](evidence/campaign-005/source-index.json.gz) contains mechanical facts. The curated [atlas](atlas.tsv) and [state](state.tsv) give ownership context. [Access map](access-map.json) owns operation, contract, fixture and requirement joins. [Topology](topology.json) owns manually reviewed witnesses. The same files keep historical sections with explicit provenance. Current graph projection derives reverse paths from the generated and reviewed facts.

After installing the single isolated parser dependency, regenerate and validate from the repository root.

```sh
npm --prefix laboratory/agent-native/parser ci --ignore-scripts --no-audit --no-fund
python3 -B laboratory/agent-native/query.py current rebuild
python3 -B laboratory/agent-native/query.py current validate
python3 -B laboratory/agent-native/test_source_index.py -v
```

Rebuild reads Git blobs after validating the protected worktree and checks the registry export digest against the verified package member. Validation rejects duplicate or dangling records, conflicting revision, stale worktree, and mismatched structural identifiers. Rebuild writes deterministic gzip. Refreshing for a future runtime requires an explicitly authorized new pin and a new normal baseline. Review exact change paths and changed witnesses, compare invalidated IDs, recheck operation and evidence applicability, and regenerate in an isolated branch. A candidate CI gate can run the three commands above and require zero generated diff; no workflow changes are needed for local use.

Run `python3 -B laboratory/agent-native/query.py current id-diff <before-index.json.gz> <after-index.json.gz>` to compare two explicit snapshots. It reports introduced and invalidated IDs, moved or re-anchored unique IDs, and ambiguous ordinal identities. Each egress reports both runtime revisions and marks the result as snapshot comparison. Query spans use one-based lines/columns with exclusive ends. JavaScript columns use UTF-16 units, and HTML/CSS columns use Unicode character positions.

[Campaign status and limitations](CAMPAIGN-005.md) · [Handoff](../CAMPAIGN-005-HANDOFF.md) · [Standing engineering vision](../../docs/engineering-vision/AGENT_NATIVE_ENGINEERING_VISION.md)

## Installed and physical acceptance

The isolated installed Linux run could not load unpacked extensions under the administrator policy. Physical Windows and installed provider journeys remain **NOT RUN**. The research HTTP frontend replay uses synthetic Chrome and provider ports. Its results apply to the tested frontend interactions.

1. On an approved disposable Windows/Chrome profile, reproduce the graft-3 package with the build commands above. Keep the package member hashes, Chrome version, OS/build, screen dimensions and profile type with the evidence. Use the normal browser `chrome://extensions` → **Load unpacked** flow on the allowed QA profile. During managed-policy denial, record the browser's reason and stop.
2. Open the genuine Shelf from Chrome and verify the packaged extension ID and a live worker. Use the existing `npm run test:shelf:extension` check where Playwright can inspect that profile. Confirm the genuine `SIDE_PANEL` context and the trusted `describeCapabilities` build identity. Confirm the real shortcut assignments at `chrome://extensions/shortcuts`.
3. Use a locally hosted synthetic PNG/page and the authorized Local screenshot shortcut. Run paired saved notification ON/OFF states with Shelf open and closed. Reopen each exact downloaded file and compare SHA-256 with its captured-byte receipt. Record actual browser download IDs and Local-only Queue row identities. Verify the History archive exclusion for Local delivery. Test old tab, refreshed tab and new tab through an ordinary approved extension update. Record notice visibility, dismiss, final bytes and operational equality separately.
4. For History unavailable artwork, use a previously approved synthetic QA dataset with known inaccessible retained provider records. Open History, scroll both directions over viewport boundaries, and open/close the Media disclosure and gallery in ordinary, repeated and rapid sequences. Repeat with reduced motion, hidden-tab recovery, delayed/failed asset loading, navigation teardown, low disk and sustained physical resource monitoring. Count mounted/loading motions, time the quiet window and record detached listeners/timers and repeated provider reads. Expect black or approved provider motion, no more than three motion elements, one 250 ms settle timer, and no still artwork substitution or orphan elements. Keep CPU/RSS/Chrome Task Manager traces and distinguish cache retention from persistent growth.
5. Run provider or Python pairing acceptance only under separately approved QA scope. Record exact account/root identity in sanitized form, browser consent and independent reopened hashes. Controlled pass criteria for the loopback do not qualify the physical host, Chrome pairing, an external backup volume or a real provider. No live provider mutations were exercised in Campaign 005.

### Campaign 006 candidate

For the 1.0.10 notification boundary use the [rule and access reference](../P0-NOTIFICATION-BOUNDARY-REFERENCE.md), [impact and coverage register](../P0-NOTIFICATION-BOUNDARY-REGISTER.json), and [resource command and evidence contract](../P0-NOTIFICATION-RESOURCE.md). `python3 -B laboratory/agent-native/campaign-006-snapshot.py --help` exposes the separately validated candidate projection. `current` and its pinned Campaign 005 artifacts retain graft-3 applicability.

## Campaign VIII versioned paths

[Screenshot API and rules](CAMPAIGN-VIII.md#screenshot-api-and-routing) · [Screenshot Manifest v1](CAMPAIGN-VIII.md#screenshot-manifest-v1) · [Right-Click API and registration](CAMPAIGN-VIII.md#right-click-api-and-ordered-dispatch) · [Menu Manifest v1](CAMPAIGN-VIII.md#menu-manifest-v1) · [Shared state, data and minimal profiles](CAMPAIGN-VIII.md#minimum-behavioral-profiles)

Use `current navigate --kind logic` with a stable rule ID, source filename, manifest field, version, operation or code. A row carries exact Base v4 and 1.0.20 source locators, evidence and reverse edges. `current validate` checks pinned applicability and independent receipts. The extension's installed state is separate from this source comparison.
