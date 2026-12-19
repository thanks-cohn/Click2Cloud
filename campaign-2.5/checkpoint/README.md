# Campaign 2.5 sandbox checkpoint after e3317061

**Historical checkpoint.** See [final owner acceptance and closure](../final/README.md). Do not repeat checkout.
[Owner approval, restore drill and paid-run evidence](owner-run.md) supersede the retention and restore status below.

**PARTIAL · Deployed with private sales paused.** No paid test, buyer mail or new entitlement. Use the [0.1.18.25 ZIP](../releases/redown-mini-0.1.18.25-unpacked.zip) or [extracted build](../releases/unpacked) unchanged. [Build and checksum](../README.md) and [existing screenshots](../screens/) cover the package only. No production change.

## Deployment record

* PASS — Project gkgckwnnecaeyugpyrnt (tinker-licensing-dev). The project token's read-only endpoint still reports supabase_read_only_user. The standard database/query endpoint verified postgres write, role, schema and Vault privileges. Actual changes verified Secrets, functions, pg_cron, pg_net and Stripe test endpoint creation rights. Token lifetime remains unverified. [Audit](audit.txt) checks the sandbox account, active USD 6.99 one-time price, both destinations and deployed files.
* PASS with recovery limitation — Two transactional rollback rehearsals and restricted redown_pre25 copies of seven tables. No managed backup listed, PITR off. No independent full restore rehearsal. Locked cutover compared both directions. Subsequent audit found zero original rows missing or changed, including 10 licenses, 10 purchases, 11 guest installations, 12 activations, 12 attempts and 14 leases. Eight mapped orders and all 12 active slots carried forward. Two purchases without a guest mapping remain legacy only. Keep those and the two pending bound sessions for private reconciliation. New legacy checkout inserts and split activations for migrated licenses are blocked. Preserve delayed settlements and leases.
* PASS — Scoped TLS pooler login redown_v2_login under redown_runtime, no RLS bypass. Backend-only escrow v1, certified ES256 signing leaf sequence 1, worker bearer in Vault and Edge. Temporary provisioning and certification functions and certifier token removed. Rotate leaf before its final 72 hours per [key procedures](../../campaign-2/DEPLOY.md). Sandbox alone can reuse existing project STRIPE_SECRET_KEY and RESEND_API_KEY when their REDOWN_V2_ equivalents are absent. Coordinate rotations with legacy. Health checks the catalog while paused. Resend sending permission remains unproven.
* PASS — redown-v2 revision 1 and stripe-licensing-webhook-v1 revision 9 active with application authentication and separate test signatures. Preserved original destination. New destination subscribes only to checkout.session.completed with 2025-04-30.basil. Invalid signatures failed closed (503 v2, 401 legacy). Both minute jobs succeeded, HTTP 200 observed. [Authenticated health](health.txt) showed sandbox, sequence 1 and privatePurchases false. No proof yet of successful signed paid delivery or mail transport.
* PASS — [Packaged UI probe](paused.txt) with real sandbox HTTPS and packaged trust, Chromium with simulated extension APIs. Signed enrollment succeeded, Unlock Premium displayed paused without opening checkout, Enter License Key rejected an unknown code. Temporary five-minute admission removed. [Local tests](tests.txt) passed 79 configuration/provider tests, three integration tests, package inspection and saving smoke checks. Payment, successful claim, recovery and slot tests here use fixtures.
* BLOCKED — Native installation is blocked by local Chromium administrator policy (probe exit 2). Backup policy confirmation and authorized inbox pending. NOT_RUN — Paid Stripe session, signed fulfillment, automatic activation, real provider acceptance, inbox receipt, valid second installation redemption, installed restart and offline Local save.

## Reproduce

Follow [package setup](../README.md) first. From campaign-2.5 with secure sandbox operator bindings from [Campaign I](../../campaign-1/README.md), run the following. Audit compares the original ledger with current rows. Investigate changes individually after legitimate activity. Health queues one fixed private request via pg_net. Run the last probe only while closed. It requires Chromium and temporary admission write access.

```sh
bash stage.sh && bash legacy-stage.sh
sha256sum -c checkpoint/deployed.sha256
sha256sum -c SHA256SUMS
node --use-env-proxy checkpoint/audit.mjs
node --use-env-proxy checkpoint/health.mjs
node --use-env-proxy checkpoint/paused.mjs --admit-test-device
git diff --exit-code e3317061 HEAD -- . ':(exclude)checkpoint' ':(exclude)README.md' ':(exclude)OPERATIONS.md' ':(exclude)edge.ts' ':(exclude)service.mjs'
(cd .. && git diff --exit-code e3317061 HEAD -- . ':(exclude)campaign-2.5')
```

## Finish privately

1. Owner confirms how backups age under the approved 30-day encrypted recovery limit and immediate expired-row deletion before service resumes after restore. Exceptional reissue requires manual owner review. Verify restore capability before sales. Use an owner-controlled inbox. Never publish credentials, buyers, fingerprints, checkout links or keys.
2. In two authorized disposable Chrome profiles load the unpacked ZIP. Confirm ID ajppphdiamdobknpamcheohmdbdbeoal. Verify both Settings → Private test enrollment fingerprints privately and use [step 7 SQL](../../campaign-2/DEPLOY.md) for two hours each. Verify assignment and no unrelated admissions.
3. Only after approval and readiness, in sandbox Edge Functions → Secrets set REDOWN_V2_RETENTION_APPROVED=30d and REDOWN_V2_PURCHASE_ENABLED=true. Run health.mjs with --expect-private-open. Stop on any mismatch. Follow [owner steps 2–5](../README.md#owner-checklist) with Stripe test card 4242 4242 4242 4242, future expiry and test CVC. Close extension Chrome before completing in another browser. Do not repeat a pending payment.
4. Confirm both Stripe deliveries return 2xx, one paid nonlegacy order with license, one completed event and one ready and sent mail row. Check provider acceptance separately from inbox arrival while Chrome is closed. Restart profile one for automatic Premium and Manage License. Redeem in profile two and confirm two active slots on that same license, maximum three. Supply redacted screenshots and counts only.
5. Even on failure set REDOWN_V2_PURCHASE_ENABLED=false, verify default health and revoke just these admissions. Keep mail, expiry, reconciliation and renewal running. For reversal follow [rollback](../OPERATIONS.md#rollback) after draining both paths. Never overwrite current data from the snapshot or rerun cutover.

## GitHub Actions

FAIL — [e3317061](https://github.com/thanks-cohn/Click2Cloud/actions/runs/50287450185) and [pre-campaign 8ddb22b4](https://github.com/thanks-cohn/Click2Cloud/actions/runs/50285862380) have [identical eight failing steps](failed-steps.tsv). Windows Case 83 and Cluddy passed. No new failing step identified. Compare each run with the following command in Bash.

```sh
for run in 50285862380 50287450185; do
 gh api repos/thanks-cohn/Click2Cloud/actions/runs/$run/jobs --jq '.jobs[]|.name as $j|.steps[]|select(.conclusion=="failure")|[$j,.name]|@tsv' | sort | diff - checkpoint/failed-steps.tsv
done
git diff --stat 8ddb22b4 e3317061 -- ../.github ../scripts ../tests ../src ../extension
cd ..
C2C_CHROME_EXECUTABLE=/usr/bin/chromium C2C_HISTORY_EVIDENCE=$(mktemp -d) node scripts/test-customer-history-browser.mjs
C2C_CHROME_EXECUTABLE=/usr/bin/chromium C2C_P1_EVIDENCE=$(mktemp -d) node scripts/test-redown-p1-browser.mjs
```

Both local tests timed out waiting for window.productFixture. P1 tracing showed Chromium rejecting JavaScript and JSON module imports served as application/octet-stream, including source.js and screenshot-quotes.json. Both fixture servers lack the relevant MIME mappings. These older paths were unchanged. Hosted log download returned 403 and annotations only reported exit 1, so individual hosted causes remain unconfirmed. No unrelated workflow or fixture changes.
