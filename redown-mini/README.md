# ReDown 0.1.17 for Chrome

> **Campaign IV precedence (2026-12-18, rdata-plus-final-polish):** Historical Mini 0.1.17 instructions and package links below are not the latest commercial release. Current baseline is 0.1.18.31; use Campaign IV and the existing redown-mini/build.mjs for the next candidate. Follow [the current owner-approved Codex request](../CAMPAIGN-IV/CODEX-REQUEST.md) and [supersession register](../CAMPAIGN-IV/SUPERSESSION.md) for any conflict. Historical original text follows unchanged.

[Research Kit 0.1.20 for Windows and Linux](../laboratory/agent-native/campaign13/README.md) · [Evidence](../laboratory/agent-native/evidence/source-acquisition-parity/) · [0.1.10 rollback](../laboratory/agent-native/evidence/campaign-xiii/redown-mini-0.1.10-unpacked.zip)

Ctrl+Shift+8 opens Settings and closes this window’s Shelf on Chrome 142+. Older Chrome keeps open behavior. Expand All (Development) at the bottom of Settings persists across tabs, reloads and new History entries. Concurrency has separate optional Screenshot and Right Click + limits. Debug Mode reveals Recording Sessions. Recording starts only when requested. Keep exports private.

Save a linked file, image, audio clip, video or visible-tab screenshot to Local, Google Drive, Dropbox or OneDrive. This is the independent Mini build. Automated checks passed with controlled Chrome and Drive services. The owner’s live Google sign-in and uploads still need a Chrome pilot.

## Install

Mini now reads the selected URL in its extension worker, including cross-origin files without page CORS headers. It requests all HTTP and HTTPS hosts and nonblocking webRequest for redirect headers. Review any new Chrome warnings or re-enable prompts and allow site access on intended source and redirect hosts. Existing OAuth grants remain separate. See the [implementation, limits and tests](../laboratory/agent-native/campaign13/PARITY.md).

[Download the unpacked ZIP](../laboratory/agent-native/evidence/source-acquisition-parity/redown-mini-0.1.17-unpacked.zip), extract it, then open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select the folder containing `manifest.json`. Use Chrome 116 or later.

Mini and Regular use the same extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. Use a separate Chrome profile if Regular is installed. To upgrade an unpacked Mini, replace the contents of its existing folder and select **Reload**. Keep the current profile and extension data.

To build from the repository root in Windows CMD, use Node.js 22+ and Python 3.

```cmd
node redown-mini\build.mjs && py -3 -B redown-mini\package.py && certutil -hashfile redown-mini\dist\redown-mini-0.1.17-unpacked.zip SHA256
```

On Linux use `node redown-mini/build.mjs && python3 -B redown-mini/package.py`. Load `redown-mini/dist/unpacked`. The build needs no npm install and writes a separate `dist/build-receipt.json`.

## Save

- **Providers** opens Google’s existing Chrome consent flow. Select **Connect** once. The requested Drive permission covers files authorized for ReDown. Local needs no Google account. **Log out** removes the saved connection and clears the current cached token.
- **Settings → Right Click +** chooses native menu items. Right-click an image or file link on an ordinary web page and pick one destination. If a source requires site credentials, blocks browser reads, has an unverifiable redirect or returns HTML, try a direct accessible file. In-memory transfers support up to 32 MiB.
- **Screenshots** starts with Downloads/ReDown on a fresh installation. Pick any combination, then press an assigned shortcut on the page. Clear every choice to stop captures. Applying a Screenshot Manifest replaces simple routing until you pause it or use Undo. The choice lists are separate. Connecting never selects Drive.
- **History** shows one receipt per gesture and details per output. **Refresh** checks outstanding saves without re-uploading. Check uncertain results before trying again. A Local receipt reports Chrome metadata. A Drive receipt reports a provider checksum or content readback.

General Downloads uses Chrome’s download directory. General Cloud uses My Drive. The managed Drive folder normally appears as `redown`. Previously created Mini folders marked `ReDown` also work. The folder is prepared on selection or connection and recovered on use. A folder failure never reroutes to My Drive.

[Short Windows pilot](../laboratory/agent-native/campaign12/PILOT.md) · [Engineering notes, tests and issues](../laboratory/agent-native/campaign12/XII.3.md) · [Notification decisions](../laboratory/agent-native/campaign12/NOTIFICATIONS.md) · [Sample manifests](../laboratory/agent-native/campaign12/fixtures)

## Offline Manifest CLI

```sh
node redown-mini/cli.mjs help
node redown-mini/cli.mjs manifest.validate menu laboratory/agent-native/campaign12/fixtures/menu-local.json
node redown-mini/cli.mjs manifest.convert screenshot laboratory/agent-native/campaign12/fixtures/screenshot-local.json
node redown-mini/cli.mjs manifest.recombine screenshot legacy.json extraction.json
node redown-mini/cli.mjs manifest.compare screenshot restored.json laboratory/agent-native/campaign12/fixtures/screenshot-local.json
```

Conversion returns `value.projection` and `value.extraction` as JSON strings and an integrity receipt. Save those strings as the two files for recombination. A v1 parser uses its own implicit Local convention. The extraction preserves the explicit v2 path and identity. Conversion has no activation, provider or installed-extension effects.
