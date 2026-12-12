# Mini 0.1.10 • observation handbook and change ledger

Acquired 2026-12-12. Authority is laboratory/CODEX_CAMPAIGN_XIII_PHYSICAL_TELEMETRY.md at 49aef7758fee4a91ed5daefd1ac5d5a1565e61ec. The older root Campaign XII.3 instructions describe the donor. Compare campaign12/XII.3.md and evidence/campaign-xii/0.1.9. Preserve those receipts. Stage history is available with git log -p on this file. Each ledger ID indexes source fingerprints, symbol and event lines, tests and gaps in knowledge.json. Use python knowledge.py TERM or --check from this directory. A fingerprint binds an observation to code, never to a live outcome.

## A0 • before changes • J00–15

Git comparison against 4ee8886e showed only the work order. Rebuilt 0.1.9 archive matched 1c4f7c4b80bc75976fc765182303989abe59280e9a7bda2fb8dd84f3aabc9b65. Node 24.22.1 passed 109/109 controlled cases (base.log). Chromium 155 managed ExtensionInstallBlocklist * refused Shelf, ERR_BLOCKED_BY_CLIENT. No install override. Chrome account authorization is independent of connector access.

    native selection → revision + acknowledged leaf + epoch → bounded acquisition
    command → one worker ticket → watched document → snapshot → PNG
    either → operations.run → serialized journal → immutable output list
             ↳ Local marked download → search → ID, source and size evidence
             ↳ Google scoped parent → session → checkpoint → PUT → readback
    update → badge / popup → storage change → Shelf render

worker.start registers onInstalled/onStartup for menu projection, panel behavior and reconciliation. Even a read can cold-start passive Google restore, folder preparation and remote reconciliation. api.status lists journal, config, assignments and cached readiness. operations.list and diagnostics read receipts, console redacts. Explicit operations.reconcile(true) can settle rows and menu.reconcile projects native items. Shelf refresh reacts to storage and pending work. Close Shelf during J10 passive arm. No polling, debugger or attached collector. A browser download event can wake reconciliation even for unrelated files. No capture of those files.

config.read owns redown-mini.config.v1 (menu and screenshot revisions, draft, undo). portable and menu-preferences validate imported rules separately. destinations resolves provider and account choices. Browser checks active tab, URL and navigation. At 32 MiB per decoded acquisition, memory includes additional base64, digest and Chrome copies. Admission counters Local 24, Google 12, screenshot 4 bound pending work. Local and Google acquisitions each have two slots, screenshot one. Screenshot releases admission after Local work while up to four groups can remain on Drive. Google publishes and verifies through two shared slots. No fairness guarantee across worker restarts. redown-mini.operations.v1 retains 100 rows, evicts first resolved row, refuses saturation and fences nonlocal unresolved lanes at 25. A prepared source lost on restart fails without retry. Uncertain submission needs read-only observation. Local truncated prefix evidence alone cannot prove disk bytes.

J10 owner report is unresolved. Capture busy may create a rejected journal row, queue full precedes journal. Release follows preparation, 550 ms pace starts at capture return. Existing post-flight reconcile can change visible evidence without another dispatch. Test five attempts, untouched 30 s then separate quiet, refresh and new-frame arms. Compare independent file observations with output IDs, source hash and decision time. Do not infer old writes from History appearing later. No guard change warranted.

## R1 • recorder design • J20–27, J29–31

One worker writer per profile. Separate IndexedDB redown-mini.recordings.v1 with session metadata and append-only sequence records. No History eviction, provider writes, token storage, permissions or transmitted telemetry. Budget before measurement is 8 sessions × 20000 events, detail curtailed at 16000, 512 queued events, 128 per commit. Target controlled p95 overhead under 50 ms per operation and no changed dispositions. Bounded export through pages. Stop closes admission, waits at most 15 s for known operations. Sleep defers finalization to next wake. Worker restart implies possible lost tail. Preserve every acquired file. Roll back by reloading 0.1.9 after export. It ignores the separate store.
