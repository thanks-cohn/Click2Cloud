# P0 — ReDown 0.3.32.8 Windows virgin-install authorization recovery

## Baseline and controlling objective

Start from the exact A-functional runtime `48c90530f0429c90a121c8ead101bceed52aa860` (0.3.32.8). This is a narrowly scoped repair branch, independent of Part B. Review the original Part A handoff and capability ledger at delivery commit `91080c464438360db2dbd9faf967ac7cfcc24cdb` under `codex/2026-11-30-silent-auth-recovery/`. Do not import unrelated changes.

Product vision: Login, click Save, done. Concurrency protection must never become a customer-facing deadlock. An ordinary customer must be able to click the same Connect button again to recover from an unsuccessful login, without restarting Chrome, reloading ReDown, clearing storage, or waiting ten minutes.

## Observed physical Windows incident

On November 30, 2026, the owner installed the pinned runtime in a wholly fresh Chrome profile. The Google Drive card showed:
- Connecting...
- "Authorization is in progress. Finish or close the sign-in window before retrying."

No authorization window was visible to the owner. The state prevented further progress. Treat this as a P0 Windows alpha acceptance blocker. Do not assume the underlying cause from the screenshot alone.

## Investigation

Read `src/basic/lib/auth.js` and trace the actual Remotes button, its messaging path, status presentation, identity API invocation, and authorization result. At the pinned baseline, OAUTH_WINDOW_MS is ten minutes, interactive() persists a session pendingOAuth marker, and flight() retains a slot until the underlying browser promise settles even if the caller's deadline expires. These are leads, not a proven diagnosis.

Google uses chrome.identity.getAuthToken; Dropbox and OneDrive use launchWebAuthFlow. Investigate each relevant browser contract independently, including virgin unsigned-in Chrome profile, account selection, user gestures, browser window visibility, policy/error results, callback loss, Worker restart, session marker ownership, unsettled promises, timeout, cancellation, and double clicks. Establish a reproducible failure before choosing the repair. Distinguish a real active browser flow from a marker or promise with no recoverable UI. Do not assume that Chrome exposes an identity popup handle or cancellation API.

## Required customer behavior

Keep the same provider Connect/Connecting control actionable. A deliberate subsequent click must do useful work toward recovery, not just return AUTH_CONNECTING again.
- If the existing browser flow can be safely resumed or focused using supported APIs, do so.
- If the previous attempt definitively failed, was cancelled, expired, or can be safely superseded, fence it and allow a fresh user-initiated attempt.
- If Chrome cannot cancel, inspect or focus a still-live request, design a supported recovery path and explain any unavoidable platform boundary in clear actionable UI. Do not blindly open competing consent flows or claim cancellation that did not occur.
- Recover orphaned markers and stale in-memory slots with explicit ownership and bounded behavior. A timer alone is not sufficient. A stale callback must never commit credentials, overwrite a newer account binding, or release another attempt's ownership.
- Genuine in-progress login must not spawn duplicate windows on rapid clicks. Successful login must converge promptly to the connected state; genuine policy denial and consent cancellation must be represented accurately.
- No recurring extra dialogs, mandatory reload, Chrome restart, manual storage reset, or ten-minute wait as the normal recovery workflow. No automatic consent or silent interactive popup loops. Explicit customer action remains required for new consent.
- Retain the original account/root and operation identity for pending saves. Continue original save exactly once when recovery proves authorization, without weakening uncertainty fencing, cancellation or consent.
- Apply the behavior consistently to Google Drive, Dropbox and OneDrive. Audit Cloudflare for the same trap; change it only if the equivalent defect is demonstrated and the fix is isolated. Do not alter aesthetics except necessary Connect status and recovery behavior.

## Verification

First capture baseline results and reproduce the issue at the production seam. Add deterministic fault-injection coverage for missing/invisible window, browser request never settling, late callback after retry, cancellation, timeout, orphaned session marker, Worker restart during login, repeated rapid clicks, true active consent, success, provider rejection, wrong-account result, concurrent status refresh and existing pending native save. Assert useful action on retry, no competing authorization commits, no stale cleanup of new ownership, no duplicate save, and accurate status.

Use packaged headed Chrome with real user gestures and fresh disposable profiles for native identity behavior where supported. Test first click, second click, visible consent, cancellation/retry, browser restart and connected state. Separate real Chrome behavior from mocked/provider fixture outcomes. For physical Windows and live-provider tests that require owner credentials or unavailable access, deliver precise repeatable acceptance steps; leave the gate explicitly open until independently verified. Do not request or log secrets or tokens.

Preserve all 937 baseline regression tests and 14 packaged media playback cases, along with working native right-click, silent authorization recovery, screenshot/shortcut/manifest contracts, provider engines, upload/download behavior, extension identity and existing UI. Run the relevant suites and full regression suite; do not weaken tests, change dependencies unnecessarily, expand browser permissions without approval, or rebuild unrelated architecture. Report any pre-existing or newly discovered failures accurately.

## Deliverables

Commit and push the isolated repair on `codex/2026-11-30-03328-login-retry`. Include a root-cause report with evidence and remaining uncertainties, changed-file inventory, before/after test receipts, explicit remaining acceptance gates, and exact runtime SHA. Produce a prebuilt unpacked extension ZIP with SHA-256, retain a known-good fallback, and supply a single Windows CMD chain using && for git clone, exact checkout, npm ci, build and opening dist\\click2cloud. Provide fresh-profile test instructions and expected behavior. Document integration guidance for Part B; do not merge into Part B or other branches without separate instruction.

The assignment is not complete merely because the error is explained or the deadline shortened. Deliver the best supported customer-facing recovery path and clearly identify any browser limitation that remains.