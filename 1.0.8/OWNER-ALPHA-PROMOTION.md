# ReDown 1.0.8 — owner-approved alpha promotion

December 4, 2026 (US Central). Owner reported Experiment 19 working after reconnecting once and explicitly requested promotion to main. Runtime pinned to 2b7b28c458534702415be1c12ad552ac1a6f2d76. Long-duration, worker restart and full-suite acceptance remain open; this is an alpha, not proof of permanent authorization. Notification overlap (Welcome covering First Cloud) is a separate known issue and was not changed.

Previous main 393a429771fec9813c2151d5507b8ec29b65c1b0 (Chrome 0.3.23) is preserved at `backup/main-0.3.23-before-1.0.8` and as the first parent of the promotion merge. Main and the candidate diverged; use the accepted candidate tree intentionally, rather than mixing incompatible old runtime changes. Both histories remain reachable. Experimental branches remain intact.

## Ready-to-install ZIP

The Package ready-to-install ReDown workflow builds the actual extension and uploads `ReDown-ready-to-install` as a GitHub Actions artifact. Download the artifact ZIP from the successful run on main. It contains the unpacked extension at its root, not the GitHub source tree. No Git, Node or npm is needed for recipients. Extract to a permanent folder, open chrome://extensions, enable Developer mode, click Load unpacked and select the folder containing manifest.json. Connect your own cloud accounts. No user credentials are packaged by the workflow.

Source-code ZIP from GitHub's Code menu is not the installable ZIP. A GitHub Actions artifact normally requires a signed-in GitHub account and expires. Distribute a verified downloaded artifact separately if needed. The workflow checks manifest identity and key entrypoints; it does not perform live OAuth acceptance. Build and artifact availability must be verified in the actual run.

Rollback: restore the old main tree via a reviewed revert commit; avoid force-push. For testing, checkout the backup branch or pinned candidate.


## Public pre-release packaging

The exact promotion commit cbf13062 succeeded in packaging run 47485312826 (artifact 15917882929, 17,769,155 bytes). The separate Deterministic engine tests run 47483997922 failed; Windows case 83 passed, unit and screenshot-browser jobs failed. Owner requested a public release. The one-shot publish workflow reuses the pinned successful artifact, validates its manifest and build revision, attaches a checksum, and publishes v1.0.8-alpha.1 only if absent. It does not rebuild or modify runtime. Release publication requires a successful workflow and must be verified separately.
