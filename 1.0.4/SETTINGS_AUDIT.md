# Settings audit

122 editable preference rows. Repeated provider fields are listed individually. A rule editor field can repeat per rule, and the recovery controls repeat per discovered bucket.

PASS means the cited fixture verified the applicable behavior. PARTIAL includes source tracing with incomplete per-control execution, persistence or platform evidence. BLOCKED identifies a specific platform constraint. The animation controls were inventoried before editing. No independent History, Queue, recovery, diagnostics, favorite or shortcut writer required alteration.

| Verdict | Baseline | Candidate |
| --- | ---: | ---: |
| PASS | 6 | 12 |
| FAIL | 3 | 0 |
| PARTIAL | 111 | 108 |
| BLOCKED | 2 | 2 |
| NOT TESTED | 0 | 0 |

The animation Save controls group fields by the existing owner. Only the committed record reaches Gallery, History and live notification consumers. A write error preserves draft selections for retry, and a section reopen reads durable preferences. The existing immediate Theme, Color mode, Onyx Finish, palette and Busy Cursor owners remain in place. These appearance controls are independent of animation settings.

| Preference | Input → canonical owner → consumer | Sample | Baseline → candidate |
| --- | --- | --- | --- |
| Theme | app.mjs #appearance change → AestheticHost.apply and local aestheticPreferenceV1 → Shelf CSS and title/nav geometry | Onyx → Minimal | PASS → PASS |
| Onyx finish | app.mjs #onyx-finish change → AestheticHost.applyOnyxFinish and local aestheticPreferenceV1 → Onyx CSS, initial visual hint | Onyx, Platinum, Gunmetal, Obsidian, Azure | PARTIAL → PASS |
| Nostalgia Style | app.mjs conditional appearance change → AestheticHost.applyNostalgiaStyle or applyPalette, local aesthetic records → Aesthetic package and palette CSS | Nostalgia package or Minimal palette | PARTIAL → PARTIAL |
| Color and Typography palette | app.mjs conditional appearance change → AestheticHost.applyNostalgiaStyle or applyPalette, local aesthetic records → Aesthetic package and palette CSS | Nostalgia package or Minimal palette | PARTIAL → PARTIAL |
| Color mode | app.mjs #setting-theme change, separate toolbar toggle → CURRENT setTheme and configuration readback → Root data-theme and CSS | Dark and Light | PASS → PASS |
| Busy Cursor Style | app.mjs #busy-cursor-style change → AestheticHost.applyBusyCursor and aestheticBusyCursorV1 → Explorer busy cursor | System or packaged cursor | PARTIAL → PARTIAL |
| Provider card success pulse | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Energy projectile | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Rapid-click escalation | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Toolbar transmission | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Show success notifications | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Show while Shelf is open | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Success position | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Success size | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Projectile speed | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Projectile colors | visual-feedback-settings.mjs change → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Provider feedback, save notice, click projectile or toolbar as applicable | Toggle, bottom-right/center, standard, fast or theme | PARTIAL → PARTIAL |
| Classic R / Cloud Celebration style | visual-feedback-settings.mjs radio or select → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Live and preview Success variants | classic / false | PASS → PASS |
| Dismiss on hover | visual-feedback-settings.mjs radio or select → Save → aestheticVisualFeedbackV1 via createVisualFeedbackPreference → Live and preview Success variants | classic / false | PASS → PASS |
| Gallery loading mode | app.mjs #loading-visual-mode change → Save → CURRENT set/getGalleryLoadingVisual → Explorer preview | Cloudy ↔ Plain | PARTIAL → PASS |
| Gallery custom media | app.mjs #loading-visual-file / remove → Save → CURRENT set/getGalleryLoadingVisual → Gallery loading artwork | Select PNG, choose media, then remove | PARTIAL → PARTIAL |
| History loading mode | app.mjs #history-loading-visual-mode change → Save → CURRENT set/getGalleryLoadingVisual → History preview | Cloudy ↔ Plain | PARTIAL → PARTIAL |
| History custom media | app.mjs #history-loading-visual-file / remove → Save → CURRENT set/getGalleryLoadingVisual → History loading artwork | Select PNG, choose media, then remove | PARTIAL → PARTIAL |
| Cloudy appearance | loading-preview-settings.mjs select or checkbox → Save → redownLoadingPresentationV1 → Settings and committed Gallery/History renderer | LCD Gray and full | PASS → PASS |
| Full Cloudy animation | loading-preview-settings.mjs select or checkbox → Save → redownLoadingPresentationV1 → Settings and committed Gallery/History renderer | LCD Gray and full | PASS → PASS |
| Image reveal style | loading-preview-settings.mjs change → Save → redownLoadingPresentationV1 → Post-decode revealImage in Settings, Explorer and History | Fade → unsaved Instant | FAIL → PASS |
| Retro Reveal speed | loading-preview-settings.mjs range input → Save → redownLoadingPresentationV1 speeds.retro → Retro pixel strips after decode | 0.25×, 1×, 2× | FAIL → PASS |
| Fade Reveal speed | loading-preview-settings.mjs range input → Save → redownLoadingPresentationV1 speeds.fade → Fade Web Animation after decode | 0.25×, 1×, 2× | PARTIAL → PASS |
| Navigation placement and order · Files | navigation.mjs select / earlier / later → navigation placement local preference → Header and More menu | Main, More, Gone when offered | PARTIAL → PARTIAL |
| Navigation placement and order · Providers | navigation.mjs select / earlier / later → navigation placement local preference → Header and More menu | Main, More, Gone when offered | PARTIAL → PARTIAL |
| Navigation placement and order · Queue | navigation.mjs select / earlier / later → navigation placement local preference → Header and More menu | Main, More, Gone when offered | PARTIAL → PARTIAL |
| Navigation placement and order · History | navigation.mjs select / earlier / later → navigation placement local preference → Header and More menu | Main, More, Gone when offered | PARTIAL → PARTIAL |
| Navigation placement and order · Screenshots | navigation.mjs select / earlier / later → navigation placement local preference → Header and More menu | Main, More, Gone when offered | PARTIAL → PARTIAL |
| Navigation placement and order · Downloads | navigation.mjs select / earlier / later → navigation placement local preference → Header and More menu | Main, More, Gone when offered | PARTIAL → PARTIAL |
| Navigation placement and order · Settings | navigation.mjs select / earlier / later → navigation placement local preference → Header and More menu | Main, More, Gone when offered | PARTIAL → PARTIAL |
| Right-click visibility · Google Drive | app.mjs data-provider-visible change → CURRENT setProviderMenuVisibility → Existing Chrome native menu compiler | Visible / hidden | PARTIAL → PARTIAL |
| Favorite · Google Drive | app.mjs data-favorite change → CURRENT setFavorite → Saved favorite markers | Checked / unchecked | PARTIAL → PARTIAL |
| Right-click placement · Google Drive | basic-provider-cards.mjs placement change → Existing Basic menu preferences and provider bindings → Basic Chrome menu projection | Direct / submenu | PARTIAL → PARTIAL |
| Right-click visibility · Dropbox | app.mjs data-provider-visible change → CURRENT setProviderMenuVisibility → Existing Chrome native menu compiler | Visible / hidden | PARTIAL → PARTIAL |
| Favorite · Dropbox | app.mjs data-favorite change → CURRENT setFavorite → Saved favorite markers | Checked / unchecked | PARTIAL → PARTIAL |
| Right-click placement · Dropbox | basic-provider-cards.mjs placement change → Existing Basic menu preferences and provider bindings → Basic Chrome menu projection | Direct / submenu | PARTIAL → PARTIAL |
| Right-click visibility · OneDrive | app.mjs data-provider-visible change → CURRENT setProviderMenuVisibility → Existing Chrome native menu compiler | Visible / hidden | PARTIAL → PARTIAL |
| Favorite · OneDrive | app.mjs data-favorite change → CURRENT setFavorite → Saved favorite markers | Checked / unchecked | PARTIAL → PARTIAL |
| Right-click placement · OneDrive | basic-provider-cards.mjs placement change → Existing Basic menu preferences and provider bindings → Basic Chrome menu projection | Direct / submenu | PARTIAL → PARTIAL |
| Right-click visibility · Cloudflare R2 | app.mjs data-provider-visible change → CURRENT setProviderMenuVisibility → Existing Chrome native menu compiler | Visible / hidden | PARTIAL → PARTIAL |
| Favorite · Cloudflare R2 | app.mjs data-favorite change → CURRENT setFavorite → Saved favorite markers | Checked / unchecked | PARTIAL → PARTIAL |
| Screenshot Default destination | screenshot-page.mjs data-default-target change → screenshot select-default/read → Screenshot capture admission | Automatic → Local | FAIL → PASS |
| Screenshot Cloudflare folder | screenshot-page.mjs picker and Save default folder → screenshot select-default/read → Cloudflare direct screenshot target | Alternate bucket / nested prefix | PARTIAL → PARTIAL |
| Screenshot rule name | screenshot-page.mjs editor and actions → screenshot save/toggle/read → Rule admission, card display and filtering | Exact site, active on first shortcut | PARTIAL → PARTIAL |
| Screenshot website scope | screenshot-page.mjs editor and actions → screenshot save/toggle/read → Rule admission, card display and filtering | Exact site, active on first shortcut | PARTIAL → PARTIAL |
| Screenshot website value | screenshot-page.mjs editor and actions → screenshot save/toggle/read → Rule admission, card display and filtering | Exact site, active on first shortcut | PARTIAL → PARTIAL |
| Screenshot rule shortcut | screenshot-page.mjs editor and actions → screenshot save/toggle/read → Rule admission, card display and filtering | Exact site, active on first shortcut | PARTIAL → PARTIAL |
| Screenshot rule provider/account/location | screenshot-page.mjs editor and actions → screenshot save/toggle/read → Rule admission, card display and filtering | Exact site, active on first shortcut | PARTIAL → PARTIAL |
| Screenshot rule Cloudflare folder | screenshot-page.mjs editor and actions → screenshot save/toggle/read → Rule admission, card display and filtering | Exact site, active on first shortcut | PARTIAL → PARTIAL |
| Screenshot rule Active/Inactive | screenshot-page.mjs editor and actions → screenshot save/toggle/read → Rule admission, card display and filtering | Exact site, active on first shortcut | PARTIAL → PARTIAL |
| Screenshot dedup | screenshot-page.mjs change → screenshot dedup/diagnostics/read → Dedup claims or capture trace | On/off | PARTIAL → PARTIAL |
| Screenshot opt-in diagnostics | screenshot-page.mjs change → screenshot dedup/diagnostics/read → Dedup claims or capture trace | On/off | PARTIAL → PARTIAL |
| Chrome-wide shortcut bindings | Open Chrome shortcut settings → Chrome commands and chrome://extensions/shortcuts → Native screenshot commands and Shelf | Alt+Q and Ctrl+Shift+Y | BLOCKED → BLOCKED |
| Explorer configurable shortcut bindings | shortcut-settings.mjs capture/Save or change → get/setShortcutBinding or existing local divider preference → Explorer keyboard dispatcher or layout | A supported key or split cycle | PARTIAL → PARTIAL |
| Divider Cycle | shortcut-settings.mjs capture/Save or change → get/setShortcutBinding or existing local divider preference → Explorer keyboard dispatcher or layout | A supported key or split cycle | PARTIAL → PARTIAL |
| History automatic cleanup | queue-settings.mjs change/Apply with confirmation → Queue History preference and archive policy → Retention and existing cleanup alarm | Hide / capped | PARTIAL → PARTIAL |
| History storage limit | queue-settings.mjs change/Apply with confirmation → Queue History preference and archive policy → Retention and existing cleanup alarm | Hide / capped | PARTIAL → PARTIAL |
| Maximum retained History records | queue-settings.mjs change/Apply with confirmation → Queue History preference and archive policy → Retention and existing cleanup alarm | Hide / capped | PARTIAL → PARTIAL |
| History card layout | queue-settings.mjs change → Existing History display preferences via queue service → History cards, grouping, pagination, ZIP defaults | Compact, Daily, first page, expanded or America/Chicago | PARTIAL → PARTIAL |
| History display range | queue-settings.mjs change → Existing History display preferences via queue service → History cards, grouping, pagination, ZIP defaults | Compact, Daily, first page, expanded or America/Chicago | PARTIAL → PARTIAL |
| Cloudflare image auto-expansion | queue-settings.mjs change → Existing History display preferences via queue service → History cards, grouping, pagination, ZIP defaults | Compact, Daily, first page, expanded or America/Chicago | PARTIAL → PARTIAL |
| Basic image auto-expansion | queue-settings.mjs change → Existing History display preferences via queue service → History cards, grouping, pagination, ZIP defaults | Compact, Daily, first page, expanded or America/Chicago | PARTIAL → PARTIAL |
| Default Host URL | queue-settings.mjs change → Existing History display preferences via queue service → History cards, grouping, pagination, ZIP defaults | Compact, Daily, first page, expanded or America/Chicago | PARTIAL → PARTIAL |
| Default Source URL | queue-settings.mjs change → Existing History display preferences via queue service → History cards, grouping, pagination, ZIP defaults | Compact, Daily, first page, expanded or America/Chicago | PARTIAL → PARTIAL |
| Display/export timezone | queue-settings.mjs change → Existing History display preferences via queue service → History cards, grouping, pagination, ZIP defaults | Compact, Daily, first page, expanded or America/Chicago | PARTIAL → PARTIAL |
| Show uploads in History | history-v2-preferences.mjs onChange → Existing upload visibility or History V2 metadata local preference → Client archive/readable metadata filtering | Off / On | PARTIAL → PARTIAL |
| Hide N/A fields | history-v2-preferences.mjs onChange → Existing upload visibility or History V2 metadata local preference → Client archive/readable metadata filtering | Off / On | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Original filename | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Requested | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Completed | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · File type | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Bytes | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Proof | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Provider object | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Save method | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Host page | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Original URL | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · Public URLs | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Cloudflare R2 metadata · File metadata | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Google Drive metadata · Requested | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Google Drive metadata · Completed | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Google Drive metadata · File type | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Google Drive metadata · Bytes | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Google Drive metadata · Proof | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Google Drive metadata · Provider object | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Dropbox metadata · Requested | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Dropbox metadata · Completed | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Dropbox metadata · File type | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Dropbox metadata · Bytes | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Dropbox metadata · Proof | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History Dropbox metadata · Provider object | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History OneDrive metadata · Requested | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History OneDrive metadata · Completed | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History OneDrive metadata · File type | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History OneDrive metadata · Bytes | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History OneDrive metadata · Proof | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| History OneDrive metadata · Provider object | history-v2-preferences.mjs Advanced checkbox → historyV2MetadataVisibilityV1 via createLocalPreference → History metadata visibility predicate | Unchecked | PARTIAL → PARTIAL |
| Automatic Queue cleanup | queue-settings.mjs change → Queue History store setQueuePolicy and Chrome alarms → Queue cleanup alarms and record selection | custom 20 min / keep errors | PARTIAL → PARTIAL |
| Queue custom retention minutes | queue-settings.mjs change → Queue History store setQueuePolicy and Chrome alarms → Queue cleanup alarms and record selection | custom 20 min / keep errors | PARTIAL → PARTIAL |
| Never automatically remove errors | queue-settings.mjs change → Queue History store setQueuePolicy and Chrome alarms → Queue cleanup alarms and record selection | custom 20 min / keep errors | PARTIAL → PARTIAL |
| Error retention minutes | queue-settings.mjs change → Queue History store setQueuePolicy and Chrome alarms → Queue cleanup alarms and record selection | custom 20 min / keep errors | PARTIAL → PARTIAL |
| Recovery cadence | app.mjs change → CURRENT updateRecoveryPolicy → Recovery schedule and walker | Daily, enabled and depth 10 | PARTIAL → PARTIAL |
| Simple Recovery | app.mjs change → CURRENT updateRecoveryPolicy → Recovery schedule and walker | Daily, enabled and depth 10 | PARTIAL → PARTIAL |
| Narrow Recovery | app.mjs change → CURRENT updateRecoveryPolicy → Recovery schedule and walker | Daily, enabled and depth 10 | PARTIAL → PARTIAL |
| Bucket Recovery Crawl enable | app.mjs change → CURRENT updateRecoveryPolicy → Recovery schedule and walker | Daily, enabled and depth 10 | PARTIAL → PARTIAL |
| Bucket Recovery Crawl depth | app.mjs change → CURRENT updateRecoveryPolicy → Recovery schedule and walker | Daily, enabled and depth 10 | PARTIAL → PARTIAL |
| Windows Backup Location | app.mjs #backup-location change → CURRENT updateRecoveryPolicy → Native companion known-folder backup | Documents | BLOCKED → BLOCKED |
| Confirm before deleting cloud files | app.mjs #confirm-explorer-delete change → Explorer delete local preference → Explorer destructive action confirmation | Enabled | PARTIAL → PARTIAL |
| Debug Mode | app.mjs #debug-mode change → debugPreference.set and UI projection → Debug viewer and forensic stop dispatch | Off | PARTIAL → PARTIAL |
| Basic rolling capacity | recorder-panel.mjs Save rolling capacity → recorder capacity/status → Basic diagnostics retention | 4000 | PARTIAL → PARTIAL |
| Debug automatic upload receipts | app.mjs #automatic-upload-receipts change → Debug-gated upload receipt preference → Automatic diagnostic upload receipt download | Off | PARTIAL → PARTIAL |
| Upload receipts for files | upload-receipt-settings.mjs change → Upload receipt policy local preference → Explorer upload receipt projection | Files, 1048576 bytes or 50 files | PARTIAL → PARTIAL |
| Upload receipts for folders | upload-receipt-settings.mjs change → Upload receipt policy local preference → Explorer upload receipt projection | Files, 1048576 bytes or 50 files | PARTIAL → PARTIAL |
| Large uploads only | upload-receipt-settings.mjs change → Upload receipt policy local preference → Explorer upload receipt projection | Files, 1048576 bytes or 50 files | PARTIAL → PARTIAL |
| Use size threshold | upload-receipt-settings.mjs change → Upload receipt policy local preference → Explorer upload receipt projection | Files, 1048576 bytes or 50 files | PARTIAL → PARTIAL |
| Size threshold bytes | upload-receipt-settings.mjs change → Upload receipt policy local preference → Explorer upload receipt projection | Files, 1048576 bytes or 50 files | PARTIAL → PARTIAL |
| Use file-count threshold | upload-receipt-settings.mjs change → Upload receipt policy local preference → Explorer upload receipt projection | Files, 1048576 bytes or 50 files | PARTIAL → PARTIAL |
| File-count threshold | upload-receipt-settings.mjs change → Upload receipt policy local preference → Explorer upload receipt projection | Files, 1048576 bytes or 50 files | PARTIAL → PARTIAL |

## Session inputs and actions

- Notification sample and Replay/Stop, preview Gallery/History context and Embedded/Floating surface.
- Chrome shortcut page, shortcut reset, navigation reset/order actions, save readers and provider connect/refresh/go-to/logout.
- History export range, start/end, format, omit provenance, include screenshots, export/cancel, restore defaults, cap review and Clear confirmation.
- Screenshot and menu manifest local file, mapping, policy, approved replacements, preference inclusion, prepare, confirm, export, discard, resume and undo.
- External backup folder chooser, backup now, restore review, whole-cloud account selection and Enable/Stop/Inspect.
- Recorder rich limit/unlimited (Start parameters), diagnostic snapshot scope/archive, raw export consent, and run/export/cancel controls.
- Python Lab account/bucket/destination/prefix, mode, runtime, read/upload/request/operation/traffic/disk/cost ceilings and explicit run approval. They are run parameters.
- Programmatic capability inspection, connection/authorization actions, account-ID Copy and support diagnostics.

## Read-only

- Version and release stage.
- Chrome assigned/fixed key display.
- Palette sample, local media name, duration label and preview status.
- Account IDs, OAuth redirect, backup availability, diagnostic results and capability output.

## Conditional and independent sections

- Theme-dependent palette, Nostalgia Style and Onyx Finish. Provider-specific fields and discovered bucket crawl rows.
- Details/Debug sections, History advanced provider metadata, capped retention and custom export when enabled.
- Windows backup preference unavailable without native companion. On configuration failure, the independent navigation, Queue, History V2 and Lab sections still mount.

Per-control validation, observed evidence, limitations and Save rationale are in [settings-inventory.json](settings-inventory.json).
