# Basic providers — premature interactive authorization timeout

**Status: OPEN — owner-reported UX defect; authentication subsequently worked.** November 30, 2026. Golden Alpha 1 candidate 0.3.24 / 8c3fd4d (owner's current test context; correlate actual loaded build).

## Exact observation

The owner was performing Google's two-step verification, approximately two minutes into interactive sign-in. The Shelf showed Google Drive "Checking authorization..." and the Dropbox card displayed: "The provider service took too long to respond. Check for an open sign-in window, or reopen the Shelf." OneDrive and Dropbox displayed Reconnect. The owner reports having to click again, and subsequently confirms that it works. Basic testing followed Cloudflare onboarding. The screenshot does not establish that the Dropbox error was caused by the Google sign-in, that a provider session expired, or that any particular timer is responsible.

## Owner's desired behavior

If the wait is controlled by REDOWN, allow at least five minutes of unresolved interactive authorization before presenting the generic timeout message, subject to real provider/browser cancellation or expiry. A human taking one or two minutes to complete MFA should not have to click Sign In/Reconnect again. Show a calm waiting state while the same attempt remains valid; complete immediately on a verified callback, not after an artificial five-minute delay. At approximately five minutes without verification, a helpful timeout/check-sign-in-window message is acceptable. Do not imply the attempt failed if it remains valid; preserve it where supported and reconcile late callbacks without duplication. Explicit denial, cancellation, confirmed expiry or genuine failure should be handled promptly and accurately.

Keep ordinary bounded network/API timeouts separate from interactive authorization lifetimes. Do not globally inflate timeouts, weaken MFA or authorization, add unnecessary polling, duplicate OAuth sessions, or invent a parallel authentication engine. One provider's interactive wait must not block or falsely mark another provider as failed.

## Investigation-only assignment

Trace exact string source on the pinned candidate, timer ownership and duration, request type, OAuth lifecycle, Shelf response handling, late callback, and provider isolation. Distinguish RPC/UI response deadline from actual auth attempt expiration. Record original vs controlled states, time-correlated receipts and the first divergent boundary. Test delayed completion at one, two and near five minutes, unresolved five-minute case, genuine cancel/expiry, close/reopen Shelf, concurrent providers, and callback after a UI deadline. Confirm one original attempt, no unnecessary second click, and actual provider connection/readback where authorized. Use existing production APIs and isolated fixtures; no live-account destructive changes.

This is a separate investigation item, not evidence of the earlier Cloudflare default-activation issue. Preserve Golden Alpha 1 success. No production edits or repair without separate owner approval on this audit branch.

## Additional owner observation — successful login requires a second click

The owner reports that after finishing provider login, the Shelf still requires clicking Login/Sign In again; on that second click the connection completes automatically. Exact provider, operation IDs, callback receipt and elapsed times for this additional observation are not yet established. Do not infer that OAuth succeeded internally merely because provider login was completed; investigate whether the original attempt completed, persisted credentials, or lost its continuation, and whether the second click is actually a new OAuth attempt, cached-session authorization, reconciliation or merely UI refresh.

**Required experience:** one REDOWN Sign In click, complete genuine provider login/MFA/consent, then REDOWN automatically receives and validates authorization, persists the connection, updates the correct provider card, and prepares authorized save capabilities. No second Login/Sign In/Reconnect/Refresh click or mandatory Shelf reopen after successful authorization. If a save was admitted pending authorization, resume that same operation where supported; no duplicate save or false readiness. A verified callback arriving after a presentation deadline must reconcile the original attempt where still valid. Preserve cancellation, denial, expiration, explicit provider requirements and real authorization boundaries.

Extend the audit with matched immediate/delayed callback controls, callback arriving before and after Shelf/RPC deadline, Shelf close/reopen, service-worker interruption/restart, and independent provider state/UI verification. Capture exact original and second-click paths, attempt IDs, callback, exchange, persistence, readiness and UI event ordering; compare state immediately before and after the second click. Determine what the second click does and why the first attempt did not automatically accomplish it. Test the five-minute warning policy separately from callback completion. Use the existing canonical auth owner, not an added polling engine or competing state machine. Record if/then/because evidence, and retain unresolved status if historical attribution is missing. Investigation only; no production repair without separate approval.
