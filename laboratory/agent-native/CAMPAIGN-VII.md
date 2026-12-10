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
