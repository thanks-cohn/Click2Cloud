# Quick reference

[ReDown research manual](README.md) · [Complete CLI reference](02-COMPLETE-CLI-REFERENCE.md)

From campaign13 with Python activated on Windows or Linux. These offline commands do not request saves.

```text
python research.py preflight
python research.py campaigns list
python research.py run --all --preview
python research.py run --url https://redown-research-lab.pages.dev/ --route general --right-click --count 1 --preview
python research.py plan --provider local --route general --action original --count 3 --campaigns 2
python research.py reports
python research.py campaigns export latest
```

Remove preview from an image command only after checking the lanes. Change plan to run for a reviewed journey. Hold F8 to stop. F9 picks manual images or toggles journey pause. Wait for cleanup. Review image-runs for images and reports for journeys.

| Remember | Images | Photo journeys |
|---|---|---|
| Default count | 2 per action and lane | 5 per applicable journey |
| All | Google, Dropbox, OneDrive | Includes Local |
| Time | No implicit ceiling | Unqualified rotation 7200 active seconds |
| Delay / History / output | 0 / 150 / 30 seconds | 10 / 15 / 3 seconds |
| Seed | 13, optional min/max pair | 13, no pair |
| Routes | One per group | Repeat distinct keys |

**Route keys** · Local general / redown, Google general-cloud / redown-folder, Dropbox dropbox-root / dropbox-folder, OneDrive onedrive-root / onedrive-folder.

## All research.py flag spellings

| Group | Flags |
|---|---|
| Help and preview | `-h` `--help` `--preview` |
| Image structure | `--global` `--next` `--url` `--export` `--continuous` `--exhaustive` `--total-seconds` |
| Image destination and method | `--all` `--google` `--drive` `--google-drive` `--dropbox` `--onedrive` `--local` `--right-click` `--screenshot` |
| Discovery and photography | `--max-attempts` `--max-source-failures` `--scroll-distance` `--scroll-delay` `--continuation` `--viewport-screenshots` `--viewport-after` `--viewport-route` `--distance` `--bottom-page` |
| Image pacing | `--min-delay` `--max-delay` |
| Shared choices | `--provider` `--action` `--route` `--count` `--format` `--sequential` `--navigation` `--seed` `--max-seconds` |
| Startup, retries and observation | `--delay` `--timeout` `--retry` `--max-retries` `--readiness-timeout` `--shelf-timeout` `--view-timeout` `--history-timeout` `--output-timeout` `--poll-interval` |
| Desktop timing | `--action-delay` `--ui-settle` `--menu-settle` `--menu-timeout` `--submenu-settle` `--settings-settle` `--screenshot-settle` |
| Journey scope | `--all-legacy` `--profile` `--journey` `--tag` `--kind` `--daily` `--campaigns` `--custom` `--trust` `--replay` `--remaining` |
| Journey environment | `--website` `--connection-mode` `--no-minimize` `--clean` `--downloads` `--drive-witness` `--retrospective` |
| Journey budgets and recovery | `--reserve-mib` `--disk-mib` `--max-files` `--requests` `--review` `--resolved` |
| Compatibility | `--cap` `--approve-volume` `--approve-stress` `--match-start` `--smoke` `--qualification` |
| Export | `--out` `--targeted` `--session` |

Use `--all` for the full registry with plan and `--all-legacy` with run. On attach, `--drive` takes a path. Companion flags are `--root` and `--folder` on drive.py, `--pin` on fixtures.py, `--check` and `--write` on knowledge.py. See [Complete CLI reference](02-COMPLETE-CLI-REFERENCE.md) for constraints and [Working commands](04-WORKING-COMMANDS.md) for examples.
