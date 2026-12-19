# Pilot 001 — Narrow-only human acceptance

Status: prepared, NOT_RUN. Runtime reference: ReDown 1.0.9, e4e780fe75459e76b57df8896e38a87fbc642e92. This folder is test material only. The original 4-bucket manifest was reduced to the existing 20 Narrow routes; no new destinations were invented. Generic account hints are intentional; select your authorized QA account in the import UI. Public/private bucket labels describe the original fixture intent, not an assertion of current public access. Never change bucket visibility.

## Before starting

Use an authorized disposable Chrome QA profile, not your daily profile. Build the pinned runtime using the normal build. Do not bypass managed Chrome policy. The existing installed Shelf baseline is a prerequisite to formal parity qualification; if it cannot be run, record BLOCKED. Confirm the four existing buckets are the QA buckets, and use only synthetic non-sensitive images. No new bucket creation, permission change, or credential sharing is authorized. Export the old QA menu if it matters. Have enough QA storage/quota for 24 distinct saves; do not alter production limits.

Use `make-fixtures.py` to generate a deterministic source page and 24 distinct PNGs with known SHA-256. Run from this directory: `python make-fixtures.py`. Serve the generated directory via an already-approved HTTPS fixture origin (e.g. the existing authorized public QA sources hosting); do not expose the private buckets. Owner and replay runners use the same bytes but separate run-specific filenames/isolated destination snapshots or clean QA runs. Verify source hashes before use. If no approved origin is available, stop; do not assume a remote browser can access local files.

## Manual steps (run in this order)

1. Start the pinned extension in the isolated profile. Open Shelf, connect Cloudflare if necessary, complete OAuth yourself, and confirm the exact QA account. Capture starting History, counter, bucket contents and version. Do not export credentials.
2. Locate **Portable Menu Manifests**. Click **Import Menu Manifest** and choose `narrow-only.json`. Check the draft shows 0 Simple, 20 Narrow, 0 Depth, four buckets. Do not apply yet.
3. In Account Mapping, explicitly select the correct authorized account for each slot. Select **Restore saved menu and preferences** (disposable profile only). Click **Check / refresh bindings and preview changes**. Require 20/20 exact physical locations ready, and inspect ancestor Save here permission results. Do not approve remote creation or partial restoration. If any target is not ready, stop and capture it.
4. Click **Apply imported menu**, approve the local restore confirmation, and record the status. Require durable configuration and native menu acknowledgement; if acknowledgement is pending, record it before any recovery. Reopen Shelf and verify Narrow-only configuration. Simple/Depth destination actions must be absent; built-in Local and unrelated standard provider actions need not disappear. Close Shelf.
5. Open the approved fixture page. For every row below, right-click its corresponding image, follow the real ReDown Narrow menu through the exact bucket and folder path, and click the intended save action (including Save here if that is the visible terminal action). Use one native click; no direct API save, retry or alternative destination. Record the visible menu chain and notice. Verify the object independently in the exact bucket/prefix, comparing bytes/SHA-256 with the source. Require one successful History record and one appropriate success notice, no duplicate or misroute, and counter +1 if the current documented counter applies to that action. Check the other QA targets for the unique filename. Stop at first severe mismatch and capture evidence; ordinary per-case failures remain visible.
6. Close and reopen the context menu between cases; test both Shared folders separately in each bucket. Do not treat an ancestor Save here entry as an extra configured destination: record any such native actions separately and leave their save coverage NOT_RUN in this first pilot.
7. Restart Chrome normally (same QA profile), verify the menu still matches, then use the four `repeat-1.png` through `repeat-4.png` images to save to each bucket's Inbox once. Recheck destination, hash, notice, History and counter. This gives 20 first saves + 4 restart saves, not exhaustive Narrow coverage.
8. Record PASS/FAIL/BLOCKED/NOT_RUN per case. A screenshot of success is insufficient. Retain independent readback and native input evidence. Do not fix, reconcile or silently retry a failed case before recording it. Restore the QA profile only after collecting final evidence; do not delete remote objects automatically.

## Route matrix (exact destinations; display labels may differ, map from actual native menu)

| Route ID / asset basename | Bucket | Prefix |
|---|---|---|
| qa-4b-narrow-1-0 | redown-qa-public-a | `QA/Inbox/` |
| qa-4b-narrow-1-1 | redown-qa-public-a | `QA/Images/Shared/` |
| qa-4b-narrow-1-2 | redown-qa-public-a | `QA/Documents/Shared/` |
| qa-4b-narrow-1-3 | redown-qa-public-a | `QA/Archive/2026/November/Final/` |
| qa-4b-narrow-1-4 | redown-qa-public-a | `QA/Mixed Case/Ready to Save/` |
| qa-4b-narrow-2-0 | redown-qa-private-a | `QA/Inbox/` |
| qa-4b-narrow-2-1 | redown-qa-private-a | `QA/Images/Shared/` |
| qa-4b-narrow-2-2 | redown-qa-private-a | `QA/Documents/Shared/` |
| qa-4b-narrow-2-3 | redown-qa-private-a | `QA/Archive/2026/November/Final/` |
| qa-4b-narrow-2-4 | redown-qa-private-a | `QA/Mixed Case/Ready to Save/` |
| qa-4b-narrow-3-0 | redown-qa-public-b | `QA/Inbox/` |
| qa-4b-narrow-3-1 | redown-qa-public-b | `QA/Images/Shared/` |
| qa-4b-narrow-3-2 | redown-qa-public-b | `QA/Documents/Shared/` |
| qa-4b-narrow-3-3 | redown-qa-public-b | `QA/Archive/2026/November/Final/` |
| qa-4b-narrow-3-4 | redown-qa-public-b | `QA/Mixed Case/Ready to Save/` |
| qa-4b-narrow-4-0 | redown-qa-private-b | `QA/Inbox/` |
| qa-4b-narrow-4-1 | redown-qa-private-b | `QA/Images/Shared/` |
| qa-4b-narrow-4-2 | redown-qa-private-b | `QA/Documents/Shared/` |
| qa-4b-narrow-4-3 | redown-qa-private-b | `QA/Archive/2026/November/Final/` |
| qa-4b-narrow-4-4 | redown-qa-private-b | `QA/Mixed Case/Ready to Save/` |

## Owner receipt

Record: runtime SHA, extension version, OS/Chrome, approved fixture origin, QA account alias (redacted), manifest SHA-256, 20/20 readiness, actual menu paths, route ID, source SHA-256, exact object key and independent readback SHA-256, operation/History ID where available, notice count, counter before/after, observed result, screenshot/evidence path, timing, status and reason. Keep owner evidence local or in approved QA storage, not in public Git. Record manual acceptance before declaring GUI replay parity.

## Gates

Human acceptance -> repeat identical journey via native-capable TinyFish/desktop adapter -> map Python equivalent and prove same outcome -> map production API equivalent and prove same outcome -> broaden controlled Python cases. Report unsupported surfaces explicitly; no synthetic callback can count as native input. No product changes, Main merge, publication or TinyFish paid run is authorized by this file.
