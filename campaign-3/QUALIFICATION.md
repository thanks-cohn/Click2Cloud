# Campaign III qualification · 18 December 2026

**Hold for remaining evidence.** Resumed from 80c039fb530a756d8b493c373688cfef600ee782 on stripe-rdata-integration. No production deployment, purchase enablement, new Stripe object, charge, refund, webhook replay, database migration or signing identity change in this pass. Only read-only checks contacted providers. All new database and signing experiments used disposable local fixtures. No changes to runtime behavior or accepted releases.

[Owner commands, required inputs and expected outputs](OWNER-CHECKS.md) · [Current sandbox delivery](evidence/v6-delivery.md) · [Operational inventory](OPERATIONS.md) · [Windows lanes](WINDOWS.md)

## Release and source boundary

|Artifact|SHA-256|
|---|---|
|[Accepted .26](../campaign-2.5/resume/redown-mini-0.1.18.26-unpacked.zip)|659a51739fa2b5ea408b451508d39bce3b223d06520c553feb545813e7d6be4a|
|[Internal .30](release/redown-mini-0.1.18.30-unpacked.zip)|90164f2b4e10f22aa81fa764b4fad91fd42832203950adc548265876fc2b4e52|

The original .30 source is 0baa0eb5647693993655968b4c0b6b91dd0ad1fd. Both checksum inventories and all five staged hashes passed. Rebuilding the ZIP and comparing its extracted contents with [the unpacked release](release/unpacked) passed. Extension ID ajppphdiamdobknpamcheohmdbdbeoal, permissions, OAuth, CSP and 11 asset checks passed. Compared with 4cc95a12, the [source](evidence/source-diff.txt) and [package](evidence/package-diff.txt) differences remain the same five files. No changes to .github, scripts, tests, src, extension or laboratory/agent-native. This pass changes only campaign-3.

## Findings

* [Full run](evidence/qualification-80c039fb.txt) passed 79/79 configuration and provider tests and 14/14 lifecycle and browser tests, zero skipped. The event matrix uses simulated providers. Coverage includes both directions of profile selection, price rollback, delayed settlement, refund and dispute policy, signed lease boundaries, mail retries and historical data protection. Routing, authentication, PNG handling, Local and verified versus uncertain delivery fixtures passed.
* [Added cases](additional.tests) archive the paid fixture after losing the mail acknowledgement, close the source database and restore its data directory into three new PGlite instances. Concurrent drains reuse one provider key, a 23-hour ambiguous attempt stays quarantined, and expired ciphertext is purged before reopening. Existing signed leases remain valid and renewal preserves the license and activation. Duplicate receipt handling, restricted writes and counts passed. Separate cases hold expiry when the intent is processing or funds were received, and prevent a second Checkout request after the provider timeout window.
* The first expanded run passed 79/79 and 13/14. Browser redemption after offline expiry returned no verified flag at the final assertion. The fixture had frozen the browser at the start of a request while the issuer clock ran. The exact first failure did not capture the issuer time. Restoring the browser's running clock avoids that race. An explicit one-second future-issuance rejection now runs in both modes. The full rerun and [three additional browser runs](evidence/browser-repeats.txt) passed. No lease validation was relaxed.
* [Read-only evidence](evidence/qualification-checks.txt) confirmed the correct test account, enabled 13-event v2 destination, single-event legacy destination, revisions 6 and 12 and three healthy minute jobs. Zero admissions, unresolved events, pending orders, unsent ready mail, overdue escrow or recent HTTP errors. Recent pg_net successes are project-wide. The monitor is an on-demand check, not a scheduled alert or a per-message delivery receipt. A wrong environment binding exited 1 before networking. One original USD 6.99 test charge, one license, two installations, one mail acceptance, ten old purchases and licenses and zero pending deliveries remain reconciled.
* The Stripe event inventory returned 11 completions and three expired, unpaid sessions, with no additional page. None of the three had a v2 sandbox purpose or PaymentIntent. No async, refund or dispute events were available. They were not fabricated or replayed into the ledger. The [previous signed duplicate delivery](evidence/v6-delivery.md) is distinct from first settlement. No live evidence is inferred from the simulated matrix.
* The disposable public registry build matched the staged backend registry byte for byte. All other packaged files equalled .30. Selection, static inspection and saving smoke passed. No dual package was released. A fixture test exposed an argument-count error in the new leaf checker, corrected before publication. The checker rejected a different root. A disposable copy pinned to the fixture accepted its matching certificate and rejected tampering. Blank metadata failed and the candidate checker with no inputs returned 2 as designed.

## External and permission boundaries

1. Both backup API reads returned 200, zero managed backups and PITR disabled. The pre3 restricted snapshot and local restore rehearsal do not establish recovery from project loss. An independent backup, isolated restore, verified Vault recovery, outbound controls and external alert routing remain outstanding.
2. Both Supabase identities and secret inventory reads succeeded. Production had no functions, licensing schema, runtime role or orders table. No remaining denial for the sandbox checks. Production write access was not exercised. Confirm the existing root out of band, owner-signed leaf, independent live Stripe identity, sender, product, Price, destination, restricted provisioning and release pin before final dual qualification. No actual credential rotation was attempted.
3. Browser-closed inbox delivery for a new order, fresh real event transitions and external provider retry behavior need an isolated authorized setup. Previously accepted email and existing payment remain preserved. No live qualification is authorized.
4. The [physical record](evidence/physical.txt) remains 12 planned, 0 attempted, 0 verified, 0 failed deliveries, 0 uncertain, 12 skipped. This Linux host lacks the dedicated authorized Windows profiles. No new physical attempt or automatic retry. Physical comparison remains inconclusive.
5. [Run 50374125209](https://github.com/thanks-cohn/Click2Cloud/actions/runs/50374125209) has the same [eight failed steps](evidence/ci.tsv) as 4cc95a12. Windows right-click case 83 and Cluddy aesthetic jobs passed. GitHub metadata was readable. Signed blob downloads of an earlier job log and artifact were forbidden. Local unmodified palette fixture timed out after 30 seconds waiting for productFixture at line 17. A disposable MIME-corrected copy with test modules loaded advanced to an empty appearance option list instead of six expected names and reported a missing opacity-profiles.json. This is local diagnostic evidence only. No legacy fixture, production module or workflow was modified.

## Repeat without provider mutations

Run from repository root with installed Node 24, Deno 2.5.6, Chromium, Python 3, dependencies and donor history per [handover](../MIGRATION-HANDOVER.md). Use an idle sandbox for the final three checks.

```bash
set -eu
export PATH="$HOME/.local/redown-tools/node_modules/.bin:$PATH"
export DENO_TLS_CA_STORE=system
(cd campaign-2.5/resume && sha256sum -c SHA256SUMS)
(cd campaign-3/release && sha256sum -c SHA256SUMS)
bash campaign-3/check.sh
(cd campaign-3 && sha256sum -c upgrade/staged.sha256)
bash campaign-3/trust/test-leaf.sh
bash campaign-3/trust/rehearse-public.sh
node --use-env-proxy campaign-3/monitor.mjs
node --use-env-proxy campaign-2.5/final/reconcile.mjs
node --use-env-proxy campaign-2.5/checkpoint/acceptance.mjs
```

The public rehearsal discards its temporary build. The leaf test creates unrelated disposable fixture keys only. The final two scripts assume the original accepted transaction and depend on provider retention. Review aged evidence before interpreting a later failure. No Campaign III acceptance or next phase is implied.
