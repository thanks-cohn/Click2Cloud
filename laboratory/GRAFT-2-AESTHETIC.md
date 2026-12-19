# Graft-2: Onyx Arcade

> Chronological engineering ledger, not a list of simultaneous requirements. Latest owner refinements supersede earlier ones: See You Soon / Geist Pixel, black transitions, persistent genuinely visible motion, black or existing motion ONLY (all earlier static fallback policies withdrawn; reduced motion stays black); debug popups default ON during development until explicitly disabled. See [combined audit](../lab/AUDIT.md) for unresolved verification and current authority.


Owner requested a separate theme derived from Onyx, not a replacement. Onyx Arcade reuses the Onyx base layout and all five existing finishes, with opt-in double inset outlines (electric blue outer, finish-sensitive contrasting inner) on header, footer and cards. Outlined SNES-inspired lettering is limited to promotional slogans. No changes to ordinary interface typography, authentication, storage, transfer or notification behavior in this commit. Existing theme defaults remain unchanged. A host unit regression is included; packaged browser and physical Windows visual acceptance remain open. Notification master switch repair is separate.

## Owner visual acceptance refinement
Owner approved the slogan lettering and rejected the outlines on cards and around entire bars. Retain the approved slogan rules byte-for-byte. Restore unmodified Onyx cards, dialogs and controls; use only two adjacent one-pixel horizontal rules at the header/body and body/footer boundaries (no perimeter or vertical outlines). The existing footer selector applies where the shell has its ordinary footer, not the floating Explorer manage control. All other themes and notification behavior remain unchanged. Browser visual acceptance pending.

## Open regression report — crash after divider refinement (2026-12-05)
Owner reports ReDown crashed around the change from full outlines to two horizontal dividers, possibly immediately afterward. Exact installed revision, timing, symptom, recovery and trigger are unconfirmed. Candidate comparison: original Onyx Arcade fa374a7947811df8c2f997889d4d6d10725d5c9c versus divider-only 1c8d2c409cf3ed41c04ce69451e8117dd76c58e9. Do not attribute causality to CSS on temporal association alone. Earlier CMD showed 1,447,469,056 bytes free following repository cleanup, versus 54,087,680 bytes before; space at crash unknown. Previous storage pressure/eviction is a competing hypothesis, not a diagnosis.

Collect before reload if possible: secure Basic Diagnostics export, extension errors and their timestamps, installed revision/build information, free space, affected view and action, whether Shelf disappeared/Chrome closed/engine became unavailable, what restored operation. Windows application error events are supplementary. Preserve profile, saved configuration and History; no destructive cleanup or profile reset as a diagnostic step. Compare exact builds under comparable conditions using isolated test profiles, same actions and available space; identify actual failure boundary. Treat crash as open blocker to claiming stability. Deep Space Sapphire remains a standalone ani-lab mockup pending approval; no palette or runtime fix is implied by this report.

## Deep Space Sapphire — owner-directed recolor (2026-12-05)
Implemented in e7df99f4: default dark Onyx Arcade now uses a near-black canvas, midnight sapphire rails and card surfaces, electric-blue horizontal dividers, and a small static glow on the existing authenticated card marker. The approved slogan declarations are unchanged. Original Onyx, light mode and the four other named Onyx finishes remain unchanged. Existing dimensions, card actions, animation, authentication, storage and transfer behavior are not modified. The palette is confined to the existing Onyx surface scopes and excluded in forced-colors mode. No new elements, timers, filters or full-card outlines. Browser visual acceptance and crash qualification remain open; no assertion that this change resolves the earlier crash.


## Places Between · History access-unavailable artwork

Graft from Ani-Lab `6519471`. Four bundled static SVG scenes plus four motion variants generated once from the same deterministic pixel scene. No runtime geometry generation, image upload, timers, remote requests or worker changes. OneDrive = Game Boy green; Google = monochrome; Cloudflare = sepia; Dropbox = lavender. Unknown providers keep the previous icon. Existing access-denied classification, feedback, retry, read and authentication behavior are unchanged. Use the existing preview visibility set; at most three intersecting eligible decorations (center plus immediate eligible neighbors) have their motion asset mounted. Release departing motion elements before mounting replacements; collapse, gallery, hidden tab, reduced motion and teardown remove active motion. Static and animated resources may remain browser-cached; no guarantee of immediate process memory reclamation. Browser performance and Windows low-memory acceptance remain open.

### Scroll-settle and replaceable still art

Every scroll event immediately removes the motion overlays, leaving the already-mounted static artwork visible. A single trailing 250 ms timeout per History view allows the existing three-scene budget to resume only after scrolling settles; the timeout is cancelled on view teardown. No periodic timer, worker, authentication change or transfer logic change. Static images stay mounted under motion, which is hidden until its load event. Custom bundled PNG paths can be set in the static override map independently of the motion assets. The map remains empty pending owner-supplied PNGs; existing static SVGs remain valid. Actual paint timing and browser memory reclamation require browser acceptance.

### Owner-provided reconnect still artwork

The uploaded `extension/artwork/reconect.png` is preserved unchanged (1254×1254 RGBA). A single 320×320 alpha-preserving downsample `reconect-static.png` is shared by all four provider static fallback states. No recoloring; no changes to motion artwork or the scroll budget. Static source remains mounted beneath the animated overlay, so rapid scrolling restores the mascot without waiting on a new image load. Optimized PNG is approximately 400 KiB, decoded RGBA pixels approximately 400 KiB rather than 6 MiB for the original. Browser caching and actual paint timing require acceptance testing.

### Persistent viewport motion — owner refinement

Supersedes the earlier immediate scroll-release behavior: a visible active scene keeps its original motion element during scroll and after settling, regardless of center ranking. Departing/ineligible scenes release before new allocation; new visible scenes remain static during scrolling and may fill vacant slots after the existing single 250 ms quiet window. The hard three-scene cap, hidden-tab/gallery/reduced-motion/teardown guards and static baby-blue reconnect artwork are unchanged. No speed threshold, added timer, or background worker. Selection checks exercised eight scenarios and 1,000 simulated transitions; committed Node regression tests are pending execution in the repository test environment. Actual viewport timing, paint and memory behavior remain subject to physical Chrome acceptance.

### Pixel typography experiment (separate graft-2-pixel-fonts branch)

Bundle the upstream Google Fonts Rubik Broken Fax Regular and Coral Pixels Regular TrueType files with their respective SIL OFL license notices. History access-unavailable cards only: use Rubik Broken Fax for a `To log in` heading on login/account-reconnection cases, and Coral Pixels with browser-synthesized italic for the existing explanatory text. Permission-only cases retain their original wording without a login heading. Existing feedback, retry/actions, status semantics, motion-slot budget, PNG, and all other UI remain unchanged. Fonts are locally referenced and loaded on demand, no network font service or dependencies. Upstream sources: https://github.com/google/fonts/tree/main/ofl/rubikbrokenfax and https://github.com/google/fonts/tree/main/ofl/coralpixels. Full upstream TTFs add 1,127,236 bytes before licensing and text changes; browser legibility, color glyph rendering, synthetic italics, layout and memory acceptance pending.

### Owner simplification — Come Back

Supersedes the two-font experiment: every History access-unavailable artwork displays only `Come Back` in locally bundled Rubik Broken Fax. Preserve the exact original error message as visually hidden live-status text and a native hover tooltip. Unrelated preview errors, actions and animation behavior remain unchanged. Remove Coral Pixels TTF, its license copy and CSS reference (636,629 bytes from the package). Retain Rubik Broken Fax and its SIL OFL notice. Browser visual and assistive-technology acceptance remain open.

### Welcome-style provider subtitle

Keep `Come Back` in Rubik Broken Fax above a visible `Log in to <provider>` subtitle using the Welcome notification's system-ui/-apple-system/Segoe UI sans-serif stack, 13px, weight 550, line-height 1.42 and zero letter spacing; use the current History theme text color for contrast rather than copying the Welcome background or shadow. Provider names come from the existing History provider map (Google Drive, OneDrive, Dropbox, Cloudflare R2), with a generic cloud-account fallback. Original diagnostic text remains in the live status and hover tooltip; the subtitle is decorative guidance, not an auth action or permission guarantee. No extra font assets, dependency, timer or animation changes. Browser visual acceptance pending.

### Black gallery/disclosure fallback — owner direction

Keep the same artwork footprint with a plain CSS #000 background. New or reopened unavailable artwork starts empty/black; scroll events may mount the existing Cluddy PNG for eligible nonanimated cards, while a settled motion scene retains its identity. On successful motion load discard its underlying PNG. Opening a History gallery cancels the existing scroll settle timeout, releases active motion and removes still images in visible artwork; closing resumes the existing budget with a black fallback until motion loads. Disclosure collapse/offscreen release removes both image nodes. Reduced-motion users retain the static image when eligible. No additional assets, timers, network, authentication, storage, actual image preview or gallery logic changed. Browser caches may still retain image data; no promise of zero CPU/RAM or immediate reclamation. Dedicated lifecycle regression added; Node and physical Windows/Chrome acceptance remain pending.

### See You Soon / Geist Pixel subtitle — owner refinement

Replace the visible heading with `See You Soon`, retaining Rubik Broken Fax. Keep the provider-specific `Log in to <provider>` subtitle, now using the locally bundled official Geist Pixel Square regular WOFF2 face (28,540 bytes; SIL OFL notice included). Square selected as the conventional pixel shape; preserve 13px size, 1.42 line-height, theme contrast and system-font fallback. No network font request, new dependency, preview/gallery, authentication, animation budget, timer or storage change. Existing standing Codex regression instruction remains in force. Upstream: https://github.com/vercel/geist-font; font blob 02cd121c51af45ed4873e6996477a9b25a46f0cc. Actual browser typography, fit and performance remain pending.

### Next release — four open owner regressions

See `laboratory/CODEX_GRAFT_2_RELEASE.md` on dedicated Codex branch. Notification Settings integration, anchored Image/Media disclosure and Cluddy flash, visible History pagination (owner reports 83 results/no controls), and explicit site: search with filename-only default are release gates. No runtime fix yet. Onyx hover/scroll-end reveal is a possible cause, not confirmed. Preserve protected artwork and runtime invariants.

### Customer notification opt-out clarification

The release work order requires saved notification switches to suppress the actual automatic popup rather than change its style; debug/legacy diagnostic popups have a separate persisted OFF-by-default switch. Master OFF overrides all automatic popup routes. No fallback bypass; preserve inline truth, diagnostic data and explicit Settings previews. Runtime implementation remains open.

### Development default correction (supersedes preceding OFF-by-default note)

Keep debug/legacy popups ON by default for current development when unset. Honor the saved switch, including OFF, and master precedence. Later change only the unset default to OFF for customer release on explicit owner direction, preserving saved choices. No hardwired enable/disable. Runtime implementation still pending.

### Historical resource-first proposal — SUPERSEDED by final two-state policy below

Historical proposal only: black for newly encountered scrolling cards, up to three animations after settling. The earlier reduced-motion Cluddy exception is expressly withdrawn. Do not implement it. Release departed/hidden/collapsed/aborted assets, avoid stuck active identities on error, preserve exact provider-specific text and original diagnostics, no collision or clipping outside frame. Codex must audit actual scrolling container, compositor, lifecycle, race and resource behavior and document proposed solutions. See current release contract. No runtime modifications in this documentation checkpoint.

### Pre-handoff audit refinements

See [decision register](GRAFT-2-RELEASE-DECISIONS.md) (A01–A05). Preserve truthful access guidance rather than blanket login text for permission/wrong-account failures, actual History viewport containment, black-until-settled, one existing settle gate, motion residency cap of three, failure/stale callback cleanup and no static fallback in any History artwork state. Fix pager visibility before measuring final card anchoring. No runtime implementation or performance claim in this checkpoint.

### FINAL owner direction — black or animation (active contract)

Supersedes every prior still-image, Cluddy, static SVG and reduced-motion fallback instruction above. The existing History access-unavailable artwork frame is black CSS unless one of the four existing provider motion SVGs is eligible; at most three motion elements mounted (including loading). Keep existing visible motion during scroll only while actually intersecting; no new mount until existing 250 ms settle. Reduced motion, unallocated/unknown provider, load failure and gallery/disclosure transition: black. Remove obsolete History still-image branches, CSS and exclusively unused package assets after reference audit; preserve unrelated mascots and original assets in Git history. Text, truthful diagnostics and real previews remain protected. No new controller/timer. See A06 in decision register. Documentation only; runtime OPEN.
