# Journey contract — proposed starting format

A journey is a versioned, declarative scenario, not a second implementation of the product. Use existing right-click scenario format where practical; map these illustrative fields to it or extend compatibly after review. Keep fixtures and expected outcomes independently frozen; no scripts that merely assert their own generated output.

- Fixture identity: stable ID, revision, relative path, media type, expected filename, byte length and SHA-256, source/license and stable DOM selector. Compute hashes after creating actual fixture bytes; no fabricated checksums.
- Preconditions: exact approved runtime/package, disposable profile, verified account/scope if remote, fixture origin class, baseline Manifest, known expected modes, viewport/OS scale/locale, explicit live/desktop authority.
- Steps: typed operation, stable target ID or accessible label, observed ready state, timeout, execution layer, expected response and permitted side effects. Resolve physical coordinates from measured element rectangle and calibrated window, never blind screen clicks. Native context menu must be observed independently; no DOM simulation presented as native.
- Oracle: expected membership/absence, semantic configuration comparison, exact source/destination/output and hash equality, receipt and no unintended effects; snapshot expected before execution. Relevant real operations may require approved provider fixture.
- Result: PASS / FAIL / BLOCKED / PARTIAL / NOT_RUN; exact evidence tier (source/controlled/HTTP fixture/installed native/physical/live), start/end, steps attempted, retries, error codes, actual observed state, output identity/hash, source/package/fixture identity, resource metrics and redacted evidence links. No PASS from a skipped or blocked step.
- Teardown: dismiss menus, release owned resources and restore disposable config via authorized existing mechanisms, retain verified evidence. Never delete arbitrary cloud data. Stop on focus loss or uncertain authorization. Explicit cleanup for owned test resources only.

## Initial case inventory (proposal)

| ID | Purpose | Expected observation |
|---|---|---|
| RC-001 | All modes to Simple-only via actual UI | Narrow/Depth disappear; Simple save exact bytes |
| RC-002 | Narrow-only / nested target | Correct registered/menu path and destination |
| RC-003 | Depth-only | Correct physical depth and target |
| RC-004 | Disable modes / no eligible target | Only permitted remaining entries; no accidental save |
| RC-005 | Hidden or unavailable destination | Expected suppression or required action, no unintended write |
| MF-001 | Export/import existing Menu | Semantic state matches; no extra cloud creation |
| MF-002 | Missing feasible locations, Yes | Exact approved resources created once; apply only after verified |
| MF-003 | Missing locations, No | No create; explicit partial or cancel |
| MF-004 | Missing permissions/stale plan | Stop with action required; no unintended mutation |
| MF-005 | Screenshot Manifest | Existing snapshot/confirmation, exact rules; native capture where feasible |
| MF-006 | Invalid/oversized input / cancellation | Existing config and cloud unchanged |
| MF-007 | Reopen/resume/undo | Valid existing contract; truthful partial and native ACK |

See example-journeys.json for a proposed machine-readable sketch. No executable runner, fixture assets or manifests are claimed to exist yet. First implementation must freeze actual expected menu labels/paths and fixture hashes against approved product contracts, not infer expected outcomes from the implementation under test.
