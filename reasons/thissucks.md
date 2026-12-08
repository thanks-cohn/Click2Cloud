# Why this experimental branch exists

December 3, 2026 — Owner statements (spelling, grammar and punctuation corrected for readability; meaning preserved).

## Founding rationale

> I think if we could get the code from REDOWN and successfully make the folder, a lot of these issues would cease! In fact, let's make a test branch. We won't submit anything to Codex; you and I will work on it! And then we'll fix it bit by bit! Once it's working, we'll simply have Codex ask, "Is this the most stable implementation for longevity and product success?" Its constraints will be regression testing and making sure it doesn't lose the behavior we worked so hard toward.

## The graft branch: functionality first, longevity afterward

> First off, we have a few things we'll fix. We'll have the project create the folder, then see if this fixes it. Then we'll tackle the rerouting after failure! It's interesting that it defaults to Local, but would it be better if it defaulted to Cloud? Or better yet, nothing at all? But most importantly, we need to see the rules and collisions.
>
> What I'm thinking is that this is sort of a graft branch. We'll try really hard, and if we produce success, we'll note WHY. ReDown will build around the successful implementation, its aim and its realization. If it finds a better way to do this, then that's fine. But our goal is a stable, longevity-oriented product. It has to last for a year!

## Working order (interpretation of the owner's direction)

1. Establish actual Google Drive folder creation and verified folder identity using the historical REDOWN implementation as a reference.
2. Test whether that resolves the observed delivery problems; record successes and failures and their causes, rather than assuming causation.
3. Only then investigate rerouting after failure, competing rules and configuration collisions. Local, same-provider Cloud and no fallback remain alternatives under evaluation; no new fallback policy has been selected.
4. Document what makes the successful implementation work, including its purpose, dependencies, constraints, and reproducible evidence.
5. After the experiment works, seek an independent Codex assessment of longevity, maintainability and product reliability. A better implementation is acceptable only if it preserves the established successful behavior and passes regression testing.

This is an experimental graft, not a production release or a Codex assignment. The one-year service period is a reliability objective, not a guarantee already established by testing.

## Experiment 01 — Google Drive folder preparation

Owner's vision (December 3, spelling corrected): “A stable, consistent occurrence of this, no matter the user or whether they reinstall, etc. It should always be able to use the ReDown folder.” The next separate investigation is to extract and document all screenshot routing rules, decision tables and collisions.

Historical reference: [REDOWN November 1, 2026 folder implementation](https://github.com/thanks-cohn/REDOWN/blob/723a0acddbe91e8656ee24b0d8a0168a486b8084/extension/google-drive-api.mjs), specifically `connectInner`, `auth`, `lookup` and `folderValid`. It obtains and verifies the Google grant, finds or creates an account-bound folder with a reserved ID, and verifies the folder using that same authorization. The current adapter already implements reserved IDs, root creation and verification with its own name/ownership marker. Copying the old OAuth client, folder marker, storage schema or upload engine would be unnecessary and could break existing installations.

Observed difference: current `src/basic/host.mjs` afterAuth separately asks for authorization immediately before folder preparation and catches failures. Current auth already has a verified recent Google login grant with a five-second eligibility window and an epoch/account fence; pending native save continuation consumes it. Experiment 01 grafts the historical same-grant principle: allow folder preparation to borrow this existing grant without consuming the pending-save continuation, and use the existing authorization path if the grant is absent, expired, or superseded. Other providers, folder adapter, timeout, consent/scopes, persistence, screenshots, routing and UI remain unchanged. No new token cache or token lifetime extension. This is an experimental hypothesis, not a verified cause of the field failure. Reinstall reuse is a target to verify when the same app/account retains legitimate access to the folder; consent revocation or changed app identity must not be bypassed.

Runtime edits: 8850aff (auth), 7344d2b (host). Focused regression cases added at 42fd0e7 for grant borrowing, existing one-shot continuation, expiry and logout fence. Local runner could not retrieve repository (network DNS unavailable), so no test execution or Windows/live-provider acceptance is claimed. Run tests/basic-auth.test.mjs and tests/basic-destinations.test.mjs before physical testing.

Physical experiment: on a disposable profile, connect Google Drive once, check that the current lowercase redown folder actually exists, check folder readiness and ID, and save a screenshot and native image to that folder with verified parent and bytes. Repeat connection/reload and confirm same folder ID without duplicate creation. Compare current affected profile and fresh installation separately; test reinstall on a disposable profile with the same extension identity and account, without deleting customer data. Record any AUTH_REQUIRED and exact stage, do not infer successful delivery from folder creation. If successful, document why with receipts and negative controls. If unsuccessful, preserve the evidence and inspect direct-ID folder lookup (old REDOWN), authorization/host scheduling and existing folder preparation state before the next independent graft.

No fallback, rules or destination precedence changes in this experiment. Next phase only after the folder result: inventory every screenshot policy reader/writer, selector/default/card, generated rule identity, matching/shortcut precedence, manifest import, account binding, folder/root fallback, Local fallback, authorization exclusion and notification. Produce a decision table and collision map before modifying any rule. No Codex assignment yet.

## Separate experiment — historical authorization steady state

Owner statement (December 3, spelling corrected):

> Also, another thing we'll work on is extracting the long-lasting, steady state of login maintenance from the 3.34.9 version and previous versions. They did it perfectly; they could remain logged on.

After Experiment 01, investigate the historically dependable authorization lifecycle in the exact 3.34.9 baseline and earlier owner-confirmed builds. Compare login completion, noninteractive token acquisition, session restoration, worker restarts, provider status checks, account identity and error transitions against the current candidate. Identify what actually preserved usable authorization and which changes or environmental differences explain any regression. The owner's experience is historical field evidence, not a verified guarantee that all earlier sessions were flawless.

Extract only demonstrated useful behavior, one reversible change at a time. Keep existing consent, token expiry, revocation and explicit logout semantics intact; no new keep-alive or artificial session extension. Use diagnostic evidence to distinguish actual authorization loss from a temporary check failure or inaccurate status. Verify sustained ordinary saving, both native right-click and screenshots, after one legitimate login, including reload, worker suspension and reinstall where provider authorization permits. Preserve all previously qualified behavior. This experiment remains separate from screenshot routing inventory and folder preparation so causation is traceable.

## API-oriented engineering and independent verification

Owner statement (December 3, 2026; spelling, grammar and punctuation corrected, meaning preserved):

> Now, a question: if our project were more API-oriented, could we simply tell Codex that we want users to stay logged in for as long as possible? After logging in, they may log out, and clicking the Connect button should allow them to open an authorization window. Could this work? Why hasn't it? Is the issue with screenshots and folder creation that Codex didn't have programmatic ways or enough entry points to accomplish these tasks and verify their success beyond perhaps a circular "you did it"?

Engineering interpretation: investigate whether existing production API entry points allow independent execution and inspection of the entire customer journey, including Connect, authorization continuity, explicit logout, folder creation and verification, screenshot policy resolution and actual delivery. Distinguish the application's own success report from independently verified provider state. Prefer testing the same production operations used by the extension, without bypassing its authorization machinery. Preserve legitimate provider consent, expiry, revocation and explicit logout. Do not treat additional APIs or direct provider access alone as proof that the customer journey works.

## Binding routing decision for the later routing experiment

The owner rejects automatic Remote-to-Local rerouting. Local is a deliberate destination, never a silent failure escape route. The only allowed automatic destination fallback is ReDown Folder to General Cloud within the same authorized provider/account, and only when the failure is specific to folder readiness or access and delivery is safe. An ambiguous upload must not be replayed. A provider-wide failure must be reported truthfully. Inventory all routing paths before implementing this policy; Experiment 02 below does not modify routing. The field report indicates unexpected Local rerouting was not observed in the latest successful test, not that the existing reroute code was removed.

## Every commit is a knowledge trail

Owner statement (December 3, 2026; spelling corrected):

> Every commit we make is a knowledge trail.

Record each experiment's baseline, intention, exact changes, evidence, results, progress, regressions, drawbacks, shortcomings and conclusion. Preserve unsuccessful experiments and their context in history. Distinguish owner observations, automated fixture results and independently verified production behavior. A successful commit is a reproducible engineering result, not just a new version.

Historical clarification: Click2Cloud's GitHub repository was created November 3, 2026 (12:16:56 UTC). No November 1 commits were returned on its default branch. Original REDOWN has the November 1 folder implementation. The owner clarifies that 3.34.9 and other later builds did not create the Google Drive folder in their experience; use those builds as authorization/rule references, not proven folder-creation baselines.

## Customer intent, simplicity and scriptable journeys

Owner statement (December 3, 2026; spelling and grammar corrected, meaning preserved):

> We want the customer to understand it, and we want intuitiveness and simplicity. If they select Local, it becomes Local. If they select Google Drive, it becomes Google Drive. No surprises, no sudden changes. This is key. This also allows our Codex scripting journey engine to work.

Binding design principle: deliberate destination selection must have predictable, observable consequences. The selected destination is not a suggestion that hidden rules or a failed authorization may silently replace. Preserve intentionally configured multi-destination and website-specific routing, but make its interaction with the default explicit; do not infer permission to override a deliberate selection. The exact precedence contract for separately configured website/shortcut rules must be settled and documented before altering runtime behavior. The existing no-Remote-to-Local fallback decision remains in force; safe same-account folder-to-General-Cloud fallback is a separately documented exception and must be observable. Automatic is a distinct mode, not an implicit override of an explicit selection. Do not change configuration because a provider is temporarily unavailable.

For the Codex journey engine, use production entry points and assert the selected configuration, matched rules, requested targets, effective destinations, actual confirmed provider/account/folder or local download, and exact error outcomes. A receipt or UI label alone is not proof of delivery. Given the same relevant configuration, input and provider state, routing should be deterministic. A change in provider readiness can change availability, not silently rewrite explicit intent. Test contrasting Local/Google/Dropbox/OneDrive/R2 selection, rule overlap, failure, reload, and repeated captures; identify any legitimate exceptions as separate cases. Maintain traceability to the pinned baseline rather than rewriting the historical tables.

## Distillation — the end result is the requirement, not the experimental implementation

Owner direction, December 3, 2026 (distilled for clarity):

> Our goal is to show Codex the end result we want. Codex may audit our ledger, the changes we made, their rationale, and the behavior we achieved. If our implementation is the best practical solution for stability and longevity, leave it alone. If Codex identifies a better, more dependable solution that reduces the likelihood of bugs and errors and improves the long-term stability of ReDown, it is authorized to implement that solution, test it, and retain it only if no regressions are found and the intended customer experience is preserved.

### Binding independent-audit discipline

- Treat the demonstrated customer-facing outcome and approved behavioral requirements as the contract. Experimental implementation details are evidence and candidates, not immutable requirements.
- Read the graft ledger, individual reports, pinned revisions, logic and routing tables, and owner field observations. Distinguish proven outcomes, provisional findings, untested assumptions and failed experiments.
- Preserve working implementations by default. Change them only for a concrete defect, documented reliability risk, unnecessary dependency, or demonstrably simpler and more dependable alternative. Avoid novelty, speculative refactoring and scope creep.
- For a proposed replacement, explain the mechanism, why it is superior, dependencies and risk, compare behavior before/after, and preserve a rollback reference. Verify via actual production entry points, independent destination evidence and relevant negative controls; run regression tests and record exact results. Do not equate lack of a detected regression with proof that no regression is possible.
- Preserve established successful outcomes, deliberate customer intent, consent boundaries, and existing supported features. If a replacement regresses or remains insufficiently qualified, revert it or keep it provisional, document the evidence, and request owner qualification where necessary. Physical Windows/live-provider acceptance remains the owner's final gate where applicable.

The objective is a simple, predictable product with greater stability and longevity throughout its service period, not preservation of every line written during experimentation. The ledger is a knowledge trail for independent engineering judgment, not permission to reconstruct working software without evidence.

## Mandatory independent comparative audit and Codex change ledger

Owner clarification: the next Codex run must independently assess our accumulated experiments, not merely accept them or rewrite them. Read every graft experiment, including failed/reverted attempts, individual reports, pinned source, owner observations, logic tables, and later corrections. For each experiment determine whether its surviving implementation is the most viable solution for the desired outcome, considering stability, longevity, simplicity, dependency risk, resource use, and regression risk.

Reproduce and test the existing implementation first. Where source/evidence justifies a better alternative, implement that alternative in an isolated, reversible candidate and execute both targeted behavioral tests and relevant regression tests against the original and candidate under comparable conditions. Compare results rather than assuming a newer implementation is superior. Retain the alternative only if the evidence demonstrates a meaningful improvement, preserves the intended outcome, and no new regression is detected by the required qualification. Otherwise keep the better existing implementation or roll back the alternative. Inconclusive comparisons are not approval to replace owner-confirmed working behavior. Do not restore known failed or superseded behavior simply because it is older. Preserve the current branch and established outcomes, subject to documented, evidence-based improvements.

Create and maintain [ledger-codex-changed.md](ledger-codex-changed.md) as the mandatory independent audit and decision record. Record every experiment reviewed, every alternative attempted (including rejected/reverted ones), all retained implementations, rationale, source references, before/after behavior, test commands and actual results, regressions or gaps, risks, rollback commits and final disposition. Explicitly distinguish fixtures, packaged browser checks, real-provider/Windows owner confirmation and unexecuted tests. This is a new ledger, not a replacement or rewrite of the historical graft-experiment-ledger.md. An entry is required even when Codex decides no code change is warranted. Follow the ledger's completion gate before claiming the audit is complete.

## Superseding owner clarification — visible cards and virgin establishment

The binding contract in CODEX-deterministic-screenshot-default.md now resolves intentional additive behavior: every visible matching active logical card contributes, including the representative default, with existing dedup and safe fallback. The quick selector and default card are one authority, not an independent fallback. No match means no hidden output. First-cloud automatic establishment is virgin-only, visible on the first card; successful deliberate screenshot routing edit or confirmed screenshot manifest import ends eligibility, even when empty. Canceled/failed edits and unrelated settings do not. No late login/readiness event may overwrite intent or rearm onboarding. Menu-only manifest changes no screenshot state. Preserve existing authorization and immutable admitted plans. No new mode. Ambiguous multi-target quick edits and explicit Automatic selection require precise qualification, not guessed semantics. This supersedes earlier suggestions of an exclusive ordinary-default route, separate rule invocation, dynamic hidden fallback or broad legacy migration. Current-format manifest and actual Golden Graft development upgrade only; no customer-facing rollback or elaborate historical migration.

Longevity/sudden-pop failure research and agent accessibility/customer journey surface inventory are separately read-only product investigations. Write ledger-longevity-audit.md and ledger-agent-surface-audit.md with evidence and recommendations. Prefer extending existing API families, validators, production paths and structured outcomes, not duplicating APIs or engines. Respect browser gestures and consent. No runtime or API changes based solely on research findings; approved screenshot and experiment implementation remains in scope. See binding assignment for full details.

## December 4 — recurring Google Drive AUTH_REQUIRED while connected
Owner report: 10:46:29 PM screenshot PNG captured, Google Drive ReDown Folder delivery blocked at authorization. Already logged in. Existing auth/delivery source identical before and after aesthetic graft. Experiment 16 adds bounded noninteractive AUTH_REQUIRED rechecks and truthful readiness publication; consult graft-experiment-ledger.md. Live cause not established. Compare earlier stable 3.34.9 and current auth lifecycle including Chrome grant cache, reload/worker restart, Shelf close, storage pressure, shared-flight races and first-cloud observer. Require original-account verification, repeated saves after idle/reload, persistent denial, and no interactive popup unless explicitly requested. Preserve routing and all receipts; never solve by bypassing authorization or silently switching destinations. Full qualification still required.

## Google Drive — Experiment 16 owner acceptance failed
The second RAW diagnostic archive proves four passive attempts still yielded AUTH_REQUIRED twice; two independent capture-api failures and two verified OneDrive saves also occurred. Experiment 17 is a separate, unqualified manifest-default request-shape probe on an isolated branch. Do not treat successful fixture responses as evidence that Chrome grants access live. See graft-experiment-ledger.md and ledger-google-drive-screenshot-reliability.md.


### Experiment 17 — Owner live acceptance: FAILED (December 4, 2026, local time)

Owner reports that the experimental build required an explicit Google Drive reconnect. One image saved successfully, then saving stopped working again. The initial success is superseded by the subsequent failure; this is not sustained recovery. No new receipt or trace accompanies the second failure, so its exact error code and whether AUTH_MANIFEST_LOOKUP executed are unconfirmed. The existing five-second recentLoginGrant window is a concrete hypothesis to test, not an established cause. Reproduce immediate post-connect success versus the next save both inside and outside five seconds; trace grant source, worker lifecycle, shared authorization flight, and account verification, without recording credentials. Compare baseline and experiment under identical conditions. Experiment 17 fails owner acceptance; do not merge or add more retries as the primary repair. Google-only P0 remains open. Preserve source and failed evidence for the independent Codex investigation.

### Experiment 18 — Five-minute screenshot-only grant (December 4, 2026)

Owner requested a longer authorization lifetime after Experiment 17 required repeated reconnects. History: 55df128 and 48c9053 had no recent grant; 0a494b7d and 6ceba9d had a five-second one-shot post-login grant; 6ceba9d, a0f4f26 and 7e9acc9 auth.js were identical; 2b6f504 extended reuse to screenshot authorization. Historical manifest key and OAuth configuration identical across the five checked revisions. No proven cause from this comparison. Branch `experiment/google-drive-5min-grant` retains Experiment 17's documentary history but restores runtime and auth tests from 13549d6 before applying the new change, removing the unsuccessful manifest request-shape experiment. Extend only existing screenshot grant eligibility from 5 seconds to a fixed 5 minutes after explicit Connect. No sliding renewal, no durable token storage. Ordinary post-connect continuation still expires after five seconds and its existing consumption can clear the shared grant. Every screenshot still verifies Drive identity/scopes; existing epoch/logout fences remain; 401 or 403 clears matching recent grant, and 403 remains blocked. No auth scope change, no new prompt or upload retry, no routing change. The worker may suspend before five minutes; normal concurrent auth flight may still take precedence, and Chrome can reject the token earlier. This is an experiment, not a permanent login solution. Chrome Identity documents automatic cache expiry (https://developer.chrome.com/docs/extensions/reference/api/identity). Test after reconnect at 6s, 60s, 299s and after 300s, plus after worker restart. If the failure simply moves later, the experiment fails sustained acceptance. Full Node/browser/live tests pending; isolated source fixture results below.

Isolated dependency-stubbed source harness: 5/5 scenarios passed (fixed expiry/repeated verified access, worker restart/no persistent token, 403 invalidation, ordinary 5-second expiry/logout, account mismatch). Not full Node or actual browser/provider execution.


### Experiment 18 — Initial positive owner observation and original REDOWN comparison (December 4, 2026)
Owner reports Google Drive now works on the five-minute candidate, repeating that it is working. Exact save count, timestamps, elapsed time since reconnect, and trace are not supplied. Initial positive live observation, not sustained acceptance; no claim of survival beyond five minutes or worker restart. Preserve candidate unchanged. Historical inspection: original thanks-cohn/REDOWN main c78babc314acc5891203e95b169f027756e956c1, extension/google-drive-api.mjs (blob 7eb51ec0373f6e689a06a0d0583158bf4c694571), makeDrive retains token/account/folder in its connection object with no application TTL, clears token on 401 or disconnect, serializes connection using a promise and optional Web Lock. Its separate google-drive-auth.js uses Chrome passive lookup with explicit drive.file scope and no granular-permission override, stores display metadata only. This is not evidence of a token valid forever or across worker termination. Original REDOWN manifest key and OAuth client differ from Click2Cloud; both use drive.file. Earliest integrated Click2Cloud Basic auth at 8edc19c59e646546b554d41901e2b6186e29fe21 (Nov 21) uses google(false) directly for normal token calls, probes account and writes verified metadata on success, with no five-second grant and no prior connected-record requirement for Google token acquisition. Same manifest identity and OAuth configuration as Experiment 18. Nov 22 7e85322aeffcbe302a09a36928dcdd35bb8478c8 introduced the newer fenced authorization/verification architecture; Dec 2-era five-second post-connect continuation later appears; screenshot borrowing added by 1.0.8. These are concrete changes, not proof of the live regression cause. Do not transplant early implicit authorization or weaken logout/account fences; compare token request lifecycle and worker ownership. Test at 6s, 60s, 299s, after 300s, after Shelf closure and worker restart; capture trace AUTH_RECENT_GRANT versus AUTH_PASSIVE_LOOKUP. If success ends at cutoff, a longer grant only postpones the failure. No runtime changes in this ledger commit.


### Experiment 19 — Connection-lifetime Google grant + clean provider captions (December 4, 2026)
Owner explicitly requested original REDOWN-style in-memory token retention and removal of redundant Not connected caption beneath provider name. New isolated branch `experiment/google-drive-connection-lifetime`, parent ee3242d (positive Experiment 18 owner observation); five-minute branch, graft and main unchanged. Remove application TTL for verified Google grant; retain same account and scopes validation, current epoch, explicit logout and provider probe for every ordinary authorization and screenshot. The old five-second one-shot post-connect shortcut remains bounded and consumption no longer deletes the connection grant. Successful passive lookup establishes a fresh in-memory grant; no persistence, timers or keepalive. Clear on current authorization rejection (401/403 probe or definitive unavailable status), account mismatch, logout, and stale binding; screenshot transport forwards 401 rejection to existing auth owner without replaying a write. A browser/worker restart still loses in-memory state and requires normal silent Chrome authorization. No promise of permanent token validity. Basic provider caption blank when disconnected; Connect/Reconnect controls, connected/connecting status, errors and transfer feedback preserved. Cloudflare already hides its disconnected caption on Remotes; Explorer unchanged. Tests adapted to new lifetime; full Node/browser/provider verification pending. Candidate only; no merge.

Isolated dependency-stubbed source harness: 5/5 grouped scenarios passed (long-lived verified grant, worker restart/no persistence, probe rejection, screenshot 401/logout, account mismatch). No real browser, full suite or visual test executed.


### Experiment 19 — Owner promotion authorization (December 4, 2026)
Owner initially saw Authorize to Save after reloading; then reconnected and reported working. Owner explicitly requested main promotion and a ready-to-install ZIP. Initial acceptance only; no timed endurance trace or full browser qualification. Preserve exact runtime 2b7b28c; previous main 393a429 is backed up and retained as a merge parent. Separate Welcome/First Cloud notification overlap remains open. See 1.0.8/OWNER-ALPHA-PROMOTION.md.

## Graft-2 baseline audit • ffdd2ee0

The [release ledger](../laboratory/LEDGER.md) records the source audit and baseline build. The [access map](../laboratory/GRAFT-2-ACCESS-MAP.json) identifies the existing presentation, History and protected operation owners before repair. Track the four gates using the [decision register](../laboratory/GRAFT-2-RELEASE-DECISIONS.md). Physical Windows and live-provider qualification remain open.

### Graft-2 notification repair (N01–N06)

One saved visual-feedback record now determines automatic popup admission and cleanup across Shelf, top-frame and OS surfaces. Debug inheritance stays unset across unrelated saves. Presentation has no authority over transfer outcomes or diagnostic recording. See the [release ledger](../laboratory/LEDGER.md) for the focused matrix and the baseline wording and Storage Full asset failures.

### Graft-2 pagination repair (P01)

The 83-result baseline had four pages in the store and a zero-opacity, noninteractive dock on screen. The original form now occupies normal layout in the existing footer beside Manage. The [release ledger](../laboratory/LEDGER.md) records the measured result and the managed Chromium restriction on installed verification.

### Graft-2 History search repair (S01–S02)

The same History store and both paging scans now use filename substrings plus an explicit optional `site:` filter. Invalid syntax is rejected before IndexedDB opens and appears as inline guidance in History. See the [release ledger](../laboratory/LEDGER.md) for the baseline 55 versus 28 filename-only result and the focused coverage.

### Graft-2 History scroll and artwork repair (A01–A06)

The baseline bottom-card jump matched native scroll clamping exactly and loaded a still PNG. Disclosures now correct only the observed layout shift, bounded by the space lost to one disclosure. Artwork uses the existing History observer and settle timeout with just black and provider motion. The [release ledger](../laboratory/LEDGER.md) records coordinates, asset inventory and lifecycle evidence.

### Graft-2 second notification audit

The captured screenshot baseline failure followed the owner's copy correction in `551bfe0d`. Independent tree and SHA-256 comparison showed the workings baseline was stale by 18 omitted paths and 16 changed hashes. The [release ledger](../laboratory/LEDGER.md) documents both causes, the page renderer verification, and the native setup notice's position after the durable retry decision.

### Graft-2 verified handoff • 9a5337d3

The [final qualification](../laboratory/LEDGER.md) records the exact build, 1,054 passing tests, visual before/after, nine-theme pagination, retained receipt and gallery behavior, and the matched Cloudflare notification comparison. Zero native create calls under either opt-out led to the same authorized recovery and byte-verified save as native display enabled. The historical playback and screenshot-URL browser fixture failures reproduced at the exact baseline. Managed Chromium blocked installed proof, and Windows resource and live-provider checks remain open.


### N07 — installed update and existing-tab success notice delivery

Owner reports closed-Shelf notice absent on existing website after extension reload, but present on new website. Stale/invalidated content script or protocol mismatch suspected, not confirmed. See release work order N07 for actual upgrade reproduction and required ON/OFF proof. Do not revert the preference owner or add unnecessary runtime machinery.


### 1.0.9 — eliminate rediscovery waste

Owner requires transparency, established terminology, reuse before boilerplate, reproducible STI measurements. See 1.0.9 work order, permanent vision, STI practice and research protocol. Documentation-only assignment checkpoint; no measured improvement or new runtime claimed.


### STI-RULES — behavioral transparency and regression memory

Require independently verified expected/source/observed rule tables, routing and precedence plus sibling collision/error/regression records with exact source, test, and historical patch references. Preserve previous failure triggers as regression evidence; no assumption a patch permanently removed a defect. See verified behavioral tables contract and 1.0.9 work order. Documentation only; findings/qualification pending.


### STI-API and N08 — rule reachability and notification consistency

Owner requires efficient rule-to-API lookup, reverified applicability, standardized existing notification contract including debug, and deterministic response to committed Settings changes. Investigate and correct confirmed N07/N08 failures without duplicate machinery or unnecessary overhead. See binding supplement; no runtime changes or new PASS claimed.


### AUD-01–08 / N08 — keep notification signals isolated

Owner confirms existing signals occur where and when intended. Settings must govern presentation only. Repair proven divergences using existing preferences and presenters, preserve actual Worker/transfer/receipt/recovery/diagnostic behavior. Prove paired ON/OFF operation equivalence and actual visibility; test inherited 650 ms offer versus delayed artwork separately from N07 old-tab symptom. Apply phased execution, fixed inventories, compact canonical reference, reproducible bounded STI scoring and explicit historical version allocation. No speculative runtime expansion or claimed fix in this documentation checkpoint.


### N08 — owner scope correction: preserve existing notifications

The owner explicitly rejects simplification/removal as an N08 objective. Existing notifications, visual identity and necessary presentation complexity are approved; Settings must simply control whether they appear. Preserve machinery, triggers, routes, assets, animations, timing and styles. Repair only confirmed Settings-wiring or N07 delivery defects with the smallest justified change; broader refactoring needs separate approval. Prior simplification language is superseded. No runtime edits.


### R01–R09 — final owner-approved preservation, version first and branch-only handoff

Existing branded fallback must obey category/master rather than debug; keep genuine technical popup gating and entire approved visual experience. Do not build machinery for development reloads or expand Python access during audit. Discovery does not authorize reconstruction. Sync candidate version first, maintain exact historical identity with status qualifiers, freeze benchmark revision and incrementally revalidate. Push only assigned branch, no publication or historical workflow changes. Actual runtime repair and qualification pending.

### V09 — version-first build

Bumped only active product and manifest identity and its existing packaging assertions. Full details and exact checks live in [the laboratory ledger](../laboratory/LEDGER.md#109-phase-0--version-synchronization-v09). Product 1.0.9 / Chrome 3.35.9 remains Alpha 1, with unchanged protocol and Worker identity. Historical labels and workflows stayed intact.

### N07/N08 — separate artwork fallback from diagnostic admission

The existing console dispatcher treated the Classic asset selected after Cloud art failure as a diagnostic fallback. The reproduced failure disappeared when the existing claim recognized the Success category. Master, Success, sender, document and deadline checks still apply. The 650 ms offer can expire before two slow sequential artwork loads finish. The [notification audit](../1.0.9/NOTIFICATIONS.md) records both the controlled limitation and the blocked installed lifecycle check. We kept the existing timings and deferred any attribution to the owner’s observed reload case.

### STI-RULES — current decisions and inherited conflict

The behavioral audit links current rules to their source owner, actual interface and fixture. Downloads passed its existing 30/page assertions; the historical 40/page requirement remains an owner-policy conflict, independent of the repaired pager. Keep the source and historical evidence visible until an owner decision changes the requirement.

### STI-API — follow the path that actually owns the bytes

The trusted registry, browser transfer ports, Basic provider messages and native Python session are distinct contracts. A fresh [transfer crosswalk](../1.0.9/TRANSFERS.md) traces the existing owners and their evidence. Pre-existing download-only was verified with fixed expected paths and hashes independently of publication. The only verification code change adds those assertions to the existing native loopback fixture.

### STI-VERSION — hold original labels and chronological order together

Exact Git commits, parent edges and scoped contract observations now sit behind the [provenance reference](../1.0.9/PROVENANCE.md). The normalized timeline includes verified parallel history and retains distinct labels for experimental work, verified integration and publication. The first source-backed order preserves unknown semantic history rather than imputing it from a release number.

### STI research — accuracy and retrieval cost are different outcomes

The [matched retrieval trial](../1.0.9/sti/README.md) found more complete traces with the new index in this executor. It also retrieved more bytes and false leads. Preserve both observations, the two remaining indexed task misses and the measured incremental review cost. The deterministic demonstration leaves independent-agent evaluation open.

### V09 follow-up — generated reliability contract fixture

The full qualification caught a stale build identity in the existing ratchet artifact. Synchronizing that field with the packaged candidate keeps the active owner invariant test aligned with the same source-derived contract. The runtime and benchmark source pin stay valid.

### 1.0.9 candidate qualification

The full and focused suites passed on serial reruns. Controlled notification, independent transfer, History and right-click readiness evidence, plus the inherited release-browser timeout and installed Chrome blocker, are linked from [qualification](../1.0.9/QUALIFICATION.md). The final exact build is a branch candidate awaiting physical Chrome and live-provider acceptance.

### Agent-native campaign 001 — Phase 0

The previous trace census captures named lexical declarations but leaves dynamic edges and most direct invocations unresolved. Freeze its denominators and retain its observed failures. Campaign writes are confined to engineering records and verification tooling. Study `deadeed78990e575a176eb30af06b02936d2f271` from staging `131973f`; build in a disposable worktree because the builder recursively copies source roots and regenerates `dist`. See [scope and checks](../laboratory/agent-native/CAMPAIGN-001.md).

### Agent-native campaign 001 — addendum observations

The frame probe initially failed on a hidden overflow-menu item and retained that attempt. Fixed the harness and measured distinct Settings effects before mount and after rapid re-entry. These do not identify the cause of the owner's Providers → Screenshots report. The screenshot runner distinguishes matched cards, native capture invocations and verified output bytes. A common destination with dedup off published two outputs from one fixture capture. See the [commands, raw results and future gates](../laboratory/agent-native/OWNER-ADDENDUM.md).

### Agent-native campaign 001 — retrieval and route evidence

Broad lexical search did not reliably distinguish an API method from its Python availability or a journey locator from actual executed proof. The offline query returns typed results with runtime and knowledge identities. The new API probe initially omitted response authorization from its expected path, then checked all three stages and passed 13 cases across eight methods. No transport or installed parity follows from the direct fixture. [Access guide](../laboratory/agent-native/ACCESS.md)

### Agent-native campaign 001 — measurement and closeout

Exact aliases retrieved both historically missed fixed-cue tasks. The raw comparisons record revision and limits. Fixture success still leaves installed N07, the reported Screenshots flash, the future invitation and physical/live gates open. The readiness evaluator retains first failures and distinguishes qualified artifacts, owner authorization and launch. [Evidence and next steps](../laboratory/agent-native/CAMPAIGN-001.md)

### Agent-native campaign 002

The earlier index located screenshot code but could not answer which dependency was reached through the command, storage key or delivery callback. The reviewed [topology and proof](../laboratory/agent-native/CAMPAIGN-002.md) derive both directions once, disclose uncovered paths and reject stale claim inputs. The matched benchmark favors exact Git search for already-known strings. Keep the structured lookup for explicit dependency and verification context. The unmodified History artwork test failed before the intended middle disclosure observation. A measured pre-pointer scroll and an assertion-preserving pointer control explain the harness discrepancy in this environment. Native closed-Shelf delivery, the separately reproduced Settings re-entry race and owner acceptance remain open.

### Agent-native campaign 003 — proof foundation

The same screenshot oracle used to pass a claim edited to expect two captures even though every observed attempt captured once. The expected fields now come from the claim being evaluated. A UUID issued by the existing runner binds the observation to a fresh attempt. [Both controls and the execution record](../laboratory/agent-native/CAMPAIGN-003.md) preserve the defect and its correction without changing product code.

### Agent-native campaign 003 — CURRENT and authorization

A configuration commit can be durable while native application is partial. The direct controlled comparison captures the stored revision, journal and independent transaction digest. The same established-loss fixture demonstrates that configuration and login status take different paths, avoiding another setup/eviction operation for the dispatcher study. [CURRENT and authorization evidence](../laboratory/agent-native/CAMPAIGN-003.md#current-and-authorization)

### Agent-native campaign 003 — native, manifest and receipt slices

The cold-worker path compares retained native acknowledgement and obtains current Chrome callbacks. The manifest fixture records the exact indexed destination and the synthetic callback. The receipt fixture separates first verified accounting from presentation failure. [Campaign evidence and native gates](../laboratory/agent-native/CAMPAIGN-003.md#worker-lifecycle-and-native-saves)

### Agent-native campaign 003 — measured handoff

The broader graph made CURRENT and native callback dependencies retrievable, with additional witness-file reads and output bytes. Exact fixed-cue Git search was cheaper and often more complete. The fresh-agent fixture showed which paths transferred and where alternate receipt semantics mattered. Retain the fixed-cue misses, installed blocker and physical/live gaps. [Measured costs and preservation](../laboratory/agent-native/CAMPAIGN-003.md#coverage-and-computational-yield)

## Campaign 005 baseline

Campaign 005 pins graft-3 `6107d8e55616c37c2c842c9dc07ffff0812cddba` on isolated `codex/redown-campaign-005`. Build and protected-input checks matched the synchronized and request revisions. The historical source and installed-browser evidence retain their original revisions. [Evidence and plan](../laboratory/agent-native/CAMPAIGN-005.md)

### Graft-3 census and verification gap

The existing historical query uses a different runtime. Campaign 005 adds a graft-3 view with explicit stale rejection, source locators, typed relationships and separate unresolved counts. The baseline full and focused suites both failed the pre-existing historical workings coverage comparison at `tests/workings.test.mjs:11`; retain the unchanged regression check and require a separate reconciliation of that fixture.

### Graft-3 operational access

The reviewed route crosswalk preserves Basic and Local programmatic gaps without expanding trusted scope. Installed Chromium reports `UNPACKED_EXTENSION_DISABLED_BY_ADMINISTRATOR`. Existing controlled HTTP browser fixtures timed out during Shelf startup or settings navigation, before screenshot URL or artwork assertions. Preserve first attempts and separate component results. [Reference](../laboratory/agent-native/REFERENCE.md)

### Screenshot operation admission after delayed presentation

On graft-3 the runner awaits its notification callback in `src/screenshot/capture.mjs:47` and releases the active slot in `finally` at line 240. The controlled probe independently reopened both completed output files and found a third capture blocked with `SCREENSHOT_BUSY` until the first two callbacks settled. Installed transport reach and timing remain unknown. Any fix requires separate authorization and must preserve receipts, byte verification, native permissions and notification behavior.

### Distinct capture delivery records

The Local receipt is a Downloads record and a verified Queue job with archive admission disabled. In a mixed capture, the Basic delivery gets its own verified Queue job and retained History row, and is the only output retained in the cloud CURRENT result. The controlled probe reopened both output files and read both stores after completion. [Accounting receipt](../laboratory/agent-native/evidence/campaign-005/screenshot-accounting.json)

## Campaign 006 — issue #22 baseline

Two terminal screenshot receipts and reopened PNGs coexist with two occupied operation slots while the mixed result callback awaits a runtime reply. The third valid screenshot returns `SCREENSHOT_BUSY`. Both capture and retry call the same finish path. Preserve persisted truth, Shelf inline and connection-refresh events, and the two-live-operation cap while moving presentation and reply waits out of slot ownership. See the [source and impact register](../laboratory/P0-NOTIFICATION-BOUNDARY-REGISTER.json) and [pinned failing receipt](../laboratory/agent-native/evidence/campaign-006/baseline-isolation.json).

The repaired boundary is checkpoint, release, then result message and optional quota offer. The result channel is still required for inline Shelf status and screenshot connection refresh. Controlled regression coverage exercises actual background capture, retry and read-only reconcile with a held result acknowledgement and independently verified PNGs. The existing true contention fixture remains in the focused suite.

Campaign 006 reproduced similar edges in Basic and Local Upload independently. Basic already had two verified stored attempts but refused a third with RESOURCE_BUSY. A verified Local Upload step and authorized receipt download stalled on a held optional success acknowledgement. Remove those waits while preserving attempt publication, the durable receipt reservation and eventual diagnostic presentation evidence.

Campaign 006 presentation changes target six source witnesses recorded in the ledger before editing. The save presenter needs a bound across discovery, delivery and queueing. A failed asset must end its occurrence. The optional Welcome browser modal currently makes other Shelf controls inert. Existing saved switches govern those presentation routes and retain the required consent and result channel owners.

Holding a badge refresh, Shelf acknowledgement or OAuth connected callback reproduced a completion stall in the controlled boundary tests. The repaired paths preserve the original browser-open and authorization decisions and their durable state, while the existing result signals no longer wait on presentation replies. The focused attention/auth suite passed 24 tests. Installed sign-out with a deliberately hung Shelf recipient remains open.

The exact 1.0.10 shipping checkpoint passed package reconciliation and left the inherited workings inventory failure visible. Controlled Chromium confirms the former True Remote modal affected the input boundary and the repaired notice preserves focus and navigation. The installed test stopped at an observed client block. Comparable Node and Chromium measurements are retained with observer controls; process peaks and sample fluctuations do not establish physical qualification.

The post-handoff invalid data guard closes two additional edges. A null save-notice input is rejected before Chrome calls. A malformed Welcome Home quote array suppresses that optional greeting and records Shelf failure without interrupting verified login handling. Normal Classic timing/appearance and the stored Settings checks passed on the final packaged source in controlled replay. Resource attribution and physical installed acceptance remain open.


### 1.0.10 — Local screenshot informational notice (owner follow-up)

Baseline `9b90756c582835376d1b0220335735a84194ec66`. Owner reported the red-accented “Check Downloads for the screenshot status.” Shelf notice looked ominous even while Chrome showed completed downloads. `extension/screenshot-page.mjs` uses gentler copy and classifies Local pending/unknown result feedback as informational; `extension/app.mjs` uses that presentation-only classifier. Existing pending-popup suppression, Settings admission, durable Local success, partial-result severity, genuine failures, remote messages, output bytes, receipts and capture state remain unchanged. `tests/screenshot.test.mjs` adds a focused severity/copy guard. Predicted risks: falsely implying success, hiding genuine failures, altering priority over success, changing remote notices. Mitigation: no success claim, preserve failed/partial/remote severity, no operational edits. Static source review only; test/build and installed rendering NOT RUN at this documentation checkpoint. Preserve Campaign 006 historical receipts; this is an owner-directed post-qualification presentation change requiring fresh verification.


### 1.0.10 — First True Remote welcome takes precedence (owner follow-up)

Baseline `1f4aeb8ab5c183bf16e235be6dd901410ab6a877`. Owner requires the first Cloudflare onboarding to display Welcome to True Remote without a simultaneous returning-user Welcome Home greeting; subsequent returning logins retain the existing random greetings. `extension/app.mjs` records first-use presentation within the existing explicit login intent and gates only `showWelcomeHome` using `returningTrueRemoteGreeting` in `extension/welcome-home-notification.mjs`. Reuses `trueRemoteWelcome:<accountId>`; no new durable store, settings, timer, authorization change or operational wait. Either event order is covered in the focused helper test in `tests/shelf-notifications.test.mjs`: login reply before first welcome, first welcome dismissed before reply, then later returning login. Predicted regressions: a stale login reply shows greeting, first-use marker failure produces an incorrect returning greeting, multiple-account ambiguity creates overlap, duplicate greetings, or a presentation fault delays login. Mitigation: retain existing intent fence and consume once; conservatively suppress greeting when onboarding state is unknown or any returned account has not completed/consumed onboarding; existing notification eligibility remains authoritative. This does not change onboarding, actual auth, initialization, storage or save behavior. Browser verification and test execution NOT RUN; physical regression acceptance remains open.


### 1.0.10 owner follow-up — First Cloud shared footprint

Baseline `3a2d4ce0c35d5ac71febf1fff3199db71f76c74a`. Changed extension/app.css only for production: reuse existing notice rectangle, compact small tutorial, hide it while overlapping live capture/attention or Success is visible without dismissing it. Retain original tutorial state, keycaps, close action, saved settings and operational machinery. Added six size/position checks and reversible occlusion assertions in scripts/test-graft-2-browser.mjs (actual capture and simulated Success host). Predicted risks: content clipping, overlap and lost tutorial state; verify narrow viewport and keyboard behavior. Tests/build/installed rendering NOT RUN. Historical campaign evidence unchanged.


### 1.0.10 owner follow-up — Direct Explorer search icon

Baseline `e79034160eb30f51d967e0606690c830d3b7cfbc`. Owner requests a compact magnifier between Refresh and More opening existing filename search without dependence on a shortcut. `extension/app.mjs` changes the existing opener to a labeled inline SVG; `extension/app.css` sizes it like navigation buttons; `extension/explorer-layout.mjs` exposes it when the field cannot fit, with More fallback when even the compact icon cannot fit. Reuses `focusSearch` and one search form; no new command, API, shortcut, permissions or automatic query. Wide inline field and existing shortcut behavior retained. Added direct-click/focus/no-query coverage to `scripts/test-filename-search-browser.mjs`. Predicted risks: compact width/overflow, focus return, search field ownership, nested icon target. Static review only; build, browser and physical rendering NOT RUN. Preserve historical Campaign 006 evidence.


### 1.0.10 owner follow-up — suppress generic setup retry text

Baseline `5da8f5b8b1f0b970e33ff53562d7071f57bfb837`. Owner screenshot reports Connected card alongside persistent generic Cloudflare retry setup text. Two presentation paths in extension/app.mjs emitted the same generic message from retrying state; suppress both while retaining explicit inactive-R2 and non-retrying results, separate setup approval/review/worker diagnostics and canonical background retries. Shared presentation predicate in extension/cloudflare-setup-view.mjs; focused test in tests/cloudflare-setup-ui.test.mjs. No auth, retry, Worker, destination, receipt or readiness mutation. Connected does not prove native save readiness. Predicted risk: hide useful transient retry details; preserve specific terminal/explicit-action feedback, independent diagnostics and review controls. Static inspection only; tests/build/physical rendering not executed. Campaign 007 frozen assignment remains unchanged; integrate this follow-up deliberately rather than silently move its baseline.


### Campaign 007 incorporation — setup retry presentation

Owner authorized incorporation of 1.0.10 correction `761746444393465a97e02afbdc4145c0d57fc2ce` before execution. Exact production/test contents transplanted; original baseline ancestry and 26 decisions retained. Fifth owner-directed regression gate added. Presentation only: hide generic retry text, preserve setup retry machinery, readiness, explicit actions, errors and diagnostics. No new runtime changes beyond the transplanted correction. Build/tests/physical rendering not executed; independent qualification required.

## Campaign 007 — ReDown 1.0.11 Alpha 1

The Click2Cloud campaign delivered candidate changes on its dedicated branch. The starting source is `d82902fe4e1ab608644efc1b4fc0b64d471f9d0a` and the exact shipping qualification source is `db93a10e30e644edaf75bcc1150b6115d3d0ffce`. The first version commit exposed one additional active version consumer in the full suite, the reliability ratchet map. Its derived version and the active workings fingerprints were brought up to date. Historical evidence remains pinned.

The campaign reproduced an oversized R2 stream reaching the output sink before mismatch detection, and a compact search opener displacing Refresh. It fenced excess bytes at the shared stream boundary and gave Refresh priority. Shelf uploads now record the requested and allocated keys before the existing non-replacing Worker publication, with a truthful conflict if an external writer wins the final slot. The owner decisions and original transfer proof remain auditable in the [change register](../laboratory/CAMPAIGN_007_ACCESS.json) and [behavior record](../laboratory/CAMPAIGN_007_BEHAVIOR.md).

The owner approved the local PDF.js renderer after a controlled safety and resource evaluation. The package keeps the worker and display module local. The file size ceiling reflects the observed full set of 18 range reads before the first render. The image size error precedence initially regressed in the shared helper and was restored. [PDF evidence](../laboratory/CAMPAIGN_007_PDF.md)

The minute-35 handoff was late. The installed Chromium restriction blocked actual MV3 acceptance in this environment. Controlled native, Chromium and workerd evidence, remaining filesystem and PDF gates, matched resource observations and exact reproduction commands are linked in the [handoff](../laboratory/CODEX_CAMPAIGN_007_HANDOFF.md) and [runbook](../laboratory/CODEX_CAMPAIGN_007_RUNBOOK.md).

## 1.0.12 G12-A10 — OneDrive screenshot reconnect presentation
Owner selected ani-lab Variant 1. See [G12-A10](../laboratory/GRAFT_1.0.12.md#g12-a10--onedrive-disconnected-screenshot-reconnect-owner-approved-variant-1) for exact trigger, protected boundaries and open verification. Existing provider Connect handler is reused; no transfer/auth change. Source-only connector checkpoint, build and installed tests OPEN.

## 1.0.12 G12-A11 — Google Drive screenshot reconnect presentation
Owner approved Ani Lab v1. See [G12-A11](../laboratory/GRAFT_1.0.12.md#g12-a11--google-drive-disconnected-screenshot-reconnect-owner-approved-ani-lab-v1). Presentation only; existing provider action and notification boundaries preserved. Source-only checkpoint; build and installed acceptance OPEN.


## G12-A18 — That's ALOT! verified upload job expression
Owner approved the deployed AniLab upload expression, including the intentional joke for even one file. Use the current transparent AniLab wow.png blob 3fd16d022cbdde68eb1270564bb9d4bc92aad827 byte-for-byte. One optional notice per fully verified upload job, irrespective of count/bytes, never per file, never for failed, partial, canceled, paused, skipped-only or unconfirmed jobs. Existing local-upload-batch finish/offerNotice and durable at-most-once journal remain authoritative; existing saveNotice.savedBatch is the sole emitter and carries a presentation discriminator on the existing verified-save channel. Existing settings (master, success, while-open, size, position, hover), window targeting, deduplication, bounded admission, acknowledgement and cleanup remain in place. Both Shelf and page use the existing renderer and packaged artwork, with AniLab scenery, text, entrance, mascot hop and subtitle reveal; reduced motion respected. Ordinary saves, screenshots, provider logins, transfer logic and receipts unchanged. No new runtime listener, API, polling or dependency.
Files: src/chrome/save-notice.mjs, extension/console-save-notice.js, extension/manifest.json, extension/icons/wow.png, tests/upload-expression-notification.test.mjs. Source anchors and donor blob checked; tests added, execution/build/Windows visual and resource verification OPEN. Verify one-file/many-file/folder upload, completion only, cancellation/partial/failure, no repeat on restore, ON/OFF and while-open, other notification types unchanged. No Main merge or publication.

### ReDown 1.0.12 stabilization S05

Reserve toolbar space for the direct search action and give new Explorer layouts slightly more file space. Older saved geometry lacks provenance, so it stays as chosen by the stored snapshot. The existing More menu retains displaced navigation. See [delta and controlled Chromium evidence](../delta.md#s05--explorer-divider-and-responsive-search).

### ReDown 1.0.12 stabilization S08 / G12-A13 / G12-A15

The History image dialog announces loading without consuming a visible row, retains visible error feedback, and uses the bundled Geist Pixel face for the filename in both modes. The provider preview response remains available to existing module callers. See [History delta](../delta.md#s08--s09-g12-a13-and-g12-a15--history-image-preview).

### ReDown 1.0.12 stabilization S07

More uses the existing signed R2 mkdir operation and creates numbered marker-backed folders. Existing explicit mkdir callers keep their original policy. The initiating Explorer view refreshes the verified parent listing and search together. See [folder behavior, limits and regression evidence](../delta.md#s07--verified-r2-folder-creation-and-current-directory-refresh).

### ReDown 1.0.12 stabilization S06

Explorer dismisses the receipt projection by actual upload batch ID. The Queue exposes the original journal and existing recovery operations so closing the projection cannot strand evidence or authorize another publication. See [receipt delta and timing evidence](../delta.md#s06--upload-receipt-presentation-and-queue-access).

### ReDown 1.0.12 stabilization S01

Committed notification settings are read at final delivery so delayed storage events cannot authorize stale paint. Settings displays draft and save state, and active presentations have bounded cleanup. See [notification delta](../delta.md#s01--committed-notification-eligibility-and-late-delivery).

### ReDown 1.0.12 stabilization S02–S04

Authentication categories have their own committed choices and use the existing verified notice delivery channel. Reconnect binds to the original request, preserves the provider's consent flow, and leaves the current page or Shelf view in place. The failed pre-capture screenshot has no retained payload, so the original publication is never replayed or rerouted. See [authentication delta](../delta.md#s02s04--independent-authentication-notifications-and-reconnect).

### ReDown 1.0.12 stabilization S09

The provider camera uses the same verified screenshot-default writer as Screenshots. The Shelf commits the active view with its content, and ordinary Explorer portrait playback uses the same player while sizing to the decoded frame. See [inherited design delta](../delta.md#s09--inherited-camera-view-transitions-and-compact-portrait).

### ReDown 1.0.12 stabilization S07 follow-up

A marker publication that races another writer can be unconfirmed even when its conditional key write succeeded. Check the prefix after publishing and issue exact-parent refresh only after verified outcome and inventory invalidation. See [S07 follow-up](../delta.md#s07s09-follow-up).

### ReDown 1.0.12 stabilization final runtime review

Fence late first-login presentation by verified connection chronology, hold idle receipt dismissal while any receipt action is in flight, and register the exact numbered-folder diagnostic. The active reconnect assertion follows the addressed notice into the same Cloudflare login route. [Change and evidence](../delta.md#s04--s06--s07--final-review-of-races-and-diagnostics).

### ReDown 1.0.12 stabilization qualification

The two stale current mappings now reconcile with the reviewed source. Controlled browser and signed transfer receipts cover the independent checkpoints. The inherited product browser lookup and administrator restriction remain visible with their exact applicability. The open owner incident, native Windows and resource limits are listed with the [qualification results](../delta.md#s11--final-qualification-and-documentation-handoff).
