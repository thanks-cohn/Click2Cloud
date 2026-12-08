# ReDown 1.0.12 stabilization delta

## S00/S10/S11 — Baseline and authority

- Execution pin `84e97b95c9d1a24a24c8c76aef744f3c23467c3d` on `codex/redown-1.0.12-notification-explorer-stabilization`; runtime graft `fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4`. Git diff between the pins contains only `AGENTS.md` and `laboratory/CODEX_1.0.12_STABILIZATION.md`. The latter controls the collisions listed under S00. Historical records retain their original authority and provenance.
- Baseline `npm ci --ignore-scripts --no-audit --no-fund`, `npm run build:extension`, and `npm run check:api-docs` passed. Package 1.0.12 Alpha 1, Chrome 3.35.12, ID `ajppphdiamdobknpamcheohmdbdbeoal`, API 3+1.1, remote protocol `click2cloud-remote-2`. Source digest `dbbba537da033fd5760e3cf2f07b6df20cbd6554b218c70e596568d828c0302d`, Worker digest `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI`. Digest of sorted relative package SHA-256 listing `dcb8a73ce5a7bb4501bab4f8d3302dec455babe64bf9dbc84fce69a13d8c4424`.
- `C2C_HEADLESS=1 npm run test:shelf:extension` returned `UNPACKED_EXTENSION_DISABLED_BY_ADMINISTRATOR` on Linux Chromium 155.0.8059.79. Installed preference leakage reproduction, Windows Chrome, genuine Shelf, native notification visibility, and ordinary profile upgrade remain OPEN. Controlled browser runs use the packaged code, loopback fixtures and disposable profiles.
- The historical agent-native source-index test reports mismatches on the exact baseline. The campaign will keep those historical pins and record candidate applicability separately.
- Changed files at this checkpoint: added this ledger. No shipping sources, assets, dependencies, protocol, or package identity changed. See [work order](laboratory/CODEX_1.0.12_STABILIZATION.md), [graft evidence and OPEN items](laboratory/GRAFT_1.0.12.md), and [standing notification handoff](laboratory/P0-NOTIFICATION-BOUNDARY-HANDOFF.md).

## S05 — Explorer divider and responsive search

- `src/api/config.mjs` (`productState`): default split moves from 50 to 46 percent only when `explorerLayout` is absent. Existing persisted 50 percent cannot be distinguished from a deliberate 50 percent choice and is preserved, as are other saved splits. Double-click and keyboard cycling retain the 50-percent center. No config schema or API change.
- `extension/explorer-layout.mjs` (`installExplorerLayout`): when the full field does not fit, the existing direct magnifier gets space before the last navigation button that would otherwise displace it. Those buttons remain in More. Existing focus, query scope and persistence owners are reused. At a fully collapsed file pane or when the pane is narrower than the control, More and the existing shortcuts remain the layout mechanisms.
- `tests/image-gallery.test.mjs` verifies absent and explicitly saved legacy defaults through `productState` and the existing layout configuration gate. `scripts/test-filename-search-browser.mjs` now asserts the compact opener directly, verifies any displaced navigation via More, and waits for pending split persistence before saving a theme. The first browser attempts surfaced the outdated navigation-only expectation and a concurrent fixture revision conflict. The serialized browser rerun passed 7/7 gates at 320, 360 and 1280 px, in both color modes. Image/geometry suite 16/16. Build passed. [Chromium results](laboratory/agent-native/evidence/stabilization-1.0.12/s05-divider.json).
- Update scope for documentation handoff: the Explorer divider behavior and responsive keyboard/search rules in the [Campaign 007 behavior record](laboratory/CAMPAIGN_007_BEHAVIOR.md) are historical. The API remains `commitConfigChange` / `setExplorerLayout`. Roll back the S05 code and tests together. Installed Windows validation remains OPEN.

## S08 / S09 G12-A13 and G12-A15 — History image preview

- `extension/history-v2-cards.mjs` (`showImage`, `gallery`): ordinary preview loading announcements use the existing visually hidden treatment while the existing animation paints. The separate visible status remains available for errors and rename feedback. The provider adapter still reports its original live-preview label to existing callers, and the gallery omits that exact redundant caption and its empty layout row.
- `extension/app.css`: the preview filename and its rename label use the already packaged ReDown Geist Pixel 400 face through existing selectors in ordinary and immersive History. Controls, rename input, and Explorer styles retain their own typography. No change to preview bytes, read authority, animation, or artwork ownership.
- `node --test tests/history-unavailable-scenes.test.mjs tests/release-0327.test.mjs` passed 21/21, including the unavailable-scene budget and late/cancel paths, Basic retained/live reads, and provider authorization boundaries. Build passed. Browser font/pixel acceptance and installed Windows remain OPEN pending dedicated preview evidence. See [G12-A13–A15](laboratory/GRAFT_1.0.12.md#g12-a13--remove-redundant-history-live-image-preview-caption-open). No asset changes.

## S07 — Verified R2 folder creation and current directory refresh

- `extension/app.mjs`, `extension/explorer-layout.mjs`: More gains a keyboard-operable New Folder action; when + Right Click overflows, it sits immediately above New Folder. The same naming dialog and setup approval use the saved account/bucket/prefix and an original idempotency key. Verified mkdir refreshes the directory, tree and active query only if that scope is still current. An uncertain create disables a repeated submit in that dialog. Legacy context and keyboard entry points still reach canonical mkdir.
- `src/api/service.mjs`, `src/api/service.d.ts`, `src/explorer/r2-adapter.mjs`, `src/cloudflare/files.mjs`: `fileAction` accepts `conflict:"numbered"` for mkdir only. Existing modes retain their historical behavior. The signed Worker checks candidate object names and prefix listings, including continuation, and rechecks authority before a conditional zero-byte `.redown` marker write. It reads the exact version, size and operation metadata back. Conditional conflict can advance the number; an unconfirmed result cannot. The marker is hidden as a child object by the existing R2 adapter. Other applications can concurrently add a different key to the same prefix, so whole-prefix allocation remains non-atomic. Worker digest changes and existing Worker preparation rules apply. No fixture file, asset, or new permission.
- `src/explorer/listing-view.mjs` and `src/explorer/directory-search.mjs`: reuse the existing invalidation scopes for provider page cache entries and pending-read generations. The durable inventory is already fenced before and after canonical File API mutations. Scoped rereads use provider results. Search remains relative to the current directory.
- Baseline context mkdir passed the warm active-query journey in the controlled packaged Chromium fixture after removing its extra query submission. This does not reproduce the owner's installed report. A Miniflare workerd test exercised the signed production API and verified legacy markers, exact zero-byte bytes, collision with a file and an occupied prefix, concurrent allocation of two distinct names, reserved-name rejection, and preservation of original objects. Twelve distinct picker/provider combinations are not inferred from this fixture. Workerd and filename suites passed 10/10 and packaged Chromium 7/7. The workerd suite includes bounded existing upload routes and independently reopens named files. Live R2, installed restart/update and the owner's exact report remain OPEN. [Baseline Chromium](laboratory/agent-native/evidence/stabilization-1.0.12/s07-folder-baseline.json) · [Candidate Chromium](laboratory/agent-native/evidence/stabilization-1.0.12/s07-folder.json).
- `tests/restoration-files.test.mjs` and `scripts/test-filename-search-browser.mjs` contain the added checks. [API reference fileAction](docs/api/API-COMMAND-REFERENCE.md#fileaction) was updated with its input fingerprint. `npm run check:api-docs` verified 82 methods and 3 commands. Roll back the UI, adapter, Worker and additive API schema as one checkpoint if needed.

## S06 — Upload receipt presentation and Queue access

- `extension/app.mjs`, `extension/app.css`, `extension/explorer-upload.mjs`: group the existing paused/terminal status and controls in a single panel, with an accessible close button and one guarded 15-second idle timer. Focus, hover, hidden document and receipt actions pause time. Navigation, teardown and new job identity cancel ownership. The same journal-backed dismissal handles a click and expiry. Active upload and consent retain existing routes. Queue can explicitly reopen the exact paused batch, subject to its existing source reselection.
- `src/chrome/local-upload-files.mjs` adds receipt paging by existing journal index and per-job presentation flags in the separate metadata key range of its outcomes store. The runtime applies dismissal only to a visible paused/terminal projection with a retrievable receipt. No batch status, manifests, file outcomes, notification accounting or recovery writes changed. `extension/queue-page.mjs` exposes the existing read/download/check/resume routes using `uploadConnection`, in a section available even when the live Queue is empty.
- `scripts/test-filename-search-browser.mjs` opt-in `C2C_UPLOAD_RECEIPT=1` tested actual Chromium layout and a real 15.03-second idle timeout, focus held longer than 15 seconds, click dismissal, reload persistence, second job visibility, active progress, Queue inspection and exact exported job, and reopening paused recovery. Uses real IndexedDB with a mocked Chrome upload message port/download sink. Controlled browser passed. Upload and Queue/History suites passed 23/23. [Browser receipt](laboratory/agent-native/evidence/stabilization-1.0.12/s06-receipt.json).
- The reported 0/81 wording is produced when the live projection is paused with a known in-flight index and no verified or processed files. The displayed summary alone cannot identify the actual provider outcome or cause. The original job ID, durable job/operation receipt and provider object evidence were unavailable. Historic incident diagnosis, physical Chrome restart and actual receipt-download installation remain OPEN. Rollback can leave the presentation-only metadata stored without changing batch recovery.

## S01 — Committed notification eligibility and late delivery

- `src/chrome/local-preference.mjs`, `src/aesthetic/visual-feedback.mjs`, `extension/visual-feedback-settings.mjs`: the existing `aestheticVisualFeedbackV1` owner validates persisted notification types, handles failed verification as unconfirmed, and reads the committed write back before acknowledging it. Draft controls now announce unsaved changes. An absent key retains existing defaults. Malformed data fails closed without overwriting saved choices. Explicit samples retain their independent preview paths.
- `src/chrome/save-notice.mjs`, `extension/console-save-notice.js`: the final addressed claim checks current committed preferences before the existing page/app/Shelf render. A per-occurrence port in this existing channel clears active presentation if the worker or its port goes away, while the existing stop message remains compatible. No credential transfer. Native setup pause uses the same strict preference and retires its fixed old ID at startup. `src/chrome/preparation-notice.mjs` and `extension/background.mjs` confirm the preference at the authorized preparation snapshot boundary. No new permission, polling, or telemetry.
- Exact baseline controlled regression saw a claimed ordinary offer render after master OFF was committed while its change event was withheld. Candidate suppressed the same late confirmation and did not replay on OFF→ON. The packaged page fixture also delayed a stored OFF during artwork load and observed no HTML notice. The Shelf fixture covered committed switch withdrawal, drafts/read failure, provider authorization, debug, previews and onboarding. Five fixture Local operations preserved bytes, destination, dispatch and completion across preference changes. Native path tested with fake Chrome notification methods only. Windows/native visibility, real extension lifecycle, and the full installed producer census remain OPEN.
- `tests/graft-2-notification-settings.test.mjs` adds delayed delivery and invalid storage cases. The browser harness `scripts/test-console-save-notice-browser.mjs` now exercises ordinary Classic/Cloud events through the ordinary offer, with the separate G12-A18 upload expression verified once per eligible batch. The inherited .12 harness had treated a batch as an ordinary Cloud/Classic notice. Focused tests 26/26, packaged Console and Shelf browser suites passed. [Console evidence](laboratory/agent-native/evidence/stabilization-1.0.12/s01-console.txt) · [Shelf evidence](laboratory/agent-native/evidence/stabilization-1.0.12/s01-shelf.json).

## S02–S04 — Independent authentication notifications and reconnect

- `src/aesthetic/visual-feedback.mjs` and `extension/visual-feedback-settings.mjs`: `loginNotifications` and `authSuccessNotifications` share the existing Settings key. Both default ON on new/older records, honor their own saved false, and are independent of every ordinary choice. The two legacy fields remain normalized and persisted for compatibility. Their former auth rows were removed to avoid conflicting controls. Save Success remains the ordinary save setting.
- `src/chrome/save-notice.mjs`, `extension/console-save-notice.js`, `extension/auth-notice-renderer.mjs` (added), `extension/oh-cloud-notification.mjs`, `extension/manifest.json`: the same addressed claim channel and existing page/app/Shelf surfaces serve authentication. One bounded authentication slot per window retains the admitted occurrence and suppresses competing offers; the ordinary channel slot remains independent. Fixed bottom-right footprint, original artwork/CSS, reduced motion and no open/launch on delivery. Released claims cannot be reused after navigation, disconnect or saved OFF. Existing images/styles/modules are now accessible to the existing HTTP(S) content-script renderer; pages receive no credentials or target data. Reconnect requires an actual trusted click and the opaque, document-bound claim token. Unsupported surfaces suppress optional presentation.
- `extension/screenshot-background.mjs`, `extension/background.mjs`, `extension/app.mjs`, `extension/basic-provider-cards.mjs`: exact single-target pre-capture unavailability supplies the original operation ID and saved target only to the background action owner. Reconnect no longer opens Remotes/Shelf. Verified explicit sign-in alone can offer Good to Go or returning R2 greeting. The provider consent UI remains browser-owned, and optional presentation cannot block a sign-in. Reconnect can be cancelled through the existing auth owner, with a distinct message if Chrome keeps its dialog. The observed unavailable-screenshot route stops before PNG capture. It has no retained payload to replay, and the UI advises a new explicit capture. The same Reconnect action does not release an unrelated Basic pending save.
- `src/basic/host.mjs`, `src/basic/lib/api.js`, `src/basic/lib/auth.js`: reuse the existing provider authorization, expected identity and credential commit. The trusted Basic contract adds `auth.cancel`. It fences a late result without signing out and cannot cancel an already-started credential commit. [Basic host contract](docs/integration/REDOWN_BASIC_INTEGRATION.md).
- `extension/first-cloud-state.mjs`: a newly verified R2-first state waits for True Remote to finish or be opted out of before Your First Cloud becomes eligible. Legacy pending/suppressed R2 records retain their migration semantics. Basic-first stays on its existing path. Generic auth success has separate confirmed prior-cloud evidence. Ordinary onboarding gates remain authoritative.
- Updated tests: `tests/basic-auth.test.mjs`, `tests/first-cloud-notification.test.mjs`, `tests/graft-2-notification-settings.test.mjs`, `tests/provider-hello-notification.test.mjs`, `tests/{dropbox,google-drive,onedrive}-disconnected-notification.test.mjs`, `tests/where-did-you-go-notification.test.mjs`. The 76-test focused gate passed, with separate Basic auth tests for browser-owned Cancel and stale identity. New `scripts/test-auth-notice-browser.mjs` passed 64 DOM matrix rows over four providers, both ordinary master values, two surfaces and all auth switch combinations. It exercised protected-surface suppression, repeated original intent, cancel feedback and simulated port disconnect. [Browser result](laboratory/agent-native/evidence/stabilization-1.0.12/s02-s04-auth.json).
- Real Chrome auth window ownership across a browser update/restart, multi-window installed placement, live provider verification and full physical onboarding remain OPEN. No cloud account or provider mutations were used for this gate.

## S09 — Inherited camera, view transitions and compact portrait

- G12-A12. `extension/screenshot-page.mjs`, `extension/basic-provider-cards.mjs`, `extension/app.mjs`: connect the three Basic cameras to the same committed Default Screenshots writer. Preserve an existing exact saved provider/account/root/location. A unique verified ReDown Folder is the first selection for a provider without a saved route. Ambiguous or unavailable choices are disabled and can be resolved in Screenshots. External writes and availability changes project the committed choice, including pressed state after logout. Direct camera use does not navigate, capture, or alter the right-click preference. The browser fixture passed exact binding, failed write, keyboard, reload, logout and Settings synchronization. [Camera evidence](laboratory/agent-native/evidence/stabilization-1.0.12/s09-camera.json).
- G12-A14. `extension/app.mjs`: `show` detaches outgoing content before changing the scoped styling identity, mounts synchronous incoming views in the same turn, and displays the existing configuration progress wording through asynchronous Settings work. View epochs fence a delayed Settings reply. Cross-view Explorer navigation now uses the same teardown and mount path. The fixture tested 266 actual animation frames across named views with delayed provider/configuration reads and found no mismatched or empty frames. Observed outcomes do not establish the precise source of the owner's installed Providers-to-History report. [Frame and History evidence](laboratory/agent-native/evidence/stabilization-1.0.12/s09-views.json).
- S08/G12-A13/A15 follow-up. The packaged History fixture verified the live-caption absence, layout-free loading announcement, and loaded Geist Pixel font in immersive mode. `extension/app.mjs`, `extension/saved-media-player.mjs`, `extension/app.css` also scope the existing font to the History media filename where its header is visible.
- `extension/saved-media-player.mjs` and `extension/app.css`: verified portrait video metadata sizes only the ordinary Explorer preview with its intrinsic aspect ratio and a height cap. The same original video element and playback state survive expansion and restoration. Existing expanded dimensions, playback, provider reads and History layout are protected. Five packaged document/video gates passed, including the 320 px portrait fixture. [Media evidence](laboratory/agent-native/evidence/stabilization-1.0.12/s09-portrait.json).
- `scripts/test-alpha1-onyx-browser.mjs` adds separate camera and view/History journeys, updates the replaced provider refresh selector to the intentional camera, and asserts compact portrait dimensions with the existing expanded-player cases. Physical frame/pixel, Windows Chrome and installed shortcut coverage remain OPEN. No assets or external font request changed.

### S07/S09 follow-up

- `src/cloudflare/files.mjs` now independently checks the selected prefix immediately after marker write. A concurrent, different object or exact-name file observed at that boundary leaves the result unconfirmed. It leaves both objects intact and does not retry a possibly committed write. External writes after that check remain outside an atomic prefix guarantee.
- `src/explorer/search-file-api.mjs`, `src/api/service.mjs`, `extension/background.mjs` and `extension/app.mjs` send the verified mkdir parent through the existing filename invalidation message after the canonical write fence settles. Another matching Explorer window can refresh listing, tree and query. The originating window handles its direct response once and fences a repaint after navigation. An uncertain operation still emits invalidation without a verified reload signal. GUI window identity is transport metadata; the public RPC fields are unchanged.
- `tests/filename-search.test.mjs` checks the completion event after exact-parent invalidation. Filename gate 6/6. The preceding post-marker workerd and search gate passed 10/10 including independent marker checks and the bounded signed upload path.
- Exact baseline A14 recorded the stale Remotes heading in multiple animation frames after Settings identity changed under held reads. Candidate resampling passed. The observed reproduction is a view-transition family member; direct physical Providers-to-History acceptance is still OPEN. [Exact baseline frames](laboratory/agent-native/evidence/stabilization-1.0.12/s09-baseline-frames.json).

## S04 / S06 / S07 — Final review of races and diagnostics

- `extension/background.mjs` and `extension/first-cloud-state.mjs` use the explicit sign-in start time to distinguish earlier verified connection history from a first connection that completed during a delayed presentation read. Confirmed connection chronology and previously settled onboarding are read without delaying OAuth. `tests/first-cloud-notification.test.mjs` verifies a delayed first snapshot, confirmed older/legacy connections and previously settled tutorial state. An unknown presentation read remains quiet.
- `extension/explorer-upload.mjs` rechecks the visible/idle conditions when the timeout actually fires and holds the timer while any same-receipt check or download is still running. It retains the original receipt identity and dismissal journal. The Chromium rerun exercised dismissal at 15.017 seconds, focus pause, same-job reload suppression, active progress, a new batch, and exact Queue recovery and export.
- `src/glaciaring/catalog.mjs` registers the closed `FILE_CONFLICT_POLICY_INVALID` reason already emitted by the numbered mkdir guard. Feedback preserves the typed diagnostic. `tests/oh-cloud-notification.test.mjs` now asserts the owner-approved addressed Explorer notice, canonical Cloudflare login and successful clear across the existing current route. It retains the original artwork and accessibility checks.
- Focused auth, onboarding and diagnostics passed 131/131. Packaged Chromium passed all 64 switch/provider/surface cases and the original-intent and cancellation cases. [Receipt rerun](laboratory/agent-native/evidence/stabilization-1.0.12/s06-receipt-final.json).

## S11 — Final qualification and documentation handoff

The reviewed shipping source is `88eac432d7e4439321139a74d7f5176371a81338`. The final handoff commit adds static records and test harness changes after that pin. The shipping source digest is `b588007db898350e4d193b37c577f64bf574c54ca71c35f87772babf73f11ae0` and its Worker code digest is `9VhaQHFHJki24IA2xVpg1zni112-k1q9NdBNpA_ITGU`. The build is ReDown 1.0.12 Alpha 1, Chrome 3.35.12, extension ID `ajppphdiamdobknpamcheohmdbdbeoal`, API `3+1.1`, remote protocol `click2cloud-remote-2`. The independently recomputed runtime package tree is `f0f1a0097d4fbcf2ef26e65ee57440bc4dcf7a2592246872b06914547703e84a` with 330 members and 33,632,930 bytes. The exact baseline had 329 members and 33,590,840 bytes. The only manifest field changed is the existing web-accessible presentation resource list. Its host match patterns, all permissions, the extension key and packaged artwork bytes are unchanged. [Exact package and source-index results](laboratory/agent-native/evidence/stabilization-1.0.12/s11-package-index.json).

| Gate | Result |
| --- | --- |
| Baseline Node | `npm test` 1098/1100 and `npm run test:focused` 838/840. Both inherited stale current workings hashes and reliability version data. |
| Candidate Node, build and API | `npm test` 1107/1107, `npm run test:focused` 842/842, clean pinned install and unpacked build PASS, API docs 82 methods and 3 commands, checked operation map 11/11. |
| Legacy product browser | The exact baseline and reviewed candidate both returned the administrator install denial and stopped at the same stale `All Your Clouds. One Place.` fixture heading lookup. The historical suite and expected assertion were retained. |
| Candidate source index | 243 parsed inputs, 23 text inputs, 53,170 facts, 82 API definitions reconciled, no parse errors or duplicate fact IDs. The historical pinned reference run on the execution baseline had seven failing subtests and one error across five tests. Its historical pin remains intact. |
| Receipt recheck | Actual Chromium timed the idle panel at 15.29 seconds. The test also checks focus, immediate dismissal, same-job reload and exact Queue recovery. A controlled browser clock exercised hover, the document's hidden event, and cancellation of a pending timer on navigation. |
| Controlled History | The bounded packaged History artwork/scene case passed with provider animation budgets, teardown and existing unavailable-scene behavior. The separate G12-A13–A15 and compact video evidence stays linked under S09. |
| C007-26 bounded transfer | `node scripts/verify-python-lab.mjs --campaign-007` passed upload, download and round-trip through actual local native message framing and signed workerd/R2. Each direction independently read back 8 files and 11,374,592 bytes. Download-only wrote zero objects. There were zero live Cloudflare writes. |
| Installed Chrome | Both pins returned `UNPACKED_EXTENSION_DISABLED_BY_ADMINISTRATOR` on Linux Chromium 155.0.8059.79. The candidate used no policy bypass. Physical Windows Chrome, native notification visibility, genuine upgrade/restart, OAuth and live provider acceptance remain OPEN. |

[Gate counts and inherited failures](laboratory/agent-native/evidence/stabilization-1.0.12/s11-gates.json) · [Receipt hover, visibility and navigation](laboratory/agent-native/evidence/stabilization-1.0.12/s06-receipt-visibility.json) · [History artwork](laboratory/agent-native/evidence/stabilization-1.0.12/s08-artwork.json) · [Native transfer](laboratory/agent-native/evidence/stabilization-1.0.12/s11-c007-transfer.json) · [Installed attempt](laboratory/agent-native/evidence/stabilization-1.0.12/s11-installed.json).

- `README.md` points to the current branch authority, behavior and evidence. `1.0.9/RULE-API-REFERENCE.md` and `laboratory/agent-native/REFERENCE.md` link the current crosswalk from their pinned historical pages. `laboratory/STABILIZATION_1.0.12_ACCESS.json` gives current operation owners, routes, prior and current behaviors, revision provenance and evidence. `laboratory/STABILIZATION_1.0.12_BEHAVIOR.md` carries the finite truth table, guarded decisions and conflict register.
- `11.2026/workings/right-click-workings.json` refreshes only the current implementation source, relevant operation coverage and the new crosswalk link. The current source inventory covers 312 files. `docs/evidence/reliability-ratchet/system-map.json` is derived from the current canonical registry, diagnostics catalog and build identity. The historical workings, rule, installation and campaign evidence retains its existing pins.
- `scripts/test-filename-search-browser.mjs` adds the hover, hidden-document and stale-navigation receipt cases to the exact elapsed-time browser test. `laboratory/agent-native/notification-browser-sample.mjs` sends the existing ordinary Classic verified-save event during resource tests. A batch event deliberately selects That's ALOT! at both pinned 1.0.12 sources. The first benchmark attempt timed out on its Classic fixture assertion. The corrected benchmark exercises the same ordinary case on both pins, and separate G12-A18 coverage still tests the upload expression.
- Remaining owner incidents: the 0/81 job needs its original journal receipt and provider state. Live R2 folder verification and the owner's previously missing search result remain OPEN. Physical Windows replay of the provider transition, install/upgrade, native popup suppression and previously open website lifetime remains OPEN. Arbitrary external R2 writers remain outside an atomic prefix claim. A paused job with uncertain publication remains recoverable through its original receipt without automatic retry.

### Windows checkout and build

From a clean Click2Cloud checkout with Node.js 22 or later, use Windows Command Prompt.

```cmd
git fetch origin refs/heads/codex/redown-1.0.12-notification-explorer-stabilization && git checkout --detach FETCH_HEAD && npm ci --ignore-scripts --no-audit --no-fund && npm run build:extension
```

Open `chrome://extensions` in a profile with unpacked extensions enabled. Use Load unpacked and select `dist\click2cloud`, or reload the existing unpacked installation that already uses that path. Verify Chrome version 3.35.12 and the listed extension ID. The final handoff reports its exact commit for a reproducible detached checkout.

### Matched resource observations

The bounded resource harness recorded 12 trials for each of Local notices ON, Local notices OFF, mixed Local/remote routes, and packaged Chromium ordinary notices. Each variant had three repetitions of four operations. The baseline fixture dependency installation corrected the initial mixed-route setup failure. The table lists median wall time with observer OFF and ON for each exact pin.

| Workload | Baseline OFF/ON (ms) | Candidate OFF/ON (ms) |
| --- | ---: | ---: |
| Local notices ON | 258.78 / 244.84 | 246.96 / 269.88 |
| Local notices OFF | 231.75 / 268.79 | 245.76 / 238.85 |
| Mixed route | 217.27 / 214.39 | 215.44 / 216.43 |
| Chromium ordinary notices | 770.78 / 874.63 | 681.79 / 834.29 |

Chromium median notice latency was 14.82 / 36.00 ms on the baseline and 12.81 / 20.52 ms on the candidate for observer OFF/ON. The Chromium trial coordinator median peak RSS was 74.54 / 78.39 MiB on baseline and 74.36 / 81.16 MiB on candidate. The resource evidence preserves the separate sampled Chromium process peaks, CPU samples, throughput and fixture completion. Higher Local wall time in some variants and the observed coordinator RSS increase remain visible. Sample count, OS and transport scope leave the resource verdict INCONCLUSIVE. Installed Windows, low disk and sustained behavior remain OPEN. [Alternating matched resource receipts](laboratory/agent-native/evidence/stabilization-1.0.12/s11-resources.json).

To rerun, build both pinned checkouts with their lockfiles and invoke `node laboratory/agent-native/notification-resource.mjs <baseline-checkout> <candidate-checkout> --baseline-revision 84e97b95c9d1a24a24c8c76aef744f3c23467c3d --candidate-revision 88eac432d7e4439321139a74d7f5176371a81338 --workload <workload> --trials 3 --warmup 0 --count 4 --cycles 1 --out <receipt.json>` from the stabilization checkout.

### Reconciled Git inventory

Compared to the exact execution baseline, the final tree has 57 modified paths and 24 added paths. Scope, rationale and regression evidence are linked under the stable decisions above.

```text
M	1.0.9/RULE-API-REFERENCE.md
M	11.2026/workings/right-click-workings.json
M	README.md
A	delta.md
M	docs/api/API-COMMAND-REFERENCE.md
M	docs/evidence/reliability-ratchet/system-map.json
M	docs/integration/REDOWN_BASIC_INTEGRATION.md
M	extension/app.css
M	extension/app.mjs
A	extension/auth-notice-renderer.mjs
M	extension/background.mjs
M	extension/basic-provider-cards.mjs
M	extension/console-save-notice.js
M	extension/explorer-layout.mjs
M	extension/explorer-upload.mjs
M	extension/first-cloud-state.mjs
M	extension/history-v2-cards.mjs
M	extension/manifest.json
M	extension/oh-cloud-notification.mjs
M	extension/queue-page.mjs
M	extension/saved-media-player.mjs
M	extension/screenshot-background.mjs
M	extension/screenshot-page.mjs
M	extension/visual-feedback-settings.mjs
A	laboratory/STABILIZATION_1.0.12_ACCESS.json
A	laboratory/STABILIZATION_1.0.12_BEHAVIOR.md
M	laboratory/agent-native/REFERENCE.md
A	laboratory/agent-native/evidence/stabilization-1.0.12/s01-console.txt
A	laboratory/agent-native/evidence/stabilization-1.0.12/s01-shelf.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s02-s04-auth.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s05-divider.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s06-receipt-final.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s06-receipt-visibility.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s06-receipt.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s07-folder-baseline.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s07-folder.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s08-artwork.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s09-baseline-frames.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s09-camera.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s09-portrait.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s09-views.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s11-c007-transfer.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s11-gates.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s11-installed.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s11-package-index.json
A	laboratory/agent-native/evidence/stabilization-1.0.12/s11-resources.json
M	laboratory/agent-native/notification-browser-sample.mjs
M	reasons/thissucks.md
M	scripts/test-alpha1-onyx-browser.mjs
A	scripts/test-auth-notice-browser.mjs
M	scripts/test-console-save-notice-browser.mjs
M	scripts/test-filename-search-browser.mjs
M	src/aesthetic/visual-feedback.mjs
M	src/api/config.mjs
M	src/api/service.d.ts
M	src/api/service.mjs
M	src/basic/host.mjs
M	src/basic/lib/api.js
M	src/basic/lib/auth.js
M	src/chrome/local-preference.mjs
M	src/chrome/local-upload-files.mjs
M	src/chrome/preparation-notice.mjs
M	src/chrome/save-notice.mjs
M	src/cloudflare/files.mjs
M	src/explorer/directory-search.mjs
M	src/explorer/listing-view.mjs
M	src/explorer/r2-adapter.mjs
M	src/explorer/search-file-api.mjs
M	src/glaciaring/catalog.mjs
M	tests/basic-auth.test.mjs
M	tests/dropbox-disconnected-notification.test.mjs
M	tests/filename-search.test.mjs
M	tests/first-cloud-notification.test.mjs
M	tests/google-drive-disconnected-notification.test.mjs
M	tests/graft-2-notification-settings.test.mjs
M	tests/image-gallery.test.mjs
M	tests/oh-cloud-notification.test.mjs
M	tests/onedrive-disconnected-notification.test.mjs
M	tests/provider-hello-notification.test.mjs
M	tests/restoration-files.test.mjs
M	tests/where-did-you-go-notification.test.mjs
```
