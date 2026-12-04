# ReDown 1.0.0 Alpha 1

Branch `3.35.1`. Starting revision `cd49db64f86a40e5bf9dc82faf0902262f679cd1`. The starting tree was clean and built with npm, display and Chrome versions all at `3.34.9`. The 0.3.35.0 comparison remains anchored at `defad7cf19d067339085ee6b167c3114df3cfe2a`. Onyx design sources were read from `e02619b90be065b1406737e1647400e5d5a344b5` and `fc72b6fd57b162a7b780aae0dd1beccab33535e2`. The binding assignment and the historical reference files retain their original bytes.

## Build and version

The delivered ZIP was built from `fea0bc7e3821b66cfcf197bd90853d422213f94c`. The evidence commit adds documentation and test-harness adjustments. ZIP SHA-256 is `8b3c6c63d36a151e1be50cf3fcdbf8978afd885fa6fa819fc8165d4ac0cc9b28`. The Worker digest matches the baseline. See [qualification.json](qualification.json) for the source digest, exact commands and check outcomes.

Use Node 22 or newer. `npm ci && npm run build:extension` produces `dist/click2cloud`. Load that directory as an unpacked extension in an authorized test browser, or unpack the supplied ZIP first. Preserve the same extension identity and profile for the update test. Test a separate, empty profile for first installation.

| Field | Value |
| --- | --- |
| npm, lockfile, and Chrome display version | `1.0.0` |
| Release stage | Alpha 1 |
| Chrome update counter | `3.35.1` |
| Chrome extension identity | `ajppphdiamdobknpamcheohmdbdbeoal` |
| Previous Chrome update counter | `3.34.9` |

`src/build-info.mjs` in the package records the exact Git revision, source digest and Worker digest. `build.extensionVersion` continues to identify the numeric Chrome manifest version. The Settings footer and `build.productVersion` identify the release. The support report adds both named version fields and keeps its legacy diagnostic field for consumers that still read it.

## Checkpoints

| Commit | Scope |
| --- | --- |
| `6b10c4d` | Local completion ownership and route isolation, preference subscription, preview teardown and live priority |
| `62b8afe` | Standalone Screenshot Manifest Settings card and browser/API workflow fixture |
| `22ffa35` | Onyx theme and finishes, startup guard, provider layout, Queue structure and History archive |
| `830b7aa` | Provider progress/Browse and History pagination, disclosures and Media Singularity |
| `df3682a` | Alpha 1 product/display metadata and independent Chrome-version build contract |
| `fea0bc7` | Approved Queue icon/card polish and final production package sources |

## Notification audit

Reviewed the original notification transplant `e282a2e4` and Local completion patch `2ccba902` against the 0.3.35.0 foundation and the current branch.

| Eligible producer | Verified trigger and delivery |
| --- | --- |
| Basic native saves for Google Drive, Dropbox and OneDrive | The current Basic host emits a confirmed provider receipt. Background submits the receipt ID as a Basic Success. |
| Cloudflare native saves | Background submits the first verified CURRENT receipt. Screenshot and local-upload records have their own owners. |
| Cloud screenshots | The current screenshot runner calls the confirmed-output callback after the output checkpoint. Background submits the output ID with its capture tab and window. |
| Local right-click and screenshot | Chrome downloads report completion. The service checks the native marker, extension owner and available file length, commits the first completion in IndexedDB, then invokes the separate notification callback. |
| Cloudflare upload batches | The existing batch feedback coordinator submits the verified operation through `savedBatch`. |

The dispatcher reads the stored settings and uses the existing Shelf, extension app and page routing, offer/claim deadline and bounded deduplication. The browser fixtures verify both images and all five labels, and run Local screenshot and right-click through the production Local service, dispatcher and packaged page renderer with simulated Chrome APIs. Unit fixtures verify window-specific claims, rejected and lost acknowledgments, suppression, delayed completion and recovery, and duplicate/failure controls. A tests-only missing-artwork case checks fallback to Classic R. Rapid completions retain the existing coalescing behavior.

Reconciliation reads existing Chrome downloads. A pending row can make its first committed transition after worker recovery. An already completed row is historical evidence and does not replay. A failed notification or diagnostics callback cannot fail the download. A worker can still stop between the transaction commit and notification dispatch. A newly confirmed row needs a verifiable tab/window in the same browser session for visual delivery. Rows from earlier browser sessions or with unavailable routing identity still settle and provide receipts; they can miss visual feedback.

Settings mounts subscribe to the existing preference service. Leaving or remounting Settings disposes its preview. A live Success clears the preview and takes priority while visible. Storage Full still has only a preview trigger. Install-only Welcome uses a separate flag from True Remote onboarding. The original image/SVG assets retain their baseline content hashes.

## Screenshot Manifest

The separate card in ordinary Settings calls `exportScreenshotManifest`, `validateScreenshotManifest` and `applyScreenshotManifest`. Export uses the returned JSON bytes. The chosen file is size checked and validated before the replacement warning. Confirm applies that exact JSON with the returned revision. Cancel discards the draft. A stale revision discards it and requires a new file validation and confirmation. The replacement accepts inactive and disconnected bindings through the API's existing trusted GUI rules. The current API, portable menu manifest card, default/fallback order and save handlers provide their original behavior.

## Onyx design inventory

| Pinned design source | Current target and appearance | Current behavior that supplies it | Evidence |
| --- | --- | --- | --- |
| `extension/themes/onyx.css`, `src/aesthetic/host.mjs`, `src/aesthetic/packages.mjs` | Onyx, Platinum, Gunmetal, Obsidian and Azure finishes and Onyx default for an unset preference | Existing local preference keys, explicit stored selections, color mode from CURRENT | Aesthetic unit tests and browser preference reload |
| Original `extension/app.html`, `themes/scrollbars.css`, `themes/selects.css`, `theme-first-paint.js` | Providers header, moon/sun SVG, scrollbar and native select treatment, bounded neutral first-paint guard | Existing `installNavigation` ordering, overflow and Settings, native controls and theme changes | Browser width and color matrix, delayed appearance/color reads |
| Original `extension/basic-provider-cards.mjs`, `extension/themes/onyx.css` and Remotes reference | Provider order, compact card structure, blue connected rail, three-sided Browse outline, glyph transition, refresh reveal, activity and details | Existing status, connect/reconnect and GO TO calls, refresh, sign-out and recovery actions | Browser connected, disconnected and error fixtures; provider handler and fixed card bounds |
| Original `extension/onyx-provider-progress.mjs` | Progress rail, genuine percent or indeterminate sweep | Active rows from the current Queue store, with no quota figures | Browser 34% transfer fixture |
| Original `extension/queue-page.mjs` and `reference-set/queue` | Metrics, rounded cards, original status/file/folder/close SVGs, themed empty state and outer Shelf scroll | Current jobs, cancellation, Retry, Check receipt, Clear All and acknowledgment. Existing paging and operation IDs drive the virtual window. | Browser geometry, narrow/wide widths, scroll and bounded rows |
| Original `extension/history-v2-cards.mjs`, `extension/history-card-ornament.mjs`, `extension/app.css` and History reference | Search/calendar hierarchy, provider separators, partial edge, ornaments, right-aligned date/time, destination metadata and one URLs disclosure | Current retained records, API URLs, image pipeline and metadata settings. Public URL discovery retains its current account and confirmation contracts. | Browser with real packaged modules, image/URLs and search checks |
| Original `extension/queue-page.mjs` and `extension/themes/onyx.css` | Digital editable pager, single/double chevrons, stationary dock, scroll and one-second pointer dwell | Existing page size/query/store and native navigation controls. Touch and keyboard have access. | Browser timed dwell and page selection |
| Original `extension/media-singularity.mjs` | Original 3.8-second collapse, fragment and rotation sequence in both directions | Current native Download and GO TO remain reachable. Essential actions show on hover/focus and at rest. Wrapped rows, active Cancel, additional actions and reduced motion yield to the native controls. | Original math tests, timed Chromium motion capture |
| Demo `fc72b6f` and current transplants | Original Welcome, Classic R, Cloud Celebration and Storage Full collection | Existing notification settings and verified producers. Lifecycle fixes operate on presentation handles. | Artwork hashes and renderer tests |

The historical original Remotes source reconstructs the owner reference, and its old handoff identifies unfinished geometry. Cloudflare retains the current full-width sign-in/recovery controls. Basic account captions report real connection state. The Onyx Queue retains room for longer current actions and never clips them to a fixed row height. At reduced widths or when extra controls are present, History keeps the native action row and may omit the decorative overlay for that card. The first-paint guard fails open after 1.2 seconds when preference or configuration reads remain unavailable.

## Changed file inventory

| File | Reason |
| --- | --- |
| `extension/app.html` | Load Onyx, native control styles, startup guard, Providers label and original mode SVGs |
| `extension/app.mjs` | Mount Settings card and notification lifecycle, restore theme/finishes, paint Remotes state and build identity |
| `extension/aesthetic.css` | Guard theme startup painting |
| `extension/basic-provider-cards.mjs` | Current provider state drives original Onyx card structure, outline, accessible details and action placement |
| `extension/themes/onyx.css`, `extension/themes/scrollbars.css`, `extension/themes/selects.css` | Original shared and scoped styles and adaptations to current controls |
| `extension/theme-first-paint.js` | Parser-time visual startup guard |
| `extension/onyx-provider-progress.mjs` | Present the current Queue's active provider progress |
| `extension/queue-page.mjs` | Queue geometry, metrics, original icons and scroll seam; History pager and ornaments against the current store |
| `extension/history-card-ornament.mjs` | Deterministic decorative fragments |
| `extension/history-v2-cards.mjs` | Two-line timestamp, shared URL disclosure and original action animation integration |
| `extension/history-destination-urls.mjs` | Keep existing discovery visible and current inside the combined disclosure |
| `extension/media-singularity.mjs` | Original SVG motion with native controls and observer teardown |
| `src/aesthetic/host.mjs`, `src/aesthetic/packages.mjs` | Onyx package, default and persisted finishes |
| `extension/screenshot-manifest-panel.mjs` | Local file export, validate, cancel and confirmed revision-bound replacement |
| `extension/notification-previews.mjs`, `extension/visual-feedback-settings.mjs`, `extension/console-save-notice.js` | Overlay cleanup, live priority and synchronized Settings controls |
| `extension/background.mjs`, `src/chrome/local-save-downloads.mjs`, `src/chrome/save-notice.mjs` | Local native ownership, durable completion and safe presentation routing; isolated diagnostics |
| `extension/manifest.json`, `package.json`, `package-lock.json`, `src/build-info.mjs`, `scripts/build-extension.mjs` | Product/display identity, numeric Chrome contract and build digests |
| `src/glaciaring/support-report.mjs` | Explicit product/display identity and Chrome technical version in safe diagnostics |
| `tests/local-save-downloads.test.mjs` | Reused download ID regression, alongside existing delayed/immediate and recovery cases |
| `tests/aesthetic.test.mjs`, `tests/media-singularity.test.mjs`, `tests/alpha1-build.test.mjs` | New default, existing theme behavior, original motion math and positive/negative package rules |
| `scripts/test-alpha1-onyx-browser.mjs` | Before/after viewport evidence and focused appearance/functional interactions |
| `scripts/test-console-save-notice-browser.mjs` | Production Local producer to renderer with Chrome fixture, plus artwork fallback |
| `scripts/test-screenshot-manifest-panel-browser.mjs` | Transactional Settings workflow in Chromium against the production API and isolated storage |
| `scripts/test-0328-browser.mjs`, `scripts/test-shelf-extension.mjs`, `scripts/test-screenshot-basic-installed.mjs` | Respect both version fields and extend installed Settings workflow qualification |
| `codex/redown-3.35.1/CHANGE_REPORT.md`, `codex/redown-3.35.1/qualification.json`, `codex/redown-3.35.1/notification-artwork.sha256` | Handoff, machine-readable qualification and protected artwork proof |

## Qualification boundary

The browser evidence package uses actual Alpha 1 extension HTML, CSS and modules in Chromium with isolated provider/Chrome API fixtures. The managed Chromium installation policy blocked genuine unpacked extension and side-panel qualification. Installed Chrome fresh installation, same-profile upgrade from 3.34.9, actual shortcut and context-menu delivery for each live provider, live Shelf/page rendering and owner Windows checks remain open. The focused run passed all 90 checks. Chromium fixture screenshots cover Remotes, Queue, and History before and after at 320, 380, and 800 px in light and dark. The final fixture verified photo preview and Immersive View, WAV/WebM playback, concurrent preference changes and the 3.8-second History effect. The full repository run passed 980 of 982 tests. The baseline passed 976 of 978, with the same two failures in historical evidence checks for the reliability map and workings inventory. Their assertions and original evidence remain available. The existing product and aesthetic browser suites also stopped at their original startup assertions on both revisions. The focused package fixture recorded the current UI check results separately.

Actual installed checks can be repeated with `npm run test:shelf:extension` and `C2C_SCREENSHOT_MANIFEST_ONLY=1 node scripts/test-screenshot-basic-installed.mjs` in Chrome permitted to load the extension. Run `C2C_LOCAL_DOWNLOADS_ONLY=1 node scripts/test-screenshot-basic-installed.mjs` for native Local delivery, and supply `C2C_SCREENSHOT_UPGRADE_BASE` with the previous unpacked build for the installed upgrade path. Use a disposable qualification profile with authorized test accounts and retain separate receipts for each provider, notice style and capture surface. Owner acceptance is pending.
