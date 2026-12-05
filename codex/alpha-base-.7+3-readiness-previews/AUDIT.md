# ReDown 0.3.32.9 readiness and screenshot preview audit

Runtime `94e2800965f204e01365e94b14155ddec4386a1d` on `alpha-base-.7+3-readiness-previews`, descended from exact Base V2 `a6145ec11e232b1b3ba27b7f30bb9dd4b38bd116` (0.3.32.7). The owner’s later version correction governs this build. The branch’s assignment and companion documents retain their original wording.

- Installed Chrome for Testing 143.0.7499.4 reported version and version name **0.3.32.9**, matching the running build metadata and the version displayed in Chrome’s extensions page.
- Extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. Source SHA-256 `b5685a79e558dc80aa47f359f4a2dbf4af1259536d667a811ce3f9890df18b7e`. Worker digest `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` (SHA-256, base64url). The Worker digest, extension ID, OAuth registration, API and storage schema versions match Base V2.
- [Unpacked extension ZIP](package/redown-0.3.32.9-94e2800.zip) · ZIP SHA-256 `845d349d6482bd33e0b6e1bcb914bfcd2939f8513d5259b031469e93538a4756` · 814,672 bytes.
- [Sanitized test receipts](evidence/fixture-results.json)

## Installation

From Windows CMD with Git and Node.js 22+ installed, use a directory where `Click2Cloud-0.3.32.9` does not exist.

```cmd
git clone --single-branch --branch "alpha-base-.7+3-readiness-previews" https://github.com/thanks-cohn/Click2Cloud.git Click2Cloud-0.3.32.9 && cd Click2Cloud-0.3.32.9 && git checkout --detach 94e2800965f204e01365e94b14155ddec4386a1d && npm ci && npm run build:extension
```

Enable Developer mode in `chrome://extensions` and select `Click2Cloud-0.3.32.9\dist\click2cloud` with **Load unpacked**. For an in-place upgrade using the existing unpacked path, replace that folder’s build files, then click **Reload** on ReDown’s card. The upgrade fixture observed mixed manifest and service-worker versions when switching paths with a previously installed profile. The supported reload procedure brought the displayed version and running metadata into agreement while preserving profile data.

## Readiness findings

Base V2 used `product.defaultTarget` for ordinary menu routing and for Cloudflare’s initial setup. It also required empty extension configuration during admission and could reject a populated R2 account without `redown` even after permitted login. A matched installed Base V2 fixture connected Google Drive, retained its screenshot assignment, then signed into a populated R2 account. Setup reported `CHOOSE_DESTINATION` before bucket creation or Worker deployment. The candidate used the same login and inventory boundary, created one private `redown`, acknowledged the actual native route and verified the first original image at its exact destination.

The original owner report was a different sequence. The generic “Prepare this destination in Remotes before saving” notification covers several Worker and readiness codes. Base V2 installed controls saved successfully during approved virgin preparation and through authorized Simple, Narrow and Depth routes. No original diagnostic or owner profile was available to distinguish a missing approval, exact-route readiness, an unselected target, or native acknowledgement. The owner’s historical failure and its recovery by assigning a routing default remain **NOT_TESTED** in the owner’s profile.

## Default and routing ownership

| Consumer | Base V2 and candidate behavior |
| --- | --- |
| `src/api/config.mjs`, `src/persistence/current-store.mjs` | Preserve the exact nullable routing `defaultTarget`, Quick normalization and existing explicit make/clear/remove behavior. Persist Cloudflare account selections in the existing CURRENT product transaction. The account deterministically identifies `cloudflare:<account>/redown/` at the root. Clearing routing intent leaves independent pending setup and provider selection intact. |
| `src/cloudflare/onboarding.mjs` | Default-requiring setup and readiness use the exact authorized account’s private `redown`. Admission uses the existing setup pointer, account approval, session, revision and target fences. Legacy approval remains scoped to its original operation. Expanded creation authority for populated inventory comes from newly disclosed login or explicit setup approval. Existing private `redown` is verified and reused. A newly recreated bucket requires fresh readiness proof. An unverified or public bucket blocks initial setup. |
| `extension/background.mjs` | Approved initialization and the original save continuation share the durable setup ledger. Setup completion checks the current enabled and visible row’s Chrome acknowledgement before telling the Shelf it can save. The exact route reauthorizes at dispatch and retains its original source, target and operation ID across bounded recovery. |
| `src/api/service.mjs`, `src/core/menu-spec.mjs`, `src/core/engine.mjs`, `src/core/composite-menu.mjs` | Existing Flat/Quick/Home placement, provider actions, confirmation and routing use the user’s saved menu configuration. The new Cloudflare selection is independent of these routing inputs. On fresh Cloudflare onboarding the existing Simple destination owner registers a route. Existing custom, hidden or removed routes retain their choices. |
| `extension/app.mjs`, Explorer file actions and Queue retries | Preference editing and remembered Explorer locations keep their original routing meaning. Exact uploads, downloads, native selections and retries retain their own target. The Cloudflare consent disclosure reflects private `redown`, its Worker and the small retained verification object. |
| `src/manifest`, CURRENT backup and recovery | Portable manifests carry the user’s menu and routing preference. CURRENT snapshots carry the provider selection with the product record. Existing setup approval remains local and account-bound across restore. A transferable configuration provides no authority to provision or write. |
| `src/screenshot/rules.mjs`, `src/screenshot/connections.mjs`, `src/screenshot/capture.mjs` | Screenshot defaults, dismissal, exact website rules, one-off targets, connection chronology and existing automatic fallback use their own state. Automatic suggestions continue to come from connection metadata. Destination selection makes no R2 discovery request for Basic providers. |

## Screenshot previews

`extension/history-v2-cards.mjs` now admits verified Basic screenshot rows to the existing History thumbnail and Immersive View. `extension/basic-history-preview.mjs`, `src/basic/lib/api.js`, `src/basic/lib/history-preview.js` and `src/basic/providers/index.js` use the actual retained screenshot receipt. Reads bind the original provider, authorized account, drive or namespace when applicable, exact object ID, byte count and SHA-256. Dropbox offers explicit file-read consent on user action for that exact saved account and namespace. No permission prompt occurs merely from listing History. Existing per-Shelf cancellation, request caps, lazy loading and URL cleanup apply. Missing, changed or unreadable content leaves verified save history and available save/download controls intact.

| Provider | Supported screenshot preview boundary |
| --- | --- |
| Cloudflare R2 | Existing 4 MiB thumbnail and 12 MiB expanded read, exact bucket/key and provider object/byte proof. Existing verified download remains available independently of preview. |
| Google Drive | Existing account-bound Drive read scope and up to 4 MiB of original PNG. |
| OneDrive | Existing file-read authorization, exact account and drive root, up to 4 MiB of original PNG. |
| Dropbox | Exact original account and namespace, user-approved `files.content.read`, up to 4 MiB of original PNG. |

Basic ordinary image previews still have their existing 256 KiB retained-image cap. Basic screenshot previews read verified objects live and work after original capture-cache expiry. The 12 MiB screenshot upload limit is unchanged. Images beyond reader limits, with unavailable bindings, invalid headers, unsupported dimensions, failed decode or denied access show a preview limitation and keep the recorded write outcome.

## Qualification checklist

| Acceptance | Result and recorded evidence |
| --- | --- |
| Engineering regression suite | **PASS**. Exact Base V2 921/921. Candidate 925/925. |
| P0 first-login native availability | **PASS** on the five installed login-order fixtures. Empty R2, populated R2 without `redown`, existing private `redown`, and public conflict covered. Native ACK, original bytes, one publication, and exact destination recorded. Closed Shelf during held preparation and original-save cold restart covered. |
| Independent defaults and routing | **PASS** in focused transaction, scope and installed route controls. Existing custom and hidden routes preserved in fixtures. Explicit root and archive/folder native saves verified. Focused CURRENT fixtures restored both selections from an encrypted backup, cleared the routing default independently, selected a second authorized account without changing existing routes, and fenced the revoked account before network use. A deleted provider default under retained creation approval was recreated and freshly probed. The exact explicit route first reported the missing bucket without substituting a destination. Reference owner-profile default transition remains **NOT_TESTED**. |
| Preview and shortcut coverage | **PASS**. All four providers, both native shortcuts, thumbnail, Immersive View, original-byte proof and restart after cache expiry. Also compare missing/replaced/read-denied previews and the cancellation, same-size content replacement, size and root fences. |
| Installation and in-place upgrade | **PASS** for same-ID installed Basic profiles upgraded from exact Base V2 with existing screenshot receipts, authorization and thumbnail proof. A prepared Cloudflare Base V2 profile retained its exact native route, legacy routing default and verified receipt while gaining the provider selection. Fixture counts showed zero extra bucket creates, Worker deployments or readiness probes. Upgrades of a live Windows profile with custom R2 infrastructure remain **NOT_TESTED**. |
| Ordinary save and media, uploads/downloads, Explorer and Queue | **PASS**. Actual native Simple, Narrow and Depth regressions, ordinary media Workerd replay, local transfer browser fixtures and R2 History/Queue replay. |
| R2/Worker production behavior and physical Windows | **NOT_TESTED**. The fixtures used isolated provider HTTPS responses and local Workers/R2. Live Cloudflare, Drive, OneDrive, Dropbox and owner Windows acceptance remain open. |

## Survivability

| Injected fault | Expected survivors | Evidence and recovery | Result |
| --- | --- | --- | --- |
| No Cloudflare account, R2, default or Worker | Basic sessions, native saves, both screenshot shortcuts, History and previews | All three fresh Basic profiles verified an ordinary right-click image, both screenshot shortcuts, each stored PNG and History previews. Zero Cloudflare requests. Settings and Remotes passed an independent installed smoke replay. | **PASS** |
| Cloudflare pending, declined or unavailable | Basic routes and existing assignments | Basic native save and screenshot routes passed during active R2 faults. The installed public conflict stopped setup with zero mutations. Inactive R2, absent consent, missing scopes and wrong-account checks passed in the engineering suite. Installed declined, 401 and revoked-session combinations remain **NOT_TESTED**. | **PASS** |
| Cloudflare R2 request held and then denied | Healthy screenshot outputs and ordinary native saves while the request is pending | Google Drive and Dropbox verified exact screenshot outputs before the held R2 PUT returned. A separate native Drive image saved and appeared verified during the hold. The final screenshot states were blocked, confirmed and confirmed. | **PASS** |
| Cloudflare preview read unavailable | Healthy History metadata and independent Basic thumbnail and Immersive View | An R2 row retained verified status and showed reconnect feedback. The Drive thumbnail and Immersive View independently matched the screenshot hash during the outage. | **PASS** |
| Cold start with Cloudflare pending or failing | Basic native and screenshot actions and existing receipts | The all-Basic-first R2 save resumed the original intent after restart. A separate cold start with continued R2 outage retained the Dropbox default and verified an ordinary native Dropbox image and screenshot. | **PASS** |
| Simultaneous R2 and optional preview or diagnostics failure | Other previews and exact saves, with verified History intact | A held R2 upload and denied Drive preview left the second Basic output’s Dropbox preview and Immersive View usable. Recorder failure passed the engineering controls for independent History and completion. | **PASS** |
| Cloudflare fault removed | Exact affected route recovers, healthy siblings stay verified | Existing bounded continuity and read-only checks, no replay of uncertain writes. Mixed fixture recovery and separate verified R2 retry control. | **PASS** |

The evidence bounds these findings to the cases run. Aged live credentials, browser-wide storage failures, installed multi-account switching with a real provider grant, a deliberately lost ACK in installed Chrome and a populated owner profile restored from backup remain **NOT_TESTED**. The test ledger records gates at their demonstrated level. The changes are limited to Cloudflare readiness, ordinary screenshot previews and their qualification. All provider-side mutations were confined to isolated fixtures.


## Replaying the fixtures

Run `npm ci && npm run build:extension && npm test` at the runtime commit. The installed scripts use Chrome for Testing, a disposable Linux X11 display, Python Xlib, ImageMagick and Tesseract. Set `DISPLAY` and `C2C_CHROME_EXECUTABLE`. Use one native-input script per display.

- `scripts/test-right-click-readiness-browser.mjs` with `REDOWN_NATIVE_INPUT=1` covers the ordinary menu modes. For first login, set `REDOWN_RIGHT_CLICK_MODE=virgin` and `REDOWN_FIRST_IMAGE=1`. Set `REDOWN_BASIC_FIRST` to `google`, `onedrive`, `dropbox` or `google,onedrive,dropbox`. Use `REDOWN_R2_INVENTORY=populated`, `private` or `public` to exercise inventory boundaries. Set `REDOWN_VIRGIN_RESTART=1` for the original-intent restart case.
- `scripts/test-screenshot-basic-installed.mjs` covers Basic-only and mixed captures. Set `C2C_SCREENSHOT_UPGRADE_BASE` to the separately built Base V2 unpacked path and `C2C_SCREENSHOT_BASIC_ONLY=1` for profile upgrades. The Cloudflare upgrade uses the right-click script with `C2C_RIGHT_CLICK_PACKAGE_ROOT` set to Base V2, `C2C_RIGHT_CLICK_UPGRADE_ROOT` set to the candidate and the virgin-mode settings above.
- `C2C_SCREENSHOT_QUEUE_ONLY=1 node scripts/test-screenshot-browser.mjs` exercises R2 receipt checks, retries, downloads, previews and archive export. One intermediate run timed out on transient receipt-check feedback. The final replay passed, including the read-only receipt and exact retry assertions.
