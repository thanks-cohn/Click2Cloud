# Removal build evidence

The developer/test compositions change packaged files at build time. No runtime switch opens the introductory layer. The packaging script verifies the approved artwork in builds that include it.

| Packaged path | Normal | Confirmation suppressed | Full module removed |
| --- | --- | --- | --- |
| `extension/screenshot-intro-background.mjs` | Registration export | Same | No-op export |
| `extension/screenshot-intro-shelf.mjs` | Optional Shelf mount | Same | No-op export |
| `extension/cluddy/session.mjs`, `background.mjs`, `shelf.mjs`, `notice.css`, `cloudy-chibi.png` | Included | Included | Absent |
| `extension/cluddy/confirmation.mjs` | Approved animation and instructions | No-op export | Absent |
| `extension/cluddy/cloudy-really.png` | Included | Absent | Absent |
| `src/build-info.mjs` | Generated normal source digest | Generated comparison digest | Generated comparison digest |
| Canonical screenshot routing, auth, rules, receipt stores and Save UI | Same | Same | Same |

The run compared fixture delivery before and after provider decisions, after restart, and through manual configuration/import. The removal composition handled fresh Local, an already accepted Dropbox target and explicit manual Automatic without the optional module. The pinned 1.0.1 comparison uses equivalent explicit Automatic and a Local plus Dropbox rule. Matched output providers and receipt store classifications are recorded in the journey JSON. The dedicated packaged-browser Save path ran in all three compositions.

[Reproduction commands and evidence classes](AUTOMATION_SURFACE.md) · [Exact package metadata and scenario results](journey-results.json)
