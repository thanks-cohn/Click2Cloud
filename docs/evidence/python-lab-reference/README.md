# Python Laboratory — preserved reference checkpoints
November 29, 2026. Historical evidence and reproducible engineering reference, not a production baseline or current-candidate acceptance claim.

## Two distinct successful checkpoints
| Reference | Exact revision | Evidence and purpose |
| --- | --- | --- |
| [Windows owner-verified 100/100](https://github.com/thanks-cohn/Click2Cloud/tree/reference/windows-python-lab-100-of-100-0.3.32.6-2026-11-28) | 6d37b52a47ff4eee6aeb347c5025cd35503a3b1c | ReDown 0.3.32.6, physical reference Windows machine running paired Python/native relay/local Workerd R2 fixture. Seed 271127; 100/100 final structured passes, 34 Simple, 34 Narrow, 32 Depth; 91 verified saves, 9 correctly prevented unauthorized actions; zero unexpected differences; cases 52/65/83 passed. One transient false console FAIL and eight stream-listener warnings were reported. Original Windows receipts were unavailable in the prior workspace. |
| [Corrected harness reference](https://github.com/thanks-cohn/Click2Cloud/tree/reference/python-lab-corrected-harness-100-of-100-2026-11-28) | 74a7e75f0b91e58e717fb9f29cf3cd47d7ae4ce8 | Linux 100/100, same seed and case counts, all terminal observations/console verdicts matched, zero listener warnings; hosted Windows 44/44 plus isolated cases 52/65/83. Fixes incomplete terminal observation projection (Case 65 readinessProbes omitted) and leaked fixture stdio pipe listeners. Extension source and Worker digests match the prior reference per handoff. Do not attribute a full physical Windows 100-case rerun to this revision. |

The Windows reference establishes the owner's successful 100-case milestone. The later reference establishes the corrected Laboratory reporting/cleanup and repeatable Linux/hosted Windows evidence. Neither establishes physical native menu clicks or authorized live cloud publication for those Laboratory campaigns. The separate established-account 116-target reference f276e19 is not the same experiment.

Exact historical evidence snapshots: [FINAL_ACCEPTANCE_2B1.json](FINAL_ACCEPTANCE_2B1.json), [HANDOFF_2B1.md](HANDOFF_2B1.md), copied from f276e1996c3c66a13d9b89fd1543e7381289131e. Historical relative links and assignment language refer to their source tree and are not active instructions. [Original handoff and links](https://github.com/thanks-cohn/Click2Cloud/blob/f276e1996c3c66a13d9b89fd1543e7381289131e/11.25.2026/alpha-three-runs/02-universal-cloud-compatibility/HANDOFF_2B1.md).

## Reproduction
Use separate unused worktrees for the exact references; do not replace the current reconstruction. In Windows CMD, from repo root, stop on failure:
```cmd
git fetch origin reference/windows-python-lab-100-of-100-0.3.32.6-2026-11-28 reference/python-lab-corrected-harness-100-of-100-2026-11-28
git worktree add --detach "%TEMP%\redown-lab-corrected-reference" 74a7e75f0b91e58e717fb9f29cf3cd47d7ae4ce8
cd /d "%TEMP%\redown-lab-corrected-reference"
npm ci --ignore-scripts --no-audit --no-fund
npm run build:extension
py -3 -m venv lab-local\.venv
lab-local\.venv\Scripts\python.exe -m pip install -e 11.25.2026\live-python-lab\python
set "NODE_OPTIONS=--trace-warnings"
call "11.25.2026\alpha-three-runs\02-universal-cloud-compatibility\part2-lab.cmd" right-click --seed 271127 --cases 100 --timeout-seconds 2400
set "NODE_OPTIONS="
```
For the original Windows checkpoint use 6d37b52 and a different unused path. Retain receipt directory, progress, observations, summary and console logs; the corrected harness should have matching final observations and no listener warnings. No live cloud writes required. Actual launcher and Python package live in the pinned source trees. Audit and adapt the applicable harness dependencies to current production code, preserving the original scenario definitions, seed, independent oracle and authorization/readback checks. Never weaken the tests or claim inherited passes.

## Permanent customer-facing translation: uploads AND downloads
The vision is not a Laboratory that passes for its own sake. Apply the same scenario-driven reliability method to actual customer uploads (right-click, manual file/folder/batch, screenshots and supported future capture/shortcut routes) and downloads/retrieval (individual files, supported folder/batch retrieval, History and File Explorer, actual local completion). Use the existing canonical authorized production interfaces and provider adapters across all four providers where supported. Generate deterministic independent source manifests and compare actual cloud or local destination paths, sizes and SHA-256; verify actual native chooser/download completion and reopened local bytes separately from API/fixture evidence. Cover ordinary and media files, concurrent/burst transfers, interrupted network, authorization expiry, browser/worker restart, low resources, partial batches, uncertain completion, retry only unfinished work, destination collisions and no duplicate publication/accounting. Preserve admitted source/target intent and existing download behavior; no destructive overwrite, deletion, invented capabilities or redundant prompts. Reads and retries retain existing accounting policy. A provider or optional UI failure must not block unrelated work. Add fast/extended/replay cases and bounded receipts through the same Laboratory; keep fixture, packaged UI, installed native and live evidence distinct. Original 100-case contract remains intact. Full customer upload/download qualification belongs in roadmap checkpoint 5 before beta; in the current focused menu/media run only implement prerequisite repairs and applicable readback/playback tests. Do not start unrelated feature expansion.
