# AniLab ordinary cursor appearance prototype

This lab is separate from the extension and the existing Busy Cursor Style selector. It preserves the approved pixel-grid plane and fixed nose hotspot. Uploaded reference licensing remains unverified; do not ship it until cleared or replaced with original/licensed artwork. The earlier MIT Pixelarticons SVG/license are separate.

## Approved design

- Paper Plane — Color (optional): upper-left, yellow #EBE501, orange #EC7D1A, blue #417FB1.
- Paper Plane — Black & White (factory default): identical geometry and hotspot, white body #FFFFFF, gray fold #B9B9B9, black outline #000000. Fixed classic palette.
- System Cursor: native OS cursor, not a forced black-and-white image; preserve standard pointer, text, resize and busy semantics. The card's classic arrow illustration is only a visual example.
- Switching to monochrome or System Cursor retains the custom palette. Three color pickers are shown only for the colorful Paper Plane.
- Preview is draft-only. Save persists mode and palette together with readback. Reset to default restores the factory mode and colors in the draft; Save commits. Reload restores the last saved preferences. Invalid preference data falls back safely.
- Demo storage is localStorage scoped to this origin, not extension settings. The live test area uses the draft cursor; glow is enlarged preview only and respects reduced motion. No real operation hooks.

## Future skin idea (not authorized for implementation)

The founder is exploring an SNES-era Mario-inspired skin using blue, yellow and orange, with chunky block/pixel or ASCII-like ReDown lettering. Reserve the signature colorful cursor palette for that aesthetic direction while retaining manual color selection. Do not implement the skin or automatic theme-to-cursor overrides yet. Respect saved explicit cursor preferences.

## Graft transplant contract (not implemented)

Existing graft app.mjs mounts Busy Cursor Style and Visual Feedback inside Aesthetic settings. Add a distinct ordinary Cursor Style control in that card; reuse the existing aesthetic preference owner and its storage conventions rather than transplanting demo localStorage or a second preference system. Scope static custom cursor to ReDown UI, preserve native semantic text/resize/drag/busy cursors and other webpages; no global pointer overrides, listeners or background work. Cache the small static asset on preference changes only. Ensure normal system cursor remains available, failed persistence is accurately reported, and no screenshot/auth/worker/native menu logic changes. Qualify DPI, contrast, hotspot, dark/light, both shelf and full views, storage failure, save/reset/reload, accessibility, existing busy behavior and packaging/CSP. Do not wire loading animation to real operations yet. No changes to 1.0.8 or the graft in this assignment.
