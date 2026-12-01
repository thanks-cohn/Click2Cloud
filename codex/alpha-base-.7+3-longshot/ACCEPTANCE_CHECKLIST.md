# ReDown Base V2 — final owner acceptance checklist

Branch: alpha-base-.7+3-longshot
Foundation: base-v2 / a6145ec11e232b1b3ba27b7f30bb9dd4b38bd116.
This is a mandatory companion to [CODEX_REQUEST.md](CODEX_REQUEST.md), not a separate assignment. Detailed gate and scope rules in that file govern. Record PASS / FAIL / NOT_TESTED plus evidence, exact runtime/build identity and test environment for every item. Do not mark a planned or mocked-only outcome as an actual packaged-browser pass. Owner-only Windows/live-provider gates may remain explicitly NOT_TESTED; mandatory runnable engineering gates must pass. The checklist is not permission to expand scope.

## 1. Ordinary screenshot previews (milestone 1)
- [ ] Cloudflare screenshots retain working History and Immersive View.
- [ ] Google Drive screenshots have real clickable previews.
- [ ] OneDrive screenshots have real clickable previews.
- [ ] Dropbox screenshots have real clickable previews.
- [ ] Clicking opens the existing expanded viewer/Immersive View.
- [ ] Existing historical and new verified receipts work where authorized and identifiable, including after Chrome restart and capture-cache expiry.
- [ ] Original image quality preserved; saved object/account/version and receipt proof enforced; retained preview explicitly distinguished from live read.
- [ ] Correct provider, destination, filename, timestamp, status, image/screenshot filters and supported card actions remain intact.
- [ ] Missing/replaced file, read-scope rejection, disconnected/wrong account, abort, invalid bytes and size limits handled truthfully without harming saves or History.
- [ ] Test ordinary screenshots around existing read and save size limits; do not reduce existing save support to make preview tests pass.
- [ ] Actual packaged GUI evidence for all four providers; required gate passed, committed and pushed.

## 2. LongShot capture (milestone 2)
- [ ] One explicit user action on the intended eligible browser tab; no change to ordinary shortcut semantics.
- [ ] Automatically measure, scroll, capture, repeat, stitch to one validated original PNG, restore original scroll position.
- [ ] Actual decoded pixels/markers and seams prove complete capture: top/middle/bottom, final partial viewport and overlap.
- [ ] Zoom, DPR, fixed/sticky elements and supported finite dynamic pages tested.
- [ ] Cancellation, focus/tab/document change, user interference, failure and service-worker interruption handled safely; restore only on original document where possible.
- [ ] No silent truncation, wrong-tab pixels, false verified publication, unbounded capture or resource use.
- [ ] Capture pacing accounts for ordinary screenshot competition and Chrome quota; no arbitrary global redesign.
- [ ] Capture/preview envelope measured before admitting LongShot; compressed and decoded dimensions, memory, transport and provider limits respected.
- [ ] Existing 12 MiB upload ceiling preserved; practical safe preview/capture envelope tested and documented (12 MiB preview target, not a mandatory blanket increase). New oversize captures fail truthfully before upload and restore state; existing oversized previews show “LongShot too long!” without changing verified save status or supported downloads. Other failures remain accurate.
- [ ] Fresh narrow MV3 module independently tested in current packaged Chrome before save integration; legacy reference only; licenses preserved where applicable.
- [ ] Actual integrated capture evidence; required gate passed, committed and pushed.

## 3. LongShot remote saving (part of milestone 2)
- [ ] Cloudflare route verified.
- [ ] Google Drive route verified.
- [ ] OneDrive route verified.
- [ ] Dropbox route verified.
- [ ] Existing default, explicit rules and destination/card behavior preserved; frozen original admission context.
- [ ] Original validated PNG enters existing save, receipt and byte-verification pipeline.
- [ ] Correct destination/account, image classification, LongShot subtype and verified status in History; one row per existing output semantics.
- [ ] Basic-only works without Cloudflare; mixed failure isolation works.
- [ ] Safe retry preserves original bytes/account/destination; no recapture or duplicate delivery after uncertain writes.
- [ ] No competing upload engine, History/queue store or incompatible remote protocol/Worker deployment.

## 4. LongShot History and Immersive View (milestone 3)
- [ ] Compact recognizable clickable thumbnail; LongShot label or subtype; no enormous cards or squashed full-height thumbnails.
- [ ] Existing viewer opens original full-resolution PNG, default fit-width preserving aspect ratio.
- [ ] Vertical scrolling at 100% fit width from top through bottom; zoom controls and accessible scrolling work.
- [ ] Download where supported returns original bytes, not thumbnail; close restores feed position and focus.
- [ ] Authorized read across all four providers after restart/cache expiry; old ordinary records unchanged.
- [ ] Lazy bounded thumbnail/read/decode; cancel and release stale resources, truthful failure handling.
- [ ] Actual GUI evidence of compact card and expanded top/bottom markers, ordinary image/media controls; required gate passed, committed and pushed.

## 5. Architecture and simplicity
- [ ] LongShot is a replaceable image-producing module; original PNG or truthful error/cancellation is its output.
- [ ] No legacy dependency/wholesale transplant, debugger permission, new broad host access, unnecessary persistent background work or second core.
- [ ] Thin integration into existing capture admission/routing, authorization, upload, verification, History, retries and preview.
- [ ] No new runtime feature flag just to test removability. Test-only unavailable/excluded capture implementation leaves normal startup, ordinary screenshots, native right-click, History/Explorer working.
- [ ] Saved LongShot PNGs remain readable without capture module.
- [ ] Minimal integration points and replacement boundary documented; changed-file, dependency and permission audit completed.

## 6. Protect Base V2
- [ ] Native Simple/Narrow/Depth behavior remains intact.
- [ ] Both ordinary screenshot shortcuts and all four provider routes remain intact.
- [ ] Provider/card switching and rule/default precedence remain intact.
- [ ] Cold/warm readiness, canceled login, mixed failure isolation, retry and overlapping save behavior protected.
- [ ] Existing Explorer, ordinary image/video, History/Queue and badge behavior protected; diagnostics independent of essential operations.
- [ ] Existing aesthetic preserved except narrowly necessary screenshot UI.
- [ ] Matched baseline/candidate regression controls and full applicable suite pass; baseline-only failures recorded and not hidden or used to authorize unrelated repairs.
- [ ] base-v2 tag and unrelated branches untouched; no PDF, chord+click, pricing or unrelated redesign.

## 7. Final delivery
- [ ] LIMITATIONS_AND_FINAL_AUDIT.md committed: per-provider tested capacity, unsupported/deferred cases with causes and reproduction, separate preview/upload expansion plan, changed-file/architecture/resource audit and unresolved risks.
- [ ] Meaningful supported core flows verified across all four providers; documented out-of-envelope refusals are acceptable, but in-envelope defects or missing core functionality are not passed.
- [ ] All three milestones complete in order; do not advance past an unmet mandatory engineering gate.
- [ ] Meaningful secret-free recoverable work pushed regularly, not just at the end.
- [ ] Final one consolidated runtime SHA, build identity, reproducible package/hash, exact replay steps, changed-file audit and visual evidence.
- [ ] Exact one-line Windows CMD install and Load unpacked path; known-good Base V2 fallback.
- [ ] Actual installed-browser results distinguished from fixture provider responses and physical Windows/live-provider owner gates.
- [ ] If interrupted, push safe partial work and report last qualified SHA, remaining checklist, replay and continuation notes; never mislabel incomplete as complete.
