# ReDown-Mini — Experimental

The Campaign XI candidate, **0.1.5**, saves selected web files and visible-tab screenshots to Local. It has a Manifest-first Shelf, two assignable Chrome screenshot commands, a native Local save item and a typed command console. [Behavior, compatibility and qualification](../laboratory/agent-native/campaign11/README.md)

## Build and load

Run from the checkout with Node 22+ and Python 3.10+ for the optional ZIP.

```sh
node redown-mini/build.mjs
python3 -B redown-mini/package.py
```

Open `chrome://extensions` in a dedicated disposable Chrome 116+ profile where unpacked extensions are allowed. Select **Load unpacked** and choose `redown-mini/dist/unpacked`. The ZIP expands to the same files. The absolute unpacked path identifies the installation. Use the same path to test upgrading Local V1 storage and a distinct path for side-by-side use. Set Chrome’s download directory to an owned test location. The build writes `redown-mini/dist/build-receipt.json`.

## Save and configure

Open the Shelf from the toolbar. Use either Manifest upload, review the staged status, and click **Apply preview** for available Local intent. You can discard the draft or Undo the prior apply. Valid rich Manifests with unsupported settings or destinations stay staged for export. Configuration and browser readiness are displayed separately.

Assign shots under **Assign Chrome shortcuts**. Without an active imported Screenshot Manifest, the default is one Local screenshot on an active ordinary HTTP(S) tab. Right-click an image, link, video or audio source and choose **Save to Local with ReDown-Mini**. Selected sources must pass anonymous bounded selected-frame acquisition. Screenshot and Local modes generate operation-correlated filenames in the Chrome download directory. The actual basename can differ from the requested one when Chrome renames an output.

**Recent activity** shows journal progress and browser-reported completion. **Refresh activity** checks existing browser records and native menu acknowledgment. To diagnose an exact operation, use `diagnostics {"operationId":"..."}` in the Shelf console. [Owner pilot and Windows CMD commands](../laboratory/agent-native/campaign11/PILOT.md)

## Commands and verification

Type `help` in the Shelf console to discover available operations. Commands use an operation name with an optional JSON object.

```text
manifest.export {"kind":"menu","view":"staged"}
```

The offline CLI runs with local files and has no installed extension connection.

```sh
node redown-mini/cli.mjs help
node redown-mini/cli.mjs manifest.validate screenshot path/to/manifest.json
node --test laboratory/agent-native/campaign11/local.test.mjs laboratory/agent-native/campaign11/manifest-api.test.mjs
```

[Permanent instruments](../laboratory/agent-native/campaign11/INSTRUMENTS.md) · [RCBS review](../laboratory/agent-native/rcbs/README.md) · [Venture coverage](../laboratory/agent-native/campaign11/venture.tsv) · [Immutable Local V1 reference](../laboratory/agent-native/campaign10/README.md)
