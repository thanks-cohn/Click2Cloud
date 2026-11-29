# ReDown — P0: Reliable Saving, Autonomous Onboarding and Source Recovery
## November 29, 2026 — The Road to One Billion

**Working branch:** `codex/redown-11-28-2026-virgin-account-onboarding`
**Current implementation baseline:** `4bccedc64a780fca01035bccdeb7c61c062ac015`
**Historical virgin incident reference:** `4991629a86705f8920280a26a09a898a538e7d33`

**Authoritative consolidated request:** Read all sections, especially 16–21, before implementation. The latest sections govern when earlier requirements conflict. Preserve prior demonstrated repairs; investigate the new public-bucket and source-dependent media failures. This replaces the unexecuted follow-up.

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
- Preselect the appropriate authorized destination when unambiguous; support intentionally public destinations as specified in section 17.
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

Primary acceptance: both a complete stranger installing ReDown with a genuinely new R2 account and an established customer using public/private destinations, images and ordinary downloadable media, as detailed in sections 16–21.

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

Read the prior CODEX_REQUEST_VIRGIN_ACCOUNT.md, HANDOFF_VIRGIN_ACCOUNT.md, VIRGIN_ACCOUNT_FEASIBILITY.md and VIRGIN_ACCOUNT_EVIDENCE.json alongside this follow-up. This request prioritizes reliable saving and live onboarding recovery and does not erase unresolved acceptance gates.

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

## 16. P0 — Latest evidence and mandatory baseline decision

This is a consolidated assignment, not an optional addendum. The owner reports that the previous follow-up was not accepted or executed. The current verified branch head before this request is `4bccedc64a780fca01035bccdeb7c61c062ac015`. The implementation checkpoint for the established-account repair is `c89d97d93df3692dbe59201ff4f55f556d33a2b9`.

Read HANDOFF_ESTABLISHED_ACCOUNT_RECOVERY.md, ESTABLISHED_ACCOUNT_RECOVERY_EVIDENCE.json, HANDOFF_AUTONOMOUS_ONBOARDING_RECOVERY.md and the older virgin-account handoff before changing code. Do not repeat completed work without a reason.

Reference matrix:
- `f276e1996c3c66a13d9b89fd1543e7381289131e`: earlier continuation. Owner reported ordinary saving recovered after hiding Google Drive, Dropbox and OneDrive; Cloudflare remained enabled. Exact original callback failure unknown.
- `4991629a86705f8920280a26a09a898a538e7d33`: virgin account originally blocked at worker-prepared; explicit resume recovered the same installation and subsequent native saves.
- `f7941206030aad31993426086ee605fc93d9e3c5`: owner observed INITIAL_BUCKET_PUBLIC; changing provider visibility did not restore saving.
- `4bccedc64a780fca01035bccdeb7c61c062ac015`: two earlier architectural defects repaired in fixtures, but full live acceptance and full seeded qualification on this revision remain open. Owner now reports that ordinary images and the MDN public sample MP4 save successfully, while another MP4 produces the message "Save source unavailable. See History for details."

The latest handoff reproduces an unrelated Dropbox callback withholding a global native-generation ACK even though the exact Cloudflare item was acknowledged. It also reproduces stale Worker write proof blocking native saves while screenshots use direct R2 PUT/GET. The repairs permit a correctly acknowledged independent Cloudflare item to operate in a partial generation and refresh proof on an existing compatible Worker without requiring new deployment authority. These are demonstrated fixture repairs, not proof of the original live trigger.

Preserve those improvements. Use the earlier continuation as a comparison and selective restoration reference, not an unconditional rollback that discards known fixes. If a simpler implementation is demonstrably better, document the before/after evidence and port only necessary changes. Work and push on the designated branch; no merge or destructive rewrite of older checkpoints.

## 17. P0 — A public bucket is a legitimate destination

Investigate INITIAL_BUCKET_PUBLIC and the actual guided fallback on the latest runtime. Do not assume the earlier public-bucket behavior is fixed by the established-account repair.

A fresh browser installation and an empty cloud account are different conditions. Existing customers may intentionally use public R2 buckets, custom domains and development URLs. Public readability alone is not an error and does not imply public write access.

An explicitly selected and authorized public destination must be usable. Preserve its existing privacy and domain settings; no silent changes. Prefer an unambiguous existing authorized selection. For automatic first-time setup with no selection, choose or establish a suitable destination without unnecessary interactions; default new infrastructure to private where appropriate. If there is an existing public redown bucket and no valid selection, immediately offer a usable destination choice, including the public bucket with a clear indication that files there may be publicly readable, or a private alternative. One meaningful selection/Save action should complete the preparation. Never leave a collision with a public bucket as a dead end.

Revisit the six earlier fixture cases counted as passing because public-bucket adoption was refused. Refusal alone does not qualify ordinary onboarding; demonstrate successful continuation to an appropriate authorized destination with verified bytes. Do not turn a valid user's ordinary storage choice into an artificial setup barrier.

Test cross-product cases: fresh/established browser installation, empty/established cloud account, public/private buckets, one/all providers enabled, saved/absent default, reinstall, update and restart. Preserve customer-selected destination and infrastructure. Do not require clearing Chrome's cache, removing other providers or manually preparing a destination.

## 18. P0 — New MP4 failure: investigate WHY and WHAT actually fails

Owner observations on 4bccedc:
- Ordinary image saves work.
- An original MP4 save reports "Save source unavailable. See History for details."
- The public control MP4 at https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4 successfully saves.
- Exact original source URL, response status, raw operation reason and independent byte comparison have not been provided. Obtain sanitized owner evidence if needed; do not infer the site, contents or failure cause.

This successful control disproves a blanket claim that MP4 saving is broken. It does not prove broad media compatibility. It isolates a source-dependent difference; determine which one.

Trace the actual native gesture through sourceFromClick, canonical source normalization, URL and filename handling, worker transport, signed intent, source acquisition, streaming body, R2 destination write, verification and History. Start with right2cloud-module/src/source-fetch.mjs, right2cloud-module/src/common.mjs, right2cloud-module/src/cloudflare-worker.mjs, src/cloudflare/public-egress.mjs, src/cloudflare/transport.mjs, src/cloudflare/worker.mjs, src/core/source-capture.mjs, extension/background.mjs and the actual deployed Worker code/version.

The inspected source-fetch implementation emits SOURCE_UNAVAILABLE for a non-successful response, absent body or unexpected redirected response. The remote fetch is independent of Chrome's currently loaded media and normally omits browser credentials and referrer. The friendly message is not sufficient to identify the underlying response. Verify the actual raw reason instead of assuming the error arose at the obvious line.

Answer:
1. Is the native click capturing the correct downloadable resource or a page/player URL, blob, manifest or expired reference?
2. What is the exact stage and sanitized status of the failed operation? Did it reach the Worker, open source headers, receive bytes, begin destination publication or terminate before a write?
3. Do the browser and Worker see materially different source responses? Is the source directly accessible, transiently unavailable, expired, subject to a provider access requirement, or otherwise incompatible with this acquisition path?
4. Does media response handling incorrectly accept a partial HTTP response as a complete object, reject valid redirects or lengths, mishandle filename/content type, or fail during streaming? Is the current behavior a regression against f276e19 or an existing limitation?
5. What existing browser download/capture, authorized file upload and desktop relay capabilities can be reused for a legitimate fallback? Which source classes can they actually handle?
6. Which failure outcomes can be recovered autonomously, which need a normal provider action, and which truly cannot be downloaded? Explain concrete evidence, not generic policy language.

Investigate source URL types and response contracts, HTTP/HTTPS support where appropriate, valid signed URLs, redirect behavior, range and length semantics, normal content-disposition, media MIME types, timeouts, cancellation and interrupted streams. Inspect existing implementation and documented platform capabilities. Do not introduce new blanket restrictions merely to satisfy artificial fixtures. Do not disable certificate verification, forward session secrets to remote Workers, evade source access controls, circumvent DRM or silently widen customer permissions. These are engineering boundaries, not reasons to refuse ordinary permitted downloads.

## 19. Acquisition strategy — saving is the product

The first priority is delivering the file the user chose to the exact destination they chose, with truthful verification. A successful denial is not a successful save.

Prefer true remote: use the direct Worker acquisition path when it can retrieve the complete authorized object. Preserve its benefits, including no full local download and low disk usage.

When direct acquisition fails for a source that the user is legitimately able and permitted to download using the browser, investigate and implement the smallest coherent browser-assisted or existing relay fallback. Use normal supported browser download/file APIs, existing upload paths and canonical transfer accounting. Prefer ordinary customer actions already authorized by the original save gesture. If a site requires the user to sign in or use its normal download action, explain just that requirement; do not impersonate another session or evade an access denial. For an unsupported protected stream, be truthful about the limitation.

Determine whether Chrome can obtain the complete file through its supported download mechanisms and whether ReDown can subsequently transfer those bytes using the established uploader. Where a fallback needs temporary disk or bounded staging, document the actual resource implications, avoid unbounded buffering, preserve user files, and clean up only ReDown-owned temporary data after confirmed completion. Do not label a browser-assisted transfer as true remote. Do not force unnecessary local downloads for sources that already work remotely.

Use one logical operation identity, one destination and one authoritative completion/History path across attempts. A fallback may start only once prior publication is proven absent or reconciled. Avoid duplicate uploads, partial MP4s, HTML saved as video and misleading success. For media that can be legally downloaded, verify the full expected bytes, not merely a thumbnail, fragment, playlist or first range. Preserve filename and content type where supported. Reuse canonical Queue recovery and source-lifetime mechanisms rather than inventing a parallel engine.

The customer should simply right-click and save. Do not expose them to source header terminology or internal transfer architecture. Show understandable progress only when necessary, a clear meaningful next action for genuine external requirements, and accurate completion. Keep detailed reasons in diagnostics.

## 20. Media and established-account qualification — mandatory

Extend the existing Laboratory and production-equivalent browser tests; no new disconnected simulation framework.

Media regression matrix using non-sensitive, permitted test files:
- Public MDN sample MP4 as the successful live control; pin a reference digest at test time if available.
- Controlled public MP4 and WebM, a normal image, and non-media file controls.
- Direct downloadable source with legitimate signed URL and normal redirects, full response, valid range behavior and invalid/partial responses.
- Source unavailable in the remote fixture but downloadable through a supported, user-authorized browser path; prove fallback saves complete exact bytes.
- Unavailable/expired source, cancellation, source interruption and uncertain publication; prove truthful outcome and no duplicate publication.
- Large streaming video, including 100 MB target if resources permit, plus bounded concurrency; no false success on a truncated file.
- Simple, Narrow and Depth, same-profile alternating image/video/screenshot saves, exact public/private destinations.
- All four providers enabled, isolated unrelated callback failure, stale proof, restart, runtime update and session refresh.

Use actual production components and independently retrieve and compare destination bytes (SHA-256 or exact byte comparison). Keep negative controls for genuinely unavailable or unauthorized sources; do not count those as successful ordinary downloads. Preserve established-account and virgin-account outage tests. Identify which scenarios failed on the reference and passed after repair.

The original failing MP4 remains a separate live acceptance case. If the owner source cannot be accessed, produce a sanitized read-only diagnostic procedure, a reproducible fixture where evidence permits, and explicit owner-run verification instructions. The successful MDN test is not a substitute for the failing source.

## 21. Final execution priority and acceptance ratchet

Order the session: inspect the real source and prior evidence; reproduce known failures; repair the smallest shared causes; verify live-equivalent ordinary authorized saves; record what remains. No cosmetic expansion, new feature work or gratuitous refactor before the save foundation is sound.

For every blocking check, ask what invariant it protects, whether it is genuinely needed for this operation, whether its scope is too broad, and how it can recover automatically. Remove redundant local prerequisites and avoid requiring capabilities irrelevant to the requested operation. Preserve existing authorization, exact destination and verified completion boundaries. Simplicity is measured by how reliably the customer can finish, not by how many failure codes the system defines.

Acceptance requires actual successful native saving after login/R2 activation, recovery without unrelated provider toggles, usable intentionally public destinations, successful image and ordinary downloadable MP4/WebM bytes, restart continuity and truthful History. Record separately what is fixture-proven, owner-reported, independently verified live and still untested.

The prior 896/896 unit results, focused established-account qualification and virgin outage replay are a starting reference, not the final acceptance of the candidate. Run the necessary focused regressions first and full campaigns as the session permits; never hide open gates.

Time contract remains 45 minutes, handoff at minute 35, commit and verify remote push by minute 45. Return exact Windows CMD commands, pinned revision, test evidence and a concise WHY/WHAT root-cause report. If the original source details or live permissions are unavailable, identify that limitation without pretending to have fixed the original failure.

**The product must save, not merely explain why it didn't.**
