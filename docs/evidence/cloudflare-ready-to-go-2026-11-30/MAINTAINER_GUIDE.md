# Maintainer guide

Start with the [active assignment](../../requests/CODEX_P0_CLOUDFLARE_VIRGIN_INHERITANCE_2026-11-30.md), [execution flow](ARCHITECTURE_AND_FLOW.md), [machine-readable ownership ledger](INHERITANCE_LEDGER.json) and [test report](TEST_REPORT.md). Use the pinned Cloudflare donor for first-use behavior and the pinned recipient for Basic/media behavior.

| Observation | Existing way to diagnose it |
| --- | --- |
| Connected with `CLOUDFLARE_PREPARING` | Inspect the setup ID returned by `loginBegin` using `inspectCloudflareSetup` with its authorized account. An admitted operation can be at local approval, bucket, Worker, or probe stage. |
| No first native route | Inspect `getConfiguration` and `inspectNativeACK`. Confirm the exact private destination and applied configuration generation. Compare the actual OS-rendered context menu by source type. Read the native registrar in place. |
| Exact route exists and a save is pending | Inspect `inspectRemoteHistory` or Queue and correlate the original ID. Reproduce through `dispatchSave` or the existing Laboratory observation tools under the relevant scoped grant. Inspect the native/transport boundaries before attempting a second save. |
| Probe response lost or write uncertain | Inspect the existing probe or file operation. Never reset the current ledger or send another publication to recover an ambiguous result. Check read-only provider evidence and compare the canonical receipt. |
| Terminal permission or account failure | Verify actual provider grants and that the selected account, bucket and prefix agree with saved choices. Use existing sign-in/repair controls only for the genuine failed prerequisite. Native provider and file input remain independently testable. |
| Old Worker | Check authenticated protocol and capability response plus owned plan. Both pinned versions use the verified complete-206 digest listed in the handoff. A different digest alone does not justify replacement. A missing integrity capability requires authorized recovery through the existing exact binding. |

Use the same production entry points for GUI, native input and scripts. The repair adds no separate external API. Browser-only right-click mechanics and actual Windows/provider acceptance still require a corresponding execution surface. Scoped inspection returns saved state and typed evidence without giving tooling access to the private continuation URL, OAuth token, or signing key.

For a checkout, run `npm ci`, then `npm run build:extension`, `npm test`, and the commands from [TEST_REPORT.md](TEST_REPORT.md). For a disposable native Linux run, set `REDOWN_NATIVE_INPUT=1` and use Chrome for Testing with Xvfb, Python Xlib, ImageMagick, and Tesseract. To review Windows acceptance and in-place upgrade, follow [HANDOFF.md](HANDOFF.md). Keep prior tests available in the branch for comparison. If rolling back an installed test, preserve the exact profile and observe any accepted items through the existing receipt/status paths before deciding on a replacement.
