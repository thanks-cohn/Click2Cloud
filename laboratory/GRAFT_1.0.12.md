# ReDown 1.0.12 — Graft aesthetic checkpoint

Owner authorization: December 7, 2026. Dedicated branch `graft/1.0.12` (the existing `graft/*` namespace prevents a flat `graft` ref). Parent Campaign 007 evidence head `c98ec1473c9de08a4a975313aff5ce1e3afef968`; the handoff identifies shipping source `db93a10e30e644edaf75bcc1150b6115d3d0ffce`. Version sync commit `fbe614ef139770264427ebae8ecf6036c14f601f`.

## G12-A01 — approved aesthetic graft

- Existing dark default Onyx Arcade finish: graphite/slate palette, muted blue nav chips, brighter baby-blue selected lettering, no resting button outline or shadow. Manage Destinations uses the same tokens and hover color; preserve keyboard focus indicator, disabled state, layout, compact icon mode and accessibility.
- Existing provider icon artwork, red brand, SNES slogans and notification artwork stay intact. Provider Connect/Browse ink complements navigation; existing provider action geometry and animation are not redesigned.
- Other finishes, light mode and forced-colors mode retain existing behavior. No new JS, dependencies, listeners or timers. No changes to runtime transfer, OAuth, Explorer media retrieval/playback or expanded video. This checkpoint does not implement the separately requested compact video layout, first-cloud sequencing or footer timer.

## Evidence and acceptance

Source owner: `extension/themes/onyx-arcade.css`; callers are the existing `extension/app.html` nav buttons and `#manage`, with their existing `extension/app.mjs` handlers and state. No operation contract, API, privilege or schema changed. Product/Chrome metadata and active version checks synchronized in prior commit. Source inspection confirms selectors and existing focus/disabled rules; build, Chromium interaction, pixel review and installed Windows acceptance OPEN (not executed by the connector). Verify 280/345/360/520 px shelf widths, navigation/overflow, active/hover/focus/disabled styles, Manage Destinations full/icon-only states and other theme modes; verify existing actions and expanded player remain unchanged. No release, no main merge.

## G12-A02 — optional Midnight Violet finish
Owner requested both the existing blue graft and the darker lab design as Onyx Finish choices. Preserve default `onyx` (blue) unchanged. Add `midnight-violet` with the existing host preference/list/apply/restore machinery; no new store, runtime listener, dependency or migration of existing preferences. First-paint cache accepts the new finish. Dark palette: near-black #09090b, midnight-steel rails #151e27, lifted graphite cards/resting controls #383c46, neutral ink #cbd1dc, selected/hover violet #483478 / #e1d5ff. Source mockup: ani-lab commit 0c0178fb. Keep existing slogan art and provider identities. Light and forced-colors retain existing behavior; compact video layout and expanded video are not touched here.
Verification: source-level inspection, added persistence round-trip test and first-paint browser cases; actual build, execution and physical/pixel review OPEN. Existing first-paint expectation for the default blue Arcade canvas was stale at #050608 and is synchronized to G12-A01 #191b22. No release or Main merge.
