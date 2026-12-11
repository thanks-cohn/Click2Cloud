# Campaign XI · ReDown-Mini V2

[Current Version](../CURRENT-VERSION.md) · [Work order and permanent completion standard](../../CODEX_CAMPAIGN_XI_MINI_MANIFEST_API.md) · [Local V1](../campaign10/README.md)

## ReDown Regular

[Whole-product scope](../campaign9/scope.tsv) provides the 20 original domain IDs and [Reconstruction Reference](../RECONSTRUCTION-REFERENCE.md) gives their contracts. The baseline for original observations is the exact qualified .21 runtime `92e7c980afa7925f8c452aa9ef1b15cee567154e`; .14 `987fe3d4c228443814f7a1f2206c15a64f14d1fe` and Base v4 .12 `fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4` have identical blobs on both Local source paths discussed below.

Batch XI-01 asked which authority selects a URL, which information determines its filename and what evidence identifies a native download after browser renaming or loss of the returned ID. Original [direct source review](../campaign5/semantic-review.json) adds the three nonoverlapping spans 65–102, 103–184 and 185–244 of `src/basic/lib/source.js`, complementing the inherited 1–64 span. Reuse the prior 105–177 and 178–234 spans in `src/chrome/local-save-downloads.mjs`. Original Local is authorized through the browser source-permission check for each public hop. It uses a source limit of 32 MiB and a 45-second acquisition budget, respects an outer abort, rejects private IP literals and local names, and disallows redirect downgrade. Mini acquisition uses the authorized selected frame, 12 MiB and 15 seconds, and rejects redirects. Original filename selection is disposition, explicit name, then final URL basename, with existing suffix before MIME fallback. The MIME fallback alone gives no byte-type proof.

Original handoff sets a Media Type parameter before `base64` in the data URL. Chrome item owner plus the exact marker authorizes readback, known ID is searched first, and ID-less recovery searches for the marker. Chrome actual path/name may differ from the requested name. Known completed size mismatch fails. The original comparator does not rehash bytes. A confirmed ID still requires owned readback, callbacks can arrive before or after the download call returns, and late readback does not send again. The original catch path may report rejection before a late Chrome effect is observed. These are source conclusions. Chrome behavior under URL withholding/truncation or provider metadata changes remains a separate question.

## ReDown-Mini

Local V1 is the immutable annotated tag [redown-mini-local-v1](https://github.com/thanks-cohn/Click2Cloud/tree/redown-mini-local-v1). [V1 source census](v1-semantics.tsv) explains the 38 contiguous audit units, covering 1,437 text lines across 12 paths and one binary asset. [Exact per-record anchors](v1-anchors.json) include the V1 Git revision and blob IDs. The separate Acorn syntax witness counts and Python keyword inventory catch structural drift. Span and syntax counts describe what was accounted for. Field-level causal completeness, branch outcome verification and installed qualification have separate denominators and remain open.

```sh
npm ci --prefix laboratory/agent-native/parser --ignore-scripts --no-audit --no-fund
node laboratory/agent-native/campaign11/coverage.mjs
```

The V1 repairs must preserve two distinct observations. A missing suffix follows directly from Mini source: `browser.mjs` returns the URL basename, and `operations.mjs` only preserves an existing suffix. An uncertain save has several possible failed predicates because V1 collapses exact path, owner, item, URL digest and search errors. The owner's successful disk saves lack the corresponding Chrome item and raw operation receipt, so their exact failed predicate remains open.

## Shared rules and qualification

The [pinned prior RCBS work order](https://github.com/thanks-cohn/Click2Cloud/blob/f8058fde97e02ffcfffafb12a6889a589dfb3c7a/laboratory/CODEX_RCBS_V0.1_INTEGRATION.md) resolves to blob `46861651285d7c40c171db4a3ea05260cc2319ec`. The owner supplied the exact v0.1 archive. [Canonical review import](../rcbs/README.md) preserves 132 rule reviews, 18 collision reviews and 20 scope records and verifies every exported workbook cell. All original owner and qualification states were preserved. XI rules remain separate proposals.

[Qualification](../evidence/campaign-x/qualification.json) retains the original X receipts. The [seven-day design](https://github.com/thanks-cohn/Click2Cloud/blob/868f6d04bd64ed90884c8a543b89d24e5aefb777/laboratory/automation-7-day-certified/README.md) remains **NOT_RUN**. The existing installed runner, controlled adapters, physical menu/shortcut action and independent disk oracle establish distinct tiers.

### XI-02 Local decisions under review

| ID | Conditions and precedence | Outcome and forbidden effect | Verification |
| --- | --- | --- | --- |
| XI-LOCAL-NAME | Readable, valid UTF-8 disposition, then plain disposition, then explicit source name if present, then URL basename, then a fallback. Reconcile safe suffix with recognized MIME and recognized signature. | Preserve a compatible suffix, infer a known safe suffix when missing, correct an innocuous mismatched suffix, reject active suffixes or conflicting recognized evidence. For unknown type preserve ordinary suffixes or omit an inferred suffix. Truncate stem separately from immutable output ID and extension. Do not rewrite the source bytes. | Compare independently expected names, saved bytes, and admitted/rejected effect counts. |
| XI-LOCAL-PROOF | Known Chrome ID first. Fresh writes carry a per-output marker. Original V1 rows use exact legacy path/owner/digest; new rows require exact owner/marker/digest and ID consistency. | Persist requested target and separately observed actual target and browser state. Missing/ambiguous proof is uncertain; exact match and Chrome completion is browser evidence. Reconciliation sends zero downloads. | Positive and negative fixtures for candidate count, marker, owner, actual name, size, ID and restart; disk hash in physical pilot. |
| XI-BUILD-LF | Applies only to Mini source/build inputs. | Canonical LF text, binary icon identical, two clean checkouts yield exact members and deterministic archives. Windows mode checks use platform-available file semantics with canonical 0644 ZIP metadata. | Compare immutable Git blobs and package bytes across both autocrlf settings; deliberately disable the Mini rule for a negative control. |

Owner field reports on 2026-12-11 local time were 1:59:24 AM `HY3s6cBWUAAYFJZ-59f7aaee-0e83-4884-84bc-872e7e9edc139d-1` and 1:59:02 AM `images-44095281-876e-4906-8564-d0dd51f509a8-1`, both extensionless and `DOWNLOAD_EVIDENCE_UNAVAILABLE`. A separate 1:58:55 AM `SOURCE_UNSUPPORTED` observation has no selected URL/context. Windows built V1 successfully and reported member digest `b1428c1becf23208e1c614f392dfb3d2b612a43acfff58ba225b189bd4fc08ad`; nine text member lengths fit CRLF conversion. These are user-reported and prior-review observations. No Chrome item, final path, verified bytes or Windows ZIP digest was supplied. The clean Linux rebuild reproduces V1's audited member/ZIP digests.

### Closure order

1. Close the V1 census gaps and retain specific platform uncertainties. Establish Local naming, reconciliation and build correctness with exact versioned receipts.
2. Extend the existing Regular/Mini scope mappings with exact owned abilities and independently testable rules. Implement portable intent, Local activation and one typed Shelf/API/CLI boundary.
3. Review the verified v0.1 rows and unresolved collisions with the owner. Qualify on an isolated installed path using actual menu, shortcuts, files and restart.
4. Continue Original extraction and Mini equivalents through each of the 20 anchored domains, including provider authorities and mixed outputs, before broader owner-approved physical/live and endurance gates. Each admitted ability retains a disposition and versioned evidence.

## Local repair milestone 0.1.3

Mini applies the candidate Local rules above. `filename.mjs` owns bounded disposition parsing, MIME aliases, recognized byte signatures and deterministic naming. Signature inference is limited to PNG, JPEG, GIF, WebP, PDF and ZIP. The declared MIME stays on the wire, and a recognized conflict blocks the effect. The conservative active-content list is a transfer guard, with owner review of exact policy pending. Direct Chrome ingress has no separate requested-name field, so disposition falls through to the URL basename. Encoded invalid sequences retain the existing basename handling.

Chrome writes have a unique per-output marker and durable requested filename, size and SHA-256 before the first submission. A known ID directs the search, then exact owner, marker and digest establish Chrome receipt ownership. Missing ID uses a marker query and requires a unique result. Legacy V1 rows still require the exact requested path suffix and unmarked URL. Renaming is accepted only for a fresh marker with full proof. Actual path is held in local journal, and ordinary response projects basename only. Read-only diagnosis never returns the URL, source bytes or full path. Current evidence failures are distinguished by query, ID, owner, path, marker, URL, bytes, ambiguity and browser state. A post-release reconciliation covers events observed while the operation was active. It searches only the existing browser records.

```sh
node --test laboratory/agent-native/campaign11/local.test.mjs
node laboratory/agent-native/campaign10/source.test.mjs mini
node laboratory/agent-native/campaign10/source.test.mjs original
python3 -B laboratory/agent-native/campaign11/package-check.py HEAD
```

The build comparison uses disposable Git checkout indexes and inspects the actual ZIP members. It also removes the Mini attributes in a negative checkout. This validates Git and package byte handling under the two settings on the executing OS. A physical Windows run remains separate.

The isolated Chromium installed gate on 0.1.3 reached the managed Extensions page and failed at `shelf-and-native-ack` with `net::ERR_BLOCKED_BY_CLIENT`. No worker event or fixture request was observed. Current Local proof therefore covers the controlled journal/Chrome contract and wire bytes only.

## Portable intent and typed operations 0.1.4

### ReDown Regular

Batch XI-03 retrieved VIII's executable Manifest contracts, the IX CURRENT/authority contracts and the Local V1 map. The questions were whether Menu parser acceptance establishes trust in an account, how Original separates identity and presentation, and where registry validation ends and effect authority starts. The added direct review spans cover exact target/scope/ancestor identity, presentation IDs and availability precedence, mode/generation validation, registry-derived method contracts, and the first authority and state-resolution boundary. [Original direct records](../campaign5/semantic-review.json)

The pinned .21 registry exports 82 methods. The observed counts are 44 inspect, 18 configure, six provision, five execute, three auth and six restore. Original validates the version and input schema, checks the actor/method, binds state-derived accounts/targets, then authorizes again. A trusted-local gateway adds a bounded host grant. Some operations also require host confirmation and current generation. Browser native authority remains separate. Mini's typed Shelf access uses the same browser-authenticated sender route as Local V1, with no external trusted-local transport.

Original Menu uses optional portable preference sections, binding hints, route and presentation IDs, canonical slot-relative prefixes and mode-specific uniqueness before any account binding. Simple forbids repeated targets; Narrow may represent repeated targets with distinct IDs; Depth scopes match root and can constrain level. Default/Quick collision behavior is defined by Original import-plan, configuration validation and current authority, not by accepting a JSON file. The Screenshot parser round-trips website/target canonicalization and portable pointers with generated internal rule IDs. Active per-binding card rules are checked separately. [Shared structural references](../CAMPAIGN-VIII.md)

### ReDown-Mini

`portable.mjs` validates the v1 document before asking whether this build can activate it. It maps exact original core fields, routes, account hints, orders and preference fields and reports field-specific errors. An available Local preview binds revision, expiring random token and SHA-256 of the source text. Fresh Menu exports with matching default-only metadata accept Local activation and preserve inactive metadata for export. Rich valid documents in the covered grammar can be staged and exported byte-for-byte, while unsupported activation leaves the active state untouched. Advanced Menu `localPreferences` normalization remains incomplete and returns `MANIFEST_VALIDATION_UNAVAILABLE` for recognized fields beyond the supported validators. Compatibility samples include both actual original parsers and both directions of input/export. The full Original format and supported subsets still require deeper differential testing.

`config.mjs` owns active/effective/staged export, write/readback, draft lifetime, immutable preimage and revision fence. A same-intent no-op preserves the prior Undo. Local V1 rows without intent fields continue through the existing value/preimage route. Strictly local Chrome authority and source payloads never enter a Manifest. Menu activation ACK follows configuration commit.

`api.mjs` owns 19 typed operation IDs and effect classification. The GUI and console call the same worker dispatch. `status` and list routes read; explicit `operations.reconcile` can settle journal observations, and `menu.reconcile` can project Chrome. Settings edits stage a Manifest change and require the same apply; they cannot override a pending draft or turn off the implicit Local route merely by editing a virgin setting. The offline CLI shares validation and discovery and has no installed messaging channel. The Shelf exposes file upload, bounded feedback, activity, typed console and the Chrome-owned shortcuts link.

### Shared candidate decisions and instruments

| ID | Decision | Receipt or negative check |
| --- | --- | --- |
| XI-MANIFEST-PORTABLE | Validate portable syntax and exact shape first. Valid but unavailable full activation leaves active state intact and retains staged input. Invalid fields reject; a known validator gap is identified separately. Replace supported intent only under an exact confirmed preview. | Both actual .21 parsers, portable fixture exchange, unsupported, BOM, unknown version/field, binding and prefix negatives. |
| XI-MANIFEST-FENCE | Exact token, fingerprint, current revision, readiness and Shelf authority before apply. No-op reapplication retains prior Undo. A rejected write retains earlier active state and valid preimage. | Storage snapshots, repeated receipt, stale/changed preview, fault and V1 migration tests. |
| XI-API-SHELF | Closed request shape and authenticated extension ID plus exact Shelf origin. Reads cannot authorize native gestures or launch reconciliation. Typed console and offline CLI share vocabulary and validation. | Foreign sender and invalid command negatives, no-effect read counters and discoverability equality. |
| XI-SHELF-MINIMAL | Ask for confirmation at the exact activation or Undo action. Ready Local input requires neither an account nor a separate editor. Chrome continues to own assignment and actual native gestures. | File controls and typed ingress source/controlled checks. Installed/physical proof remains open. |

```sh
node --test laboratory/agent-native/campaign11/manifest-api.test.mjs
node redown-mini/cli.mjs help
node redown-mini/cli.mjs manifest.validate screenshot path/to/manifest.json
```

## Full serialized Menu preferences 0.1.5

Regular's Menu exporter can attach a canonical snapshot of 16 families of local preferences. Batch XI-04 asked which closed fields and defaults distinguish these preferences from effect authority, which legacy values normalize, and how a real default snapshot can activate Local without consenting to unrelated behavior. [Original direct review](../campaign5/semantic-review.json) covers eight preference owners with exact golden anchors. Original import applies selected preference scopes through Chrome Storage Local and the History, Queue and shortcut owners, with separate readback. Its Explorer shortcut dictionary and Chrome's two Screenshot assignments are distinct.

Mini's `menu-preferences.mjs` validates the serialized shapes for all 16 observed families. The real default Regular snapshot can activate Local. Its inactive fields are preserved verbatim and listed in preview. Customized unsupported preferences stay staged and export unchanged; unknown or malformed preference values give an exact field error. The controlled fixture uses Regular's actual snapshot and export, Regular parse after Mini exchange, and invalid History visibility and customized Queue/palette cases. This is supported format coverage, with deeper equivalence and property testing still open. No appearance, provider, History/Queue retention or keyboard configuration is applied through these portable fields.

The installed probe now has a selectable XI lane. The original invocation still defaults to its V1 procedure. The XI lane checks the two file controls, confirmed apply, typed export, actual output bytes and reopen. The calibrated PyAutoGUI pilot reuses the same source fixture across the four named profiles, with separate actual native/assigned shortcut action and independent physical file verification. See [instruments](INSTRUMENTS.md).


## Coverage and continuation

[Section 7 coverage](venture.tsv) refines the existing IX scope without changing domain IDs. The ledger accounts for 149 named abilities across 20 domains. Current dispositions include 35 implemented with qualification remaining, 109 pending implementation, and five blocked at qualification. All entries retain an original owner, scope and dependency-ordered continuation. The observed scope is an extensible denominator.

Original direct review at the exact .21 blob baseline increases from 162 nonoverlapping spans, 6,230 lines and 48 paths to 184 spans, 7,099 lines and 59 paths. This counts unique exact spans, with 22 newly reviewed units and no rewritten prior records. The independent Base v4 ratchet still reports 101 net unresolved mechanism hunks at the X handoff. A new causal review of unchanged or shared-blobs does not discharge an unrelated delta hunk. Local V1 and XI have separate exact [baseline](v1-anchors.json) and [candidate](v2-anchors.json) census records, including syntax witnesses and the remaining distinction between span accounting and exhaustive per-branch behavioral proof.

The file-only and CLI routes work without prior chat context. The Current Version identifies this guide, the data view and exact candidate. For an original-to-Mini reverse lookup use the domain table, direct review and narrower rule IDs.

```sh
python3 -B laboratory/agent-native/campaign11/venture.py orient
python3 -B laboratory/agent-native/campaign11/venture.py get XI-LOCAL-PROOF
python3 -B laboratory/agent-native/campaign11/venture.py related src/chrome/local-save-downloads.mjs
python3 -B laboratory/agent-native/campaign11/venture.py domain IX-SCOPE-MANIFESTS
python3 -B laboratory/agent-native/campaign11/venture.py next
node laboratory/agent-native/campaign11/registry-report.mjs
```

The trusted-interface view reports exact compiled method counts and scoped Mini overlaps. The grant and permission comparison is still open. The requirement records are [XI RCBS proposals](rules.jsonl). Review priority is Local unsafe filename/ownership, full versus inactive portable application, typed authority and minimal consent, then build reproducibility. All seven remain pending owner decision and are linked to the imported v0.1 records where applicable. The owner supplied the exact attachment after the initial file and Drive searches.

The historical V1 Git checkout replay now reproduces the owner-reported CRLF member digest exactly. The candidate's two clean checkout modes produce the same 14 members and ZIP. Original's root attributes and protected published bytes were independently restored and verified after the newline repair was moved into the Mini directory. [Permanent instrument routes](INSTRUMENTS.md) · [Qualification](../evidence/campaign-xi/qualification.json)

### RCBS intake and collision extraction

The pinned v0.1 tables resolve 40 original VIII/IX rule and collision anchors plus 20 scope domains. Batch XI-05 asked how Original separates capture-time precedence from queued setting changes and recovery, using the newly available PR-001/002/003/004/005 review records. Direct review now locates the independent Original Screenshot configuration owner, its invocation-time default representative fence, one-off and virgin precedence, authorized target reuse and Local restore readback. Mini still models virgin Local in config revision zero and retains its typed preview/Undo path. Original one-off commands, first-connection default proof, provider authorization and full recovery remain open Mini capabilities.

The [shared routing instrument](../rcbs/routing.test.mjs) exercises both real evaluators on the same finite 108-condition partition and on dedup, retirement and hard page gates. The original Owner decision and Qualification cells remain exact.

### Local container filename follow-up 0.1.6

A ZIP signature also occurs in valid Office, OpenDocument, EPUB and related containers. The Local name repair now preserves compatible subtype extensions or infers the applicable suffix from a known declared subtype. A PNG declaration for ZIP bytes still fails before dispatch. Source bytes and declared type remain unchanged. A ZIP prefix provides no archive subtype proof.

Regular's source filename logic preserves an existing suffix, while the separate retained image preview path checks typed image bytes and dimensions on decode. XI added direct reviews of that dependency boundary. Regular's controlled expected Office filename is compared with Mini's naming output.
