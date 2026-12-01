# ReDown 0.3.32.7 screenshot qualification

Runtime `a6145ec11e232b1b3ba27b7f30bb9dd4b38bd116` on `alpha-base-.7+2`, built from the completed .7+1 runtime `e4fef8fe9b515ba7a8a39b3baa1754eede69d7e6` and the updated assignment `eaf23503c81b5b1dc5981533e30a5bdc9874a857`. The implementation reused the screenshot source and fixture replays from recovered draft `16f49a7304f8d521b652b152cbd30b0b7b1001d5`. The earlier local work supplied the durable connection metadata and read-only provider proof used to finish recovery.

- Extension ID `ajppphdiamdobknpamcheohmdbdbeoal`
- Packaged source SHA-256 `7f488fa61b183f25e4faff634320021d2ba40732f0b5330a49c5f64b958bf3b1`
- Packaged Worker digest `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` (SHA-256 in base64url)
- [Unpacked extension ZIP](package/redown-0.3.32.7-alpha-base-.7%2B2-a6145ec.zip)
- ZIP SHA-256 `81ed8c5a69d078599d5be9d4d0732aca3eeb6ea44c4393909cfe4f29747d5b34`

From a Windows CMD directory where `Click2Cloud` does not exist, run the following with Git and Node.js 22+ installed.

```cmd
git clone --branch "alpha-base-.7+2" https://github.com/thanks-cohn/Click2Cloud.git && cd Click2Cloud && git checkout --detach a6145ec11e232b1b3ba27b7f30bb9dd4b38bd116 && npm ci && npm run build:extension
```

In Chrome's **Load unpacked** dialog, select `Click2Cloud\dist\click2cloud` from the directory where you started the command. The ZIP contains the equivalent `click2cloud` directory. The original .7 fallback is `b7d47657b22ce29fd0425d17ce403d9e69717903`. The exact starting runtime and last completed .7+1 checkpoint is `e4fef8fe9b515ba7a8a39b3baa1754eede69d7e6`. [Completed .7+1 diagnostics and baseline evidence](https://github.com/thanks-cohn/Click2Cloud/blob/3b0eaa24e9f58c95571ef0989ea7e51309f4bb28/codex/alpha-base-.7%2B1/HANDOFF.md)

## Routing and recovery

Matching active rules use their assigned providers, preserving intentional fan-out and the existing dedup setting. With no matching rule, the explicit default keeps its exact account and destination even when unavailable. Automatic uses the oldest eligible authorized connection. Reconnect and refresh retain the same connection position. Removing the credential ends that position. Legacy accounts have no assigned timestamp and precede newly connected accounts, using Cloudflare, Google Drive, Dropbox and OneDrive order with canonical account identity as the tie-breaker. Retained disabled and dismissed default configurations remain effective until the customer makes a new selection.

A gesture captures one PNG. Mixed routes give Basic and R2 independent delivery slots within the existing three-output limit per capture and two active captures per browser worker. Verified results go into History as each output settles. A Basic commit fence is persisted before the final provider request. A later read-only check uses the original provider, account, root, filename and object identity where available. It verifies the original byte digest or the provider's content digest. A definitive pre-write failure can retry the original bytes. A response with uncertain publication permits read-only checking and part of the original job can resume independently of verified siblings.

## Changed-file audit

| Files | Scope |
| --- | --- |
| `extension/screenshot-page.mjs`, `extension/app.css` | Four provider choices with connection status, Automatic, contextual Cloudflare directory controls and explicit edit/save on existing rule cards and Screenshot2Here. |
| `src/screenshot/rules.mjs`, `src/screenshot/connections.mjs` | Canonical provider targets, exact rule precedence, dedup and automatic connection ordering. |
| `src/basic/lib/auth.js`, `src/auth/cloudflare-oauth.mjs`, `src/basic/host.mjs` | Screenshot connection metadata and access to the existing account-bound authorization. Uses the existing consent scopes, token protocols and native dispatch. |
| `src/screenshot/capture.mjs`, `extension/screenshot-background.mjs`, `src/basic/lib/screenshot.js`, `src/basic/providers/index.js`, `src/cloudflare/screenshot-direct-upload.mjs` | Reuse Chrome capture, provider transports, operational persistence and retry cache. Split output delivery within existing limits. Checkpoint Basic commits and reconcile original objects read-only. |
| `extension/background.mjs`, `extension/app.mjs`, `extension/history-v2-cards.mjs`, `extension/queue-page.mjs`, `src/history/screenshot-output.mjs`, `src/history/verified-save.mjs`, `src/queue/receipts.mjs` | Provider-specific feedback and verified History. Existing Queue retry owns eligible screenshot recovery. Registrar, compiler, shortcut bindings and native click dispatch stay on the .7 code paths. |
| `src/recorder/schema.mjs`, `extension/recorder-panel.mjs` | Independent screenshot diagnostics export, recording preference and timing, acknowledgement and byte-proof fields. |
| `tests/basic-providers.test.mjs`, `tests/screenshot.test.mjs`, `scripts/test-screenshot-basic-installed.mjs`, `scripts/test-screenshot-browser.mjs`, `scripts/test-right-click-readiness-browser.mjs` | Provider, capture, recovery, installed Chrome and native-menu proofs. |
| `11.2026/workings/right-click-workings.json` | Refreshed current source inventory. Historical source maps were preserved. |

## Qualification results

| Layer | Result |
| --- | --- |
| Full suite | **PASS**, 921 of 921 from the final runtime source. The suite includes .7+1 Basic diagnostics, native invariants and screenshot fault and recovery coverage. [Summary](evidence/full-suite-summary.txt) |
| Installed Chrome for Testing 143.0.7499.4 | **PASS** with each provider connected independently through Remotes using fixture identity and endpoints. Native Alt+Q and Ctrl+Shift+Y published one original PNG each per provider. Exact provider bytes and verified History were checked. Basic-only captures and exact receipt lookups made zero Cloudflare requests. [Installed matrix](evidence/installed-screenshot-matrix.json) |
| Installed Screenshots and rule cards | **PASS** for connection choices, Cloudflare directories, both directions of card replacement, cancel, disconnected selection, restart, rule/default precedence in both directions, sibling preservation and dedup. Automatic returned to the oldest eligible provider and promoted the next after removal. The installed reverse-order run connected Dropbox before Drive and retained Dropbox first after reconnect. [Drive-only](evidence/gui/screenshots-google-only.png) · [Default R2 controls](evidence/gui/screenshots-cloudflare-directories.png) · [Drive card](evidence/gui/card-replace-with-google.png) · [OneDrive card](evidence/gui/card-replace-with-onedrive.png) · [Dropbox card](evidence/gui/card-replace-with-dropbox.png) · [Reverse switch](evidence/gui/card-cloudflare-directories.png) |
| Independent outputs | **PASS**. With a deliberately held-open R2 PUT, Drive and Dropbox both published the original PNG and appeared as verified in History before the response was released. The final aggregate kept the two verified outputs and one blocked R2 output. [History during the stall](evidence/gui/mixed-history-while-r2-stalled.png) |
| Screenshot recovery | **PASS** for wrong-tab and Chrome capture boundaries, definitive pre-write rejection, interrupted receipt persistence, mismatched proof and restart with read-only proof. Installed Dropbox recovered a published object after an unusable final reply with zero extra writes and zero Cloudflare calls. Installed R2 exercised partial failure, read-only receipt check, Queue retry to the original key, byte-verified download, changed-file rejection and History export. [Dropbox recovery](evidence/gui/history-dropbox-reconciled.png) · [R2 replay](evidence/installed-r2-history.json) |
| Physical Windows Chrome | **NOT_TESTED**. This execution used Linux and a disposable X11 display. |
| Authorized live Google Drive, OneDrive, Dropbox and Cloudflare R2 | **NOT_TESTED**. All provider writes used isolated fixtures. The owner must accept this gate in the designated profile with authorized test accounts. |

The installed fixture verified actual browser command bindings and isolated provider-side bytes. The focused provider tests exercise lost acknowledgement and interrupted receipt persistence for all three Basic transports. Missing or mismatched proof stays uncertain and only the read-only check can prove those attempts. The installed R2 replay used the current History and Queue screens. The extended legacy fixture section uses historical grouped History selectors.

### Native menu controls

The starting runtime and candidate both passed installed image and link context checks across the service-worker stop/wake and browser restart. Actual selections followed the same Simple, Narrow and Depth paths and independently verified the exact destination bytes. A cancelled native Dropbox login left the same Narrow R2 action usable on both builds. The candidate also passed virgin onboarding with the Shelf closed before selecting the initial native action. [Starting menu](evidence/starting-native-menu.json) · [Candidate menu](evidence/candidate-native-menu.json) · [Matched candidate readiness](evidence/candidate-native-readiness.json) · [Cancellation](evidence/candidate-native-cancellation.json) · [Virgin onboarding](evidence/candidate-native-virgin.json) · [Native nested path](evidence/gui/native-narrow-4.png)

Both builds delivered 16 native selections through `REDOWN → Cloudflare → archive → qa → QANarrow`. Five sequential saves verified byte-for-byte. Four of ten overlapping submissions verified and six hit the existing Worker `RESOURCE_BUSY` boundary with zero objects. Both retained the menu plan SHA-256 `4421176126e56c088900f58d85bb74f91866e6349bc4526eccbe7722652a1578`. Native create/update/remove/removeAll counts were 9/9/1/0 before and after each burst. The first exact-build replay timed out waiting for Chrome's service-worker event before any native input or provider activity. A sequential replay of the same package completed the full control. [Starting pressure](evidence/starting-native-pressure.json) · [Candidate pressure](evidence/candidate-native-pressure.json) · [Startup attempt](evidence/candidate-native-pressure-startup-retry.json)

### Screenshot diagnostics

RAW export in installed Chrome reported the original capture ID, assigned and actual provider/account and destination, byte counts, authorization and transfer timings, provider acknowledgement and independent byte proof. The SECURE projection and bounded retention were checked with fixtures. Disabled recording and injected recorder write failures preserved operational History and verified results.

The four batches of 30 comparable saves ran with recording off/on/on/off. All four made 180 operational writes and verified all 30 outcomes. Serialized trace bytes were 0/207,655/207,675/0. Serialized bytes across all writes were 243,000/450,115/450,135/243,000. Times were 69.8/47.8/49.0/26.4 ms. These are short in-memory fixture measurements of application writes and serialization, with substantial run-to-run timing variation. Browser disk I/O and live latency require a separate measurement. [Measurements](evidence/screenshot-diagnostics-overhead.json)

## Replay

Run from the checked-out runtime commit. The installed runs require headed Chrome for Testing, a disposable Linux X11 display, Python Xlib, ImageMagick and Tesseract. Set `DISPLAY` and `C2C_CHROME_EXECUTABLE` for the local test setup. Use one native input replay at a time per display.

```sh
npm ci && npm run build:extension && npm test
node --test tests/screenshot.test.mjs tests/basic-providers.test.mjs
C2C_SCREENSHOT_DIAGNOSTICS_BENCHMARK=1 node --test --test-name-pattern='measure screenshot observation' tests/screenshot.test.mjs
C2C_SCREENSHOT_VISUALS=work/screenshot-gui C2C_BASIC_SCREENSHOT_EVIDENCE=work/screenshot-gui/results.json node scripts/test-screenshot-basic-installed.mjs
C2C_SCREENSHOT_QUEUE_ONLY=1 node scripts/test-screenshot-browser.mjs
node scripts/test-native-menu-browser.mjs
REDOWN_NATIVE_INPUT=1 REDOWN_RIGHT_CLICK_MODE=virgin node scripts/test-right-click-readiness-browser.mjs
REDOWN_NATIVE_INPUT=1 node scripts/test-right-click-readiness-browser.mjs
REDOWN_NATIVE_INPUT=1 REDOWN_CANCEL_NATIVE=1 REDOWN_RIGHT_CLICK_MODE=nested node scripts/test-right-click-readiness-browser.mjs
REDOWN_NATIVE_INPUT=1 REDOWN_REPEAT_NATIVE=1 REDOWN_RIGHT_CLICK_MODE=nested node scripts/test-right-click-readiness-browser.mjs
```

For matched starting-runtime controls, build `e4fef8fe9b515ba7a8a39b3baa1754eede69d7e6` in a detached test checkout. Run its menu script there, and pass its absolute `dist/click2cloud` path as `C2C_RIGHT_CLICK_PACKAGE_ROOT` to the three native readiness replays from the candidate checkout.

For owner acceptance, use the exact runtime in the designated Windows Chrome profile. Connect each authorized provider separately, trigger each registered shortcut on an eligible page, and compare the saved PNG in that provider with the verified History row. Switch an existing Cloudflare card to each authorized Basic provider and back, including cancellation and restart. Recheck the original right-click image and link paths in the same profile using the same destination and page context.
