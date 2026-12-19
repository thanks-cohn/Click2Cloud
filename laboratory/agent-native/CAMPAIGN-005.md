# Campaign 005 engineering reference

[Owner assignment](../CODEX_AGENT_NATIVE_CAMPAIGN_005.md) · [Research index](README.md) · [Evidence directory](evidence/campaign-005/)

## A · Frozen baseline and integration plan

| Identity | Git commit |
| --- | --- |
| Request on `codex/redown-agent-native-qualification` | `34652a60d96dec0b77e664c60f30bc523171906c` |
| Synchronized runtime | `d2dda49245b12fad1a15a895c4709c3c2907d163` |
| Graft-3 source and package oracle | `6107d8e55616c37c2c842c9dc07ffff0812cddba` |
| Campaigns 001–003 historical runtime | `deadeed78990e575a176eb30af06b02936d2f271` |

Execution uses an isolated worktree on `codex/redown-campaign-005`. The request and synchronized revisions each match the graft-3 protected inputs. All three built normally on Linux x86-64 with Node 24.22.1, npm 11.9.0, Python 3.12.14 and Git 2.52.0. Each build contains 316 members. The only raw byte differences are the embedded revision in generated `src/build-info.mjs`. Comparing the other members and that file with only the revision field normalized gives SHA-256 `40ef6e715840c713113bbcac7528d3d8bdb1fb6a7506dab46bd484b84c0f9bd9`. Product 1.0.9 Alpha 1 and Chrome 3.35.9 retain trusted API 3+1.1 (82 methods), Python protocol 1.0.0 and remote protocol `click2cloud-remote-2`.

[Build inputs](evidence/campaign-005/build-input-blobs.txt) · [Raw member hashes](evidence/campaign-005/package-members.sha256) · [Synchronized build check](evidence/campaign-005/package-graft3-sync.json) · [Request build check](evidence/campaign-005/package-request.json)

[Campaign 001](CAMPAIGN-001.md) established the atlas and access reference. [Campaign 002](CAMPAIGN-002.md) reviewed the screenshot slice. [Campaign 003](CAMPAIGN-003.md) retained 12 historical controlled obligations and reported installed Chromium blocked by policy. None of those receipts qualify the graft-3 runtime. [Campaign 004](../CODEX_AGENT_NATIVE_CAMPAIGN_004.md) is an archived assignment. Its proposed bridge expansion is outside Campaign 005 authority. The existing package and publication workflow triggers are Main or manual. The generic test workflow can run on branch pushes; this branch is kept local.

### Denominators defined before extraction

| Universe | Independent census and score |
| --- | --- |
| Tracked baseline | NUL-delimited recursive Git tree compared with the detached baseline checkout's Git index. Each path gets a class, with explicit exclusions. |
| Shipping source and package | 314 blobs under `src/`, `extension/` and `right2cloud-module/src/`. Compare with the actual verified 316 output members. `manifest.json` and `api-tools.json` are build additions. The shipped `src/build-info.mjs` is generated from source and exact build identity. |
| Source facts | All Acorn AST nodes in packaged first-party JS/MJS matching declared syntax selectors. Track parser errors, out-of-language sources and independent literal or manually reviewed checks. Source facts and human-reviewed contract semantics are separate. |
| Access and fixtures | 82 methods distributed in `api-tools.json` cross-checked against the source declaration and docs check. Count known nonregistry routes separately. Whole-product operation denominator remains unknown until the browser/UI, native transports and provider/effect variants are reconciled. |
| Relationships | One site per AST expression per applicable kind. Resolve only supported targets, keep possible and unresolved sites, and count them separately. Relationships outside the supported syntax, especially indirect dynamic callbacks, have an unknown total. |
| Outcome proof | Count invoked and independently verified outcomes per exact receipt, fixture and runtime. Registration, source review, and package comparison do not qualify outcomes. |

The root builder and lockfile already contain esbuild. It can cross-check imports but does not expose a declaration/call AST. Browser globals, property dispatch, shadowing, comments and template substitutions make text-only extraction insufficient. The isolated [parser package](parser/package-lock.json) pins Acorn 8.15.0, MIT, one package with no dependencies, about 576 KiB installed in this environment, and no paid services. It is used only to rebuild research facts. Git, Python and the existing query remain sufficient to read generated facts.

Extend the current query and topology traversal with a graft-3 view. Preserve the historical view and all existing commands. Keep atlas and state for curated ownership, access-map for reviewed routes/evidence, topology for reviewed edges, and generate only mechanical facts. Use one orientation page and the existing Python lab and proof instruments. Verify package boundaries at each checkpoint.

## B–C · Reconciled source inventory and lookup

Use `python3 -B laboratory/agent-native/query.py current orient` for available views and `current validate` for structural and revision checks. The [tracked inventory and Worker import cross-check](evidence/campaign-005/census-cross-checks.json) independently found 2,882 Git paths and 160 statically reachable service-worker modules. The [coverage view](evidence/campaign-005/source-coverage.json) separates syntax facts, assessed and unresolved site counts, and product operation evidence. Both TypeScript declaration files are classified; the API method names have AST and package locators, and the remaining declaration internals are outside the JavaScript parser. Vendored fflate and noble-hashes are inventoried as third-party. Review found the noble-hashes copy initially classed as first-party and corrected that classification. Documentation, build/test tooling, historical experiments, research and retained evidence are classified outside the runtime extraction universe.

The generated projection uses Git blobs, Acorn ASTs, HTML attributes, CSS resource URLs, Chrome manifest entries and the verified packaged registry. The parser distinguishes lexical bindings, shadowing, computed members and browser/runtime boundaries. The index can resolve a direct call to its local declaration file or static import owner. Member receiver and callback behavior remain open unless a reviewed graph witness explains the binding. A literal event/key/channel is a candidate route, with exact line, ownership context and reason. This includes cases where the locator is merely a comparison, a message field or a DOM event string. Use the returned source before inferring a runtime transition.

Stable IDs derive from syntax kind, name, lexical owner and a content fingerprint. A unique unchanged fact survives a path move. Duplicate fingerprints receive deterministic ordinals and need re-identification if their ordering changes. The isolated change/delete/rename control rejects stale source and keeps the unchanged declaration ID across a path move. Changing the declaration name invalidates the old ID. The tested source sample covers imports, command registration, message dispatch, storage access, API definitions and CSS resources. Source-led resolutions and stale controls run with `python3 -B laboratory/agent-native/test_source_index.py -v`.

The legacy commands still present their original schema and historical runtime identity. On a graft-3 worktree their envelope explicitly says `historical-only`. Current cross-revision impact returns physical changes and requires a matching before tree before exposing reachability. A graph reach is a dependency candidate, with an explicit direction, depth, truncation and unresolved site count.

## D · Current routes and reference

[Engineering reference](REFERENCE.md) provides the documentation entry point for getting started, owner and call lookup, provider boundaries, operational commands, error and recovery semantics, presentation rules and maintenance. Current operation and requirement records extend [access-map.json](access-map.json). The reviewed graft-3 section of [topology.json](topology.json) records source witnesses for the screenshot fan-out, remote and Local accounting, History navigation/artwork, preference and renderer flow, Python pairing boundary, and external unknowns. The current source census derives the reverse and bounded impact views from those facts and the mechanically extracted edges.

The installed Shelf run stopped at the Chromium administrator restriction. The full and focused suites retain the same inherited workings mismatch at graft-3. The latest controlled package and scoped proofs are tracked separately in this campaign's evidence.

## E · Trials and verification

| Trial | Status and exact scope |
| --- | --- |
| Source index and current query | **PASS** on five regression groups. The 12 hand-reviewed source sites are present. Synthetic comment/string, shadowed function, computed-member, listener and import controls preserve uncertainty. Changed, deleted, renamed and staged synthetic paths exit 3 with no current records. An unchanged moved declaration keeps its ID. A renamed declaration invalidates its prior ID. |
| Historical query compatibility | **PASS**, 26 historical tests against the matching historical research tree `de40f9695eb98753c0537628fe689fe864256b43` with the current compatibility tooling. |
| Graft-3 proofs | **PASS**, 12/12 registered controlled assertions. Wrong-revision input was **BLOCKED** before probing. Python 29/31 with 2 platform skips. Two local workerd/R2 campaigns passed, including a distinct reopened-file sink for existing keys and injected publication/ACK failures. |
| Existing regression suite | **FAIL**, 1,062/1,063 full and 825/826 focused. Both fail `tests/workings.test.mjs:11` at the same inherited tracked working-source inventory comparison on the frozen graft-3 tree. Targeted current auth, persistence, notification, screenshot and scene checks passed 167/167. |
| Graft-3 Shelf and History artwork | **PASS** for the adapted Linux Chromium HTTP fixtures. Original fixtures failed before assertions because they served JSON modules as binary. The research replay adds the JSON MIME type, follows actual nav overflow and uses pinned quote pool membership for a retired quote string. The artwork branch reached gallery/disclosure, scroll, fonts, motion-load failure and teardown assertions. |
| Integrated screenshot Host URL | **FAIL** in the legacy HTTP harness. With JSON MIME corrected and the obsolete boot selector removed, it reaches the Settings step and fails at the retired checkbox. The current Shelf has a distinct `queueHistoryViewV1.hostUrlDefault` selector and queue export surface; further fixture migration remains open. |
| Optional presentation | **FAIL** for strict isolation at the controlled screenshot admission boundary. Four normal/fault modes delivered exact bytes and retained a confirmed receipt. Two delayed synthetic callback promises held both active slots after disk and receipt completion. The third capture returned `SCREENSHOT_BUSY`, and capture resumed after the callbacks settled. This reproduces a source-owned runner dependency. Installed Chrome message behavior remains open. |
| Installed and physical | **BLOCKED** by Chromium administrator policy for installed Shelf. Physical Windows and live providers **NOT RUN**. [Acceptance recipe](REFERENCE.md#installed-and-physical-acceptance) |
| Fresh-context review | **NOT RUN**. The independent checks are source witnesses, package/registry checks, alternative import resolver, raw store/disk oracles and deterministic negative controls. |

Use `node laboratory/agent-native/replay-browser.mjs <graft-3-checkout> <new-output-dir> artwork` for the adapted fixture. Use `node laboratory/agent-native/notification-isolation-probe.mjs <graft-3-checkout>` for the known failing delay case. Its exit 1 accompanies structured observed output. The Chromium condition does not substitute for installed physical acceptance.

The [retrieval trial](evidence/campaign-005/retrieval.json.gz) repeats five fixed tasks three times per arm on the same graft-3 shipping tree. Each arm uses a 24 KiB output limit per trial. The ground truth is 24 independently read source locations per repetition. Legacy lookup returns historical clues without current line locators. Literal source search receives fixed needles, so its complete witness result measures lookup cost under given cues, without measuring navigation, interpretation or proof execution.

| Arm | Exact witnesses | Text hints | Total output | Median wall / CPU | Peak RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ordinary Git source search | 72/72 | 72/72 | 61,770 B | 41 / 99 ms | 33,988 KiB |
| Inherited query | 0/72 | 15/72 | 45,222 B | 198 / 198 ms | 19,480 KiB |
| Current query | 57/72 | 51/72 | 133,374 B | 565 / 564 ms | 74,776 KiB |

The current query reached 6/6 notification loci, 5/5 navigation and typography loci, 4/6 screenshot loci, 2/3 trusted invocation loci, and 2/4 storage/auth loci per repetition. It also supplied route context and fixture commands. It used more time and output than either comparator. The [source-index tests](test_source_index.py) independently exercise the sixth task, stale-index rejection and ID invalidation. Clone the request revision into a detached worktree and run `python3 -B laboratory/agent-native/campaign-005-benchmark.py <request-checkout>` on Linux to repeat the retrieval comparison.

## Post-handoff checkpoint

- **PASS controlled**. The [screenshot accounting probe](screenshot-accounting-probe.mjs) runs the canonical screenshot background, CURRENT and Local download owners. Local-only capture had zero cloud discovery, one verified Queue job and zero archived History rows. Mixed capture produced one verified Local and one verified Basic Queue job, one archived Basic History row, and only the Basic output in raw CURRENT. Independently reopened fixture files each measured 290 bytes with matching SHA-256. [Raw result](evidence/campaign-005/screenshot-accounting.json)
- **PASS controlled**. The [current Host URL replay](evidence/campaign-005/history-url-current.json) reused the existing browser fixture with the actual Queue/History projection. It checked the default collapsed state, explicit expansion, exact retained link, the current persisted preference and a browser restart. The older export matrix remains open.
- Current lookup exposes the reviewed external boundary queue and explicit snapshot ID comparisons. The same stale-control test checks IDs surviving a path move and reports the invalidated prior ID after a declaration rename. Exact lookup includes literal constant aliases such as the current Queue preference key. The [final timing replay](evidence/campaign-005/retrieval-final.json.gz) again located 57/72 exact witnesses with the current query. It took 578 ms median wall time and emitted 137,193 bytes across the arm. Git source search reached 72/72 at 43 ms median and 61,770 bytes. The historical arm returned 15 textual hints and zero exact positions at 191 ms median, emitting 45,222 bytes.
