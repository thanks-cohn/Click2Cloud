# ReDown experimental build

The independent ReDown 0.1.x engineering branch runs as an unpacked Chrome Manifest V3 extension. Build, test and install it separately from Regular ReDown. The public product title is **ReDown**. The directory name remains `redown-mini` for engineering use.

```cmd
node redown-mini\build.mjs && py -3 -B redown-mini\package.py
```

The build produces `redown-mini/dist/unpacked` and a ZIP under `redown-mini/dist`. On Linux, run `node redown-mini/build.mjs` followed by `python3 -B redown-mini/package.py`. Use a disposable Chrome profile where unpacked installation is allowed. Keep the same unpacked path to test an update.

- **Providers** shows Drive and Local. Local starts independent of any account, with Downloads/ReDown enabled. Reveal the choices through hover, focus or the disclosure button. The experimental package ships without a Google OAuth client.
- **History** shows the output of each save, including distinctions between Chrome metadata, uncertainty, and verified provider evidence.
- **Settings** uploads, previews, applies, exports and undoes either Manifest. Use **Assign shortcuts** for Chrome's shortcut assignment. Debug Mode is off by default.

[Campaign XII](../laboratory/agent-native/campaign12/README.md) · [Sample Manifests](../laboratory/agent-native/campaign12/fixtures) · [Windows CMD pilot](../laboratory/agent-native/campaign12/PILOT.md)

## Offline Manifest CLI

```sh
node redown-mini/cli.mjs help
node redown-mini/cli.mjs manifest.validate menu laboratory/agent-native/campaign12/fixtures/menu-local.json
node redown-mini/cli.mjs manifest.convert screenshot laboratory/agent-native/campaign12/fixtures/screenshot-local.json
node redown-mini/cli.mjs manifest.recombine screenshot legacy.json extraction.json
node redown-mini/cli.mjs manifest.compare screenshot restored.json laboratory/agent-native/campaign12/fixtures/screenshot-local.json
```

Conversion returns `value.projection` and `value.extraction` as JSON strings and an integrity receipt. Save those strings as the two files for recombination. A v1 parser uses its own implicit Local convention. The extraction preserves the explicit v2 path and identity. Conversion has no activation, provider or installed-extension effects.

## Registered Drive builds

The default unregistered ZIP remains available for Local use. A registered build needs a Chrome Extension OAuth client bound to this independent extension ID and a matching Base64 public manifest key. The registration and Windows pilot explain the four public fields and separate package paths. [Registration](../laboratory/agent-native/campaign12/PUBLIC-REVIEW.md#xii1-registration-and-review) · [Windows pilot](../laboratory/agent-native/campaign12/PILOT.md#xii1-pilot)
