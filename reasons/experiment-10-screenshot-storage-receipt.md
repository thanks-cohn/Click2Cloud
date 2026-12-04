# Experiment 10 — screenshot storage-full evidence and expandable receipts

Baseline: ef708aa (documentation tip), runtime a66228c (Experiment 09b). Owner reports Dropbox right-click exposes HTTP 409 and storage-full artwork; screenshot instead reports uncertain/check History; Check Receipt blinks without useful result. Actual field receipt not supplied, so the specific response body is unverified.

| ID | Prior source behavior | Candidate |
|---|---|---|
| S10-01 | Shared provider adapter recognizes structured quota error but screenshot catch discards HTTP status | Retain sanitized HTTP status in result and trace; existing quota code retained |
| S10-02 | Background checks raw observation.provider, which normally does not exist | Join immutable plan target by outputId, classify using existing storageFull helper; no guesses |
| S10-03 | Mascot tied to stored receipt callback | Terminal notification calls existing mascot dispatcher independently of receipt persistence, scoped to original screenshot context, existing dedup retained |
| S10-04 | Generic History prompt hides quota cause, especially mixed results | Explicit Storage Full text; mention partial success and receipt-storage failure truthfully |
| S10-05 | Unknown publication after commit may be ambiguous despite quota diagnosis | Preserve commit fence, state and no automatic replay; precommit failures remain failed. Do not relabel arbitrary HTTP 409 as quota or assume no write from a postcommit error |
| S10-06 | Check receipt triggers network reconciliation immediately | Native expandable Receipt with already stored evidence, no request on expand |
| S10-07 | Verification feedback belongs to replaced DOM card | Bounded page-local feedback state keyed by record ID, shared across render; retain existing disclosure restoration |
| S10-08 | Verification reports aggregate, potentially misleading for individual output | Inspect matching output ID; separate explicit read-only Verify with provider |
| S10-09 | History status generic for storage exhaustion | Storage Full badge and exact delivery certainty inside receipt |

Scope: no routing, auth, provider adapter changes, new upload retry, global card budget implementation, artwork or placement changes. Existing provider parser deliberately marks Dropbox finish 409 insufficient-space as uncertain, covered by existing test. Keep that behavior; quota diagnosis and publication certainty are separate. No automatic reroute or replay. Preserve existing notice dedup/surface routing, no new mascot for read-only verification. Queue's separate Check Receipt control is unchanged; History is the target. Existing old records cannot acquire missing HTTP status retroactively; show only actual recorded evidence. History disclosure can still expand the card deliberately; automatic background status should not resize provider cards. Verification feedback is session/page-local and bounded to 200 records under normal use; pending requests protected from eviction. 

Tests authored in tests/storage-full.test.mjs: real Dropbox adapter with mocked 409 response and negative conflict control, output-ID association, preserved uncertainty/commit safety, partial/receipt-failure message. Not executed here; full packaged-browser/live provider tests and Windows visual acceptance remain open. Verify closed/open Shelf mascot, mixed destinations, no duplicate notices, original account/window, failed persistence, no network on expand, refresh during explicit verify, and unchanged right-click behavior. Rollback to a66228c runtime; no merge/publish.

### Final source-review correction

Exclude Local from the screenshot mascot dispatcher (existing native download completion owns Local notices); dispatch only for outputs included in the latest attempt, not an old untouched failed sibling. Show Captured only with recorded positive bytes, not merely a generated capture ID. Added Local ownership negative control; tests remain unexecuted.

## Owner field result — December 3, 2026

Following the Experiment 10 install instructions (runtime dc2b6cc), the owner reported “works!”. Record this as owner-reported successful field behavior for the Experiment 10 candidate, not independent confirmation of every individual acceptance case. Exact observed HTTP status, notification surface, receipt contents, repeated verification and live-provider permutations were not separately supplied. No additional runtime changes. Preserve the candidate as a comparison/rollback reference; independent Codex audit and full regression qualification remain pending.

#needs-codex-approval #no-further-issues-not-proven-yet
