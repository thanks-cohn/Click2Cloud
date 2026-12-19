# Private sandbox acceptance following bd6ae09d

**Historical checkpoint.** See [final owner acceptance and closure](../final/README.md). Do not repeat checkout.
## Retention and restore

The owner approved 30 days for encrypted recovery material, normal backup aging, immediate removal of expired rows after any restore before reopening, and manual owner review for exceptional reissue. The sandbox has REDOWN_V2_RETENTION_APPROVED=30d. This approval alone does not open purchases.

On restore keep the restored environment isolated with application and worker access disabled. In the restored sandbox run the following as the database owner before resuming service.

```sql
begin;
delete from licensing.mail where expires <= clock_timestamp();
select count(*) as expired_remaining from licensing.mail where expires <= clock_timestamp();
commit;
```

Require zero expired rows, verify the expiry scheduler, reconcile pending payments and already sent mail against provider records, and review admission expiry and secret bindings before reconnecting. Keep recovery material out of logs and exported receipts.

PASS at 2026-12-18 15:39:34 UTC on the sandbox SQL endpoint. [Data restore drill](restore-drill.sql) reconstructed all seven redown_pre25 snapshot tables in temporary tables with current column types, constraints and indexes. Both directions matched including multiplicity. Synthetic expired mail was deleted and current mail retained. The batch rolled back. This covers data restoration only. Full project disaster recovery including Vault and external services remains untested.

## Evidence boundary

From campaign-2.5 with the same secure operator bindings as the checkpoint, run `node --use-env-proxy checkpoint/acceptance.mjs`. This read-only receipt is scoped to the first new sandbox order since cutover. It stops on unexpected counts. At 15:40:19 UTC the baseline was zero admissions and zero new orders. A sent row means Resend accepted the request. Only the inbox owner can confirm actual delivery, and only the installed profiles can demonstrate restart and UI behavior. Do not submit screenshots containing any key, buyer information, device fingerprint or Checkout URL.

## Owner test window

**Waiting for device enrollment. Private checkout remains paused.** Install the [existing ZIP](../releases/redown-mini-0.1.18.25-unpacked.zip) in two fresh Chrome profiles A and B via chrome://extensions → Developer mode → Load unpacked. Choose the extracted directory containing manifest.json. Confirm extension ID ajppphdiamdobknpamcheohmdbdbeoal. Click the ReDown toolbar icon → Settings → Private test enrollment. Give the operator the two public QA fingerprints privately. Keep the profiles installed.

After the operator admits just these two devices, click Verify QA assignment in both. Expect “Private assignment verified.” Wait for health to confirm private purchases open. Follow [steps 3–5](README.md#finish-privately) with A as buyer and B for redemption. Use a separate browser without ReDown to finish Checkout after exiting Chrome. Record inbox arrival before reopening Chrome. In A verify Premium without entering the code. In B use Enter License Key, never another purchase. Report only redacted results. The operator must pause sales again and remove the two admissions after testing.
