# Screenshot routing and logic baseline — Experiment 06

Pinned runtime: [65356b6](https://github.com/thanks-cohn/Click2Cloud/commit/65356b6a17c8b836592d741e8c1ed81627da4398). Owner reported successful Google Drive folder delivery December 3, 2026. These tables describe actual source behavior, including known defects, rather than pretending all rows passed live acceptance. Use stable IDs to compare each subsequent commit. No runtime changes in this documentation increment.

## 1. Complete decision sequence

Command → admission limit → observe active tab/document → load validated configuration → match rules → resolve generated/Automatic target when needed → bind exact account/root → resolve folder readiness → coalesce physical destinations → persist plan → capture PNG once → cache retry bytes for remote work → authorize each output → write through provider adapter → independently verify → aggregate status → record remote History or local Downloads. Failure stops the affected path, not necessarily siblings. Retry uses the admitted plan, not new settings.

| ID | Condition | Actual behavior |
|---|---|---|
| E01 | Supported command Alt+Q or Ctrl+Shift+Y | Invoke capture runner using command ID, not hard-coded physical key |
| E02 | Two active screenshot operations | Reject additional command as SCREENSHOT_BUSY |
| E03 | Missing tab URL, unsupported page, lost capture permission or changed page | Stop with specific tab/capture failure |
| E04 | Preference read fails | SCREENSHOT_RULES_UNAVAILABLE or actual safe error; no invented destination |
| E05 | One-off capture | Synthetic rule for provided target; bypass ordinary stored rules |
| E06 | Successful admission | One immutable capture plan with operation/capture/output IDs and configuration revision |
| E07 | All bindings unavailable | Fail before PNG capture |
| E08 | At least one bound output | Capture once, deliver to eligible targets; unavailable siblings remain visible |
| E09 | PNG outside allowed bounds | Fail; no provider upload |
| E10 | Remote retry-cache write fails | Continue with current image; mark original unavailable |
| E11 | Settings change after admission | Existing capture retains admitted target; next command reads new settings |

## 2. Website and shortcut matching

| ID | Rule condition | Match |
|---|---|---|
| W01 | Inactive | Never produces claims |
| W02 | Shortcut assigned and differs from command | No |
| W03 | No shortcut assigned | Either registered screenshot command |
| W04 | No website conditions or all | Any supported page |
| W05 | Exact URL | Normalized href equality, including path/query/fragment |
| W06 | Host | Exact hostname |
| W07 | Domain | Exact domain or dot-delimited subdomain |
| W08 | Multiple website conditions | OR across conditions; shortcut and active checks still required |
| W09 | Non-HTTP(S) or embedded credentials | Unsupported page |
| W10 | Repeated identical conditions or destinations within one rule | Normalize and deduplicate at validation |

## 3. Routing precedence

| ID | Condition | Actual behavior |
|---|---|---|
| R01 | Explicit one-off target | Only that target |
| R02 | Active matching ordinary rule | Collect all its destinations |
| R03 | Multiple matching ordinary rules | Combine claims; dedup policy applies |
| R04 | Matching generated default rule and explicit top default | Generated rule uses top default instead of saved generated target |
| R05 | Matching generated rule, no explicit default | Dynamically resolve Automatic; matching ordinary claims also contribute |
| R06 | No claims, explicit top default | Use top default |
| R07 | No claims/explicit default, Automatic permitted | Resolve Automatic |
| R08 | No claims; defaultHandled true and defaultTarget absent, or applicable paused rule | Automatic blocked; no matching rules |
| R09 | Explicit Local with no independently matching remote claims | Local only; no remote discovery |
| R10 | Explicit Local plus matching ordinary remote rules | Ordinary claims can take precedence; Local not necessarily an output |
| R11 | Intentional mixed destination rule | Independent Local and remote outputs |
| R12 | Generated Automatic unavailable but ordinary rules still match | Retain ordinary claims |
| R13 | No claims and Automatic has no eligible remote | SCREENSHOT_AUTOMATIC_DESTINATION_UNAVAILABLE |

Known authority gap: the top default does not globally override ordinary matching rules. Editing the generated rule removes its automaticRuleId and makes it ordinary. Do not present this as an approved unified-default policy.

## 4. Configuration mutations

| ID | Operation | Consequence |
|---|---|---|
| C01 | Fresh missing preference | schemaVersion 1, revision 0, dedup true, empty rules |
| C02 | Select explicit default | Validate/authorize assignment; persist target; rules unchanged |
| C03 | Select Automatic | Persist defaultTarget null; not identical to absent property |
| C04 | Initialize default | Only under existing virgin/default guards; discoverDefault must provide a target; generated provenance stored |
| C05 | Save default manually | Authorized rule, no generated provenance assigned |
| C06 | Dismiss initial default | Set defaultHandled; absent top default can pause Automatic |
| C07 | Edit generated rule | Remove automaticRuleId |
| C08 | Delete generated rule | Remove automaticRuleId |
| C09 | Toggle rule | Change active state and rule revision |
| C10 | Rule edit with stale revision | Reject SCREENSHOT_RULE_CHANGED |
| C11 | Manifest replace | Check expected configuration revision and approval; validate normalized schema; replace within serialized write queue |
| C12 | Dedup / diagnostics switch | Persist setting; independent of destination choice |
| C13 | Concurrent writes | Serialize; failed write does not poison subsequent queue |
| C14 | Existing unchanged rule destination | May retain without reauthorizing assignment; actual delivery still requires valid authorization |

## 5. Automatic provider selection and eligibility

| ID | Condition | Actual behavior |
|---|---|---|
| A01 | One eligible remote | Select it |
| A02 | Multiple eligible remotes | Earliest persisted screenshotConnectedAt first |
| A03 | Missing/equal chronology | Missing sorts as 0; tie: Cloudflare, Google, Dropbox, OneDrive, canonical target key |
| A04 | Basic selected | Request ReDown Folder |
| A05 | Cloudflare selected | Resolve configured default directory with screenshot prefix; null directory can yield no matching rules |
| A06 | No eligible remote | Explicit unavailable; never implicit Local |
| A07 | Basic stored record missing valid connected flag/scopes/identity, or missing non-Google refresh token | Exclude |
| A08 | Prior screenshotReason in AUTH_REQUIRED, AUTH_SCOPE_REQUIRED, AUTH_REVOKED, AUTH_ACCOUNT_CHANGED, AUTH_PROFILE_REQUIRED, AUTH_BROWSER_UNSUPPORTED | May remain excluded until status/connect recovery |
| A09 | First remote becomes ineligible between separate Automatic captures | Next eligible remote may be chosen |
| A10 | Explicit target unavailable | Never substitute different provider/account/Local |
| A11 | Discovery error with independent Local output | Preserve Local; affected remote fails |
| A12 | Explicit logout | Exclude signed-out record |
| A13 | Assignment uses Local | Local is selectable regardless of remote status |

A08 is a known recovery/status discrepancy; A09 requires owner policy review. Persisted chronology is not necessarily current browser-session chronology. Eligibility is not proof of live token validity.

## 6. Destination identity, folder fallback and coalescing

| ID | Requested | Condition | Actual destination |
|---|---|---|---|
| L01 | Local | Explicit selection/claim | Local download |
| L02 | Basic General Cloud | Account/root matches | Provider root |
| L03 | Basic ReDown Folder | Ready record and folder ID | Exact folder ID |
| L04 | Basic ReDown Folder | Pending/unavailable readiness | Same account/root General Cloud, record fallback reason |
| L05 | Basic folder | Definitive folderRejected, grant current | Same-account General Cloud; invalidate readiness and prepare again |
| L06 | Basic folder | Auth failure or uncertain publication | No fallback write merely because upload failed |
| L07 | Cloudflare | Explicit bucket/prefix | Exact account/bucket/prefix |
| L08 | Basic legacy target without location | Existing legacy root behavior |
| L09 | Requested folder and General Cloud on same account/root | Both resolve to root | Merge physical write; retain requestedTargets and contributors |
| L10 | Folder ready plus explicit General Cloud sibling | Distinct locations | Both writes unless definitive folder rejection converges them |
| L11 | Two accounts/providers | Even if display names match | Distinct destination identities |
| L12 | Duplicate target claims, dedup on | Across rules | One output per canonical target |
| L13 | Duplicate target claims, dedup off | Across distinct rules | Separate outputs; same-account folder/root convergence still coalesces |
| L14 | Duplicate destination entries within one rule | Any dedup setting | Normalization eliminates duplicates |

Identity keys: Local is one canonical key; Basic uses provider/account/root/location; Cloudflare uses normalized target identity. Legacy Dropbox binding may learn verified home root; OneDrive requires root; Google rejects rootId. Basic fallback does not grant authorization. Adapter-specific folderRejected safety must be qualified with real provider and ambiguous-write tests.

## 7. Authorization and folder readiness

| ID | Condition | Actual behavior |
|---|---|---|
| H01 | Explicit Local | No cloud authorization |
| H02 | Basic remote delivery | Live authorization, then compare provider/account/root against admitted intent |
| H03 | Google recent Connect grant within existing 5 seconds, valid epoch/identity/scopes, no active login | Screenshot authorization may reuse it and still probe Drive |
| H04 | Recent grant unavailable/expired | Ordinary Chrome noninteractive token retrieval and Drive probe |
| H05 | Actual Google probe HTTP 401 | Evict rejected cached token, clear matching recent grant; one passive retry |
| H06 | Active login, logout or epoch/account change | Existing auth fences block stale grant |
| H07 | Basic authorization failure | Block output; selected codes can set screenshotReason |
| H08 | Basic folder preparation | Per provider/account in-flight coalescing; readiness cached 5 minutes, other states 30 seconds |
| H09 | Google Connect | Borrow fresh verified grant, force preparation, await result in Connect response |
| H10 | Google known/reserved folder ID | Direct lookup, verify ownership, name, writable and root evidence |
| H11 | No owned folder | Discover via app metadata, reserve ID, persist reservation before create, create, read back |
| H12 | Ambiguous create/409/lost response | Retain reservation/reconcile; never treat 409 alone as success |
| H13 | Multiple owned candidates without resolving ID | Fail ambiguous rather than select arbitrarily |
| H14 | Folder preparation failure | Persist reason and available Google stage/status; General Cloud may remain eligible |
| H15 | Folder readiness changes during capture | Already admitted effective location remains; later capture can use new readiness |
| H16 | Cloudflare upload | Check account authority/session against binding, then direct R2 transport |
| H17 | Provider rejects authorization | Failure, never Local substitution |

Folder existence and provider authorization are separate dimensions. Current Google folder name is redown, marker redownDestination:v1. Historical November 1 marker differs; no silent adoption of inaccessible foreign folders. No new token persistence or extended expiry was introduced by Experiment 06.

## 8. Upload, evidence and recovery

| ID | Condition | Actual behavior |
|---|---|---|
| U01 | Plan admitted | One PNG captured and hashed; output-specific names/keys |
| U02 | Multiple Basic providers | Separate provider lanes; folder/root sibling ordering within lane |
| U03 | Local plus Remote | Independent Local lane |
| U04 | Cloudflare with Basic lanes | One Cloudflare worker lane; otherwise up to three |
| U05 | Basic before final write | Check current grant; persist commit fence and intended destination |
| U06 | Commit-fence storage failure | Fail rather than proceed through unrecorded commit path |
| U07 | Basic provider confirms matching ID/name/size/byte verification | Confirmed |
| U08 | Basic error before commit | Failed or blocked; safe retry where evidenced |
| U09 | Basic error after possible commit | Unknown; no blind repeat |
| U10 | Confirmed output | Skip on retry |
| U11 | Coalesced output | Skip on retry; retain relationship |
| U12 | Safe retry with cached original | Use same operation/target and original bytes |
| U13 | Read-only reconcile or unsafe retry | Inspect original publication; require evidence, no blind Basic upload |
| U14 | Cached bytes size/hash mismatch | Discard original for retry |
| U15 | No captured image, all confirmed or nonrecoverable | Retry unavailable |
| U16 | Retry cache limits | 1-hour lifetime, 48 MiB aggregate, evict expired/oldest first; successful remote job removes bytes |
| U17 | Retry after preferences change | Original retained plan, not current Automatic resolution |
| U18 | All outputs confirmed | Confirmed |
| U19 | Some confirmed | Partial |
| U20 | No confirmed, pending/unknown exists | Unknown |
| U21 | All remaining outputs blocked | Blocked |
| U22 | Other failure combinations | Failed |

## 9. User-facing records and observability

| ID | Condition | Actual behavior |
|---|---|---|
| O01 | Remote-only operation | Remote History receipt |
| O02 | Explicit Local-only operation | Downloads, not remote History |
| O03 | Mixed operation | Remote History retains remote subset; Local completion owned by Downloads |
| O04 | Diagnostics disabled | Suppress detailed trace; operation still follows normal logic |
| O05 | Trace exceeds 256 events | Trim oldest, mark traceTruncated |
| O06 | Receipt persistence fails with trace | Try without trace; do not claim verified receipt solely from attempt |
| O07 | Repeated same admission error | Feedback throttled within 500 ms |
| O08 | Basic history output | Authorize original target before retrieval |
| O09 | Cloudflare history output | Verify original scope and actual object |
| O10 | Public URL functions | Cloudflare only |
| O11 | Connected card but screenshotReason excludes provider | Conflicting status possible; observed in Experiment 05 |
| O12 | No eligible Automatic target | Explicit error instead of Local download |
| O13 | Pre-capture failure | No retryable original image |

## 10. Qualification matrix and guardrails

| Check | Evidence at baseline | Required repeat after changes |
|---|---|---|
| Q01 Google folder delivery | Owner field success; exact ID/bytes not independently verified | Fresh Connect and save, inspect real parent and bytes |
| Q02 Folder creation | Owner 17:14 timestamp and prior receipt folder ID consistent; creating revision not proven | Virgin cloud destination plus independent metadata |
| Q03 Reinstall reuse | Pending | Same account/application, fresh Chrome profile; same folder ID, no deletion/duplicate |
| Q04 Remote failure not Local | Source removal plus field error evidence | Fail auth, repeat capture, inspect Downloads count |
| Q05 Explicit Local | Source/tests present, not executed here | No provider discovery, no remote History |
| Q06 Multiple rule matching/dedup | Source/tests present, not executed here | Exact claims/output counts, website/shortcut permutations |
| Q07 Mixed destinations | Source/tests present, not executed here | Local success and remote failure separately; reverse case |
| Q08 Folder-to-root | Source/tests present, not executed here | Safe definitive rejection vs uncertain commit |
| Q09 Authorization continuity | Single owner success | Immediate, after 5 seconds, idle/restart, revocation/logout, reconnect |
| Q10 Provider isolation | Not qualified | All three Basic providers and R2 independently |
| Q11 Single-click Connect | Known owner defect | One click opens needed consent or completes silent auth; cancellation/retry; preserve Q01–Q10 |
| Q12 Authority/UI consistency | Known gaps R10/A08 | Compare top selector, rules, receipts and actual output |
| Q13 Storage and retry | Not qualified | Disk pressure, lost original, failed commit persistence, recovery |
| Q14 Cross-provider Automatic | Actual A09, policy unresolved | Document and compare, do not change incidentally |

## 11. Source map (pinned revision)

- [rules.mjs](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/src/screenshot/rules.mjs): validation, writers, manifest, matching, capturePlan, permitsAutomaticDefault.
- [connections.mjs](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/src/screenshot/connections.mjs): chronology, eligibility, binding, folder/root coalescing.
- [capture.mjs](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/src/screenshot/capture.mjs): admission, capture, checkpoints, fan-out, aggregation, retry.
- [auth.js](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/src/basic/lib/auth.js): account fences, screenshotReason, recent grant.
- [destinations.js](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/src/basic/lib/destinations.js): readiness and effective location.
- [providers/index.js](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/src/basic/providers/index.js): provider-specific discovery, create, upload and verification.
- [basic screenshot transport](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/src/basic/lib/screenshot.js): authorization, fallback, commit evidence.
- [screenshot-background.mjs](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/extension/screenshot-background.mjs): public operation dispatch, provider transport, History/Downloads separation.
- [retry-cache.mjs](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/src/screenshot/retry-cache.mjs): retention and limits.
- [screenshot tests](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/tests/screenshot.test.mjs), [destination tests](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/tests/basic-destinations.test.mjs), [auth tests](https://github.com/thanks-cohn/Click2Cloud/blob/65356b6a17c8b836592d741e8c1ed81627da4398/tests/basic-auth.test.mjs).

## 12. Commit comparison protocol

For every new runtime commit, record baseline row IDs affected, before/after logic, reason, exact files, test results and independently observed outcomes, known shortcomings and rollback reference. Add rows for newly discovered paths without silently rewriting historical behavior. Preserve explicit destination intent and existing successful folder delivery. Do not treat the tables as proof of correctness or as authority to rewrite the implementation. This is a detailed source-derived screenshot orchestration baseline, not an exhaustive audit of every provider HTTP adapter, Chrome internal behavior or UI event handler. Those require separate focused tables when modified.
