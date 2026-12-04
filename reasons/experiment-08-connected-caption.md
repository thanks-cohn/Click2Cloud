# Experiment 08 — Onyx Connected caption superimposition

Baseline runtime: owner-confirmed Experiment 07 0828ed1. Owner field record bc067be. December 3, 2026 screenshot shows Google Drive's Connected caption and focused/hovered Connected action visibly superimposed on a narrow wrapped provider heading.

## Source finding
extension/basic-provider-cards.mjs paint() deliberately maintains both .onyx-free-caption and [data-connect] for separate status and accessible reconnect control. extension/themes/onyx.css positions the connected alternate action absolutely at a fixed 42px top offset (58px for transfer focus), makes it visible on hover/focus, and leaves the ordinary caption visible. A wrapped provider name and shifting grid geometry can make the two labels and title collide. Do not delete the Connect action or change authorization.

| ID | Before | After |
|---|---|---|
| V01 idle | Ordinary caption visible | Same |
| V02 focused/hovered connected action | Both status and action can paint | Caption hidden while action is visible |
| V03 wrapped provider heading | Fixed absolute offset | Anchor action to actual caption geometry on supporting Chrome |
| V04 active transfer, focused reconnect | Separate fixed position can conflict | Same caption slot; transfer temporarily visually hidden while reconnect is focused, restored on blur |
| V05 logout, browse, refresh | Existing layout and handlers | Unchanged |
| V06 disconnected Connect | Existing behavior | Unchanged |
| V07 non-Onyx themes | Existing behavior | Unchanged |

## Evidence and limitations
Executed Chromium 144 via Python Playwright on minimal DOM reproducing source layout/connected focus styles with exact appended CSS. Four viewport widths 320, 360, 420, 560 × Google Drive, Dropbox, OneDrive = 12 focused cases per baseline/candidate. Baseline 12/12 both labels visible. Candidate 12/12 caption hidden, action opaque, alignment within 1px, no provider-name intersection, actual button click handler invoked; synthetic active transfer hidden while focused and restored after blur. Baseline duplicate visibility is not a claim every width physically overlaps. CSS anchor support verified in local Chromium. Full production CSS/package not run; test fixture modeled relevant source only. Added targeted packaged regression to existing scripts/test-alpha1-onyx-browser.mjs (not executed here). Older browsers lacking anchor-scope still get duplicate caption suppression, but exact alignment is unqualified. No change to card grid, provider name wrapping, auth, runtime message, screenshot, manifest, folder or right-click logic. Temporary transfer visual replacement is an explicit presentation decision to avoid another overlap. Windows screenshot/keyboard/hover validation pending; independent Codex approval still required. Rollback: 0828ed1 runtime, preserving Experiment 07 record.
