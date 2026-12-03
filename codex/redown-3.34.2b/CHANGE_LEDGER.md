# ReDown 3.34.3 change ledger

ReDown 3.34.3 carries explicit Cloudflare preparation consent across the gap between verified OAuth and setup admission, so login, Welcome dismissal and genuine Shelf closure can recover the same preparation. It adds provider-scoped logout for Google Drive, OneDrive and Dropbox, reserves a stable History preview frame, and gives Gallery and History independent local artwork. The Shelf header now keeps its controls on the first row and fits navigation into the second. Receipt handling was investigated using controlled fixtures. The screenshot defaults and dedicated account switching remain deferred.

- Assignment commit `30c0e0d0ee9ce4423427888f3eff243eefecbb7f` on `codex/redown-3.34.2b`
- ReDown 3.34.1 evidence foundation `b51ba6f7db78c10e8be6dea4d15297c719ee8a6c`
- Packaged ReDown 3.34.1 runtime `f8e0e6cbdabd4962eaa53645662dd7844fe34df9`
- Packaged ReDown 3.34.3 runtime `d4924354c4d49e549f404cb55d055e5e884bac39`

See [the qualification audit](AUDIT.md) for acceptance by gate, the exact package identity and Windows installation. The observed receipt paths are documented separately. [Receipt investigation](RECEIPT_INVESTIGATION.md)

## Engineering changes

### 1. Foundation and baseline

The assignment tip adds only `CODEX_REQUEST.md` relative to the ReDown 3.34.1 evidence foundation. `src/`, `extension/`, `package.json` and `package-lock.json` at that tip match the exact ReDown 3.34.1 runtime. The archived package SHA-256 was verified and its unpacked build used for matching installed controls. The evidence archives and historical workings snapshots stayed intact. Baseline engineering tests passed 927 of 927. [Foundation and package evidence](evidence/engineering.json)

### 2. Cloudflare preparation relay and consent fence

**Before.** Authorized login admitted setup and then armed the existing wake. If the admission transaction had not committed, neither the CURRENT approval nor its setup pointer existed. Welcome called the account-specific pending-only API and could find nothing to resume. The native Shelf close listener only persisted the view. A persisted OAuth session did not record whether its login included legitimate preparation consent.

**After.** The production GUI login records its existing disclosed preparation intent in the trusted PKCE attempt. Verified identity binds that intent to one account and the resulting OAuth session before the separate setup transaction can be lost. The background uses the actual Shelf close event, the Welcome dialog's session-bound message, and its existing startup recovery to enter the same guarded admission path as login. A pending setup retains its identity. Matching stopped and spent wakes retain their budget. The existing one-time recovery for an eligible unclassified pre-Worker legacy stop is still explicit. A confirmed ready default checks the matching native generation and acknowledged route and uses the existing registrar only if that permitted route is missing its ACK.

| Changed source | Symbols and effects |
| --- | --- |
| `src/auth/cloudflare-oauth.mjs` | `connect`, `consumeCallback`, `verifyIdentity`, `authority`, `preparationContext`. The verified account, session and originating Shelf window fence the private intent. The ordinary status result and provider scopes stay compatible. |
| `src/api/service.mjs` | `invoke` and `resumeCloudflare`. The explicitly confirmed GUI login supplies private intent. Provisioning authorization is still checked after identity. The exact login session stays private. The pending-only internal resume can read a matching completed operation for ACK retry without deploying again. Unrelated pending-only callers keep their guard. |
| `src/cloudflare/onboarding.mjs` | `prepareInitialization`, `admitInitialization`, `initializationAccount`, `initialize` and `onInitialDestination` delivery. The narrow admission lock serializes relays without waiting on provisioning. Existing CURRENT transactions still write the actual approval and setup pointer. Recovery cannot widen a mismatched account, revive deliberate removal or start from Connected alone. |
| `src/chrome/provider-panel.mjs`, `extension/background.mjs`, `extension/app.mjs` | `createShelfHistoryToggle`, `restoreInitializationAlarm`, `startPreparedInitialization`, `armInitialization`, `nativeInitializationState`, `showTrueRemoteWelcome` and the trusted Shelf preparation message. No window-removal proxy or renderer-unload dependency. The existing welcome appearance, optional dismissal actions, setup notifications and startup/alarm owner remain. |
| `tests/cloudflare-onboarding.test.mjs`, `tests/native-menu-lifecycle.test.mjs`, `scripts/installed-shelf-fixture.mjs`, `scripts/test-right-click-readiness-browser.mjs` | Establish exact baseline and candidate controls, exercise a genuine Chrome SIDE_PANEL, inject faults at admission and wake boundaries, track setup and save identity, and independently read bytes from Workerd R2. The native driver restricts OCR to the actual context-menu coordinates. |

The private OAuth field is additive. Older sessions remain usable and can recover under the prior durable approval rules. They cannot establish missing consent from connection status alone. The setup store schema, registrar, compiler, native provider IDs, Worker bundle and save-continuity protocols stayed compatible. A downgrade can read existing OAuth and CURRENT records but loses the new consent-gap recovery. Physical Windows and live provider authorization remain open. [Native relay evidence](evidence/native-relay.json)

### 3. Provider-scoped logout

**Before.** Basic cards provided Connect, Refresh and provider navigation. The authorization owner had no provider-scoped logout transition.

**After.** Log out appears on each connected Basic card. The provider-local authorization owner increments its existing lease epoch and replaces that provider's credential record in the existing serialized commit lane. The resulting marker retains the previously verified identity, granted-scope metadata and connection chronology. It contains no access or refresh token. Native actions cannot silently reuse the signed-out grant. The existing Connect action explicitly establishes a fresh lease for the saved identity. The same-account screenshot chronology survives reconnect.

`extension/basic-provider-cards.mjs` changes `createBasicProviderCards`, its card bindings and status paint. `src/basic/lib/api.js` adds the closed-schema internal `auth.logout` operation. `src/basic/lib/auth.js` adds `logout` and fences `authorization`, `connect` and status under the provider epoch and commit owner. `tests/basic-auth.test.mjs` verifies all three providers, old lease invalidation, credential removal, cold restart, same-account reconnection and chronology. The installed Basic fixture checks the card, cold restart, a verified native save from a healthy peer during logout and a verified save after reconnect.

Cloudflare sign-out, browser-wide credentials, cloud files, History, screenshot settings and other provider records keep their existing owners. The marker is compatible with older build authorization checks because it is disconnected. Restoring token material requires a fresh explicit connection. [Installed Basic and screenshot evidence](evidence/basic-installed.json)

### 4. Stable History preview geometry

**Before.** Inline cards used a small minimum placeholder. Image insertion and intrinsic dimensions could expand or shrink the card. Any descendant image was treated as a saved preview for rename and cleanup.

**After.** `extension/history-v2-cards.mjs` reserves a bounded 4:3 frame as soon as the image disclosure is rendered. `decodePreview` keeps the original slot until image decoding completes. The existing visible-slot two-job budget also covers decoding. The same frame contains loaded images, retry, failure and later artwork. The real image uses the explicit `data-history-preview-image` selector, retains the existing immersive click action and fits with `object-fit: contain`. The frame rules in `extension/app.css` reserve up to 240 × 180 CSS pixels and shrink proportionally with the available width.

The change keeps record metadata and provider reads intact. Abort cancels image attachment and releases object URLs. It changes rendering only, so rollback has no History data migration. [Installed geometry evidence](evidence/shelf-installed.json)

### 5. Independent loading visuals and unavailable images

**Before.** Only Gallery had a validated, revision-fenced local loading visual. History used text and an unstable preview slot. Protected loaded previews had no targeted connection-change notification.

**After.** Gallery defaults to the existing mathematical geometry and History to the harmonic curves. Both offer either built-in, local media or plain. The same local validation, five formats, reduced-motion semantics and 8 MiB cap apply per context. Gallery retains its key and revision. History adds an independent key without an IndexedDB schema migration. Settings save each context in place. Corrupt or unavailable media falls back to that context's original built-in. The host mounts artwork only while an eligible visible History preview is loading and stops it on decode, failure, collapse, offscreen release or teardown.

| Changed source | Symbols and effects |
| --- | --- |
| `src/explorer/loading-visual.mjs`, `src/explorer/loading-visuals/harmonic.mjs`, `extension/app.css` | `mountLoadingVisual`, `mountHarmonic` and scoped frame styles. The existing Gallery math and local media modules remain compatible. See [artwork maintenance](LOADING_ARTWORK.md). |
| `src/explorer/loading-visual-config.mjs`, `src/persistence/current-store.mjs`, `src/api/service.mjs`, `src/api/service.d.ts`, `docs/api/API-COMMAND-REFERENCE.md` | `loadingVisualSummary`, `loadingVisualWire`, `readGalleryLoadingVisual`, `setGalleryLoadingVisual`. Optional `context` defaults to Gallery for existing callers. Per-context revision and media limits remain server-validated. The artwork is read from its private local preference and does not enter provider requests or support exports. |
| `extension/app.mjs`, `extension/queue-page.mjs`, `extension/history-v2-cards.mjs`, `extension/history-preview-unavailable.mjs` | `readVisualSelection`, `getHistoryVisualSelection`, `bindLoadingVisualControls`, `invalidatePreviewAccess`, `paintUnavailable` and `unavailableImageArtwork`. On an affected connection change, abort remote reads, drop protected cache and object URLs, preserve independently retained local images, and use the existing account-specific reader after reconnection. The decorative SVG has no image selector, URL or preview action. |
| `scripts/gallery-loading-browser-check.mjs`, `scripts/test-redown-3343-shelf-installed.mjs` | Update the Gallery label locator and exercise installed settings, a held read and decode, denied access, restored bytes, and the upgrade boundary. |

Older builds ignore the History preference. A Gallery preference that expressly selects the new harmonic mode falls back under ReDown 3.34.1 validation. Ordinary valid Gallery math, plain and local media selections remain legacy-readable. The fixture documents what it measured. Physical preview typography, live denied file identities and independent owner-held provider grants remain open. [Installed Shelf and History evidence](evidence/shelf-installed.json)

### 6. Two-row Shelf navigation

**Before.** Logo, up to four main tabs, More and appearance shared one row. History and Screenshots defaulted to More. Normalization also moved a saved Main placement to More solely by count.

**After.** `extension/app.html` and `extension/app.css` keep brand, More and appearance on row one and put the same view buttons on a full-width second row. `extension/navigation.mjs` changes `navigationDefaults`, `normalizeNavigation` and `installNavigation.fit`. It removes the count cap and measures the ordered prefix that fits. The rest move into the same More menu temporarily. Rotation between Main and More keeps the view identities, active state, focus and saved placements. Settings is in More by default and can be explicitly put in Main.

The installed Settings test exposed an existing binding bug. The reset handler was assigned to the first reorder button after the editor rows were inserted. It now targets the dedicated reset control.

The migration recognizes only the full old factory arrangement in its original order. Old storage cannot distinguish a deliberate arrangement identical to the old default, so that exact match receives new defaults. Reordered, hidden and explicit placements retain their choices. A ReDown 3.34.1 downgrade re-applies its original count cap, so preserve the old preference separately if reverting a customized profile. `tests/release-0327.test.mjs`, `tests/queue-history-v2.test.mjs` and the installed Shelf fixture cover the placement policy. [Installed navigation evidence](evidence/shelf-installed.json)

### 7. Version, package, regression and documentation

`package.json`, both root entries in `package-lock.json`, `extension/manifest.json` and `src/build-info.mjs` declare ReDown 3.34.3. The unchanged builder produced exact revision and digest metadata. Dependency versions, manifest key, permissions and Worker byte digest are preserved. `docs/evidence/reliability-ratchet/system-map.json` and the CURRENT portion of `11.2026/workings/right-click-workings.json` are synchronized to the methods, version and source hashes. Historical sections are left intact. `scripts/test-screenshot-basic-installed.mjs` and `scripts/test-screenshot-browser.mjs` locate the same views whether on Main or in More. These fixture locator changes preserve the screenshot assertions. The Basic fixture also exercises logout, active provider isolation and the fresh Cloudflare Workers hold. The installed Shelf and native fixture coverage was expanded further in the evidence commit without changing the packaged sources.

The runtime checkpoint was built cleanly, then all ZIP members were compared byte-for-byte with the generated build. The audit records intermediate fixture failures, gate results and unresolved acceptance. Deployment and release workflows were unchanged. [Package and engineering evidence](evidence/engineering.json)

## Recoverable checkpoints

| Checkpoint | Commit and boundary |
| --- | --- |
| Foundation | `b51ba6f7db78c10e8be6dea4d15297c719ee8a6c` and assignment `30c0e0d0ee9ce4423427888f3eff243eefecbb7f` |
| Conditional preparation | `66cdc8f`, focused onboarding and native lifecycle |
| Basic logout | `014737a`, provider authorization and continuation controls |
| History frame | `d971b40`, independent stable-frame source checkpoint |
| Independent artwork and unavailable state | `bd90630`, registry validation and scoped presentation |
| Two-row Shelf | `7d0dfe7`, navigation normalization and existing Queue/History controls |
| Combined candidate | `3b0a5c5`, `c2de9e0`, `1cf5d67`, `241360b`, then exact runtime `d4924354c4d49e549f404cb55d055e5e884bac39` |

## Changed-file inventory

The final inventory is relative to the exact ReDown 3.34.1 evidence foundation. It includes the pre-existing assignment delta and package and evidence files. The historical archive and runtime digest differences from the exact ReDown 3.34.1 package are recorded in the audit. The prior evidence audit, ZIP and tests already present at the foundation do not appear in this diff.

| Status | Repository path |
| --- | --- |
| Modified | `11.2026/workings/right-click-workings.json` |
| Added | `codex/redown-3.34.2b/AUDIT.md` |
| Added | `codex/redown-3.34.2b/CHANGE_LEDGER.md` |
| Added | `codex/redown-3.34.2b/CODEX_REQUEST.md` |
| Added | `codex/redown-3.34.2b/LOADING_ARTWORK.md` |
| Added | `codex/redown-3.34.2b/RECEIPT_INVESTIGATION.md` |
| Added | `codex/redown-3.34.2b/evidence/basic-installed.json` |
| Added | `codex/redown-3.34.2b/evidence/engineering.json` |
| Added | `codex/redown-3.34.2b/evidence/local-transfers.json` |
| Added | `codex/redown-3.34.2b/evidence/native-relay.json` |
| Added | `codex/redown-3.34.2b/evidence/receipt.json` |
| Added | `codex/redown-3.34.2b/evidence/screenshot-queue.json` |
| Added | `codex/redown-3.34.2b/evidence/shelf-installed.json` |
| Added | `codex/redown-3.34.2b/package/redown-3.34.3-d492435.zip` |
| Added | `codex/redown-3.34.2b/package/redown-3.34.3-d492435.zip.sha256` |
| Modified | `docs/api/API-COMMAND-REFERENCE.md` |
| Modified | `docs/evidence/reliability-ratchet/system-map.json` |
| Modified | `extension/app.css` |
| Modified | `extension/app.html` |
| Modified | `extension/app.mjs` |
| Modified | `extension/background.mjs` |
| Modified | `extension/basic-provider-cards.mjs` |
| Added | `extension/history-preview-unavailable.mjs` |
| Modified | `extension/history-v2-cards.mjs` |
| Modified | `extension/manifest.json` |
| Modified | `extension/navigation.mjs` |
| Modified | `extension/queue-page.mjs` |
| Modified | `package-lock.json` |
| Modified | `package.json` |
| Modified | `scripts/gallery-loading-browser-check.mjs` |
| Added | `scripts/installed-shelf-fixture.mjs` |
| Added | `scripts/test-redown-3343-shelf-installed.mjs` |
| Modified | `scripts/test-right-click-readiness-browser.mjs` |
| Modified | `scripts/test-screenshot-basic-installed.mjs` |
| Modified | `scripts/test-screenshot-browser.mjs` |
| Modified | `src/api/service.d.ts` |
| Modified | `src/api/service.mjs` |
| Modified | `src/auth/cloudflare-oauth.mjs` |
| Modified | `src/basic/lib/api.js` |
| Modified | `src/basic/lib/auth.js` |
| Modified | `src/build-info.mjs` |
| Modified | `src/chrome/provider-panel.mjs` |
| Modified | `src/cloudflare/onboarding.mjs` |
| Modified | `src/explorer/loading-visual-config.mjs` |
| Modified | `src/explorer/loading-visual.mjs` |
| Added | `src/explorer/loading-visuals/harmonic.mjs` |
| Modified | `src/persistence/current-store.mjs` |
| Modified | `tests/basic-auth.test.mjs` |
| Modified | `tests/cloudflare-onboarding.test.mjs` |
| Modified | `tests/native-menu-lifecycle.test.mjs` |
| Modified | `tests/queue-history-v2.test.mjs` |
| Modified | `tests/release-0327.test.mjs` |
