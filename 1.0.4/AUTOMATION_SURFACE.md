# Automation surface and verification

ReDown 1.0.4 uses the existing engine registry, typed client and grants. `npm run check:api-docs` verifies 81 methods and three registered Shelf shortcuts. The package keeps the extension ID, manifest permissions, OAuth permission set, command IDs and bindings. The release adds no programmatic permission, provider or service.

| Task | Existing supported action and result |
| --- | --- |
| Gallery or History loader | Invoke `getGalleryLoadingVisual` with `context`, then `setGalleryLoadingVisual` with the returned `expectedRevision` and selected `mode`. Pass validated media or `removeMedia` only through the existing request. Read with `includeMedia: true` for exact selected bytes. The Shelf's explicit Save uses the same operation and readback. Same-record stale revisions are rejected by CURRENT |
| Reveal, Cloudy and animation feedback | In a controlled Shelf, use the Loading Visuals and Visual Feedback controls and their Save buttons. The draft displays locally. Read rendered Settings state after reopen and inspect the real animation in a decoded preview. These are browser-owned preferences with local writers and no authorized external write API |
| Screenshot assignments | Use the existing Screenshots selector, folder Save and cards. Internal Shelf requests are `read`, `destinations`, `suggest-default`, `select-default`, `save`, `toggle`, `delete`, `dedup`, `diagnostics` and the existing retry or reconciliation methods. Use the signed-in Shelf or the scoped Screenshot Manifest methods for authorized changes. Import still needs its confirmation |
| Screenshot gesture and delivery | Configure through `chrome://extensions/shortcuts` and send the real active-tab shortcut from Chrome. Chrome provides the tab grant, window and capture. A scripted UI test can dispatch that input in an appropriate installed browser. The internal test fixture uses the production dispatcher with synthetic Chrome boundaries. Use History output receipts and actual provider readback, or Downloads for Local |
| History search | Open History and fill Find saved files. Observe matching list and page count, then clear the field. The existing History store scans retained entries using the displayed filename and Host and Source URL hostnames. No raw storage write is needed |
| Provider status and live saves | The existing provider connect, logout, native right-click, setup consent and verification routes require the appropriate grant and user gesture. Worker readiness and the native menu ACK remain independent of the two decorative setup notices. Confirm a new file and receipt before attributing success |
| Presentation only | Replay existing visual preview buttons or observe actual Shelf frames. Inspect DOM geometry, computed color, pixel glyphs and animation timings. Existing notifications and accessibility controls provide the observable result |

## Run and replay

```sh
npm ci
npm run build:extension
npm run test:journeys:1.0.4
npm run test:journeys:1.0.4 -- --case=screenshot --repeat=2
npm run test:journeys:1.0.4 -- --case=first-paint
npm run test:focused
npm test
npm run check:api-docs
```

The one-command runner uses the fixed `redown-1.0.4-fixtures-v1` suite and writes a JSON report, per-case logs and screenshots under `work/1.0.4-qualification` by default. Set `C2C_QUALIFICATION_EVIDENCE` to use a different directory. Set `C2C_CHROME_EXECUTABLE` to a compatible Chromium binary. Repetition is bounded at 10. Synthetic bytes and fixture choices are repeatable. Operation IDs and wall-clock durations vary. The existing screenshot suite includes 10, 50 and 100 admission bursts. Check each individual verdict when the runner returns a failure.

Installed Chrome, Windows native gestures, provider authorization and independently confirmed live deliveries each require their own acceptance evidence. Consult the provider matrix and owner steps in [qualification.json](qualification.json) and [CHANGE_REPORT.md](CHANGE_REPORT.md). Recorded outcomes, repeated commands and gaps are in [journey-results.json](journey-results.json) and [automation-surface.json](automation-surface.json).
