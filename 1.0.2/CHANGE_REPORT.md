# ReDown 1.0.2 engineering change report

The branch contains a buildable testing candidate for owner review. The seeded suite exercised all three build compositions in isolated fixtures and used packaged Chromium to run the Shelf journeys. Installed Chrome, Windows native behavior and live-provider acceptance remain open.

| Field | Value |
| --- | --- |
| Branch | `1.0.2` |
| Starting branch revision | `04ec3ddb0313446121d98f541effab69c6149177` |
| Pinned 1.0.1 handoff | `3d1282ad6f5ad405c1edd412b3974129a5944dfd` |
| Pinned 1.0.1 runtime | `a0f4f26d9882e67c217521df2f076d78a03dc4a9` |
| Tested 1.0.2 runtime | `32ffc1c80ad42c1765331b6fa4d11da268f77a6f` |
| Public/package version and Chrome manifest | `1.0.2` / `3.35.3` |
| Channel and extension ID | Alpha 1 · `ajppphdiamdobknpamcheohmdbdbeoal` |
| Source digest | `bd46ef8256807163885d75730d7757c04fbec9c52e6b8cd9943e3ff1cbef4b54` |
| Worker digest | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` |
| Checked ZIP | `ReDown-1.0.2-Chrome-3.35.3.zip` · 9,907,614 bytes |
| ZIP SHA-256 | `93e0ef47ec7c12096b4a169940a8fa504c461c84acaa0def8fda2cd9f28f498c` |

`npm ci && npm run build:extension` produces the loadable extension at `dist/click2cloud`. The engineering run built the ZIP with the manifest at its root, verified archive integrity and compared the packaged extension ID, OAuth manifest, permissions, background entry and Chrome command bindings with the pinned 1.0.1 package. The automatic review rejected the attempted private Drive upload because the destination was unspecified. The branch contains the build sources, evidence and reproduction instructions.

## Changes and decisions

- **Screenshot routing and consent.** Previously, the unconfigured Automatic resolver could pick the first connected provider, including on a generated default rule. The store now gives an unset profile initial Local routing. The optional introduction uses installation evidence to avoid sending an unsolicited invite to ambiguous upgraded profiles. It tracks provider decisions in the same record as the exact accepted target. Default Save, successful targeted edits/imports and the fourth decision use the existing serialized store. Existing Automatic preserves connection chronology when deliberately selected. A capture keeps its admitted route and output identity. An accepted target that becomes temporarily unavailable is kept with its authorization error. A verified deliberate disconnect can use Local without selecting another cloud. [Rules](../src/screenshot/rules.mjs) · [Capture](../src/screenshot/capture.mjs) · [Introduction](../extension/cluddy/session.mjs)
- **Screenshots and Cluddy.** The default selector and Cloudflare folder picker stage a draft, retry availability failures and commit on the single Save action. The dedicated top card stays outside rule pagination. The modal has a native focus trap and accessible Yes, No and X actions. It yields to real operation notices. A persisted Local-to-Cloud Yes shows the editable SVG headline, 3D artwork and instructions with assigned keys from Chrome. Cloud-to-cloud displays the instructions. A display failure can release the modal and suppress future invitations while the canonical route remains available. [Screenshots Shelf](../extension/screenshot-page.mjs) · [Invitation frame](evidence/cluddy-invitation.png) · [REALLY? frame](evidence/cluddy-really.png) · [Instructions frame](evidence/cluddy-instructions.png)
- **Startup.** The old guard could release the body while aesthetic restoration was unresolved. The revised guard supplies a packaged style from the first paint, uses bounded local preference resolution and releases without a provider read. A parser-time cache supplies the latest committed appearance and color hints. The package fixtures exercised delayed preference/color resolution and representative light/dark layouts. The run did not establish the full first-frame startup matrix or Windows timing. [Pinned browser receipt](evidence/onyx-1.0.1-browser.json) · [Candidate browser receipt](evidence/onyx-1.0.2-browser.json)
- **Cloudflare and Basic providers.** A negative, empty metadata margin compressed the space below the R2 icon. The Onyx stylesheet restores internal spacing and the full-width Log out button. The Basic card stack stays connected through status refreshes, keeping the Connect hit target stable. The title occupies its own line before status, and the active login retains Connecting feedback and coalesces repeated healthy requests. Browser fixtures verified card geometry, action handlers and Browse/Logout behavior. Actual Chrome OAuth timing remains a separate check. [Before](evidence/remotes-1.0.1-380.png) · [After](evidence/remotes-1.0.2-380.png)
- **Reveal and Settings.** Reveal selection and speed edits now replay the chosen draft transition on the visible sample, including when the previous job was loader-only. Production uses saved values. Unset Retro uses 0.25×/1,600 ms, Fade retains 1×/320 ms, and saved per-style values remain selectable. Monochrome uses its pixel renderer from stage zero, including reduced motion. Its static fallback is reserved for renderer failure. Floating preview uses the existing wrapper with viewport positioning and no pointer interception. The Settings audit traces the explicit Save groups and records per-control evidence and gaps. [Settings audit](SETTINGS_AUDIT.md) · [Loading browser evidence](evidence/loading-browser.json)
- **Preparing Worker.** The live full visual is scoped to eligible initial authorized setup using install and durable setup evidence. Repairs and routine maintenance keep their existing operation/status paths. The Settings preview and the existing priority receiver remain independent. This run exercised the packaged receiver and the existing setup regressions. It did not count presentations while running setup on an installed live account. [Receiver evidence](evidence/worker-immediate.png)
- **API and removal.** Three narrow methods cover default read, default commit and introductory status. The existing agent gateway applies expiring grants and account scope, and the tested writer requires host approval. Browser-owned consent remains gesture-driven. The build can suppress the confirmation or exclude all introductory module assets. The three compositions preserve the same canonical engine and independent Shelf repairs. [Automation surface](AUTOMATION_SURFACE.md) · [Removal diff](evidence/removal-package-diff.json)

The product artwork matches the local intake and the pinned Ani-Lab reference `0181476c27200aa6644646c1bda9c599228ba81a`. The Chibi PNG matches Git blob `0f44b740ebb498b70d54d85ce62c542ae17cc1f2` and SHA-256 `8d4ee2d8a0bee29f09a105309c29bf8ecf18fc2eceedf06b23c0a2eb63186384`. The REALLY? PNG matches Git blob `254831e76952fb797447eb68d7ac844d3814876e` and SHA-256 `3f13fef97e165c6069255b575147e64c44c6f1e21baf938717aaa248bafeeb9e`. Build verification checks both digests in the normal package. [Local source and provenance](cluddy-onboarding/README.md)

## Verification

| Check | Outcome |
| --- | --- |
| Starting branch full regression | 987 passed, 2 historical evidence-inventory failures |
| Candidate full regression | 987 passed, same 2 failures |
| Candidate focused regression | 798 passed, same 2 failures |
| Exact screenshot, manifest, Basic destination, loading and version checks | 58 passed |
| API documentation and schema consistency | 84 methods and 3 Shelf shortcut commands verified |
| Seeded journeys | Seed 102, 48 normal iterations. 292 steps passed across normal, confirmation suppressed and module removed. Two external acceptance entries are recorded as not tested. |
| Packaged browser | Pinned and candidate Onyx suites passed 17 gates each. Candidate loading suite passed in Chromium `155.0.8059.79`. The journey runner also captured the approved invitation and confirmation, and verified decoded Fade at 320 ms and the first Monochrome pixel frame. |
| Installed Chrome Shelf | Blocked with `UNPACKED_EXTENSION_DISABLED_BY_ADMINISTRATOR` |
| Physical Windows and real providers | Not tested |

The two historical regression failures are the owner invariant/failure-map ratchet and stale source inventory from the right-click workings audit. Both reproduced before edits. The candidate refreshed the touched entries and added the new API bindings to CURRENT workings. The historic qualification files are preserved. Initial engineering runs also caught the legacy fixture expecting fresh cloud Automatic, an overly broad Basic authorization validation, and an early preview test readback. The final runs above replace those intermediate outcomes. A historical visual harness switch expected an older Minimal reference and was unsuitable for comparing 1.0.1. The comparison was rerun using the original pinned harness.

The receipt evidence confirms delivery through the real capture, transport and receipt code with disposable provider and Chrome responses. It records bytes, output counts and visible receipt stores. A fixture Downloads completion does not verify a native filesystem write. Browser animation timings establish the sampled frames and conditions only. See the [machine-readable qualification](qualification.json), [coverage register](coverage.json), [journey results](journey-results.json) and [installed gate receipt](evidence/installed-shelf.json).

## Remaining acceptance

1. Build and load the normal candidate in a disposable Windows Chrome profile, then repeat as an in-place upgrade from pinned 1.0.1. Verify existing rules, explicit preferences, account scope, authorization and native bindings.
2. Exercise both native screenshot shortcuts, right-click saves and the four live provider sessions with actual confirmed Downloads and History, including rejected consent, restart, disconnect/reconnect and revoked authorization.
3. Verify the complete visual and Settings matrix in the [audit](SETTINGS_AUDIT.md) and [coverage inventory](coverage.json), including short startup frames across all finishes, ordinary/auth notices, full speed ranges and initial Worker setup once.
