# ReDown 0.1.18.26 · Campaign 2.5 accepted

**[Final acceptance handoff and evidence](final/README.md)** · [Accepted ZIP](resume/redown-mini-0.1.18.26-unpacked.zip) · [Extracted directory](final/unpacked)

Owner testing passed. Private sandbox purchases are paused and temporary admissions are closed.

## Historical 0.1.18.25 handoff

The following records describe the earlier package. Use the final handoff above for current status.

[ZIP](releases/redown-mini-0.1.18.25-unpacked.zip) · [Unpacked directory](releases/unpacked) · [Inventory](releases/build-receipt.json) · [Checksums](SHA256SUMS) · [Operator steps and rollback](OPERATIONS.md)

ZIP SHA-256 `f64ae67837de05c8825ef45c01b38b632ee4e2f4a7fa44b717e19c16a83a4773`. Clean build source `8c464fceb27de7b9b24af4cbbc802c3a90b0d48a`, base `8ddb22b4a76449a93a2c2301379fdac7393323be`. See [source paths](paths.txt). Handoff commit adds only evidence, documentation and distribution. Compare from repository root at the handoff:

```bash
base=8ddb22b4a76449a93a2c2301379fdac7393323be
git diff --name-status "$base" HEAD
git diff --binary "$base" HEAD > /tmp/redown-25.patch
git diff --exit-code "$base" HEAD -- campaign-1 campaign-2 '*.py' redown-mini/src/ ':(exclude)redown-mini/src/premium*.mjs' ':(exclude)redown-mini/src/membership.mjs' ':(exclude)redown-mini/src/licens*' ':(exclude)redown-mini/src/shelf.html' ':(exclude)redown-mini/src/manifest.json' ':(exclude)redown-mini/src/artwork/license/'
```

No changes to provider, worker, routing, capture, Python or either historical campaign. The only manifest delta is version. The footer, dedicated tab, popup styling and artwork are adapted from donor 9f42ca2df68d845cbb432bae2cc2431c5b8d6e97. V2 controllers share an installation lock, persist pending intent before opening hosted Checkout, confirm a signed quote, never infer Premium from display text, and reverify after claim, storage changes, focus and visible polling. A key must match the verified signed lease digest for this origin and installation. Older leases without this proof cannot reveal a generated code. No browser mail retry or saving gate.

## Evidence

|Gate|Observed|
|---|---|
|[Stripe and Supabase preflight](preflight.txt), [access and collisions](access.txt)|PASS for legacy configuration, sandbox create/read/expire permission probe. BLOCKED database mutation and secret provisioning. No customer URL opened or payment attempted.|
|[Focused tests](validation.txt)|PASS 25 config + 54 provider tests. Baseline and ZIP saving smoke passed with synthetic inputs. Native provider uploads and physical capture NOT_RUN.|
|Package|PASS extracted bytes agree with build, original ID ajppphdiamdobknpamcheohmdbdbeoal, OAuth and permissions, static imports, scripts, asset bytes, key pattern checks. Both maintained Edge entry points type-checked. Legacy adapter staged and cached only.|
|Service and upgrade|PASS disposable PGlite tests for sandbox and simulated live, wrong scope, stale quote, signature, late payment, duplicate webhook, unbound retry vs known legacy, outbox and slots. Representative import, rollback and split-issuance protection passed. Real DB restore, deployment, concurrent cutover and pooler NOT_RUN.|
|Browser|PASS Chromium harness using extracted HTML/CSS/controllers/assets, Chrome API shims, synthetic signed QA registry **in memory only**, disposable service and simulated Stripe. Two shelves, offline quote, one checkout, automatic claim, page reload, masked reveal/copy, mismatch rejection, popup invalid key and fresh-context redemption. Fixture price $1, actual verified catalog $6.99. [Native installation](native.txt) BLOCKED by Chromium administrator policy.|
|Acceptance|Actual installed upgrade/restart, paid Stripe checkout, delivered webhook, exact real license/outbox, Chrome-closed provider acceptance, inbox receipt and independent redemption BLOCKED. No real sales enabled. No public or live use.|

**Screenshots are fixture evidence only** · [Free shelf](screens/free.png) · [Signed fixture Premium](screens/premium.png) · [Manage License](screens/manage.png) · [Recovery](screens/recovery.png). The packaged trust anchor is unchanged. No test signer or fixture included in the ZIP.

## Reproduce on Linux

Node 24.22.3, Python 3, Git, unzip, Deno 2.5.6, Chromium at /usr/bin/chromium. Need pinned donor Git object for asset and legacy adapter checks. Use a clean checkout of stripe-rdata-integration. From repository root:

```bash
git cat-file -e 9f42ca2df68d845cbb432bae2cc2431c5b8d6e97 || git fetch --no-tags origin 9f42ca2df68d845cbb432bae2cc2431c5b8d6e97
(cd campaign-2.5 && sha256sum -c SHA256SUMS)
npm ci --ignore-scripts --no-audit --no-fund
npm ci --prefix campaign-2.5 --ignore-scripts --no-audit --no-fund
node redown-mini/build.mjs
python3 -B redown-mini/package.py
cmp redown-mini/dist/redown-mini-0.1.18.25-unpacked.zip campaign-2.5/releases/redown-mini-0.1.18.25-unpacked.zip
DENO_TLS_CA_STORE=system bash campaign-2.5/check.sh
```

Receipt Git fields change at a later commit. Tests regenerate screenshots and ignored staging. Native policy probe used `node campaign-2/chromium.mjs campaign-2.5/releases/unpacked` and stopped with exit 2 before UI. Its old Settings text assertion is obsolete. Use the manual steps below for installed acceptance.

## Owner checklist

1. Verify checksum, unzip and load the directory containing manifest.json via Chrome Extensions → Developer mode → Load unpacked in an authorized disposable profile. For upgrade reload the same installation in place. Do not uninstall. Confirm extension ID, normal tabs and Local availability. Until provisioned, both customer actions should be visible and purchasing should fail closed.
2. After [sandbox readiness](OPERATIONS.md), obtain private admission for the Settings → Private test enrollment fingerprint. Verify assignment. Press Unlock Premium once and expect a **test** USD 6.99 one-time confirmation followed directly by Stripe. Stop on any mismatch. Never retry an ambiguous charge.
3. Use only Stripe test details and an authorized inbox. To test closed-browser delivery, finish the hosted test session privately in a separate browser after closing the extension browser. Operator confirms one paid Session, signed delivery, one paid order/license and one accepted mail row. Independently confirm inbox delivery. Never share URLs, receipt IDs, key or buyer data in evidence.
4. Restart same profile. Expect You're Premium! → Manage License, both Cluddy borders at desktop width, mascot, masked key, Show/Hide and Copy, masking on blur. Test reload. In a separately admitted clean profile try an invalid key, then Enter License Key with the emailed code. Confirm same license and separate slot. Check ordinary Local/free saves with service unreachable.
5. Pause new private sales, preserve renewal, mail and delayed settlement. Return redacted outcomes before approval. No automatic continuation.
