# Campaign X research and qualification

[Current Version](../CURRENT-VERSION.md) · [Original reconstruction reference](../RECONSTRUCTION-REFERENCE.md) · [Mini build and installation](../../../redown-mini/README.md) · [Owner work order](../../CODEX_CAMPAIGN_X_REDOWN_MINI.md)

ReDown-Mini 0.1.1 is the experimental MV3 Local milestone. ReDown 1.0.21 Alpha 1 / Chrome 3.35.21 remains qualified. Original .14 is the product/UX reference and Base v4 .12 is the positive historical reference. Both portable formats work within the Local scope in [contract 1](CONTRACT.md). [Remaining capabilities](scope.tsv)

## File-only and CLI lookup

Read [catalog.json](catalog.json) for exact pins, original owners, Mini modules and instruments. Read [vectors.json](vectors.json) for fixed expectations and [MECHANISMS.md](MECHANISMS.md) for field ownership, stages and decisions. Reverse lookup accepts a requirement ID or path. Portable read-only lookup needs Python and the catalog. Validation additionally needs the checkout and Git objects. [Canonical tool registry](../Script_belongs_here.md)

```sh
python3 -B laboratory/agent-native/campaign10/records.py orient
python3 -B laboratory/agent-native/campaign10/records.py get X-OWN
python3 -B laboratory/agent-native/campaign10/records.py related redown-mini/src/config.mjs
python3 -B laboratory/agent-native/campaign10/records.py validate
```

## Run the instruments

The portable test uses Node 22+. Controlled replay requires Linux, Bubblewrap, system Python and the existing socket-denial wrapper. Acquire locked dependencies with `npm ci --ignore-scripts --no-audit --no-fund` before containment. Each controlled invocation uses a fresh external directory. Redirect terminal summaries to a different directory to keep the output initially empty.

```sh
node --test laboratory/agent-native/campaign10/local.test.mjs
python3 -B laboratory/agent-native/campaign10/replay.py base-v4 "$(mktemp -d)"
python3 -B laboratory/agent-native/campaign10/replay.py golden-ux "$(mktemp -d)"
python3 -B laboratory/agent-native/campaign10/replay.py golden-engineering "$(mktemp -d)"
python3 -B laboratory/agent-native/campaign10/replay.py mini "$(mktemp -d)" \
  --revision "$(git rev-parse HEAD)" --tree "$(git rev-parse HEAD^{tree})"
```

Use profile `original` with an explicit full commit and tree to elect the IX adapter suite on a future authorized compatible Original. Unsupported seams require an applicability decision. The runner does not fall back to another product. For each golden IX profile, ten shared Local adapter observations and five Google schedules use fixed vectors. The Base v4 profile runs the earlier VIII settlement and routing suite. Mini invokes its actual worker and owners with injected Chrome boundaries, reopens the fixture storage and compares handed-off PNG bytes independently. [Evidence and exact receipts](../evidence/campaign-x/)

The [installed gate](installed.sh) uses system Chromium and the existing lockfile’s Playwright. It uses the built Mini package, private loopback-only fixture, disposable profile and download directory, browser sandbox and local policies. Run as an ordinary Linux user and keep the evidence output separate. Campaign X encountered a managed wildcard installation block.

```sh
node redown-mini/build.mjs
bash laboratory/agent-native/campaign10/installed.sh "$(mktemp -d)"
```

For a later authorized physical pilot, open the Shelf through the toolbar, distinguish ACK from rendered menu, and record both actual assignments. Use Chrome’s native menu on the synthetic image, link and media, then capture a calibrated page with each shortcut. Independently reopen the actual files. The source hash comes from VIII. Screenshot proof uses viewport dimensions and known visual markers. Exercise no-match and unsupported pages, allow natural idle and restart, and verify that reconciliation does not resubmit. Keep the exact build, operation correlations, safety preflight, focus information and unexpected outcomes. [Exact seven-day design](https://github.com/thanks-cohn/Click2Cloud/blob/868f6d04bd64ed90884c8a543b89d24e5aefb777/laboratory/automation-7-day-certified/README.md)

Seven-day qualification remains **NOT_RUN**. The design schedules 168 continuous hours plus five hosts at two hours per day for seven days, totaling 238 planned machine-hours. Windows/native/real-filename/byte acceptance and live providers remain distinct gates. Continue with X-NEXT-01 for physical proof, X-NEXT-02 for original source eligibility, or X-NEXT-03 for offline Google protocol work. [Continuation](../continuation.json)

The source suite shares the three fixed response conditions across both runtimes with five concrete cases. Use the same replay commands with `--suite source`. It also runs on Base v4. Within the seven-day plan, these probes inform `file-links`, `controlled-http-error`, `bounded-large-file` and the distinct fault lane. The headless fixture currently services `linked-images`, `file-links` and `screenshot-calibration`; supported media, galleries, zoom, SPA, responsive, redirect, slow and frames still need fixture expansion. Map browser reopen and natural-worker-dormancy separately from controlled restart-reconciliation. Record whether each scenario happened, its correlation and independent outcome before scheduling the next.

The [offline Google publication lane](GOOGLE-PUBLICATION.md) takes the next step beyond Local. It runs the five IX Google expectations against each pinned golden and the independent Mini transport. Six Mini-only controls add managed-parent proof, invalid session, grant revocation, incomplete search and concurrent reservation. Use `--suite google` with the same golden and explicit Mini replay commands. The offline transport is outside the unpacked member list. The package continues to show Google as unavailable.
