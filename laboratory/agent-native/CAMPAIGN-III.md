# Campaign III research guide

ReDown 1.0.16 Alpha 1 and Chrome 3.35.16. The frozen runtime is `901b66a59b2bd563aeb31a062b7a02ae38c03b1a`, tree `842cfd90db0d56655708fa6c48705dc595eff87a`. The canonical Script_belongs_here schema is v2. The package receipt, generated research input hash and handoff Git revision record distinct identities. [Version catalog](version-catalog.json) · [Package parity](evidence/campaign-iii/protected-parity.json) · [Owner work order](../CODEX_CAMPAIGN_III_RESEARCH_FLYWHEEL.md)

## Orient and select a question

From the repository root, start with the exact capability, source symbol, state key, issue, or symptom. Compare time to find usable evidence with the previous command in the benchmark. Read the outcome and provenance before attempting a replay.

```sh
python3 -B laboratory/agent-native/query.py current orient
python3 -B laboratory/agent-native/query.py campaign3 plan NO_PENDING_SETUP
python3 -B laboratory/agent-native/query.py campaign3 seams receipt-chrome-id:
python3 -B laboratory/agent-native/query.py campaign3 chain state:menuManifestState.undo
python3 -B laboratory/agent-native/query.py campaign3 chain iii:native-delivery
python3 -B laboratory/agent-native/query.py campaign3 impact src/chrome/receipt-delivery.mjs
python3 -B laboratory/agent-native/query.py campaign3 delta src/manifest/service.mjs
python3 -B laboratory/agent-native/query.py campaign3 gaps manifest
python3 -B laboratory/agent-native/query.py campaign3 matrix iii:native-delivery
```

An AST candidate identifies a boundary to inspect. A resolved static edge identifies a lexical relationship. A controlled record identifies observations for the exact fixture and revision. Review the owner, effects, prerequisites, correlation, and unresolved receivers before selecting a probe. Exit 1 identifies a lookup without results in its indexed scope or an unsupported historical query. Exit 2 identifies ambiguity or an invalid command. Exit 3 identifies invalid or stale inputs. The v1 capability IDs and Campaign II command grammar are retained.

## Replay a reviewed fixture

Use Linux with Bubblewrap, system Python, libseccomp, Node and dependencies from the checked-in root lockfile. Select a new external evidence directory for each run. Shell values below are chosen by the operator. Commands returned by the index are descriptions.

```sh
revision=901b66a59b2bd563aeb31a062b7a02ae38c03b1a
python3 -B laboratory/agent-native/campaign3/probe.py manifest-readback --revision "$revision" --plan
evidence=$(mktemp -d)
python3 -B laboratory/agent-native/campaign3/replay.py manifest --revision "$revision" --evidence-dir "$evidence"
```

The runner stages only selected Git paths and the pinned deterministic dependency. It checks the fixture input bytes and disposable resource cleanup, uses a read-only fixture mount, denies access outside the fixture through Node permissions, checks the isolated interfaces, verifies kernel socket denial, and holds a per-user lock while executing. Receipts record fixture and dependency hashes, resource limits, outcome and raw trace hash. The independent validator checks expected controls, exit status and trace membership before the index accepts a result. Each chain stops after a failed prerequisite or at two stages; it never spawns an arbitrary command from a record.

## Refresh and resume

Install the pinned parser with `npm --prefix laboratory/agent-native/parser ci --ignore-scripts --no-audit --no-fund`. Use a fresh external cache file. Git source and fixture evidence drive generation. Generated outputs contribute to the delivery inventory without becoming new source facts.

```sh
cache=$(mktemp -d)/campaign3.json
python3 -B laboratory/agent-native/query.py campaign2 refresh --revision current --cache "$cache"
python3 -B laboratory/agent-native/query.py current rebuild
python3 -B laboratory/agent-native/query.py campaign2 check --revision current --full --legacy
python3 -B laboratory/agent-native/query.py current validate
python3 -B laboratory/agent-native/query.py campaign3 delta --revision "$(git rev-parse HEAD)"
```

Run orientation and affected-delta planning at the start of each authorized campaign. Reuse the existing instruments first, carry only applicable evidence forward, and record dependency anchors and a follow-up for each generally reusable discovery. Recheck invalidated observations before promoting them. Keep the original observations and uncertainty when a new run changes the interpretation. [Base v4 standing requirement](../CODEX_STANDING_BASE_V4_DELTA.md) · [Campaign II historical reference](CAMPAIGN-II.md) · [Postponed machinery](../../codex/postponed/README.md) · [Evidence and continuation](evidence/campaign-iii/HANDOFF.md)
