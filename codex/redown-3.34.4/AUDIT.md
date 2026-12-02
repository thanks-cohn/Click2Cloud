# ReDown 3.34.4 reliability checkpoint

The package is installable and identified below. Automated qualification is **partial**. Installed Chrome verified the populated upgrade, Shelf behavior, and a bounded replacement on a real Chrome Identity flow with a loopback provider. Repeat Connect on Google’s actual Chrome-profile consent UI, redirect-heavy live providers, and recovery of the original Windows profile remain open. Physical Windows, live provider acceptance, and release designation are owner gates.

| Build identity | Value |
| --- | --- |
| Branch and assignment tip | `codex/redown-3.34.4`, initial assignment tip `d281af2f6344a85344f436d8e7711eddc2cc1c7f` |
| 3.34.3 comparison | Evidence `d970d9e86ccfb03d4357b7613c5bc210cf3fe924`, runtime `d4924354c4d49e549f404cb55d055e5e884bac39` |
| Exact 3.34.4 runtime | `9a7755305fe7b718d89eff92732512ad0d200a61` |
| Manifest and extension ID | `3.34.4`, `ajppphdiamdobknpamcheohmdbdbeoal` |
| Source SHA-256 | `918503562379300d13ce118bedafdf063c17eadf6e8d67bffd503d3ffeded735` |
| Deployed Worker SHA-256, base64url | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` |
| ZIP SHA-256 | `d0ceb6685d8bf12e35e1d7e44b7a3e619d5008453b02af3b2d8db86f53d499e1` |
| Package | 820,019 bytes, 247 files. [Unpacked extension ZIP](package/redown-3.34.4-9a77553.zip) · [SHA-256](package/redown-3.34.4-9a77553.zip.sha256) |

## Findings and qualification

| Gate | Result and boundary |
| --- | --- |
| A1 · Storage permission and upgrade | **PASS, installed Chrome.** Exact archived 3.34.3 replaced at the same unpacked path in the same populated profile. Same origin, ID, signed-out provider binding, History/Queue records, CURRENT settings and destinations, recovery provenance, a remote receipt, Gallery bytes/revision and a custom shortcut survived. Read views and persisted shortcut edits worked afterward. Installed permission was reported present. `navigator.storage.persisted()` returned false in that run. This is a separate API observation. Chrome documents the extension permission as protection from normal quota restrictions and eviction. [Installed Shelf](evidence/shelf-installed.json) · [Chrome storage and cookies](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies) |
| A1 · Recoverable storage failures | **PASS, production modules with injected faults and installed Shelf with a disposable Profile.** Baseline History stale handle returned `InvalidStateError` twice after a forced close. Candidate reopened, preserved the sentinel, rolled back an aborted write and accepted a fresh write. Repeated blocked History opens shared one draining request. CURRENT retained establishment and rejected actually missing established data. In the installed Shelf a transaction-start failure followed by an open rejection produced an unavailable message. After restoring the boundary the existing History search refreshed the sentinel in the running Shelf. Queue, Settings and reopening the Shelf also worked. In-place extension Reload was exercised in the upgrade. Test fixtures did not exhaust a physical disk or inject storage faults into a live provider save. [Engineering](evidence/engineering.json) · [Installed Shelf](evidence/shelf-installed.json) |
| A1 · Original low-disk failure | **NOT_TESTED, owner Windows.** The reported 0 free bytes and later 951,541,760 free bytes prove disk pressure. The original profile’s missing established configuration and inaccessible History/Queue do not establish eviction, corruption, or the stale-handle mechanism. Chrome’s permission cannot reconstruct lost records or make writes succeed on a full disk. |
| A1 · Connect, logout, account binding | **PASS for focused fixture cases. PARTIAL for actual Chrome.** Basic and Cloudflare coalesced four explicit retries where the exact popup was provable. Logout and stale callbacks were tested in provider-specific fixtures. Real Chrome for Testing exposed the exact loopback popup, rejected its original browser promise on close, and delivered the replacement callback. An unrelated page remained open. A Google profile picker is Chrome-owned. A provider window may navigate away from the exact URL before retry. Chrome offers no general flow cancellation handle. In those cases the UI gives an actionable close-and-retry message, keeps the browser request separate from its ability to publish, and starts no overlapping interactive request. A stored browser lease after cold restart can conservatively delay retry until it settles or expires. [Chrome popup evidence](evidence/chrome-auth-popup.json) · [Identity reference](https://developer.chrome.com/docs/extensions/reference/api/identity) |
| A1 · Dropbox HTTP 409 | **PASS for controlled response diagnostics. NOT_TESTED for original 409.** The three upload stages were separately rejected once with 409. Published status remained unproven on finish. The tests assert exact stage, allowlisted tags, an optional 32-hex-character request ID, sanitized output, and zero automatic replay. Existing transfer timing evidence carries the request stage/failure. The specific endpoint, cause, latency and publication history of the owner’s earlier event are unknown. [Dropbox error guidance](https://developers.dropbox.com/error-handling-guide) |
| A1 · Basic request privacy | **PASS for fixture request bodies and adapter source.** Basic sends authorized byte/file metadata without the page/source URL, and sets `referrerPolicy: 'no-referrer'`. File content and filenames can themselves reveal provenance. No live traffic capture or owner data was collected. |
| A2 · Shelf navigation | **PASS for tested widths, focus, default placement, custom placement and one theme transition.** Flex growth distributes spare space while preserving intrinsic minimums and measured ordered overflow. The installed fixture ran repeated width changes, focus movement into/out of More, navigation settings and preview geometry. Full physical resize, every theme/zoom combination and OS accessibility remain open. [Installed Shelf](evidence/shelf-installed.json) |
| Part B isolation | The ZIP comprises the builder’s manifest, runtime files and API schema only. The sorted archive has byte-for-byte equality with the build and contains no research path. The Worker digest is unchanged. |

## Build and replay

Use Node.js 22+, Python 3.10+, and Git. On Windows CMD in a new checkout:

```cmd
git clone --single-branch --branch codex/redown-3.34.4 https://github.com/thanks-cohn/Click2Cloud.git ReDown-3.34.4
cd ReDown-3.34.4
git checkout --detach 9a7755305fe7b718d89eff92732512ad0d200a61
npm ci
npm run build:extension
```

Use the included ZIP or point Chrome’s **Load unpacked** at the folder containing `manifest.json`. For upgrade or rollback, close Chrome, keep the same profile and unpacked path, and retain the old files in a separate folder. Replace the package contents, reopen Chrome, and use **Reload** on the existing extension card. Compare ID and version before saving. Validate the SHA-256 before install, for example with `certutil -hashfile redown-3.34.4-9a77553.zip SHA256`. Rollback affects the local app version. Verified writes remain at the providers.

On Linux, use disposable profiles created by the harness, Chrome for Testing 143.0.7499.4, and a separate X11 display per native fixture. The Chrome closing probe uses no third-party credentials. The observed workspace had approximately 63 GB available at package creation. Browser quota estimates are distinct from disk capacity.

- `npm test` and `npm run check:api-docs`. Focused storage and authorization replay with `node --test tests/redown-3344-storage.test.mjs tests/basic-auth.test.mjs tests/basic-providers.test.mjs tests/nov07-auth-shelf.test.mjs tests/oauth-v3p1.test.mjs`.
- Extract the 3.34.3 and 3.34.4 ZIPs to different fixture directories. Run `node scripts/test-redown-3343-shelf-installed.mjs` with `C2C_CHROME_EXECUTABLE`, `REDOWN_SHELF_PACKAGE` set to the candidate, `REDOWN_SHELF_BASELINE` set to the archived 3.34.3 build, and `REDOWN_SHELF_EVIDENCE` set to a fresh JSON path.
- Run `node scripts/test-redown-3344-chrome-auth-popup.mjs` with the same executable and `REDOWN_SHELF_PACKAGE`. Optionally set `REDOWN_AUTH_EVIDENCE`. The proof uses the exact packaged close helper with a separate disposable MV3 extension.
- Use `node scripts/test-screenshot-basic-installed.mjs` under X11 with Python Xlib, ImageMagick and Tesseract. Add `C2C_PROVIDER_LOGOUT=1 C2C_HELD_CLOUDFLARE_REFRESH=1` for scoped logout and held refresh, and `C2C_SCREENSHOT_UPGRADE_BASE` for a same-profile Google upgrade check.
- Use `node scripts/test-right-click-readiness-browser.mjs` with `C2C_RIGHT_CLICK_PACKAGE_ROOT` set to the extracted package and `REDOWN_NATIVE_INPUT=1 REDOWN_RIGHT_CLICK_MODE=virgin REDOWN_FIRST_IMAGE=1 REDOWN_PREPARATION_TRIGGER=close` for the actual native menu with a disposable network fixture.

## Owner acceptance

Use a backed-up disposable Windows Chrome profile and disposable destinations. Record actual free bytes before and after test work. For each provider, connect once, then cancel a new reconnect, then immediately reconnect. During a held sign-in, press Connect twice and in a separate run four times. Record prompt count, exact result on the Shelf, and whether a replacement can open on the same physical click. Repeat with Refresh, Shelf closure/reopen, explicit logout, and a cold service-worker restart. Use a harmless file from another connected provider to verify isolation. Check that an admitted save for account A cannot follow an account B reconnect. Inspect the same operation receipt and provider object bytes. Repeat Google with a signed-in disposable Chrome profile and a virgin one to distinguish Chrome profile requirements from extension grant failures. No new OAuth scopes or client registration were introduced.

Check actual right-click and screenshot on Windows, file previews and navigation at narrow/expanded widths and larger text. For the original stuck profile, preserve it first and use read-only engine health and recovery inspection. Record sanitized missing/available status, free bytes and operation code only. For a recurring Dropbox 409, keep the sanitized stage, status, tag, request ID and verification outcome, and inspect the provider before starting another save. No profile copy, token, raw provider response, or private source URL belongs in shared evidence.

[Change ledger](CHANGE_LEDGER.md) · [Deliverable inventory](DELIVERABLES.md)
