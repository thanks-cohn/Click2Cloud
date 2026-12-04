# ReDown 3.34.3 loading artwork

The loading host in `src/explorer/loading-visual.mjs` mounts one layer inside an already sized container. A built-in module exports a mount function that receives a container and returns `setPaused(boolean)`, `setReducedMotion(boolean)` and `destroy()`. The host owns visibility, the motion preference, fallback and teardown. A replacement should append only decorative content, use the host's available frame, handle both preferences immediately and release any animation, node or object URL on destruction.

| Artwork | Geometry, palette and operation |
| --- | --- |
| Mathematical geometry | `src/explorer/loading-visuals/math.mjs`. The existing 640 × 480 canvas has three 360-step curves, 1.4 px strokes, and rose `#ee4566`, blue `#6eb8e8` and lavender `#b09bdf`. The phase uses elapsed milliseconds divided by 3000. Artwork is contained within the frame at 65% opacity. The host pauses its animation frames and paints a still in reduced motion. |
| Harmonic signal | `src/explorer/loading-visuals/harmonic.mjs`. A 240 × 180 SVG draws three quadratic curves approximately 170 units wide with round 1.4-unit strokes in the same palette. The scoped rules in `extension/app.css` move the group by ±4 px over 3.8 seconds per direction and vary its opacity from 62% to 100% inside the 65% artwork layer. Reduced motion removes the animation. |
| Unavailable image | `extension/history-preview-unavailable.mjs`. A separate static local SVG draws a sleepy lavender cloud and small frame. The CSS bounds it at 68 × 46 CSS pixels. It is decorative and has no preview selector or stored-image URL. The card renders the accessible reason and any legitimate recovery action. |

For branding changes, replace the artwork in the corresponding module and, for harmonic movement or unavailable illustration scale, edit only the corresponding CSS selectors. Keep the loading mode identifier and the mount lifecycle so saved preferences and the viewer remain compatible. Preserve a fixed frame and a still reduced-motion state. The illustration can be replaced independently of both selectable loading visuals.

Gallery uses `galleryLoadingVisual` and defaults to mathematical geometry. History uses `historyLoadingVisual` and defaults to harmonic signal. The existing loading visual API takes optional `context: 'gallery' | 'history'` and defaults to Gallery. Each key has its own revision and 8 MiB media limit. The stored formats are PNG, JPEG, WebP, GIF and MP4. A choice to remove active local media returns only that context to its built-in default.
