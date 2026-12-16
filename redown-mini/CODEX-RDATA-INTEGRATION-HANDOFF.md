# ReDown — Codex RData integration handoff

> **SUPERSEDED AS EXECUTION REQUEST:** Use [CODEX-RELEASE-CAMPAIGN.md](CODEX-RELEASE-CAMPAIGN.md) as the current authoritative request. This document is retained for historical engineering detail and test coverage; do not follow obsolete instructions to rebuild completed research, use cloud-root/appDataFolder records, defer the fixed narrative, or use Graft 01 as current donor. The frozen preservation contract and current owner policy still apply.

> **Latest visual candidate:** use `freemium-attempt-1-graft-02` @ `e80254e275ca8cb997e5f46609b7f1663be7c514`, design-only, pending owner copy review. [Preview](https://thanks-cohn.github.io/ani-lab/redown-mini-015-presentation-lab/graft-02.html). Read `redown-mini/CLUDDY-GRAFT-02-DESIGN.md` on that branch. Cluddy Edition default, All Your Locations, Tinker & Co., six-pool Remaining Saves drawer with existing Unlock Premium / Enter License Key actions. Never import mock handlers, fake sample balances, old runtime or old manifest. Preserve frozen graft 01 and working licensing code. Use actual entitlement and RData state, hide allowance for verified Premium. Final owner wording review remains open.

> **Latest owner policy (2026-12-16):** [Simplified placement and fixed story](RDATA-OWNER-PLACEMENT-AND-STORY.md) supersedes earlier cloud root/appDataFolder replicas, rdata.txt naming and narrative deferral. Local Chrome storage + one managed redown/rdata.json per connected provider; no drive.appdata. Fixed shared twelve-by-ten template in explicit JSON; no individualized rotation yet. All other gates remain.

Source pin: 4b6bf1e8dfb497c5f176d80a9db20996b3f7d8f6. Read in order: CODEX-FROZEN-MILESTONES.md, CODEX-MILESTONE-ROADMAP.md, LICENSING-GATE-D-RDATA-E1.md, RDATA-E2-CODEC-CHECKPOINT.md, then this document. This is a technical handoff, not authorization to deploy or a claim of integration readiness. The owner wants minimal changes to the working save engine and eventual separate aesthetic integration.

## What can be reused

- research/rdata/accounting.mjs: canonical six-pool model, reservations, settlement, complete-journal reconciliation and verified monthly renewal.
- research/rdata/codec.mjs: readable JSON v1 codec, version registry, strict bounded validation, migration and roundtrip checking. Test-only alternate codec proves separation; no narrative codec in this campaign.
- accounting.test.mjs and codec.test.mjs: 11 and 9 grouped cases respectively passed in isolated JS; codec fixtures used an injected ASCII adapter. Execute native Node 22 suites independently and retain output. Prior pure reference: 118 assertions.
- Existing licensing .918 candidate and expired checkout server candidate; real sandbox integration gate is OPEN. Deployed guest v5 untouched. Do not assume actual server renewal, refunds, disputes, expired checkout or interrupted payment proven. No change to subscription model.

## E3 current-source seam inventory

All line anchors below refer to the pinned source, not historic .15 line numbers. Confirm current SHA and diff before work.

| Seam | Actual current behavior / integration obligation |
|---|---|
| worker.mjs:63 | createOperations receives authorizeRemote:createLabGate({storage}). Replace only this narrow boundary with an entitlement-aware adapter when licensed for integration; do not change capture, menus, OAuth or existing authority. |
| worker.mjs:140–187 | screenshot capture and pacing, restore selected providers as necessary, pass immutable capture plan into operations.run('screenshot'). No RData network or locking before capture. |
| worker.mjs:191–227 | native context menu click runs operations.run('native'), checks acknowledged generation and account epoch; map 'native' to right-click pool, not a new action kind. |
| destinations.mjs:151–200 | screenshotOutputs merges identical provider/location/account/root/drive requests, distinguishes distinct actors, sorts output positions. Default screenshot can target multiple positions. Do not collapse different actors or outputs for quota without explicit policy. |
| operations.mjs:77–145 | durable existing receipt mutation queue and notifications; this journal is not the sole RData ledger. Preserve its independent semantics. |
| operations.mjs:303–322 | dispatchCloud calls authorizeRemote after binding authority, inside providerSlot, before publish. Current callback only receives provider, kind and outputId. RData may require narrow additional authority context (bound account/parent identifiers, operation ID); do not expose credentials or weaken authority checks. Existing gate denial only marks this output failed. |
| operations.mjs:386–410 | stable output ID operationId + '-' + (index+1), output authority, digest, byte count and prepared state persisted. Candidate stable quota identity, not yet a decision about multi-output charging. |
| operations.mjs:418–451 | locals/remotes execute independently; remote outputs run concurrently. Need deterministic admission policy for a mixed plan with fewer credits than outputs. Local must never wait for RData or remote approval. |
| operations.mjs:473–516 | reconciliation runs cloud observe for nonterminal outputs; interrupted prepared outputs become failed. Audit observe's actual proof and final state paths. A reconciliation settlement must use the original RData reservation, never charge another credit or issue another upload. Do not infer definite non-delivery merely from a generic failed receipt. |
| build.mjs:11–12, 30–36 | build copies src, not research/rdata. Keep research clock, test codec, fixtures, standalone docs outside runtime. Version remains .918. |

## Existing provider behavior and least-privilege requirements

| Provider | Existing permission / proof | RData requirement and obstacle |
|---|---|---|
| Google Drive | google.mjs:4,136,148 and manifest: drive.file only; auth grant checked; google.mjs:394–482 verifies appProperties, parent, size, provider checksum or content readback. | Existing drive.file can access app-created items; need independently verified app-owned root and managed-folder record IDs. appDataFolder requires drive.appdata, absent today. Separate additional scope/consent gate; don't change default login or silently add broad drive scope. Exact-name duplicates require safe metadata discovery. |
| Dropbox | dropbox.mjs:6 scopes account_info.read, files.metadata.read, files.content.write; 238–270 transfer checks account/root/epoch, existing content hash proof and revision. | files.content.read absent; required for RData bytes. Verify app access type (Full Dropbox vs App Folder), actual scope registration and user re-consent. Use known item IDs, rev conditional update, expected paths and trusted ownership mechanism; name/rev alone insufficient to identify app-owned files. |
| OneDrive | onedrive.mjs:6 Files.ReadWrite, User.Read, offline_access; 188–265 checks account/drive/root/epoch, parent and readback proof. | Existing permission appears sufficient for file operations, not yet physically verified for RData. Verify exact folder/root, stable item ID, eTag/conflict handling and durable ownership metadata that survives reinstall. Do not expand permissions speculatively. |
| Local | chrome.storage.local, existing durable write readback patterns. | Independent RData ledger key/namespace and serialized mutation; no quota on local delivery. Browser uninstall may erase local copy. |

Current Google publish repairs a missing managed folder; Dropbox/OneDrive likewise resolve managed folders, not a universal automatic root fallback. Owner policy allows only same-provider folder→root fallback where already supported; never introduce fallback in this campaign or count a retry as a second output.

## E3 implementation contract — start as research adapters

1. Freeze an adapter contract with opaque bounded bytes and exact account/namespace/parent/item identity, conditional version token, metadata ownership evidence, explicit absent vs inaccessible vs corrupt vs unsupported vs conflict. Separate content read from metadata listing. No credentials in ledger or logs.
2. Enumerate only known app-owned candidates in authorized expected locations. Same-name user file is protected. Do not use content marker to prove deletion ownership. Determine actual provider-specific metadata strategy and duplicate handling before writing; if unavailable, report blocked, never delete.
3. Implement and qualify isolated in-memory adapter and test coordinator: missing, inaccessible, unsupported, malformed, same-name unrelated, conflicting identities, stale revision, write lost response, conditional conflict, retry and provider reconnect. Preserve prior raw bytes on unknown/corrupt cases. Treat unknown read as recovery, not a fresh enrollment. Only a genuinely confirmed absence can initiate enrollment.
4. Real disposable-provider verification follows explicit owner approval for needed scopes: create/read/update/conditional conflict/metadata-only identification/delete, verify wrong-account and unrelated-file protection, reinstall/reconnect. Never touch ordinary files or owner active records. Test actual re-consent without disconnecting or degrading the working provider session.
5. Design durable old-period journal archive and coordinator policy. Current E1 returns previous record, but does not persist or reconcile it. Require journal completeness evidence before merging. Explicitly hold mixed anchors/periods until time/evidence adjudication. Do not make claims of exact cross-device atomicity.

## E4–E5 integration guardrails

Existing authorization contract currently allows Local without gate and rejects remote unless signed Premium. Free admission must be a deliberate entitlement classification; no conversion of denied, expired or unknown Premium into Free. Keep valid Premium path ahead of every RData read. Local must not call RData even during licensing/provider failures.

Reserve only after output authority is bound; persist the reservation before remote dispatch. Commit only on durable authoritative provider proof. Unknown after upload/checkpoint stays reserved; inspect provider proof before release. Settlement must be idempotent if interrupted between provider proof, operation journal and quota journal; a failed RData replica write never falsifies an otherwise successful delivery. Existing provider concurrency/queue limits stay intact. Map each source kind and operation ID explicitly. Do not hook only UI or count notification text. Ensure both live and reconcile paths settle the same reservation.

Premium transition fence must prevent any stale free write following verified Premium. Ownership-only metadata cleanup, no content read after verified Premium. Missing/unknown ownership means leave untouched; report cleanup pending without blocking paid saves. Full refund with known prior enrollment anchor zeros once until next eligible anniversary; missing anchor/direct paid buyer remains an explicit policy gate. Existing Stripe charge predicate rejects partial refunds as well as full refunds/disputes; do not change billing policy silently.

## Owner decisions needed before customer-runtime integration

These are recommendations for consideration, NOT approved defaults:
- Multi-output: recommend one credit per independently verified remote output, with root/folder sharing provider pool; a capture sent to Local plus cloud only charges cloud. Same-provider two outputs with one credit: recommend deterministic existing output order, preserve Local; report partial denial. Owner must confirm.
- Recovery: recommend accept surviving complete same-enrollment/current-period record only where identity, expected replica discovery and outstanding reservations are sufficient; otherwise hold remote. Need concrete account-link and mixed-period predicate; do not grant new counts when one record is unavailable.
- Refund without historical free anchor: owner must select policy. No fabricated anchor or fresh credit grant.
- Scope additions: owner approval and real test for Google drive.appdata and Dropbox files.content.read/actual root access. No Cloudflare, new free backend or unnecessary permission.
- Partial refund/dispute-lost transition: leave explicit hold/denial until owner defines free transition semantics. Stripe financial management stays in Stripe.

## Handoff acceptance and sequence

E1/E2 research can be reviewed and advanced independently. E3 adapter research/test preparation is next. E4 wiring and E5 customer runtime require licensing Gate D disposition and above policy/permission resolutions. E6 allowance card is presentation only; follow roadmap. E7 real physical and regression qualification. Record each batch with source pin, exact test commands/outputs, mocks vs actual integration, package hash and deployment state. Never claim an integrated feature from research-only tests. Preserve frozen .910/.917/visual refs. No live Stripe, production deployment, runtime research clocks or incidental UI/engine rewrites.

Run:
```sh
node --test redown-mini/research/rdata/*.test.mjs
node --test redown-mini/tests/licensing-*.test.mjs
```
Then inventory existing full regression suites; build and inspect only when actual runtime work is approved. Any blockers require an honest partial handoff, not a rewritten engine.
