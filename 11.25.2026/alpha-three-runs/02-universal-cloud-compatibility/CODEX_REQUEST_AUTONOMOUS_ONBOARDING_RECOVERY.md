# ReDown — P0: Autonomous Onboarding and Self-Recovery
## November 29, 2026 — The Road to One Billion

**Working branch:** `codex/redown-11-28-2026-virgin-account-onboarding`
**Reference checkpoint:** `4991629a86705f8920280a26a09a898a538e7d33`

## 1. The governing vision

Extraordinary reliability through extraordinary simplicity.

**Install → Connect → Save.**

Once a customer connects an appropriately authorized Cloudflare account with an activated R2 subscription, ReDown should automatically establish everything necessary for remote saving. The customer must not become responsible for managing Workers, preparing bindings, resuming initialization, verifying infrastructure, understanding readiness states or navigating internal recovery mechanisms.

These are ReDown's responsibilities. Use the successful live recovery below as the working example of what the existing machinery can accomplish. Do not simply repair the reported error. Understand the governing vision and investigate comparable failures that would violate it.

## 2. Concrete live incident

The previous candidate passed 100/100 virgin-account Laboratory scenarios, 100/100 established-account regression scenarios, 893/893 JavaScript tests, and physical Linux Chrome input against local Workerd/R2.

Nevertheless, the actual virgin Cloudflare installation failed. The owner used a fresh Chrome profile and newly activated R2 account. Automatic onboarding created the redown bucket, but saving remained unavailable.

The prior diagnostic review of the final archive reported:
- 34 total right-click attempts.
- 30 blocked attempts with SETUP_RESUME_REQUIRED.
- Four verified saves following explicit recovery.
- 236 expansive forensic events.
- Simple 1/1, Narrow 1/1, Depth 2/2; four distinct remote operation identities.
- 365,107 bytes per verified save; mean click-to-verified completion approximately 2.11 seconds.

These are application verification receipts, not independent external byte comparisons. Diagnostic coverage was reported partial because of one unknown service-worker epoch. Corroborate archive-derived statistics from the original SECURE archive if accessible; otherwise label them as prior reported findings. The raw archive is not included in this commit. Do not invent evidence or publish sensitive diagnostics.

## 3. Actual diagnostic evidence

The owner inspected the production extension through its DevTools console.

Initial output (relevant fields):

```json
{
  "login": {
    "state": "CONNECTED",
    "accountCount": 1,
    "initializationState": "blocked",
    "initializationCode": "TRANSPORT_UNAVAILABLE"
  },
  "cloudflare": {
    "state": "SETUP_RESUME_REQUIRED",
    "setupAuthorized": true,
    "diagnostic": {}
  },
  "configuration": {
    "revision": 0,
    "hasDefaultDestination": false,
    "initializedAccounts": 0
  }
}
```

The persistent setup ledger contained an approved account setup record, an initialization operation pointer and an operation at stage worker-prepared targeting redown, with no retained detailed failure in that operation record.

A subsequent read-only check against the exact destination returned:

```json
{
  "state": "REPAIR_REQUIRED",
  "workerState": "PREPARED"
}
```

This established that the Worker had subsequently become reachable but initialization had not resumed.

## 4. The proven live recovery

The following production API invocation successfully recovered the installation:

```javascript
chrome.runtime.sendMessage({
  channel: "engine",
  version: "3+1.1",
  method: "initializeCloudflare",
  params: { resume: true }
});
```

The owner's actual console response:

```json
{
  "state": "completed",
  "code": "CLOUDFLARE_READY",
  "initializationState": "completed",
  "initializationCode": "CLOUDFLARE_READY",
  "stage": "ready",
  "nativeState": "completed"
}
```

The owner then confirmed successful actual native right-click saving. No production code modification was necessary to achieve this recovery.

This is our working reference. Make this successful recovery occur autonomously, without DevTools or customer knowledge of initialization.

## 5. Investigate WHY — do not merely patch the symptom

Trace the entire production lifecycle. Start with src/cloudflare/onboarding.mjs, src/cloudflare/transport.mjs, src/auth/cloudflare-oauth.mjs, extension/background.mjs, src/api/service.mjs, src/persistence/current-store.mjs and relevant deployment, registrar and scheduling mechanisms.

Answer conclusively wherever evidence permits:
1. Why did Worker preparation complete but the capability request fail with TRANSPORT_UNAVAILABLE?
2. Was this caused by Workers route propagation, DNS, TLS, a redirect, an HTTP response, request timeout or another transport condition?
3. Did the initial retry budget expire before the newly deployed endpoint became reachable?
4. Why was the underlying failure not retained in the setup operation ledger?
5. Why did the OAuth initialization outcome prevent autonomous continuation?
6. Why did subsequent native clicks not resume the already authorized operation?
7. Why did the guided Manage Destinations interface never appear?
8. Why did the previous 100-scenario Laboratory campaign fail to reproduce this persistent intermediate state?
9. Can other recoverable initialization failures produce the same permanent blockage?

Starting source finding: readWorkerStatus has a bounded initial retry window; the worker-prepared checkpoint precedes capability verification and the readiness probe; initializationIntent rejects a retained setupOutcome without explicit resume unless applicable conditions allow it. Verify the exact code and interactions, including prepareGuiCloud and native dispatch. Separate proven root causes from hypotheses. Do not claim propagation caused the original error without evidence.

## 6. Self-recovering initialization

Use the existing successful initialization and resume mechanism. Do not create a second onboarding engine.

An authorized initialization that has not reached verified completion must remain eligible for appropriate recovery. On interruption:
- Preserve the existing setup operation identity.
- Inspect the exact persistent checkpoint.
- Reconcile already completed infrastructure operations.
- Reuse the existing bucket and compatible Worker.
- Recheck current account authority.
- Resume unfinished work when the underlying condition permits.
- Verify readiness, establish the destination and reconcile native menu registration.

Introduce bounded, durable recovery scheduling through appropriate existing mechanisms. Recovery must not depend on the Shelf remaining open or on a JavaScript promise remaining alive.

Use appropriate backoff for transient failures. Avoid excessive polling, repeated unnecessary deployment, duplicate resources and unbounded retries. An exhausted immediate retry budget must not automatically mean permanent blockage.

Differentiate temporary failures, uncertain writes, permanent denials and genuinely missing authorization. Where a write is uncertain, reconcile through readback before repeating it.

## 7. Instant usability after login

The desired experience is immediate functional availability after successful login and R2 activation. Where infrastructure is already available, avoid unnecessary preparation delays.

Where provider initialization takes longer, accept the customer's authorized first-save intent through appropriate existing source and operation ownership mechanisms. A customer should not need to repeat a click merely because ReDown is completing ordinary preparation.

Preserve original source, operation identity and exact authorized destination. Do not report success prematurely. Investigate and report the remaining durability boundary for a first click interrupted by Chrome exiting before durable job ownership. Integrate with planned Part 2B.2 recovery rather than building a conflicting temporary scheduler.

## 8. Welcome experience and necessary customer interaction

The ordinary customer should encounter a friendly introduction, not an infrastructure administration panel.

Suggested wording:

**Welcome to ReDown!**

Thank you for connecting your Cloudflare R2 account.

Saving remotely is simple. Just right-click and save, or assign your favorite locations in File Explorer to organize your remote downloads.

We're excited to share our little world with you.

Have a wonderful day!

♡ The ReDown Team

Provide a tasteful Thanks button, Skip and X dismissal. Refine wording and presentation to suit the existing aesthetic.

All ordinary dismissal actions should allow already authorized preparation to continue. Do not introduce additional confirmations for operations already covered by the disclosed connection authorization.

Where genuine additional permission is required, explain the specific action in the same approachable interface and provide one meaningful affirmative control. Dismissing a welcome message must not silently grant previously undisclosed permissions.

If Cloudflare requires subscription activation, expanded permissions or account selection, guide the customer directly through that requirement and automatically continue afterward.

## 9. Restore the historical guided destination experience

Investigate the historical implementation in which Manage Destinations automatically appeared during first-time setup. The owner recalls an automatically opened interface, an initial destination ready to be saved, a shimmering outline around Save and focused interaction directing the customer toward completing setup.

Locate the actual implementation in Git history. Determine why this behavior disappeared or no longer activates. Restore useful characteristics as a fallback when customer action is genuinely necessary. Do not require this step when autonomous initialization can succeed.

Where approval or destination selection is needed:
- Open the correct interface automatically.
- Preselect the appropriate private destination when unambiguous.
- Highlight the meaningful Save or approval action.
- Temporarily de-emphasize unrelated setup controls.
- Retain cancellation and disconnection.
- Invoke the existing canonical preparation mechanism.
- Continue automatically after the action succeeds.

The customer should never have to discover a hidden Review Save Setup button. The shimmering button must not become a cosmetic substitute for repairing the engine.

## 10. One authoritative onboarding state

Audit all consumers of Cloudflare readiness. Remotes, File Explorer, native menus, Queue, Archive, API and CLI must interpret the same authoritative state consistently.

Avoid contradictory combinations: Connected but saving permanently unavailable; Worker prepared but initialization never resumed; existing approval but repeated setup requests; destination visible in Explorer but no usable native destination; welcome displayed but no subsequent preparation or recovery.

Authentication alone does not prove operational readiness. Keep customer-facing states understandable: Connecting, Preparing your cloud, Ready to save, Action required, Reconnecting. Technical classifications belong in diagnostics. An authorized, recoverable SETUP_RESUME_REQUIRED must not be a permanent customer-facing outcome.

## 11. Improve transport and initialization diagnostics

The original recording identified blocked saving but not why provisioning stopped.

Improve existing diagnostics to capture sanitized evidence for Worker deployment completion, route activation and verification, capability request attempts, attempt duration, HTTP status where received, recognizable network failure categories where available, response classification, retry exhaustion, persistent initialization checkpoint, recovery scheduling and execution, verification and native acknowledgment.

Preserve the original failure alongside subsequent recovery observations. Distinguish historical failure from current readiness. Never expose OAuth tokens, Worker signing secrets, signed requests, private account identifiers or other sensitive material in SECURE exports.

Provide an official read-only onboarding inspection API or diagnostic report containing the useful information obtained through the owner's DevTools investigation. Customers should not need to manually inspect IndexedDB.

## 12. Permanent Laboratory regression

Extend the existing Virgin Account Laboratory. Reproduce the observed incident:

1. Fresh account and fresh profile.
2. Authenticate successfully.
3. Persist setup authorization.
4. Automatically create the initial bucket.
5. Successfully prepare the Worker.
6. Make the capability endpoint unavailable beyond the entire initial retry window.
7. Leave the durable operation at worker-prepared.
8. Record TRANSPORT_UNAVAILABLE.
9. Subsequently restore Worker availability.
10. Require autonomous recovery.
11. Verify the initial destination.
12. Register the native menu.
13. Complete the original authorized save where its source remains available.

The regression must fail on checkpoint 4991629 for the relevant recovery defect and pass after repair. Do not merely simulate availability returning during the already successful initial retry window.

Additionally exercise:
- Availability returning after one minute or several minutes.
- Browser and service-worker restart during recovery.
- Shelf closure.
- Immediate and concurrent right-click requests.
- Repeated recovery triggers.
- Existing resources and interrupted deployment.
- Authorization expiration or revocation.
- Permanent permission denial.
- Unavailable source after interruption.
- Genuine guided customer-action requirements.
- Successful continuation after a guided Save action.

Exercise Simple, Narrow and Depth using production-equivalent paths. Verify no duplicate publication, incorrect destination, duplicate infrastructure or false completion. Run the existing established-account and virgin-account campaigns, preserving machine-readable evidence.

## 13. Acceptance criteria

Primary acceptance: a complete stranger installing ReDown with a genuinely new R2 account.

Following appropriate connection authorization and R2 activation:
- No manual bucket creation.
- No manual Worker deployment.
- No manual destination preparation.
- No DevTools.
- No hidden repair controls.
- No additional clicks for recoverable internal failures.
- No requirement to keep the Shelf open.
- Successful native right-click saving.
- Independently verified destination and bytes.
- Successful subsequent saving after restarting Chrome.

For the ordinary authorized path, target zero additional setup interventions. If a genuine external permission requirement prevents this, document the exact requirement and prove the simplest possible guided continuation.

Do not confuse successful Laboratory simulation with completed real Cloudflare acceptance. Preserve the recovered live installation; use a separately authorized virgin account/profile for the next zero-resource acceptance. Do not mutate live accounts without scoped authorization.

## 14. Preserve the working reference

Do not regress the demonstrated live recovery, established four-bucket campaign, portable manifest improvements or Simple, Narrow and Depth behavior.

Read the prior CODEX_REQUEST_VIRGIN_ACCOUNT.md, HANDOFF_VIRGIN_ACCOUNT.md, VIRGIN_ACCOUNT_FEASIBILITY.md and VIRGIN_ACCOUNT_EVIDENCE.json alongside this follow-up. This request prioritizes live onboarding recovery and does not erase unresolved acceptance gates.

Preserve the architecture that works. Investigate equivalent failure patterns where directly relevant without uncontrollable scope expansion. Resolve ordinary engineering decisions autonomously using the vision. Favor coherent repairs over additional subsystems.

## 15. Execution and handoff

Maximum execution session: 45 minutes. Begin handoff preparation at minute 35.

By minute 45:
- Commit and push implementation to the designated virgin-account branch.
- Verify the remote commit.
- Document established root causes and unresolved hypotheses.
- Provide before-and-after regression evidence.
- Identify remaining acceptance gates.
- Provide exact Windows CMD installation and reproduction instructions.
- Provide the owner's live virgin-account acceptance procedure.

Do not merge into the parent branch or prematurely advance beyond applicable qualification gates. If time is insufficient, push a truthful, reproducible checkpoint.

The objective is not to make the error message disappear. The objective is to make the customer unaware that the recoverable error ever occurred.

**Install. Connect. Save.**
