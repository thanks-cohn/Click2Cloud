# ReDown 3.34.7 Part 1 package and deliverables

[Assignment](CODEX_REQUEST.md) · [Audit](AUDIT.md) · [Change ledger](CHANGE_LEDGER.md) · [Implementation](DESTINATION_IMPLEMENTATION.md) · [Customer journeys](CUSTOMER_JOURNEY_TESTS.md) · [Handoff](HANDOFF.md)

| Artifact property | Value |
| --- | --- |
| Runtime commit | `0a494b7dbbe7d83e0ebe7e4829c9867d40009ada` |
| Version and version name | `3.34.7` |
| Extension ID | `ajppphdiamdobknpamcheohmdbdbeoal` |
| Source digest | `e3b2d3a39f8e809b1179604b18d4e64f43a331b14321bb14b0045f5419570ec4` |
| Worker digest | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` |
| ZIP | [Unpacked extension](package/redown-3.34.7-0a494b7.zip), 248 files and 829744 bytes |
| SHA-256 | `ebb0338d19ff952e5f93ee817080a40fdeb3c6ed1086c4da1d605e8933415490` · [Checksum file](package/redown-3.34.7-0a494b7.zip.sha256) |
| Content evidence | [Per-file SHA-256 and sizes](package/inventory.json) |
| Acceptance | See the qualification matrix in the [audit](AUDIT.md). Owner Windows and live-provider acceptance pending. |

The 3.34.4 and 3.34.7 manifests differ only in `version` and `version_name`. The builder verifies the extension ID and package metadata at build time. The archive contains production runtime files and the existing API tools schema.

## Build and open on Windows

Use Git and Node.js 22 or later. Run this one line in **Windows CMD** in the parent directory where a new checkout should be created.

```cmd
git clone --single-branch --branch codex/redown-3.34.7-part-1-cloud-destinations https://github.com/thanks-cohn/Click2Cloud.git ReDown-3.34.7 && cd ReDown-3.34.7 && git checkout --detach 0a494b7dbbe7d83e0ebe7e4829c9867d40009ada && npm ci && npm run build:extension && explorer dist\click2cloud
```

In Chrome, use **Load unpacked** at the resulting folder in `chrome://extensions`, or extract the ZIP and use its folder containing `manifest.json`. To test a populated upgrade, preserve the test profile and unpacked path, replace the built files while Chrome is closed, and then use **Reload**. Keep a backed-up disposable profile for development rollback. To reproduce the archive outside the built folder, run the inherited Python builder on the exact checkout:

```sh
python3 codex/redown-3.34.4/package/build-zip.py dist/click2cloud work/redown-3.34.7-0a494b7.zip
```
