# Programmable customer journeys

The harness uses the actual packaged MV3 extension, Shelf controls and browser keyboard and pointer delivery. The Basic fixture substitutes provider Identity responses and provider HTTPS endpoints. The Cloudflare fixture uses signed requests to the deployed Worker source in local Workerd and independently reads its isolated R2 store. No fixture API, diagnostic injection or credentials ship in the ZIP.

| Journey and entry point | Production contract | Independent observation |
| --- | --- | --- |
| Open Key + Click and start setup | Shelf navigation and `getPointerBindings` at revision 0 | Alt + Click is selected in the draft. A trusted gesture on the fixture page produces zero saves before explicit setup. |
| Choose provider, account and scope, then Cancel | Existing trusted screenshot destination discovery and unsaved Shelf fields | Binding revision remains zero and the provider has no writes. |
| Save or edit a binding | `setPointerBinding` with complete draft and current revision | Readback shows normalized host, one exact target and stable ID. Conflicting enabled option is disabled in the editor. Unknown/failed writes preserve the previous record. |
| Open pages before changing destination | Chrome storage change fan-out with a refreshed per-document snapshot | A real old-revision click is delivered while updates are deliberately held. The worker sends no publication. After release, both already-running tabs save to OneDrive without refresh. Their operation IDs differ and the Google write count stays unchanged. |
| Disable, re-enable, remove | Same scoped, revision-checked API | Both existing tabs stop writing after disable. Re-enable restores the binding. Remove clears only its row. The four Chrome commands and implicit action keep the observed assignments. |
| Alt + primary and Ctrl + Shift + primary | Isolated content recognizer → worker document, scope, revision and source checks | Actual browser event flags and site actions are observed independently. Google and OneDrive receive Alt + Click originals, Dropbox receives a Ctrl + Shift + Click original. Provider byte digests, identities/roots, confirmed receipt IDs, verified History rows and Basic's settled count agree. |
| Cloudflare bucket root and prefix | Shared directory chooser → existing exact R2 readiness, signed save and independent verify | Root puts the original at the bucket root. Prefix puts it under the selected directory. One publication, expected operation ID, exact bytes and matching receipt per case. Shelf tab closed before each click. |
| Ordinary links and unsupported input | No accepted operation for unarmed, synthetic DOM, key-only, nonprimary, linked, editable, framed, closed-shadow and cooperatively canceled events | Ordinary link navigation and Ctrl + Shift + Click linked-image tab creation occur through Chrome. Both document capture and late window cancellations remain visible. No additional provider writes. Open shadow with a visible composed path saves once. |
| Disconnect with a held refresh | Existing Basic `auth.logout`, worker connection and sign-in fences | A binding remains stored. A later gesture produces zero Dropbox writes while its update is held. Unit tests separately change Chrome permission and document ID before admission. |
| Customize or clear a Chrome command | Chrome’s own Keyboard shortcuts screen and `chrome.commands.getAll()` | The installed fixture retained custom Alt+Shift+J for History and an unassigned Explorer Search through configuration, live synchronization and both pointer gestures. |
| Repeat input in a second window and lose a provider acknowledgement | Normal Alt + Click and Ctrl + Shift + Click, same provider coordinators | Extended input holds Alt across two clicks and confirms each receipt. Another Chrome window saves through the same binding. Dropbox receives one write after which the fixture loses the acknowledgement. The result stays uncertain and cannot be retried blindly. |
| Same-profile restart and rollback | Same unpacked path, ID, Chrome profile and keyboard API | Profile and bindings are preserved through version changes. Verify fixture report for exercised steps and pass status. |
| Image Appearance choice | Settings → Aesthetic → Image Appearance, existing local aesthetic host | Actual browser animations report preset duration/keyframes, decoded original bytes and final opacity. Settings reload, theme, reduced motion and a corrupt object exercise independent paths. |
| Protected native and screenshot routes | Actual Chrome context menu, two registered screenshot commands | The native virgin fixture closes the untouched Welcome Shelf before the first save. Existing screenshot runner exercises both commands and verifies bytes across providers. Neither proof substitutes for a Key + Click gesture. |

## Replay

Build the requested runtime first with Node.js 22 or newer and `npm ci && npm run build:extension`. Use a disposable Linux Chrome for Testing 143.0.7499.4, and add `C2C_CHROME_EXECUTABLE=/path/to/chrome` to these browser commands. Default result paths are under disposable or ignored directories. For replay evidence, supply a new output path.

```sh
# Fast deterministic checks
node --test tests/key-click.test.mjs tests/image-appearance.test.mjs
npm run check:api-docs

# Single reproducible cases
node --test --test-name-pattern='pointer precedence' tests/key-click.test.mjs
node --test --test-name-pattern='worker admission' tests/key-click.test.mjs
REDOWN_KEY_CLICK_R2=1 REDOWN_RIGHT_CLICK_MODE=simple node scripts/test-right-click-readiness-browser.mjs

# Installed Basic with actual input and independent records
REDOWN_KEY_CLICK_ONLY=1 C2C_BASIC_SCREENSHOT_EVIDENCE=work/key-click-basic.json node scripts/test-screenshot-basic-installed.mjs
REDOWN_KEY_CLICK_ONLY=1 REDOWN_KEY_CLICK_EXTENDED=1 node scripts/test-screenshot-basic-installed.mjs
REDOWN_KEY_CLICK_ONLY=1 REDOWN_KEY_CLICK_CHROME_COMMANDS=1 node scripts/test-screenshot-basic-installed.mjs

# Populated same-profile rollback to the unpacked exact archived 3.34.4 build
REDOWN_KEY_CLICK_ONLY=1 REDOWN_KEY_CLICK_ROLLBACK=/path/to/3.34.4 node scripts/test-screenshot-basic-installed.mjs

# Installed R2 root, plus the rendered appearance and large History fixture
REDOWN_KEY_CLICK_R2=1 REDOWN_RIGHT_CLICK_MODE=virgin REDOWN_IMAGE_APPEARANCE=1 node scripts/test-right-click-readiness-browser.mjs

# Existing suites and protected browser controls
npm test
C2C_REPLAY_BUILD=dist/click2cloud node scripts/replay-reconstruction-media.mjs
```

The XTest Key + Click replays use `REDOWN_KEY_CLICK_R2=1 REDOWN_KEY_CLICK_XTEST=1 REDOWN_NATIVE_INPUT=1` with `REDOWN_RIGHT_CLICK_MODE=virgin` for Alt and `simple` for Ctrl + Shift.

Under disposable X11 with Python Xlib, ImageMagick and Tesseract, run `node scripts/test-screenshot-basic-installed.mjs` without the Key + Click flag to exercise the native Chrome screenshot commands. Run `REDOWN_NATIVE_INPUT=1 REDOWN_RIGHT_CLICK_MODE=virgin REDOWN_FIRST_IMAGE=1 REDOWN_PREPARATION_TRIGGER=close node scripts/test-right-click-readiness-browser.mjs` for the genuine native-menu control.

## Evidence and limits

The deterministic seed is `0x8345e51`. The validator's 8,192 cheap pair cases compare normalized hosts, exact and inherited scope, enabled state, two pointer triggers, and match precedence against an independent label-based oracle. The actual content script also runs in a controlled JavaScript environment against 192 trusted/untrusted, modifier, button and AltGraph permutations. Only the installed-browser run establishes input delivery. Its synthetic DOM event is a negative control. The held refresh is lab instrumentation at the Chrome message transport. Production admission still decides the result.

A round trip that verifies a fixture object proves bytes and target for that run. Physical Windows/macOS, AltGr and IME platform delivery, browser-customized keyboard assignments beyond the observed pair, real-site conflicts, and production provider consent and writes have separate gates. Review the audit for exercised and open cases. [Checkpoint B](KEY_CLICK_IMPLEMENTATION.md) · [Audit and installed evidence](AUDIT.md)
