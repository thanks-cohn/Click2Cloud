# Campaign VI research handoff

Start with the [Current Version](CURRENT-VERSION.md), the [owner’s work order](../CODEX_CAMPAIGN_VI_COMPOUNDING_TRANSPARENCY.md) and the [canonical issue register](../../bugs-and-issues/README.md). The incoming .18 handoff is `664350c464d4d73dadc7f68d9736427c1101abad`. The identity commit `60fadf284a690db606868045a1b62736b7fc0c55` changes nine literals on eight lines in five files. The package builds from that commit. The full suite ran on `0476973ac2947d0ea372282b8c922e6cfff71fd7` with the two current workings hashes and current reliability-map version updated. The incoming .18 runtime-only commit lacks the matching .18 reference updates, so its two document assertions failed. The full suite on the actual .18 handoff passed. [Package parity](evidence/campaign-vi/protected-parity.json) · [Runtime gates](evidence/campaign-vi/runtime-gates.json)

## P0 partial appearance recovery

The owner reported repeated partial recovery with roughly 3 GB free. The supplied receipt reports READABLE, PACKAGED_LOCAL_RECOVERY, confirmed configuration and native ACK, and an appearance-only RECOVERY_COMPONENT_UNAVAILABLE. This is consistent with an already-committed recovery whose CURRENT marker survived. The receipt leaves the initial profile condition, installed source revision and storage failure stage open. [Owner report](../CODEX_CAMPAIGN_VI_COMPOUNDING_TRANSPARENCY.md#1-p0-persistent-partial-appearance-recovery)

An allowed Shelf message reaches recovery through the engine API. The coordinator checks preview evidence, host confirmation, account scope and operation identity. CURRENT writes validated routes, integrity, generation and the marker together. Each service runs its own probe. The final native check joins persisted registration and live acknowledgement for the same generation. A remaining appearance failure keeps the card in ordinary Settings and File Explorer. The recorder retains a compact receipt. Save verification is **not-run** because recovery performs no test download. [Operation, source and evidence](CURRENT-VERSION.md#failure-and-recovery)

| Observation | What the fixture established | Falsifier or next controlled check |
| --- | --- | --- |
| Missing preference, malformed value or nondefault finish | Packaged mode writes Onyx Arcade defaults. Reordered keys are equivalent. Intact mode keeps a truthy value, including malformed input, which the Shelf host can migrate later. | Emulate a successful set/get in Chromium and reopen browser storage. An unresolved mismatch would contradict ordinary readback expectations. |
| Generic appearance blocker | Key-specific rejection, a dropped write and a competing readback can reproduce the owner’s component code. Omitting the handler omits the component instead. | Capture stage, error code/name type and schema-validity flags in a dedicated synthetic profile and correlate by operation ID. |
| Quota and deadline | A name-only quota error maps to storage unavailable. A DOM quota exception’s numeric code masks its name and gives the generic component code. A deadline also maps to storage unavailable. | Free space alone leaves per-store quota and I/O open. Observe the real browser error shape in a synthetic fault. |
| Retry while CURRENT is readable | A repeat kept revision and native ACK, issued a fresh receipt and retained the marker. Clearing the fault completed recovery. Exact completed input replayed and changed input conflicted. | Recreate worker eviction after a durable partial. The current fixture reopens stores and exercises overlap and delayed reads. |
| Local save during partial recovery | The native Local action dispatched once. The fixture reopened the download journal and hashed the nine-byte payload at the synthetic download boundary. The recovery marker remained pending. | Verify the physical download file bytes in a later authorized installed fixture. |

The handler first appears in `26f73e4e22df0e5ab973439629ac0ff40f831f02`, before Base v4. Its source, the coordinator, preference host and Local download service retain their blob identities through the .19 candidate. The .12/.17/.18 structured observations matched, including revisions and ACKs in the fixture. An initial quota assertion expected DOMException to classify by name. An unregistered-handler control on .19 raced unrelated activation as CURRENT updated. The revised control used independent storage and the final .19 observations matched .18. [Version comparison](evidence/campaign-vi/appearance-comparison.json) · [Quota counterexample](evidence/campaign-vi/appearance-initial-quota-counterexample.txt) · [Scheduling counterexample](evidence/campaign-vi/appearance-initial-19-scheduling.txt)

A separate delayed-write control held an already-submitted write past deadline. The fixture then completed retry, wrote a newer Shelf finish, and released the old write. The old write restored the default, and the cleared recovery marker stayed clear. This is a counterexample under the deliberate synthetic store schedule. Physical Chrome write ordering remains open. [Late-write evidence](evidence/campaign-vi/appearance-late-write-19.json)

### Proposed repair boundary

First attribute failure to read, write, readback or serialization with a bounded stage classifier. Preserve a validated Onyx finish under explicit recovery policy. A render-time default can support the Shelf when persistence fails, while the receipt still records durable status. Any later presentation change must preserve routing authority, exact native generation and the marker’s transactional ownership. Further acceptance needs a dedicated Chrome profile, good and bad preferences, worker eviction, a late write, writer interleaving with Shelf or Manifest, repeated clicks and physical Local byte readback. The installed cause is unknown.

## Research and continuation

[Final coverage, restoration, evidence manifest and next queue](evidence/campaign-vi/HANDOFF.md)

```sh
python3 -B laboratory/agent-native/query.py current orient
python3 -B laboratory/agent-native/query.py current refs CV-RECOVERY
python3 -B laboratory/agent-native/query.py current refs --path src/persistence/operational-recovery.mjs
python3 -B laboratory/agent-native/query.py campaign2 capabilities cap:operational-appearance --exact
python3 -B laboratory/agent-native/query.py campaign5 queue --revision 60fadf284a690db606868045a1b62736b7fc0c55 --role runtime-or-build --limit 20
python3 -B laboratory/agent-native/query.py current validate
```

The semantic ledger lists reviewed spans and their complement. Use exact pin, role and deterministic paging to resume. Prioritize CURRENT startup and commit handling, the registrar transaction, Screenshot state writers, then remaining current shipping code. Current Version derives Markdown and agent views from the same records. Historical source links use published immutable Git objects. New local evidence links use verified checkout files and pinned Git commands. [Direct review ledger](campaign5/semantic-review.json) · [Version catalog](version-catalog.json) · [Documentation catalog](DOCUMENTATION.md)

The .18 and .19 sweeps each ran 39 instruments and yielded 103 observations. These are revalidations of the same set. Additional .18 probes yielded 10 Google planner/lifetime, 4 Manifest and 6 transfer outcomes. Appearance exercised 17 distinct cases per pin on .12, .17, .18 and .19. The instrumentation used Git comparisons, targeted source inspection, existing replay, bounded storage faults and small metamorphic controls. Workflow and output fit the KPP separation of driver, independent oracle and sanitized evidence. Full schedule exploration remains open. [Sweep .18](evidence/campaign-vi/sweep-18.json) · [Sweep .19](evidence/campaign-vi/sweep-19.json) · [Appearance .19](evidence/campaign-vi/appearance-19.json)

### Windows preflight

Run from the already-built checkout for that reference.

```cmd
py -3 laboratory\agent-native\campaign4\owner_collect.py collect --version 19
```

The collector reads the unpacked package, checks the full membership, enforces a temporary-space budget and writes one sanitized JSON bundle outside the checkout. Ctrl+C aborts collection. It performs no automatic transfer. Linux preflight passed. Windows execution and the owner’s installed build remain unobserved. [Collector evidence](evidence/campaign-vi/collector-linux.json)
