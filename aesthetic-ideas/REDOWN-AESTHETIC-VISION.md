# ReDown — A Living Utility
## Founder aesthetic vision and animation doctrine
**Tinker & Co. · AniLab · December 4, 2026**

Living design reference, not runtime authorization or evidence of acceptance. The [product vision: A Day in the Life](https://github.com/thanks-cohn/Click2Cloud/blob/1.0.8/1.0.7/VISION.md) controls functional behavior.

> ReDown should have character without becoming a chore. Click, clack, done.

## 1. The experience
The engineering absorbs complexity; the aesthetic expresses simplicity. A customer sees something, saves it, and moves on. ReDown should feel tactile, nostalgic, playful, and coherent without becoming another activity to manage. Its personality belongs to the moments that matter: first arrival, real work, genuine completion, and understandable problems. An established customer who chooses silence must get exactly the same dependable service.

## 2. Visual vocabulary and the customer's journey
| Moment | Visual reference | Meaning and boundary |
| --- | --- | --- |
| First arrival | Friendly little cloud, paper-textured blue Welcome, neon blue frame, title entrance, soft sheen | Install-only welcome; dismissible and independent of Local saving and authorization. |
| Ordinary navigation | Upper-left paper airplane | A tiny signature of the product, not an operation indicator. |
| Actual pending work | Pixel Cloudy, LCD gray or colorful 16-bit direction; existing loading visuals | Activity only; never an invented delay, fake percentage or proof of authentication. |
| Verified save | Blue Success, star celebration, existing Classic R / Cloud Celebration choices | Confirm only actual verified delivery; honor feedback preferences. |
| Confirmed storage exhaustion | Paper-lamp scene, embarrassed cloud, warm light and blue neon frame | Explain affected destination and recovery; no blame and no automatic reroute. |
| Established use | Silent feedback or restrained motion | Respect attention and preserve full functionality. |

The small cloud (Cluddy/Cloudy in prior discussion; naming not settled) uses expressive gestures, a helicopter hat, paper-cut and pixel forms. Do not conflate every asset or place the mascot everywhere. Welcome and Storage Full have their own approved compositions; leave Success intact unless expressly authorized. Future expressions and additional invitations are ideas only.

The [paper-lamp mockup](../mockups/storage-full-paper-lamp.html) records the approved compact room composition. The graft already has Welcome entrance/trace/mascot/sheens and Storage Full renderers; inspect the actual source rather than inventing a replacement. Animation and text remain separable; readable copy, dismissal and focus work even when motion is unavailable.

## 3. Ordinary cursor: approved prototype, not shipped
- Factory default: monochrome paper airplane, white #FFFFFF body, gray #B9B9B9 fold, black #000000 outline.
- Optional colorful plane: yellow #EBE501, orange #EC7D1A, blue #417FB1; three independent color pickers.
- Optional System Cursor restores native OS behavior.
- Identical pixel silhouette and fixed nose hotspot for both planes; upper-left permanently, no direction tracking.
- Preview, Save and Reset remain separate. Keep custom colors when switching modes; respect saved explicit choices. Reset restores monochrome and the factory palette on Save.
- Ordinary cursor and existing Busy Cursor Style are distinct. Preserve native text, resize, drag, and meaningful busy affordances.
- The optional glow is a demo preview; eventual actual pending-state shimmer is an idea, not approved for runtime integration.
- The uploaded artwork license is unverified; clear rights or replace with independently original/licensed artwork before shipping.

See [cursor contract](../mockups/paper-plane-cursor/README.md), [demo source](../mockups/paper-plane-cursor.html), and [live lab](https://redown-cursor-lab.regalfyre.workers.dev/). Demo preferences are not extension preferences.

## 4. Skins are costumes, not machinery
Onyx's presentation — cards, motion, arrows, spacing and typography — is aesthetic only. Preserve existing themes, current theme defaults and Aesthetic API ownership. Never transplant a competing save/auth/routing mechanism to achieve a visual look.

### Future 16-bit skin (founder concept)
A blue/yellow/orange nostalgic SNES-era direction, evocative of a beloved 16-bit cartridge without copying game logos or assets. Founder specifies:
- Orange background (#EC7D1A), blue outer enclosing frame (#417FB1), yellow inner lining (#EBE501).
- White ReDown wordmark with yellow inner lining and blue outer contour; the initial **R is distinct from the rest of the wordmark**.
- White lettering with blue outlines throughout, bright yellow section dividers.
- Blocky pixel/bitmap or ASCII-like lettering, legible at small sizes.
- The colorful paper airplane belongs aesthetically to this skin. No automatic override of a saved cursor preference.
- A distinct R emblem is the current mockup's interpretation; exact emblem geometry, fonts, layout, skin name and further color refinements are not final.

See [16-bit skin mockup](../mockups/snes-skin.html). This is a visual sketch, not a functional extension or an instruction to ship a skin.

## 5. Animation grammar
Every animation has a purpose: acknowledgement, orientation, truthful progress, verified outcome or optional delight. A single brief flourish is often enough. Do not make motion the sole carrier of meaning.
| Effect | Trigger | End / interruption |
| --- | --- | --- |
| Welcome reveal | Eligible first welcome | Dismiss, navigate or reduced motion; no blocking |
| Loading cloud | Actual pending work on the affected surface | Settle on actual result, cancel visual on unmount |
| Success star / celebration | Verified eligible success | Brief bounded display; honor feedback preferences |
| Storage Full lamp reveal | Confirmed eligible quota/disk failure | Readable static notice; dismiss independently |
| Cursor glow | Explicit lab preview only | Disable/unmount; no runtime claim |
| Theme transition | Explicit theme selection | Complete or cancel visual; selected theme remains authoritative |

The existing [advanced theme switch specification](ADVANCED_THEME_SWITCH_ANIMATION_MODULE_2026-11-21.md) is the reference for optional glossy spheres, drop-away, color wave, typography transition and one quick sheen. Advanced motion OFF by default; ordinary selector and sun/moon must remain independently usable. No strobing, repeated bright flashes, heavy blur or unbounded loops. Any proposed idle motion is visible-surface-only, bounded in resources, and stops when hidden, dismissed or reduced motion is requested.

## 6. Engineering doctrine
- Existing state and receipts govern visuals, never the reverse. No optimistic success or fake progress.
- Aesthetic modules are optional, scoped to the ReDown interface, detached from screenshot routing, auth, remote-save engine, worker lifecycle, right-click registrar, Queue and History persistence.
- No new global shortcuts or movement listeners, no duplicated preference owner, no new infrastructure for an effect. Reuse supported notification renderers and settings writers.
- Failure, absence or removal of visual assets must degrade gracefully to usable static controls; never block operation, focus, or navigation.
- Honor reduced motion, high contrast, keyboard/touch, screen readers and narrow Shelf widths. Do not hide dismiss or Save behind timers. Preview samples must not create receipts or perform real operations.
- Keep saved versus draft choices distinct. Real notices supersede demos. Clean up listeners/animation handles on close, rerender and page hide. Avoid background wakeups and animation spam.
- Preserve exact verified functionality. Repair, not reinvent. AniLab is for isolated experiments; transplant only approved scoped modules after inspection, testing, licensing and explicit authorization.

## 7. Acceptance and reference map
Qualify before runtime integration: visual fidelity, dark/light, narrow/full layout, DPI, fixed pointer hotspot, keyboard and native cursor semantics, reduced motion, rapid repeats, storage failures, saved preference reload, no asset/network dependency, and no core performance/regression changes. Live provider and Windows acceptance remain separate gates.

| Reference | Status |
| --- | --- |
| Paper airplane and its three-mode selector | Approved AniLab prototype; browser testing and rights clearance open |
| Paper Welcome, blue Success and paper lamp Storage Full | Existing approved visual direction; graft reference, not new runtime authorization |
| Pixel Cloudy and loading choices | Existing direction; reuse current preference and actual status |
| Advanced theme transition | Optional prior spec, not presumed implemented |
| 16-bit skin and distinct R | New visual concept; review requested |
| Real pending cursor shimmer | Future idea, deferred |

The reliability mission in 1.0.8 takes precedence. This document is a reference for artists, engineers, agents and future audits, not permission to merge AniLab or change any production state.

The destination: the product can be charming when it appears and invisible when the customer needs nothing from it. Its usefulness must never depend on its charm.
