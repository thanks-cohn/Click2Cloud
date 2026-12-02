# ReDown 3.34.9 handoff

Branch `codex/redown-3.34.9-local-and-production-refinements`. [Binding assignment](CODEX_REQUEST.md)

## Checkpoint 1 · qualified foundation

- Starting branch tip `302f85d3a5d10ae4b42f2bd657cb365dec1b88f7`. Its only tree difference from the owner-tested runtime `0a494b7dbbe7d83e0ebe7e4829c9867d40009ada` is the 3.34.9 assignment. The historical `.7` assignment, audit and handoff were read from `90480ccb59b7f378771987b52a5f3ca7cc432925`.
- Before any runtime edits, `npm ci`, `npm test` and `npm run check:api-docs` ran on the designated branch. Node 24.22.1, npm 11.9.0, Linux. 958 passed, zero failed, canceled, skipped or todo. API doc check verified 78 methods and three shortcuts.
- A read-only detached build at the exact `.7` runtime reproduced the archival ZIP byte for byte via the inherited build and ZIP script. 248 entries, 829744 bytes, SHA-256 `ebb0338d19ff952e5f93ee817080a40fdeb3c6ed1086c4da1d605e8933415490`. Extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. The manifest already declares `downloads`, `activeTab`, `contextMenus`, `storage` and `unlimitedStorage`.
- Searched accessible repository branches, history and request text for `/1479`. The original conversation text was unavailable. The historical Part 2 request at `f24e6b07122d25960d8d4f8f3c96ca974209f8d0` documents a broader 3.34.8 lifecycle, unmatched Local defaults and 25 per page. The pinned 3.34.9 assignment governs this release's narrower explicit Local scope, preserved Automatic and 30 per page.
- Native Basic click goes through `menu-spec.mjs`, the existing registrar and `createBasicHost.click`, which passes a bound account/location to the coordinator. Preference can be loaded at click admission while preserving queued intent, and can remain outside screenshot preference and readiness. Google uses browser-owned `getAuthToken`, while OneDrive and Dropbox use an exact PKCE-owned `launchWebAuthFlow` URL. A Google request has no public cancellation handle or verifiable tab/window mapping. The inherited app nevertheless uses the same ten-minute session gate for both, and its exact-popup closer necessarily returns false for Google. Browser cancellation and the app's pending lock need separate treatment.
- Existing native download interfaces are `chrome.downloads.download`, `onChanged` and `search`. The service worker lacks a document Blob URL owner, so the screenshot transport needs an installed-Chrome size and recovery probe. Baseline has verified Basic/remote counts and no production freemium/subscription allowance ledger or quota gate.

## Open checkpoints

1. A — Implement flat Basic menu, Settings preference and Google-only Connect recovery. Requalify identity and same-account destination publication, explicit/Automatic screenshot independence, OneDrive, held readiness and native lifecycle.
2. B — Add explicit Local delivery to native click and screenshot paths, independent durable Downloads metadata/pagination and accounting exclusion. Exercise native download bytes and interruption/restart before qualification.
3. Integrated — Run exact regression, installed fixture and upgrade evidence, then build and index the reproducible 3.34.9 candidate. Physical Windows and authorized live-provider acceptance remain open.

Earliest next action is checkpoint A. The last safe buildable runtime is the exact tested 3.34.7 foundation above. The binding assignment and prior branch/artifact remain intact. Continue the 45-minute protocol, preparing handoff by minute 35 and pushing a coherent checkpoint by minute 45.

## Checkpoint 2 · A implementation

Flat Basic actions, account-scoped Settings preferences and Google-only Connect recovery are implemented. The [change ledger](CHANGE_LEDGER.md) lists exact owners. `node --test tests/basic-auth.test.mjs` passed 89 cases and `node --test tests/basic-destinations.test.mjs` passed 20 cases. The broader focused invocation before those additions passed 146 inherited auth, destination, screenshot and registrar cases. Extension build and API document check passed. Native installed and actual provider authentication remain open for integrated qualification. Chrome constructs Google profile/sign-in and consent UI internally. The application has no public token-request cancellation handle or exact tab/window contract. The revised waiter expires in 115 seconds and its UI guard in 120 seconds. The recent in-process request is allowed to settle, and browser-side consent serialization governs new explicit calls after its deadline. The older ten-minute Google storage marker is ignored while the original PKCE recovery remains in place.

The owner confirmed that the pinned request is authoritative and closed historical discovery. Resume at checkpoint B, explicit Local native/screenshot routing, Downloads and accounting. The owner reported a slight first-provider delay and a Chrome crash in Test2, with three private dumps timestamped 17:01 on December 2. Test3 worked after other tabs were closed. The loaded build and causation are unverified and low disk space was noted. No dumps were obtained or committed. Revisit separately only if reproducible.
