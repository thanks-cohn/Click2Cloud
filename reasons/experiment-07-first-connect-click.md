# Experiment 07 — Basic provider first-click preservation

Baseline runtime: 65356b6 (owner-observed Google Drive folder save). Documentation baseline: 2c9f579. Symptom: sometimes first Connect click appears ineffective, second click needed, across all three Basic providers.

## Source-derived hypothesis and evidence
The Basic cards already send auth.connect/reconnect through the trusted background API. The app's renderRemotes() replaces main.innerHTML and reattaches the same Basic card stack. It is invoked on window focus, initial session/config completion, appearance completion and Cloudflare status events. Reusing the same DOM object does not guarantee a pointer sequence survives a detach/reinsert. A first click that focuses Shelf can race an asynchronous refresh; if refresh lands between pointerdown and pointerup, the actual click handler may never run. This is a demonstrated UI vulnerability shared by all three Basic providers, not proof it explains every observed double-click.

| ID | Situation | Baseline | Experiment 07 |
|---|---|---|---|
| K01 | First Remotes render / re-entry from another view | Mount Basic cards | Same |
| K02 | Remotes refresh with stack already mounted | Detach/reinsert stack | Keep stack connected; replace surrounding siblings only |
| K03 | Refresh between pointerdown and pointerup | Can lose click before auth dispatch | Same Basic button remains live |
| K04 | Refresh of Cloudflare/recovery panel | Rebuild | Rebuild surrounding markup and rebind same existing controls |
| K05 | Basic click delivered | Existing message/auth pipeline | Unchanged |
| K06 | Cancel/explicit retry/logout/identity fence | Existing auth logic | Unchanged |
| K07 | Screenshot routing, folder creation and recent grant | Exp06 | Unchanged |

## Executed evidence
On local container Chromium using Python Playwright, ran the production replacement helper (same source as committed) against a minimal modeled Remotes DOM and actual mouse input. Forced one refresh between mouse-down and mouse-up for each Google, Dropbox, OneDrive control. Baseline: calls=[], removed=3, tail=3, focus=onedrive. Candidate: calls=[google,dropbox,onedrive], removed=0, tail=3, focus=onedrive. Result: reproduced mechanism 0/3 clicks delivered baseline, 3/3 candidate; surrounding content refreshed in both. This is not a packaged extension nor a real browser OAuth test. A runnable Node/Playwright reproduction is included as scripts/test-remotes-first-click-browser.mjs; that particular wrapper has not been run here. Full clone/build unavailable: container git ls-remote failed DNS resolution for github.com. No claims of full suite, installed Chrome, consent success or production acceptance.

## Change and constraints
extension/replace-remotes.mjs adds narrow DOM update helper; extension/app.mjs calls it only in renderRemotes and mounts Basic stack only on fresh page. No auth changes, no popup retries or artificial click synthesis, no changes to screenshot default, manifests, folder delivery, right-click registration or provider adapters. Existing focus restoration and surrounding connection/recovery binding preserved. Potential regressions: layout or main-page assumptions, surrounding panel controls remain rebuilt, behavior after real navigation, Chrome native focus/consent behavior and unrelated stale login/session issues. Test both startup and window focus, returning from other tabs, refresh/reconnect and cancellation, inspect Cloudflare panel, all three real providers. If symptom persists, distinguish actual click dispatch vs API response/native popup before next graft. Preserve this knowledge even if reverted.

## Verdict
Mechanism reproduced and isolated fix passed 3/3 fixture pointer sequences. Real double-Connect owner acceptance pending; do not mark solved until one deliberate click per provider starts necessary consent or completes silent authorization, and successful folder saves remain functional. Baseline reference: 65356b6; no Codex run.

## Owner field result — December 3, 2026

Owner built 0828ed1 on Windows using the existing REDOWN-FOLDER-LAB checkout and reported “perfectit works” in response to the single-click Connect qualification. Record as owner-confirmed improvement/success for the reported double-Connect symptom, not exhaustive provider-by-provider acceptance: exact provider permutations, repeated runs, fresh profiles, cancellation, reconnect and long-term regressions were not independently documented. Codex should independently audit the source, reproduce the UI race and qualify the installed extension before elevating this result to a fully proven acceptance baseline. Preserve the owner-confirmed build as a rollback reference.

#needs-codex-approval #no-further-issues-not-proven-yet
