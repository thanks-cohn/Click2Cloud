# Temporal state and ordering

Chrome Storage commits, the rules queue, auth flights, IndexedDB receipts and the Chrome Downloads owner have distinct timelines. A rules read sees the persisted snapshot available at that time. The process queue serializes writes that reach the same owner; it does not grant a global transaction across storage, tabs, transports or UI. Admission checks configuration after observing the gesture’s tab, and delivery attempts follow the admitted plan. [rules](../../../src/screenshot/rules.mjs#L210) · [capture](../../../src/screenshot/capture.mjs#L160)

```mermaid
sequenceDiagram
    actor Customer
    participant Settings
    participant Rules
    participant Other as Advanced editor or Manifest
    Customer->>Settings: Open and read representative revision r
    Settings->>Rules: Read stored snapshot
    Other->>Rules: Commit with applicable revision fence
    Rules-->>Other: Revision advances
    alt Old advanced save or Manifest validation token
        Settings->>Rules: Send previous revision
        Rules-->>Settings: Reject stale request
    else Old top selector
        Settings->>Rules: Send target without revision
        Rules-->>Settings: Can apply to today's single-target representative
    end
```

```mermaid
sequenceDiagram
    participant Cloud as Provider owner
    participant Rules
    participant Runner
    participant Shelf
    Cloud->>Rules: Reserve verified connection event
    Runner->>Rules: Read at shortcut admission
    alt Pending, no matching claims
        Runner-->>Shelf: Pending reason, no PNG
    else Retained route
        Runner->>Cloud: Exact output authorization after capture
    end
    alt Explicit choice or import already committed
        Cloud->>Rules: Late proof is checked against current intent
        Rules-->>Cloud: Reservation absent or no longer eligible
    else Matching virgin reservation and proof
        Cloud->>Rules: Publish representative
    end
```

```mermaid
sequenceDiagram
    participant Action as Shortcut or status
    participant Auth as Provider flight and epoch
    participant Chrome as Browser identity / provider
    participant Projection
    Action->>Auth: Request at epoch g
    Auth->>Chrome: Passive lookup and verify
    alt Logout or reconnect while verification delayed
        Auth->>Auth: Advance epoch or retire flight
        Chrome-->>Auth: Delayed result
        Auth-->>Action: Grant checks current epoch and identity
        Note over Auth,Projection: Status publication checks epoch; screenshot reason wrapper lacks its own explicit fence
    else Worker replacement / browser restart
        Note over Auth,Projection: Process state gone, durable authority reread
    else Shelf closes and reopens
        Projection->>Auth: New document can recheck status
    end
```

```mermaid
sequenceDiagram
    participant Runner
    participant Rules
    participant Receipt
    participant Provider
    Runner->>Rules: Read committed routing snapshot
    Runner->>Receipt: Checkpoint captured intent and original evidence
    Note over Rules,Runner: Manifest can replace later admissions without changing this plan
    Runner->>Receipt: Store pre-write evidence where required
    Runner->>Provider: Dispatch exact supported object write
    alt Delayed ACK and matching verification
        Provider-->>Runner: ACK and confirmed readback
        Runner->>Receipt: Commit output evidence
    else Delivery response lost or comparison inconclusive
        Runner->>Receipt: Record original publication as uncertain
        Runner->>Provider: Reconcile exact original object, read only when required
    end
```

| ID | Sequence | Present guarantee and evidence | Gap |
| --- | --- | --- | --- |
| S01 | Settings open, change from another view | Render/refresh and storage notifications offer updates; revision-carrying advanced editor rejects stale save | Event order cannot make quick writes safe at the canonical writer. E-STALE-WRITE |
| S02 | Two configuration writers | Same writer serializes read/validate/authorize/write; prior refusal does not poison queue | No compare-and-swap across owners. Long awaits hold the write queue. Direct toggles/deletes only check revision when supplied |
| S03 | Shortcut during provider Connect | Unfinished first proof leaves pending/no claim. An existing route keeps its requested identity; binding or live auth decides availability | Login timestamps and evidence ordering in real browser need qualification |
| S04 | Shortcut during Logout | Before logout commit, old metadata may still bind. Epoch and slot.logout handle live authorization and before-commit checks. In-flight already-dispatched provider write needs normal reconciliation | Recent UI appearance cannot guarantee scope of an already dispatched save |
| S05 | Simultaneous activations | Two active slots per worker; third busy. Chrome separately enforces capture rate. Each job reads its own snapshot | Slow operations can consume both slots globally. No proof of universal latency bounds |
| S06 | Delayed authorization response | Flight checks grant/epoch; status publication has epoch fence, screenshot reason wrapper does not have the same check | Race is source-supported. Real interleaving and impact beyond readiness remain open |
| S07 | Same-account reconnect | Provider verifies original identity, commits new epoch/session, clears exclusion, retains rule/receipt intent | Browser settlement and long-duration continuity require real Chrome |
| S08 | Different-account reconnect | Basic normally verifies recorded account/root and can reject mismatch. Even if another verified account is present, rejected exact binding cannot silently take old output. Cloudflare checks account and session | Different account UX may need a separately approved explicit reassignment |
| S09 | Worker suspension/replacement | Volatile grants, status and slots reset. Durable intent/observed receipts remain if storage intact | Synthetic auth-owner replacement differs from abrupt MV3 process termination mid-write |
| S10 | Shelf closure/reopen | UI/ports close without explicit logout. Reopening can probe and clear readiness. Phase I installed fixture had both states | Field timestamps absent. Current headed control blocked by managed browser policy |
| S11 | Browser shutdown/restart | Intent is read from durable storage; browser-owned Google token availability must be reestablished by Chrome; if no normal eligible tab, tab observation fails first | Real Windows long idle, cold restart, reconnect and recovery unresolved |
| S12 | Manifest during existing operation | Admitted route object is independent of the new config. Existing receipt retry uses original route and stored bytes. Preview/application revisions provide replacement fence | Planner fixture and existing retry tests; installed concurrent import during actual delivery open |
| S13 | Provider becomes healthy after earlier error | Sticky screenshot exclusion can remain despite healthy provider. Successful status or new auth owner restores eligible path in fixture | Defect blocks autonomous recovery; healthy status success and expiry have distinct semantics |
| S14 | Delayed verification | ACK alone does not confirm. Verification and record are separate awaits; lane siblings may finish independently | Terminal notification/receipt boundaries need join to provider and browser completion |
| S15 | Uncertain remote commit | Basic durable precommit evidence, immutable original identity and read-only reconcile. R2 conditional same-key write/readback protects the original operation | Live provider loss/reconcile and storage outage between dispatch and receipt remain acceptance gates |

Ordering around proof checked timestamps, queue writes, auth epoch and native generation is explicitly scoped. A provider permission/network change can happen after a valid check. A useful receipt records what was known at each stage rather than implying that later observations existed at admission.
