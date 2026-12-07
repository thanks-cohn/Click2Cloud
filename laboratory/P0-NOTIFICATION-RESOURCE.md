# Campaign 006 resource qualification

Measure the same controlled workload on the exact pre-repair `497b6669ea1571702d39ef8dcb5ad0019719233b` 1.0.10 build and a named candidate. Keep historical graft-3 runs separate. The package stamp and independently recomputed source digest are checked before sampling. Controlled data consists of the repository PNG fixture and disposable Local files. There is no provider or customer account access.

## Reproduction

Use Node 22 or later and clean worktrees built with the normal npm commands. Both worktrees use the same Node runtime selected for the laboratory. Under Windows, use PowerShell or Git Bash for checkout/build and run the same Node command. Choose a new output filename for each run.

```sh
git worktree add --detach ../baseline 497b6669ea1571702d39ef8dcb5ad0019719233b
git worktree add --detach ../candidate-measured <exact-candidate-commit>
(cd ../baseline && npm ci --ignore-scripts --no-audit --no-fund && npm run build:extension)
(cd ../candidate-measured && npm ci --ignore-scripts --no-audit --no-fund && npm run build:extension)
node laboratory/agent-native/notification-resource.mjs ../baseline ../candidate-measured \
  --candidate-revision <exact-candidate-commit> --workload local-on --out local-on-run.json
```

Opt-in workload IDs are `idle`, `local-on`, `local-off`, `local-debug-off`, `held-result`, and `rejected-result`. The default is `local-on`. A held-result batch issues two captures, waits for their independent terminal checkpoint, offers a third before either result observer resolves, and releases both observers in cleanup. Its baseline and repaired work counts intentionally differ and its measurements are excluded from paired overhead deltas.

| Parameter | Default | Accepted range |
| --- | ---: | ---: |
| `--trials` per variant | 4 | 2–20 |
| `--warmup` per variant | 1 | 0–3 |
| `--count` captures per batch | 8 | 1–64 |
| `--cycles` batches per process | 2 | 1–6 |
| `--idle-ms` after each batch | 180 | 150–2000 |
| `--interval-ms` observer polling | 25 | 20–1000 |
| `--timeout-ms` per child | 12000 | 1000–30000 |

The runner caps subprocess output at 2,000,000 bytes per trial, uses at most two simultaneous fixture captures, and uses one fresh child process per variant and trial. The baseline/candidate and observer off/on variants rotate in the existing [performance helpers](../scripts/performance-utils.mjs). A longer opt-in run can take several minutes at the configured limits. A killed child is retained as a structured error and may leave a `redown-resource-*` directory inside the operating system temporary directory. Normal completion verifies reopened bytes and removes its own fixture directory. Do not sum RSS across processes or compare different observation windows, platform, runtime or parameters. Run measurements with competing workloads quiet.

## Machine-readable evidence

Schema 1 is a JSON document identified by `kind: "redown.notification-resource"`. `runId`, `recordedAt`, both exact revisions, source and package digests, host and core metadata, options, methodology, fixture and workload digest travel with the raw trials. Emit a new JSON file for each run. Exit 0 means the measurement and independent controlled result oracles completed. Exit 1 reports an invalid identity/argument, unavailable measurement or failed oracle. `MEASURED` accompanies an independent `resourceGate: INCONCLUSIVE` until evidence supports qualification. A successful parse is possible with standard JSON tooling.

```sh
python3 -c "import json,sys; x=json.load(open(sys.argv[1])); print(x['status'],x['runId'],len(x['raw']))" local-on-run.json
```

Process CPU is user/system microseconds. CPU utilization is reported as both one-core and available-core normalized percent. Wall time, presentation handoff and capture admission-to-terminal/slot return use monotonic milliseconds. Throughput divides verified completions by whole measured window, including idle, fixture readback and cleanup. RSS, JS heap used/allocated, external and ArrayBuffer values are bytes from `process.memoryUsage()` at recorded phase/interval times. Samples are for the child Node process and include fixture work. They are distinct from installed Chrome processes. Observer-off trials still have phase-end samples. The raw samples support actual gap, trend and peak inspection and do not force garbage collection. Summary reports min, median, p95 and max and includes p99 only for at least 100 observations.

Rendering here is the existing Node background presenter's message dispatch and claimed/acknowledged stub, including the existing coalescer, expiry ownership and stop path. Browser animations, mounted nodes, browser worker/renderer heaps, page asset cache and physical low-disk behavior require browser fixtures or physical measurement. A flat Node RSS or heap series does not prove teardown of a Chromium renderer.

## Windows Chrome and installed browser follow-up

Run the same exact candidate and baseline in separate disposable Chrome profiles on Windows. Use a fixture PNG/page served on loopback and the existing Local screenshot and right-click Download paths. Record browser/extension versions, approved install/update mode, tab age, Shelf state and Settings saved values. Reopen every exact downloaded PNG and check SHA-256 independently of the rendered outcome. Check Old, refreshed and new tabs before and after an ordinary approved update and worker restart.

Use `scripts/test-console-save-notice-browser.mjs` for packaged page rendering over HTTP and `C2C_GRAFT_INSTALLED=1 node scripts/test-graft-2-browser.mjs` for the unpacked browser fixture. With an authorized local display and no customer profile, `C2C_CHROME_EXECUTABLE=<path> C2C_LOCAL_DOWNLOADS_ONLY=1 node scripts/test-screenshot-basic-installed.mjs` exercises the existing installed Local fixture. Use Chrome Task Manager or the existing Lab process sampler for the identified browser, Shelf renderer and extension worker. Record PID and creation identity, wall observation window and gaps. Use the opt-in CDP Performance metrics on the fixture Shelf for JS heap, DOM nodes and long tasks. Pair with observer-off runs, alternate builds, and repeat cold starts and warm cycles with idle recovery and teardown. Report short-lived worker disappearance and shared memory accounting separately from working-set totals. Live native notification visibility and browser update remain separate from HTTP replay. No arbitrary universal CPU or RAM budget is assigned to the controlled samples.

## Observed 1.0.10 checkpoint

Exact candidate `1038ef58db7cae9e086f98f04cd8aa70a6314308`. Linux x86-64 and Node v24.22.1. Four measured fresh trials and one warm-up per variant, 16 measured trials per workload and 96 in total. Each ordinary workload used two batches of eight captures with a 180 ms idle window after each batch. The table presents observer-off medians from matching trials with interval sampling evaluated in separate raw runs. CPU is the median total user + system time per trial, peak RSS is sampled child RSS, and operation latency is the median across independently verified completions.

| Workload | Completed per trial, base → candidate | CPU ms, base → candidate | Peak RSS MiB, base → candidate | Median capture ms, base → candidate |
| --- | ---: | ---: | ---: | ---: |
| Quiet idle | 0 → 0 | 4.28 → 4.19 | 34.57 → 34.57 | — |
| Local, master ON | 16 → 16 | 96.50 → 96.19 | 44.32 → 44.45 | 3.79 → 3.33 |
| Local, master OFF | 16 → 16 | 88.06 → 90.08 | 44.39 → 44.39 | 3.02 → 3.20 |
| Local, Debug OFF | 16 → 16 | 99.54 → 101.61 | 44.39 → 44.33 | 3.48 → 3.90 |
| Local, rejected result recipient | 16 → 16 | 94.62 → 99.54 | 44.32 → 44.58 | 3.72 → 3.40 |
| Local, held result recipient | 4 → 6 | 64.50 → 66.45 | 43.13 → 43.45 | 22.15 → 4.94 |

All controlled files reopened with the fixture SHA-256 and recorded matching terminal state. Master OFF emitted zero offers to the simulated renderer. Ordinary and Debug-OFF produced the same two coalesced handoffs per trial. Held-result work counts differ by design, so its latency and CPU values describe the measured condition and cannot be used as paired budgets. Termination/idle fixtures showed zero retained tab-activation listeners. Heap values and phase and sampling gaps are in the raw receipts.

The small CPU/RSS changes were inconsistent across settings and observer conditions. This sample size and whole-process method do not attribute a sustained resource regression or establish equivalence. The next useful budget is matched per-operation and per-render work on the same browser version and profile, using repeated measures and background workload controls. Browser resource and physical gates remain INCONCLUSIVE. [Raw run index](agent-native/evidence/campaign-006/resource-index.json) · [Verified package](agent-native/evidence/campaign-006/package-1038.json)

## Packaged console CPU, RAM and latency

```sh
node laboratory/agent-native/notification-resource.mjs ../baseline ../candidate-measured \
  --candidate-revision <exact-candidate-commit> --workload chromium-console \
  --trials 4 --warmup 1 --count 4 --cycles 2 --timeout-ms 16000 --out chromium-console-run.json
```

The additional workload uses Chromium 155 headless, a disposable loopback fixture, the exact package renderer and background presenter, and the existing simulated Chrome claim pattern. It supports up to 24 notices per cycle and up to four cycles. With reduced motion selected, it requests and dismisses each explicit Classic occurrence, verifies exactly one mounted notice per admission, checks that master OFF yields no display, and records the remaining DOM nodes, JS listeners and V8 heap from page CDP. There are no capture byte or provider oracles in this renderer-only workload. `completed` counts performed render/dismiss pairs. The exact binary can be selected with `C2C_CHROME_EXECUTABLE`. Linux RSS/PSS are sampled per browser PID with `/proc` creation identity; unavailable/disappeared processes retain null or unmatched measurements. CDP CPU values are cumulative seconds, and per-PID deltas join only matching creation identities. The reported browser PSS is the browser process, and maximum renderer CPU refers to the largest matched renderer PID delta per trial. There is no unique total-RAM claim. The Node driver samples remain separate from the Chromium metrics.

The selected repeat verified eight visible then dismissed notices on each measured run, with zero remaining notice hosts and no extra offer while OFF. Across 32 observer-off offers per build, median visible latency was 12.47 ms baseline and 11.96 ms candidate; p95 was 186.93 and 192.95 ms respectively. Browser-process peak PSS median was 87.81 → 87.38 MiB, final fixture-page used heap median 2.46 → 2.47 MiB, and the busiest matched renderer's CPU median 0.495 → 0.540 s per trial. Observer-on median visibility was 18.69 and 18.31 ms; median wall time increased from 1,117.2 to 1,323.6 ms for the baseline, and from 1,156.1 to 1,331.7 ms for the candidate. Interval CDP and Linux memory inspection have measurable cost. Report the highest-tail and CPU variations as inconclusive in this short HTTP replay. Future comparisons should use repeated matched bursts and the lower-overhead observer-off condition, pairing browser-runner metrics and independently verified workload counts. [Browser raw samples and smoke run](agent-native/evidence/campaign-006/resource-index.json)

## Mixed and stalled follow-up

The same command accepts `mixed-route` and `stalled-renderer`. Run either with `--trials 4 --warmup 1 --count 16 --cycles 2`. The mixed workload uses the existing Local and controlled R2 routing plan and per-output fixture writers on disk, with both exact PNGs independently reopened. It executes the capture owner and its routing rather than a live provider. The stalled renderer workload holds its actual presentation message port during two capture bursts; committed OFF and a fixture release end the observation without rendering. Each workload ran against the exact handoff build `b6e0a5ef702a581c338623716ac8c23191881ac0` and pinned 1.0.10 baseline. Every observer-off run completed 32 operations and reopened 64 mixed or 32 stalled-route PNGs. No valid captures were rejected in either paired workload. Median baseline/candidate fixture CPU was 122.05 → 115.24 ms (mixed) and 120.55 → 121.27 ms (stalled renderer). The two ordinary mixed handoffs and one attempted stalled handoff reflect the existing coalescer. The stalled fixture rendered zero notices. These are controlled CPU/process comparisons, separate from installed behavior. [Versioned evidence](agent-native/evidence/campaign-006/resource-index.json)

The final browser replay also exercised eight rapid Welcome/screenshot sample replacements with master OFF. It kept at most one sample host, cleared it on dismissal, and left committed preferences and one-shot state unchanged. The same browser run toggled the existing plain Shelf diagnostic popup OFF while visible through the persisted Debug control. [Sample and diagnostic checks](agent-native/evidence/campaign-006/shelf-stress-b6.json)

The Chromium replay distinguishes the first offer in a fresh page from warm offers on the same page. Observer-off first-offer median was 177.41 ms baseline and 188.29 ms candidate; subsequent offers had medians of 11.46 and 11.76 ms. Some first-offer timings include image load and Playwright checks. The final `80fbb5f1` Local-on follow-up verified 16/16 captures on every measured run. Baseline and candidate observer-off CPU medians were 115.60 and 115.35 ms and sampled peak RSS was 44.54 and 44.58 MiB. Median terminal/release latency was 3.72 and 4.56 ms while other regression processes were active. This run provides an exact final-source resource receipt and does not establish an attributable latency increase or performance equivalence. [Append-only run index](agent-native/evidence/campaign-006/resource-index.json)
