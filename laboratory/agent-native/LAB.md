# Physical lab and continuity preparation

The [portable JSON Schema](lab-environment.schema.json) binds the actual OS, architecture, browser, profile class, provider tier and attempts to an exact package tree/hash and source. The local demonstrator runs two isolated Node probes with separate UUIDs, fixed 30-second caps, independent stdout digests and explicit unknown CPU/RAM measurements. It stores evidence in a new caller-chosen directory. It neither schedules other machines nor needs Chrome or live accounts.

```bash
python3 -B laboratory/agent-native/run-controlled.py "$runtime" /path/to/new/local-run
```

Use the same command with `python` and PowerShell path variables in a Windows checkout after the documented build. The pinned input and result cross-checks are the same. Only the Linux controlled run has been executed here. [Run envelope and retained results](evidence/portable-run/report.json)

## Proposed physical floor

| Stable ID | Target | Profile and load |
|---|---|---|
| win-16 | Windows / 16 GB / Chrome | Clean and persistent upgrade; reference and forced recovery |
| win-8a | Windows / 8 GB / Chrome | Clean and persistent upgrade; mainstream workloads |
| win-4 | Windows / 4 GB / Chrome | Clean and persistent upgrade; memory pressure and synthetic low disk |
| win-8b | Windows / 8 GB / Chrome | Clean and persistent upgrade; alternate drive and resolution |
| linux-a | Ubuntu LTS proposal / Chrome | Clean and persistent upgrade; reference and selected live runs |
| linux-b | Debian stable proposal / Chromium | Clean and persistent upgrade; resource and recovery comparisons |

Record actual OS and browser versions, CPU/RAM and bounded storage, display size/scale, install/channel, exact package hash, provider mode and applicable suite with per-case independent oracles. Browser distributions and support versions require owner selection. A runner must use each host's authorized profiles, never clone real customer credentials or connect the managed desktop profile. Treat Edge as a later matrix; any proposed Edge notice requires a proven incompatibility and qualified alternative.

The full applicable controlled regression suite belongs on every required machine, including first saves, persistent authentication, shortcuts, History/Queue/Downloads, notifications, upload-only, pre-existing download-only, roundtrip, recovery, resource pressure and concurrency. Track each missing case. Create three separately identified and authorized QA accounts per Cloudflare R2, Google Drive, OneDrive and Dropbox before live work. Separate scopes, provider paths, run IDs and transfer batches. Generate synthetic payloads with independent hashes, keep accounts and queues non-interfering, and compare reopened bytes and exact paths after upload/download. Label all other provider/machine cells open until run. Connected app access alone does not identify the dedicated QA accounts, paths or test permissions.

365-day test design: freeze a seed and scheduled events for restarts, connection loss/revocation, delayed callbacks, concurrent writes, storage/recovery faults, upgrades, short months and clock changes. Use disposable profiles and injected quota failures, never deliberate exhaustion of a real disk. Pair time simulation with repeated real-browser soak and owner-authorized long-term pilot. Measure throughput, CPU/RSS, read/write counts and unbounded resource growth, distinguishing cache retention from leaks. A simulated year does not establish actual future browser/provider compatibility.

## rdata.txt evidence and policy register

At the pinned runtime, the historical owner [continuity specification](../../11.25.2026/RDATA_CONTINUITY_SPECIFICATION.md) and [canonical acknowledgment template](../../11.25.2026/RDATA_ACKNOWLEDGMENT_TEMPLATE_V1.txt) are tracked. The [1.0.8 engineering report](../../1.0.8/ENGINEERING-REPORT.md) records no shipped ledger, serializer, Drive appData grant or paid authority. Campaign 001 searched the three copied runtime roots for exact filename, Drive appData keys and likely ledger phrases and found no implementation evidence. This is a bounded static search, not an all-history or behavior proof. Preserve the historical approved design while obtaining separate policy and scope approval for any future implementation.

| ID | Historical design | Open decision or isolated test |
|---|---|---|
| RD-01 | Same established entitlement, earliest validated compatible enrollment anchor; unrelated accounts never merged | Determine validated identity and time sources. Test Jan 31, leap year, clock rollback/jump, expired period, conflicting anchors and conclusive absence versus unavailable replicas. |
| RD-02 | Ten fixed pools across Basic and R2, no carryover, feature-first then group-general, one verified logical file per debit | Reconfirm commercial applicability. Test boundary counts, paid admission fences, stable replay IDs, 5 remaining minus 2 pending admits 3, late old-period settlement. |
| RD-03 | Durable local operational state, bounded valid compatible replicas and conditional sync, distinct authorized inside/outside placements | Verify versioned parser and ownership at exact provider IDs. Test corrupt/stale/divergent records, conservative lowest remaining per pool, unrelated same-name file, partial absence and explicit removal. |
| RD-04 | Conditional writes and serialized local reservation/settlement with original period and classification | Test crash after verified publication and before settlement, duplicate ACK, concurrency, stale/missing provider preconditions and bounded recovery. |
| RD-05 | Limited opaque state with disclosed removal, no credentials; presentation is derived | Review integrity, privacy, retention, scoped access, and trusted authority. Test decorative edit independence, template migration, no counters or user effects from maintenance, manifest/Lab exclusions. |
| RD-06 | Paid entitlement issuer remains authoritative and compatible verified paid state can restore | Verify issuer and expiry/revocation handling separately. The editable cloud replica cannot grant a paid term. |

## Customer continuity

Verify annual entitlement through the issuer, with Polar license validation as a candidate. Use an opaque entitlement reference, approved support case, artifact hash, exact profile/migration result and retention limit. Supabase/Postgres is a candidate for minimal case records, with narrowly scoped roles and row policies. Avoid storing raw license secrets, customer content or cloud tokens. No service was provisioned. [Polar license validation](https://polar.sh/docs/api-reference/license-keys/validate) · [Supabase row security](https://supabase.com/docs/guides/database/postgres/row-level-security)

Qualify supported Chrome Web Store private/enterprise channels first. Verify package signature and extension ID, existing OAuth redirect, storage/schema compatibility, persistent upgrade, recovery and return to the normal channel using the same test artifact and an approved migration checklist. Managed self-hosting depends on enterprise policy. Record unsupported rollback paths and preserve recovery before any customer migration. Keep distribution, customer terms and actual approval separate. [Chrome distribution](https://developer.chrome.com/docs/extensions/how-to/distribute) · [Chrome enterprise publishing](https://developer.chrome.com/docs/webstore/cws-enterprise)
