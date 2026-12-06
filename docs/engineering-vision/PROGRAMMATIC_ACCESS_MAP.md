# Permanent programmatic access and change-map convention

Owner direction, December 5, 2026. Governing principle: **maximum practical programmatic coverage with minimum architectural expansion. We do not increase complexity or computational overhead; we simply increase accessibility.** See [Permanent Engineering Vision](PERMANENT_ENGINEERING_VISION.md). This is a development documentation convention for all future Codex runs, not a new API, runtime feature, telemetry system, or independent implementation assignment.

## One authoritative contract, many safe routes

Start with existing production registry, typed schemas, exports and service owners (for example src/api/service.mjs, src/api/service.d.ts and docs/api/API-COMMAND-REFERENCE.md where applicable). Discover real entry points before extending them. An ordinary programmer, script or authorized agent should be able to start from the customer action, symbol, method, decision ID or test and trace to the same canonical production behavior. The map is a navigation/index and evidence record, not another authority, generated runtime registry, dispatch engine, credential store or separate test harness. Never expose raw credentials, arbitrary execution or bypass consent. Presentation-only and browser-owned interactions can be observable/testable through existing browser seams without a public RPC.

## Bounded incremental mapping

For each active assignment:
1. Locate any existing compatible machine-readable operation/ownership map; extend it rather than duplicating it. If none is suitable, maintain a small versioned JSON file outside packaged extension inputs, linked from the active request and ledger. For Graft-2 use laboratory/GRAFT-2-ACCESS-MAP.json unless a compatible existing map is found. Reuse the existing registry and typed schemas for actual callable contracts; reference them rather than transcribing entire schemas.
2. Before edits enumerate meaningful affected semantic operations, state transitions and presentation/test seams; include immediate upstream/downstream boundaries that could regress. Do not inventory unrelated whole-repository code. Map before/after, including unchanged protected entry paths. Use stable capability IDs and current decision IDs; record deleted/renamed paths and successor or no replacement. Keep a revisioned record in Git rather than duplicating history in every row.
3. For each row capture current owner, path and symbol (line optional), real callers/consumers, inputs/results/state authority, access route, authorization/human prerequisites, test and evidence status, and gap or rationale for not exposing. Distinguish public/scoped API, internal module export, existing CLI/script, browser-mediated, user-mediated, presentation-only and unsupported/unknown. An internal export is not proof of authorized external access; an API name is not proof that it is reachable or works.
4. Reuse or minimally extend an existing in-scope interface when that improves meaningful access with no duplicate business logic or unnecessary compute. Prefer static metadata, existing on-demand inspection, existing diagnostics and test seams. Do not add polling, listeners, state stores, dependencies, extra startup work or background activity just to make a map or expose a feature. No new endpoints solely to improve coverage counts. If a missing route is unsafe, genuinely browser-only, too costly, or outside scope, record the reason and proposed smallest later extension. Protect authorization and validated scopes at the actual execution boundary.
5. Update the map with each substantive checkpoint and handoff. Check real source symbols, current schema/registry, referenced tests and exact revision; execute applicable existing script/API routes and record actual outcomes. Validate JSON syntax, unique IDs, nonempty required fields, referenced source/test paths (or explicit removed/missing reason), and consistency with the decision register using existing tooling or standard library, off-runtime. Confirm map not included in package. Report mapped rows / inventoried rows, tested routes / applicable routes, before/after practical access and remaining gaps; distinguish source inspection from executed tests and live acceptance. Avoid inflating denominator with aliases or decorative implementation details. No claim of complete universal parity.

## Minimal interoperable JSON shape

Use ordinary UTF-8 JSON, schemaVersion 1, repo-relative paths and stable IDs. The following is illustrative, not a claim of implemented coverage. Reuse a compatible existing format if available, documenting field equivalents. Store a reviewed source revision (the immutable code snapshot inspected); a later documentation-only commit may record it without trying to embed its own self-referential SHA. Use Git history and ledger for revisions of the map itself.

```json
{
  "schemaVersion": 1,
  "assignment": "graft-2-release",
  "baselineRevision": "<immutable baseline commit>",
  "reviewedSourceRevision": "<immutable inspected source commit>",
  "inventoryScope": "directly affected operations and immediate protected boundaries",
  "entries": [
    {
      "id": "history.search",
      "decisionIds": ["S01", "S02"],
      "customerAction": "Search History",
      "owner": {
        "path": "src/queue/store.mjs",
        "symbol": "createHistoryStore",
        "stateAuthority": "existing History store"
      },
      "callers": [
        {"path": "extension/queue-page.mjs", "symbol": "mountHistoryV2"}
      ],
      "routes": [
        {
          "kind": "internal-module",
          "contractRef": "src/queue/store.mjs",
          "entry": "store.page",
          "before": "source-inspected",
          "after": "not-tested",
          "prerequisites": "authorized extension context and existing History store",
          "sideEffects": "read-only"
        }
      ],
      "inputsAndResultsRef": "src/queue/store.mjs",
      "protectedBoundaries": ["no provider request", "existing stored records"],
      "tests": [
        {
          "command": null,
          "result": "NOT_RUN",
          "tier": "source-inspection",
          "evidenceRef": null
        }
      ],
      "gap": "External authorized script reachability not yet established",
      "proposedMinimalExtension": null,
      "status": "OPEN"
    }
  ]
}
```

The example is deliberately incomplete and must not be copied as verified evidence. Real rows specify exact tested commands, test case IDs, revision and evidence paths when available; use explicit null/unknown with reason where blocked. Use stable status vocabulary: OPEN, PARTIAL, VERIFIED (state evidence tier), BLOCKED, DEFERRED, UNSUPPORTED. Route categories and test results may use documented existing equivalents. Keep the map compact; reference existing ledgers, source, schemas and evidence rather than embedding logs, customer data or duplicate specifications. No new runtime artifact is needed. 

## Inheritance rule

Future Codex instructions must cite this permanent principle and maintain or extend the applicable map as work progresses. Carry this document and the standing rule into successor branches when inheriting work; preserve prior versions in Git. The active assignment determines implementation scope. Documentation-only lab imports and deferred work remain deferred. A code change should not leave the affected capability harder for authorized programs to discover, exercise or verify; if constrained, document the reason and mitigation. **Don't rebuild what you can extend.**

## Repository-wide mapping and STI

Default scope is incremental. An explicitly authorized broad mapping assignment may inventory across current production and active harnesses; distinguish archive/reference code. Connect existing maps, canonical registry/schema, symbols, diagnostics, journeys/tests and provenance with standard bidirectional traceability and impact-analysis terminology and interoperable formats. Prefer existing tooling over boilerplate. Static inventory is not proof of runtime reachability. See [STI practice](SPEED_OF_TRACING_TO_ISSUE.md).
