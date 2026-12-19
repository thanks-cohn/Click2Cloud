# Campaign VII engineering handoff

Start at [Current Version](CURRENT-VERSION.md) for the qualified checkpoint, operational status, scripts, journeys and current continuation. The [owner work order](../CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md) governs this branch. The Campaign VI [closeout](evidence/campaign-vi/HANDOFF.md) and Campaign 001 [continuation](continuation.json) record historical work.

## P0 · Shelf availability after recovery

The owner reported an ineffective toolbar click, an unpacked reload/refresh affordance and roughly 3.2 GB free. The installed version, extension status and error sequence are unknown. Chrome can show Reload on a healthy unpacked installation. Temporary-volume free space leaves Chrome Storage quota, IndexedDB availability, eviction and I/O unresolved. The availability report and the earlier partial appearance receipt are distinct observations. [Owner report](../CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md#1-p0-availability-and-recovery--first-batch) · [Appearance dossier](CAMPAIGN-VI.md#p0-partial-appearance-recovery)

| Boundary | Source and expected discriminator | Current observation |
| --- | --- | --- |
| Package enablement and module load | The MV3 manifest binds the module worker and the Shelf document. Chrome's extension card and registration errors distinguish disabled or rejected load from worker startup. | The disposable Chromium 156 headless attempt timed out waiting for the extension worker. The earlier .17 fixture directly reported an administrator policy block. The VII timeout alone cannot identify policy or establish the owner's cause. |
| Toolbar and side panel | `chrome.action.onClicked` calls `attention.manual(tab)`. Its first operation calls `chrome.sidePanel.open` with tab ID or window ID and classifies rejection. The independently issued `setOptions` rejection is suppressed. | Neither a toolbar callback nor an actual `SIDE_PANEL` runtime context was observed in VII. A live worker with accepted open and no matching context would shift attention to side-panel configuration. |
| Shelf render vs configuration | `app.html` imports `app.mjs`. Bootstrap projects and enables Remotes before optional state, session and capability reads. Sender validation and response settling live in the worker. | A rendered shell with disabled or gated views would be downstream of the open path. A registered context with no shell could indicate module/early render failure. |
| Durable CURRENT and native acknowledgement | CURRENT opens `click2cloud-current-v1` in IndexedDB, with Chrome Local establishment and registration fences, and writes a marker with the recovery transaction. Native acknowledgements are scoped to registration generation. | The retained, sandboxed .19 replay reopened storage and confirmed CURRENT, a native ACK and an independent nine-byte synthetic download while the marker remained. The recovery receipt itself reported `saveVerification: not-run`. |
| Appearance ownership | Recovery, Shelf and Manifest share `aestheticPreferenceV1` in Chrome Local. Shelf migration and appearance readback are separate from the CURRENT transaction. | The VI quota and submitted-write counterexamples carry forward at their exact evidence scope. They do not establish Chrome's actual scheduling or failure to open a panel. |

[Git blob comparison](evidence/campaign-vii/availability-lineage.json) · [Browser attempt](evidence/campaign-vii/real-shelf-receipt.json) · [Isolated fixture delta](evidence/campaign-vii/fixture.diff) · [Repeated partial-save oracle](evidence/campaign-vii/partial-save-replay.json)

The toolbar/background and provider-panel handlers, CURRENT, recovery, appearance and registrar blobs match across .12, .17, .18 and .19. Shelf HTML and JavaScript change between .12 and .17 and match from .17 through .19. With version literals normalized, compare the manifest separately in the lineage record. The appearance-recovery producer predates Base v4. The first field divergence in availability remains unknown. [Lineage](evidence/campaign-vii/availability-lineage.json) · [Prior comparison](evidence/campaign-vi/appearance-comparison.json)

A later authorized change should follow the first observed failed boundary. Preserve the synchronous user gesture for panel opening, typed startup and render errors, and the authority and durability of CURRENT. For appearance, distinguish read, write, readback and error normalization before proposing writer fencing or a presentation-only fallback. Accept a fix only when the scoped failing stage and its passing control are independently observed, including worker restart, submitted-write ordering, repeated clicks, reopened stores, native generation and Local output bytes. Physical owner Chrome and actual provider outcomes are open. [Canonical issues](../../bugs-and-issues/README.md)

### Windows availability collection

With the existing **ReDown** card visible on `chrome://extensions`, run from the repository root in Windows CMD. Enter only the displayed version and the listed status categories. Leave unavailable fields blank. The collector reports free space for the temporary volume, optionally reads the Chrome version registry value, and writes one sanitized JSON receipt outside the checkout. It neither launches Chrome nor reads profile files. Linux bounded-input simulation passed. Windows execution remains unobserved.

```cmd
py -3 laboratory\agent-native\campaign7\owner_status.py
```

## Knowledge admission

Use [Current Version](CURRENT-VERSION.md) for claims, citations and the current next-action queue. The issue registry owns lifecycle and disposition. The evidence manifest owns witness IDs and retained file checksums. The semantic ledger owns direct-review spans. The version catalog owns runtime and tree identities. Script_belongs_here owns instrument capability and the relationship to runnable fixtures. Access and topology own operation, authority and state relationships. Generated Markdown views use those owners. Treat historical queue entries, prior handoff counts and signed request text as records of their original context.

Keep each record's stable ID and schema version separate from artifact, runtime, qualification and delivery revisions. Use ISO 8601 offsets for observed timestamps, date-only for documented calendar dates, and explicit unknown where the original evidence cannot supply a value. Preserve observation, acquisition, last verification, import and consolidation separately. Git timestamps date commits. When a dependency changes, recheck its exact blob and any affected observations before promoting a conclusion. Retain disagreements and negative controls at their original locators.

Before adding a fact, query its stable ID, affected file, prior issue, negative controls, fixture and observed revision. Update its existing owner or record why the new ID represents a different observation. Register new evidence and retain bytes and digest. Regenerate derived views and run current validation and the conservation audit before advancing the queue. Store immutable run snapshots under the existing evidence folders with their original context.

```sh
python3 -B laboratory/agent-native/query.py current navigate recovery
python3 -B laboratory/agent-native/query.py current validate
python3 -B laboratory/agent-native/query.py campaign2 check --full --legacy
```

## Measured scope and remaining work

| Measure | Incoming .19 delivery | Isolated .20 runtime |
| --- | ---: | ---: |
| Tracked paths | 3,802 | 3,803 |
| Authored review candidates | 1,745 | 1,745 |
| Distinct candidate blobs | 1,704 | 1,704 |
| Authored candidate lines | 562,995 | 562,995 |
| Current direct spans | 133 | 133 |
| Directly reviewed lines | 4,975 | 4,975 |
| Paths with direct review | 33 | 33 |
| Whole-file direct review | 21 | 21 |
| Structural candidate units | 47,337 | 47,337 |
| Runtime/build paths with direct review | 32 of 290 | 32 of 290 |
| Unreviewed runtime/build paths | 258 | 258 |

Campaign VI's 3,796-path denominator used its audited knowledge revision before the final six handoff artifacts. The exact incoming delivery has 3,802 paths. The 149 semantic records include 133 applicable exact spans and 16 historical blob variants. Six spans needed identity revalidation on the five changed files. Their stable IDs and prior blob provenance were retained. There are zero new behavior review spans in these counts. The 140 distinct typed tuples retained from the VI batch and 20,013 original receiver sites have different scopes. [Incoming review inventory](evidence/campaign-vii/review-incoming.json.gz) · [.20 runtime review inventory](evidence/campaign-vii/review-runtime.json.gz) · [Semantic ledger](campaign5/semantic-review.json)

Script_belongs_here retains 24 capabilities, 7 with scoped controlled evidence, 16 unverified and one blocked. The two archived sweeps each cover the same 39 instruments and 103 observations. VII reuses one bounded appearance/Local scenario and the exact package comparator. The visual discovery view keeps the 11 inherited group candidates and four scoped journey records. Physical desktop action, real native file effects, accessibility conformance and live-provider proof remain open. [Scripts (Full-Coverage)](CURRENT-VERSION.md#scripts-full-coverage) · [PyAutoGUI](CURRENT-VERSION.md#pyautogui) · [Snowball ledger](CURRENT-VERSION.md#snowball-ledger)

### Historical continuity

| Campaign 001 task IDs | Current route |
| --- | --- |
| N07, ANC-CORE-02 | VII-NEXT-01 for extension availability, worker and panel. Native first-save and update evidence retain separate prerequisites. |
| UI-TRANS-01, SS-SHORTCUT-01, ANC-LEGACY-01 | PyAutoGUI remainder and VII-NEXT-03. Preserve the historical DOM, initial locator and physical shortcut red cells. |
| A06, D09, ANC-API-02 | VII-NEXT-03 and the scoped [operation reference](REFERENCE.md). Keep layout/resource, policy and per-method evidence distinct. |
| ANC-STI-02 | The scripted retrieval record below. An independent agent trial remains open. |
| ANC-LIVE-01, ANC-RRI-02, RD-01 | Historical blocked or deferred evidence. No live qualification or scope change. |

Continue to track the prior 13 legacy failures, two archival red cells, 201 pending issue sources and existing risks for [Manifest Undo, Google lifetime and Cloudflare root](../../bugs-and-issues/README.md). The next authorized campaign should begin with the existing drivers and proven state/output oracles, deepen the first source-to-outcome slice, and use the resulting evidence to choose the next cross-domain acquisition. [Current continuation](CURRENT-VERSION.md#current-continuation) · [Deferred repair dossiers](evidence/campaign-v/REPAIR-DOSSIERS.md)

## Reproduction and evidence

- [Frozen 3,802-path manifest](evidence/campaign-vii/incoming-manifest.json.gz) and [conservation audit](evidence/campaign-vii/conservation.json) retain Git identities, record inventory and explicit triage. Four archive containers are opaque at this inventory depth. Two are deliberately invalid fixture ZIPs and two stress exports exceed the 48 MiB expansion bound. Their original bytes, compressed checksums and locators are preserved.
- [238 exact historical locators](evidence/campaign-vii/historical-locators.json.gz) were checked from the incoming Markdown corpus. The initially missing cited commits were fetched by SHA. The manifest records which documents referenced each object.
- [Package receipt](evidence/campaign-vii/package.json), [parity](evidence/campaign-vii/protected-parity.json), [runtime gates](evidence/campaign-vii/runtime-gates.json) and [research gates](evidence/campaign-vii/research-gates.json) support local identity qualification. Linux .20 package preflight passed. Windows package and browser acceptance remain open. [Package preflight](evidence/campaign-vii/package-collector.json)
- [Comparable scripted retrieval](evidence/campaign-vii/navigation.json) and [Base v4 accounting](evidence/campaign-vii/base-v4-delta.json.gz) preserve the discovery costs and accounting limits. File-only and local scripted routes use the same eight questions. No independent agent or user trial was conducted.

Run these checks from a Git checkout with the pinned objects and locked dependencies available.

```sh
python3 -B laboratory/agent-native/query.py current reference-render
python3 -B laboratory/agent-native/query.py current validate
python3 -B laboratory/agent-native/query.py current rebuild --check
python3 -B laboratory/agent-native/query.py campaign2 check --full --legacy
python3 -B laboratory/agent-native/campaign7/conservation.py check --revision HEAD
```

### Retrieval comparison

| Route | Incoming .19 | Campaign VII |
| --- | --- | --- |
| Local commands and correct answers | 3 commands, 7 of 8 | 1 command, 8 of 8 |
| Local reply bytes and wall time | 51,628 bytes, 1.667 s | 62,918 bytes, 0.595 s |
| File-only documents, bytes and accuracy | 3 files, 252,585 bytes, 7 of 8 | 1 file, 41,905 bytes, 8 of 8 |

Both incoming walks reached the appearance issue and its evidence. They could not retrieve an exact current task ID for the late-write case. The retained comparisons are scripted, and the wall times reflect one measured run. All three held-out current checks passed, covering reverse journey lookup by source and correct rejection of an unknown term and wrong runtime. [Navigation receipt](evidence/campaign-vii/navigation.json)

### Rebuild the qualified package

From a clean detached checkout of `d0d2d3857811c4080af9c0c6f21cb447fb988f9c`, run `npm ci` and `npm run build:extension`. The output directory is `dist/click2cloud`. From a checkout with the Campaign VII research tools and receipts available, `current verify --runtime PATH` compares the exact unpacked members. The pinned receipt records extension ID, source digest, Worker digest, API and protocol. The qualified test checkout only adds generated workings and reliability metadata.

For a bounded change lookup, use `python3 -B laboratory/agent-native/query.py current changes --snapshot delivery --summary --limit 1`. The same first path was returned in 1,046 bytes instead of 138,906 bytes in the paired check. Full commit and diff statistics remain available through the original command and exact Base v4 snapshots.
