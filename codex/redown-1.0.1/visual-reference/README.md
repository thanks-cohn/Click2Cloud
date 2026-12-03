# Visual reference / transplant map
## Immutable source snapshots
Ani-Lab repository: https://github.com/thanks-cohn/ani-lab
Pinned source commit: 1030dc01b8b6e6dcfe3607b1ac02ab4ec31fcb12
- V1 Black Console: `redown-cloudy-loader-v1/` (module, demo index, original README).
- V2 LCD Gray and LCD Green: `redown-cloudy-loader-v2/` (module, demo index, original README).
- Preview originals: https://thanks-cohn.github.io/ani-lab/redown-cloudy-loader-v1/ and https://thanks-cohn.github.io/ani-lab/redown-cloudy-loader-v2/
Both modules expose `mountCloudyLoader(parent,{variant:'embedded'|'notification', label, progress:null|number, signal, inlineDemo})`; V2 adds `palette:'gray'|'green'`. Returned object `{element,update,dispose}`. InlineDemo is for reference preview only, not a live notification. V1 uses shadow DOM/CSS/SVG; V2 uses a native 160x80 pixel canvas. Use existing visual preference service and thin adapter; don't ship demo HTML/README or use remote Pages as runtime dependency. Preserve source copies byte-for-byte; document any required production adaptation separately. Source was committed in Ani-Lab; actual packaged extension/browser compatibility not yet qualified. Note V1 SVG and CSS are prototype art; V2 native pixel drawing is separate. Both need browser-level visual checks, sizing and reduced-motion verification. 
## Required default & live use
Onyx unset preference => LCD Gray. LCD Green and Black Console selectable. Worker activation should show the independent notice in place of plain progress UI. Embedded for general loading/preview surfaces; use real lifecycle, no fake progress. User selection shared by both.
## Existing approved assets
Already present at branch base: original notification artwork and implementations (see prior `codex/redown-3.35.1/notification-artwork.sha256` and CHANGE_REPORT). Do not copy or redraw assets needlessly. Storage Full artwork and visual scene already exist; wire real event delivery only. Original Onyx references from previous assignment: `e02619b90be065b1406737e1647400e5d5a344b5`, `fc72b6fd57b162a7b780aae0dd1beccab33535e2` for visual comparison only.
## Remotes approval concept
Resting connected dock: [logout glyph] [refresh reserved slot] [folder glyph]. Card hover: Browse expands leftward on existing .62s motion and Refresh appears on existing delay. Logout hover/focus: logout expands left to reveal LOG OUT, Refresh remains between Logout and Browse; Browse anchored to right. Keep actual Onyx three-sided outline and stable card geometry; no underlined Details. Existing current handlers only; this is a design specification, not a replacement HTML application.
## Media
Stable reserved video frame with Cloudy/placeholder before decode; actual poster when available. Immersive audio uses real waveform if safely computed, otherwise non-misleading placeholder and real player controls. Existing original image Media Singularity preserved, no ordinary card animation expansion.

## Image reveal (owner follow-up)
Independent Setting: Retro Battle Reveal (owner-approved unset default, alternating horizontal pixel shutters), Fade in, Instant. Preserve all legacy loader options; match transition to the actual decoded image in a reserved surface with no blank flash. Prefer opacity and simple bounded CSS reveal; no new image copies, no per-frame CPU-intensive processing. Pause/stop loader when decoded image is ready, then dispose after the cosmetic transition. Refer to BASELINE.md section A3 for lifecycle/performance/acceptance. Earlier exact reveal source is unconfirmed; do not borrow the unrelated SUCCESS animation. Existing Cloudy source snapshots remain unmodified.

## Approved reveal and preview refinement
Classic Pokémon-inspired Game Boy/SNES scene transition: alternating horizontal strips retract sideways with crisp stepped timing. Native horizontal speed slider (proposed 0.25×–2×), per-style persistence; separate loader-only and combined reveal previews for all available loaders, including both Cloudy surfaces. See A4–A5. No copied game art or flashing. Retro Battle Reveal is the approved customer-facing name and default when unset; preserve explicit choices. LCD Gray remains the independent Onyx loader default.
