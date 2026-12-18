# Complete CLI reference

[ReDown research manual](README.md) · [Building campaigns](03-CAMPAIGN-BUILDING.md)

Use `python research.py COMMAND` from campaign13. Uppercase words below denote values to replace, square brackets optional arguments and an ellipsis repetition. Omitted switches are off, optional paths and selectors unset unless a default is shown. Use full spellings, lower-case choices and quoted paths with spaces. `--count=2` works for ordinary valued flags. Separate structural switches with spaces.

## Find the parser first

`campaigns` always uses the image planner. `run` uses it if any of these tokens occurs (also recognized before an equals sign).

`--all`, `--bottom-page`, `--continuation`, `--continuous`, `--distance`, `--drive`, `--dropbox`, `--exhaustive`, `--export`, `--global`, `--google`, `--google-drive`, `--local`, `--max-attempts`, `--max-delay`, `--max-source-failures`, `--min-delay`, `--next`, `--onedrive`, `--right-click`, `--screenshot`, `--scroll-delay`, `--scroll-distance`, `--total-seconds`, `--url`, `--viewport-after`, `--viewport-route`, `--viewport-screenshots`

Otherwise `run` uses the journey planner. In particular `--provider`, `--action`, `--route`, `--preview`, `--count` and `--seed` alone keep the journey planner. `plan` never selects image mode. The image parser has no help switch. `-h` and `--help` print usage at the top level and for ordinary argparse commands, including the journey version of `run`. `help` returns a JSON overview. These help screens omit the full image grammar.

## Image commands

| Command | Result |
|---|---|
| `campaigns list` | Return preset IDs mapped to site and provider. |
| `campaigns run ID [OPTIONS]` | ID is C01 through C09 or lower-case `all`. A numbered preset fixes URL and provider and rejects explicit URL, provider selectors, global and next. A matching route is allowed. |
| `run OPTIONS` | Build the image groups below when a trigger is present. Executes unless previewed. |
| `campaigns export latest` | Check the last indexed image report and return existing artifact paths and totals. No file argument or reconstruction. |

| Default URL in order | Google | Dropbox | OneDrive |
|---|---|---|---|
| `https://redown-research-lab.pages.dev/` | C01 | C02 | C03 |
| `https://commons.wikimedia.org/wiki/Commons:Featured_pictures` | C04 | C05 | C06 |
| `https://unsplash.com/` | C07 | C08 | C09 |

`campaigns run all` prepends `--all` unless `--provider` occurs. Adding a provider switch can therefore expand the selection. For custom groups prefer `run`.

| Image option | Accepted input, default and effect |
|---|---|
| `--preview` | Return public plan without desktop actions. Applies to the invocation. |
| `--export` | Accepted marker. Every executed image run already attempts export. |
| `--global` / `--next` | Leading defaults block, then a separator before each group. Without global, next starts an independent group. Up to 257 blocks including defaults. |
| `--url URL` | Repeatable HTTP or HTTPS with host, valid nonzero port if specified, no embedded login, whitespace or backslash. Defaults to the three URLs above. Identical strings collapse per group. |
| `--google`, `--drive`, `--google-drive` | Equivalent Google Drive switches. |
| `--dropbox`, `--onedrive`, `--local`, `--all` | Select named destinations. All means the three clouds (default). Add Local explicitly. |
| `--provider NAME` | Alternative single selector, `google dropbox onedrive local all`. |
| `--right-click`, `--screenshot` | Native image and visible screenshot respectively. Both by default except viewport modes. |
| `--action NAME` | Alternative single selector, `right-click screenshot all`. All means both. |
| `--route KEY` | One key below. Implies its provider. Default last ready position for that provider. |
| `--count N` | Integer 1–100 per action per lane, default 2. Standalone viewport accepts any positive integer. |
| `--max-source-failures N` | 1–100 consecutive source rejections, default 5. Successful acquisition resets the streak. |
| `--max-attempts N` | Right-click target budget per lane, 1–10000, at least count for ordinary acquisition. Default count × failure threshold. Includes targets rejected before the gesture. |
| `--format TYPE` | `all` (default), `jpeg` (includes jpg), `png` or `webp`. Filters by source URL extension, no conversion. |
| `--sequential` | Keep discovery order within batches instead of seeded shuffling. |
| `--seed N` | Integer 0–4294967295, default 13. Separate discovery and pacing generators. |
| `--min-delay TIME`, `--max-delay TIME` | Both absent by default. After inheritance both required together, finite ≥0, minimum ≤ maximum, no one-day cap. |
| `--navigation MODE` | `automatic` (default) or `manual` for F9 image selection. |
| `--scroll-distance PX` | Positive integer CSS pixels. Discovery defaults to about 72% of window height, photography to one viewport. |
| `--scroll-delay TIME` | Positive post-scroll wait. Default larger of 250ms and UI settle. |
| `--continuation MODE` | `none` (default), `load-more`, `next-page` or `auto` (try those two in order). Heuristic discovery controls. |
| `--continuous` | Invocation-wide page reuse for consecutive prepared lanes with identical URL. |
| `--exhaustive` | Invocation-wide candidate tracking and deferred discovery. Limits still apply. |
| `--viewport-screenshots` | Only capture successive views. Cannot combine with image actions or after mode. |
| `--viewport-after` | Photograph after acquisition in each lane. Default acquisition becomes right-click. |
| `--viewport-route KEY` | Alternate capture route. Standalone also replaces provider selection. |
| `--distance PX` | Positive integer coverage target measured from top. |
| `--bottom-page` | Continue toward bottom. Distance and count still stop earlier. Last three controls require a viewport mode. |
| `--max-seconds TIME` | Positive per-group budget shared across lanes, default unlimited. |
| `--total-seconds TIME` | Positive whole invocation budget including startup, default unlimited, specify once. |

## Route keys for both planners

| Provider | Root | Managed folder |
|---|---|---|
| local | `general` → Downloads | `redown` → Downloads/ReDown |
| google | `general-cloud` → My Drive | `redown-folder` → My Drive/redown |
| dropbox | `dropbox-root` → home | `dropbox-folder` → /redown |
| onedrive | `onedrive-root` → root | `onedrive-folder` → /redown |

## Timing and retries

Image times accept finite bare seconds or decimal numbers with `s` or `ms`, such as `0.25s` or `250ms`. Use a leading digit with suffixes. Maximum 86400 seconds except the pacing pair. Zero is allowed only where indicated and for the pair. Journey delay, timeout and active budget accept the same units without that day cap. For the other journey timing rows use explicit units, with bare 0 also accepted on zero-enabled rows. Journey timing policy resolves flags before replay, setup and built-ins. Images use their own defaults.

| Flag | Image / journey default | Use |
|---|---|---|
| `--delay TIME` | 0 / 10s | Group startup or desktop handoff, zero allowed. |
| `--timeout TIME` | 10s / 10s | First image endpoint attachment or journey handoff. |
| `--max-retries N` | 2 / 2 | Image navigation retries 0–20. Journey confirmed failed settings changes, integer ≥0. |
| `--retry TIME` | 10s / 10s | Backoff between retries. Zero only in image mode. |
| `--readiness-timeout TIME` | 120s | Navigation attempt or manual pick, journey readiness. |
| `--menu-settle TIME` | 2s | Initial menu settling, zero allowed. |
| `--menu-timeout TIME` | 5s | Find stable native menu. |
| `--submenu-settle TIME` | 1s | Nested menu settling, zero allowed. |
| `--shelf-timeout TIME` | 4s | Shelf access. Individual image bridge calls also have a separate 15s watchdog. |
| `--view-timeout TIME` | 12s | Page controls and views. |
| `--settings-settle TIME` | 400ms | Wait after setting changes, zero allowed. |
| `--screenshot-settle TIME` | 500ms | Stabilize before capture, zero allowed. |
| `--history-timeout TIME` | 150s / 15s | Observe settlement in History. |
| `--output-timeout TIME` | 30s / 3s | Wait for file visibility. |
| `--poll-interval TIME` | 160ms | Observation interval. |
| `--action-delay TIME` | 0s | Fixed desktop action delay, zero allowed. Pacing pair overrides it. |
| `--ui-settle TIME` | 200ms | UI stabilization, zero allowed. |

## Journey commands

`plan [OPTIONS]` prints a plan. `run [OPTIONS]` executes the selected workload. `acquire [OPTIONS]` selects sequential A14, `daily [OPTIONS]` the daily subset and `recover [OPTIONS]` one restoration pass. For photo-v2 all five accept the following options plus the timing table. `--preview` returns a plan before execution. For trusted scripts and legacy fixtures use `plan`. Avoid unrelated workload flags on recovery.

| Option | Behavior |
|---|---|
| `--all-legacy` on run, `--all` on the others | Full registry on plan or run. Acquire forces A14, daily rejects all and recover forces RESTORE. Plain all on run selects images. |
| `--profile NAME` | `rotation` default on photo-v2, `rounded`, `standard`, `smoke`, `all` or `stress`. |
| `--journey ID` | Repeat distinct J00–J41 or SWEEP in desired order. |
| `--tag TIER` | `physical`, `controlled` or quoted `"separate qualification"`. |
| `--custom FILE` | Trusted Python script, plan or run with a legacy site. |
| `--replay PLAN` | Recorded plan JSON, compatible build, release and steps required. |
| `--remaining REPORT` | Report JSON, unattempted NOT_RUN cases, after restoration. |
| `--trust HASH` | Exact load digest of script and contract, required for custom execution. |
| `--provider NAME` | `all` default includes Local, or `local google dropbox onedrive`. |
| `--action TYPE` | `all` default, `right-click` (both representations), `original thumbnail screenshot`. |
| `--route KEY` | Repeat different keys to narrow destinations. Default follows workload and settings. |
| `--kind TYPE` | `all` default, `original thumbnail screenshot`. Intersects filters. Without journey/profile can select A14. |
| `--format TYPE` | Fixture format `all` default, `jpeg png webp`. |
| `--sequential` | Forces A14 even with a profile. |
| `--clean` | Disable vision overlay for fixture screenshots. |
| `--count N` | Positive integer images per applicable journey, default 5. |
| `--campaigns N` | Positive integer passes. Default one unless timed, then repeat subject to time. |
| `--max-seconds TIME` | Positive active budget. Implicit 7200s only for new rotation without count, passes or time. |
| `--daily` | Request daily profile. Avoid conflicting selectors. |
| `--navigation MODE` | `automatic` default, `manual` for operator handoff. |
| `--connection-mode MODE` | `already-connected` default or `fresh-connection`. Describes test state, never signs in for you. |
| `--website ID` | Override selected registry entry for one run. Initially `photo-v2`. |
| `--seed N` | Integer default 13, recorded seed wins on replay. No image pacing here. |
| `--no-minimize` | Request launcher remain visible. Default minimize. |
| `--reserve-mib N` | Integer ≥0, default 192 MiB RAM and free disk reserve. |
| `--disk-mib N`, `--max-files N`, `--requests N` | Optional positive integer budgets for disk MiB, file count and lab site or witness requests. Browser and provider traffic is separate. Estimates do not guarantee capacity. |
| `--downloads PATH` | Override configuration or system download path for observation. Does not change Chrome preferences. |
| `--drive-witness` / `--retrospective` | Separate interactive read-only Google grant or History review (default), mutually exclusive. |
| `--review RUN` | Interrupted run ID matching restore marker for recovery. |
| `--resolved` | Recover only. Acknowledge independently reconciled pending writes. |
| `--qualification` | Compatibility marker. Operator controls journey recording. |
| `--cap N` | Ignored legacy integer. |
| `--match-start`, `--approve-volume`, `--approve-stress`, `--smoke PATH` | Parsed compatibility inputs, no operational effect in photo-v2 planning. Smoke path repeatable. Select smoke via profile. |

The first seven selector rows are mutually exclusive. Daily rejects explicit all, journey, profile, tag, sequential and recorded plans. Filters other than All conflict with custom, replay, remaining, legacy sites and recovery. Replay and remaining reject kind, route, format, sequential and count overrides. Legacy `canonical`, `local` and imported fixtures use plan/run with standard default. Avoid photo controls there, including retry, readiness timeout, route, count, kind, daily, match-start and max retries.

## Utilities and positional arguments

| Command | Inputs and result |
|---|---|
| `gui` | Open Tk. No nested launcher. |
| `preflight` / `status` | Check environment or read current journey state. |
| `inspect [--delay TIME] [--timeout TIME]` | Focused desktop check, each default 10s, delay ≥0, timeout positive. |
| `pause` / `resume` / `stop` | Request control of active journey. Stop takes priority. For images use F8 or GUI Stop. |
| `clear` | Clear GUI console. CLI returns an empty object. |
| `list-journeys` | Registry including requirements and expected results. |
| `controlled` | Run separate controlled checks and return their folder and result. |
| `lookup TERM` | Case-insensitive index search, 1–100 characters. |
| `pin` | Fetch and verify selected photo inventory and return release digest and count. |
| `setup PATH` | Save installation JSON with existing absolute downloads directory. See chapter 7. |
| `witness` | Prompt privately and test configured Drive visibility. |
| `load PATH` | Inspect script and adjacent .journey.json contract and return digest. |
| `calibrate NAME X Y W H [--delay N] [--website ID]` | Save a legacy anchor. Name 1–60 lowercase letters, digits or hyphens. Nonnegative integer screen coordinates, width 8–500 and height 8–200 pixels inside verified window. Integer delay 1–300 seconds, default 10. Site defaults to selected. |
| `reports` | List report folder and run IDs containing report.json. |
| `export [REPORT] [--out PATH] [--targeted] [--session PATH]` | Latest journey by default. Create unique JSON beside report or specify unused path. Targeted adds private provider detail. Session supplies recorder JSON. |
| `validate PATH` / `session PATH` | Validate journey report with artifacts or recorder JSON respectively. |
| `attach DIRECTORY SESSION [--drive PATH]` | Join older driver directory with recorder JSON or JSONL and optional readback JSON. Here drive takes a path. |
| `compare LEFT RIGHT` | Compare two report JSON files by case ID, plan/OS and elapsed milliseconds. |
| `reconcile REPORT INPUT` | Match a completed recorder JSON to a validated photo report. |
| `blind REPORT` / `score REPORT INPUT` | Prepare blind references or compare observations JSON against passing originals. |
| `sanitize REPORT` / `merge PATH ...` | Create reduced summary or aggregate one or more sanitized files by machine, day and journey. |

### Website registry

`website list` returns entries and selection. `website show ID` and `website validate ID` resolve an entry offline. `website add NAME URL` creates and selects a photo mirror. `website edit ID NAME URL` updates and selects a custom entry. `website select ID` persists selection. `website remove ID confirm` removes a custom entry, falling back to photo-v2 if selected. `website import FILE` registers a pinned legacy JSON contract. Built-ins are `photo-v2`, `canonical` and `local`. Use returned `site.` IDs for custom entries.

Use a unique HTTPS base, lowercase public-style DNS name, plain path, no credentials, port, query, fragment or traversal, maximum 1024 characters. Names must be printable, nonblank and at most 70 characters. Import requires schemaVersion 1, name, url, anchor (lowercase alphanumeric or hyphen), revision, artifacts (up to eight HTML/JS/JSON filenames including index.html with lowercase SHA-256), bindings, capabilities, fragments, inventory, checksum and search. Use the supplied site-template.json as a structure guide. Verify deployment separately before execution.

### Profile and journey directory

Rotation starts SWEEP, J07, J03, J04, J05, J06, J08 then remaining IDs. A provider or action filter turns rotation into FOCUS. Rounded uses ROUND with a varying mix. Daily starts J00 J36 J38 J28 J07 J03, adds J04 for Google routes and drops J03 for explicit nonlocal-only routes. An entry in the registry can still have `NO_PHYSICAL_HANDLER`. Check prerequisites in preview.

- `standard` includes J00, J02, J03, J04, J05, J06, J07, J08, J09, J10, J15, J24, J28, J33, J36, J38, J40, J41
- `smoke` includes J00, J03, J33, J38
- `all` includes J00, J01, J02, J03, J04, J05, J06, J07, J08, J09, J10, J11, J12, J13, J14, J15, J16, J17, J18, J19, J20, J21, J22, J23, J24, J25, J26, J27, J28, J29, J30, J31, J32, J33, J34, J35, J36, J37, J38, J39, J40, J41
- `stress` includes J00, J09, J10, J14, J17, J18, J19

| ID | Journey | Tier |
|---|---|---|
| J00 | Build, window and shortcut preflight | physical |
| J01 | Fresh Connect and authorized readiness | separate qualification |
| J02 | Shelf persistence and restart | physical |
| J03 | Local screenshot and physical file proof | physical |
| J04 | Drive screenshot and parent evidence | physical |
| J05 | Four-way single capture | physical |
| J06 | All destinations off | physical |
| J07 | Native menu and exact source bytes | physical |
| J08 | Interleaved menu and capture | physical |
| J09 | Measured shortcut bursts | physical |
| J10 | Delayed appearance and quiet controls | physical |
| J11 | Manifest apply, pause, export and undo | controlled |
| J12 | Transport and folder recovery | controlled |
| J13 | Volatile interruption recovery | controlled |
| J14 | Sustained bounded batches | physical |
| J15 | Notification and History settlement | physical |
| J16 | Concurrency migration and reset | controlled |
| J17 | Capture window matrix | controlled |
| J18 | Native rate windows | controlled |
| J19 | Mixed lane contention | controlled |
| J20 | Session controls and exports | separate qualification |
| J21 | Expiry across restart | controlled |
| J22 | History rollover and pressure | controlled |
| J23 | API redaction | controlled |
| J24 | Independent timestamp reconstruction | physical |
| J25 | Provider-neutral session | controlled |
| J26 | Overlapping native IDs | controlled |
| J27 | Adapter onboarding | controlled |
| J28 | Settings shortcut navigation | physical |
| J29 | Mode reconstruction | controlled |
| J30 | Recorder overhead | controlled |
| J31 | Settlement and export isolation | controlled |
| J32 | Package bootstrap | physical |
| J33 | Already Connected startup | physical |
| J34 | Terminal auth recovery | separate qualification |
| J35 | Non-auth circuit breaker | controlled |
| J36 | Existing window handoff | physical |
| J37 | CLI, GUI and console parity | controlled |
| J38 | Manual and automatic site verification | physical |
| J39 | Trusted SDK | controlled |
| J40 | Manual recording ownership | physical |
| J41 | Website registry | physical |

## Companion tools in campaign13

These scripts have their own arguments. They are separate from the 35 research.py commands. The browser and launcher options in chapter 1 belong to Chrome, the shell and Python.

- `python drive.py recording.json readback.json --root ROOT_ID --folder FOLDER_ID` is a parser-checked template. Replace both distinct parent IDs and supply an unused output path. The interactive prompt requests a separate read-only verifier grant. This older helper searches Drive metadata for up to 128 marked Google outputs from a validated session. Check gaps, exact parents, sizes and available checksums. Supply the result to attach. No live grant was tested.
- `python fixtures.py` serves verified legacy fixtures at http://127.0.0.1:8765/ only with a matching site directory beside the script. That prepared tree is absent from the source checkout. Its optional `--pin PATH` is a maintainer operation that checks the upstream Git revision and dist assets and replaces site-pin.json. Both scripts accept `-h` and `--help`.
- `python knowledge.py J03` prints index matches as JSON lines. The exact terms `--check` and `--write` instead check the index and evidence or regenerate knowledge.json. These maintenance operations are unnecessary for ordinary lookup. Use `research.py lookup` to stay in the console.
- Developer-only `render14.py DIST` accepts a built fixture directory and standard help switches for a synthetic rendering control. Distribution builders, pin generation and test runners are outside the customer dispatcher.

Controlled checks require Node.js and the project's test dependencies including fake-indexeddb. They run the generator, worker matrix and test scripts. A controlled pass cannot establish a physical save.

## Legacy site preparation

Use the exact pinned canonical deployment or matching loopback fixtures. For local fixtures the approved upstream revision is `3c52f80d574a8da8c6b1cb2818f492a4bad91206`. Place its complete matching built output in the site directory, start the fixture server in a separate terminal and keep it running. Open the selected address in the prepared Chrome window. Remote artifact checks require public resolution, no redirects and matching bytes.

Before calibration choose a small unique, nonprivate patch inside the target window. Measure its top-left screen coordinates and size. Use the calibration template in chapter 4 with the site's anchor name, then focus Chrome before the delay expires. Verify the unique result. Anchors are saved under the lab's anchors directory as NAME.png. Existing names cannot be overwritten. Preserve previous anchors and match display scaling. A custom assert_site requires a verified address and the corresponding site anchor. Other actions can require additional controls. If requested during legacy consent, complete it manually, return to the same tab and Resume within 120 seconds.
