# Campaign III owner checks

Keep production purchases disabled. No command here charges a customer, changes a Stripe destination, deploys a function or migrates a database. Do not replay the accepted purchase or alter either accepted profile. Do not send private files, bearer values, raw logs, identifiers for customers or Checkout links.

## Existing trust and leaf request

Use Node 24 and Bash. On each machine set REPO to the absolute path of a verified copy of this branch. From the repository root run the following.

```bash
export REPO="$PWD"
export TOOL="$REPO/campaign-2/provision.mjs"
export REF=dclyjjweytusnipwmpwe
umask 077
node campaign-3/trust/check.mjs
```

Expected exit 2 until public evidence is supplied. The candidate issuer must be https://dclyjjweytusnipwmpwe.supabase.co/functions/v1/redown-v2. The offline custodian should use a separate trusted channel to compare the following digest with the one computed in the existing offline root directory. This command reads only the custodian's public root.json.

```bash
node --input-type=module <<'JS'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const k=JSON.parse(readFileSync('root.json'))
if(Object.keys(k).sort().join()!=='crv,kty,x,y') throw Error('public JWK required')
const {crv,kty,x,y}=k
await crypto.subtle.importKey('jwk',k,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
console.log(createHash('sha256').update(JSON.stringify({crv,kty,x,y})).digest('hex'))
JS
```

Expected SHA-256 is `41382da20476abdfb6966ce83b55bab93c67f92759c9ffad57dd76f79893f489`. Stop on mismatch. Never run the root generator or substitute a rehearsal key.

On the trusted provisioning machine reuse existing production material if it exists. For a **first leaf only**, in an empty encrypted private directory outside Git, run the following after confirming no earlier sequence exists.

```bash
node "$TOOL" leaf 1
test -s leaf.env && test -s leaf.json && echo 'leaf request ready'
```

Expected output is `leaf request ready`. Keep leaf.env on that machine. Transfer only leaf.json to the offline custodian and independently match its SHA-256 on both machines with `sha256sum leaf.json`. Confirm the request was generated for this project. Do not overwrite an existing certificate. In the offline directory containing the matching existing offline-root, root.json and authorized leaf.json run the following only for an unsigned request.

```bash
node "$TOOL" certify "$REF"
node "$REPO/campaign-3/trust/leaf.mjs" root.json leaf.json certificate.json
```

Expect `PASS owner signature and leaf request`, the requested sequence, exact issuer and expiry more than 72 hours away. A failed check or pre-existing file requires review. Return only public leaf.json and certificate.json, plus independent fingerprint confirmation. Never copy offline-root. The actual production certificate is still needed.

## Public provider evidence

Use the owner's Stripe Dashboard in the intended account. Compare the profile ID with `acct_1M8EzDEmcnQuiVpS`. On the owner's secure machine with a Stripe CLI profile already authenticated to that account, use read-only operations. Keep output local. Set PRODUCT and PRICE to existing public IDs. Stop if they are missing or belong to a different account.

```bash
stripe get /v1/account --live | jq '{id,card_payments:.capabilities.card_payments}'
stripe get /v1/balance --live | jq '{livemode}'
stripe get "/v1/products/$PRODUCT" --live | jq '{id,active,livemode}'
stripe get "/v1/prices/$PRICE" --live | jq '{id,product,active,livemode,type,currency,unit_amount,billing_scheme,custom_unit_amount,transform_quantity}'
```

Expect the exact account, active card payments, live mode, active matching product and Price, one_time, usd, 100 cents initially, per_unit, no custom amount or quantity transformation. Do not create resources here. Confirm the verified From address in Resend. Production currently has no receiver. Endpoint and health proof must wait for separately approved provisioning under [Operations](OPERATIONS.md). Never repoint sandbox tooling. Keep REDOWN_V2_PURCHASE_ENABLED false. Do not install a certifier token.

In an empty private evidence directory with public certificate.json, run the following first command once. Replace nulls in the copy with independently observed public values. Check each prefilled field against the provider, including the 13 events and API version. Do not mark privatePurchases false solely because no receiver exists.

```bash
cp -n "$REPO/campaign-3/trust/metadata.template.json" metadata.json
node "$REPO/campaign-3/trust/check.mjs" metadata.json certificate.json
```

Expected exit 1 until complete, then exit 0 and `PASS offline candidate consistency only`. After an approved release pin, verify from the release checkout with `node campaign-3/verify.mjs "$PUBLIC/metadata.json" "$PUBLIC/root.json" "$PUBLIC/certificate.json"` where PUBLIC is that evidence directory including the verified public root. Expect `PASS offline public configuration only`. Neither result approves sales or proves live delivery.

## Operational and physical gates

* **Windows** — Use the [exact PowerShell preparation and six commands](WINDOWS.md). Required inputs are a fresh dedicated Windows Chrome profile, authorization to load the unpacked .30 candidate and connected Drive, Dropbox and OneDrive test destinations. Expect the build check to print 0.1.18.30. Each lane schedules two attempts. Return only aggregate attempted, verified, failed, uncertain and skipped counts, elapsed times and restoration status. Independently inspect uncertain destinations before any retry.
* **Recovery** — In the Supabase dashboard check dev project Backups for an independent recovery point and an approved isolated restore target. None was established. Do not restore over either project. Obtain approval for any cost and a separate target with outbound webhooks, email and scheduled tasks disabled. A dashboard restore requires an actual recovery point and target. No safe in-place command applies. After restoring offline, purge expired recovery rows before reopening, verify restricted access, compare all ledger counts, check Vault custody separately and reconcile uncertain mail against provider records. Do not automatically send old queued mail.
* **Sandbox delivery** — For further end-to-end settlement or dispute exercises provide an isolated test destination, authorized test inbox and approval for a fresh test order. Retain all existing records. For closed-browser proof close Chrome before settlement and check inbox receipt, then recover on a separate admitted device. Supply only receipt time, delivery outcome and duplicate count. A new live purchase is outside this checkpoint. For the current unchanged sandbox run `node --use-env-proxy campaign-3/monitor.mjs` and `node --use-env-proxy campaign-2.5/final/reconcile.mjs` from the repository root with the existing sandbox bindings. Expected results are three healthy jobs, zero exceptions, one captured test charge and zero pending deliveries. A nonzero exit warrants investigation. The monitor is on demand. Connecting it to an owner alert destination requires that destination and authorization.
* **CI evidence** — From a machine with GitHub Actions read and signed artifact download access, run `gh run view 50374125209 --repo thanks-cohn/Click2Cloud --log-failed > failed-steps.log` in a private directory. Expect logs for the eight inherited failures listed in [ci.tsv](evidence/ci.tsv). Share only sanitized first failing assertions and step names. Do not share signed URLs or raw logs.
