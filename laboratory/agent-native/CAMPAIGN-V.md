# Campaign V research and continuation

Start with [the immutable work order](../CODEX_CAMPAIGN_V_SEMANTIC_RESEARCH.md), the [standing charter](../../self-sustaining-and-understanding-aspect/README.md) and [Campaign IV research](CAMPAIGN-IV.md). The incoming .17 runtime is `298ebf1884a470ef66878a64fc8454c97cf7fffd`. The .17 knowledge handoff is `b224124b4ea9f8323110f4b7d04344648559f412`. The [machine handoff](evidence/campaign-v/handoff.json) identifies the reviewed checkpoint, package and qualification revisions.

## Direct review

```sh
python3 -B laboratory/agent-native/query.py campaign5 coverage
python3 -B laboratory/agent-native/query.py campaign5 lookup recentLoginGrant --limit 1
python3 -B laboratory/agent-native/query.py campaign5 units src/basic/lib/auth.js --limit 20
python3 -B laboratory/agent-native/query.py campaign5 unresolved --status SOURCE_RESOLVED --limit 20
python3 -B laboratory/agent-native/query.py campaign5 queue --role runtime-or-build --limit 20
python3 -B laboratory/agent-native/query.py campaign5 catalog
```

The [direct review records](campaign5/semantic-review.json) contain the agent's source-grounded explanations, exact revision/blob and inclusive lines, direction and type of relationships, lineage blobs, test routes and open questions. Inspect source with the returned `git show` argument array. Unreviewed inclusive line intervals cover entire candidate files, including gaps between indexed symbols. The units command projects the inherited structural candidates over those intervals. A structural candidate within a direct span is a locator, and the corresponding explanation is the evidence of review. [Frozen .17 handoff inventory](evidence/campaign-v/handoff17-review.json.gz) · [Frozen .17 runtime inventory](evidence/campaign-v/runtime17-review.json.gz)

The ledger accounts for every tracked Git path at both profiles. Review scope is provisional where a textual object still needs authorship or format triage. Some evidence and older derived copies are queued conservatively until provenance can be checked. Exact duplicate blob occurrence counts are retained, while review does not transfer across different paths automatically because integration context can differ. Binary/archived objects remain visible by Git identity. Some archives exceed the bounded read and remain in scope triage. Evidence and direct review denominators remain separate. Claims tied to changed bytes appear as stale for that revision.

Use `--revision FULL_SHA` for the next exact Git checkpoint. Advance the reviewed batch from the queue, open original source and related callers, update the machine record, and replay affected fixtures. Select the next source by priority, then domain and path. Revalidate receiver edges when any wired file changes. Preserve the original 20,013-site queue and keep the expanded parser corpus separate. To regenerate the frozen ledger, run `campaign5 inventory --revision FULL_SHA --refresh --output /external/new-review.json.gz`. Output is deterministic for the same code and review inputs.

The starting audit recomputes the incoming counts from the canonical artifacts. The [Base v4 delta](evidence/campaign-v/base-v4-delta.json.gz) is a complete path/hunk accounting against the correct annotated tag. The carrier abbreviated the tree to a string that Git could not resolve. The verified tree in the standing document and the annotated tag is `e7d0098c263f8e10e93a6cf444acfb5a1fa1f1c7`. Preserve the existing ratchet mechanism traces and follow the two new dossiers for the next mechanism review. [Starting audit](evidence/campaign-v/baseline-audit.json)

## Evidence and research commands

Campaign V reuses the existing 39-instrument sweep on .16 and .17 and the seven .15 replays. The evidence pack includes original runner receipts, raw output and scope. The standalone Campaign V instruments add a Google lifetime/choice-read matrix, Manifest Undo displacement with a reopened synthetic IndexedDB connection, and transfer helper outcome/Retry-After controls. Each uses a fixed scenario allowlist and inherits the Bubblewrap namespace and seccomp socket-denial guard. Fixtures stage protected Git source as read-only. None of these fixtures touches a real profile or service. [Evidence archive](evidence/campaign-v/replays.zip) · [Catalog and acquisition routes](evidence/campaign-v/research-access.json)

```sh
out=$(mktemp -d)
python3 -B laboratory/agent-native/campaign5/probe.py google-lifetime --revision 298ebf1884a470ef66878a64fc8454c97cf7fffd --output "$out"
out=$(mktemp -d)
python3 -B laboratory/agent-native/campaign5/probe.py manifest-undo-displacement --revision 298ebf1884a470ef66878a64fc8454c97cf7fffd --output "$out"
out=$(mktemp -d)
python3 -B laboratory/agent-native/campaign5/probe.py transfer-outcomes --revision 298ebf1884a470ef66878a64fc8454c97cf7fffd --output "$out"
```

The P0 package collector supports the pinned .16, .17 and .18 reference receipts. From an already-built matching .18 checkout containing the updated collector, use this one command in Windows CMD.

```cmd
py -3 laboratory\agent-native\campaign4\owner_collect.py collect --version 18
```

It checks the installed-build prerequisites at the unpacked package level. Read the reported external `evidence.json` and return just that JSON when sharing is authorized. `plan` explains what is read. `validate --version 18 --evidence <file>` checks successful report shape and pinned expectations. The metadata revision is the literal embedded in the package. An independent Git/build comparison is needed to attribute it to a checkout. Reproducible Linux controls cover exact .17 package, uniformly CRLF reference text, mixed lines, altered list, stale and paired altered receipts, and link rejection. Windows execution and the owner's actual reference bytes are unobserved. [Controls](evidence/campaign-v/preflight.json)

## Findings and outstanding acquisition

- [P0 reports and repair dossiers](evidence/campaign-v/REPAIR-DOSSIERS.md) preserves separate owner reports for upgrade/reload and Shelf close. The controlled worker-owner replacement can produce a Reconnect projection with the durable Google connection retained. The first divergence is passive token acquisition. The installed cause and independently confirmed save bytes in the affected profile remain open.
- The Manifest B02 fixture reproduced first Undo displacement after a failed second Apply. The prior receipt and CURRENT survived a reopened store. B01 has a scoped synthetic root/sibling reproduction and separate readiness and continuity cohorts. Link each before accepting a future product repair.
- Continue exact first-party review from the ledger, starting with remaining auth camera and background ownership, Cloudflare setup/CURRENT, native dispatch, and shipping UI/HTML/CSS. The unresolved receiver queue, 101 spelling candidates, remaining historical intake, test/workflow sources, API method traces, and negative lifecycle matrix are still open. The historical 13 research failures and two archived cells remain separately scoped. Review progress is partial.
- Google installed lifecycle and actual provider saves require suitable isolated Chrome plus separately authorized provider-side effects for real saves. Physical right-click, shortcut and native acknowledgements remain owner-environment work where Cloud policy blocks installation. Use the existing controlled probes to narrow the question before requesting owner collection.
