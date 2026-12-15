# Cluddy icon refinement — accumulating owner work order

Status: draft for the next Codex campaign; not authorization to execute the campaign yet.
Base: presentation-automation-cartography at e6b183b4579a86899014f43a068362286f51fda5 (Mini 0.1.16 / Research Kit 0.1.19).

## 1. Chrome extension icon

Replace the existing ReDown browser extension icon with the owner-selected PNG. The initial choice is the existing top-left Cluddy header artwork in the color/day presentation, reduced and framed for small icon sizes. Use the existing source `redown-mini/src/redown-cluddy-outline-lab/originals/success-cloud-mascot.png` (the same source used by `redown-mini/src/cluddy.mjs`); cross-check the actual rendered header and pinned standalone donor before deriving icons. Keep the original image unchanged. Preserve transparency; if necessary reproduce the existing foreground extraction/framing without adding an opaque background. Maintain aspect ratio, legibility and generous safe-area padding; do not use the old R icon, sun, moon, or Local cat as the new default.

Generate deterministic PNG derivatives at 16, 32, 48, and 128 pixels, optionally 24 and 64 for toolbar scaling. Store them in a clearly named asset directory and document the single source path and repeatable regeneration procedure so the owner can replace the chosen PNG later. Set manifest icons and explicit action.default_icon to the appropriate sizes, including extensions management and toolbar surfaces. Keep the selected icon independent of the Shelf appearance setting; this is a browser extension identity asset, not the Shelf header art. Do not introduce a runtime upload/picker without a separate owner requirement.

Preserve existing action click behavior, title, badge text and badge semantics, shortcuts, extension key/ID, OAuth, permissions, provider integrations, storage, routing, and notification contracts. Audit action.setIcon calls and packaging for stale overrides or missing assets. No changes to the research kit or provider functionality merely for the icon. Verify PNG dimensions, transparency and readability at actual size; verify manifest path resolution, package inclusion, stable extension ID, and toolbar/management appearance in an installed extension when available. If installed browser access is blocked, report that explicitly and provide preview artifacts rather than claiming physical verification. Publish a versioned successor package and evidence/handoff in accordance with the eventual complete campaign request; do not overwrite the 0.1.16 baseline.

Additional owner requirements will be appended before the work order is finalized.
