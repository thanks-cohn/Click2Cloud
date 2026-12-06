# CHIMP OUT — Behavioral chaos testing
Status: proposed extension of the Visual QA Lab; not implemented or qualified by this document.

## Purpose
Simulate an impatient, indecisive, curious user who repeatedly changes their mind, interrupts operations, scrolls aggressively, and clicks controls out of order. Unlike deterministic acceptance tests, CHIMP OUT explores temporal interactions and state transitions. Both use the same native desktop input engine, visual locator and independent verification infrastructure. Integrate existing chaos/fault injection implementation only after auditing its interfaces; do not replace it blindly.

## Architecture
- Session controller: seeded PRNG, action/time budget, intensity, allowed windows/origins and isolated profile.
- Visual observer: independent desktop captures, UI Automation, OCR and icon recognition; refresh after every transition; resolve labels by parent/container and full menu path. Never click ambiguous targets.
- Native operator: click, double-click, hover, scroll, drag, keyboard shortcut, close popup, reload extension UI, and controlled browser restart. Separate UI reload from extension reload and browser restart in logs.
- State observer: read-only ReDown diagnostics, operation IDs, auth state, configured destinations, counters, history, media sessions and resource metrics.
- Fault adapter: optionally coordinate existing Chaos Monkey network/provider faults with actual UI interactions. Record exact start/end and restoration.
- Oracle: independent provider readback and local filesystem verification, SHA-256 for deterministic fixtures, screenshot PNG decoding and unique visible marker, history and counters reconciled by operation ID.
- Evidence writer: independent local capture and authorized Google Drive upload; archive even when ReDown fails.

## Behavioral families
| Family | Behavior | Key oracle |
|---|---|---|
| Indecisive login | Connect, close popup before authentication, reopen/reload UI, repeat four times; then complete valid sign-in | No orphaned pending flow, stale callback or permanent Connecting; normal login succeeds |
| History frenzy | Scroll rapidly up/down, expand/collapse cards, click thumbnails and switch previews | No duplicate/missing records, stale image, frozen UI or unbounded resources |
| Button mash | Rapid repeat clicks at bounded intervals; re-locate control after state changes | No unintended duplicate operation or false success |
| Destination churn | Remove/re-add Narrow/Depth/Simple, clear all, restore all, save, reopen, restart | Actual native menu matches committed config; flat providers unaffected |
| Screenshot roulette | Switch default through every provider and local if supported; capture on eligible HTTPS fixture with Alt+Q; burst captures | Every accepted capture follows the documented routing contract; no stale destination |
| Media restlessness | Open/close MP4/WebM/MP3 previews, seek, switch items, navigate away | Correct item, no runaway sessions, graceful recovery |
| Navigation/reload | Switch tabs/cards/settings during in-flight operations; close and reopen UI; restart Chrome | Committed state persists, operations settle accurately |
| Combined chaos | Controlled network interruption or latency during a genuine native action | No corruption, false success or lost committed settings |

## Intensity and scheduling
Proposed defaults, configurable after baseline measurements:
- Curious: 1 action every 1–3 s, 2 minutes; benign navigation and previews.
- Playful: 2–4 actions/s in short bursts, 5 minutes; settings changes and cancellation.
- Unhinged: 5–10 actions/s in short bounded bursts, 10 minutes; mixed UI operations and controlled faults.
- Full Chimp: 15–30 minutes, alternating bursts and settling windows, multiple behavioral families and seeded faults.
Use actual observed UI readiness for semantic steps; raw bursts deliberately omit waits but must remain inside an approved window. Rates are targets, not guaranteed delivered input. Limit accepted save volume and storage costs; abort on budget, disk pressure, OS instability or lost focus. Never bypass OS/browser security or provider rate limits.

## Safety and credentials
Dedicated QA accounts, folders, bucket prefixes, fixtures and isolated Chrome profile only. No live user data, destructive OS controls, arbitrary external links, payment changes, account deletion, credential changes or revocation outside explicitly approved test grants. Discover new controls only inside allowlisted UI; unknown destructive/privileged actions require review. OAuth credentials come from authorized secret store or human; never put secrets in scripts, logs or screenshots. Pause capture on sensitive surfaces, validate origin and approved consent scopes, stop on CAPTCHA/2FA for human action. Cancel abandoned auth by closing only the identified popup; do not kill unrelated windows. Restore faults and configuration in finally/cleanup, capture state before repair, never delete evidence.

## Evidence and reproducibility
Record run ID, commit/build, OS/browser, profile, fixture manifest, initial config, seed, PRNG version, actual ordered actions, monotonic timestamps, recognized target and bounds, focus/window ID, actual dispatched input, fault events, operation IDs, observations and final results. Seed alone does not guarantee replay: preserve actual trace and replay with equivalent initial state and relative timing; record divergence. Screenshot before/after each semantic step and at burst boundaries; sample bursts or record screen video where safe. Redact secrets. Archive under Google Drive QA/version/commit/run/CHIMP-OUT/session; local-first, independently uploaded, hashed manifest. Evidence failure prevents PASS.

## Invariants and verdicts
Baseline and final normal native save plus screenshot capture are mandatory. Reconcile accepted operations with provider objects, correct destination, filename and bytes; exactly one history entry/counter increment per verified accepted save; legitimate distinct saves may create distinct records. Rejected/cancelled operations must not claim success. In-flight outcomes may settle after disruption; evaluate after bounded documented settling window and log intermediate states. No stale connection state, corrupted settings, cross-account leakage, inaccessible controls or unrecoverable UI. Compare memory/CPU/handles against matched baseline and repeated cycles, rather than treating any transient peak as a leak. Provisional performance thresholds must be calibrated and recorded before release qualification.
PASS = all mandatory assertions backed by evidence; FAIL = observed mismatch; BLOCKED = missing capability/auth/environment; NOT_RUN = skipped or budget exhausted. Record all attempts; do not hide failures by retrying. Promote reproducible failures into deterministic regressions with minimal replay trace.

## Explicit mandate: be a total menace
The point is to deliberately perform the processes most likely to crash an extension or expose race conditions and resource exhaustion. Do not merely navigate politely or wait for every operation to finish. Suddenly expand multiple History cards in rapid succession while their thumbnails and previews are still loading; scroll violently up and down, collapse and reopen cards, click different images before earlier previews resolve, switch tabs, and repeat. Combine bursts with login cancellation, destination changes, shortcut spam and UI reloads. Target overlapping work, stale callbacks, concurrent rendering, pagination, memory pressure and cancellation boundaries. Escalate within the isolated QA environment and configured safety/resource budgets; capture the first failure before recovery. The objective is to be a total menace to ReDown, then prove it can still recover and perform a verified normal save. A crash, freeze or persistent broken state is a failure, not a successful chaos test outcome for the product.
