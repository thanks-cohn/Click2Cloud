# REAL USER — Codex implementation request

## NO CONSTRAINTS
Do not introduce arbitrary product limits or speculative architecture. Respect actual hardware, site, execution and user-configured campaign constraints. Full permission to inspect, edit, test, document and commit necessary changes on real-user. Do not merge into or modify the foundation branch. No unrelated refactors.

Repository: thanks-cohn/Click2Cloud
Target: real-user
Foundation: screenshot-and-more at 49f37f38c02ef2da5e3b2225260f7d6c01c9ab5c.

## Objective
Make existing Python research sessions vary their pacing to approximate real user interaction for authorized application testing. Add only two new public flags: --min-delay and --max-delay (seconds). Reuse existing --seed (default 13); do not add another seed flag. No new engine, profile system, action generator, or extension dependency.

## Inspect first
Trace laboratory/agent-native/campaign13/campaigns.py, chrome_images.py, experiment.py, routes.py, the actual GUI entrypoint, existing tests, and all relevant callers. Locate existing delay, scroll-delay, seed, timing, guard, cancellation, retry and report mechanisms. Existing parser supports global and local groups, preview, and campaign dispatch switches. Existing seed may affect discovery: use a separate deterministic timing RNG derived from it so pacing does not consume discovery randomness.

## Semantics
- Neither new flag: preserve exact existing behavior and defaults.
- Both flags: sample a uniform delay in the inclusive configured range before each existing logical user-facing interaction (click, right-click, menu selection, scroll, screenshot shortcut, user-facing navigation where applicable). Equal values produce fixed pacing; zero/zero adds no wait.
- Require a complete pair after global/local inheritance. Reject negative, nonfinite, reversed or incomplete ranges clearly. Permit zero and fractional seconds. No new arbitrary upper cap; retain actual execution constraints.
- Keep existing --delay and --scroll-delay semantics when new flags are absent. When enabled, randomized pacing replaces only overlapping intentional user pacing, not readiness/settling, polling, retries, verification or safety waits. Document precise precedence after inspection; avoid double sleeps.
- Use one small reusable timing helper at existing action boundaries. Do not delay internal queries, evidence collection, restoration or polling. Avoid sleeping between an irreversible action's journal commit and its dispatch; preserve current transaction boundaries.
- Use interruptible waits with existing guards, stop controls and campaign deadlines. Never reset deadlines or silently extend configured timeouts. Long intentional waits must not become spurious action failures; distinguish pacing time from action-specific timeout accounting. Respect overall campaign duration.
- Preserve Python/ReDown independence, existing action order, destination routing, acquisition and screenshot semantics, verified-only success accounting, continuation and recovery. No stealth, anti-detection or site-control bypass.

## GUI
Expose the two numeric fields in the existing GUI alongside existing timing settings; both blank means unchanged. Reuse existing seed field or expose existing seed if absent. Pass through the existing command builder, preview, saved configuration and validation paths as applicable. No GUI redesign. Ensure global/local flags and preview agree with execution.

## Evidence
Use existing reports to record effective range, seed, logical action identifier, sampled delay, actual elapsed wait and interruption when applicable. Preserve prior report compatibility and redaction. Seed reproduces the timing sequence for the same action path, not external website state. Do not claim full human behavioral fidelity.

## Foundation concerns
Read issues-and-bugs/5c4cee98572642140e67cdd3326dfd2286ccc02c.md. Existing route precedence, per-lane photography, cross-lane page preservation and acquisition/viewport count coupling are separate findings. Do not silently change them. Flag any direct interaction with new timing.

## Acceptance
Test parser dispatch, defaults, fractions, zero, equal bounds, invalid and incomplete pairs, global/local inheritance, GUI round trip, preview, reproducible RNG and independence from discovery RNG. Use fake clock or injected sleeper to test bounds, no double sleeps, cancellation and deadlines without slow tests. Test right-click, menu selection, scroll, screenshot, standalone viewport and viewport-after paths, recovery, retries and verification boundaries. Run existing regression suite. Where authorized runtime environment and credentials are available, run a small controlled live campaign; otherwise report blocked live validation explicitly. Never fabricate successful delivery evidence.

## Deliver
Implement the smallest coherent patch, audit foreseeable collisions, document exact commands and GUI usage, report changed files, tests with actual results, limitations, and commit SHA. Commit and push only to real-user. Do not merge or promote as known-good without evidence.
