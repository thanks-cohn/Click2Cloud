# ReDown agent-native reference

[Mini 0.1.9](campaign12/XII.3.md) · [Install and pilot](campaign12/PILOT.md) · [Qualification and instrument records](evidence/campaign-xii/0.1.9/qualification.json). Use `python3 -B laboratory/agent-native/query.py current navigate XII3` from the repository root.

[Current Version](CURRENT-VERSION.md) is the entry point for the version, claims, Scripts (Full-Coverage), PyAutoGUI, Snowball ledger and current continuation.

Start with the [Graft-4 engineering reference](REFERENCE.md), [documentation catalog](DOCUMENTATION.md) and [canonical issue register](../../bugs-and-issues/README.md).

```sh
python3 -B laboratory/agent-native/query.py current orient
python3 -B laboratory/agent-native/query.py current get commitMenuManifest --type api
python3 -B laboratory/agent-native/query.py current issues B02
python3 -B laboratory/agent-native/query.py current validate
```

[Contracts, coverage and maintenance](GRAFT-4.md) · [Investigation and evidence](../../docs/engineering/graft-4-investigation.md) · [Deferred repair proposals](../../docs/engineering/graft-4-repair-requests.md)

The sections below retain the historical Campaigns 001–005 commands and provenance. Campaign 005 reference and proof commands are available via the `graft3` profile on the matching source checkout. The legacy top-level commands still study the earlier historical pin.

## Historical Campaigns 001–003

Campaign `001` studies production `deadeed78990e575a176eb30af06b02936d2f271` from owner-approved checkout `131973fe5973d840a6bb47fc714aa23e0bfaa274`. Product 1.0.9 Alpha 1, Chrome 3.35.9, trusted API 3+1.1, Python lab protocol 1.0.0 and remote protocol `click2cloud-remote-2` are distinct identities. [Request](../CODEX_AGENT_NATIVE_QUALIFICATION.md) · [Charter](../../docs/engineering-vision/AGENT_NATIVE_ENGINEERING_VISION.md)

Start with [the 1.0.9 rule-to-API reference](../../1.0.9/RULE-API-REFERENCE.md) for inherited authoritative tables and evidence. Treat recorded controlled results, installed browser results, physical acceptance and live-provider execution as separate evidence tiers. [Campaign 001](CAMPAIGN-001.md) records active decisions and how to resume.

## Campaign 002

Start with the [Campaign 002 checkpoint](CAMPAIGN-002.md) for the scoped screenshot proof, dependency paths, package evidence and next research action. The [owner request](../CODEX_AGENT_NATIVE_CAMPAIGN_002.md), [frozen design](CAMPAIGN-002-DESIGN.md) and Campaign 001 evidence retain their distinct roles.

## Campaign 003

[Checkpoint](CAMPAIGN-003.md) · [Request](../CODEX_AGENT_NATIVE_CAMPAIGN_003.md) · [Continuation](continuation.json). The verified lookup now covers CURRENT, authorization, native lifecycle and save, portable manifests and retained result projection. TinyFish is suspended.

## Find the owner and evidence

```bash
python3 laboratory/agent-native/query.py orient --brief
python3 laboratory/agent-native/query.py get N08 --type rule
python3 laboratory/agent-native/query.py get getGalleryLoadingVisual --type method
python3 laboratory/agent-native/query.py get screenshotRulesV1 --type state
python3 laboratory/agent-native/query.py get MODE-07 --type journey
python3 laboratory/agent-native/query.py get SCREENSHOT_NO_MATCHING_RULES --type diagnostic
python3 laboratory/agent-native/query.py related MODE-07 --type journey
python3 laboratory/agent-native/query.py anchor capturePlan
python3 laboratory/agent-native/query.py impact <before-commit> <after-commit>
python3 laboratory/agent-native/query.py inventory --prefix extension/ --limit 20 --offset 0
python3 laboratory/agent-native/query.py coverage
python3 laboratory/agent-native/query.py validate
python3 -B laboratory/agent-native/test_query.py
```

The reviewed screenshot slice augments the existing lookup. Use exact file paths, `state:screenshotRulesV1` or `operation:SS-SHORTCUT-01`:

```bash
python3 -B laboratory/agent-native/query.py related src/screenshot/rules.mjs --topology --direction dependents --depth 3
python3 -B laboratory/agent-native/query.py related state:screenshotRulesV1 --topology
python3 -B laboratory/agent-native/query.py impact <before> <after> --topology --depth 2
python3 -B laboratory/agent-native/query.py get SS-FAIL-CLOSED-002 --type claim
```

`related --topology` derives both directions from the [reviewed relationships](topology.json). Each path is in query direction. The edge's actor, action and object preserve its original orientation. Parallel direct edges remain visible. Deeper results give one shortest path per direction. `unknownCount`, `depthBound`, `total` and `truncated` disclose limits. Use `--offset` with the same depth and direction to page. For `impact --topology`, exit 3 with `topologyApplicable: false` means the graph cannot speak for the before tree. Actual Git path operations remain visible.

Claim lookup shows the expected observation, probe and required edges. Run `python3 -B laboratory/agent-native/query.py verify --runtime <frozen-built-checkout>` for fresh execution, or add `--claim <ID>` to select a probe. The portable runner checks the exact frozen package and compares the matching raw attempt to the structured claim. Exit 1 means failed or unavailable proof. Installed Chrome, physical behavior and live providers have separate evidence requirements. [Campaign 003 evidence](CAMPAIGN-003.md)

```bash
python3 -B laboratory/agent-native/query.py related operation:ANC-MANIFEST-03 --topology --direction dependencies --depth 2
python3 -B laboratory/agent-native/query.py get inspectRemoteHistory --type method
```

Read [atlas](atlas.tsv) for data flow, ownership, boundaries and failure handling across 15 domains. [State](state.tsv) gives the captured persistence keys, readers/writers and defaults. [Access and route guide](ACCESS.md) covers invocation and restrictions. [Owner Addendum 1](OWNER-ADDENDUM.md) has near-term evidence and future requirements. [Version history](../../1.0.9/PROVENANCE.md) separates actual product labels, protocol identity and normalized chronology.

The Python 3.12+ query requires Git and the repository checkout. It returns one UTF-8 JSON object. Exit 0 means a completed lookup, 1 no match, 2 ambiguity or CLI usage error, and 3 active validation errors. Use `--type` to resolve same-ID rule and provenance records. `related` follows typed edges in one hop with explicit direction. `anchor` accepts an exact path or symbol. `impact` returns directly referenced changed paths, so review dynamic and transitive edges separately. `inventory` pages source blobs from the pinned Git tree. All other bounded lookups default to eight records and return the total and truncation flag. A command in a record is data; use a new explicit invocation to run it.

`studiedRuntimeRevision` identifies the runtime. `knowledgeRevision` records Git HEAD and `knowledgeInputSha256` fingerprints the active inputs, including uncommitted edits to those records. For an existing report, keep both identities and the fixture or package hash. A direct-file match in `impact` means evidence requires review. Runtime changes also require explicit applicability review. The earlier STI data and `1.0.9/trace.py` retain their historical pin and protocol. [Original replay](../../1.0.9/sti/README.md)

### Repeat the controlled build and smoke checks

Linux, from the assigned research checkout, with Node 22+ (24.22.1 used), npm 11.9.0, Git and Python 3.12.14.

```bash
runtime=$(mktemp -d)
git worktree add --detach "$runtime" deadeed78990e575a176eb30af06b02936d2f271
(cd "$runtime" && npm ci --ignore-scripts --no-audit --no-fund && npm run build:extension && npm run check:api-docs)
python3 laboratory/agent-native/query.py validate
timeout 30 node laboratory/agent-native/trusted-api-probe.mjs "$runtime" > trusted-api.json
git -C "$runtime" status --short --untracked-files=all
# After collecting your results and checking the worktree, remove the disposable checkout.
git worktree remove "$runtime"
```

PowerShell equivalent, from the research checkout, for the build and script. Set the output path outside the artifact before comparing package contents. Windows execution remains an open environment cell.

```powershell
$runtime = Join-Path ([System.IO.Path]::GetTempPath()) ("redown-" + [guid]::NewGuid())
git worktree add --detach $runtime deadeed78990e575a176eb30af06b02936d2f271
Push-Location $runtime
try {
  npm ci --ignore-scripts --no-audit --no-fund
  if ($LASTEXITCODE) { throw "npm ci failed" }
  npm run build:extension
  if ($LASTEXITCODE) { throw "build failed" }
  npm run check:api-docs
  if ($LASTEXITCODE) { throw "API docs check failed" }
} finally { Pop-Location }
python laboratory/agent-native/query.py validate
node laboratory/agent-native/trusted-api-probe.mjs $runtime > trusted-api.json
git -C $runtime status --short --untracked-files=all
git worktree remove $runtime
```

## Continue Campaign 001

Read the [phase and safeguard handoff](CAMPAIGN-001.md#campaign-closeout), then select a runnable item in the [risk-sorted continuation queue](continuation.json). The result is controlled research and package identity evidence. Qualification is open.

- Use `query.py resolve "Classic fallback"` for an indexed exact phrase. The [STI trial](STI-001.md) documents the results and their limits.
- See the [readiness policy and evaluator](READINESS.md) for artifact-bound gates and owner acceptance.
- See [lab and continuity preparation](LAB.md) for the environment schema and isolated runner.
