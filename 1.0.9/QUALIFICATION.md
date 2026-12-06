# Candidate qualification

ReDown 1.0.9 Alpha 1, Chrome 3.35.9, API 3+1.1, Python laboratory protocol 1.0.0 and remote protocol `click2cloud-remote-2`. The [pinned runtime](PROVENANCE.md) and the final audited package share source SHA-256 `6478971249b0b01114d9a380e10c0f12cbca3b709991a473839160ec8cfbdaf3`, with Worker code digest `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` and Chrome ID `ajppphdiamdobknpamcheohmdbdbeoal`. Packaging embeds the exact Git revision.

## Controlled checks

| Check | Result |
| --- | --- |
| `npm test` | 1,054/1,054 passed |
| `npm run test:focused` | 825/825 passed |
| `node --test right2cloud-module/tests/module.test.mjs` | 50/50 passed |
| `npm run test:api` | 16/16 passed |
| `npm run test:engine-api` | 9/9 passed |
| `behavioral targeted Node suite` | 272/272 passed |
| `API and transfer targeted Node suite` | 43/43 passed |
| API documentation | 82 method schemas/fingerprints and 3 shortcut definitions |
| Python unittest | 29 passed, 2 Windows-only skips of 31 collected |
| Shelf and History | Controlled packaged HTTP suite passed. History pager, search, collapse, gallery and artwork remain within their documented fixture limits. |
| Notification delivery | Controlled console and real-app/fixture-Chrome isolation passed. See [N07/N08 evidence](NOTIFICATIONS.md). |
| Right-click readiness | Cases 52, 65 and 83, seed 271127, passed production registrar/native-loopback/local-workerd with independent readback. See [replay summaries](evidence/right-click-replays.json). |
| Transfer | 12-file browser upload ownership, four browser download outputs, native loopback upload-only, independent three-file pre-existing download, roundtrip and scoped fault cases passed. See [transfer evidence](TRANSFERS.md). |
| STI | 128 matched deterministic trials and a Python diagnostic substitute. See [raw results and limits](sti/README.md). |

The initial focused suite caught the stale version in the generated reliability contract fixture. Its active build field was synchronized. The concurrent full run hit the 30 ms Basic blocked-open fixture at its first post-recovery counter read. The isolated ratchet/Basic suite passed 14/14. The serial full-suite retry passed. The starting revision passed 1,054 automated tests. The older release-browser suite failed on both revisions waiting for `All Your Clouds. One Place.` at its startup assertion. This leaves that legacy harness unqualified here.

## Open qualification

- **Installed Chrome and Windows.** Managed Chromium blocks loading the unpacked extension. The owner-reported N07 old-tab delivery issue, refresh/update comparisons, native visual acceptance and physical Windows resource tests remain open.
- **Live provider.** Provider tests ran with controlled local/synthetic services. Actual provider authorization and publication were untested. Native Python pairing on a physical installation was untested.
- **Known differences.** The Downloads 30/40 policy conflict and the console's delayed-artwork deadline are in the [conflict register](RULE-CONFLICTS.md). Normalized provenance retains exact unknowns. Independent cold-agent STI and broader laboratory parity remain open.

## Package and handoff

Run `npm run build:extension`, then the existing `python3 codex/redown-3.34.4/package/build-zip.py dist/click2cloud <archive.zip>`. The packer uses fixed entry timestamps, permissions and ordering. The file check validates root and nested manifests, archive CRC, exact bytes, build revision, extension identity, OAuth client metadata, registry and protocol identity. [Windows CMD installation](WINDOWS-INSTALL.md) loads the unpacked build using a disposable profile. The candidate remains unreleased on the assigned Codex branch.
