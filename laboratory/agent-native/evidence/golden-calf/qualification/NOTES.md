# Golden Calf campaign evidence

These files are a sanitized export from a disposable test environment. Start with [physical timings](physical.md), [final discovery](dist-external.md), [regression counts](regression.txt) and [campaign records](campaigns.json). A redacted event stream is named after its run label. Match the operation digest to its attempt. Each views file records the observed viewport, scan counts, scroll deltas and hashes of saved diagnostics. Actual screenshots, accounts, raw identifiers, browser profiles and PRIVATE ZIPs stay outside Git. The sanitized bundle cannot be used as an original recorder import or as a substitute for inspecting a provider.

## Provenance and interpretation

- Debian 13, Xorg dummy display with xfwm4, XTest, AT-SPI2 and a dedicated Chrome 159.0.8154.107 profile. Python 3.12, [installed dependencies](installed.txt), two CPU quota and 8 GiB memory limit. Desktop actions used a real browser, X11 input, native menus or Alt+Q and installed Mini. Browser scrolling and diagnostic screenshots used browser APIs. Stress tests used controlled signals.
- The legacy baseline came from c63dced8 and retains the owner's five repairs. Kit d5bacc64 is the final original-extension distribution. Legacy1 and legacy2 are development runs. An early Tk All planning issue was fixed before retesting the packaged launcher. Runs with no kitSource are checkout or development observations. The inaccessible first lab and early accessibility failures remain in the records.
- Research runs with receipt eb3be935 precede the quota fix. Use f6baf536 for the final extension. Fixed and fix-prefixed campaigns used kit source b681fd07. Only the generated knowledge.json index and kit metadata changed for source 6c55cfef. Delivered, unloaded, manual-run, stop-run and dist-external used a clean extraction from the independent remote fetch of that final package.
- 71 report records span development, deliberate failures and final tests. 107 verified Local operations across these runs had distinct IDs, matching recorder proof and independent output checks. This aggregate includes repeats and is not a pass rate. Private bundles present at export were CRC checked. Diagnostic file counts, PNG dimensions and SHA-256 were checked against the view ledger. Exported session sequences and counts were checked against their metadata. No verified outcome was inferred from a receipt alone.
- Legacy report capacity blocked before input in full. Archive shows the verified receipt and later matched operation. Checks.json records the active-session conflict and an actual archive path failure. A file occupied the archive directory path. The original session survived. Defaults were overridden and reset. In the early 041305-b1bcdfb2 run the browser closed and restoration was pending. After an identity check the interrupted test session was ended manually. Its incomplete state remained visible. Read-only reconciliation of 042848-d7e37149 returned 62 events and no unresolved IDs. No new gesture was sent.
- The final automatic right-click repeats used the same public image as baseline, sequential, count 1 and menu settle 500ms. Wall times inside the campaign were 7.579 and 7.206 seconds versus baseline 9.254 seconds. Under concurrent stress the fixture took up to 20.868 seconds. Different load, caching and page timing prevent a universal speed claim. Lowload.jsonl samples the launcher process tree including Playwright every 250 ms. Whole process wall time was 8.054 and 7.570 seconds. Child CPU was 4.229 and 3.760 seconds by differences of cumulative totals. Tree RSS peaked around 243 MiB. Browser CPU deltas were 3.88 and 3.44 seconds. Browser RSS is summed and includes shared pages. Baseline process resource sampling was unavailable.
- After desktop restart the accessibility bus pointed to the previous display. The first trial correctly stopped with CHROME_ACCESSIBILITY_UNAVAILABLE and zero attempts. Recreating the user bus on the active display restored the path. F9 and F8 were exercised using scripted X11 key input after checking foreground PID, document focus, image position and hover. The instrument performed its usual native checks. Cancellation was also exercised via the stop flag after the first of three real slots. Tk tests cover controls and trust interlocks. Human interaction on the owner's machine remains to be checked.
- Regression commands were Python unittest discovery in campaign13 and Node test discovery over campaign11, campaign12 and campaign13 test modules with fake-indexeddb 6.2.4. The packaged Python tests reported nonfatal ResourceWarnings for unclosed readers and X11 sockets. The source knowledge check passed in the complete checkout. Node is a developer test dependency only.

## Performance

[Final Chrome samples](scale-verified.jsonl) used the packaged recorder and real IndexedDB on an isolated loopback origin. The old measurement runs original Mini exportReport through Blob text, JSON parse, browser transfer and whole-session Python validation on the same controlled history. The candidate first synchronizes the existing history to SQLite, then appends four events and selects matching gesture and operation proof nine times at each size. This isolates live correlation from first import, file verification and provider latency. A query here is one event-range read. Encoded sizes estimate serialized content and exclude protocol overhead.

| Prior events | Old full read ms / bytes | Live median ms / bytes | Python median CPU ms | Incremental import ms | SQLite bytes | Browser CPU s during growth and import | Browser RSS MiB before / after |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1,000 | 485 / 427,936 | 12.68 / 1,921 | 2.03 | 391 | 499,712 | 0.3 | 873 / 889 |
| 20,000 | 13,210 / 8,587,596 | 26.92 / 1,929 | 3.13 | 5,290 | 9,519,104 | 4.3 | 902 / 970 |
| 100,000 | not run | 39.26 / 1,941 | 2.48 | 98,009 | 47,636,480 | 26.7 | 1,014 / 1,031 |
| 500,000 | not run | 13.57 / 1,941 | 2.61 | 176,315 | 238,391,296 | 109.4 | 1,031 / 1,269 |

The 500k trial reached 3,943 cumulative range queries, about 275 MB estimated origin usage, and 500,038 records at reopen. Streaming to a counting sink took 37.15 seconds for 215,353,032 characters with largest chunk 56,962. This measures encoding and iteration. Independent export to disk and ZIP readback are below. Browser RSS grew and fluctuated. These samples do not separate GC, page cache or Playwright helper memory. The full-read baseline raised Python's process high water mark to roughly 373 MiB by 20k. Prior exploratory results in scale.jsonl and scale-final.jsonl used earlier builds. Use scale-verified.jsonl for the final result.

[Isolated Python trials](pure.jsonl) used one fresh process per size, 21 four-row updates, synthetic rows, disk-backed indexing and a real JSONL export, ZIP creation and CRC readback. The measured live cost did not grow linearly with retained history. Full import and export still scale with event volume.

| Events | Live median ms | Median CPU ms | Peak live KiB | Export + ZIP ms |
|---:|---:|---:|---:|---:|
| 1,000 | 2.234 | 0.446 | 25,896 | 29 |
| 20,000 | 1.917 | 0.597 | 25,120 | 394 |
| 100,000 | 8.209 | 1.878 | 25,100 | 2,611 |
| 500,000 | 2.623 | 0.610 | 25,068 | 15,785 |

To repeat, point PYTHONPATH at the extracted kit's campaign13 directory and run isolated.py with one event count per invocation. For scale.py serve an empty index, research recorder.mjs and provenance.mjs plus the original recorder as original.mjs on a fresh loopback origin. Supply the origin URL and a separate dedicated CDP profile. Never use a live profile for stress tests.

## Recovery and capacity

- Fixed-volume.json records 21,000 accepted heavy render messages on the installed Shelf in 41.02 seconds. These are controlled detail signals. The session completed at 21,003 rows with 24 reports retained, zero gaps and no cleanup. Fixed-before, fixed-rollback and fixed-after show identical config and catalog digests and 74 operations across 0.1.18 → 0.1.17 → 0.1.18 at the same path. The paged reader found 5,001 detail rows after sequence 16,000 each time. After restarting a copy of the disposable profile, all 33 reports were streamed and sequence checked, then all 35 after manual trials. See reopen-33.json and reopen.json. One legacy report remained explicitly incomplete.
- The fresh-origin quota test imposed 200,000 bytes before opening IndexedDB. Quota.jsonl reproduces a false Completed state after recovery with failure still set. Quota-after.jsonl shows the fix. Of 500 queue signals, 128 persisted. Retrying the gap write after quota relief preserved 372 losses and an Incomplete/Error terminal state. An override applied after opening the database did not force a write failure. That separate experiment at the end of settled.jsonl is inconclusive for quota.
- The first three rows of settled.jsonl exercise real elapsed time. With a 120 s timeout, 300 pending IDs survived 16 s then completed. Unlimited survived a page reload and resumed with 300 pending IDs. Restart correctly created one evidence gap and an incomplete report after settlement. A 0.4 s timeout preserved all 300 unresolved IDs even after late terminal signals. This tests the recorder with synthetic operations, not provider delivery. Run settlement.py and quota.py separately with CHROME set to a disposable browser executable and MODULE_DIR set to a folder containing only public recorder modules and an empty index. Both create temporary local browser contexts.
- The in-flight event buffer is 16,384 rows and durable batches are 128. Tests include 5,500-row bursts with drain and deliberate overload. Exhaustion is a gap. Outstanding operation metadata and queued work still have real memory and throughput costs. No storage amount or absolute latency is guaranteed.

## Discovery and real screenshots

[Final extracted kit](dist-external.md) visited 17 URLs with two requested steps, vision always, zero navigation retries, 12 s readiness and unlimited total diagnostics. Six sites were unreachable through this environment's proxy. The remaining sites produced 22 private diagnostics in 21.673 seconds total including failures. Dist-before-discovery and dist-after-discovery are identical, with 35 reports, unchanged config, 100 retained History entries and zero dispatched attempts in the run. History count alone is insufficient because the list can fill. The separate attempt ledger and unchanged recorder catalog agree.

For fix-default18 and fix-real18 the order was Go Gopher, PyPI, RubyGems, NuGet, Maven Central, Go documentation, text, images, short, nested and feed. The default cap limited diagnostics to 18 while discovery continued. Four cloud/Local cycles plus two more slots produced Local slots 4, 8, 12 and 16. Slot 8 stopped at FOCUS_UNKNOWN before input. No cloud destination was connected in the dedicated extension. Chat service permissions do not provide extension OAuth, native menu or route verification.

Fixed-local18 used text, short, images, nested, feed, Go Gopher, PyPI, Go docs and RubyGems, two slots per site, one requested scroll and Local only. All 18 were verified in 65.603 seconds with 36 range reads and 317,346 encoded event bytes. The short page had no meaningful displacement. Matching screenshots of unchanged content do not prove separate viewports. The overlay and feed fixtures use public Go images and therefore depend on that network access.

Run the fixture server from this folder with the following command.

~~~sh
python -m http.server 18431 --bind 127.0.0.1 --directory fixtures
~~~

From the extracted kit run any of these examples. Only the last command issues actual saves.

~~~sh
sh launch.sh run --discover-only --url https://go.dev/blog/gopher --url https://pypi.org/ --scroll-count 2 --vision always --max-screenshots unlimited
sh launch.sh run --discover-only --url http://127.0.0.1:18431/text.html --scroll-count 3 --scroll-pixels 240 --screenshots-per-site 0 --scroll-settle 0.5
sh launch.sh run --discover-only --url http://127.0.0.1:18431/images.html --url http://127.0.0.1:18431/feed.html --screenshots-per-site 4 --max-screenshots 5 --scroll-distance 0.5 --max-scans 4 --no-progress-limit 2 --scroll-count unlimited
sh launch.sh run --discover-and-save-screenshots --url http://127.0.0.1:18431/text.html --url http://127.0.0.1:18431/images.html --screenshot-providers local --screenshot-target prefer-image --scroll-count 1 --max-screenshots unlimited --diagnostic-screenshots-per-site 1
~~~

Fix-zero verifies two diagnostics with zero save slots. Fix-budget requested three captures, permitted no scroll steps and reported two missing captures. Fix-r-image required an eligible image and blocked both text-only slots. Fix-r-prefer used the viewport branch on text and image branch on images. The two diagnostics were counted separately.
