# GUI operation

[ReDown research manual](README.md) · [Reports and verification](08-REPORTS-AND-VERIFICATION.md)

Launch `python research.py gui` or a wrapper without arguments. Read the kit and Mini versions and Reports path first. Keep only one operator active.

## Run an image campaign

1. In **Image campaign console** enter Min delay (s) `0.25`, Max delay (s) `1.5` and Seed `13`.
2. In the bottom **Research Console** input enter `run --url https://redown-research-lab.pages.dev/ --local --viewport-screenshots --count 2 --preview`. Press Enter or **Execute**. Confirm the two-view cap, route selection and effective timing. Zero ordinary slots is expected.
3. Repeat the command without preview when ready. The launcher minimizes for executing image plans. Use Stop or hold F8. After cleanup enter `campaigns export latest` for paths.

Console timing fields fill missing image flags per group. With a global block they fill only that block. Explicit text wins. Blank bounds leave pacing off unless supplied in the command. A blank seed or the unchanged 13 leaves the planner default. Values persist in the window. Other form fields do not supply image URLs, destinations, scrolling or counts to typed commands. Enter those flags explicitly. Use quotes around paths. Shell pipes, substitutions and redirects are unavailable.

## Configure journey controls

| Control | Effect |
|---|---|
| Connection mode | Already Connected or Fresh Connection → `--connection-mode`. Select the actual starting state. |
| Campaign workload | Research rotation, Rounded Campaign, Standard — Full Campaign, All Journeys, Smoke Test and Extended Stress Testing select rotation, rounded, standard, all, smoke and stress profiles. Local A14 invokes acquire with all kinds. Check Provider and route separately. |
| Select Individual Journeys | Filter by ID, title or tier. Toggle checkboxes or use Select all, Clear and Done. Run Selected Journeys sends sorted journey IDs. |
| Custom Python Journey | Choose a compatible legacy site. Enter `load example.py`, review script, contract and digest before accepting the trust dialog. Run Custom Journey supplies file and trust hash. |
| Website navigation / Startup delay (seconds) | Automatic or manual and initial handoff delay (10). Manual requires focus during the delay. |
| Minimize launcher upon starting | Checked by default. Clear to request `--no-minimize` for journeys. |
| Research website | Persists site selection and displays abbreviated URL. Add requests name and HTTPS URL plus confirmation. Edit updates custom sites or adds a new entry for a built-in. Remove confirms removal of a custom entry. |
| Images / Passes / Active seconds / Handoff s | Count 5, blank passes, 7200 active seconds and timeout 10. Clear active seconds and enter 1 pass for a single pass. |
| Scroll px / Scroll delay / Continuation | Leave empty, empty and none for journey buttons. Nondefault values inject image flags into incompatible button commands. Type these options in an image command instead. |
| Provider / Action | All, Local, Google Drive, Dropbox, OneDrive and All, Right-click only, Screenshots only, Originals only, Thumbnails only map to journey selectors. |
| Inspect | Check the focused catalog using delay and handoff timeout. |
| Start / Run All Journeys | Start selected workload using the form. Full Journey Suite forces profile all but retains filters. Set both filters to All for full scope. |
| Daily | Launch daily with current destination (initially general), count, filters, limits, website and optional witness. |
| Acquire | Select Destination (route), Representation (all, original, thumbnail or screenshot), Count and optional separate Drive witness. Preview checks A14. Start closes the dialog and executes. Count, route and witness selections are shared with other controls. Quick actions use automatic navigation by default. |
| Pause / Resume / Stop | Journey control. F9 toggles journey pause. Resume can minimize again. Stop requests cleanup. Closing while running requests stop, then close again when finished. |
| Status and restore warning | Read progress and any unresolved run ID. Follow chapter 9 before new work. |
| Copy / Clear | Copy console content to clipboard or clear visible text. Protect clipboard contents. Up and Down recall up to 50 simple administrative commands, not arbitrary previous campaigns. |
| Export Latest / Choose Run | Journey exports. Check the run ID, UTC time, status and passes. Select an available row, Export selected and pick an unused JSON name, or Cancel. Missing and partial runs may appear. |
| Open Reports Folder | Open journey reports in the system file manager. Image reports are in the sibling image-runs folder. |

For a first journey choose Research rotation, Local, Originals only, Images 1, Passes 1 and clear Active seconds. Keep scroll controls at defaults. **Start** can exercise both Local routes. For just General Downloads choose Acquire, general, original, Count 1 and Preview first.

## Setup tabs

**Downloads** → Choose dedicated Downloads directory. Select the existing Chrome folder. **Timing** stores Retry interval (10s), Readiness timeout (120s), Retries after a confirmed failed setting change (2) and Installed Chrome version. Save writes installation.json and applies setup.json in the lab. Closing before Save discards edits.

**Independent Drive verification** is optional. Supply the permission ID of the test account, My Drive root ID, optional distinct managed redown folder ID and an existing ReDown test file ID with a visible checksum in an authorized parent. Check Dedicated authorized test account and exclusive time slot only when true. Allow read-only screenshot content verification if intended. Prompt for independent grant on this launch requests the separate witness for eligible work. Save before **Test saved Drive visibility**. Use only an authorized separate read-only grant at the masked prompt. **Reconcile recorder export** asks for the private report then the completed JSON recording.

For CLI setup save this as installation.json after changing the absolute folder (on Windows use forward slashes such as `C:/Lab/Downloads`). Run the setup example in chapter 4. It replaces the saved configuration. Keep any existing witness settings you need.

```json
{"downloads":"/home/operator/Downloads","dedicated":true,"confirmed":true,"mode":"unknown","timing":{"retry":"10s","readiness_timeout":"120s","max_retries":2}}
```

Other accepted top-level keys are identity, version, routes, drive, driveFreeBytes, qualification, chrome and witness. Mode accepts saved, paused, imported or unknown. Use timing names with underscores. Confirmed witness keys are account, root, folder, probe, exclusive and content. Never store grants in setup.

Custom scripts run with full OS privileges. The bundled example uses `run(sdk)` and `sdk.action("assert_site")`. Its same-stem contract declares API 1, custom ID, title, run entrypoint, 1–600 second timeout, actions-v1 evidence, expected result, fixtures, providers (local or google), no requirements and permitted actions (assert_site, native, screenshot, settings). Use standard library only, at most 32 SDK calls, 128 KiB script and 16 KiB contract. Editing either changes the trust digest. A script pass confirms SDK execution only.
