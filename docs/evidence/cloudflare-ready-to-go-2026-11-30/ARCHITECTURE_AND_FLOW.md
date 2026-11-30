# Production flow and operation ownership

## Before and after

```mermaid
flowchart TD
  subgraph Recipient["0.3.32.6"]
    A["Shelf login / OAuth"] --> B["loginBegin waits for initialize"]
    B --> C["CURRENT default + native scheduling"]
    B --> D["Worker bootstrap / readiness probe"]
    E["Native Save"] --> F["Ordinary destination recovery"]
    F --> G["Return noncompleted readiness"]
    H["Welcome dismissal"] --> I["Close dialog"]
  end
  subgraph Repair["0.3.32.7"]
    J["Shelf login / OAuth"] --> K["CURRENT approval, setup ID and session"]
    K --> L["Chrome wake scheduled / login returns"]
    L --> M["Existing Cloudflare initialization and probe"]
    M --> N["Private redown root committed; native reconcile scheduled"]
    N --> O["Shelf can close with Welcome untouched"]
    O --> P["Original native Save; CURRENT continuation"]
    P --> Q["Resume exact pending setup"]
    L --> Q
    R["Optional Welcome dismissal / alarm"] --> Q
    Q --> M
    M --> S["Verified readiness + atomic CURRENT completion"]
    S --> T["Publish original operation / existing Worker claim"]
    T --> U["Independent R2 verification / CURRENT receipt"]
    U --> V["Existing History, badge and feedback"]
  end
```

The arrow from initialization to local assignment describes its first-use sequence. Storage or inventory uncertainty stops assignment. The assigned route is eligible as soon as the existing native ACK is available. Readiness still requires an authenticated Worker capability and verified provider proof. The browser fixture holds the Worker PUT after assignment to exercise that distinction.

## Operations and their callable owners

| Customer action or stage | Production path and ownership | Trusted access and observation |
| --- | --- | --- |
| Connect Cloudflare | Shelf sends `loginBegin` to the background. OAuth validates state, PKCE, callback, tokens and account identity. API checks `provision` authority separately and calls `admitInitialization`. | `loginBegin`, `loginStatus`, `loginCancel`, `disconnect`. Approval is authenticated and account-scoped. Normal login may return `CLOUDFLARE_PREPARING` with its durable setup ID. `verifyOnly` checks credentials without setup. |
| Discover and choose the virgin target | Onboarding `pendingInitialization`, `initializeAccount`, `setupLocked` own R2 inventory, private root choice, account approval, bucket verification and `onInitialDestination`. The owner-selected root is `redown` with empty prefix. | `inspectCloudflare`, `checkCloudflareR2` and `inspectCloudflareSetup` use existing scoped methods. Public and ambiguous defaults fail closed. |
| Welcome, first save and wake | `createEngineApi.resumeCloudflare` loads CURRENT and delegates to `onboarding.initialize` for the exact pending setup. The background passes target, setup ID and session where it owns them. The coordinator coalesces by all relevant identities and uses existing account and bucket Web Locks. | `initializeCloudflare({resume:true,accountId})` resumes that account's pending default under the existing provision permission. Native first Save and the alarm call the internal facade directly after their own authority checks. `recoverCloudflareDestination` joins the same operation for its exact pending target. |
| Admit and continue a native save | Existing registrar and engine validate the native row and dispatch a canonical source. `createCloudflareSaveContinuity` persists only this Cloudflare operation's restart inputs through CURRENT. It invokes the existing signed transport, which owns submission, cancellation, status and verification. | `dispatchSave` and source-bearing `invokeProviderAction` enter through the engine. `inspectNativeACK`, `inspectRemoteHistory`, `inspectRemoteReceipt`, and `cancelRemoteOperation` cover the resulting action. The Laboratory still uses the existing right-click route observation and trusted scope. |
| Publish a save | Existing `createRemoteTransport.save` calls `createRemoteSaver` and the bound Worker. RemoteClaims atomically claims the operation, writes once, and implements independent HEAD/size/version verification. `recordRemote` persists the result to CURRENT and projects into existing History and badge through the normal hooks. | Receipt state and operation ID are canonical. Controlled tests compare bytes independently using local Workerd/R2. Native renderer is observed through real Linux Chrome/X11. |

## State, fences and recovery

- Setup admission atomically stores `approval:<accountId>`, `initialization:<accountId>`, and the exact setup record in the existing CURRENT setup namespace. Chrome local storage carries the bounded alarm attempt for that ID and session. An absent wake is recoverable from the same authorized durable record. Legacy pending markers can be adopted only with a matching approved private default and valid CURRENT. A changed or explicitly removed default stays removed.
- Setup states progress through approved, bucket create dispatch/confirmation, Worker prepared, probe dispatched and complete. Read-only lookup confirms any uncertain create or Worker upload. A dispatched probe is reconciled via `probeStatus` with the same ID. CURRENT commits its completion receipt and removal of the pending marker in one transaction. Only compatible authenticated transport plans count as ready. Exact provider-bound authorization is checked again as work advances.
- The existing native engine checks its current menu and ACK before first dispatch. A restarted continuation requires the same route ID, target and OAuth session under the live native ACK. Changed routes or authorization stop unpublished intent. Other accepted saves maintain separate identities.
- The private CURRENT continuation stores canonical source and provenance before publication. It is limited to 32 slots, four immediate readiness checks within a wake, five preparation attempts, and a five-minute lifetime while active or after startup cleanup. The existing Chrome alarm scheduler wakes it about every 30 seconds when needed. The original source URL is removed at submission marking, on cancellation and on finalization. No URL or credential is exported by this mechanism. After marking possible submission, the same Worker and operation are inspected read-only. A pre-HTTP crash after marking can therefore end uncertain without publication. This intentionally trades an ambiguous replay for safe explicit reconciliation.
- Cancel before dispatch clears the private source and prevents publication of that operation. Shared setup continues for other authorized work. After dispatch, the existing Worker cancellation and read-only reconciliation govern the result.
- Protected Basic saves, local uploads, file reads, screenshot transfers, and native compiler/registrar have their own pre-existing code. This repair changes their shared host only at the enumerated Cloudflare seams.

Source anchors and evidence are indexed in [INHERITANCE_LEDGER.json](INHERITANCE_LEDGER.json) and [TEST_REPORT.md](TEST_REPORT.md).
