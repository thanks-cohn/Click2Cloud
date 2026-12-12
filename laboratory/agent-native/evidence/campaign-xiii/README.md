# Campaign XIII · 0.1.10 qualification record

**Partial candidate, 2026-12-12. No installed extension journey passed. Keep 0.1.9 available.** Controlled tests and a Linux site-only input check succeeded. The managed installation failed. No owner profile, grants, files, provider state or website repository were changed. The run named owner-attempt tests the default mode in the lab. It never attached to an owner's browser.

[Regression kit](redown-mini-0.1.10-regression-kit.zip) · [Extension only](redown-mini-0.1.10-unpacked.zip) · [SHA-256](SHA256SUMS) · [Setup and commands](../../campaign13/README.md) · [42-case trace matrix](../../campaign13/coverage.tsv) · [Knowledge ledger](../../campaign13/KNOWLEDGE.md) · [Audit data](audit.json)

## Identity and reproduction

The [work order](../../../CODEX_CAMPAIGN_XIII_PHYSICAL_TELEMETRY.md) at 49aef7758fee4a91ed5daefd1ac5d5a1565e61ec governs. Donor 4ee8886e8b7813e68b52ee56145395eeb678c85c differed only by the order. The prior archive rebuilt to its historical SHA. The [build receipt](build-receipt.json) records a clean tree at 7efdc5a84d0399bf728c07aff9518b07391deabf. ID ajppphdiamdobknpamcheohmdbdbeoal, public OAuth registration, drive.file scope, permissions and the two capture bindings are preserved. The extra Settings command is browser scoped. Never load two builds of this identity together. [Changed paths](source-delta.tsv) span the order through the build. Archives and supplemental evidence followed in 0f2cf22a36790de054da255745df572907a26da5. A new shallow clone of that branch reproduced both archive hashes and audit.json. No force push.

From the extracted root use `sh launch.sh` on Linux X11 or `launch.cmd` on Windows. See the runbook above for the initial Chrome install, isolated Downloads directory, crop names, setup and platform requirements. Use an authorized dedicated profile. Initial pip installation needs a network connection. Choose Already Connected and keep the existing recording, concurrency and routes. Confirm the lab tab in the intended window during the delay. Review the plan first. Only run J03 below when the prepared routes are Local. A replay may create new outputs. Inspect private/reports/RUN/report.json and preserve original evidence. No automatic cleanup.

```sh
sh launch.sh preflight && sh launch.sh plan --all
sh launch.sh run --journey J03 --delay 30
sh launch.sh run --all
sh launch.sh controlled
```

```cmd
call launch.cmd preflight && call launch.cmd plan --all
call launch.cmd run --journey J03 --delay 30
call launch.cmd run --all
call launch.cmd controlled
```

Use Node 22+ for controlled. These commands are separate pilot choices. Reserve qualification mode and stress for disposable test setups. Do not use them to change the owner's existing environment. Wayland is unsupported. Windows has launcher and focus code only, with no execution evidence.

## Evidence boundaries

| Check | Result | Limits |
|---|---|---|
| [Original Node suite](base.log) and [candidate suite](tests.log) | 109/109 and 122/122 | Controlled. Counts overlap. No final suite failures. |
| [Python and Tk](python.log) | 7/7 plus GUI smoke | Selection, trust, defaults and blocked run. No successful owner handoff. |
| [Generated](generated.json) and [worker](fanout.json) | 1,744/1,744 plus 16/16 masks | 96 screenshot and 48 menu projections, 1,600 fixed window checks. Worker uses simulated transport and signature bytes. |
| [Shelf](shelf.json) and [session UI](ui.json) | Four viewports, two manifest journeys, four exports | Chromium 155 DOM with controlled APIs. IndexedDB exercised in browser. |
| [Clean kit](extracted-tests.log) | Linux extraction with spaces, venv bootstrap, pip check, 49/49 packaged Node subset, Python and Tk reruns | 1,257 hashed members, all 22 unpacked members identical. No new tests counted for reruns. |
| [Site controls](site-control/) | Xvfb, IceWM, isolated Chromium and OS input. Search AUD-001, Down, Enter, verify preview, scroll, Escape | [Opened](site-control/search.png) and [dismissed](site-control/preview.png). Local site only. No extension or save. |
| [Installed browser](installed.json) | FAIL at Shelf, ERR_BLOCKED_BY_CLIENT, no observed worker | Managed Chromium blocks installation, including donor. No policy override. |
| Live data | BLOCKED | No installed Local bytes or Chrome OAuth, Google upload, independent parent, hash or duplicate proof. Connector authorization does not establish extension authorization. |

The physical plans selected all 42 identifiers. The setup gate stopped them before any extension gestures. These counts describe distinct attempts and must never be summed as separate coverage.

| Attempt | Blocked | Not run | Detail |
|---|---:|---:|---|
| [Already Connected](owner-attempt/report.json) | 39 | 3 | J01 fresh opt-in, J14 stress, J20 owner recording preserved |
| [Fresh qualification](qualification/report.json) | 40 | 2 | J14 stress and J33 existing |
| [Fresh with stress](stress-attempt/report.json) | 41 | 1 | J33 existing |
| [Replay](replay/report.json) | 39 | 3 | Same statuses as Already Connected. Profile changes from all to selected, so sameEnvironment is false and the pure generator is not repeated. |

The stress attempt includes 21 installation blocks, 19 separate controlled obligations and J24 awaiting offline attachment. [Comparison](replay/comparison.json) checks status and configuration. [Outside-window attachment](outside-window.json) found zero candidates for next.json against the earlier-mode run, as expected from disjoint times. No causal match. The [synthetic example](example-synthetic/) is a formatting fixture, excluded from acceptance.

## Investigations and observation limits

**J09–10.** [Quiet arms](quiet-arms.json) ran in separate controlled workers with five simultaneous command deliveries and at least 30 seconds of quiet each. In [Detailed](next.json), sequence 22 at 10:52:53.290 UTC is SAVE_QUEUE_FULL. See operations.mjs lines 317–325. Four pending screenshot admissions fill the lane before journal insertion. The three busy terminals at 55, 68 and 74 come from worker.mjs lines 105–137. One ticket protects the document through acquisition. A single capture produced two Local and two mock Google outputs. [Lightweight](quiet.json) and [refresh](refresh.json) show no late delivery. The sixth gesture alone produced four more outputs. This cannot distinguish an owner-side delayed disk write from browser, UI or cloud latency. No physical timestamp stream exists for these captures. Do not relax the guard. Repeat on changing frames with OS input, browser, filesystem and Drive observations.

**J12, J34–35.** In [adapter.json](adapter.json), event 6 is an injected About 401. Events 7–11 show one renewal and connection. The first submitted output has a matching synthetic parent and checksum at event 41. At 11:02:07.776 UTC event 67 reports a second operation's PUT 401. See google.mjs lines 91–120, 172–182 and 422–470. The current grant is invalidated at 68. operations.mjs lines 301–314 preserve uncertainty after submission at 71. Stop at 89 retains a pending output. [Settlement](settled.json) preserves the same 89 events and adds finalization 15.319 seconds later. Two operations, two PUTs, no replay. The first assertion during harness development confused raw preparation state with terminal state. Check the output state and summarized History. [Restart](restart.json) advances a simulated wall clock one hour and retains a gap and Incomplete/Error. These sessions demonstrate incomplete evidence intentionally.

**Recorder and providers.** [Audit](audit.py) matches 59 text fingerprints, 48 producer entries and 31 distinct producer/phase pairs over six controlled exports including the overlapping snapshots. All pairs appear. Multiple branches share a pair. This does not establish coverage of those branches. Read recorder.mjs lines 1–127 for bounds, mode delta, registry and field filtering, then [provider tests](../../campaign13/recorder.test.mjs) for the two mock registrations. Keep future dropbox, onedrive and cloudflare-r2 keys unique. Require provider, operation and output identity, separate tenant scope and independent authentication, pacing, acknowledgement and readback before enabling a destination. No production adapter added. See [search index](../../campaign13/knowledge.json). From the checkout run the following with the kit's Python environment and test dependency available through NODE_PATH. The witness command requires an empty output directory. It uses no network.

```sh
lab=laboratory/agent-native
python "$lab/query.py" xiii SAVE_QUEUE_FULL
python "$lab/campaign13/knowledge.py" google.verified
python "$lab/campaign13/knowledge.py" J34
python "$lab/evidence/campaign-xiii/audit.py"
node "$lab/evidence/campaign-xiii/witness.mjs" "$EMPTY_DIRECTORY"
```

The post-build audit and witness scripts live with these receipts in Git. The ZIP contains the build-time ledger, search, schemas and controlled runner. The site-control probe runs from a clean extraction on an isolated 1440×1000 test display with the pinned loopback site foreground and four exact crops under private/anchors. Use the kit Python and invoke probe.py first with search, then preview. It saves the top 650 pixels of that test screen. Never use it with private windows.

## Acceptance register and unresolved work

| Section | Implemented or tested | Remaining blocker or unknown |
|---|---|---|
| A | Independent foreground, address, anchor and input boundaries | Attested installation and manual calibration. No universal OCR, shortcut remapping, deep menus, multiple displays or automatic focus recovery. |
| B | Registry, bounded profiles, actual reports, tests in coverage.tsv | Controlled entries stay separate. Full physical manifest, interruption, restart, native media, high-rate, mixed, fault and long-duration schedules remain incomplete. |
| C | Receiver, admission, source, journal, output, API, feedback and rendering observations | Browser event loss, precise OS presentation, every API exception and every manifest or state change are not observable in current samples. |
| D | Schema checks, separate streams, hashes, checkpoints, replay and comparison | Some evidence needs offline reconstruction. No matching physical and internal capture, independent cloud receipts or historical live baseline comparison. |
| E | Historical baseline, separate repairs, build and archive verification | Installed parity unproven. Prior evidence retained. |
| F | Timestamp-first comparison, independent instruments and seeded cases | Clock jumps, same-kind overlap, sleep and concurrent profiles can defeat correlation. No exhaustive transition or pairwise matrix. |
| G | Separate fixed window settings and original capture guard | Actual Chrome quota behavior, worker reset, rapid changes in flight and sustainable input speed require live tests. |
| H | Source and diagnostic indexes plus investigation above | Unmapped dynamic decisions, cross-context causality and semantic completeness remain open. |
| I | Portable Linux kit and Windows scripts | No turnkey installed proof. No Windows run. Venv installation relies on reachable package sources. |
| J | Opt-in private sessions, lifecycle, JSON and JSONL | Crash tail, quota exhaustion, early export events after worker replacement and concurrent windows require installed testing. Export holds Blob chunks in memory. |
| K | Upstream revision 3c52f80d574a8da8c6b1cb2818f492a4bad91206, 540 local resources, [13 ordered queries](search.json) across 1,043 records | Deployed Pages denied by network tunnel, HTTP 403. Mixed illustrations and NASA records cannot support 1,000 verified photos. Full autonomous execution remains partial. |
| L | Provider-neutral envelope, registry, collision and mock tests | Operational scheduler still has Local and Google paths. Tenant fencing, adapter fairness and mixed load for future providers need implementation and proof when added. |
| M | Two modes, window-scoped Settings and constrained benchmark | Installed activation, shortcut collisions, full reconstruction and true 4 GB host measurement unavailable. |
| N | Terminal 401 propagation, single Connect guard and consent pause | Recovery depends on explicit qualification setup and visible markers. Automatic expiry detection, same-account verification and resumption with independent Local work unproven. |
| O | Lightweight Tk, delay, minimize and handoff | Successful connected owner flow unproven. Focus loss stops input. |
| P | Shared dispatcher, lock, console, SDK, replay and late attachment | Trusted Python has full user privileges. No isolation of hostile descendants. Case-specific desktop routines and generated coverage are incomplete. |
| Q | Configurable registry, validation, local and public profiles | Second live website and alternative layout unverified. No deployment changes. |
| R | Staged ledger, source and evidence checks, documented gaps | Fingerprints and samples cannot prove every guard, error, field, dynamic call, timing edge or semantic link. Conclusions are limited to recorded boundaries. |

### Collision decisions and failed checks

P6.1–2 give owner preparation and manual foreground handoff precedence over automatic recording and navigation. P6.3–5 distinguish All from Standard, serialize frontends and bind trusted scripts to reviewed bytes. P6.6–8 stop on unknown target, keep clocks and evidence separate and reserve stress or state changes for explicit runs. P6.9–10 require independent platform evidence and staged acceptance. Q adds sites while protecting the default. F keeps recorder IDs out of input scheduling. N restricts recovery. See the staged ledger for the decisions before and after testing.

[Initial pressure](pressure-before.jsonl) lost 878 Lightweight and 1,235 Detailed events. The pending telemetry cap changed from 512 to 4,096 with 5 ms batching. Save lane limits stayed in place. [Matched rerun](benchmark.jsonl) showed zero gaps for 105 serial mock Local saves per arm, History bounded at 100. P95 was 15.50 ms on donor, 13.97 off, 21.06 Lightweight and 19.18 Detailed. Single-process trials with a 3,072 MiB V8 old-space setting and fake IndexedDB cannot establish physical throughput or bound all browser memory.

Earlier controlled failures included the stale connected state after a PUT 401, asynchronous admission regression, an obsolete two-command assertion, incorrect burst and encoded frame assumptions, a malformed stream fixture and a packaging assumption about a root license. The repaired tests passed. The kit includes the test dependency's license. Two trailing spaces remain in the synthetic example summary because its generated bytes are part of the hashed archive. The managed extension install and public-site access failures remain open. The decisive next test is an authorized installed Linux profile on the pinned site, separate cloud readback and preserved raw logs, followed by independent Windows and constrained-device runs. Do not mark this build fully qualified.
