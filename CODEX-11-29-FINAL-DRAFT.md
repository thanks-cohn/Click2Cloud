# ReDown — 11-29 Final Draft
## Governing vision
Extraordinary reliability through extraordinary simplicity. Install → Log in → Right-click → Save. ReDown prepares and recovers itself; users never need to understand workers, readiness, or destination registration. Follow vision-driven engineering: resolve ordinary implementation decisions autonomously using established working examples, not repeated approval requests. Preserve unrelated functionality and aesthetics.

## 1. Foundation and branch
Work on `11-29-final-draft`, created from tag `redown-0.3.24-KNOWN-GOOD-FOUNDATION-2026-11-23`, commit `cd4c8dd3bc11700376d30da050d6050a0eb1edb9`. The tag resolves to that commit. Verify its historical known-good status and relationship to `codex/redown-11-28-2026-virgin-account-onboarding` and record the evidence; do not assume that every baseline behavior is correct. Do not switch the foundation to Virgin or merge an entire experimental branch. Preserve main, all other branches and tags. Keep this specification in the branch.

## 2. Recover subsequent engineering progress
Audit recent branches, including Virgin, and selectively transplant demonstrated improvements, not unnecessary architectural complexity. Reference checkpoints to locate and verify: `6d37b52` (Part 2/3 continuation), `f276e19` (provider visibility recovery), `4bccedc` (Dropbox callback interference and stale Worker proof), `ea8e1d8` (Part 2 transport). These descriptions are prior reports, not independently verified findings; verify each reference and actual diff. Search for additional relevant progress in recent branches; document any missing or superseded checkpoint. Retain valuable fixes for:
- Dropbox authentication and provider coexistence, especially Dropbox callbacks interfering with Cloudflare menu generation.
- Provider visibility, recovery and isolation (Dropbox failure must not block healthy Cloudflare; preserve Google Drive and OneDrive).
- Worker readiness, cold/warm initialization, stale proof and bounded recovery.
- Transport reliability, verified receipts, exact destination and bytes, and existing Laboratory/regression coverage.
- Other established improvements relevant to this baseline. Avoid regressions in unrelated behavior or aesthetics.
Identify source commit, dependency, rationale and verification for each transplant. Record rejected changes and reasons. Do not treat simulated success as installed-browser acceptance.

## 3. Establish the root cause
Reproduce the reported Simple/Narrow failure with a newly connected account and no manually registered destinations. Compare clean login, automatic assignment, manual registration and independent readiness invocation using controlled tests. Determine whether missing defaults, a missing readiness event, registration-triggered initialization, menu reconstruction, stale proof or another mechanism causes the problem. Trace actual events and state transitions. A destination may satisfy a prerequisite rather than start the Worker; prove the distinction. Repair the cause, not merely the visible symptom.

## 4. Automatic default destination
Immediately after successful login and authorized destination discovery, assign and persist a valid default if none exists, and register it through the existing authoritative mechanism. Prefer the authorized bucket root for Cloudflare R2 and the appropriate authorized root/default location for other providers where supported. For multiple destinations use an established deterministic and authorized selection policy only when unambiguous; otherwise ask the user to select via Get Started. Do not invent buckets, folders or URLs, create unnecessary remote resources, overwrite customer-selected destinations or silently redirect existing saving preferences. Keep defaults scoped to the correct provider/account; prevent stale defaults from crossing account changes. Allow the user to change the default. Simple and Narrow must work without manual registration when a valid automatic default is possible; preserve Depth.

## 5. Welcome to True Remote — V1 default, future optionality
Show an elegant lightweight first-successful-connection welcome popup, enabled by default for the V1 public release.
- Title: Welcome to True Remote.
- Description: Save directly to your cloud. Just right-click and save.
- Dismissal choices: X, Skip, Thanks!

Each dismissal invokes the same authoritative initialization/readiness procedure: ensure Worker readiness, verify registration, refresh/reconstruct menus, establish readiness for Simple/Narrow/Depth and recover from ordinary failures. Login independently begins initialization immediately; never wait for user interaction. Closing or skipping the popup is an additional idempotent readiness trigger, not a second initialization system. Avoid repeated welcome displays in ordinary sessions.

Keep the popup independently configurable through an internal feature flag, enabled by default in V1. A future release/theme may disable or remove it for aesthetic reasons with only presentation-layer changes. Default assignment, core initialization, recovery and actual saving must operate identically with the popup enabled, disabled, left open or removed. Test both flag states and all dismissal paths.

## 6. Get Started fallback
If no valid authorized destination can be established, replace the unavailable Save affordance with Get Started. Open a lightweight selection popup listing real authorized destinations. On successful selection register/persist the destination, establish readiness, refresh menus and restore Save. Cancel/dismiss safely; do not falsely show readiness. Get Started is a fallback, not mandatory onboarding, and should not appear for an already valid ready destination. Distinguish missing destination from temporary initialization in progress or provider failure; do not offer a nonfunctional Save. Do not claim success without evidence.

## 7. One authoritative mechanism
Successful login, automatic default assignment, welcome dismissal (all three paths), manual destination registration, browser restart, Worker recovery and provider reconnection converge on one authoritative readiness mechanism. Idempotent, concurrency-safe, durable state where appropriate, bounded automatic recovery, and independently functional without the popup. Reuse the existing working registration and menu mechanisms; avoid competing menu owners, duplicate entries, redundant Workers and unnecessary readiness gates. Handle interrupted initialization, repeated events and logout/account changes without reusing stale authorization or readiness proof. Respect MV3 Worker lifecycle; no assumption that a Worker stays alive indefinitely. Healthy providers remain operational despite another provider's authentication, callback or readiness failure. Preserve authorization boundaries and avoid duplicate writes during uncertain outcomes; use existing reconciliation and verification mechanisms.

## 8. Mandatory verification
Use existing Laboratory, deterministic seeded scenarios, applicable installed-browser checks, and reproducible receipts. Test baseline vs repaired behavior; include cold and warm runs.
- Clean installation and first login with no saved destinations; automatic default assignment; no manual registration.
- Welcome X, Skip, Thanks!, left open, feature flag disabled; verify independently of popup.
- Simple, Narrow and Depth actual saves, including first save and subsequent saves.
- Cloudflare-only, Dropbox-only, simultaneous Cloudflare/Dropbox, Dropbox callback failure while Cloudflare stays usable; Google Drive/OneDrive coexistence.
- Browser restart, Worker termination and recovery, stale readiness evidence, interrupted initialization and concurrent/repeated triggers.
- Existing user-selected destination preservation; multiple authorized buckets; no authorized destinations; deleted/inaccessible defaults; Get Started selection and cancellation.
- Logout/relogin and account/provider switch; no cross-account default or proof reuse.
Verify actual successful saves, exact authorized destinations and readback/bytes where supported, not only menu visibility or initialization messages. Verify no duplicate writes or menu entries and no unrelated regressions. Separate simulated, packaged, installed-browser and live-provider/Windows results. Do not claim unexecuted or unverified tests pass. Where credentials or real Windows/browser access are unavailable, identify the blocker and give exact reproducible acceptance instructions; never fabricate results.

## 9. Handoff
Commit implementation and evidence to this branch only. Provide exact foundation/final commit and branch, root-cause evidence, transplant inventory/source commits, rejected changes and reasons, test results and receipts, unresolved issues and real-world acceptance requirements, and exact Windows install/build/test instructions. Preserve all unrelated functionality and existing reliability improvements. Prefer the simplest durable repair to another layer of complexity. If an implementation constraint prevents a requirement, document the tradeoff and preserve the user's intent.

## Final acceptance criterion
A newly connected customer with an authorized, unambiguous default location can immediately right-click and save, without manually registering a destination, activating a Worker or dismissing a popup. If a destination truly cannot be established, Get Started gives a clear path. ReDown recovers itself and healthy providers work independently. The welcome is the V1 presentation default, removable in future without changing core reliability.

The Future is Now. True Remote is Here.
Simplicity is Key.
