# Campaign II handoff

The execution branch is `codex/1.0.15-knowledge-extraction`. Its parent history preserves the owner launch at `631687132d2696c5873f1807e13451f9673e0603`, the four-path authority import `6f97ee28`, and the research checkpoint `d5901259`. The exact runtime commit is `6602927b5a40db3ca77ec33bb0a09e8f2689dc4d`. Resolve the checked-out handoff commit with `git rev-parse HEAD`; it is independent of the frozen runtime and the knowledge-input fingerprint. [Restart manifest](handoff.json) · [Output identities](output-manifest.json) · [Orientation](../../CAMPAIGN-II.md)

## Baseline and deltas

| Measurement | Incoming | Campaign II |
| --- | ---: | ---: |
| Paths in frozen runtime Git tree | 3,170 | 3,319 |
| First-party JavaScript syntax facts | 53,061 | 53,061 |
| Syntax relationship sites, unresolved | 33,853 total, 20,013 unresolved | 33,853 total, 20,013 unresolved |
| Legacy reviewed topology witnesses | 46, three inherited gaps | 46, same three gaps; four additional typed links in the capability index |
| Structural facts from supplemental extraction | — | 13,317, including lexical candidates and Python AST facts |
| Document catalog entries with claim/applicability review | 71 of 2,419 | 75 of 2,436 |
| Canonical issue cases | 83 | 83, including 18 source-applicable records carried forward with byte-identical owners |
| Historical issue-bearing Markdown intake | 44 mapped of 247 candidates in 638 files | Same 44 mappings and 203 individually queryable claim-review tasks |
| Trusted API methods | 82 | 82 |
| Catalog checkpoints | 8 | 9 |
| Reviewed capability records | — | 23 across 13 domains, six with applicable controlled runs, 16 source-level/unverified records and one blocked |
| Additional claim units and follow-up entry points | — | Four claim units and three separately authorizable proposals |

The incoming path count is the retained build source; the initial knowledge handoff tree had 3,278 paths. The candidate runtime includes the research checkpoint. The exact census includes generated records as inventory, while the supplemental extractor excludes them. Its per-domain breakdown is in the refresh sample and the compressed census. JavaScript site counts use the original parser and form a separate denominator from the supplemental structural facts. [Untouched baseline](baseline.json) · [Frozen census](inventory.json.gz) · [Resumable issue intake](issue-intake.json.gz)

The old Undo lookup used the intended state ID. It could see a write going from the Manifest service to state. The topology projection interprets a write as the state depending on its writer, so that edge appears when asking for state dependencies. The dependent direction had no evidence of code reading the nested field. Campaign II anchored release, Undo and Apply-replay readers separately and added the explicit clear path. The regression test checks each direction and the exact source lines. The controlled failure retained the first receipt and unchanged CURRENT while displacing the prior preimage. [Undo case](probes/manifest-candidate/raw.txt) · [Decisions](../../campaign2/ROUTES.md)

## Qualification

| Gate | Observed outcome |
| --- | --- |
| Unpacked package, API docs and aesthetic | Build passed, 363 members verified, 82 API methods and three commands, 29 aesthetic masks and 16 eligible |
| Product suites | Baseline full 1,119/1,119; candidate full 1,119/1,119 and focused 864/864 |
| Research suites | Seven Campaign II, 13 existing current-reference and seven readiness tests passed; 19 historical query/topology tests passed on their exact knowledge checkout |
| Chromium continuity | Base v4 and incoming cohorts reopened the same disposable profile with exact configuration and receipt, under an injected native generation witness |
| Strict archival recovery | 28 passed, two historical reproductions and two failed; upgrade state divergence and mixed-host committed restoration remain open |
| Installed Chrome and Windows native | Blocked; inherited managed-policy limitation and compatible owner-approved installed fixture remain open |
| Actual provider effects | Blocked pending a separately authorized live cohort |

The .15 version-only comparison verified 16 Worker blobs and digest, exact extension identity and all other protected bytes. Only two packaged manifest copies and build metadata changed. The strict recovery cells remain release blockers. The positive Chromium cohort proves a narrower IndexedDB continuity condition and kept injected acknowledgement distinct from actual native acknowledgement. [Package parity](protected-parity.json) · [Qualification ledger](qualification.json) · [Strict archival report](browser/browser/browser.json)

## Reproducibility and remaining work

In separate local processes, full supplemental extraction took 5.36 s and an unchanged incremental refresh took 3.85–3.97 s. It reused all 356 distinct parse inputs, produced no writes and matched the clean semantic digest. Independent combined check took 7.93 s. The Undo graph query took 0.82–0.92 s; the capability lookup by state took 0.10–0.17 s. The synthetic replay changed one input, re-parsed one blob, reused its unchanged companion, and reproduced old facts from the pinned original. Adding a generated report added an inventory path and left the structural fact identities unchanged. [Benchmarks and output sizes](benchmarks.json) · [Research tests](campaign-ii-tests.log)

The probes retain 12 successful fixture runs, two restored dependency failures and two intentional socket-denial aborts. The browser starts required a shorter temporary socket path and explicit loopback resolver exception. Those failed attempts and their cleanup are retained alongside the successful continuity run and matching strict recovery retest. Core browser, package and source identities were checked independently of the JSON results. [Fixture attempt register](attempts.json) · [Browser cleanup recovery](browser/browser-first/cleanup-recovery.json) · [Final browser restoration](browser/browser-reusable/restoration.json)

Exhaustive claim review, comprehensive caller and computed-key resolution, complete state and rule graphs for the older versions, and installed/live qualification remain open. The supplemental extractor uses conservative lexical candidates for structured text and leaves uncertain runtime relationships unresolved. Begin with `II-B02`, `II-B01`, then `II-B03-B04` and `II-B05`. Remaining claim-level intake is queued by pinned path. The old A/B machinery and historical P0 obligations have a separately authorizable order, guarded by exact owners, rollback and acceptance checks. [Postponed resumption](../../../../codex/postponed/CAMPAIGN_II_RESUMPTION.md)
