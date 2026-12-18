# Click2Cloud · Codex environment migration

> **Campaign IV precedence (2026-12-18, rdata-plus-final-polish):** Historical migration checkpoint; do not rerun provisioning, migrations, pause purchases or interpret old deployment/status assertions as current. Follow [the current owner-approved Codex request](CAMPAIGN-IV/CODEX-REQUEST.md) and [supersession register](CAMPAIGN-IV/SUPERSESSION.md) for any conflict. Historical original text follows unchanged.

**Stop point — Campaign III in progress, sandbox revision 6 deployed, production trust blocked.** This is an environment transfer, not campaign acceptance. No operational action is needed to restore the checkout. The owner stopped the prior run and authorized preservation and publication only for this turn. Wait for a new instruction to resume operational work.

Repository [thanks-cohn/Click2Cloud](https://github.com/thanks-cohn/Click2Cloud), branch `stripe-rdata-integration` only. The handover commit immediately follows evidence commit `dae40d6e8d0f9da4e41895e03ecc92b02291a9a4`. Use the full handover SHA from the owner message or the branch history. Do not reset a newer checkout.

## Continuity and scope

Read [AGENTS.md](AGENTS.md), [Campaign III](CODEX-STRIPE-CAMPAIGNS.md#campaign-3--qualify-lifecycle-preserve-saving-and-prepare-the-owner-live-checkpoint), the [accepted .26 handoff](campaign-2.5/final/README.md), [Campaign III audit](campaign-3/README.md), [runbook](campaign-3/OPERATIONS.md) and [Windows guide](campaign-3/WINDOWS.md). The owner explicitly accepted 2.5 at `4cc95a12766ebe2d4a5526af8a2b4a585642040e` and assigned III. Earlier 2.5-only instructions and pre-upgrade deployment status are historical. Preserve the saving engine, original Python instruments, all licensing records, prior artifacts and the owner acceptance boundary. No public sales, live charges, live refunds, credential rotation, unrelated saving changes, RData or publication to the store. Never supply secret values in chat, Git, shell arguments or receipts.

* Accepted ReDown 0.1.18.26 had one reconciled USD 6.99 test purchase and one license on two installations. Owner confirmed inbox delivery, automatic activation, manual recovery in B, restarts, Drive and Local. The original order was recovered after a Stripe /g/pay/ URL mismatch. Do not repeat or clear it.
* III source `0baa0eb5647693993655968b4c0b6b91dd0ad1fd`, published checkpoint `5c69dc13b2aca81f012d921d2eadc6edc04a51cc`. [0.1.18.30 ZIP](campaign-3/release/redown-mini-0.1.18.30-unpacked.zip), [unpacked](campaign-3/release/unpacked), [checksums](campaign-3/release/SHA256SUMS), [tests](campaign-3/evidence/candidate.txt). Existing 79 configuration/provider and 11 lifecycle/browser tests passed. The dual registry and 13-event matrix used simulations. This ZIP has no production trust. Its earlier real sandbox probe ran against revision 5. No retest of the new backend is implied.
* The owner authorized the sandbox backend upgrade and later initial production trust preparation with purchases disabled. The current environment was locked. No production infrastructure was changed, purchases enabled or credentials rotated during migration. No new code implementation was started for this handover.

## Remote sandbox state at interruption

The following are saved observations, not fresh network probes from the migration session. All timestamps are UTC on 2026-12-18. [Upgrade records](campaign-3/upgrade/) contain the original SQL and redacted receipts. The four operator helpers from temporary storage are preserved unchanged as inert text in [archive](campaign-3/upgrade/archive/). They include write-capable operations, regardless of inherited file header comments. **Do not run them as setup.**

1. [Before audit](campaign-3/upgrade/before-audit.txt) matched the accepted deployment using the .26 packaged contract. [Reconciliation](campaign-3/upgrade/before-reconcile.txt) found one new license, two active installations, no duplicate and zero pending Stripe deliveries. Preserved 10 legacy purchases, 10 licenses, 12 activations, 14 leases and eight mapped historical orders. [Preflight](campaign-3/upgrade/preflight.txt) found two old pending attempts expired and unpaid at Stripe and two unmapped purchases complete and paid. Leave the latter on the legacy path. No managed backup or PITR was available.
2. [Restricted snapshot](campaign-3/upgrade/snapshot.txt) created redown_pre3 on the same sandbox project with seven v2 ledger tables, RLS and a redown-pre3-expiry cron job. [Rehearsal](campaign-3/upgrade/rehearse.txt) tested the migration on temporary copies, compared both directions and rolled back. This covers local ledger recovery, not independent project disaster recovery. Preserve the separate redown_pre25 snapshot, Vault and prior jobs. Approved encrypted recovery retention is 30 days, normal backup aging, immediate expired-row purge after restore before reopening and manual owner review for exceptional reissue.
3. [Migration](campaign-3/upgrade/migration.txt) succeeded at 17:01:57. The transaction compared the original columns before and after [upgrade.sql](campaign-3/upgrade.sql). Added licensing.events.outcome and licensing.mail.first_try_at plus grants. **Do not rerun snapshot, schema, cutover, import, scheduler, upgrade or deployment.**
4. [Deployment](campaign-3/upgrade/deploy.txt) returned redown-v2 revision 6 ACTIVE, verify_jwt false under application authentication. [Health](campaign-3/upgrade/health.txt) finished at 17:02:04 despite the interruption and returned HTTP 200, sandbox, privatePurchases false, sequence 1. The legacy receiver was left at revision 12. The last verified Stripe subscription for each endpoint was checkout.session.completed only. The expanded destination update was **not** performed. [Staged hashes](campaign-3/upgrade/staged.sha256) record local deployment inputs, not remote byte verification.

## New cloud environment

Observed Debian Linux x86_64, Git 2.56.1, GitHub CLI 2.46.0, Node 24.22.3, npm 11.19.1, Python 3.12.14, Chromium 156 at /usr/bin/chromium and Deno 2.5.6. Install Bash, coreutils, unzip, tar and diffutils. Enable GitHub access to this private repository with branch push and Actions read, npm registry, Deno npm dependencies, api.supabase.com and api.stripe.com. HTTPS_PROXY, HTTP_PROXY, NO_PROXY and CODEX_PROXY_CERT were platform-provided. Use the new environment's managed proxy and trusted CA, never copy proxy credentials or disable TLS verification. Manager-injected HTTP keys do not create Edge Secrets or a PostgreSQL login.

On an empty workspace clone via the GitHub integration or run the following. For an existing clean checkout omit the clone, switch to the named branch and fast-forward only. Use a full history for comparison fixtures.

```bash
cd /workspace
git clone --branch stripe-rdata-integration https://github.com/thanks-cohn/Click2Cloud.git
cd Click2Cloud
git fetch origin stripe-rdata-integration
git switch stripe-rdata-integration
git merge --ff-only origin/stripe-rdata-integration
git status -sb
git rev-parse HEAD
git ls-remote origin refs/heads/stripe-rdata-integration
git merge-base --is-ancestor dae40d6e8d0f9da4e41895e03ecc92b02291a9a4 HEAD
git cat-file -e 9f42ca2df68d845cbb432bae2cc2431c5b8d6e97 || git fetch --no-tags origin 9f42ca2df68d845cbb432bae2cc2431c5b8d6e97
npm ci --ignore-scripts --no-audit --no-fund
npm ci --prefix campaign-3 --ignore-scripts --no-audit --no-fund
npm ci --prefix campaign-2.5 --ignore-scripts --no-audit --no-fund
npm install --prefix "$HOME/.local/redown-tools" --no-fund --no-audit deno@2.5.6
export PATH="$HOME/.local/redown-tools/node_modules/.bin:$PATH"
export DENO_TLS_CA_STORE=system
(cd campaign-3/release && sha256sum -c SHA256SUMS)
(cd campaign-2.5/resume && sha256sum -c SHA256SUMS)
```

Optional **local** reproduction after checkout uses `bash campaign-3/check.sh` and then `(cd campaign-3 && sha256sum -c upgrade/staged.sha256)`. These regenerate ignored output. `node campaign-3/verify.mjs` is offline and currently expected to exit 2 for missing live trust. The [offline rehearsal](campaign-3/rehearse.sh) uses disposable fixture keys only. Do not use its outputs for production. The Git checkout contains release files, tests and evidence. Ignored dependency directories, build/staging trees, machine profiles, raw recorder exports and credential stores are not migration payloads. Do not depend on old /tmp paths.

### Configure names only through the secure environment manager

|Location|Names and scope|
|---|---|
|Cloud Git|GitHub integration or GH_TOKEN. No credentials in remote URLs.|
|Sandbox operator secrets|SUPABASE_ACCESS_TOKEN scoped to the existing dev project and STRIPE_SECRET_KEY for the matching sandbox only. Use separate restricted read permissions for audits where possible. No live Stripe credential in this environment.|
|Sandbox public bindings|LICENSING_ENVIRONMENT=sandbox, SUPABASE_PROJECT_ID=gkgckwnnecaeyugpyrnt, SUPABASE_URL=https://gkgckwnnecaeyugpyrnt.supabase.co, STRIPE_ACCOUNT_ID=acct_1NDbyyCddXlFSjNG, STRIPE_PRODUCT_ID=prod_VouWQuaL2WfMks, STRIPE_PRICE_ID=price_1UnGhNCddXlFSjNGJACh9nj0.|
|Separate production management|SUPABASE_PROD_ACCESS_TOKEN was requested, not present. Use a restricted production-only binding for approved operations, starting with identity reads. Existing sandbox scripts do not read this variable. Never overwrite SUPABASE_ACCESS_TOKEN or substitute the production reference in sandbox tools.|
|GitHub and provider permissions|Management metadata, function source, job and restricted ledger reads support verification. Schema, grants, Vault, cron, Edge and Stripe destination writes are separate privileges for explicitly authorized operations. No new write is part of environment setup.|

For each isolated project's **Supabase Edge Secrets**, prefix every suffix below with `REDOWN_V2_`. Existing sandbox settings stay in place. Do not transfer them to production. See the [full inventory](campaign-3/OPERATIONS.md#configuration-inventory).

* Secret suffixes are LICENSING_DB_URL, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, optional PREVIOUS_WEBHOOK_SECRET, LEASE_SIGNER, RECOVERY_KEK, RESEND_API_KEY and MAIL_WORKER_TOKEN. The matching worker bearer is stored privately in Vault as redown_v2_worker.
* Settings are LICENSING_ENVIRONMENT, STRIPE_ACCOUNT_ID, STRIPE_PRODUCT_ID, STRIPE_PRICE_ID, AMOUNT_MINOR, PURCHASE_ENABLED, RETENTION_APPROVED, LEAF_CERTIFICATE, KEK_VERSION and MAIL_FROM. SUPABASE_URL is platform-injected. Sandbox alone supports existing unprefixed STRIPE_SECRET_KEY and RESEND_API_KEY. Do not reinstall any temporary certifier or CERTIFY_TOKEN. Owner keeps the offline root and private signing files outside the repository.

## Resume order after owner instruction

1. Confirm current branch, remote SHA, identities and purchase pause. Start with read-only metadata. Compare deployed v2 files to the staged hashes, verify the gateway, restricted grants, two new columns, snapshot and original expiry timers, mail worker and all legacy rows. Check [compare.sql](campaign-3/upgrade/compare.sql) for expected changes over time before interpreting differences. Authorized sandbox receipts can be rechecked with `node --use-env-proxy campaign-2.5/final/reconcile.mjs` and `node --use-env-proxy campaign-2.5/checkpoint/acceptance.mjs`. Event and escrow retention limit later comparisons. The old audit assumes .26 and a single event. Health queues an authenticated pg_net request and probe.sh creates an admission. Neither is a read-only setup command.
2. After verifying deployment, finish only the v2 sandbox Stripe destination at /functions/v1/redown-v2/stripe using the [13-event inventory](campaign-3/evidence/offline.txt), API 2025-04-30.basil. Keep the legacy destination unchanged. Validate real signed deliveries, retries, reconciliation, expiry, recovery, mail with Chrome closed, monitoring and restore. Preserve all existing purchases and leases. Do not enable public sales.
3. Owner supplied production project **tinker-licensing-prod**, ref **dclyjjweytusnipwmpwe**, expected issuer https://dclyjjweytusnipwmpwe.supabase.co/functions/v1/redown-v2 and intended Stripe account **acct_1M8EzDEmcnQuiVpS**. These are owner-provided public identifiers. Production management GET with the sandbox token returned 403. Account ownership and configuration remain unverified. The owner was asked for a separate management binding or dashboard route and the public P-256 root.json (kty, crv, x, y only). No root was supplied or pinned. Reuse an existing owner root if present. Never request private material. Follow [owner provisioning](campaign-3/OPERATIONS.md) after confirmation. Keep purchases disabled. Final dual packaging and actual credential, signing, delivery and live checks remain outstanding. Only the owner can perform future separately approved live purchases.
4. [Windows guide](campaign-3/WINDOWS.md) covers the twelve unattempted saves across Google Drive, Dropbox and OneDrive. Cloud Chromium policy blocked unpacked installation. The isolated kit adjusts only the copied instrument's version pin. Preserve the original scripts. [CI findings](campaign-3/README.md#native-and-ci-blockers) record eight inherited failing steps and limited hosted-log access. No blind retry of uncertain saves.
5. Publish redacted outcomes and audit remaining blockers. Stop for explicit Campaign III acceptance before any other phase.
