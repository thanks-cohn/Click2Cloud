# ReDown 1.0.4 — Codex starter

Work only on `1.0.4`, based directly on 1.0.1 handoff `3d1282ad6f5ad405c1edd412b3974129a5944dfd` (runtime `a0f4f26d9882e67c217521df2f076d78a03dc4a9`). Read [BASELINE.md](BASELINE.md) IN FULL; it is the binding assignment. Read the pinned 1.0.1 change report and qualification. 1.0.2 is owner-rejected; 1.0.3 planning only. Do not inherit or merge either runtime. If functionality works, leave it unchanged, except explicit approved improvements. No auth/login/retry changes, no provider-switch invitations/REALLY?/beginner policy, no monetization, no broad Settings engine, no general refactor.

Implement exactly the 20 approved requirements:
- 1–3: existing screenshot selector gets explicit Save; separate committed Default Screenshots card above paginated custom rules; page-local draft survives refresh. Fix only generated-default routing mismatch; preserve original Automatic, manual rules, existing disabled/deleted semantics, capture and delivery. Verify actual destination and receipts.
- 4–6: local first-paint guard, Cloudflare spacing and full-width Log out (same handler).
- 7–11: actual Reveal mode/speed fixes, unset Retro .25x, full Settings audit; explicit Save for animation/loading/transition preferences; other broken/unreliable settings only where beneficial. Leave working preferences alone. Reuse existing writers, verify readback and runtime effect; no global Settings machinery.
- 12–13: floating preview stacking and provider title/status layout only; no changes to provider state, handlers or auth.
- 14: remove live Preparing Worker animation AND Ready to save success notification; keep preparation, errors, consent, actual save SUCCESS and Settings preview. No once-only flags.
- 15: existing Monochrome pixel lettering from first visible frame.
- 16–17: existing API/commands and reusable browser/seeded journeys, execute this run. Narrow validated missing surfaces only, no test bypasses.
- 18–19: History filename and hostname search only, all pages; remove unnecessary Check History/Downloads screenshot message if present, preserve receipts and real SUCCESS.
- 20: testing-only all-provider Connect -> verified Save -> Logout -> Reconnect -> verified Save. Protect original authorization. Isolate/revert newly introduced regression; report original issues, no unilateral protected-engine repair.

Follow the checkpoint sequence and fault/recovery qualification in BASELINE.md. Document EVERY change (how, why, benefit, affected dependencies, evidence, reversion), deliberately untouched components, Settings audit, API/automation surface, machine-readable coverage/results and real qualification. Distinguish fixture/packaged/installed/Windows/live evidence and historical failures. No invented PASS. Build 1.0.4 candidate, proposed Chrome 3.35.4 subject to version collision check; keep extension identity, Worker digest, permission and command contracts. No publish/merge/deploy. Owner final Windows and live-provider verifier. Fundamental regression outweighs cosmetic progress.
