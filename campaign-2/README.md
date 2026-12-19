# Campaign II · ReDown Mini 0.1.18.2

**Private sandbox candidate, partial acceptance.** The extension and deployable backend are implemented. The packaged client requires the new service. It cannot complete an actual checkout against legacy v5 alone. No external changes made. No live billing, public enablement, new resources, saving restrictions or RData.

[ZIP](releases/redown-mini-0.1.18.2-unpacked.zip) · [extracted](releases/unpacked/) · [build receipt](releases/build-receipt.json) · [checksums](SHA256SUMS) · [deployment, inventory and rollback](DEPLOY.md) · [configuration receipt](preflight.txt) · [tests](validation.txt) · [native result](native.txt)

ZIP SHA-256 `637b6ac4d36b2214bc340e0fb92219aa5f8a35f25b20a8a0d84d30614a4373e4`. Extension ID ajppphdiamdobknpamcheohmdbdbeoal. Accepted Campaign I 17a6ba69cad2784f121973069a641d55973e40ba, assignment base 34c88ec8ae3c84f815c42fa870e916c46dfe84d4, clean build source 3d74f8d083f9dc25e2364db7059ccca13addb87e. Handoff commit adds reports and artifacts. Reproduce exact changed paths and diff from repository root at the handoff:

```bash
base=34c88ec8ae3c84f815c42fa870e916c46dfe84d4
git diff --name-status "$base" HEAD
git diff --binary "$base" HEAD > /tmp/redown-II.patch
git diff --exit-code "$base" HEAD -- campaign-1 '*.py' redown-mini/src/ ':(exclude)redown-mini/src/premium*.mjs' ':(exclude)redown-mini/src/manifest.json' ':(exclude)redown-mini/src/shelf.html' ':(exclude)redown-mini/src/worker.mjs'
git diff "$base" HEAD -- redown-mini/src/{worker.mjs,manifest.json,shelf.html}
```

Only worker alarm registration, settings markup/module and version/alarms permission touch existing runtime files. [Protected seam diff](seams.patch). The added modules adapt donor 9f42ca2df68d845cbb432bae2cc2431c5b8d6e97 ES256, HMAC, installation IndexedDB, checkout validation, proof, recovery and lease model. No lab denial logic. Uninstalling can change installation identity. Do not overwrite a daily profile.

## Reproduction on Linux

Node 24.22.3, Python 3, Git, unzip, Deno 2.5.6 on PATH and /usr/bin/chromium. Root Playwright Core 1.57.0, disposable PostgreSQL via PGlite 0.3.14. Registry access required for first install and Deno check. In a clean checkout from root:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm ci --prefix campaign-2 --ignore-scripts --no-audit --no-fund
(cd campaign-2 && sha256sum -c SHA256SUMS)
node redown-mini/build.mjs
python3 -B redown-mini/package.py
cmp redown-mini/dist/redown-mini-0.1.18.2-unpacked.zip campaign-2/releases/redown-mini-0.1.18.2-unpacked.zip
DENO_TLS_CA_STORE=system bash campaign-2/validate.sh
node campaign-2/chromium.mjs campaign-2/releases/unpacked
```

Build receipt Git revision changes on the handoff commit. ZIP contains runtime only. Last command is optional installed-browser check, exit 2 here. No real credentials needed for these checks.

|Gate|Expected and observed|
|---|---|
|Configuration|PASS authorized legacy sandbox account, catalog, endpoint, Vault presence and source checks, no new deployment. Sandbox receipt is operator evidence only.|
|Package and saving|PASS ZIP CRC/member checks, unpacked diff, module syntax, baseline and ZIP disconnected auth, Local/Google routing, PNG guard, mocked native/screenshot completion vs uncertain. 54/54 source Google auth, Dropbox and OneDrive targeted tests passed. No introduced failure observed in these checks.|
|Signed lifecycle|PASS 2/2 composite tests with packaged RPC/crypto and actual service logic. Two isolated PostgreSQL fixtures, sandbox and simulated live. Includes private profile selection in both directions, wrong assignment, expiry, revocation, price/account/config rejection, tampered and duplicate events, old $1 completion after current price becomes $6.99, signer sequence and overlap, renewal, recovery slots, encrypted escrow, simulated mail failure/retry/expiry without Chrome. Fixtures use generated keys and mocked provider APIs. No elapsed 24h renewal or actual provider rotation claimed.|
|Schema|PASS representative legacy import, preserved tuple/slot and lease read via legacy grant, denial on new mail table, fresh bootstrap with runtime role. Full deployed copy, concurrent cutover, production TLS, cron and operational rollback NOT_RUN.|
|Browser|PASS packaged component in two Chromium contexts with mocked HTTP and chrome.storage, real IndexedDB key reload, denied enrollment. BLOCKED native unpacked extension by administrator policy. No physical save, installed Chrome checkout, paid session, inbox, closed-browser delivery or native restart proof.|
|Provisioning|BLOCKED new scoped DB role/credentials, signing certification, escrow keys, authorized Resend sender, independent destination secret and scheduler authorization. PAT and API proxy checks cannot substitute. No deployment attempted. Dual package BLOCKED pending actual production project and public trust.|
|Python|PASS planner execution only. Kit identifies build 0.1.17. No edit, version override or physical claim. Verify kit compatibility before any later physical work.|

### Webhook handling matrix

|Stripe event|Action in v2|
|---|---|
|checkout.session.completed|Only supported subscription. Raw HMAC ±300 s including previous secret. Durable event ID/session receipt, retrieve Event, session, one line, intent and expanded charge, compare account, origin, amount, quantity and actual payment. Unique payment and license, atomic outbox readiness and receipt completion. Replayed done receipt is acknowledged without second grant. Retryable failure before binding or on upstream failure. Monitor unresolved receipts and Stripe retries.|
|checkout.session.expired|Deferred. Old pending record held for review. No automatic replacement charge.|
|checkout.session.async_payment_succeeded, checkout.session.async_payment_failed|Deferred. Card-only, no unpaid grant.|
|charge.refunded, refund.created, refund.updated, refund.failed|Deferred as event handlers. Current refund flags/amount block reauthorization and mail. No durable refund transitions yet.|
|charge.dispute.created, charge.dispute.updated, charge.dispute.closed, charge.dispute.funds_withdrawn, charge.dispute.funds_reinstated|Deferred as handlers. Recheck current disputed flag on claim/renewal/mail. No automated won recovery or state reconciliation.|
|Other types|Rejected. Do not subscribe.|

This checkpoint intentionally leaves exceptional lifecycle qualification pending. Legacy and new webhook URLs must stay distinct. A Stripe retry cannot repair an unbound ambiguous creation by itself. Review before another attempt. Offline production authorization may last to signed expiry. No automatic historical code reissue. No claim of Store readiness.

## Independent owner acceptance

1. Verify the package and inspect the private deployment plan. Until provisioning, expect a private enrollment message and unavailable network operations. Do not enter a real key into an unverified build.
2. After sandbox provisioning load the extracted directory in a clean Chrome profile via Extensions → Developer mode → Load unpacked. Confirm ID, open Settings and verify private enrollment is required. Check Local and ordinary provider availability without Premium. Follow DEPLOY.md to authorize only this QA fingerprint and verify assignment. Expect Sandbox and no verified license.
3. Check price, confirm USD 6.99 once and test mode. Open Unlock once. Use Stripe test payment details only and an authorized inbox. For closed-browser proof keep the hosted sandbox checkout open in a separate private browser while closing the extension browser before completing payment. Keep URLs private. Confirm one completed event, one payment/license, and one accepted outbox row in SQL. Check inbox separately. Do not resubmit on missing receipt.
4. Reopen the original profile. Expect verified sandbox Premium after automatic claim, persistent across reload. In separately enrolled fresh profiles redeem the emailed key. Expect the same license, three total installations, fourth denied. Check an invalid key never activates. Revoke a QA admission and confirm denial after cache expiry. Recheck ordinary saves. Record only redacted states and timestamps.
5. Existing kit command from laboratory/agent-native/campaign13 is `python3 -B research.py plan --provider local --action screenshot --count 1 --campaigns 1`. Physical equivalent after compatibility and authorization is `python3 -B research.py run --provider local --action screenshot --count 1 --campaigns 1`. No full regression campaign here.
6. Roll back source by reverting the handoff then implementation commit in reverse order after preserving local work. Reload the prior unpacked build without uninstalling. Never erase monetary history. See deployment rollback before any operational reversal.

Stop for owner acceptance. No Campaign III work authorized.
