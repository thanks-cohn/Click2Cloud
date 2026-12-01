# Contextual capture follow-up

## Working path with the current package

**Assign the desired screenshot key once in Chrome's Keyboard shortcuts settings, then choose website filters and destinations for that registered command.** A-functional ran the installed Chrome screenshot matrix with the first existing screenshot command changed from Alt+Q to Ctrl+Shift+K through the actual Chrome settings interface. With the Shelf closed, native key input triggered one viewport PNG and the existing website-tagged rules dispatched it to all applicable authorized destinations. Provider isolation, direct and ReDown-folder targets, History preview and single-provider retry passed on the customized command. [Customized installed receipt](evidence/customized-chrome-command.json) · [Replay](../../scripts/test-part-a-screenshot-browser.mjs)

1. Open `chrome://extensions/shortcuts` once and locate **Capture a screenshot to cloud** under REDOWN. Enter the desired Chrome-supported key. Chrome owns any assignment conflict.
2. Keep the intended website rules attached to that command ID, `screenshot.capture.alt-q`. The ID stays stable when the key changes. Choose the existing second command for an additional independent trigger. The settings discovery operation reads back actual assigned keys.
3. Close the Shelf if it was open. Press the assigned shortcut on the configured site. The production path validates the foreground document, captures once, publishes matching authorized outputs, and records History.

One registered key can serve multiple websites and targets because ReDown evaluates the current site after Chrome delivers the command. Same-site rules can still fan out additively. The four existing suggested slots preserve two screenshot triggers, native Shelf History, and native Explorer Search. Consolidating any of those actions into another trigger would remove an existing independent key. The supported way to offer more keys is to declare unbound command IDs and let Chrome assign them. The Commands API permits more than four commands, with at most four developer-suggested assignments. It exposes registration readback and command events. Assignment uses Chrome's own settings. [Commands API](https://developer.chrome.com/docs/extensions/reference/api/commands)

## Why the platform checks differ

The untouched fresh package received the test Ctrl+Shift+K as a trusted webpage key event. Capture returned `Either the '<all_urls>' or 'activeTab' permission is required.` The current HTTP and HTTPS host grants did not satisfy that check. Chrome accepted capture after the same packaged extension received an actual registered command. Adding a webpage listener to the registered path would provide no further capture authority and could create a second dispatch. ReDown uses one Chrome command event and the existing website matcher. [Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs) · [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) · [Original packaged probe](evidence/contextual-capture.json)

An optional `<all_urls>` model would be a material access expansion. Chrome's rule lists all-URLs or a genuine activeTab grant. Configuring a website or accepting its ordinary host permission is insufficient in the tested build. A one-time optional grant needs its own approval and experiment. Display capture through a screen-sharing chooser would impose capture-time interaction. The managed-command path uses the current grants without that recurring step. [Chrome Permissions API](https://developer.chrome.com/docs/extensions/reference/api/permissions)

| Path | Proven boundary |
| --- | --- |
| Native right-click file saving | The installed Cloudflare virgin test used native menu input. Source fetch and provider upload own this path independently of viewport capture. [Native evidence](evidence/a-core-native-virgin.json) |
| Hold-shortcut-and-click file saving | The pinned runtime has no new supported capture-through-held-key action. An authorized file URL or clicked source would use the file-save boundary. Viewport capture authorization is a separate question. |
| Remote viewport screenshots | Installed Chrome default and customized commands drove the production capture, provider saves and History. Provider fixture credentials and storage were isolated. [Installed evidence](evidence/customized-chrome-command.json) |
| Local viewport screenshots | Chrome's registered gesture can grant access without cloud login. The current package has no configurable local screenshot action with ReDown History. |
| LongShot and full-page screenshots | These need their own source acquisition, document and scroll handling. This run tested visible viewport bytes. LongShot and full-page capture remain separate and unqualified. |

For the customized installed replay set `C2C_SCREENSHOT_CUSTOMIZE=1` and run `node scripts/test-part-a-screenshot-browser.mjs` using the headed Chrome for Testing configuration in the handoff. The runtime and preserved checkpoints require no permission expansion.
