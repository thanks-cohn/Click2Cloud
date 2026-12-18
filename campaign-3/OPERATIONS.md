# Offline preparation and owner runbook

**Current checkpoint** · [Sandbox v2 delivery and production trust](evidence/v6-delivery.md). Revision 6 and all 13 sandbox subscriptions are in place. Production purchases remain disabled. Earlier staging and upgrade instructions below are historical for this sandbox. Do not repeat them.

**No production pin or live deployment.** No changes to live Supabase or Stripe are authorized. This procedure describes a future owner-controlled setup after separate approval. Leave the published client sandbox-only. Preserve the [accepted checkpoint](../campaign-2.5/final/README.md), both deployed receivers, all data and the private purchase pause.

## Sandbox upgrade before live qualification

1. Record the project ref gkgckwnnecaeyugpyrnt, account acct_1NDbyyCddXlFSjNG, product prod_VouWQuaL2WfMks, USD 699 Price price_1UnGhNCddXlFSjNGJACh9nj0. Verify a private backup, restore and point-in-time rollback strategy on a disposable copy. No managed project restore was proved. Preserve legacy and migrated IDs, escrow, retired slots, hashes, origins, pending payments, signatures and Vault. Resolve the two unmapped purchases and old pending sessions privately. Never rerun bootstrap, import or cutover in this existing project.
2. Check `licensing.events.outcome` and `licensing.mail.first_try_at` are absent on the copy. Apply [upgrade.sql](upgrade.sql) once under the DBA. It adds two columns and restricted grants and quarantines earlier unsent retries with unknown first-send time. Keep RLS and the non-owner TLS login. Establish gateway rate limits, body limits and redaction. Review the prior receivers and restore bundle before authorizing any remote upgrade.
3. From campaign-3 run `bash stage.sh`. Verify the generated files and project selection. After separate operational clearance deploy only `supabase functions deploy redown-v2 --no-verify-jwt --project-ref gkgckwnnecaeyugpyrnt`. Application signatures authenticate installations and raw Stripe deliveries. Worker routes require the bearer. Check the actual source, role grants, cron, pg_net and health before changing the v2 destination. Keep the legacy destination unchanged. Use the exact event set in [offline.txt](evidence/offline.txt) on the v2 receiver only. Validate real signed delivery, duplicates, retries, invalid signatures, charge/dispute reads, mail and closed-browser receipt in sandbox before live approval. The original destination accepted checkout.session.completed only before expansion.
4. Use [private admission SQL](../campaign-2/DEPLOY.md) step 7 with verified disposable fingerprints and a bounded window. Both retention and purchase gates must be set for an approved test. Pause new sales afterward, remove only the temporary admissions, retain renewal and settlement. Never disable either environment to select the other. An expired assignment requires fresh approval. The accepted audit script expects the earlier event set and bundle. Run it against a clean 4cc95a12 checkout only while that version is deployed.

## One-time separate live preparation

1. Owner independently verifies the intended ReDown Stripe account in Dashboard and via Account ID, live Balance mode and card capability. Do not infer identity from the sandbox or another connected account. Record authoritative live product, one-time fixed USD 100 Price, verified sender and separate Supabase reference. Owner approves resources and any cost. No live values are bundled.
2. Use the [offline generator](../campaign-2/provision.mjs) in empty encrypted owner storage outside Git with restrictive file permissions. Keep the root private key offline. Generate root once on an offline machine. Generate leaf and worker material on a trusted provisioning machine. Transfer only leaf.json to the root custodian and return root.json and certificate.json. In the commands below TOOL is the absolute path to provision.mjs and REF is the independently confirmed project reference. Run commands from the relevant private working directories. Never send key values in chat or put secret arguments on the command line.

```sh
umask 077
node "$TOOL" root
# Separate owner provisioning directory
node "$TOOL" keys
node "$TOOL" leaf 1
# Offline root directory containing the public leaf request
node "$TOOL" certify "$REF"
# Clean private build checkout, with only root.json in the working directory
node "$TOOL" registry "$REF"
```

The last command writes the public origin and root to that checkout once. Confirm its fingerprint over a separate channel. Verify the diff has no private material. Rebuild and qualify a distinct dual artifact once with that registry and stage the same registry for both backends. Never use the rehearsal root or example profiles. Routine authorized profile selection, same-product price rotation and credential rotation subsequently use that same installed artifact. A root compromise or issuer change requires a new trust release.

3. On a fresh separately approved project only, check namespace, roles, exposed schemas and jobs for collisions. Run [schema.sql](../campaign-2/schema.sql), insert exactly one licensing.origin row with issuer `https://REF.supabase.co/functions/v1/redown-v2`, mode live and verified Stripe account and product, then run [grants.sql](../campaign-2/grants.sql), [overlap.sql](../campaign-2.5/overlap.sql) for empty compatibility tables and [upgrade.sql](upgrade.sql). No donor import. Grant only redown_runtime to a dedicated INHERIT login without bypass RLS. Require verified pooler TLS, no owner connection, no Data API exposure. Prove denied writes to origin and ciphertext, authorized event and mail grants, and no access by anon or authenticated roles. Restrict outbound access and administrator logs.
4. In Supabase Edge Functions → Secrets set the inventory below privately. Stage from campaign-3 in the pinned checkout. After authorization deploy redown-v2 only with explicit production ref and application authentication as above. Create a separate own-account Stripe snapshot destination at the exact issuer plus /stripe, API 2025-04-30.basil and all 13 listed events. Keep delivery disabled until its own signing secret and deployed receiver are verified. No Connect forwarding. Install pg_cron, pg_net and [scheduler.sql](../campaign-2/scheduler.sql) once with worker bearer stored in Vault as redown_v2_worker. Audit SQL and worker access. Check both minute jobs, outbound statuses and expiry. Authenticate POST /health privately from the matching project. Expect live, privatePurchases false and the correct sequence. Never repoint the pinned sandbox health utility.
5. Run the offline checks below and independently verify current account, Price, Product, API permissions, sender, TLS, restored backups, gateway authentication, webhook delivery and operational alarms. Only after separate explicit approval may the owner privately admit the two live profiles, set the purchase flag, confirm private health and complete two separate real $1 purchases. Verify distinct sessions, receipts, licenses, inbox delivery with Chrome closed, activation, redemption, restart and renewal. No refund unless specifically chosen by owner. Pause on any mismatch. Never open public purchases.

## Configuration inventory

All following Edge names carry the exact prefix `REDOWN_V2_`. Use separate secrets per project. SUPABASE_URL is platform-injected. SUPABASE_ACCESS_TOKEN is operator-only. Keep Stripe, signing, Vault, database, sender and recovery secrets off the client.

|Suffix|Required setting|
|---|---|
|LICENSING_ENVIRONMENT, STRIPE_ACCOUNT_ID, STRIPE_PRODUCT_ID|sandbox or live matching SQL origin, registry, Stripe and platform project|
|STRIPE_PRICE_ID, AMOUNT_MINOR|Active one-time fixed per-unit USD Price on that product, integer cents. No custom amount, tax adjustments, promotion or subscription|
|PURCHASE_ENABLED, RETENTION_APPROVED|false by default and 30d only under approved retention. Both true purchase gate and approved retention required. Per-device admission still mandatory|
|LICENSING_DB_URL|Secret verified TLS URL for restricted login|
|STRIPE_SECRET_KEY|Separate test/live key. Read account, balance, catalog, Checkout Sessions and line items, Events, PaymentIntents, charges, refunds and disputes. Create Checkout Sessions only. No refund writes|
|STRIPE_WEBHOOK_SECRET, PREVIOUS_WEBHOOK_SECRET|Endpoint-specific active secret and optional previous secret for bounded overlap|
|LEASE_SIGNER, LEAF_CERTIFICATE|Secret PKCS8 base64url leaf and public signed certificate with increasing sequence, issuer, mode and redown-unlimited audience|
|RECOVERY_KEK, KEK_VERSION|Secret JSON version map of 32-byte base64url keys and active selector. Retain old versions through escrow and approved backup aging|
|RESEND_API_KEY, MAIL_FROM|Sending-only key and verified sender at tinker.services|
|MAIL_WORKER_TOKEN|Independent bearer, at least 32 characters, matching private Vault value|

The existing sandbox alone may fall back to its project-local STRIPE_SECRET_KEY and RESEND_API_KEY. Do not install the generated temporary CERTIFY_TOKEN in production. Client stores distinct nonextractable installation keys in separate databases. Success and cancel return to redown.online and never grant access. Production selection is local to the profile. QA uses signed server approval with a maximum five-minute proof plus clock checks. Leave QA explicitly using the private settings control. No automatic fallback on denial.

## Validation and recovery

`node campaign-3/verify.mjs` is read-only and offline. Exit 2 means incomplete. After pinning, use `node campaign-3/verify.mjs metadata.json root.json certificate.json` with public files only. The flat metadata JSON has precisely these fields.

* project, issuer, endpoint, apiVersion, events as above. rootSha256 is lowercase SHA-256 of compact UTF-8 JSON of the public P-256 key ordered crv,kty,x,y.
* account from the approved record, observedAccount from Stripe, product and price as IDs, cents as 100 or 699, currency usd, type one_time, livemode and active true, privatePurchases false and sender as the verified From address.

Exit 0 verifies consistency and certificate signature only. It cannot attest to provider ownership or delivery. [rehearse.sh](rehearse.sh) exercises the ceremony on a disposable copy with ephemeral fixture keys. Never upload its output material.

* To promote price, create a new active USD 699 Price on the same product, pause new sales, update Price ID and cents together, verify health and readbacks, and resume only under approval. Keep prior bindings and delayed orders. Roll back by reselecting the still-valid USD 100 price with matching cents. Never rewrite historical amounts.
* Rotate API, TLS and mail credentials with overlap, validate replacement before retirement and preserve prior secret versions in secure custody. Rotate webhook secrets with PREVIOUS_WEBHOOK_SECRET only on the same endpoint. Generate the next leaf with higher sequence and certify before the final 72 hours of the prior leaf. Change signer and certificate together. Never downgrade sequence, even during code rollback. Preserve old signed lease certificates. Keep old KEKs until no recoverable material requires them.
* Expire encrypted mail rows after 30 days. Allow existing encrypted backup expiration schedules. Immediately purge expired rows after restore before reopening any service. Exceptional reissue requires manual owner review. Historical hash-only keys cannot be revealed. Inspect unassociated-review, unpaid-review, review, failed receipts and unsent queue rows privately. Resolve partial refunds manually. Keep the original order reference and idempotency key. Never repeat an uncertain charge or blindly replay a mail send beyond the 23-hour retry window.
* Rollback starts with closing new purchases, preserving admissions needed for approved renewals, retaining receivers and draining work. Reconcile all events and outbound mail, including unsent quarantined rows. Restore previous receiver subscriptions only after reconciling new event types. Route unresolved refunds and disputes to manual monitoring. Retain additive columns, issued licenses, keys, slots and jobs. Never run destructive down migrations or revert old snapshots over newer data. Restore the accepted sandbox bundle from 4cc95a12 only with compatible credential versions. Keep the current trusted build for any future live origin. For this sandbox-only candidate restore the prior unpacked files in place and reload without uninstalling.
