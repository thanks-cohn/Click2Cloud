# Settings audit

The inventory has **118 control rows**. Per-bucket controls, managed shortcut slots and per-style speeds use the grouping described in the JSON. Conditional History metadata choices are counted separately. The counts measure verification of Settings and their consumers.

| Evidence | Baseline | Candidate |
| --- | ---: | ---: |
| PASS | 0 | 4 |
| FAIL | 2 | 0 |
| PARTIAL | 43 | 42 |
| BLOCKED | 0 | 8 |
| NOT TESTED | 73 | 64 |

The earlier reveal event replayed the current loader job or did nothing from idle. The candidate previews the selected draft transition and speed on a visible sample, then uses the saved settings for real decoded images. Floating previews use a viewport-relative, non-interactive wrapper. Settings navigation offers Save, discard or cancel when a supported Save group is dirty. History cleanup and the Queue schedule can have a durable preference with a failed alarm update. Their controls report that partial result and allow retry.

| Section | Control | Canonical owner | Runtime consumer | Commit | Before | After | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Aesthetic | Theme | aestheticPreferenceV1 via aesthetic host | Shelf stylesheet and first-paint cache | Save appearance | PARTIAL | PASS | Packaged Onyx Settings theme/finish reopening |
| Aesthetic | Onyx Finish | aestheticPreferenceV1 via aesthetic host | Shelf stylesheet and first-paint cache | Save appearance | PARTIAL | PASS | Packaged Onyx Settings theme/finish reopening |
| Aesthetic | Nostalgia Style | aestheticPreferenceV1 via aesthetic host | Variant CSS | Save appearance | NOT TESTED | NOT TESTED | Source trace |
| Aesthetic | Color and Typography palette | aestheticPalettePreferenceV1 | Minimal/Frames color and typography tokens | Save palette | NOT TESTED | NOT TESTED | Source trace |
| Aesthetic | Color mode | commitConfigChange(setTheme) | Shelf dark/light styling and startup hint | Save color mode | PARTIAL | PARTIAL | Packaged light/dark layouts and startup; dedicated conflict matrix pending |
| Aesthetic | Busy Cursor Style | aestheticBusyCursorV1 | Shelf cursor theme | Save cursor | NOT TESTED | NOT TESTED | Source trace |
| Visual Feedback | Provider card success pulse | aestheticVisualFeedbackV1 | Remotes pulse and transfer visuals | Visual Feedback Save | NOT TESTED | NOT TESTED | Source trace |
| Visual Feedback | Energy projectile | aestheticVisualFeedbackV1 | Remotes pulse and transfer visuals | Visual Feedback Save | NOT TESTED | NOT TESTED | Source trace |
| Visual Feedback | Rapid-click escalation | aestheticVisualFeedbackV1 | Remotes pulse and transfer visuals | Visual Feedback Save | NOT TESTED | NOT TESTED | Source trace |
| Visual Feedback | Toolbar transmission | aestheticVisualFeedbackV1 | Remotes pulse and transfer visuals | Visual Feedback Save | NOT TESTED | NOT TESTED | Source trace |
| Visual Feedback | Show success notifications | aestheticVisualFeedbackV1 | Success notice host | Visual Feedback Save | PARTIAL | PARTIAL | Packaged concurrent style/hover preferences and separate preview controls |
| Visual Feedback | Show while Shelf is open | aestheticVisualFeedbackV1 | Success notice host | Visual Feedback Save | PARTIAL | PARTIAL | Packaged concurrent style/hover preferences and separate preview controls |
| Visual Feedback | Dismiss on hover | aestheticVisualFeedbackV1 | Success notice host | Visual Feedback Save | PARTIAL | PARTIAL | Packaged concurrent style/hover preferences and separate preview controls |
| Visual Feedback | Position | aestheticVisualFeedbackV1 | Success notice host | Visual Feedback Save | PARTIAL | PARTIAL | Packaged concurrent style/hover preferences and separate preview controls |
| Visual Feedback | Size | aestheticVisualFeedbackV1 | Success notice host | Visual Feedback Save | PARTIAL | PARTIAL | Packaged concurrent style/hover preferences and separate preview controls |
| Visual Feedback | Success animation style | aestheticVisualFeedbackV1 | Success notice host | Visual Feedback Save | PARTIAL | PARTIAL | Packaged concurrent style/hover preferences and separate preview controls |
| Visual Feedback | Average speed | aestheticVisualFeedbackV1 | Energy projectile duration and accent | Visual Feedback Save | NOT TESTED | NOT TESTED | Source trace |
| Visual Feedback | Colors | aestheticVisualFeedbackV1 | Energy projectile duration and accent | Visual Feedback Save | NOT TESTED | NOT TESTED | Source trace |
| Loading Visuals | Gallery loader | get/setGalleryLoadingVisual | Gallery/History loader mount | Individual Gallery or History Save | PARTIAL | PARTIAL | Packaged loaders; full custom-media persistence matrix pending |
| Loading Visuals | Gallery loading media | get/setGalleryLoadingVisual | Gallery/History loader mount | Individual Gallery or History Save | PARTIAL | PARTIAL | Packaged loaders; full custom-media persistence matrix pending |
| Loading Visuals | History loader | get/setGalleryLoadingVisual | Gallery/History loader mount | Individual Gallery or History Save | PARTIAL | PARTIAL | Packaged loaders; full custom-media persistence matrix pending |
| Loading Visuals | History loading media | get/setGalleryLoadingVisual | Gallery/History loader mount | Individual Gallery or History Save | PARTIAL | PARTIAL | Packaged loaders; full custom-media persistence matrix pending |
| Loading Visuals | Cloudy appearance | redownLoadingPresentationV1 | Loading scene and Settings preview | Loading Visuals Save | PARTIAL | PASS | Packaged Gray/full preview and reopen |
| Loading Visuals | Full Cloudy animation | redownLoadingPresentationV1 | Loading scene and Settings preview | Loading Visuals Save | PARTIAL | PASS | Packaged Gray/full preview and reopen |
| Loading Visuals | Image reveal / transition | redownLoadingPresentationV1 | Decoded Gallery/History reveal and Settings sample | Loading Visuals Save | FAIL | PARTIAL | Packaged draft from loader-only, saved readback, decoded Fade at 320ms, initial Retro 1600ms; broader production values not fully verified |
| Loading Visuals | Reveal speed (Retro and Fade per-style) | redownLoadingPresentationV1 | Decoded Gallery/History reveal and Settings sample | Loading Visuals Save | FAIL | PARTIAL | Packaged draft from loader-only, saved readback, decoded Fade at 320ms, initial Retro 1600ms; broader production values not fully verified |
| Right-Click Menu | Show Google Drive | commitConfigChange(setProviderMenuVisibility) | Native menu compiler and registrar | Save menu visibility | NOT TESTED | BLOCKED | Managed Chromium blocks the installed test |
| Right-Click Menu | Show Dropbox | commitConfigChange(setProviderMenuVisibility) | Native menu compiler and registrar | Save menu visibility | NOT TESTED | BLOCKED | Managed Chromium blocks the installed test |
| Right-Click Menu | Show OneDrive | commitConfigChange(setProviderMenuVisibility) | Native menu compiler and registrar | Save menu visibility | NOT TESTED | BLOCKED | Managed Chromium blocks the installed test |
| Right-Click Menu | Show Cloudflare | commitConfigChange(setProviderMenuVisibility) | Native menu compiler and registrar | Save menu visibility | NOT TESTED | BLOCKED | Managed Chromium blocks the installed test |
| Right-Click Menu | Google Drive save destination | Basic settings.get/setMenuDestination | Same-account Basic native save route | Save per provider | PARTIAL | PARTIAL | Existing Node identity, destination and upload tests; installed native action blocked |
| Right-Click Menu | Dropbox save destination | Basic settings.get/setMenuDestination | Same-account Basic native save route | Save per provider | PARTIAL | PARTIAL | Existing Node identity, destination and upload tests; installed native action blocked |
| Right-Click Menu | OneDrive save destination | Basic settings.get/setMenuDestination | Same-account Basic native save route | Save per provider | PARTIAL | PARTIAL | Existing Node identity, destination and upload tests; installed native action blocked |
| Favorite Cloud | Google Drive | commitConfigChange(setFavorite) | Product favorite markers | Save favorites | NOT TESTED | NOT TESTED | Source trace |
| Favorite Cloud | OneDrive | commitConfigChange(setFavorite) | Product favorite markers | Save favorites | NOT TESTED | NOT TESTED | Source trace |
| Favorite Cloud | Dropbox | commitConfigChange(setFavorite) | Product favorite markers | Save favorites | NOT TESTED | NOT TESTED | Source trace |
| Favorite Cloud | Cloudflare R2 | commitConfigChange(setFavorite) | Product favorite markers | Save favorites | NOT TESTED | NOT TESTED | Source trace |
| Recovery Mode | Cadence | commitConfigChange(updateRecoveryPolicy) | Recovery scheduler and filesystem placement | Save recovery settings | NOT TESTED | BLOCKED | Physical Windows native companion unavailable |
| Recovery Mode | Simple Recovery | commitConfigChange(updateRecoveryPolicy) | Recovery scheduler and filesystem placement | Save recovery settings | NOT TESTED | BLOCKED | Physical Windows native companion unavailable |
| Recovery Mode | Narrow Recovery | commitConfigChange(updateRecoveryPolicy) | Recovery scheduler and filesystem placement | Save recovery settings | NOT TESTED | BLOCKED | Physical Windows native companion unavailable |
| Recovery Mode | Windows Backup Location | commitConfigChange(updateRecoveryPolicy) | Recovery scheduler and filesystem placement | Save recovery settings | NOT TESTED | BLOCKED | Physical Windows native companion unavailable |
| Recovery Mode | Bucket Recovery Crawl enabled (per discovered bucket) | commitConfigChange(updateRecoveryPolicy) | Bucket recovery crawler | Save recovery settings | NOT TESTED | NOT TESTED | Source trace |
| Recovery Mode | Recovery depth (per discovered bucket) | commitConfigChange(updateRecoveryPolicy) | Bucket recovery crawler | Save recovery settings | NOT TESTED | NOT TESTED | Source trace |
| Queue | Automatic job cleanup | Queue Store queue policy | Queue cleaner and Chrome alarm | Save Queue retention | PARTIAL | PARTIAL | Existing store/queue regression; exhaustive Settings scheduling matrix pending |
| Queue | Normal retention minutes | Queue Store queue policy | Queue cleaner and Chrome alarm | Save Queue retention | PARTIAL | PARTIAL | Existing store/queue regression; exhaustive Settings scheduling matrix pending |
| Queue | Never automatically remove errors | Queue Store queue policy | Queue cleaner and Chrome alarm | Save Queue retention | PARTIAL | PARTIAL | Existing store/queue regression; exhaustive Settings scheduling matrix pending |
| Queue | Error retention minutes | Queue Store queue policy | Queue cleaner and Chrome alarm | Save Queue retention | PARTIAL | PARTIAL | Existing store/queue regression; exhaustive Settings scheduling matrix pending |
| History | Automatic History Cleanup | Queue Store History policy and queue preferences | Archive retention, cap and cleanup alarm | Save History cleanup / Save History storage limit | PARTIAL | PARTIAL | Archive store regressions; explicit destructive confirmation retained |
| History | History storage limit mode | Queue Store History policy and queue preferences | Archive retention, cap and cleanup alarm | Save History cleanup / Save History storage limit | PARTIAL | PARTIAL | Archive store regressions; explicit destructive confirmation retained |
| History | Maximum History records | Queue Store History policy and queue preferences | Archive retention, cap and cleanup alarm | Save History cleanup / Save History storage limit | PARTIAL | PARTIAL | Archive store regressions; explicit destructive confirmation retained |
| History | History card layout | Queue service preferences and existing legacy API synchronization | History card rendering, preview, date/export filters | Save History display | PARTIAL | PARTIAL | Packaged History images, media, ordering and pagination; per-value Settings sweep pending |
| History | History display range | Queue service preferences and existing legacy API synchronization | History card rendering, preview, date/export filters | Save History display | PARTIAL | PARTIAL | Packaged History images, media, ordering and pagination; per-value Settings sweep pending |
| History | Cloudflare image preview auto-expansion | Queue service preferences and existing legacy API synchronization | History card rendering, preview, date/export filters | Save History display | PARTIAL | PARTIAL | Packaged History images, media, ordering and pagination; per-value Settings sweep pending |
| History | Basic image auto-expansion | Queue service preferences and existing legacy API synchronization | History card rendering, preview, date/export filters | Save History display | PARTIAL | PARTIAL | Packaged History images, media, ordering and pagination; per-value Settings sweep pending |
| History | Default Host URL | Queue service preferences and existing legacy API synchronization | History card rendering, preview, date/export filters | Save History display | PARTIAL | PARTIAL | Packaged History images, media, ordering and pagination; per-value Settings sweep pending |
| History | Default Source URL | Queue service preferences and existing legacy API synchronization | History card rendering, preview, date/export filters | Save History display | PARTIAL | PARTIAL | Packaged History images, media, ordering and pagination; per-value Settings sweep pending |
| History | Display / export timezone | Queue service preferences and existing legacy API synchronization | History card rendering, preview, date/export filters | Save History display | PARTIAL | PARTIAL | Packaged History images, media, ordering and pagination; per-value Settings sweep pending |
| History | Show uploads in History | showUploadsInHistory preference | History upload filters | Save upload visibility | NOT TESTED | NOT TESTED | Source trace |
| History | Hide N/A fields | historyV2MetadataVisibilityV1 | History card field display | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Original filename | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Requested | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Completed | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | File type | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Bytes | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Proof | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Provider object | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Save method | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Host page | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Original URL | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | Public URLs | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / cloudflare | File metadata | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / google | Requested | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / google | Completed | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / google | File type | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / google | Bytes | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / google | Proof | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / google | Provider object | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / dropbox | Requested | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / dropbox | Completed | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / dropbox | File type | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / dropbox | Bytes | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / dropbox | Proof | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / dropbox | Provider object | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / onedrive | Requested | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / onedrive | Completed | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / onedrive | File type | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / onedrive | Bytes | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / onedrive | Proof | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| History fields / onedrive | Provider object | historyV2MetadataVisibilityV1 | Provider-specific History card rows | Save History fields | NOT TESTED | NOT TESTED | Source trace |
| Customize Navigation | Files placement | shelfNavigationPlacementV1 | Shelf header and overflow | Save navigation | PARTIAL | PARTIAL | Packaged width and overflow regressions; per-choice Save matrix pending |
| Customize Navigation | Providers placement | shelfNavigationPlacementV1 | Shelf header and overflow | Save navigation | PARTIAL | PARTIAL | Packaged width and overflow regressions; per-choice Save matrix pending |
| Customize Navigation | Queue placement | shelfNavigationPlacementV1 | Shelf header and overflow | Save navigation | PARTIAL | PARTIAL | Packaged width and overflow regressions; per-choice Save matrix pending |
| Customize Navigation | History placement | shelfNavigationPlacementV1 | Shelf header and overflow | Save navigation | PARTIAL | PARTIAL | Packaged width and overflow regressions; per-choice Save matrix pending |
| Customize Navigation | Screenshots placement | shelfNavigationPlacementV1 | Shelf header and overflow | Save navigation | PARTIAL | PARTIAL | Packaged width and overflow regressions; per-choice Save matrix pending |
| Customize Navigation | Downloads placement | shelfNavigationPlacementV1 | Shelf header and overflow | Save navigation | PARTIAL | PARTIAL | Packaged width and overflow regressions; per-choice Save matrix pending |
| Customize Navigation | Settings placement | shelfNavigationPlacementV1 | Shelf header and overflow | Save navigation | PARTIAL | PARTIAL | Packaged width and overflow regressions; per-choice Save matrix pending |
| Customize Navigation | Main tab order | shelfNavigationPlacementV1 | Shelf header and overflow | Save navigation | PARTIAL | PARTIAL | Packaged width and overflow regressions; per-choice Save matrix pending |
| Debug | Debug Mode | uiDebugMode | Visibility and forensic recorder controls | Immediate security/diagnostic action | NOT TESTED | PARTIAL | Initial packaged visibility checked |
| Debug | Produce and download receipts after uploads automatically | debug upload receipt preference | Conditional debug upload receipt handling | Existing debug toggle | NOT TESTED | NOT TESTED | Conditional control retained |
| Automatic upload receipts | Individual or selected-file uploads | Upload receipt policy | Future uploads and receipt generation | Section Save | NOT TESTED | NOT TESTED | Source trace |
| Automatic upload receipts | Folder uploads | Upload receipt policy | Future uploads and receipt generation | Section Save | NOT TESTED | NOT TESTED | Source trace |
| Automatic upload receipts | Large uploads only | Upload receipt policy | Future uploads and receipt generation | Section Save | NOT TESTED | NOT TESTED | Source trace |
| Automatic upload receipts | Use size threshold | Upload receipt policy | Future uploads and receipt generation | Section Save | NOT TESTED | NOT TESTED | Source trace |
| Automatic upload receipts | Size threshold | Upload receipt policy | Future uploads and receipt generation | Section Save | NOT TESTED | NOT TESTED | Source trace |
| Automatic upload receipts | Use file-count threshold | Upload receipt policy | Future uploads and receipt generation | Section Save | NOT TESTED | NOT TESTED | Source trace |
| Automatic upload receipts | File-count threshold | Upload receipt policy | Future uploads and receipt generation | Section Save | NOT TESTED | NOT TESTED | Source trace |
| Automatic upload receipts | Match | Upload receipt policy | Future uploads and receipt generation | Section Save | NOT TESTED | NOT TESTED | Source trace |
| File Explorer Settings | Confirm before deleting cloud files | Explorer delete-confirmation preference | Delete confirmation before file action | Section Save | NOT TESTED | NOT TESTED | Source trace |
| Explorer Downloads and Links | Show Get URL | explorerExportOptions | Explorer menu projection | Save Explorer exports | NOT TESTED | NOT TESTED | Source trace |
| Explorer Downloads and Links | Show Download with Tags | explorerExportOptions | Explorer menu projection | Save Explorer exports | NOT TESTED | NOT TESTED | Source trace |
| Explorer Downloads and Links | Show Download with Metadata | explorerExportOptions | Explorer menu projection | Save Explorer exports | NOT TESTED | NOT TESTED | Source trace |
| Explorer Downloads and Links | Nest under Download | explorerExportOptions | Explorer menu projection | Save Explorer exports | NOT TESTED | NOT TESTED | Source trace |
| Explorer Downloads and Links | Automatically save download receipts | Download receipt preference | Completed Explorer download receipt writer | Save download receipts | NOT TESTED | NOT TESTED | Source trace |
| Settings / Screenshots | Single file per screenshot per destination | screenshotRulesV1 via settings-options | Capture deduplication and diagnostic events | Section Save | PARTIAL | PARTIAL | Existing routing and receipt regressions; full per-setting browser Save pending |
| Settings / Screenshots | Record screenshot diagnostics | screenshotRulesV1 via settings-options | Capture deduplication and diagnostic events | Section Save | PARTIAL | PARTIAL | Existing routing and receipt regressions; full per-setting browser Save pending |
| Keyboard Shortcuts | Divider Cycle | Divider preference | Shelf Explorer splitter shortcut | Save Divider Cycle | NOT TESTED | NOT TESTED | Source trace |
| Keyboard Shortcuts | Editable Explorer shortcut bindings (one per eligible API command) | setShortcutBinding / resetShortcutBindings | Focused Explorer shortcut resolver | Existing per-binding Save | PARTIAL | PARTIAL | Existing shortcut tests and registry check; physical keyboard and OS reservations pending |
| Settings | Automatically open login/attention | commitConfigChange(setAutoOpenAttention) | Existing native attention workflow | Save attention setting | NOT TESTED | NOT TESTED | Source trace |

## Immediate actions and read-only displays

- **Connections** — Connect, cancel, retry, refresh, sign out and setup/authorization
- **Manifests** — Export, validate and explicitly confirmed import
- **Recovery** — Choose external folder, Back up now and restore with canonical confirmation
- **Whole Cloud** — Enable/stop selected accounts, inspect jobs
- **History** — Export all or selected range, cancel export, review and clear History
- **Notifications** — Replay Welcome, both Success styles and Storage Full
- **Loading Visuals** — Preview loading, preview transition, stop preview and choose preview surface/context
- **Shortcuts** — Open Chrome shortcut settings; Chrome owns browser-wide binding edits
- **Explorer** — Remove default location, copy displayed account ID
- **Debug / Session** — Inspect API and diagnostics, download receipts, configure and start a temporary Python Lab session, end or revoke it

Read-only displays include Current API metadata, Build version, Cloudflare account names/IDs, Current backup location and native companion status, Fixed and Chrome-wide shortcut readback, Whole Cloud job status, Sample and duration readback.

[Machine-readable inventory](settings-inventory.json) · [Journey results](journey-results.json)
