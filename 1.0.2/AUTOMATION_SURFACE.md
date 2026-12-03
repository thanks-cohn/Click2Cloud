# ReDown 1.0.2 automation surface

The registry version is `3+1.1`. The distribution generates `api-tools.json` from the same registry used by the existing local host. [API command reference](../docs/api/API-COMMAND-REFERENCE.md) · [TypeScript contracts](../src/api/service.d.ts)

| Surface | Supported action, readback and evidence |
| --- | --- |
| Default screenshot destination | `getScreenshotDefault` returns the canonical target, mode and revision. `setScreenshotDefault` applies an exact target or Automatic (`null`), checks the revision and requires host approval for agent writes and matching account scope. The Shelf uses the same serialized `select-default` writer. Open Screenshots to stage and save the choice and inspect the pinned Default Screenshots card. |
| Screenshot rules and manifests | Use `exportScreenshotManifest`, `validateScreenshotManifest` and host-approved `applyScreenshotManifest`. Use existing edit, Active/Inactive, Delete and folder controls in the Shelf for individual actions. The manifest carries portable routing and diagnostics settings. Invitation history is installation-specific. |
| Invitation and retirement | `inspectScreenshotIntroduction` reports eligibility and the current offer if available to the caller. Read-only access leaves the offer untouched. Yes, No and X require a trusted user gesture inside the existing Shelf document. The modal sends the pending offer ID and revision, and the worker rechecks its owner, expiry, revision, provider, account, usability and prior decisions. There is no agent approval or reset method for onboarding. A deliberate Screenshots edit, import or final provider decision retires the introductory flow. |
| Desktop or browser screenshot | Use the two Chrome-managed screenshot commands. Read the actual bindings with `chrome.commands.getAll()` in the extension. For changes, open Chrome's Extensions keyboard shortcuts page. Capture requires the active tab and existing Chrome gesture authority. Local success requires an owned Chrome download completion and appears in Downloads. Cloud results retain operation and output IDs and appear in History through the existing receipt path. |
| Recovery and Retry | Use existing History/Queue recovery and retry controls. Local Download completion and remote verification are separate proof types. For general CURRENT recovery use `requestRestorePreview` and the existing confirmation-gated restoration methods. |
| Provider status and authorization | Cloudflare uses `getProviderConnections`, `loginStatus`, interactive `loginBegin`, `loginCancel` and `disconnect`. Basic Remotes uses its existing trusted `providers.getStatus` and auth actions. Chrome owns the actual consent window, timeout and some cancellation/replace behavior. Browser fixtures can exercise first-click, coalescing and status publication without production credentials. |
| Worker setup and position | Existing authorized Cloudflare setup methods own preparation and status. The visual follows the existing scoped preparation receiver and ends with the operation. Test its visibility and other notices by inspecting a real browser frame. The Settings replay is an independent preview. |
| Settings and appearance | `getConfiguration` / `commitConfigChange` cover revisioned product preferences such as color mode, visibility, favorites and recovery. `getGalleryLoadingVisual` / `setGalleryLoadingVisual` cover Gallery/History loaders and local media. `getHistoryPreferences` / `setHistoryPreferences` and shortcut operations cover their documented fields. Browser automation uses explicit Save for view-local drafts. Locally mounted controls without a registry method are listed in [Settings audit](SETTINGS_AUDIT.md). |
| Visual priority and transitions | Use the packaged Shelf to inspect the native modal, priority events, first visible frame, pixel canvas, preview surfaces and decoded-image animations. Preview and dismissal are existing browser interactions. Visual evidence cannot confirm a file transfer. |

## Run the customer journeys

```sh
npm ci
npm run test:journeys:102
npm run check:api-docs
npm run test:focused
npm test
```

The runner uses the actual built screenshot rules, admission, local receipt store, Basic screenshot transport, R2 write/readback, and packaged Shelf modules. It substitutes Chrome's API responses, provider transport and account grants in disposable fixtures. Browser steps exercise trusted Playwright clicks, real dialog focus, local image decode and browser animation timing. It writes `journey-results.json`, PNG frames and separate package trees under `work/redown-102` by default. Set `REDOWN_JOURNEY_OUTPUT` to change the path.

```sh
REDOWN_JOURNEY_SEED=102 REDOWN_JOURNEY_ITERATIONS=48 npm run test:journeys:102
```

The seed accepts an unsigned 32-bit integer. The normal composition accepts 1–1,000 iterations. The diagnostic compositions run the three fixed scenarios using the same seed. A failure records the seed, scenario, step, expected value, observed failure and elapsed time. Matching receipt IDs in the JSON refer to fixture operations and outputs. Use `C2C_CHROME_EXECUTABLE` to select Chromium.

The optional `REDOWN_BASELINE_PACKAGE` must point to a separately built package from pinned runtime `a0f4f26d9882e67c217521df2f076d78a03dc4a9`. The runner then compares the established Automatic and manual dual-output journeys across that package and the 1.0.2 removal build. Run the installed Shelf gate separately with `npm run test:shelf:extension`. Actual Chrome instructions, Windows shortcuts and provider authorization require a disposable installed profile and appropriate test accounts.

## Build and remove the introductory module

```sh
npm run build:extension
npm run build:extension -- --onboarding=no-confirmation
npm run build:extension -- --onboarding=none
npm run build:extension
```

All four commands write to `dist/click2cloud`. The normal build includes both PNGs and the approved Chibi/REALLY? visuals. The second composition replaces the confirmation entry with a no-op and removes its 3D PNG, while leaving consent and the Chibi invitation available. The third removes `extension/cluddy/` from the package and replaces the two integration exports in `extension/screenshot-intro-{background,shelf}.mjs` with no-ops. No Customer Setting or runtime flag selects these modes. The generated source digest reflects each composition's package contents.

For future source removal, delete `extension/cluddy/`, remove or replace the two registration exports and their app/background calls, and remove the composition and artwork checks from the builder. The core Screenshot Rules store supplies initial Local and retains exact canonical preferences. The read-only introduction API returns `unavailable` when the optional registration is absent. The separate Default Screenshots card, Save control, legacy Automatic resolver, rule editor and delivery implementations stay in the normal product.

See [coverage inventory](coverage.json), [journey results](journey-results.json), [removal build evidence](REMOVAL_BUILD.md) and [change report](CHANGE_REPORT.md).
