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

## Additional P0 — Provider-independent default screenshot routing

Physical Windows owner report on the same 0.3.32.8 candidate: Alt+Q appears not to work unless Cloudflare is connected. This is an observed symptom, not yet proof of a Cloudflare dependency. Reproduce it and determine whether capture, command dispatch, destination planning, authentication/readiness, or History is responsible. Trace the registered Alt+Q command through the existing screenshot background, planner, capture and provider transfer owners. Cloudflare must not be a prerequisite for basic-provider screenshots.

### Required out-of-box behavior

With no matching explicit screenshot destination configuration, pressing Alt+Q must capture once and automatically save to the customer's default connected cloud account. No manual screenshot-rule setup, Cloudflare login, second capture, or Shelf opening is required.

- Exactly one successfully connected provider/account: automatically use that account.
- Multiple successfully connected providers/accounts: use the first successfully connected account among those still connected, ordered by persisted successful authorization/connection chronology, not provider display order, current tab, refresh order, or a hardcoded Cloudflare preference. First login is the default; subsequent logins do not steal it. Treat accounts and required roots as stable identities.
- Persist the chronology and resolved default across Worker and browser restarts. Refreshing or reconnecting the same retained account must not reorder it. Explicit sign-out/removal removes it from the eligible set; the next earliest still-connected account becomes the default for future implicit captures. For existing installations without trustworthy chronology, use an existing valid explicit preference or other reliable evidence; otherwise choose a documented deterministic migration default and do not claim historical login order was known.
- Reuse the existing safe default destination mechanism for the selected provider (for basic providers, the existing ReDown folder mode; for R2, an already authorized valid default bucket/prefix or the existing supported setup flow with required consent). Do not invent roots, bypass consent, require Cloudflare setup for other providers, or silently redirect to another account because the selected provider is temporarily unavailable. Freeze the selected route for each capture and retry its original bytes through existing recovery. If a valid route truly cannot be established, surface a meaningful recoverable status.
- Existing explicit screenshot rules, matching website/shortcut routes, and deliberate user choices take precedence over this implicit default. Preserve additive explicit routing, dedup, per-output receipts, retry and manifest semantics. The implicit fallback must not introduce an extra destination when explicit routing applies, or silently override an intentionally disabled route/configuration.
- With zero connected cloud providers, preserve the existing signed-out local PNG capture through Chrome Downloads; retain the outstanding full local History/configuration work as a separate gate unless needed for this repair. Do not require a cloud account for local capture.
- Keep Alt+Q as a registered Chrome command and preserve all existing commands and capture permissions. No unrelated shortcut redesign or permission expansion.

### Qualification

Add production-seam and installed headed Chrome cases for Google-only, Dropbox-only, OneDrive-only, Cloudflare-only, no cloud, and multiple providers connected in different sequences (including Cloudflare connected last and first). Test restart, status refresh, sign-out of the first account, reconnect, multiple accounts, configured website rules, disabled rules, disconnected or temporarily failing default, and exact original-byte retry. Assert one capture, intended account/root/path, verified provider output, appropriate History record, no unwanted fan-out, no Cloudflare initialization or dependency for basic-provider-only captures, and no extra customer interaction in the ordinary configured/authorized case. Distinguish fixture results from physical Windows/live provider proof; carry forward all open acceptance gates.

This is a second narrowly scoped P0 on the same branch, alongside the authorization retry repair. Reuse the existing production engines and preserve the Part A contracts. Document root cause, the default-selection contract and migration behavior, and the test evidence. Do not merge into Part B without separate instruction.

## Additional P0 — Native right-click menu intermittently disappears during ordinary use

Physical Windows owner report on the exact 0.3.32.8 A-functional runtime: the Chrome right-click menu keeps disappearing as the extension is used. This is a critical regression report, not yet a proven root cause. Clarify through observation whether the entire Chrome context menu fails to open or only ReDown's native menu entries disappear. The core acceptance principle is that once logged in, native Save remains available on eligible content throughout ordinary use, without reopening Shelf, refreshing, reconnecting or reinstalling.

### Escalation — repeated failure within two minutes

The physical Windows owner subsequently reported three native right-click disappearances in less than two minutes of ordinary use. Treat this as the highest-priority acceptance blocker on this branch. The report is owner-observed, not independently reproduced; whether all Chrome context menus or only ReDown entries disappear remains to be established. Preserve the affected profile and collect redacted diagnostic evidence before any reload or reset where possible. Reproduce the repeated loss/reappearance pattern, not merely first-install registration. Run a sustained headed-browser stress scenario of at least ten minutes with repeated eligible native context-menu openings and representative saves, navigation, provider state changes, Shelf open/closed and natural idle/wake cycles. Log each observation and elapsed time, expected versus actual entries, and relevant lifecycle events. Require zero unexplained missing eligible ReDown menu observations; record any genuine browser restrictions separately. A passing short smoke test or eventual automatic reappearance is insufficient. Keep the physical Windows acceptance gate open until the owner repeats this scenario successfully. Retain the audit-first and isolated-repair constraints below; do not rewrite the menu engine speculatively.

### Specific reproduction lead — fourth consecutive concurrent save

The owner subsequently reported a fourth menu disappearance and observed it after the fourth consecutive save while saves were overlapping. Treat the association with concurrency as a strong reproduction lead, not a confirmed causal threshold or proof of an intentional code limit.

Reproduce rapid native right-click saves numbered 1–4 on eligible content while earlier operations remain in flight; check the actual visible menu immediately before and after each dispatch, queue admission, transfer completion and status update. Repeat with 1, 2, 3, 4, 5 and 10 overlapping operations and matched sequential controls, including deliberately delayed fixture transfers so overlap is proven rather than assumed. Repeat for each applicable provider and Simple/Narrow/Depth, using 0.3.32.7 as a control. Trace queue/concurrency limits, active operation counts, provider state/readiness refresh, menu rebuild or removal, service-worker lifecycle, and renderer health. Determine whether any intentional admission/backpressure limit, accidental shared-state race or browser behavior explains the symptom; do not assume any of these is the cause.

The native Save menu must remain available on eligible content even when existing saves are pending or capacity is reached. If an actual capacity limit applies, use the existing supported queue or truthful admission feedback; never silently hide the native menu as a backpressure mechanism. Do not increase concurrency limits or change the queue architecture merely to mask the defect. Record exact operation sequence and timing, actual overlap, menu visibility and relevant diagnostic events with redacted identifiers. Include this scenario in the sustained qualification gate and preserve the audit-first, isolated-repair constraints.

### Owner clarification — top-level ReDown survives; nested destination tree collapses

The owner clarified that the native context menu still contains a single ReDown entry, but the previously nested ReDown destination menu is no longer nested. This supersedes the earlier ambiguity about the whole Chrome context menu disappearing. The reported sequence is four consecutive overlapping saves, with repeated collapse during ordinary usage. Do not treat a surviving top-level entry as a passing menu availability test. The failure is loss of the expected submenu/destination hierarchy, not necessarily loss of all registration. The precise identity and action of the surviving item remain to be verified.

**Nonnegotiable product invariant:** pending operations, queue admission, active transfer count, capacity exhaustion, and transient transfer/readiness state must not hide, flatten, prune, or replace the customer's valid configured native destination hierarchy. Queue/backpressure and menu topology are separate responsibilities. The existing Queue must own pending work and supported admission feedback; it must not be represented by disabling access to configured destinations. If a legitimate authorization, explicit configuration, sign-out, or browser context change makes a destination ineligible, use existing correct semantics; do not preserve revoked routes or alter Simple/Narrow/Depth behavior. Transient inability to dispatch must not be mistaken for permanent loss of the destination.

Audit the expected menu tree before/after each save and queue transition, including root/child IDs, parentId, child counts, applicable context, registration generation, and actual visible nesting. Trace whether the planner falls back to a single entry, children are removed, a partial registration is published, or Chrome naturally collapses a one-item extension menu. Identify the actual surviving item and compare the last known healthy tree. Search code and history for any intentional concurrency-related suppression or readiness-driven flattening; if found, identify the introducing commit and its original rationale. Do not claim when or why the behavior was introduced without evidence. Verify against the pinned 0.3.32.7 checkpoint and bisect the relevant history if the regression is reproducible. Preserve expected nested destination structure for the active mode and configuration throughout overlapping saves, including the fourth save and subsequent queue drain. Test actual selection of those destinations while transfers remain active; verify exact target receipts, truthful queue admission, and no duplicate saves. A surviving ReDown label, eventual restoration, a successful single save, or passing mock registration tests alone is not acceptance.

Maintain the existing audit-first constraint. Repair only the demonstrated cause through its existing owner; no speculative replacement of native menu architecture or queue redesign. If no isolated repair is established, report the blocker explicitly.

### Audit first; protect the existing native menu engine

- Trace the actual native Chrome contextMenus registration, remove/update/rebuild paths, lifecycle listeners, provider/auth transitions, selected destinations, and service-worker initialization and eviction. Examine whether the new authorization recovery or screenshot changes interfere with menu ownership or readiness. Also distinguish tab renderer crashes, unsupported pages/content, Chrome context restrictions, and actual native registration loss. The previously reported Aw, Snap renderer failure is a separate symptom until evidence establishes a link.
- Compare exact pinned 0.3.32.8 runtime against the qualified 0.3.32.7 checkpoint (b7d47657b22ce29fd0425d17ce403d9e69717903); establish whether the failure is inherited or newly introduced. Preserve the existing Simple/Narrow/Depth semantics, identifiers, explicit destinations, and native menu architecture.
- Capture chronological redacted diagnostics around disappearance and reappearance: Worker lifecycle, registration generation, expected menu IDs and actual create/update/remove outcomes, runtime.lastError, mode, auth/readiness events and concurrent operations. Never report an inferred or internal desired menu tree as proof of visible native menu availability.
- Start with a read-only audit and targeted reproduction. Do not redesign, transplant, or broadly alter the native right-click engine, add polling/keepalive workarounds, or repeatedly destroy and rebuild menus speculatively. Implement only a demonstrated, isolated correction if the cause and safety are established. If not reproducible or not isolated, leave runtime behavior unchanged, report the outstanding P0 and give the owner precise diagnostics/acceptance steps. Preserve a checkpoint before any repair.

### Qualification

Exercise native menus on eligible image/link/media content as supported, in Simple, Narrow and Depth; before/after login, initial save, repeated saves, idle/Worker suspension and wake, tab navigation, tab and window changes, Shelf open/closed, screenshot use, refresh/reconnect, provider add/remove, multiple providers, and browser restart. Include repeated sequences and fault injection around interrupted registration, racing refresh and auth transitions. Check actual visible native menu via supported headed browser interaction, not only registration mocks. If physical Windows is unavailable, explicitly leave the owner acceptance gate open. For every eligible connected scenario verify correct menu entries and actual save to the intended destination with verified receipt; no duplicate menu entries, saves, invented routes or customer recovery chores. Record exact failing scenario, root cause or remaining uncertainty, isolated diff if any, regression receipts, and comparison against 0.3.32.7. Do not declare this solved solely because tests pass or the menu eventually reappears.

This is the third P0 on the same isolated branch. Keep the other two repairs and Part B boundary intact. No unrelated UI or engine changes.

## Deliverables

Commit and push the isolated repair on `codex/2026-11-30-03328-login-retry`. Include a root-cause report with evidence and remaining uncertainties, changed-file inventory, before/after test receipts, explicit remaining acceptance gates, and exact runtime SHA. Produce a prebuilt unpacked extension ZIP with SHA-256, retain a known-good fallback, and supply a single Windows CMD chain using && for git clone, exact checkout, npm ci, build and opening dist\\click2cloud. Provide fresh-profile test instructions and expected behavior. Document integration guidance for Part B; do not merge into Part B or other branches without separate instruction.

The assignment is not complete merely because the error is explained or the deadline shortened. Deliver the best supported customer-facing recovery path and clearly identify any browser limitation that remains.