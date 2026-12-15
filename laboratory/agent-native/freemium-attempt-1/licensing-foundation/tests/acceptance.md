# Acceptance register
Actual command/target/commit, fixture, expected/observed result, evidence hash, PASS/FAIL/BLOCKED/NOT RUN. Never equate design or constraints with runtime qualification.
| ID | Required evidence |
|---|---|
| G01 | Exact authorized dev project, Stripe test mode, repo/branch, no added costs. |
| DB01 | Fresh local replay, private schema, RLS, no direct client grants, reviewed limited server access and security advisors. Partial dev readback already in environment-and-evidence.md; runtime access tests not run. |
| DB02 | Reject fourth occupied slot, duplicate key, live payment/event, mismatched owner/product, invalid lease intervals, test locks under contention. |
| L01 | Verified owner, wrong account denied, copied key/ID/nonce and replay denied, PKCE exact callback. |
| L02 | Authenticated paid test checkout exactly one license; unpaid, forged signature, wrong amount/account/product/price/mode rejected without changing existing license. |
| L03 | Duplicate/reordered events x500 and concurrent checkout; durable dedup, one license, duplicate payments reviewed; revoked license not resurrected. |
| L04 | 1/5/10/100 concurrent activations, at most 3 occupied slots; retry same key idempotent; race refresh/retire/refund/signing, lost responses, expired nonce, server time and rotation. |
| L05 | Restart/update same key; reinstall/new profile new key; retired slot blocked until last reserved expiry; lost installation self-service recovery. |
| L06 | 24h refresh/72h hard expiry, restart/sleep, valid cached offline, expired hold remote and Local unlimited; wrong claims/signature rejected. |
| L07 | Full refund zero once until known anniversary; dispute suspension; partial refund retains premium and flags review until cumulative full refund; definitive lost dispute revokes with same zero-until-next-period transition; conclusively never enrolled anchors at refund/loss date; uncertain historical anchor holds recovery. |
| R01 | Six independent 10-credit pools, unlimited Local, root/folder same pool, all remote routes classified, no Local fallback. |
| R02 | All owned replicas including Drive appDataFolder, lowest per pool, least-total remote reset date and later tie; uncertainty not absence. |
| R03 | Unique confirmed ID merge, retries, divergent journals and multi-installation concurrency; disclose global limitation. 100 local concurrent saves with 10 credits cannot authorize more than 10. |
| R04 | Ambiguous delivery retains reservation across restart and period boundary, definite failure releases once, verified success charges once. |
| R05 | UTC Jan31/Feb clamp/Mar31, missed months no carry, suspicious clock defers renewal. |
| R06 | Zero premium RData content reads, fenced late writes, metadata ownership, unrelated file untouched, cleanup failure independent. |
| REG01 | Actual installed before/after provider right-click, Alt+Q, routing, settings, reconnect, shelf, History, queue, existing notifications, Local. No inaccessible provider called PASS. |
| REL01 | Actual production artifact inspection, no test controls or secrets, hash, permissions, privacy, recovery, independent review. |
Handoff required even when incomplete. Appearance-first gate in WORK-ORDER is separate and mandatory. No ambiguous termination directive. All runtime tests remain NOT RUN.

## Foundation-04 additional acceptance
| ID | Required evidence |
|---|---|
| R07 | Corrupt ledger cannot gate Local; duplicate output ID with different provider/account/target/source identity is rejected; valid unrelated groups proceed. |
| R08 | Strict UTC date parsing; invalid dates/offsets rejected; inconsistent records quarantined; stale observations ignored without corrupting confirmed state. |
| R09 | Over-reserved merge holds existing promises, availability clamps at zero, new affected groups denied; no pursuit of perfect distributed quotas. |
| R10 | Real single-installation transactional persistence, 100 simultaneous requests, crash/restart/commit-unknown, no publication on unconfirmed reservation; existing queue/folder readiness unchanged. |
| T01 | Independent research clocks client/server; exact 24/72h boundaries, month end, missed months, rewind, skew, old-period pending, refund/retire; no actual system-clock mutation. |
| T02 | Customer package and production backend dependency inventory excludes mutable research clock, fake trust roots, test identities, time override commands/endpoints. |
| KIT01 | Research Kit classifies expected allowance/lease denial separately from actual transfer failures; exports test environment, simulated time and outcomes; existing diagnostics/Start/Stop/Export intact. |
Starter tests are isolated evidence only; installed transaction/clock integration, deployment and real provider tests remain NOT RUN. Canonical request: ../../CODEX-REQUEST.md (from this tests directory).
