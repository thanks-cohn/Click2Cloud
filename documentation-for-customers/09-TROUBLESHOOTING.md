# Troubleshooting

[ReDown research manual](README.md) · [Quick reference](10-QUICK-REFERENCE.md)

## If a write might already exist

Stop new work with F8 or GUI Stop. Allow settlement and cleanup. Record run ID, active profile and destination. Check History, the actual folder and any provider object before retrying. Preserve both the run directory and markers. A timeout or lost focus does not establish absence.

**Image RESTORE_PENDING.** Compare `REDOWN_LAB/image-restore.json` with Mini. Match run and kind, then compare original, desired and current checks for Right Click + or Screenshots. Review outstanding objects and competing edits. Restore the original choices manually where appropriate, reopen and verify both groups, account and Debug Mode. Archive the marker outside its active path only after resolution. If unsure, keep it and seek operator review. Image plans and reports cannot be replayed using journey recovery. Rebuild only the work you still need.

**Journey RESTORE_PENDING.** Read `REDOWN_LAB/restore.json` and inspect native and screenshot domains, prior baseline, pending intent, outstanding outputs and last owned state. Stay on the same machine, profile, lab and matching kit. Preserve later owner edits. Preview recovery then use `recover --review` with the exact marker run ID. For `RECONCILE_FIRST` independently account for all pending writes before adding `--resolved`. Verify the resulting restoration status and both settings groups. A normal run may retain prior-restore.json and continue distinguishable work. Never delete unresolved state to force a start.

## Chrome cannot attach

1. For `DEDICATED_PROFILE_REQUIRED` check the absolute `REDOWN_USER_DATA_DIR` in the same terminal as Python. It names the **user data root**, one level above the profile directory such as Default.
2. For `PROFILE_ENDPOINT_UNAVAILABLE` look for DevToolsActivePort in that root. A clean test here reproduced this blocker with an empty directory. No authorized live profile or desktop input was available for delivery testing. A passing preview does not touch this file.
3. After any pending writes settle, close Chrome using that directory. Start it again with the exact chapter 1 options. An existing process can ignore new startup flags. Check `chrome://version` and local policy. The browser must create the endpoint file itself. Do not manufacture it or expose the port. Increase `--timeout` only if startup is slow.
4. For `DEBUG_ENDPOINT_INVALID`, `PROFILE_MISMATCH` or `PROFILE_AMBIGUOUS` use one test context and matching process arguments. If `REDOWN_PROFILE_DIRECTORY` is set, Chrome needs the same explicit profile-directory argument. A stale socket can still fail after file discovery. For automatic photo journeys `REDOWN_CHROME` can specify the browser executable. Image attachment requires an already running browser.
5. On Windows use the interactive unlocked session, English Chrome and a stable primary monitor. Maximize Chrome and check scaling for offscreen controls. On Linux check X11, DISPLAY, AT-SPI2, XTEST, desktop D-Bus, clipboard tools and screen capture. A virtual environment does not supply these OS services. macOS lacks a supported adapter.

## Diagnose by symptom

| Error or symptom | Action |
|---|---|
| `INVALID_CAMPAIGN_ARGUMENTS` / `INVALID_ARGUMENTS` | Check the parser triggers in chapter 2. Use image preview on run, full spellings, straight quotes and only flags from that planner. |
| `EMPTY_GROUP` / `DUPLICATE_OPTION` / `MIXED_SELECTORS` | Fill every group. Keep one scalar value per block. Use switches or singular selectors per axis. |
| `MIN_AND_MAX_DELAY_REQUIRED` / `MIN_DELAY_EXCEEDS_MAX_DELAY` | Check both bounds after merging each block. Check persistent GUI fields. |
| `INVALID_DELAY_SECONDS` / `DELAY_MUST_BE_FINITE_AND_NONNEGATIVE` / `DURATION_RANGE` | Use finite nonnegative decimals. Most timeouts require positive values. Use units for journey policy. |
| `NUMBER_RANGE` / `ATTEMPT_LIMIT_BELOW_COUNT` / `PLAN_LIMIT` | Reduce ordinary count or fan-out. Ensure the target budget covers count. |
| `PRESET_CONFLICT` / `ROUTE_CONFLICT` / `FILTER_CONFLICT` | Remove fixed preset overrides, match destination to provider and check journey compatibility. |
| `VIEWPORT_ACTION_CONFLICT` / `VIEWPORT_MODE_REQUIRED` | Use after mode with image actions. Set a viewport mode before coverage options. |
| `BUILD_MISMATCH` / `INSTALLED_BUILD_MISMATCH` / `KIT_MISMATCH` | Verify kit receipt and file integrity. Reload matching unpacked Mini in the right profile. Preserve the original package. |
| `FOCUS_CHANGED` / `DOCUMENT_CHANGED` / `PROFILE_CHANGED` | Stop interacting with the desktop. Close unrelated prompts, restore foreground and confirm the original tab, profile and monitor. |
| `MANUAL_TIMEOUT` / `POINT_AT_IMAGE_CENTER` | Release F9 between picks, aim at a distinct visible image and allow a longer readiness window. |
| `PROVIDER_UNAVAILABLE` / `ROUTE_UNAVAILABLE` | Verify account and folder in Mini. Reconnect there if needed. A missing provider can leave skipped slots. |
| `MENU_PENDING` / `SCREENSHOT_ROUTE_CHANGED` / `IMPORTED_RULES` | Check enabled menu leaf, stable saved choices, screenshot defaults and Alt+Q. Resolve imports or pending previews deliberately. |
| `CANDIDATE_EXHAUSTED` / `SOURCE_FAILURE_LIMIT_REACHED` / `ATTEMPT_LIMIT_REACHED` | Check source eligibility, extension permission on redirect hosts and filter. Lower count or change source. Increasing retries cannot grant access. |
| `SITE_HTTP_ERROR` / `FIXTURE_DIGEST` | Check availability and correct deployed release. Registry validation is offline. Never disable a pin to accept changed bytes. |
| `LOCAL_PROOF_UNAVAILABLE` / `DOWNLOADS_DIRECTORY` | Confirm absolute path, no prompts or symlinks, write access and disk space. Image lookup prefers REDOWN_DOWNLOADS, then setup, then system default. |
| `PROVIDER_PROOF_UNAVAILABLE` / `OUTPUT_AMBIGUOUS` | Review actual provider objects and History by ID. Avoid repeating an uncertain save. |
| `TIME_LIMIT` / `POSITION_NOT_RESTORED` | Review partial coverage and scroll position before a shorter fresh run. |
| `RUN_LOCKED` / `STILL_FINALIZING` | Wait for the active worker. Check status and other launchers on the desktop. |
| `NO_PENDING_RECOVERY` / `IMAGE_REPLAY_UNSUPPORTED` | Verify lab and report family. Image markers need manual review. |
| `HASH_MISMATCH` / `PARTIAL_EXPORT` | Keep original folder intact. Recover missing files from a trusted backup. A partial snapshot cannot certify completion. |
| `INTERACTIVE_GRANT_REQUIRED` / `WRONG_ACCOUNT` | Use an interactive terminal or masked launcher prompt and the correct authorized independent Drive account. |

## Known discrepancies in this build

- The normal help and Start defaults describe journeys. Images default to count 2, startup 0 and History/output windows 150/30 seconds. Journeys use 5, 10 and 15/3. Bare rotation gets a two-hour budget only under the conditions in chapter 2.
- The older “Sequential Local experiment” example specifies kind and count alone. That plan leaves provider at all and routes empty. To isolate Local specify provider local and route general. A local viewport route can also override other requested providers in standalone image mode.
- The GUI headline advertises F9 pause. In manual image work it selects a target. Scroll fields can break Start, Daily and Acquire. Keep those fields at defaults and type image scroll flags directly.
- The older help synopsis suggests an export option in brackets. Brackets are notation. Image export is automatic. Journey export is a separate command. Some compatibility flags have no effect as listed in chapter 2.
- In the offline regression for an unknown attempt, the next slot did not receive the expected `RECONCILIATION_REQUIRED` reason. Do not count on automatic suspension. Stop and account for possible writes yourself.
