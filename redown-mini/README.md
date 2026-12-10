# ReDown-Mini — Experimental

Version 0.1.1 is the Campaign X Local milestone. It has its own Chrome MV3 Shelf, native Local save entry, two assignable visible-tab screenshot commands, and two Local-scoped portable manifest editors. [Behavior, evidence and remaining work](../laboratory/agent-native/campaign10/README.md)

## Build and load

Run from the repository root with Node 22 or later. Python 3.10 or later is needed only for the optional ZIP.

```sh
node redown-mini/build.mjs
python3 -B redown-mini/package.py
```

Open `chrome://extensions` in a dedicated, disposable Chrome 116+ test profile where loading an unpacked extension is permitted. Use **Load unpacked** and select `redown-mini/dist/unpacked`. The ZIP can be extracted to a folder for the same procedure. Set Chrome’s download directory to an owned test location. An unpacked installation derives its identity from the absolute path. Keep the path fixed across experiments that need the same test storage. The build receipt is at `redown-mini/dist/build-receipt.json`.

Click the toolbar’s ReDown-Mini action to open the Shelf. Assign either screenshot binding under **Assign Chrome shortcuts**, then press it on an active HTTP(S) tab. The default is one Local screenshot until you apply Screenshot settings. Right-click an image, link, video or audio source and choose **Save to Local with ReDown-Mini**. Web sources must pass a bounded anonymous same-origin or CORS fetch without redirects. Completed files use `ReDown-Mini/` under Chrome’s Downloads destination, with an operation-correlated filename.

**Rules and manifests** loads current JSON for editing or accepts pasted JSON. Preview, inspect the normalized document, and confirm to apply. Use Export for a portable copy or Undo last apply to restore the prior effective configuration. Screenshot rules support exact host, domain including subdomains, exact URL and any-site conditions, with independent bindings and deduplication. Menu support is limited to the empty-binding v1 shape. Unsupported imports leave the current configuration intact.

**Recent activity** distinguishes unresolved submissions from browser-reported completion. Refresh reconciles Chrome’s existing records without resending. Independently check saved bytes if they matter to the task. The browser controls its own download and shortcut policies.

## Verification

```sh
node --test laboratory/agent-native/campaign10/local.test.mjs
python3 -B laboratory/agent-native/campaign10/records.py orient
```

The independent profile replay, installed gate and test fixtures are documented in the [Campaign X instrument registry](../laboratory/agent-native/campaign10/README.md#run-the-instruments).
