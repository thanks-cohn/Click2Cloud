# ReDown 1.0.6 engineering report

The candidate implements Reset & Recover on `1.0.6` from the approved request
`492bb5670d0214fafb5243c0804c6de54cd180a7`. The preserved Alpha 1 comparison is
`d2968ccfb8313d77df7d2915e13d4a11f26f1aef`. Those trees differ only by the
audited request. Release acceptance and publication remain with the owner.

## Incident and repair

The owner reported severe Windows disk exhaustion, missing configuration and
unusable History and Queue after freeing space. The repository's forensic
evidence shows an established profile with missing CURRENT rows and a surviving
native desired generation of 583. A deliberately damaged extension profile
reproduced the same fail-closed `CONFIGURATION_RECORD_MISSING` condition.
The evidence cannot attribute the original loss to Chromium eviction, a
specific database failure or another disk-level cause.

The old Shelf rebuild required an authorized Cloudflare account, a verified
private profile copy and manually reconstructed destinations. The new shared
card sits below Cloudflare in Remotes and appears in the existing Settings and
Explorer failure placements. Reset & Recover checks storage, requests direct
consent when replacing unusable settings, and leaves diagnostics collapsed by
default. Verified external backup review remains available in the optional
details. The existing Cloudflare Worker recovery remains independent.

Recovery reads bounded local evidence through CurrentStore. An I/O error or
timeout blocks replacement. A complete, schema-valid local journal has to
agree with surviving configuration before it can restore settings. Otherwise
the confirmed packaged defaults establish Onyx, an enabled built-in Local
right-click action and an explicit, all-sites Local screenshot rule. Healthy
CURRENT resumes without resetting its routing. A packaged reset also carries
forward validated partial Explorer layout, view, favorites, attention and
local recovery schedule preferences. Independent History, Queue, Downloads,
setup ledgers and authentication records survive if their storage survives.

CurrentStore commits configuration, provenance, integrity, a journal
checkpoint and the pending recovery marker together. New revisions and desired
generation exceed the retained floors. Chrome Registrar reconciles through the
running extension and CURRENT persists the applied generation. An already
submitted Chrome Storage write settles within its owning queue. Timed-out
attempts cannot schedule a new configuration write or native mutation after
they resume. A new attempt can finish reconciliation from the committed
marker. Upload work and uncertain receipts are outside the operational reset
and the operation issues no transfer or provider request.

## Component readiness

| Component | Production owner and recovery check | Independent evidence |
| --- | --- | --- |
| CURRENT | Existing strict IndexedDB transactions, schema and durable readback. Provenance records whether settings were kept, restored from the journal or rebuilt from the packaged defaults. | Readback and advanced generation in disposable installed Chromium. Matching journal and stale revision fences in fixture tests. |
| Storage access | Checks the presence and validity of CURRENT separately from storage I/O. Existing queues and handles drain blocked requests and reopen on subsequent operations. | Simulated storage errors and retry. Entire missing IndexedDB verified with an installed extension. |
| Native menu | Existing compiler and Chrome Registrar. The recovery result requires current Chrome acknowledgement and matching durable desired/applied generation. | Actual Chrome context menu activated and produced byte-identical output. Simulated native failure after commit finished on retry at the same configuration revision. |
| Appearance | Existing Onyx package, appearance preference and CURRENT color mode. Durable appearance readback precedes success. | Onyx in the original Shelf document and appearance round-trip in installed Chromium. |
| Screenshots | Existing rules writer validates the packaged manifest, closes first-connection default assignment and reads back the explicit Local rule. | Real Chrome shortcut created a PNG on disk. Google fixture reconnect, explicit screenshot Manifest import and a verified remote save exercised the separate remote path. |
| Downloads | Existing local save store opens and reads. The operational readiness receipt records no download proof. | Local right-click and screenshot files independently read and checked on disk. |
| History | Existing CURRENT History preferences and customer History/archive storage. | Accessible empty remote History on the disposable disconnected profile. A verified Google fixture save created an actual History entry. |
| Queue | Existing archive transaction verifies indexes and persists normalized retention settings. | New Local action and screenshot entries, followed by a durable Queue acknowledgement. |
| Authorization | Existing trusted sender, registry, grants and exact host consent. Provider authorization is independent. | Unauthorized recovery denied. Google and Dropbox connections survived a confirmed Local-only reset in Chromium with disposable provider fixtures. |
| Recorder | Existing breadcrumb owner keeps up to eight sanitized recovery receipts with operation and trace IDs. | Correlated durable reads and response-only fallback under recorder failure. |

The recovery outcome distinguishes confirmed configuration, per-service
readiness, actual Chrome acknowledgement and independent save verification.
`saveVerification: "not-run"` is intentional in the recovery receipt. The
separate installed journey records the disk and provider observations.

## Programmatic coverage

| Coverage | Existing owner or 1.0.6 delta |
| --- | --- |
| Discovery | `describeCapabilities` and the packaged `api-tools.json` describe the trusted-local contract. |
| Eligibility and evidence | `getEngineHealth({view:"recovery"})` is read-only and can report blocked storage, bound preview and pending reconciliation with broken CURRENT. |
| Operational recovery | `recoverOperations` is the one new method. Verified restore previously required an external preimage and used a different confirmation and result contract. |
| Receipts | Recovery health returns the latest receipt or the receipt selected by `receiptId`. An in-progress operation exposes its operation ID. Explicit component state, duration, manifest version and native acknowledgement are sanitized for the trusted caller. |
| Provider reconnection | The existing Cloudflare login and Basic-provider trusted transports own authorization. Browser consent remains interactive. |
| Manifest import and export | Existing Menu and Screenshot Manifest methods. The Menu import adds a confirmed replace-all policy and extended validated preferences. |
| Independent verification | Existing configuration, native inspection, Downloads, History and Queue surfaces verify observable effects. Fault injection remains confined to disposable fixtures. |

For a trusted local integration, the host issues an expiring recovery/inspection
grant with `allConfiguration: true` and the affected account IDs. The existing
host approval binds the exact operation parameters. The invocation sequence is
the same for missing or readable CURRENT.

```js
const request = (method, params) => ({version: '3+1.1', method, params})
const health = await gateway.request(handle, request('getEngineHealth', {
  view: 'recovery'
}), actor)
const params = {
  previewToken: health.data.previewToken,
  idempotencyKey: crypto.randomUUID(),
  ...(health.data.eligibility === 'confirmation-required' ? {replace: true} : {})
}
// The trusted host records the user's approval of these exact parameters.
const attempt = await gateway.request(handle, request('recoverOperations', params), actor)
const evidence = await gateway.request(handle, request('getEngineHealth', {
  view: 'recovery',
  receiptId: attempt.data.operationId
}), actor)
```

Read a new preview for `RECOVERY_EVIDENCE_CHANGED`, after a partial result or
when local storage has become available. Use a new idempotency key for the new
attempt. A duplicate successful request with the same key and intent in the same
worker returns the existing result. A concurrently admitted request sees
`RECOVERY_IN_PROGRESS`. Recovery bounds storage work at four seconds per
phase, native reconciliation at nine seconds and recorder confirmation at
300 ms. Storage calls already submitted retain their actual settlement rules.
A failed recorder leaves the structured response available.

## Forecast and limits

The Shelf checks Chromium's local origin quota estimate once at startup and
offers an export reminder when reported use reaches 90 percent. Browser-origin
quota can differ from physical free disk space. Missing estimates and physical
disk depletion may provide no warning.

The Google Drive authorization owner continues to verify live identity and
retry eligible browser token settlement. Its short, existing login continuation
may allow an immediate verified save in the same browser session. Recovery
does not alter that owner. Disposable fixture reconnection and save succeeded.
The precise trigger for the owner's earlier spontaneous Google recovery remains
unconfirmed.

A real Chrome worker may be suspended independently of recovery. The
same-session tests checked the original worker marker, extension identity,
the Shelf document and downloaded output. Physical Windows low-disk testing
and authorized live-provider acceptance still require owner evidence. The
Customer Journey Laboratory remains independent.

See [qualification and reproduction](QUALIFICATION.md) and the
[Manifest parity inventory](MANIFEST_PARITY.md).
