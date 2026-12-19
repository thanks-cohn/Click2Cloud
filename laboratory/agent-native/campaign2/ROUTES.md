# Reviewed research routes

Each row describes a conditional observation or source decision.

## cap:authentication

Trace first login, reconnect, logout and issued scopes

Source and historical evidence lookup

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Source lookup | Trace first login, reconnect, logout and issued scopes | — | [src/auth/cloudflare-oauth.mjs:167](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/auth/cloudflare-oauth.mjs#L167) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Source lookup"]
    g1 --> e1["Trace first login, reconnect, logout and issued scopes"]
```

Continuation `II-AUTH`

## cap:basic-adapters

Check existing Dropbox, OneDrive and Google adapter boundaries with synthetic fetch.

Dropbox range completion, OneDrive aligned ranges, Google destination rejection.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Host chooses provider adapter | Instantiate adapters with an injection boundary for fetch. | — | [src/basic/providers/index.js:178](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/basic/providers/index.js#L178) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Host chooses provider adapter"]
    g1 --> e1["Instantiate adapters with an injection boundary for fetch."]
```

Continuation `II-BASIC`

## cap:cloudflare-root

Compare ordinary readiness with the special exact-root setup path.

Exact root vs sibling, pending flag and pointer combinations, revocation.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Target differs from exact account root | Delegate to ordinary readiness immediately. | — | [extension/background.mjs:647](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L647) |
| Exact root without pointer or product flag | Delegate to ordinary readiness. | — | [extension/background.mjs:649](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L649) |
| Exact root with pending marker after revocation or abort | Block before reuse-only admission. | AUTHORIZATION_REVOKED | [extension/background.mjs:650](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L650) |
| Product marker present and pointer absent | Try reuse-only admission and read pointer again. | — | [extension/background.mjs:652](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L652) |
| Resume has no matching pending record | Ordinary readiness runs only if a fresh read clears pending and a default exists. | NO_PENDING_SETUP | [extension/background.mjs:659](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L659) |
| Onboarding performs ordinary readiness | Delegate to the provider-capable path under the call-specific authority and session. | — | [src/cloudflare/onboarding.mjs:434](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/cloudflare/onboarding.mjs#L434) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Target differs from exact account root"]
    g1 --> e1["Delegate to ordinary readiness immediately."]
    entry --> g2["Exact root without pointer or product flag"]
    g2 --> e2["Delegate to ordinary readiness."]
    entry --> g3["Exact root with pending marker after revocation or abort"]
    g3 --> e3["Block before reuse-only admission."]
    entry --> g4["Product marker present and pointer absent"]
    g4 --> e4["Try reuse-only admission and read pointer again."]
    entry --> g5["Resume has no matching pending record"]
    g5 --> e5["Ordinary readiness runs only if a fresh read clears pending and a default exists."]
    entry --> g6["Onboarding performs ordinary readiness"]
    g6 --> e6["Delegate to the provider-capable path under the call-specific authority and session."]
```

Continuation `II-B01`

## cap:current-ack

Distinguish durable configuration, generation and native acknowledgement.

A recovered profile has comparable modes and receipts, yet acknowledgement must occur again.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| A durable write starts | Validate revision and optional stored Cloudflare setup authority. | REVISION_CONFLICT | [src/persistence/current-store.mjs:221](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/persistence/current-store.mjs#L221) |
| A backup is restored | Reset applied generation to null in the restored boundary. | — | [src/persistence/current-store.mjs:202](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/persistence/current-store.mjs#L202) |
| Native startup disagrees with CURRENT and CURRENT is zero | Reject missing configuration instead of assuming a fresh state. | CONFIGURATION_RECORD_MISSING | [extension/background.mjs:1231](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L1231) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["A durable write starts"]
    g1 --> e1["Validate revision and optional stored Cloudflare setup authority."]
    entry --> g2["A backup is restored"]
    g2 --> e2["Reset applied generation to null in the restored boundary."]
    entry --> g3["Native startup disagrees with CURRENT and CURRENT is zero"]
    g3 --> e3["Reject missing configuration instead of assuming a fresh state."]
```

Continuation `II-B05`

## cap:explorer-search

Inspect read-only search and cancellation boundary

Source and historical evidence lookup

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Source lookup | Inspect read-only search and cancellation boundary | — | [src/explorer/directory-search.mjs:28](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/explorer/directory-search.mjs#L28) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Source lookup"]
    g1 --> e1["Inspect read-only search and cancellation boundary"]
```

Continuation `II-EXPLORER`

## cap:history-projection

Distinguish durable history rows and their customer projection.

Inspect the established boundary and select the exact local fixture in the next qualification run.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| History renders customer rows | Filter readiness and shadowed depth rows before rendering records. | — | [src/history/model.mjs:73](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/history/model.mjs#L73) |
| A row is expected to show verified completion | Use the receipt verification predicate. | — | [src/history/verified-save.mjs:9](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/history/verified-save.mjs#L9) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["History renders customer rows"]
    g1 --> e1["Filter readiness and shadowed depth rows before rendering records."]
    entry --> g2["A row is expected to show verified completion"]
    g2 --> e2["Use the receipt verification predicate."]
```

Continuation `II-NATIVE`

## cap:installed-chrome

Qualify installer, native menu ACK and profile upgrade in permitted Chrome.

Isolated installed profile; native shell, exact artifact and same-origin state.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| — | No reviewed route stages | — | — |

Continuation `II-B08-B09`

## cap:local-save

Find independent Local behavior without an R2 account.

Inspect the established boundary and select the exact local fixture in the next qualification run.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Native item has a Local provider action | Route the exact selected action to local download handling. | — | [extension/background.mjs:596](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L596) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Native item has a Local provider action"]
    g1 --> e1["Route the exact selected action to local download handling."]
```

Continuation `II-NATIVE`

## cap:manifest-plan

Find plan consent, revocation, draft release and replay fences.

An unsettled approved plan remains after restart.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Approved actions have incomplete outcomes | Withhold draft release. | MANIFEST_DRAFT_RECONCILIATION_REQUIRED | [src/manifest/service.mjs:22](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L22) |
| The preview token differs | Reject commit before configuration changes. | MANIFEST_PREVIEW_CHANGED | [src/manifest/service.mjs:103](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L103) |
| An exact retry fingerprint differs | Reject reuse of the operation identity. | IDEMPOTENCY_CONFLICT | [src/manifest/service.mjs:84](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L84) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Approved actions have incomplete outcomes"]
    g1 --> e1["Withhold draft release."]
    entry --> g2["The preview token differs"]
    g2 --> e2["Reject commit before configuration changes."]
    entry --> g3["An exact retry fingerprint differs"]
    g3 --> e3["Reject reuse of the operation identity."]
```

Continuation `II-B03-B04`

## cap:manifest-undo

Distinguish the private Undo preimage, durable Apply receipt and native follow-up.

First Apply commits, second fails before CURRENT commit, then restart and first Undo.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| A reviewed Apply reaches the commit boundary | Persist the preimage in the private Undo slot before CURRENT. | — | [src/manifest/service.mjs:144](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L144) |
| CURRENT rejects the candidate | Prior durable receipt survives but the previous preimage can be displaced. | — | [src/manifest/service.mjs:145](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L145) |
| Undo invoked after restart | Require a durable matching Apply retry and exact current revision. | REVISION_CONFLICT | [src/manifest/service.mjs:71](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L71) |
| Undo commit succeeds | Clear the private preimage and reconcile native rows separately. | — | [src/manifest/service.mjs:78](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/manifest/service.mjs#L78) |
| CURRENT transaction commits | Persist the retry receipt with the authoritative product/configuration change. | — | [src/persistence/current-store.mjs:245](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/persistence/current-store.mjs#L245) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["A reviewed Apply reaches the commit boundary"]
    g1 --> e1["Persist the preimage in the private Undo slot before CURRENT."]
    entry --> g2["CURRENT rejects the candidate"]
    g2 --> e2["Prior durable receipt survives but the previous preimage can be displaced."]
    entry --> g3["Undo invoked after restart"]
    g3 --> e3["Require a durable matching Apply retry and exact current revision."]
    entry --> g4["Undo commit succeeds"]
    g4 --> e4["Clear the private preimage and reconcile native rows separately."]
    entry --> g5["CURRENT transaction commits"]
    g5 --> e5["Persist the retry receipt with the authoritative product/configuration change."]
```

Continuation `II-B02`

## cap:native-save

Check exact admitted destinations, unique operations and stable Chrome rows.

100, 500 and 1,000 synthetic native clicks resolve to the same expected target.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Save resolves eligible row in acknowledged generation | Resolve the exact target in a generation and authorize this target. | — | [src/core/engine.mjs:93](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/core/engine.mjs#L93) |
| The selected remote route admits the operation | Dispatch the resolved target and generate an operation identity. | — | [src/core/engine.mjs:158](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/core/engine.mjs#L158) |
| Authority is checked again against current state | Fence stale generation or account changes. | — | [src/core/engine.mjs:155](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/core/engine.mjs#L155) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Save resolves eligible row in acknowledged generation"]
    g1 --> e1["Resolve the exact target in a generation and authorize this target."]
    entry --> g2["The selected remote route admits the operation"]
    g2 --> e2["Dispatch the resolved target and generate an operation identity."]
    entry --> g3["Authority is checked again against current state"]
    g3 --> e3["Fence stale generation or account changes."]
```

Continuation `II-NATIVE`

## cap:notices

Inspect Shelf save notice and recorder ownership

Source and historical evidence lookup

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Source lookup | Inspect Shelf save notice and recorder ownership | — | [src/chrome/save-notice.mjs:276](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/save-notice.mjs#L276) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Source lookup"]
    g1 --> e1["Inspect Shelf save notice and recorder ownership"]
```

Continuation `II-B06-B07`

## cap:operational-appearance

Trace a named appearance blocker through CURRENT, Chrome Storage, native acknowledgment, receipt and independently observed Local download.

Missing, malformed, intact and faulted appearance across virgin and established synthetic profiles.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Configuration commit can be read back | Start independent service probes before confirming native readiness. | — | [src/persistence/operational-recovery.mjs:97](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/persistence/operational-recovery.mjs#L97) |
| The appearance store differs from expected after set | Report a named appearance blocker through the generic component failure mapping. | RECOVERY_COMPONENT_UNAVAILABLE | [extension/background.mjs:766](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L766) |
| Native delivery is an acknowledged Local provider action | Fetch the permitted fixture and independently inspect identified Chrome download state. | — | [extension/background.mjs:596](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L596) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Configuration commit can be read back"]
    g1 --> e1["Start independent service probes before confirming native readiness."]
    entry --> g2["The appearance store differs from expected after set"]
    g2 --> e2["Report a named appearance blocker through the generic component failure mapping."]
    entry --> g3["Native delivery is an acknowledged Local provider action"]
    g3 --> e3["Fetch the permitted fixture and independently inspect identified Chrome download state."]
```

Continuation `II-B05`

## cap:packaging

Find package assembly and compare exact artifact receipt

Source and historical evidence lookup

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Source lookup | Find package assembly and compare exact artifact receipt | — | [scripts/build-extension.mjs:58](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/scripts/build-extension.mjs#L58) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Source lookup"]
    g1 --> e1["Find package assembly and compare exact artifact receipt"]
```

Continuation `II-B08-B09`

## cap:python-bridge

Locate scoped native Python protocol and operation support.

Inspect the established boundary and select the exact local fixture in the next qualification run.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Caller selects the native lab transport | Match the native host identifier and its separate protocol. | — | [src/chrome/python-lab/session.mjs:13](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/python-lab/session.mjs#L13) |
| Operation is listed unsupported | Treat the native lab surface as bounded. | — | [src/chrome/python-lab/session.mjs:22](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/python-lab/session.mjs#L22) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Caller selects the native lab transport"]
    g1 --> e1["Match the native host identifier and its separate protocol."]
    entry --> g2["Operation is listed unsupported"]
    g2 --> e2["Treat the native lab surface as bounded."]
```

Continuation `II-API`

## cap:python-client

Find archived Python client API definitions without connecting to a host

Source and historical evidence lookup

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Source lookup | Find archived Python client API definitions without connecting to a host | — | [11.25.2026/live-python-lab/streaming-reference/clients/python/redown/client.py:19](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/11.25.2026/live-python-lab/streaming-reference/clients/python/redown/client.py#L19) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Source lookup"]
    g1 --> e1["Find archived Python client API definitions without connecting to a host"]
```

Continuation `II-API`

## cap:receipt-delivery

Separate download request acknowledgement from durable delivery state.

Request once, reenter the same scope and operation, then reconstruct observer and record interruption.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| A download reports status via Chrome | Resolve its stored receipt delivery by download ID. | — | [src/chrome/receipt-delivery.mjs:61](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/receipt-delivery.mjs#L61) |
| Verification qualifies a saved History row | Project receipt status using the History verification predicate. | — | [src/history/verified-save.mjs:9](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/history/verified-save.mjs#L9) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["A download reports status via Chrome"]
    g1 --> e1["Resolve its stored receipt delivery by download ID."]
    entry --> g2["Verification qualifies a saved History row"]
    g2 --> e2["Project receipt status using the History verification predicate."]
```

Continuation `II-NATIVE`

## cap:recorder

Find recorder host and distinguish its observations from operational receipts.

Inspect the established boundary and select the exact local fixture in the next qualification run.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Recorder host is constructed | Use provided recorder and explicit receipt reader seams. | — | [src/recorder/host.mjs:7](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/recorder/host.mjs#L7) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Recorder host is constructed"]
    g1 --> e1["Use provided recorder and explicit receipt reader seams."]
```

Continuation `II-B06-B07`

## cap:restoration-control

Observe a deliberate abort and independently verify tracked bytes.

Append a single newline in a disposable tracked file; Node verifies socket denial and exits nonzero.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| — | No reviewed route stages | — | — |

Continuation `II-RESTORE`

## cap:screenshot-dispatch

Trace browser commands and frozen rule inputs without performing a real capture.

Two commands, an empty/admission plan, active-tab change, and a committed cloud action with authority loss.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Command arrives in Chrome background | Delegate recognized screenshot commands to the screenshot host. | — | [extension/background.mjs:560](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/background.mjs#L560) |
| Command belongs to the screenshot set | Admit a capture through the runner. | — | [extension/screenshot-background.mjs:223](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/extension/screenshot-background.mjs#L223) |
| Saved rules are read | Calculate a plan from saved rules and admitted context. | — | [src/screenshot/rules.mjs:375](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/screenshot/rules.mjs#L375) |
| Capture is ready to start | Use injected Chrome and uploader boundaries for delivery. | — | [src/screenshot/capture.mjs:21](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/screenshot/capture.mjs#L21) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Command arrives in Chrome background"]
    g1 --> e1["Delegate recognized screenshot commands to the screenshot host."]
    entry --> g2["Command belongs to the screenshot set"]
    g2 --> e2["Admit a capture through the runner."]
    entry --> g3["Saved rules are read"]
    g3 --> e3["Calculate a plan from saved rules and admitted context."]
    entry --> g4["Capture is ready to start"]
    g4 --> e4["Use injected Chrome and uploader boundaries for delivery."]
```

Continuation `II-SCREENSHOT`

## cap:screenshot-manifest

Locate Manifest rule shape, version checks and atomic invalid-input coverage.

Inspect the established boundary and select the exact local fixture in the next qualification run.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Import has known fields and supported revision | Validate the closed manifest shape before normalization. | — | [src/screenshot/rules.mjs:138](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/screenshot/rules.mjs#L138) |
| Legacy default is present | Normalize the authored default and preserve the explicit fields. | — | [src/screenshot/rules.mjs:160](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/screenshot/rules.mjs#L160) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Import has known fields and supported revision"]
    g1 --> e1["Validate the closed manifest shape before normalization."]
    entry --> g2["Legacy default is present"]
    g2 --> e2["Normalize the authored default and preserve the explicit fields."]
```

Continuation `II-SCREENSHOT`

## cap:settings-shortcuts

Locate shortcut and preference persistence boundary

Source and historical evidence lookup

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Source lookup | Locate shortcut and preference persistence boundary | — | [src/api/shortcuts.mjs:54](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/api/shortcuts.mjs#L54) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Source lookup"]
    g1 --> e1["Locate shortcut and preference persistence boundary"]
```

Continuation `II-SETTINGS`

## cap:transfer-recovery

Locate durable batch states and retry classification.

Inspect the established boundary and select the exact local fixture in the next qualification run.

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Local upload needs durable recovery | Resume from the batch recovery boundary. | — | [src/chrome/local-upload-batch.mjs:147](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/local-upload-batch.mjs#L147) |
| A transfer supplies a status and code | Classify the outcome at the shared transfer boundary. | — | [src/chrome/transfer-outcome.mjs:11](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/chrome/transfer-outcome.mjs#L11) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Local upload needs durable recovery"]
    g1 --> e1["Resume from the batch recovery boundary."]
    entry --> g2["A transfer supplies a status and code"]
    g2 --> e2["Classify the outcome at the shared transfer boundary."]
```

Continuation `II-NATIVE`

## cap:trusted-api

Find existing trusted API boundary and the reviewed access map

Source and historical evidence lookup

| Condition | Effect | Signal | Source |
| --- | --- | --- | --- |
| Source lookup | Find existing trusted API boundary and the reviewed access map | — | [src/api/service.mjs:116](https://github.com/thanks-cohn/Click2Cloud/blob/987fe3d4c228443814f7a1f2206c15a64f14d1fe/src/api/service.mjs#L116) |

```mermaid
flowchart LR
    entry["Conditional route"]
    entry --> g1["Source lookup"]
    g1 --> e1["Find existing trusted API boundary and the reviewed access map"]
```

Continuation `II-API`
