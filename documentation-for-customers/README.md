# ReDown research manual

Python Research Kit **0.1.20** with ReDown Mini **0.1.17** · Windows 11 and Linux X11 · pacing edition (7e0dc0ef).

For a first save, prepare Chrome in chapter 1, preview one Local image, then run the same command without `--preview`. Look for a verified slot and check the file before adding a cloud account. If a previous run stopped midway, start with chapter 9.

1. [Getting started](01-GETTING-STARTED.md) — Install, connect, check the desktop and make a first save.
2. [Complete CLI reference](02-COMPLETE-CLI-REFERENCE.md) — Find commands, arguments, defaults, units, routes and journey IDs.
3. [Building campaigns](03-CAMPAIGN-BUILDING.md) — Choose the right planner and predict the number of writes.
4. [Working commands](04-WORKING-COMMANDS.md) — Copy a complete command and check its expected result.
5. [Real-user simulation](05-REAL-USER-SIMULATION.md) — Set repeatable or mixed delays and inspect actual waits.
6. [Screenshots and downloads](06-SCREENSHOTS-AND-DOWNLOADS.md) — Choose source bytes, visible captures or a scrolling series.
7. [GUI operation](07-GUI-OPERATION.md) — Use the Tk launcher, setup dialogs and Research Console.
8. [Reports and verification](08-REPORTS-AND-VERIFICATION.md) — Read receipts, compare runs and export evidence.
9. [Troubleshooting](09-TROUBLESHOOTING.md) — Resolve browser, setup, delivery and recovery problems.
10. [Quick reference](10-QUICK-REFERENCE.md) — Scan all flags and common operations.

## Pick a workflow

| Goal | Start with | Preview identifies it by | Results under the lab directory |
|---|---|---|---|
| Test a URL, pace gestures or photograph a page | `run --url` with a URL and destination, or `campaigns run` with a preset | `image-plan/1` and `lanes` | `image-runs` |
| Exercise photo fixtures, repeat passes, run journeys or restore a baseline | `plan` then `run`, `acquire`, `daily` or `recover` | `profile` and `cases` | `reports` |
| Save by hand | Mini's own context menu or Alt+Q | Check Settings in Mini | History and the chosen destination |

Python drives a real desktop. Mini handles sign-in and saves independently. Ordinary Mini use requires no Python. Use authorized test content, accounts and an exclusive profile. An execution can create real files, incur storage costs and change settings temporarily. Keep profiles, recordings and raw evidence private.

The command collection labels offline checks and parser-only examples. No live delivery or Windows execution is certified here. An earlier live attempt stopped at `PROFILE_ENDPOINT_UNAVAILABLE`. Chapter 9 explains how to check the endpoint and lists known discrepancies.
