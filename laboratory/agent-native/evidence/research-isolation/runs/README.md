# Research isolation evidence

**Full acceptance NOT ESTABLISHED. Live Google Drive NOT VERIFIED.** The [release](../README.md) includes owner retest and recovery instructions. The [maintenance notes](../KNOWLEDGE.md) trace the defects and fixes.

## Interpreting the files

* Each installed save run has the kit's redacted Export Latest as python.json, an independent Heavy interval as redown.json, and the same kit run linked to that interval as joined.json. Where present, console.json is the separate CAPPED interval. All data here comes from the isolated test machine with public catalog fixtures or explicit doubles. No private owner data, account material, raw desktop trace, or image files are included. Recorder IDs and operation-derived names allow correlation. The external clock window is indicative only.
* [cases.json](cases.json) contains per-run receipts, pending counts, recorder status and operation verdicts. [disk.json](disk.json) pairs complete Local recorder outputs with independently read file sizes, SHA-256 and path checks. Each successful physical Local action also has an output witness in its joined JSON. PNG dimensions establish decode and size. Visual fidelity was not scored. Recovery rows record a separate run, without a new transfer. A zero current-run pending count need not settle a prior marker.
* [Build 223584e1](../instrument-receipt.json) identifies the development Mini. Initial physical attempts used evolving kit source. The first packaged pair used [5ff88293](https://github.com/thanks-cohn/Click2Cloud/commit/5ff88293e405e6eddfa72262529b0f83cdeb20c8). Final rows use [84744563](../manifest.json) with [Mini b718c0dc](../build-receipt.json). The hash in a kit export pins the corresponding receipt. Package identifies kit.json when installed.
* Counts below are individual actions, independent PASS actions and terminal output events. Cases and actions have different denominators. When work stopped, the untouched remainder stays in coverage. A successful process exit can export a blocked or stopped run.

| Run and export | Tier | Case | Actions | PASS | Receipts | Pending | Restoration | Recorder |
|---|---|---|---:|---:|---:|---:|---|---|
| [local-native](local-native/joined.json) | physical | BLOCKED | 0 | 0 | 0 | 0 | UNCHANGED | PARTIAL |
| [pinned](pinned/joined.json) | physical | PARTIAL | 1 | 0 | 1 | 1 | RESTORE_PENDING | PARTIAL |
| [restored](restored/joined.json) | physical | PARTIAL | 0 | 0 | 0 | 0 | RESTORE_PENDING | PARTIAL |
| [recovery](recovery/python.json) | physical | PASS | 0 | 0 | 0 | 0 | VERIFIED | UNKNOWN |
| [native](native/joined.json) | physical | PARTIAL | 3 | 3 | 3 | 0 | RESTORE_PENDING | MATCHED |
| [controlled](controlled/joined.json) | controlled | REVIEW_PENDING | 18 | 0 | 18 | 0 | VERIFIED | MATCHED |
| [recover-native](recover-native/python.json) | physical | PASS | 0 | 0 | 0 | 0 | VERIFIED | UNKNOWN |
| [screens](screens/joined.json) | physical | PASS | 2 | 2 | 2 | 0 | VERIFIED | MATCHED |
| [controlled-final](controlled-final/joined.json) | controlled | REVIEW_PENDING | 18 | 0 | 18 | 0 | VERIFIED | MATCHED |
| [native-final](native-final/joined.json) | physical | PASS | 4 | 4 | 4 | 0 | VERIFIED | MATCHED |

## Installed observations and repairs

Chrome for Testing 159.0.8154.59 ran headed on an isolated Linux X11 desktop under Xvfb and xfwm4. Setup and capture of recorder exports used Playwright. The harness selected the ordinary Tk launcher controls and invoked Start, Stop where indicated and Export Latest, supplying a new save path. The kit used accessibility and native desktop input for the actual research interactions. The test profile used its normal Chrome download path after the early filename discrepancy. Development cards were expanded for the later timed attempts. This reduces scroll overhead and leaves destination choices intact. The initial native baseline was Local ReDown only, screenshots were saved to Local ReDown. The same private history survived all attempts.

1. Managed browser discovery timed out. The first compatible Chrome launch reached a certificate error. The test profile was given the environment's existing trust anchor, with TLS verification retained. [Console and consent](console-and-consent.txt) reached the Cloudflare catalog and Google's sign-in page through Connect. Drive remained disconnected. A connector session does not give Mini a Chrome authorization. No deployment or account changes were made. Live Google originals, thumbnails, screenshots, mixed menu topology, cloud restoration and independent cloud inspection were skipped.
2. **local-native** recorded a cold Settings shortcut failure. The checked assignment was Ctrl+Shift+H. Pinning ReDown provided the fallback. This blocked run was rejoined from the retained session. **pinned** reached the nested Local menu, issued one original and received a completed download. The harness had changed the name to download.jpeg. Disk bytes matched but the path did not. No normal pass was awarded. A short timeout and long debug card exposed a scroll failure. The driver now uses measured bounds and re-reads the selected tab and controls.
3. **restored** is an attempt name. It encountered the pending operation and did not reissue it. Both attempts restored native selection but cleanup was incomplete. After reviewing the receipt, History and the renamed file, **recovery** explicitly accounted for it with reviewed resolution. This kept the original failed proof. **right-click** hit a 5.5 s wait for Minimize Console before Start and has no research pair. The subsequent harness allowed one explicit raise. A possible lost click during refresh was repaired in the final Mini.
4. **native** used the first extracted pair. The launcher Stop guard interrupted after two originals and one General thumbnail. All three were matched and independently verified. The second thumbnail was unreached. A Providers selection returned LOADING, leaving a durable native checkpoint. **recover-native** restored the original leaf with the reviewed recovery command, with no resolution override. The original stopped export is retained alongside this separate recovery. The repaired navigation uses proven tab focus and bounded reacquisition.
5. **screens** used the release pair. Two independent PNG captures went to the two Local destinations separately. Native revision stayed at 6. Choice revision advanced from 0 to 4 with the same screenshot manifest revision. Local ReDown was restored. The finalization log confirms a CAPPED visual observation after the pass.
6. **native-final** used the release pair. Both Local originals and both Local thumbnails passed. All four operations matched the separate recorder. Native revision 6 advanced to 8 and returned to just Local ReDown. Screenshot choice revision remained 4. No unsettled output or preference remains. [Read-only validation](history-and-files.txt) covers the eight installed reports and 14 recorder/console exports including controls, plus independent disk reads and image decoding of the six final outputs. No private file changed during that validation.
7. The two final physical runs used the same IMG-03077178A0 fixture on Cloudflare 2.0.1 (release digest cf918c37c0312f0fe53f27fc525073f658ad824d2e0030c2e3a39a8bb489b93a). The configured test profile used one retry, a 120 ms poll, 180 ms settings settle, 550 ms menu settle, 420 ms submenu settle, 4 s Shelf timeout, 16 s view timeout and 9 s History timeout. The active limits were 150 s for screenshots and 180 s for native. These are test parameters only.
8. [Final console probe](console-final.txt) used simultaneous Pop Out commands on two shelves. One console appeared. The Minimize and Restore labels followed both the buttons and external Python minimization on X11. Raising the window preserved the interval ID. Closing it ended the interval and reopening produced a new one. The release pair's joined exports also include Python's settled CAPPED observations. Cold restart and delayed registration were tested with doubles. Physical UNCAPPED retention, denied-focus scenarios and every possible race remain outside this sample.

## Controlled evidence

[First extracted pair](controlled/joined.json) and [release pair](controlled-final/joined.json) exercise the same three-fixture Google-only workload using the actual planner, operator, journal and recorder with simulated browser, storage and Drive boundaries. Each starts with both Google boxes off, Local ReDown on and a simulated connected provider. The full projection includes the unrelated Local leaf. Each run has 18 receipt-complete actions across JPEG, PNG and WebP, two destinations and three actions. Both have zero Local dispatches, verified simulated restoration, REVIEW_PENDING and **zero independent cloud proofs**. The two runs are separate regressions.

[Regression record](tests.txt) includes failed checks and final test names. The first 65 Python tests had two failures and an error involving interrupted state, route order and the modeled Local topology. A focused rerun retained one failure. The first 12 isolation tests exposed one stale-state issue on unreadable card re-entry. These were addressed before packaging. Initial Node coverage passed 58 tests. The first extracted pair passed 76 Python and 61 Node. The final extracted pair passed 76 Python and 62 Node including a delayed status race. Python emitted ResourceWarnings for open readers and X11 sockets on teardown. The functional suite reported no errors. Windows and Wayland were not physically tested. Controlled interruption, stale identification, worker restart, conflicting edits, imported rules and unavailable-provider tests do not substitute for live cloud or operating system evidence.

## Test budget

**1304.225 seconds of 2,400** (21 min 44.225 s). The unused 1095.775 seconds were left unspent.

| Work | Seconds charged | Allocation |
|---|---:|---|
| Initial controlled and build | 82.978 | 480 s nominal |
| Initial installed and recovery | 994.256 | 960 s nominal |
| Combined initial | 1077.234 | 1,440 s shared |
| Repair and regression | 224.980 | 840 s reserved |
| Package checks | 2.011 | 120 s reserved |

Installed work used 34.256 s from the unused initial controlled allowance. The last native retest and console regression are charged once to repair. The longest installed attempt with setup and cleanup was 260.611 s.

The [ledger](seconds.jsonl) uses UTC starts, monotonic elapsed seconds and process exits. Charges include setup within tests, retries, failed starts, harness waits, cleanup, regression and package checks. A single lock serializes charges. The long UTC gap was idle time between calls. Editing, documentation, installation of prerequisites and Git publication are outside testing. No budget reset or owner runtime cap was applied. [Package checks](package.txt) and [file digests](SHA256SUMS) are included. Run sha256sum -c SHA256SUMS from this directory after extraction.
