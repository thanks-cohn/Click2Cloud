# Phase-II experimental evidence

All application fixtures use synthetic providers, accounts and web origins. New results pin `020857fc8c3eb6627cdd901ba608232dd3a224e9` unless the individual file names a historical commit. [Environment](environment.txt) · [Graft integrity](source-integrity.txt)

| Evidence | Files and status |
| --- | --- |
| Pinned extension build and API consistency | [Build and 82 methods/3 commands](build-api.txt), Linux Node v24.22.1 and managed Chromium 156 |
| Complete repository suite | [Node log](npm-test.txt), 1,013/1,014 pass, one stale inventory assertion. [Isolated inventory replay](inventory-test.txt), 4/5 |
| Browser component | [Packaged Manifest panel](manifest-browser.txt) passed via loopback and Chromium with isolated storage |
| Browser sources at old harness boundaries | [History URL harness result](history-harness.txt) timed out on legacy theme selector before 0 cases. [Installed lifecycle](installed-lifecycle.txt), [held setup](installed-setup.txt), [installed Manifest](installed-manifest.txt) blocked at managed Chromium policy. Matching JSON files have empty scenario arrays |
| Causal fixture reproduction | [Current auth chronology](auth-chronology.json) holds 27 matched full path outcomes and 24 auth controls; independently inspected fake remote bytes/parent |
| Exact historical control pins | [6ceba9dc](auth-age-6ceba9dc.json) · [65356b6](auth-age-65356b6.json) · [3658db5d](auth-age-3658db5d.json) · [d2968cc](auth-age-d2968cc.json) · [26f73e4](auth-age-26f73e4e.json) · [309c4cc](auth-age-309c4cc.json). Each has 24 time/probe/control observations |
| Independent planning, order and boundary fixtures | [Routing oracle](routing-oracle.json), [provider order/budget](provider-orders.json), [phase-II observations](phase2-fixtures.json) and [runnable phase-II script](phase2-fixtures.mjs). A PASS here means the experiment's assertions held, including observed defects |
| Prior archive integrity and raw evidence availability | [Archive verification](phase-1-zip-check.txt) and [phase-I bundle](../../re-down-1.0.7-scouting-dossier.zip). The latter has its own sanitized field chronology, installed fixture evidence, historical 219-row index and original scripts. Private owner archives were excluded |

## Reproduce in a disposable checkout

From a checkout with the research dossier and graft history, set `dossier` to this evidence directory using its absolute path. Create a new tree for the production pin and keep logs in a scratch directory.

```sh
pin=020857fc8c3eb6627cdd901ba608232dd3a224e9
study_tree="$(mktemp -d)"
experiment_dir="$(mktemp -d)"
git worktree add --detach "$study_tree" "$pin"
unzip -q "$dossier/../../re-down-1.0.7-scouting-dossier.zip" -d "$experiment_dir"
suite="$experiment_dir/dossier/recipes"
(cd "$study_tree" && npm ci --no-audit --no-fund)
(cd "$study_tree" && npm run build:extension && npm run check:api-docs)
(cd "$study_tree" && npm test) > "$experiment_dir/npm-test.txt" 2>&1
node "$dossier/phase2-fixtures.mjs" "$study_tree" "$pin" > "$experiment_dir/phase2-fixtures.json"
node "$suite/auth-chronology.mjs" "$study_tree" "$pin" > "$experiment_dir/auth-chronology.json"
node "$suite/routing-oracle.mjs" "$study_tree" > "$experiment_dir/routing-oracle.json"
node "$suite/provider-orders.mjs" "$study_tree" > "$experiment_dir/provider-orders.json"
(cd "$study_tree" && node scripts/test-screenshot-manifest-panel-browser.mjs)
(cd "$study_tree" && node --test --test-isolation=none tests/workings.test.mjs)
```

The full and isolated suite return nonzero for the preserved inventory assertion. Use one detached checkout per historical pin and prefix the same chronology recipe with `SCOUT_AUTH_ONLY=1`, passing the full revision and checkout. Script outputs include random synthetic operation IDs and elapsed times. Compare semantic evidence, scenario counts, identity and verification rather than expecting identical JSON bytes.

The prior installed harness uses an isolated fixture server with unrelated hosts blocked, terminal profiles, and a disposable headed X11 display. Its test-only patch and fixture prerequisites are in the [phase-I reproduction section](../../RECONNAISSANCE.md#reproduce-in-a-new-detached-disposable-clone). Current attempts applied that patch only to a detached test tree after building the unmodified package. The managed browser declined unpacked loading before scenarios. Where an approved QA browser supports unpacked loading, repeat lifecycle, held setup and Manifest separately, with a different evidence file per run. Keep genuine Chrome/Windows and external provider proof distinct from browser plus fake-provider results.

The [new decision table](../decision-rows.tsv) carries the portable machine-readable case registry. The first archive's `logic-row-crosswalk.tsv` and `ledger-inventory.tsv` remain the unmodified historical entrypoints. Use the independent oracle's explicitly bounded denominator and the [coverage gap register](../TEST-COVERAGE-AUDIT.md#coverage-gaps) for next qualification.
