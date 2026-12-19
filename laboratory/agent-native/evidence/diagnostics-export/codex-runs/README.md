# Codex research evidence

[Download this evidence](../codex-runs.zip) · [File hashes](SHA256SUMS) · [Release notes](../README.md) · [Output cross-checks](crosscheck.tsv)

## Reading the results

One Start per row. P/A/V counts planned, attempted and passing **cases**. Each row planned a single case. An issued action can pass with a partial case. Earlier pending counts reflect the original reports even when a later Start recovered the file. A recorder match corroborates the outputs represented in that report. It cannot certify a journey or supply independent disk or Drive proof.

All nine rows below used the real extension in a persistent headed Chrome for Testing 159.0.8154.59 profile on a 1520 × 1020 X11 virtual display with Xfwm4, AT-SPI and native input. [The installed console](console-x11.txt) was opened from Settings. Playwright drove setup, teardown and the extension's export interface. The harness invoked the Tk launcher's Start, Stop and Export Latest controls, handled the Save dialog and used physical F8 where indicated. The production driver handled Chrome navigation, native right-click menus, Shelf interactions, Alt+Q and independent filesystem checks. No injected save results, scripted website responses or replacement browser APIs were used in these rows.

Each used the [Cloudflare site](https://redown-research-lab.pages.dev/) and observed the [2.0.1 release](../../../campaign13/photo-cloudflare.json) with SHA-256 `cf918c37c0312f0fe53f27fc525073f658ad824d2e0030c2e3a39a8bb489b93a`. The owner's site source is [7badf56](https://github.com/thanks-cohn/ReDown-Research-Site/commit/7badf56a06a3ae20d668373620411c7aadc0a2c6). The first four rows used the [instrument build](../instrument-receipt.json), then the [release Mini](../build-receipt.json) was loaded in place. The first four ran the launcher from the checkout. The following five used extracted kit files. The settled, sweep and final rows used candidate kit manifest `aa48839526ebdb306a9896ed484fa632a02a85e0531804abd27d2d137dfa6045`. The release row used the final archive with manifest `bafef04a4d50c5d02f9c00dbededda3e69883d30e2eaff240773773b9a7eaa17`. Only a test import and package metadata changed after the preceding run.

**Python** is the default GUI export. For the first eight runs, **active** and **ReDown** are the Heavy session before and after recorder Stop. **Console** is the separate ended CAPPED interval from the same producer. **Joined** is the kit's manual export using the selected report and ended recorder JSON. Each active sequence was checked against the corresponding ended prefix. Where exported, JSONL contains event rows alone. All eight paired sessions are retained. The session limit was reached after run eight. In the release row, the console supplied both active and ended snapshots. The join uses the ended console. It omits filenames, so the stricter full recorder comparison cannot declare MATCHED. See the separate output cross-check for operation IDs, byte counts and disk hashes. No Forget was used in this profile.

Across nine physical Starts, nine cases were planned, eight were attempted, three passed and six were partial. Thirty-three of 35 issued actions were independently verified in their original runs. The remaining two were preserved as pending, and both were recovered by subsequent Starts. A [later disk check of runs 1–8](crosscheck.log) and [the exact release check](lastcheck.log) found all 35 distinct outputs by ID, size and SHA-256. UNLINKED in the table identifies a result that had no operation ID yet in the original Python report. No retrospective result changes those verdicts.

| Physical run | Python source | Cases P/A/V | Verified actions / issued | Pending | Case outcome | Restoration | Paired export |
|---|---|---|---|---|---|---|---|
| initial · SWEEP | [4008c209](https://github.com/thanks-cohn/Click2Cloud/commit/4008c2099b02d161206330f88ead93eace7e549a) | 1/1/0 | 2/3 | 1 | PARTIAL · STOPPED | RESTORE_PENDING | PARTIAL |
| recovery · SWEEP | [d960c32d](https://github.com/thanks-cohn/Click2Cloud/commit/d960c32d34fff12c5194ff550b21a935db749034) | 1/1/0 | 3/3 | 0 | PARTIAL · COVERAGE_GAP | VERIFIED | MATCHED |
| formats · J07 | [c47af0e0](https://github.com/thanks-cohn/Click2Cloud/commit/c47af0e05cc7db4b9c7b0d5dbdfc0e8b67f16ba8) | 1/1/1 | 6/6 | 0 | PASS · OBSERVED | VERIFIED | MATCHED |
| early · SWEEP | [c47af0e0](https://github.com/thanks-cohn/Click2Cloud/commit/c47af0e05cc7db4b9c7b0d5dbdfc0e8b67f16ba8) | 1/0/0 | 0/0 | 0 | PARTIAL · STOPPED | UNCHANGED | PARTIAL |
| inflight · SWEEP | [5367c566](https://github.com/thanks-cohn/Click2Cloud/commit/5367c56617e663aced34274664046506d620ac17) | 1/1/0 | 0/1 | 1 | PARTIAL · STOPPED | RESTORE_PENDING | PARTIAL |
| settled · SWEEP | [c248bcfd](https://github.com/thanks-cohn/Click2Cloud/commit/c248bcfdf293503ee12c820d8b8dc239d650cfde) | 1/1/0 | 1/1 | 0 | PARTIAL · STOPPED | VERIFIED | MATCHED |
| sweep · SWEEP | [c248bcfd](https://github.com/thanks-cohn/Click2Cloud/commit/c248bcfdf293503ee12c820d8b8dc239d650cfde) | 1/1/0 | 3/3 | 0 | PARTIAL · COVERAGE_GAP | VERIFIED | MATCHED |
| final · J08 | [c248bcfd](https://github.com/thanks-cohn/Click2Cloud/commit/c248bcfdf293503ee12c820d8b8dc239d650cfde) | 1/1/1 | 9/9 | 0 | PASS · OBSERVED | VERIFIED | MATCHED |
| release · J08 | [0ca75472](https://github.com/thanks-cohn/Click2Cloud/commit/0ca75472a46f3b40e0a62c9b306be5ff9b583d72) | 1/1/1 | 9/9 | 0 | PASS · OBSERVED | VERIFIED | PARTIAL |

### initial · 20261214-082105-81fa3028

[Python](initial-20261214-082105-81fa3028/initial-python.json) · [active](initial-20261214-082105-81fa3028/initial-active.json) · [ReDown](initial-20261214-082105-81fa3028/initial-redown.json) · [console](initial-20261214-082105-81fa3028/initial-console.json) · [joined](initial-20261214-082105-81fa3028/initial-joined.json)

Recording `9a9afdfe-54fe-4633-b8d1-bb99af685045` · 130 active → 135 ended events · 0 gaps

Console `1f123f21-a82a-4716-b284-2835065745f2` · 137 events · 0 gaps

Python 2026-12-14T08:21:05.371975+00:00 → 2026-12-14T08:22:42.254040+00:00 · 2 strict matches

### recovery · 20261214-082447-98258611

[Python](recovery-20261214-082447-98258611/recovery-python.json) · [active](recovery-20261214-082447-98258611/recovery-active.json) · [ReDown](recovery-20261214-082447-98258611/recovery-redown.json) · [console](recovery-20261214-082447-98258611/recovery-console.json) · [joined](recovery-20261214-082447-98258611/recovery-joined.json) · [JSONL](recovery-20261214-082447-98258611/recovery-redown.jsonl)

Recording `9551437a-df8a-4742-abe2-2765c2c5cbea` · 131 active → 136 ended events · 0 gaps

Console `11643c8e-1251-47a8-aff7-4ba35c84dd13` · 141 events · 0 gaps

Python 2026-12-14T08:24:47.054979+00:00 → 2026-12-14T08:26:43.121471+00:00 · 3 strict matches

### formats · 20261214-082751-43b2e053

[Python](formats-20261214-082751-43b2e053/formats-python.json) · [active](formats-20261214-082751-43b2e053/formats-active.json) · [ReDown](formats-20261214-082751-43b2e053/formats-redown.json) · [console](formats-20261214-082751-43b2e053/formats-console.json) · [joined](formats-20261214-082751-43b2e053/formats-joined.json)

Recording `02b7b4ce-c375-43af-8b7f-f5932fc43333` · 176 active → 181 ended events · 0 gaps

Console `997a1fa8-e2ae-4d3d-b49a-64f920fd1e8e` · 183 events · 0 gaps

Python 2026-12-14T08:27:51.527706+00:00 → 2026-12-14T08:29:18.500509+00:00 · 6 strict matches

### early · 20261214-083125-90d741d8

[Python](early-20261214-083125-90d741d8/early-python.json) · [active](early-20261214-083125-90d741d8/early-active.json) · [ReDown](early-20261214-083125-90d741d8/early-redown.json) · [console](early-20261214-083125-90d741d8/early-console.json) · [joined](early-20261214-083125-90d741d8/early-joined.json)

Recording `f0a58e03-eb16-4d85-9bc2-15ab6b81981d` · 2 active → 7 ended events · 0 gaps

Console `dc4bf889-059e-4d6c-9e59-8483aa38824d` · 9 events · 0 gaps

Python 2026-12-14T08:31:25.784429+00:00 → 2026-12-14T08:31:26.327278+00:00 · 0 strict matches

### inflight · 20261214-083631-89ec4c80

[Python](inflight-20261214-083631-89ec4c80/inflight-python.json) · [active](inflight-20261214-083631-89ec4c80/inflight-active.json) · [ReDown](inflight-20261214-083631-89ec4c80/inflight-redown.json) · [console](inflight-20261214-083631-89ec4c80/inflight-console.json) · [joined](inflight-20261214-083631-89ec4c80/inflight-joined.json)

Recording `504ee571-63e7-408f-a5ad-b86ca1c3bb25` · 33 active → 38 ended events · 0 gaps

Console `8269f37f-c03a-4887-8661-a26489226bd2` · 41 events · 0 gaps

Python 2026-12-14T08:36:31.378361+00:00 → 2026-12-14T08:37:13.591355+00:00 · 0 strict matches

### settled · 20261214-083911-d06c9c66

[Python](settled-20261214-083911-d06c9c66/settled-python.json) · [active](settled-20261214-083911-d06c9c66/settled-active.json) · [ReDown](settled-20261214-083911-d06c9c66/settled-redown.json) · [console](settled-20261214-083911-d06c9c66/settled-console.json) · [joined](settled-20261214-083911-d06c9c66/settled-joined.json)

Recording `af8a0331-e33a-41ed-93c3-bb29e674f122` · 33 active → 38 ended events · 0 gaps

Console `67260226-a80d-486a-8f12-ccdc5e80fefd` · 40 events · 0 gaps

Python 2026-12-14T08:39:11.116138+00:00 → 2026-12-14T08:39:54.525152+00:00 · 1 strict matches

### sweep · 20261214-084012-2899d421

[Python](sweep-20261214-084012-2899d421/sweep-python.json) · [active](sweep-20261214-084012-2899d421/sweep-active.json) · [ReDown](sweep-20261214-084012-2899d421/sweep-redown.json) · [console](sweep-20261214-084012-2899d421/sweep-console.json) · [joined](sweep-20261214-084012-2899d421/sweep-joined.json) · [JSONL](sweep-20261214-084012-2899d421/sweep-redown.jsonl)

Recording `fc49c376-f3f6-445d-bc60-4e6976387db5` · 127 active → 132 ended events · 0 gaps

Console `602deb11-4805-4a82-b408-671b3580a507` · 138 events · 0 gaps

Python 2026-12-14T08:40:12.527464+00:00 → 2026-12-14T08:41:43.726704+00:00 · 3 strict matches

### final · 20261214-084204-d683d253

[Python](final-20261214-084204-d683d253/final-python.json) · [active](final-20261214-084204-d683d253/final-active.json) · [ReDown](final-20261214-084204-d683d253/final-redown.json) · [console](final-20261214-084204-d683d253/final-console.json) · [joined](final-20261214-084204-d683d253/final-joined.json) · [JSONL](final-20261214-084204-d683d253/final-redown.jsonl)

Recording `ae3562f4-971f-4a2d-987b-4dc5e7ac4e88` · 280 active → 285 ended events · 0 gaps

Console `e72704e6-7ede-4a9e-bfa0-e37538f018e8` · 290 events · 0 gaps

Python 2026-12-14T08:42:04.297856+00:00 → 2026-12-14T08:44:16.116285+00:00 · 9 strict matches

### release · 20261214-131149-adb8e833

[Python](release-20261214-131149-adb8e833/release-python.json) · [active](release-20261214-131149-adb8e833/release-active.json) · [console](release-20261214-131149-adb8e833/release-console.json) · [joined](release-20261214-131149-adb8e833/release-joined.json) · [JSONL](release-20261214-131149-adb8e833/release-console.jsonl)

Full ordinary registry · all eight sessions retained · no new Heavy session · 279 active console events

Console `e9dafd7f-eb38-4751-b107-797545e69fc3` · 283 events · 0 gaps

Python 2026-12-14T13:11:49.334507+00:00 → 2026-12-14T13:13:52.546495+00:00 · 0 strict matches

## Before and after

- **Initial → recovery → sweep.** The same IMG-03077178A0 workload requested the JPEG in ReDown and Alt+Q in General and ReDown. Initially Python verified two actions. Mini recorded the third completion at 08:22:17.496 UTC, operation `7b57cb64-039b-4e81-8455-8118ebaf1cfa`. Driver event 248 recorded LOADING during History readback. GUI Stop left one pending with RESTORE_PENDING. [d960c32d](https://github.com/thanks-cohn/Click2Cloud/commit/d960c32d34fff12c5194ff550b21a935db749034) added checked navigation retry and reconciliation. The next run recovered that operation at events 90–91. It verified all three writes and restored settings, but had a further LOADING at 257 before verification at 288. [c47af0e0](https://github.com/thanks-cohn/Click2Cloud/commit/c47af0e05cc7db4b9c7b0d5dbdfc0e8b67f16ba8) uses arrow keys only on a confirmed focused Shelf tab. The packaged sweep verified all three directly with zero pending. Console event 118 and driver events 256 and 276 agree on the last screenshot. Unavailable Drive routes still caused SCREENSHOT_ROUTE_UNAVAILABLE.
- **Formats.** J07 exercised the real native original and thumbnail paths for JPEG, PNG and WebP. All six passed. No SOURCE_UNAVAILABLE was observed on these normal actions. Historic failures with another site do not establish CORS as the cause.
- **Early.** F8 during installation and website setup stopped the run before a gesture. Its 543 ms report includes the Stop and finalization history. No recorder match can be asserted for zero outputs.
- **In-flight → settled.** Stop occurred as the native leaf returned. The first packaged candidate had logged a disclosure timeout at event 69. ReDown output 24 completed, yet Python event 102 could not attribute the receipt. This left an unlinked output and RESTORE_PENDING. [c248bcfd](https://github.com/thanks-cohn/Click2Cloud/commit/c248bcfdf293503ee12c820d8b8dc239d650cfde) requires stable post-scroll Shelf bounds, checks disclosure state before a bounded retry and begins settlement at native dispatch. The second attempt recovered the preceding JPEG at events 89–90. Stop at 113 preceded independent verification at 122. No more saves were dispatched. Both screenshots remained in the unexecuted list, and restoration was verified. No earlier report was upgraded to PASS.

[Native menu](native-menu.png) shows the installed Local leaf on the deployed site. [ReDown-folder screenshot](verified-screenshot.png) is the exact Alt+Q PNG from the packaged sweep. Visual inspection found the catalog and no console overlay. The automated visual field remains NOT_CHECKED. The site displays [Pink flower macro by m01229](https://www.flickr.com/photos/39908901@N06/14208417864), [Cardo arzolla by Ignacio Diez](https://www.flickr.com/photos/114610583@N07/15197615675) and [Red flower by Maureen Didde](https://www.flickr.com/photos/maureendidde/2626390137), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), scaled and cropped by the research site.

**Final → release.** Both J08 runs used three fixtures and nine Local actions. The first retried an unconfirmed History tab selection at event 86 and then passed all nine. The Heavy recording matched the report. After a test-only packaging fix, the exact release repeated the same actions in the same profile with the ordinary registry full. It passed nine again with zero pending, verified restoration and 283 console events without gaps. Its partial console join records nine identity matches and zero strict filename matches. Disk verification used the kit witness independently of the console. The terminal console observation supplements that evidence.

## Instrument, history and package checks

- [Console milestone](https://github.com/thanks-cohn/Click2Cloud/commit/97114221f9de494c75564ecc69f783864e126ab3) preceded Python export and site changes. [Physical X11 probe](console-x11.txt) and [controlled retention tests](console-controlled.txt) include close/reopen, mode setup, scrolling, simultaneous recording, restart and write failure. A later controlled test reproduced [REPORT_GAP under active eviction](rolling-before.txt). The [fix](https://github.com/thanks-cohn/Click2Cloud/commit/56cfcfa8285d0855ef4c3ebeb571160518f3162c) snapshots the CAPPED header and event rows together. [Retest](rolling-after.txt) and the [full Node run](node-final.txt) include the race, UTF-8 limit and the 20,101-event uncapped snapshot, with concurrent appends, restart uncertainty and explicit Forget. High-volume and storage failure cases were controlled. Peak product memory over hours was not measured.
- [Real native picker](picker-result.txt) produced this small [active UNCAPPED JSON](uncapped/active-8a37d0ce-acfb-4ab5-ad5d-57414094f722.json) and [ended JSONL](uncapped/ended-8a37d0ce-acfb-4ab5-ad5d-57414094f722.jsonl) with identical initial events. Three preliminary dialog identification probes ended before saving. Their terminated intervals were retained as incomplete in the profile. These were instrument setup probes without Python research.
- [Five-run GUI history test](chooser.log) exercised the original Save dialog for [five earlier selections](chooser), cancellation, an unavailable current identity and byte preservation under RESTORE_PENDING. [Python tests](python-final.txt) also cover corrupt markers, setup failure, stream, hash and final write failure, partial export, no-clobber races, mismatched pins, pause, Stop in a wait and a completed pass followed by an interrupted pass. Storage failure simulations used temporary folders.
- [Historical export](upgrade/historical-014-export.json) came from the previous 0.1.14 package with a one-request limit. This compatibility probe reached REQUEST_LIMIT before any desktop gesture. There is no paired recording for it. [Upgrade and rollback check](upgrade-replay.txt) validated in both kits, replayed the old plan against its own GitHub Pages identity and compared original report and machine hashes. No live old-site replay or physical extension downgrade was performed.
- [Separate CLI processes](switch.txt) selected the deployment-specific Cloudflare URL, read its 1,040 photos and switched back. [Package build](checked-pkg.log) and [archive audit](pkg-audit.log) show identity and checksum verification. The optional pin command was used only to inspect this separate configuration. Ordinary Start used the selected website directly.
- The [earlier archive](release-pkg.log) passed Python but had a [Node packaging failure](packaging-failure.log). It shipped the pinned CommonJS build of fake-indexeddb and one new test expected ES modules. [0ca75472](https://github.com/thanks-cohn/Click2Cloud/commit/0ca75472a46f3b40e0a62c9b306be5ff9b583d72) aligned the test import with the other packaged tests. On fresh extraction [65 Python tests](python-final.txt) and [58 Node tests](node-final.txt) passed. The Python runner emitted file and X11 socket ResourceWarnings at teardown. No assertion failure resulted.
- **Controlled five-pass example.** [Python](controlled/controlled-research.json) and [ReDown](controlled/controlled-recorder.json) show run `20261214-131131-9ee1c098`, session `b5689608-ff16-4bc7-b24b-1ea3158ec583` from the published source. The harness uses the real journal and exporter with synthetic site data, desktop, downloads and Google transport. No real site release was acquired in this control. Five passes planned, five attempted, zero cases fully verified. Of 40 actions, 20 local fixtures passed and 20 simulated Google results stayed REVIEW_PENDING. All 343 recorder events were retained. [Test summary](regress.log).

## Testing time

[Monotonic execution ledger](testing-ledger.jsonl) · 1057.899 seconds measured across 68 commands, including unsuccessful setup, controlled tests, physical attempts and their waits, and retries. An additional 180 seconds is charged for short manual inspections, diagnostics and final checks outside the timer. Total charged time rounds up to 1238 seconds of 2,400. Nothing in the product limits owners to this development budget. The workspace stopped and resumed between attempts. No test ran during that interval and the counter continued from 881.700 seconds.

| Phase | Timed seconds |
|---|---:|
| console | 68.212 |
| site | 16.314 |
| python | 57.632 |
| physical | 282.611 |
| repair | 629.548 |
| package | 3.582 |

Physical includes the exact published-kit replay. Repair includes targeted installed retests and final controlled regression. The longest installed attempt was under 300 seconds including export and cleanup. Instrument setup errors, a deliberate historical request limit, the pre-fix eviction failure and the missing test module remain in the accounting. Zero process exit status only means the command completed. Use the run exports for acceptance.

The release omits private streams, raw checkpoints, browser profiles, tokens and the controlled targeted export. These indexed owner-shareable exports preserve pseudonymous run, machine and session IDs, local test file basenames and public fixture references. Controlled provider references are synthetic. The two images show public research fixtures. No customer files or provider account identifiers were used.
