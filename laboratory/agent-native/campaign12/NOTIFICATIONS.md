# Mini notifications

Generated from [the runtime decision table](../../../redown-mini/src/notifications.mjs) by [this renderer](notifications.mjs).

34 unique notifications and 35 ordered rules, including silent ELSE. The first matching row wins. All conditions in a row must hold.

The [worker](../../../redown-mini/src/worker.mjs) maps durable [journal transitions](../../../redown-mini/src/operations.mjs) to save events. Uncertain output takes precedence over pending. The [Shelf](../../../redown-mini/src/shelf.mjs) reports user actions. Reads, passive restoration, loading, field updates, and shortcut navigation are silent. The Shelf displays one fixed popup above the bottom edge. Dismiss with × or Escape. Expiry is in milliseconds. A newer gesture replaces the current popup and cancels its timer. Earlier gestures and identical active results for one operation are suppressed. Same-time transitions use arrival order.

With the Shelf closed, a save still updates History and the action badge. Success shows OK, information shows …, warning shows ? and error shows !. The title carries the same message until expiry. A refusal before journal admission has only the badge and the session counter. On reopening, inspect Providers for connection or folder state and History for durable results. Stored counts can change after the service worker restarts. No system notification permission is used.

[Decision and timer cases](notifications.test.mjs) · [Closed Shelf and upload cases](journey.test.mjs) · [Actual DOM and layout](shelf.mjs)

| Order | Condition | THEN | Exact message | Severity | ms | Emitter |
|---|---|---|---|---|---:|---|
| 1 | IF type = admission AND code = SAVE_QUEUE_FULL or JOURNAL_CAPACITY | busy | Save queue full. Wait for pending saves and try again. | warning | 6500 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 2 | ELSE IF type = admission | declined | Could not record the save. Check extension storage and History. | error | 8000 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 3 | ELSE IF type = save AND code = SCREENSHOT_DESTINATION_DISABLED | empty | Choose a destination in Screenshots first. | warning | 6500 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 4 | ELSE IF type = save AND code = SCREENSHOT_NO_MATCHING_RULES | no-rule | No screenshot rule matches this page and shortcut. | info | 4000 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 5 | ELSE IF type = save AND code = SCREENSHOT_CAPTURE_BUSY | pacing | Capture busy. Try the shortcut again in a moment. | warning | 6500 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 6 | ELSE IF type = save AND state = uncertain | uncertain | Save unconfirmed. Check History before retrying. | warning | 6500 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 7 | ELSE IF type = save AND state = pending | pending | Saving… Check History for the result. | info | 4000 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 8 | ELSE IF type = save AND state = partial | partial | Only some destinations saved. Check History. | warning | 6500 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 9 | ELSE IF type = save AND kind = screenshot AND state = complete | captured | Screenshot saved. | success | 3000 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 10 | ELSE IF type = save AND kind = native AND state = complete | saved | File saved. | success | 3000 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 11 | ELSE IF type = save AND kind = screenshot AND state = failed or rejected | capture-failed | Screenshot failed. See History for details. | error | 8000 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 12 | ELSE IF type = save AND kind = native AND state = failed or rejected | save-failed | File not saved. Check History for details. | error | 8000 | [worker.mjs](../../../redown-mini/src/worker.mjs) |
| 13 | ELSE IF type = google.connect AND folderError = true | login-folder | Drive connected. Retry folder setup in Providers. | warning | 6500 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 14 | ELSE IF folderError = true | folder-failed | Drive folder unavailable. Retry in Providers. | warning | 6500 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 15 | ELSE IF menuReady = false | menu-pending | Setting saved. Refresh History to retry the Chrome menu. | warning | 6500 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 16 | ELSE IF type = google.connect | login | Google Drive connected. | success | 3000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 17 | ELSE IF type = google.disconnect | logout | Google Drive disconnected. | info | 4000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 18 | ELSE IF type = google.folder | folder | Drive folder ready. | success | 3000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 19 | ELSE IF type = destinations.set | choice | Destination updated. | success | 3000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 20 | ELSE IF type = screenshot.rules | routing | Screenshot routing updated. | success | 3000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 21 | ELSE IF type = debug.set | debug | Debug preference saved. | success | 3000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 22 | ELSE IF type = manifest.preview | preview | Preview loaded. Review it before applying. | info | 4000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 23 | ELSE IF type = manifest.apply AND unchanged = true | unchanged | Manifest already active. | info | 4000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 24 | ELSE IF type = manifest.apply | applied | Manifest applied. | success | 3000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 25 | ELSE IF type = manifest.undo | undo | Previous configuration restored. | success | 3000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 26 | ELSE IF type = manifest.discard | discard | Preview discarded. | info | 4000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 27 | ELSE IF type = manifest.export AND omitted = true | omitted | Export omits unbound Drive choices. Connect and export again to include them. | warning | 6500 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 28 | ELSE IF type = manifest.export | export | Manifest download requested. | info | 4000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 29 | ELSE IF type = error AND action = google.connect | sign-in-failed | Could not connect. Check the Drive status in Providers. | error | 8000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 30 | ELSE IF type = error AND action = google.folder | folder-retry | Folder setup failed. See Providers for details. | error | 8000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 31 | ELSE IF type = error AND code = CONFIG_REVISION_CHANGED or PREVIEW_UNAVAILABLE | stale | Settings changed or the preview expired. Load the file again. | warning | 6500 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 32 | ELSE IF type = error AND code = PREVIEW_ALREADY_STAGED | draft | Apply or discard the pending preview first. | warning | 6500 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 33 | ELSE IF type = error AND action = manifest.preview | invalid | Cannot preview this file. Check its JSON and manifest format. | error | 8000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 34 | ELSE IF type = error | error | Could not finish this action. Try again. | error | 8000 | [shelf.mjs](../../../redown-mini/src/shelf.mjs) |
| 35 | ELSE | suppress | — | — | 0 | [notifications.mjs](../../../redown-mini/src/notifications.mjs) |
