# Campaign 005 handoff

## Checkpoint and authority

- Execution branch `codex/redown-campaign-005`, local isolated worktree `/workspace/Click2Cloud-campaign-005`.
- Final verified implementation checkpoint `0fcbbe420554f42feba88e44ef65802ea44cc19e`. This closeout handoff and the final evidence update follow it. Resolve the exact closeout commit with `git log -1 --format=%H -- laboratory/CAMPAIGN-005-HANDOFF.md`.
- Minute-35 handoff `479829d66bf9666f2202d224e69d7ceae55f8737` was committed after the full engineering trial checkpoint `bafbd2bc71d0781f8a4472b0ba29f50f8c036fad`.
- Starting request `34652a60d96dec0b77e664c60f30bc523171906c`. Graft-3 runtime `6107d8e55616c37c2c842c9dc07ffff0812cddba` and synchronized runtime `d2dda49245b12fad1a15a895c4709c3c2907d163`. Original runtime probes and reports from Campaigns 001–003 remain historical at `deadeed78990e575a176eb30af06b02936d2f271`.
- Campaign 005 only. Production, shipping configuration, existing tests and other branches remain protected. No publication, package release, deployment, merges, force push, live provider mutation or credentials were used. Campaign 004 remains archived.

[Owner assignment](CODEX_AGENT_NATIVE_CAMPAIGN_005.md) · [Current engineering reference](agent-native/REFERENCE.md) · [Gate and trial report](agent-native/CAMPAIGN-005.md) · [Evidence manifest](agent-native/evidence/campaign-005/manifest.json)

## Finished work and coverage

| Gate | Disposition |
| --- | --- |
| A baseline | **PASS**. Request, synchronized and graft-3 protected trees match. Normal unpacked packages reconcile to the same 316 members after accounting for the embedded revision. |
| B inventory | **PARTIAL**. Full tracked, package and stated JavaScript census; broad AST and reviewed dependencies. Runtime dynamic relationship and whole-product route denominators are open. |
| C query and maintenance | **PASS** for admitted syntax and curated scope. Exact query, structured pagination and direction, stale/dangling detection, deterministic rebuild, protected-package validation, historical consumer regression. |
| D reference and access | **PARTIAL**. Current documentation, 82 trusted schemas, 31 reviewed route groups, and assigned requirements, fixtures, gaps and evidence. Complete product contracts and deployed accessibility remain open. |
| E trials | **PARTIAL**. Fixed retrieval, controlled and targeted passes coexist with inherited full/focused failure, a screenshot notification-isolation defect, legacy export fixture gap and installed policy block. |

| Graft-3 universe | Numerator / denominator |
| --- | --- |
| Git path inventory and classification | 2,882/2,882, independent detached Git index cross-check |
| Copied tracked blobs and unpacked package | 314/314 tracked copy inputs and 316/316 package members |
| First-party JS/MJS and related resource sources | 240/240 parsed; 22 HTML/CSS/manifest files scanned; 4 vendor paths excluded from AST and 2 typed declaration files inventoried separately |
| Generated facts | 51,459; static comparison has a declared syntax scope |
| Selected relationship sites | 10,922 definite / 32,903 total, 2,575 possible, 19,404 unresolved, 2 embedded |
| Reviewed relationships | 24 definite / 33 total, 5 possible and 4 external unresolved |
| Worker static import closure | 160/160 against existing esbuild resolver |
| Trusted methods | 82/82 schema-indexed and callable by contract through an established authorized host; 13/82 invoked by the registered controlled proof set |
| Named reviewed route groups | 31/31 classified within the admitted slice, 25/31 have a fixture recipe, 8/31 carry a passing controlled effect/projection; full product denominator unknown |
| Registered controlled outcomes | 12/12 independent fixture assertions; 0 installed/live effects measured |
| Historical comparison | Campaign 003 reported 304 historical runtime paths, 99 reviewed edges and 12 control assertions at its separate runtime. Those series do not substitute for current counts. |

The 31 route groups include cross-cutting and nonregistry operations. Do not treat their sum with trusted methods as distinct exhaustive customer operations. Behavioral dependencies outside supported syntax, unreviewed injectors, newer private module APIs, browser events, raw state and storage callbacks still require source or exact controlled observations.

## Working commands

At the repository root:

```sh
python3 -B laboratory/agent-native/query.py current orient
python3 -B laboratory/agent-native/query.py current get getHistoryPreferences --type api
python3 -B laboratory/agent-native/query.py current access SCREENSHOT-CAPTURE
python3 -B laboratory/agent-native/query.py current related extension/screenshot-background.mjs --direction dependencies --depth 2
python3 -B laboratory/agent-native/query.py current unresolved --path extension/background.mjs --limit 12
python3 -B laboratory/agent-native/query.py current unresolved --reviewed
python3 -B laboratory/agent-native/query.py current conformance REDOWN-NOTICE-ISOLATION
python3 -B laboratory/agent-native/query.py current fixtures PYTHON-LAB
python3 -B laboratory/agent-native/query.py current coverage
python3 -B laboratory/agent-native/query.py current validate
python3 -B laboratory/agent-native/test_source_index.py -v
```

Install the pinned research parser with `npm --prefix laboratory/agent-native/parser ci --ignore-scripts --no-audit --no-fund`, then use `query.py current rebuild` via the same Python command and follow it with `current validate`. Deterministic gzip rebuild gives the manifest's `rebuildSha256`. Legacy `query.py` commands remain available and carry their historical scope. `current --format text` gives concise console output.

The local detached graft-3 build is at `/workspace/scratch/campaign-005-graft3`. To recreate it, use `git worktree add --detach <runtime> 6107d8e55616c37c2c842c9dc07ffff0812cddba`, then run `npm ci --ignore-scripts --no-audit --no-fund` and `npm run build:extension` inside it. Existing tools accept that exact path.

```sh
python3 -B laboratory/agent-native/query.py current verify --runtime /workspace/scratch/campaign-005-graft3
node laboratory/agent-native/notification-isolation-probe.mjs /workspace/scratch/campaign-005-graft3
node laboratory/agent-native/screenshot-accounting-probe.mjs /workspace/scratch/campaign-005-graft3
node laboratory/agent-native/replay-browser.mjs /workspace/scratch/campaign-005-graft3 /tmp/redown-artwork-replay artwork
node laboratory/agent-native/replay-browser.mjs /workspace/scratch/campaign-005-graft3 /tmp/redown-history-url-replay history-url-current
(cd /workspace/scratch/campaign-005-graft3 && REDOWN_OWNER_FIXTURE_FILES=3 node scripts/verify-python-lab.mjs)
(cd /workspace/scratch/campaign-005-graft3 && REDOWN_OWNER_FIXTURE_FILES=4 REDOWN_RELIABILITY_FAULTS=1 node scripts/verify-python-lab.mjs)
python3 -B laboratory/agent-native/campaign-005-benchmark.py /workspace/scratch/campaign-005-request
```

The notification isolation probe's exit 1 records the known current failing assertion. Use a new output path for every browser run. Read the [PowerShell and physical lab recipes](agent-native/REFERENCE.md#python-and-trusted-usage) for Windows equivalents and expected independent evidence.

## Verification results and blockers

- Full suite 1,062/1,063. Focused 825/826. Both fail the existing right-click workings inventory comparison in `tests/workings.test.mjs:11` on the pristine graft-3 runtime. Targeted 167/167. API docs check verified 82 method definitions and 3 registered shortcut descriptions. [Full log](agent-native/evidence/campaign-005/full.log.gz) · [Focused log](agent-native/evidence/campaign-005/focused.log.gz) · [Targeted log](agent-native/evidence/campaign-005/targeted.log.gz)
- Current index and stale controls 5/5, historical compatibility suite 26/26 on matching historical tree, fresh controlled assertions 12/12, and wrong-runtime negative control blocked. Python 29 pass, 2 skipped. Native loopback and injected faults passed using synthetic local workerd/R2, exact digest readback and zero live Cloudflare writes. [Proofs](agent-native/evidence/campaign-005/controlled.json) · [Python](agent-native/evidence/campaign-005/python-loopback.json) · [Wrong runtime](agent-native/evidence/campaign-005/wrong-runtime.json)
- Current HTTP Shelf and artwork passed after controlled harness updates for JSON MIME, actual header overflow and current quote membership. The original test failures are retained. The older integrated Host URL/export test stops on its retired checkbox. The separate current Host URL fixture passed the current setting, exact retained URL and browser restart. Chrome administrator policy blocked installed extension loading. Fresh-context reviewer, physical Windows and live providers are **NOT RUN**. [Artwork](agent-native/evidence/campaign-005/graft-artwork-replay.json) · [Current Host URL](agent-native/evidence/campaign-005/history-url-current.json) · [Original Host URL](agent-native/evidence/campaign-005/graft-history-url-replay.json) · [Installed receipt](agent-native/evidence/campaign-005/installed-shelf.json)
- Two delayed synthetic notification promises retained both screenshot runner slots after successfully reopened file bytes and final receipt. A third command returned `SCREENSHOT_BUSY`, then succeeded once the delays were released. Inspect `src/screenshot/capture.mjs:44–48`, `:10`, and `:239–240`. Installed message timing and user impact remain unverified. [Exact receipt](agent-native/evidence/campaign-005/notification-isolation.json)
- The integrated screenshot accounting probe passed for Local-only and mixed delivery. Each case captured once, independently reopened byte-identical PNGs and verified Queue, raw CURRENT and the archive. Local produced only a Queue and Downloads record. The mixed Basic delivery got the remote CURRENT and History row with a distinct output ID. [Accounting receipt](agent-native/evidence/campaign-005/screenshot-accounting.json)
- Fixed retrieval comparison located 57/72 witness positions with the current query, 72/72 for literal source search with exact terms, and 0/72 exact positions plus 15 textual hints for legacy. Current output and latency were higher. Missing locations cluster around screenshot accounting, API raw readback and storage/auth. [Final trial data](agent-native/evidence/campaign-005/retrieval-final.json.gz)

## Continue without rediscovery

1. Continue on this local branch from the newest handoff and run the current query, tests and package guard. Preserve every raw or failed attempt. Use the source and evidence locators above as the initial values rather than rereading older Campaigns.
2. Replay the passing controlled screenshot accounting command above before a new trial. Extend the same probe with independently authorized Chrome download completion and a scoped provider readback only when an approved installed fixture is available. Track each capture/output ID and the Local archive exclusion. Keep fake Chrome and installed effects in separate evidence cells.
3. Retain the notification isolation failure and measure genuine installed Chrome message behavior only in a separately available approved fixture environment. Under Campaign 005, capture evidence and the smallest owner-scoped follow-on proposal. No runtime change.
4. For the unresolved export matrix, start from the passing `history-url-current` browser replay and the [current Queue Settings export owner](../extension/queue-settings.mjs). Add an exact retained-row export/readback oracle for JSON, JSONL and CSV through the current format and scope controls. Keep the original failed harness receipt and the current display fixture separate. Run the physical acceptance matrix only with approved devices and a disposable profile.
5. Resolve consequential unresolved sites first using `current unresolved --path FILE`. Focus on screenshot/background dispatch and Queue accounting, CURRENT/recovery transaction inputs, and stored auth target/permission fences. Add typed reviewed witnesses with exact pinned spans and leave external dependencies possible/unresolved until observed. Extend recipes only for routes that actually exist.
6. When finalizing another milestone, run a normal build, compare the planned commit's package to the graft-3 package, validate the current index, and confirm the entire Git diff is within research/doc paths. Current source identity and evidence applicability need separate reporting.

## Protected build verification

`npm run build:extension` was run from the pinned runtime and the execution checkpoint. The [A build](agent-native/evidence/campaign-005/package-request.json), [B/C build](agent-native/evidence/campaign-005/package-milestone-bc.json), [D build](agent-native/evidence/campaign-005/package-milestone-d.json), [E build](agent-native/evidence/campaign-005/package-milestone-e.json), [minute-35 build](agent-native/evidence/campaign-005/package-minute35.json) and [final implementation build](agent-native/evidence/campaign-005/package-final-implementation.json) are reproducible comparisons. Raw package members differ only in generated `src/build-info.mjs` because the build embeds the exact revision. The normalized digest is `40ef6e715840c713113bbcac7528d3d8bdb1fb6a7506dab46bd484b84c0f9bd9`. Protected tracked source and build inputs have an empty Git diff and no new untracked package inputs.

```sh
npm run build:extension
python3 -B laboratory/agent-native/package-check.py /workspace/scratch/campaign-005-graft3/dist/click2cloud dist/click2cloud \
  --baseline-revision 6107d8e55616c37c2c842c9dc07ffff0812cddba \
  --candidate-revision "$(git rev-parse HEAD)" --protect-worktree
git diff --exit-code 34652a60d96dec0b77e664c60f30bc523171906c HEAD -- src extension right2cloud-module/src scripts tests package.json package-lock.json wrangler.toml .github .gitattributes
```
