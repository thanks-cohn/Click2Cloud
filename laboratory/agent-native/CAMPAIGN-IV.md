# Campaign IV research guide

> **Campaign IV precedence (2026-12-18, rdata-plus-final-polish):** Historical, separate laboratory research Campaign IV; this is not the current commercial work order. Follow [the current owner-approved Codex request](../../CAMPAIGN-IV/CODEX-REQUEST.md) and [supersession register](../../CAMPAIGN-IV/SUPERSESSION.md) for any conflict. Historical original text follows unchanged.

Start from the [owner work order](../CODEX_CAMPAIGN_IV_KNOWLEDGE_PRODUCTION.md), [permanent charter](../../self-sustaining-and-understanding-aspect/README.md), [canonical capability index](Script_belongs_here.md) and [Base v4 standing ratchet](../CODEX_STANDING_BASE_V4_DELTA.md). The [Campaign III guide](CAMPAIGN-III.md) supplies the .16 replay contract and historical query syntax.

## Find evidence by question

```sh
python3 -B laboratory/agent-native/query.py current orient
python3 -B laboratory/agent-native/query.py campaign4 coverage
python3 -B laboratory/agent-native/query.py campaign4 lookup commitMenuManifest --kind api
python3 -B laboratory/agent-native/query.py campaign4 lookup menuManifestState
python3 -B laboratory/agent-native/query.py campaign4 lookup '#repair-me'
python3 -B laboratory/agent-native/query.py campaign4 lookup OBJECT_READ_FAILED
python3 -B laboratory/agent-native/query.py campaign4 matrix B02
python3 -B laboratory/agent-native/query.py campaign4 delta src/api/config.mjs --kind mechanism
python3 -B laboratory/agent-native/query.py campaign3 plan NO_PENDING_SETUP
```

Read the returned blob, span, evidence tier, scope and next route. A spelling join is a route to inspect. The complete underlying data and evidence receipts are indexed by the [handoff](evidence/campaign-iv/HANDOFF.md).

## Collect locally

Use Linux with Bubblewrap, libseccomp, system Python and Node 24. Install dependencies from the root lockfile. The read-only plan prints exact reviewed test names, entry paths and resource limits. The external output directory must start empty. Use a new path to retry a failed fixture, and keep its first result.

```sh
python3 -B laboratory/agent-native/query.py campaign4 plan provider-proof
evidence=$(mktemp -d)
python3 -B laboratory/agent-native/query.py campaign4 collect provider-proof --output "$evidence"
python3 -B laboratory/agent-native/query.py campaign4 verify provider-proof --output "$evidence"
```

Use `campaign4 sweep all` for the bounded suite and `campaign4 chain manifest` for the typed two-stage recipe. Both use `--output` with an external directory. Use an explicit full `--revision` to bind a run to a supported pin. The default Campaign IV collection pin is the frozen .16 runtime. Verify with the original revision. Read-only queries accept invocation text as data.

## Windows package preflight

From a checkout with a built package, run this in Windows CMD with Python 3 installed.

```cmd
py -3 laboratory\agent-native\campaign4\owner_collect.py collect
```

The collector checks the canonical .17 package receipt (select `--version 16` for the historical package), every reviewed member and generated metadata. It prints the location of one external `evidence.json`. Press Ctrl+C to stop. Return only that file, after reviewing it. The collector opens no browser or real Chrome profile. Use `plan` to examine effects before running and `validate --evidence <path>` to check a returned report. Windows execution is pending. Physical right-click and shortcut evidence require a separate isolated installed-Chrome workflow.

## Refresh and verify

```sh
npm --prefix laboratory/agent-native/parser ci --ignore-scripts --no-audit --no-fund
cache=$(mktemp -d)/campaign4.json
python3 -B laboratory/agent-native/query.py campaign2 refresh --revision current --cache "$cache"
python3 -B laboratory/agent-native/query.py current rebuild
python3 -B laboratory/agent-native/query.py campaign2 check --revision current --full --legacy
python3 -B -m unittest discover -s laboratory/agent-native -p 'test_campaign4.py'
```

For complete Git trees and Base v4 deltas, run `campaign4/census.py trees` and `campaign4/census.py ratchet` with a full delivery SHA and a new external `--output` path. Run `extract` on the stable research inputs to refresh structural knowledge. Generated data contribute to the Git inventory. They are excluded from semantic extraction.
