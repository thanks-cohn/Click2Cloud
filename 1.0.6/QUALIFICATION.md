# Qualification and build reference

**Runtime commit** `26f73e4e22df0e5ab973439629ac0ff40f831f02` on `1.0.6`

**Build** ReDown `1.0.6`, Chrome manifest `3.35.6`, extension
`ajppphdiamdobknpamcheohmdbdbeoal`. Packaged source digest
`c4dc7214fbf057a2abaa53d424ff23164f536d738cd724b9df6939e3645ee52c`.

**Unpacked build archive** `ReDown-1.0.6-26f73e4-Chromium.zip`.
SHA-256 `76a830c0a41321aaa4a3a2542d8e5149a327dc179f76dbba100dfc74379c0d1c`.

**Comparison package** Production source at the approved work order
`492bb5670d0214fafb5243c0804c6de54cd180a7`, identical to
`d2968ccfb8313d77df7d2915e13d4a11f26f1aef` apart from the work order document.
Product `1.0.5`, Chrome manifest `3.35.5`, packaged source digest
`3bab058ad0017d62b55986779edb131d3ec08dcb70d46feb9ef4d9d3ee16f3d4`.
The Cloudflare Worker digest in both builds is
`ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI`.

## Qualification ledger

| Gate | Result | Evidence |
| --- | --- | --- |
| Build and local typed registry | PASS | Package validation, extension ID, manifest, Worker digest and 82 callable API methods verified. |
| Node regression suite | PASS | Candidate 1,013/1,013. Baseline 1,004/1,006, with existing reliability ownership and workings hash-map drift. |
| Healthy native context-menu output | PASS, baseline and candidate | Same fixture image saved to disk via the rendered Chrome context menu. Both builds produced 290 bytes with the same SHA-256. |
| Healthy screenshot shortcut | PASS, baseline and candidate | Same native shortcut and explicitly selected Local target. Both builds produced the same 7,700-byte PNG and SHA-256. |
| Baseline catastrophic configuration loss | REPRODUCED | Same-package production bootstrap showed the existing recovery card and missing CURRENT. No embedded operational reset available. |
| Genuine Chrome Side Panel | PASS for context and ordering | The browser exposed a real SIDE_PANEL context. Remotes placed recovery beneath Cloudflare, diagnostics began collapsed, and the same document completed recovery via the normal trusted runtime channel. |
| Complete CURRENT database loss | PASS | Real installed Chromium with a disposable database deletion. Same extension worker and Shelf returned to Onyx and Local. Durable Chrome ACK advanced from generation 1 to 3. |
| Missing CURRENT records and connected providers | PASS | Disposable Google and Dropbox provider sessions. The existing Chrome menu and screenshot rule resolved only to Local during recovery. The fixture server received zero provider requests in the recovery and local-save window. |
| Missing subset of settings, complete journal and stale revisions | PASS | Store fixtures distinguish matching complete journal restoration from packaged replacement. Valid partial preferences survive. A stale caller cannot write at the superseded revision. |
| Storage blocked, later retry | PASS | An injected storage read fault was diagnosed as blocked in the installed candidate. Model execution verifies no database was created and retry succeeds once reads work. |
| Same-session Chrome acknowledgement failure after configuration commit | PASS | Installed native API failure injected after preparation. Pending marker, terminal partial result and component code persisted. Keyboard retry finished at the same CURRENT revision and obtained Chrome ACK. |
| GUI/API single-flight, missed response and stale work | PASS | Trusted gateway and GUI race the same operation gate. Deadline-controlled delayed work sees cancellation before writing. Existing repository tests cover late native acknowledgement and revision ordering. |
| Recorder failure | PASS | Fixture forces durable breadcrumb failure. Recovery remains completed with the response-only receipt and can be inspected through the same API. |
| Uncertain pre-existing delivery | PASS | Installed partial trial retained a synthetic uncertain receipt and observed zero provider requests in the reset window. The recovery path did not submit that receipt. This trial does not model a live provider's ambiguous write. |
| Queue and History | PASS | New native Local output and PNG on disk. Queue records appeared and a subsequent dismissal was read back durably. Disconnected empty History opened. A separate post-reconnect Google fixture operation appeared in History after provider-side byte verification. |
| Restored Manifest preferences | PASS for covered fields | Installed Menu Manifest replace-all, durable readback and exact re-export after recovery. Existing fixture tests cover scoped and legacy Menu imports and Screenshot Manifest validation and failure without writes. Open fields are listed in the parity inventory. |
| Real provider account acceptance | BLOCKED | Cloudflare and Google Drive connectors authenticated. Their grants belong to the connectors. Production ReDown OAuth and destination-side verification on the actual owner accounts were unavailable in the isolated installed profile. |
| Owner Windows physical low-disk and Chrome qualification | NOT RUN | Owner profile, physical disk and Windows Chrome require separate verification. Real Chromium IDB and installed disposable fixture evidence are available here. |

The generic managed Chromium installation blocked unpacked extensions by
administrator policy. The installed cases ran in a disposable Playwright
Chromium 143.0.7499.4 environment with an X11 display and real native menu,
keyboard and Downloads behavior. Disposable provider fixtures supplied
browser identity responses and an HTTPS server whose stored bytes were checked
independently. The Chrome fixture did not use or change the owner's profile.

The older standalone CURRENT browser suite retained three identical
historical fixture failures under the baseline and candidate. They are the
performance comparison against the historical snapshot, the 0.3.12 upgrade
fixture and the old ratchet baseline post-commit demonstration. The baseline
also failed the reliability-discovery mapping assertion. That assertion passes
on the candidate. The raw gate names and classifications are retained in
`qualification.json`.

## Reproduce

At the runtime commit, run `npm ci`, `npm run build:extension`,
`npm run check:api-docs` and `npm test`. The package is
`dist/click2cloud`. The installed test uses the repository's existing
Chromium and HTTPS fixture. On Linux it needs a dedicated X11 display, Python
Xlib, ImageMagick and Tesseract. Set `C2C_CHROME_EXECUTABLE` to the authorized
Chromium binary.

- `C2C_OPERATIONAL_RECOVERY_ONLY=1 C2C_RECOVERY_DELETE_DATABASE=1 C2C_RECOVERY_REMOTE_FIXTURE=1 node scripts/test-screenshot-basic-installed.mjs`
- `C2C_OPERATIONAL_RECOVERY_ONLY=1 C2C_RECOVERY_FORCE_PARTIAL=1 C2C_RECOVERY_CONNECTED=1 node scripts/test-screenshot-basic-installed.mjs`
- Baseline comparison uses `C2C_OPERATIONAL_BASELINE=1` with the same test and
  `C2C_INSTALLED_EXTENSION` pointing to the preserved 1.0.5 package.

The JSON evidence correlates results with sanitized recovery operation IDs,
component status, native generation and actual output hashes. The acceptance
decision remains pending with the owner.
