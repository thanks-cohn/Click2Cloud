# ReDown 3.34.9 customer journeys

[Binding assignment](CODEX_REQUEST.md) · [Qualification](AUDIT.md) · [Deliverables](DELIVERABLES.md)

## Engineering replay

Run `npm ci`, `npm test`, `npm run check:api-docs` and `npm run build:extension`. The scope and exact result for each run are in the audit. For installed Linux checks, use a disposable Chrome profile with a working X11 display, Python Xlib, ImageMagick and Tesseract. Set `C2C_CHROME_EXECUTABLE` to the Chrome binary and use `C2C_CHROME_CDP_INSTALL=1` for current Chrome. The installed fixture binds provider and content hosts to an isolated HTTPS server and controls the identity response. The Local test verifies actual browser-issued files on disk and captures the native screenshot bytes independently.

| Journey | Replay |
| --- | --- |
| Google five cancel/reconnect cycles, stale worker marker, explicit repeat clicks, timeout, Refresh and late callbacks. OneDrive/Dropbox controls. | `node --test tests/basic-auth.test.mjs tests/basic-destinations.test.mjs` |
| Flat provider actions, real native menus and provider fixture publications, held folder preparation, separate screenshot choices, Automatic fallback/recovery and folder/root convergence. | `C2C_BASIC_DESTINATIONS=1 node scripts/test-screenshot-basic-installed.mjs` |
| Installed Shelf Connect and retry while controlled Chrome identity and PKCE window results settle. | `C2C_AUTH_RETRY_ONLY=1 node scripts/test-screenshot-basic-installed.mjs` |
| Actual virgin Local native image, both screenshot commands and disk bytes, Dropbox-connected and signed-out Local, one mixed remote publication, restart, Downloads UI paging. | `C2C_LOCAL_DOWNLOADS_ONLY=1 node scripts/test-screenshot-basic-installed.mjs` |
| Native download lifecycle and pagination boundaries, pending vs complete, restart before ID persistence, cancel/interruption, duplicate callbacks, remote accounting separation and a simulated exhausted remote outcome. | `node --test tests/local-save-downloads.test.mjs tests/screenshot.test.mjs` |
| Existing Workerd/R2 save media and results through Simple, Narrow and Depth. | `C2C_REPLAY_BUILD=dist/click2cloud node scripts/replay-reconstruction-media.mjs` |
| Existing R2 and independent Basic outputs, held refresh, explicit targets, mixed batches and restart. | `C2C_SCREENSHOT_SKIP_BASIC=1 C2C_HELD_CLOUDFLARE_REFRESH=1 node scripts/test-screenshot-basic-installed.mjs` |
| Queue and remote History, output retry, retained original bytes and download/ZIP readback. | `C2C_SCREENSHOT_QUEUE_ONLY=1 node scripts/test-screenshot-browser.mjs` |
| Same-profile upgrade with existing provider authorization, rules and receipts. | Point `C2C_SCREENSHOT_UPGRADE_BASE` to the unpacked exact 3.34.7 runtime and run `C2C_SCREENSHOT_BASIC_ONLY=1 node scripts/test-screenshot-basic-installed.mjs`. |

## Physical Windows and live provider acceptance

Use the package identified in Deliverables and record the exact extension version, runtime revision, ZIP SHA-256, Chrome version and Windows version. Use an owner-approved profile and destinations. Preserve the profile and previous package for a same-profile upgrade rehearsal.

1. From a fresh profile, open a public test image and choose **Local** in Chrome’s native right-click menu. Verify the bytes in Chrome’s configured downloads folder and the completed entry in **Downloads**. Check that **Local** is available in the screenshot rule and default selectors before connecting a provider. Select it explicitly and exercise both existing shortcuts. Inspect Downloads after a browser restart.
2. Connect one authorized provider, preferably Dropbox or Google Drive. Verify its single native right-click action in the applicable contexts. In **Settings → Right-Click Menu**, switch its ordinary destination between **ReDown Folder** and **General Cloud**, then verify the actual location, exact bytes and requested/actual receipt. Repeat with another provider and a deliberate duplicate. Verify the existing Simple, Narrow and Depth choices and R2 route as applicable.
3. Select both explicit cloud location intents for the same Basic account. Verify two files when locations differ and one physical publication when they converge. Change the ordinary preference and verify the explicit screenshot destinations, and verify that Automatic uses its folder-first same-account policy. Test Local plus one remote output in a capture. Check one Local Downloads record, the remote output and the corresponding remote verification count.
4. On the approved Google Drive profile, exercise five cycles of closing or declining Chrome’s prompt, then pressing Connect again. Exercise repeated Connect, Refresh, timeout, browser restart and a verified subsequent Drive save. Check that unrelated tabs stay open and OneDrive still reconnects and saves. Record which Chrome UI appeared and whether Chrome settled the original request. If it persists, record the exact message and effect of dismissing its own prompt or signing into the Chrome profile.
5. Verify one Local and one existing cloud save after logout/reconnect and a populated 3.34.7 upgrade. Test Local interruption or cancellation through Chrome Downloads. Completed records should remain a historical account of the last known path. Verify Downloads pages, unchanged remote History, and existing Queue, previews and R2 functionality.

Physical Windows and authorized live-provider sign-off require the owner’s explicit acceptance of the exact artifact. Prior owner reports of the first-provider delay and Chrome crash are indexed in the audit.
