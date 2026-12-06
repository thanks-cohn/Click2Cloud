# CHIMP OUT — Example executable session playbook
Status: illustrative step-by-step specification, not executed. Labels and paths must be mapped to the current build before running; never silently substitute direct API calls for native actions.

## Shared setup (each session)
1. Record commit/version, OS/Chrome version, session ID, seed, budgets and initial configuration.
2. Launch isolated Chrome QA profile; if fresh, navigate chrome://extensions, click Developer mode, click Load unpacked, select configured build folder, verify extension version, pin/open ReDown. Capture independent desktop evidence.
3. Open approved HTTPS fixture website with unique image/link/audio/video and capture marker. Never use chrome://extensions or extension UI as the target of ReDown Alt+Q; Python desktop capture is the evidence mechanism for those screens.
4. Establish QA account/folder IDs, expected full menu paths, screenshot default options, initial counters and history. Verify a baseline native save and screenshot. For login-abandonment session start with target provider disconnected in isolated profile, with baseline using another connected provider or separately record unavailable baseline.
5. Use native mouse/keyboard; scroll incrementally to locate controls, re-read after every navigation, reject ambiguous labels. Independent screenshots before/after semantic changes and burst boundaries; suppress secrets. Record all actions and actual timings.
6. At end: allow documented bounded settlement; perform normal native right-click save and Alt+Q on fixture; verify files, history, counters, notifications and recovery. Capture final state before cleanup, restore original configuration and faults, archive independent evidence to authorized Google Drive. No PASS if evidence missing.

## Session A — The indecisive login chimp (5–10 min)
Target each provider in separate runs, starting with Cloudflare.
1. Open ReDown; scroll to target provider card; click Connect.
2. Wait until identified authorization popup/window opens; record flow identity if available.
3. Close only that popup before entering credentials.
4. Return to ReDown; capture card state; close and reopen shelf, then reload its UI using supported action.
5. Repeat steps 1–4 four times total, varying delay before closing (e.g. 0.5, 2, 5, 10 seconds after popup visible).
6. Open History, scroll down/up, return to provider card; assert Connect/retry remains usable and abandoned flows settle.
7. Click Connect again. Check approved auth origin. Locate email field; enter authorized QA email. Locate password field; enter secret securely or hand off to user. Click sign-in; human completes 2FA/CAPTCHA if required. Read consent scopes; authorize only approved grants.
8. Verify callback completes and card shows connected; independently verify account ID. For Cloudflare verify automatic redown bucket setup/default if expected for virgin authorized account.
9. Open HTTPS fixture, right-click known image, hover ReDown menu if needed, click exact target destination; independently read back bytes/hash and reconcile history/counter/notification.
10. Repeat with extension UI reload vs actual extension reload vs Chrome restart as distinct variants; never conflate them.
Fail examples: permanent Connecting, stale callback overwrites new session, multiple active orphaned auth flows, successful login but unusable native menu.

## Session B — History scroll and thumbnail frenzy (5 min)
1. Seed QA History via verified saves of distinct images, MP4/WebM/MP3 and screenshots across configured providers; record reference IDs and hashes.
2. Open History; capture visible cards and scroll position.
3. Scroll down rapidly 10 wheel events, reverse 10, repeat five cycles; log delivered wheel events.
4. Find first visible collapsed card; expand it. Expand next visible card; repeat up to 12 distinct cards, scrolling as needed.
5. Click visible thumbnail; verify preview belongs to selected history ID; close preview; immediately click different thumbnail. Repeat across at least eight distinct images.
6. Alternate rapid scroll bursts and expand/collapse clicks; switch History to Screenshots and back where supported.
7. Open a media card; start playback; close preview; open a different media item, seek, navigate away. Repeat for each supported format.
8. Reload UI, re-open History, verify reference records, ordering/pagination, preview identities, no duplicates and responsive controls. Measure resource trend against matched baseline.
9. Execute shared final verification.
Fail examples: wrong image, frozen scrolling, duplicate rows, persistent loading, accumulating playback sessions.

## Session C — Right-click destination churn (10 min; full variant longer)
1. Open shelf; locate Manage Destinations by scrolling; click it. Read configured Simple/Narrow/Depth rows and save control.
2. Start with all modes enabled; commit using actual Save Changes if required. Close shelf, focus HTTPS fixture, right-click image; inspect native menu and verify each active destination with separate uniquely identified saves.
3. Reopen Manage Destinations; locate Narrow row and click its associated remove/X control; save; close/reopen shelf; right-click fixture and assert Narrow absent, Simple and Depth still available; verify both saves.
4. Remove Depth using same UI procedure; save; verify only Simple remains.
5. Click add control; select Depth mode and configured bucket/folder tree path; scroll to exact folder, select, save; verify Simple and Depth.
6. Add Narrow through same process; save; verify all modes.
7. Remove every mode, save; verify no R2 destination entries and other flat providers remain usable.
8. Add only Simple; save; verify. Add Narrow and Depth; save; verify all.
9. Perform bounded rapid add/remove clicks, including duplicate add attempt; capture actual state before committing. Do not assume draft state is committed.
10. Restart Chrome after confirmed save; verify committed menu, not stale cached state. Full variant executes all 24 directed transitions from acceptance-matrix.json and bulk/reorder/duplicate/same-name-folder variants.
11. Execute shared final verification.
Fail examples: removed mode remains, wrong folder selection, unsaved changes treated as committed contrary to contract, restart loses committed settings.

## Session D — Screenshot destination roulette (5–10 min)
1. Open ReDown Screenshots area; locate default selector; enumerate actual available options and map each to account/folder ID.
2. Select Google Drive; save if required; close shelf; navigate/focus approved HTTPS fixture with unique visible marker; press physical Alt+Q.
3. Capture ReDown notification independently with Python; read back PNG from selected provider, decode and verify marker/dimensions, history and counter. Check no unexpected file in other QA destinations.
4. Reopen Screenshots; select Dropbox; repeat steps 2–3 with new marker; then OneDrive, Cloudflare R2, Local if available.
5. Repeat in reverse order, without resetting profile. Full variant covers every ordered pair of distinct defaults.
6. Rapidly change selected default several times, commit final selection, return to fixture and press Alt+Q; verify final committed destination.
7. On fixture, issue a bounded burst of Alt+Q presses; record accepted/rejected operations, reconcile each with actual outputs. For in-flight setting changes use documented routing semantics, otherwise mark contract unresolved rather than invent expected behavior.
8. Restart Chrome, verify persisted default and capture again. Execute shared final verification.
Fail examples: save to previous default, false success, invalid PNG, duplicate records for one accepted capture.

## Session E — Navigation and button mashing (5 min)
1. Open provider cards, navigate Files/History/Screenshots/Settings according to current labels; switch repeatedly in seeded order.
2. On a safe expand/collapse control, dispatch 20 clicks in a bounded burst; verify UI remains usable.
3. Start native save from fixture, open ReDown, switch tabs, close shelf while operation runs; reopen and inspect status.
4. Repeat with UI reload; then actual extension reload and Chrome restart as separate cases. Record whether operation was accepted before interruption.
5. Open/close preview rapidly; repeat toolbar opening and closing; test Ctrl+Shift+F from focused fixture.
6. Execute shared final verification, reconcile all accepted attempts and resource trends.

## Session F — Combined visual chaos plus controlled faults (10–15 min)
1. Confirm existing Chaos Monkey adapter can inject and restore selected fault in isolated QA environment; otherwise mark fault portion BLOCKED.
2. Start native right-click save on fixture, inject bounded network interruption after observable operation start, switch History cards, close/reopen shelf.
3. Observe failure/pending state; restore network; retry through normal UI only if contract requires retry. Verify no premature success.
4. Start screenshot capture on fixture, inject approved provider latency, change visible UI tab while waiting; verify outcome against documented routing contract.
5. Repeat destination mutation while restarting UI before/after commit as distinct cases; inspect actual menu on fixture after recovery.
6. Play verified media, interrupt network, restore; verify graceful handling and ability to start fresh playback.
7. Execute shared final verification; restore all faults even on abort. Record exact injection timings and replay trace.

## Session G — Full Chimp seeded mixed run (15–30 min)
1. Select seed and action budget. Generate a sequence from allowlisted behavior families, weighted by observed state; preserve actual dispatched trace.
2. Alternate login cancellation (on disconnected QA provider), rapid History scroll, card expansion, thumbnail selection, destination mutation, screenshot default changes and shortcut bursts. Include periodic normal saves and readbacks.
3. Insert bounded recovery windows; check invariants after each phase; on first severe violation stop and preserve evidence before repair.
4. Replay failing trace against equivalent initial state, then minimize to smallest reproducible sequence; add deterministic regression.
5. Execute shared final verification and archive. A 45-minute smoke session may combine selected portions of A–G; unexecuted mandatory cases remain NOT_RUN.

## Example receipt fields
session_id, seed, build_sha, step_id, intended_action, actual_input, monotonic_ms, window_id, recognized_label, bounds, before_evidence, after_evidence, expected, observed, provider_object_id, operation_id, history_id, counter_delta, fault_state, verdict, reason. Never include passwords, tokens or MFA codes.
