# Experiment 11 — bare notification dismiss glyph

Baseline runtime: dc2b6cc (Experiment 10, owner-reported working); documentation tip ff21a7c. Owner requests a plain little × on Welcome and debug notifications, without a circle.

| ID | Surface | Before | Candidate |
|---|---|---|---|
| V11-01 | Animated install Welcome (live and Settings preview) | Filled circular background | Transparent background, no circle; existing 28px target and white × retained |
| V11-02 | Dismissible Shelf footer/detail notice (including debug-related feedback using this surface) | Inherited button border, hover fill | Bare glyph, no border, fill or shadow on idle/hover/press; existing minimum 28px target |
| V11-03 | Welcome to True Remote dialog | Inherited button chrome | Bare header close glyph, minimum 28px target; Skip and Start Saving unchanged |

Only styles in extension/welcome-notification.mjs and extension/app.css changed. Retain accessible names, native buttons, keyboard focus indicators, dismissal handlers, animation, notification placement and timing. The status-only debug surface has no close button and is not given one. Storage Full mascot and Success artwork are not part of this narrowly requested change and remain unchanged. No auth, onboarding logic, receipt, routing or provider modifications.

Validation: checked exact unique source replacements and scoped selectors; no packaged browser, full regression, or Windows visual test executed. Verify idle/hover/active appearance, keyboard focus and dismissal in existing themes and Welcome preview/live dialog; verify footer stays stationary. Rollback to dc2b6cc runtime. Pending owner/Codex qualification.
