# new-14 delta ledger — owner-authorized preliminary corrections

Baseline: ReDown 1.0.13 Alpha 1, 195790e263e96ea07c1c8ceeaaf54a16126f88fc. The branch is a draft for later Codex execution; no version bump or release authorization.

## N14-01a — Remove camera success text (2026-12-08)
Owner installed screenshots: after selecting OneDrive as default screenshot destination, visible "Default screenshot destination saved." expands the card; following Logout it wraps character by character and makes the provider card extremely tall. The shared card implementation applies to Google Drive, OneDrive and Dropbox. Onyx has a transitioning logout column; the camera feedback paragraph is an unpositioned grid child. This is a source-supported layout hypothesis, not installed computed-grid proof.

Owner explicitly authorized an immediate minimal fix before Codex. Commit 043df52d99099bfc327a0f8aba927f092566f40d changes exactly one line at extension/basic-provider-cards.mjs:88:
- Before: card.cameraFeedback.textContent=confirmed?'Default screenshot destination saved.':
- After: card.cameraFeedback.textContent=confirmed?'': 
The existing extension/app.css:797 hides empty camera feedback. No new visible success message, toast, timer, animation or layout change. All three cards share this branch. Existing failed/unconfirmed messages remain unchanged. Selected camera styling is unchanged in this preliminary patch; any further approved styling or error-layout work belongs to later Codex review.

Verification: fetched original .13 and patched file; exact whole-file equality after the single intended replacement; original success literal absent from patched file; all three providers still use shared implementation. Git diff confirms one removed/added line, no changes to writer, readback verification, resolver, Connect/Logout, auth, Worker, API, screenshot routing, storage or other operations. No build/test or installed acceptance performed here. Original failure/unconfirmed text can still occupy the same grid child, so its narrow-width behavior remains a foreseeable issue to inspect under N14-01, not a reason to change auth. Codex should reproduce camera success then Logout for all three providers, compare card dimensions, verify saved settings and error feedback, and record actual results. Treat this patch as already applied; do not reintroduce success text. Revert only this isolated patch if necessary, subject to owner review.

Status: PATCHED / static diff verified / installed acceptance OPEN.
