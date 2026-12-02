# ReDown 3.34.7 customer journey evidence

Use isolated fixture accounts and disposable browser profiles. See [AUDIT.md](AUDIT.md) for the exact current results and [DELIVERABLES.md](DELIVERABLES.md) for candidate revisions.

| Journey | Replay |
| --- | --- |
| Separate General Cloud and ReDown Folder identities, legacy cards, round trip, both dedup settings | `node --test tests/basic-destinations.test.mjs tests/screenshot.test.mjs` |
| Folder creation, simultaneous initiation, readback after a lost response, ambiguity and denied creation | The same focused suite exercises the existing provider adapters, account-scoped readiness and actual fixture folder/object inventories. |
| Safe fallback, exact bytes, lost successful acknowledgment, same-target recovery and one provider count | The focused suite verifies file inventory and original bytes, original write fences and restart readback. Installed fixtures check one existing verified operation count after recovery. |
| Native Chrome menus, actual shortcuts, two GUI destinations, scoped provider files, restart and trusted readback | Built package with Chrome for Testing 143.0.7499.4, X11/XTest, Python Xlib, ImageMagick and Tesseract. Run `C2C_BASIC_DESTINATIONS=1 node scripts/test-screenshot-basic-installed.mjs` with `C2C_CHROME_EXECUTABLE`. Set `C2C_SCREENSHOT_PROVIDER` for a single provider and `C2C_SCREENSHOT_EVIDENCE` for sanitized JSON. |
| Neighboring R2, native modes, media, Queue and History | `npm test` and `npm run check:api-docs`. Run the installed harness with `C2C_SCREENSHOT_SKIP_BASIC=1 C2C_HELD_CLOUDFLARE_REFRESH=1`. Use `C2C_SCREENSHOT_QUEUE_ONLY=1 node scripts/test-screenshot-browser.mjs` for the exact bytes, History Download and ZIP controls and `C2C_REPLAY_BUILD=dist/click2cloud node scripts/replay-reconstruction-media.mjs` for media through Simple, Narrow and Depth. |
| Installed authorization and upgrade | Run the installed harness with `C2C_AUTH_RETRY_ONLY=1`; run it with `C2C_SCREENSHOT_BASIC_ONLY=1` and `C2C_SCREENSHOT_UPGRADE_BASE` pointed at the unpacked exact 3.34.4 package for the three populated same-profile upgrade cases. |

## Owner acceptance

Physical Windows and authorized live Google Drive, Dropbox, OneDrive and R2 testing are pending. In a disposable owner-approved profile, exercise native right-click in the supported modes and both registered commands. Confirm root versus standard folder through each provider, compare byte digests and counts, inspect receipts, verify a deliberate repeat, test expected authorization cancel/reconnect, and repeat after browser restart. Record the precise runtime, package hash, outcomes and any unresolved cases. Owner acceptance must identify the exact tested package.
