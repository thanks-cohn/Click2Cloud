# ReDown 3.34.9 deliverables

[Assignment](CODEX_REQUEST.md) · [Audit](AUDIT.md) · [Change ledger](CHANGE_LEDGER.md) · [Customer journeys](CUSTOMER_JOURNEY_TESTS.md) · [Handoff](HANDOFF.md)

| Artifact | Value |
| --- | --- |
| Runtime commit | `6ceba9dc6c6e31545028398dac43345afb4c82b2` |
| Version and version name | `3.34.9` |
| Extension ID | `ajppphdiamdobknpamcheohmdbdbeoal` |
| Source digest | `c87161b97af4429219d214c42fa477425f471e89733dfab515539bc48f1e786a` |
| Worker digest | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` |
| ZIP | [Unpacked extension](package/redown-3.34.9-6ceba9d.zip), 250 files and 837,959 bytes |
| SHA-256 | `a6d201db98045935bb993b09fdb523e8cef0c40ff3f605994b800374a8a1f6c0` · [Checksum](package/redown-3.34.9-6ceba9d.zip.sha256) |
| Inventory | [Per-file size and SHA-256](package/inventory.json) |

The two exact-runtime archive runs matched byte for byte. The package manifest differs from the owner-tested 3.34.7 only in `version` and `version_name`. The archive is for controlled owner acceptance.

## Rebuild and open on Windows

Use Git and Node.js 22 or later. Run this one line in **Windows CMD** from the directory where the new checkout should go.

```cmd
git clone --single-branch --branch codex/redown-3.34.9-local-and-production-refinements https://github.com/thanks-cohn/Click2Cloud.git ReDown-3.34.9 && cd ReDown-3.34.9 && git checkout --detach 6ceba9dc6c6e31545028398dac43345afb4c82b2 && npm ci && npm run build:extension && explorer dist\click2cloud
```

Load the resulting folder through **Load unpacked** in `chrome://extensions`. The supplied ZIP can also be extracted to a folder containing `manifest.json`. For a same-profile upgrade rehearsal, keep the same unpacked path and a disposable backup of the profile while switching the built files with Chrome closed. The exact 3.34.7 package remains available at the archived Part 1 evidence commit `90480ccb59b7f378771987b52a5f3ca7cc432925`.

To reproduce the ZIP from the exact build, run the inherited deterministic archive builder from the checkout.

```sh
python3 codex/redown-3.34.4/package/build-zip.py dist/click2cloud redown-3.34.9-6ceba9d.zip
```
