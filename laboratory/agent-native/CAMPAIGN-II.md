# Campaign II engineering reference

ReDown **1.0.15 Alpha 1**, Chrome **3.35.15**. The frozen build source is `6602927b5a40db3ca77ec33bb0a09e8f2689dc4d`, tree `10fc537a90d1c56fd1a0377476db7c7529162faa`. Knowledge release `graft-4.knowledge.3` adds the independently versioned capability schema v1. This is a local research checkpoint. [Protected-byte audit](evidence/campaign-ii/protected-parity.json) · [Version catalog](version-catalog.json) · [Active work order](../CODEX_1_0_15_KNOWLEDGE_EXTRACTION.md)

Start with the question or subsystem in [Script_belongs_here](Script_belongs_here.md). The existing current profile still indexes JavaScript, operation access, issues, documents and their source-backed graph. The Campaign II profile adds structure, capability discovery, exact census by revision, conditional routes and evidence. [Decision tables](campaign2/ROUTES.md) · [Canonical issues](../../bugs-and-issues/README.md) · [Postponed work](../../codex/postponed/README.md)

```sh
python3 -B laboratory/agent-native/query.py current orient
python3 -B laboratory/agent-native/query.py current related state:menuManifestState.undo --direction dependents
python3 -B laboratory/agent-native/query.py campaign2 capabilities state:menuManifestState.undo
python3 -B laboratory/agent-native/query.py campaign2 instrument native
python3 -B laboratory/agent-native/query.py campaign2 errors NO_PENDING_SETUP --exact
python3 -B laboratory/agent-native/query.py campaign2 evidence --revision campaign-i2
python3 -B laboratory/agent-native/query.py campaign2 diff campaign-i2 --revision current --domain packaging
python3 -B laboratory/agent-native/query.py campaign2 inventory --revision "$(git rev-parse HEAD)"
python3 -B laboratory/agent-native/query.py campaign2 gaps
python3 -B laboratory/agent-native/query.py campaign2 intake --domain native
python3 -B laboratory/agent-native/query.py campaign2 history B02
```

Pass `--format text` immediately after the profile. Queries page with `--offset` and `--limit`. JSON results include source and extractor identities. Exit 1 means no match in scope or an unsupported snapshot, 2 means ambiguity or usage, and 3 means stale or invalid. Source matching across versions attests to the anchored bytes. Controlled evidence carries its own tested revision.

## Refresh and review

Install pinned parser dependencies using `npm --prefix laboratory/agent-native/parser ci --ignore-scripts --no-audit --no-fund`. Use a fresh external cache path and a full immutable target commit or catalog ID. The source/capability store is Git-backed. The cache is disposable and keyed by blob, parser and extractor fingerprint.

```sh
python3 -B laboratory/agent-native/query.py campaign2 plan --revision current
python3 -B laboratory/agent-native/query.py campaign2 refresh --revision current --legacy --cache /workspace/campaign-ii-extract-cache.json
python3 -B laboratory/agent-native/query.py campaign2 check --revision current --full --legacy
python3 -B laboratory/agent-native/query.py current rebuild --check
python3 -B laboratory/agent-native/query.py current validate
python3 -B laboratory/agent-native/query.py base-v4 validate
python3 -B laboratory/agent-native/query.py campaign-i validate
python3 -B laboratory/agent-native/query.py campaign-i2 validate
```

Use `refresh --domain manifest` for a preview that reuses the same cache and does not promote a partial output. Use `--dry-run` to see the extraction budget and `--full` to bypass the cache. The exact inventory can describe a final handoff tree separately from the frozen extraction input tree. Generated indexes, receipts and evidence are inventory artifacts. The output manifest records hashes after validation. It is written last and readers reject mismatching bytes. A source blob change marks dependent reviewed capability claims pending until independently rechecked. Original evidence stays at its recorded revision.

For an experiment, select the instrument from the index and create one empty external receipt directory per run. The runner checks revision and fixture bytes, fences paths, denies network sockets, and preserves a receipt at exit. Verify before/after tracked-byte digest, index/worktree status, resource disposal and raw-output hash. If the controller is killed before receipt creation, find that run's exact disposable worktree using the evidence directory and `git worktree list`. Preserve its log and diff, inspect every changed path, restore only the designated experiment-owned edits, and independently compare to the recorded pin before removing the worktree. Keep further experiments paused when restoration is unverified.

The pinned Chromium package-continuity and strict archival recovery harness runs with `python3 -B laboratory/agent-native/campaign2/browser_recovery.py --evidence-dir /workspace/campaign-ii-current-replay`. The exact candidate strict run exits 1 with two retained red cells. Check the structured outcomes and restoration receipt. [Qualified scope and exact gates](evidence/campaign-ii/qualification.json)

## Continuation

Use the [checkpoint](evidence/campaign-ii/handoff.json) and [planned machinery resumption](../../codex/postponed/CAMPAIGN_II_RESUMPTION.md). Prioritize `II-B02` and `II-B01` independently, then `II-B03-B04` and `II-B05`. Source, controlled fixture, installed Chrome and live-provider evidence have separate qualification requirements. The Campaign I.2 report retains the historical recovery outcomes and installed policy blocker. [Campaign I.2 reference](CAMPAIGN-I2.md)
