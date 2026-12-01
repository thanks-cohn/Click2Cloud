# ReDown permanent engineering doctrine — fault segmentation and graceful degradation

Owner-directed principle, 2026-12-01. Apply to this assignment and all future ReDown engineering assignments. Carry this document forward when branching from a qualified runtime. It is a design and acceptance doctrine, not a claim that every current feature is already isolated.

## Vision

ReDown must remain useful even when individual components fail. A provider API, browser capability, dependency or feature may become unavailable as the environment evolves. Contain the damage: preserve every healthy function that does not actually need the failing component. Do not allow one provider or optional feature to become an ignition key for the entire product.

Cloudflare is a component of ReDown, not its foundation. Google Drive, OneDrive, Dropbox and supported local functions must work without a Cloudflare account, without R2 activation, and while Cloudflare is preparing, disconnected, broken, slow or unavailable. The same principle applies symmetrically to every provider and optional capability going forward.

## Permanent invariants

- Fault segmentation: each provider owns its own authorization, readiness, configuration, recovery and provider-dependent operations. Shared infrastructure owns only genuinely shared responsibilities. A provider-local default never becomes a global requirement.
- Graceful degradation: isolate failures at the narrowest meaningful boundary; preserve healthy routes, controls, records, and operations. A failed preview is not a failed save. A failed diagnostic recording is not a failed operation or permission to lose essential receipts.
- Independent recovery: restore a failed component without resetting unrelated accounts, settings, destinations, histories, menus, or queues. Do not require healthy users to troubleshoot an unused subsystem.
- Replaceability: use existing stable contracts and narrow adapters. Prefer one owner per responsibility; do not introduce duplicate engines, giant abstractions, persistent polling, or speculative rewrites in the name of isolation.
- Truthful outcomes: affected operations may legitimately be unavailable or partially complete; show the real scope and cause. Preserve exact user intent, account, target and verified bytes. Never manufacture success, silently redirect files, duplicate writes, bypass authorization, or present an unavailable cloud object as live.
- Bounded resources: optional work must not starve healthy operations through shared locks, promises, unbounded retries, queues, global loading states or resource leaks. Reuse current bounded recovery and scheduling. Do not promise independence from actual shared browser/storage failures; diagnose those separately.
- Functional continuity before aesthetic polish. Optional animations, previews and diagnostics cannot gate essential functionality. Existing supported local operations must not require a cloud account. Do not add local features merely to meet this doctrine.

## First concrete reference case: Cloudflare separation

Cloudflare's private redown bucket is its required provider-specific default in each eligible authorized account. Create or reuse it using the established approved mechanism. It must not depend on unrelated saved destinations or set the overall or screenshot default. Explicit destinations retain priority. No Cloudflare setup or network request is a prerequisite for any unrelated Basic or local operation.

Audit both front-end and persistence ownership: configuration load/migration/restore, native menu compilation and acknowledgement, authorization and onboarding, initialization/wake/retry, shared startup, provider selection, screenshot rules, capture, per-output delivery and History projection/preview. In Base V2, src/persistence/current-store.mjs:558–584 independently requires an empty configuration for initialization admission; src/cloudflare/onboarding.mjs:118–155,239–285 and extension/background.mjs:500–519 contain related gates. Correct the jurisdiction of these conditions, not the integrity of their transactions, target/session/approval fences. src/screenshot/connections.mjs already constructs its own redown/screenshots/ suggestion from saved Cloudflare connection metadata; preserve existing screenshot routing and suggestion semantics, including chronology, explicit selection and dismissed defaults. Do not make suggestion retrieval wait for R2 network readiness. These are concrete source leads, not a proven diagnosis.

## Survivability qualification — current branch P0

Use existing isolated fixtures and actual installed packaged Chrome paths where applicable. No destructive tests against real customer data or live providers. Establish a healthy control, inject faults at the actual component boundary, exercise healthy operations while the fault persists, remove the fault and verify independent recovery. Measure outcomes, not arbitrary latency targets; ensure bounded progress without waiting for failed Cloudflare work to finish. Use a focused matrix, not a Cartesian explosion.

| Fault scenario | Required surviving behavior |
| --- | --- |
| Virgin profile with no Cloudflare account, R2, bucket, Worker, approval or default | Connect each Basic provider, actual native saves, screenshot assignment/capture/save, verified receipts, History and existing supported previews; shared shell/settings and supported local operations. No Cloudflare setup prompt or provisioning triggered by unrelated actions. |
| Cloudflare signed in but R2 not activated/setup declined or pending | Same healthy functions; Cloudflare shows its own truthful state. |
| Cloudflare authorization revoked, expired, or disconnected | Healthy provider auth, menus, routes, rules, local functions, History metadata and supported previews remain available; no shared reset. |
| R2/Worker unreachable, rejected, slow or malformed response; missing/stale redown or setup record | Healthy native clicks, screenshots, supported uploads/downloads/Explorer operations, History/Queue and shared controls continue before Cloudflare recovers. No global stall or unrelated modal. |
| Mixed screenshot outputs: Cloudflare plus one or more Basic providers | One capture, each healthy output independently verifies exact original bytes; only affected output fails/pends; correct partial-success receipt, no rerouting or duplicate writes. Retry only the eligible failed output using existing safe mechanisms. |
| Mixed History records: broken Cloudflare preview plus healthy Basic records | Healthy metadata, thumbnail and Immersive View work independently; verified save status is retained; no global gallery/History failure. |
| Cold restart/service-worker suspension with Cloudflare pending or failed | Healthy routes reappear and function without mode switching, login or repairing Cloudflare. |
| Two independent component failures (e.g. Cloudflare Worker and one preview read or optional diagnostic recorder) | Healthy saves, screenshots, essential tracking and other supported features survive; independent errors, bounded resources, no lost confirmed receipts. |
| Recovery from injected Cloudflare fault | Cloudflare can recover through existing authorized machinery without altering Basic sessions, rules, routes, History or confirmed outputs. |

Include all three Basic providers individually in the no-Cloudflare gate, plus representative mixed healthy/failing fixtures, both existing screenshot shortcuts where registered, and supported operations only (do not invent new provider capabilities). Demonstrate actual UI/native paths and exact receipt/object evidence, not just a mocked success response. Stage 1 qualifies existing healthy functionality and records known pre-existing preview limitations; Stage 2 qualifies the newly added all-provider screenshot previews under the same fault conditions. Cloudflare-dependent operations need not succeed while Cloudflare is unavailable; genuinely independent operations must. If an existing shared feature has a real Cloudflare coupling, identify the exact path, narrowly remove the coupling where within this contract, and test it. If the defect cannot be safely resolved, report it as a failed acceptance item, not an exception or a successful final candidate.

## Evidence and future maintenance

Maintain a compact survivability matrix: fault, affected component, expected survivors, actual survivors, exact route/receipt evidence, recovery result, PASS/FAIL/NOT_TESTED. Distinguish baseline limitations, newly introduced regressions and genuine shared-platform failures. Physical Windows and live provider tests remain separate owner gates. No secrets or personal cloud data in evidence. Keep tests with the affected components and carry the invariant forward in future assignments.

For every future component or dependency change, ask: what needs this dependency, what must survive its failure, how will it recover independently, and what executable test proves it? Add targeted regression tests, not new infrastructure by default. Future expansions should adopt these contracts rather than spread provider-specific assumptions.

The goal is not to guarantee that software never fails. The goal is to minimize the blast radius and maximize the functionality that survives.
