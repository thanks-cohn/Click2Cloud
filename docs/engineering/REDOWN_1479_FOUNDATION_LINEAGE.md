# ReDown — 1479 Foundation Lineage and Base V3

**Permanent engineering reference · 2026-12-02 · Tinker & Co. / ReDown**

## Decision record

The owner designates ReDown **3.34.9 as Base V3**, the next major permanent development foundation. The reason is specific: Local saving now works without a connected remote, according to the owner's physical Windows field report and installed Chrome fixtures. Local and cloud operations can coexist without replacing the established save engines. The owner describes the 1–4–7–9 sequence as broadly successful; preserve all four exact runtime references for regression investigation, maintenance and rollback.

Base V3 is a development baseline, not a declaration that every physical/live acceptance case passed or that public distribution has occurred. The known remaining issue is the no-remote Automatic screenshot default: Local delivery works when selected explicitly, but the automatic selection does not yet default to Local. Version 3.35 is the separate development candidate for that correction and portable Screenshot Manifest tooling.

## Lineage at a glance

| Checkpoint | Exact runtime (short) | Engineering tests passed | Signature capability | Status |
| --- | --- | ---: | --- | --- |
| 3.34.1 | f8e0e6c | 927 | First-save reliability and provider independence | Historical reference |
| 3.34.4 | 9a77553 | 939 | Storage resilience, recovery, Connect and Shelf improvements | Historical reference |
| 3.34.7 | 0a494b7 | 958 | Distinct Basic cloud destinations and safe fallback | Previous major reference |
| 3.34.9 | 6ceba9d | 967 | Independent Local delivery and Downloads | Current major baseline — Base V3 |

The 1479 lineage is a curated sequence, not a claim that every intermediate version is invalid or that test totals alone prove reliability. The four runtimes are preserved as exact source checkpoints. Earlier historical labels include the original 0.3.24 foundation, the safe 0.3.32.7 Alpha and Base V2 (.7+2), remembered for all-provider remote screenshots. Those labels are not renumbered; this register does not independently verify their tag objects. 3.34.5 existed as a development candidate but is not a 1479 foundation reference.

## 1 — 3.34.1: Functionality-first reliability

- Exact runtime: `f8e0e6cbdabd4962eaa53645662dd7844fe34df9`
- Reference: [reference/redown-3.34.1](https://github.com/thanks-cohn/Click2Cloud/tree/reference/redown-3.34.1)
- Package: 244 files, 811,579 bytes; SHA-256 `cbfce4ff37bcf036735000b49acf226a559acb6a829f92c813aacdbbadc4b492`.
- Engineering qualification: 927/927. Archived exact predecessors passed 925 (0.3.32.9) and 921 (Base V2) in the recorded comparison.

### Why it matters
The functionality-first release established first-save continuation and stronger provider isolation. Installed Linux Chrome fixtures exercised all five login-order scenarios, R2 root and screenshot writes, original Google save continuation after a recoverable authorization response, retained Worker compatibility, and healthy Basic operations during held Cloudflare refresh or delivery. Native Simple/Narrow/Depth, screenshot commands, Queue, History, previews and upgrades were tested at the documented boundaries. It is the reference for diagnosing first-click failure, unexpected extension tabs, R2 setup dependencies, and older profile compatibility.

### Evidence limits
The archive calls this a legacy candidate with installed Linux fixture qualification. Live Google consent, Windows-specific behavior, some overlap and fault scenarios were not tested in that run. The original live Google error was not conclusively reproduced. The owner now recalls the edition favorably; do not retroactively turn that recollection into a complete historical acceptance matrix.

Source: [qualification audit and package](https://github.com/thanks-cohn/Click2Cloud/blob/codex/redown-0.3.34-functionality-first/codex/redown-0.3.34-functionality-first/AUDIT.md).

## 4 — 3.34.4: Storage resilience and recovery

- Exact runtime: `9a7755305fe7b718d89eff92732512ad0d200a61`
- Reference: [reference/redown-3.34.4](https://github.com/thanks-cohn/Click2Cloud/tree/reference/redown-3.34.4)
- Package: 247 entries, 820,019 bytes; SHA-256 `d0ceb6685d8bf12e35e1d7e44b7a3e619d5008453b02af3b2d8db86f53d499e1`.
- Engineering qualification: 939 passed. Exact archive reproduction was subsequently verified during 3.34.7 baseline qualification.

### Why it matters
Added `unlimitedStorage`, stale-handle reopening, bounded Connect replacement/cleanup, logout fencing, Dropbox 409 diagnosis and measured Shelf layout improvement. Existing API schemas and browser command registration were preserved. Research into Shortcuts, Local and universal Downloads did not add those production routes. Use this reference for storage eviction/recovery, configuration continuity, provider connection lifecycle, and the boundary before production Local delivery.

### Evidence limits
The archived release has partial qualification. The original Windows storage cause and Dropbox 409 remained unresolved; genuine consent and one-click authorization replacement required physical testing. The owner regards it as a useful working reference, not a guarantee of every behavior.

Sources: [deliverables and package](https://github.com/thanks-cohn/Click2Cloud/blob/codex/redown-3.34.4/codex/redown-3.34.4/DELIVERABLES.md); [later exact archive verification](https://github.com/thanks-cohn/Click2Cloud/blob/90480ccb59b7f378771987b52a5f3ca7cc432925/codex/redown-3.34.7-part-1-cloud-destinations/AUDIT.md).

## 7 — 3.34.7: Distinct cloud destinations

- Exact runtime: `0a494b7dbbe7d83e0ebe7e4829c9867d40009ada`
- Reference: [baseline/redown-3.34.7](https://github.com/thanks-cohn/Click2Cloud/tree/baseline/redown-3.34.7)
- Evidence: `90480ccb59b7f378771987b52a5f3ca7cc432925`
- Package: 248 files, 829,744 bytes; SHA-256 `ebb0338d19ff952e5f93ee817080a40fdeb3c6ed1086c4da1d605e8933415490`.
- Engineering qualification: 958 passed, zero failed/skipped/canceled.

### Why it matters
General Cloud and ReDown Folder became separate canonical Basic provider/account destination intents. Automatic screenshots prefer the verified ReDown folder, with safe same-account General Cloud fallback. The implementation retains requested intent versus actual publication identity, prevents duplicate publications under convergent intents, and fences uncertain remote writes to reconciliation rather than blindly replaying. Installed fixtures exercised all three Basic providers, real native selection, held preparation, lost acknowledgments, restart and three populated .4 upgrades. R2, existing previews, Queue and History were protected. Use this reference to investigate cloud destination identity, folder preparation, fallback, lost acknowledgments and duplicate writes.

### Owner field report and limits
The owner reported successful saving once authenticated, a slight initial delay, unwanted extra destination nesting and a Google Drive Connect recovery problem following canceled authorization. OneDrive reconnect worked. A Chrome crash produced three local dumps; a reduced-tab repeat did not reproduce it. Causation and exact loaded build during that crash were not established. The archived audit lists Windows/live checks as not run; the subsequent owner report is useful but not a complete signed matrix. Native Dropbox/OneDrive final writes can remain unresolved if trustworthy acknowledgment or original publication proof is missing. Never infer nonpublication from timeout. The baseline did not implement a production subscription debit ledger.

Sources: [audit](https://github.com/thanks-cohn/Click2Cloud/blob/90480ccb59b7f378771987b52a5f3ca7cc432925/codex/redown-3.34.7-part-1-cloud-destinations/AUDIT.md); [deliverables](https://github.com/thanks-cohn/Click2Cloud/blob/90480ccb59b7f378771987b52a5f3ca7cc432925/codex/redown-3.34.7-part-1-cloud-destinations/DELIVERABLES.md).

## 9 — 3.34.9: Base V3, independent Local and Remote

- Exact runtime: `6ceba9dc6c6e31545028398dac43345afb4c82b2`
- Permanent pin: [base-v3](https://github.com/thanks-cohn/Click2Cloud/tree/base-v3)
- Reference alias: [baseline/redown-3.34.9](https://github.com/thanks-cohn/Click2Cloud/tree/baseline/redown-3.34.9)
- Evidence: `80dbd1b72186cc4254795aabf3dd660812d67750`
- Package: 250 files, 837,959 bytes; SHA-256 `a6d201db98045935bb993b09fdb523e8cef0c40ff3f605994b800374a8a1f6c0`.
- Engineering qualification: 967 passed, zero failed/skipped/canceled; exact archive reproducible byte for byte; unchanged extension ID and permissions.

### Why this is the next major base
The owner reports excellent functionality even when no remote is connected. The release solved the principal Local independence problem without a general initialization rewrite. Local right-click and explicit Local screenshots worked in installed virgin Chrome, after logout and after restart; actual native bytes were verified. Local operations have separate Downloads records (30 per page), independent from remote History. Local output does not count as a remote verification and remains eligible during a controlled exhausted-remote scenario. The audit explicitly notes that no production freemium allowance ledger existed in the inherited runtime: do not confuse tested accounting isolation with a deployed billing implementation. Flat Basic actions now use Settings for ordinary right-click destinations while screenshot rules retain independent selection. Controlled Google cancellation/reconnect, timeout and late-result fencing passed; OneDrive and Dropbox retained their native auth flows. Three populated .7 profile upgrades passed. R2, media, Queue and History were regression-tested.

### Remaining limits and known issue
The owner reports that everything works well except Automatic screenshots do not default to Local without remotes. This is the immediate 3.35 correction; explicit Local capture and delivery are not the same as automatic selection. The archived audit still leaves actual Windows/live provider acceptance and the genuine Google sign-in/cancel window as owner checks. The broad owner success report does not prove every individual live case. Chrome owns its Google identity request queue; the app cannot claim to cancel a native session without a supported handle. The inherited HTTPS source-read ceiling is 32 MiB; Chrome download metadata is last-known location, not a guarantee the file still exists. Unknown dispatch remains unconfirmed rather than blindly reissued.

Sources: [audit](https://github.com/thanks-cohn/Click2Cloud/blob/80dbd1b72186cc4254795aabf3dd660812d67750/codex/redown-3.34.9/AUDIT.md); [deliverables](https://github.com/thanks-cohn/Click2Cloud/blob/80dbd1b72186cc4254795aabf3dd660812d67750/codex/redown-3.34.9/DELIVERABLES.md); [exact ZIP](https://github.com/thanks-cohn/Click2Cloud/raw/80dbd1b72186cc4254795aabf3dd660812d67750/codex/redown-3.34.9/package/redown-3.34.9-6ceba9d.zip).

## Permanent reference and release policy

- Never advance a baseline branch or silently replace its package. The full runtime SHA and artifact hash are authoritative; a branch is a convenient reference, not an immutable Git tag. This register and the base-v3 branch are separate from development.
- Every significant edition must record its exact runtime SHA, evidence commit or source, artifact hash and inventory, test environment and counts, actual owner acceptance results, new capabilities, known limitations, rollback reference and affected components.
- Distinguish fixture, installed browser, physical Windows/live provider, and public distribution evidence. A passing test count is not a release signoff. Promote a new major base only following owner approval and preservation of its predecessor.
- Investigate regressions at the nearest relevant reference; compare exact runtime and artifact evidence rather than guessing by version label. Prefer targeted repairs, stable API contracts and additive changes. Preserve original account boundaries and uncertain-operation fences.
- For rollback, use a separate disposable profile or a backup of the matching unpacked path and profile. Do not assume a newer migrated profile can safely downgrade; reverting extension files cannot undo cloud writes.
- Build/replay with the exact runtime from its own reference, existing extension identity, supported Node version and recorded package commands. Preserve production user data, permissions and verified receipts. No unrelated redesign.
- Base V3 is the starting point for 3.35: [development branch](https://github.com/thanks-cohn/Click2Cloud/tree/codex/redown-3.35-screenshot-default-and-manifest). Scope: Automatic Local screenshot fallback when genuinely no remote is available, portable screenshot configuration import/export and reusable scripted customer journeys. Do not claim these planned additions have been delivered.

**Engineering principle:** Repair, preserve and extend. Each reference point is a record of what worked, what changed, and what is still unknown.
