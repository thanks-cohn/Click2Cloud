# ReDown · Campaign I handoff

**Decision requested:** approve the [configuration contract and owner settings](SETTINGS.md) or identify changes. See [implementation audit and risks](AUDIT.md). Stop here. This branch contains an inspection tool, not a payment release. No changes to extension, saving, Python, Stripe, Supabase or mail settings.

## Linux owner check

Use Node 24.22.3 (tested), Git and GNU coreutils. No npm installation, extension, service, Python, credentials or network needed after checkout. From your clean checkout on stripe-rdata-integration at the handoff SHA:

```sh
base=a3f6e0c16fa3d1280ddcb7ea8d1246675d701273
test "$(git branch --show-current)" = stripe-rdata-integration
git rev-parse HEAD
git diff --name-status "$base" HEAD
git diff --exit-code "$base" HEAD -- . ':(exclude)campaign-1/**'
git diff --binary "$base" HEAD -- campaign-1 > /tmp/redown-campaign-I.patch
cd campaign-1
sha256sum -c SHA256SUMS
node verify.mjs
node --test verify.test.mjs
sed 's/"AMOUNT_MINOR": 100/"AMOUNT_MINOR": 699/' profiles.json | node verify.mjs - observations.json
echo "expected negative exit 1, got $?"
```

- [ ] Confirm only campaign-1 additions, checksums OK, default PASS, 25 tests pass, last command rejects live price mismatch.
- [ ] Inspect [profiles](profiles.json) and [resource fixtures](observations.json). Make private copies outside Git. Use `node verify.mjs /path/profiles.json /path/observations.json`. First argument may be stdin via a dash. Strict fields, first error only. Use unique JSON keys. Compare against independently obtained nonsecret metadata, never copy actual secrets. Secret labels represent storage namespace/name/version. Fingerprints are illustrative. No signature, possession, permissions, key validity, database transaction or switch is proved by consistent JSON. A fabricated matching pair can pass. This is never an enablement gate by itself.
- [ ] Review [raw tests](evidence/tests.txt) and [sandbox receipt](evidence/sandbox.txt). Tests model QA → owner live → QA → live, rotation and preserved origin after price promotion and rollback. They do not exercise a runtime router. Accept or revise the project split, QA enrollment, trust, recovery encryption and policy decisions before further authorization.

## Optional reinspection of existing sandbox only

Already performed. Rerun only to investigate drift. Securely inject **sandbox only** STRIPE_SECRET_KEY and SUPABASE_ACCESS_TOKEN into an isolated process via your secret manager. No key arguments, files in Git or shell tracing. Requires GET access to api.stripe.com for balance, account, products, prices and webhook endpoints, and api.supabase.com for functions list/source and read-only SQL. The latter uses POST /database/query/read-only with a fixed SELECT returning configuration booleans only. No customer, transaction, secret value or live resource inspection. From campaign-1 with those bindings:

```sh
export LICENSING_ENVIRONMENT=sandbox
export SUPABASE_PROJECT_ID=gkgckwnnecaeyugpyrnt
export SUPABASE_URL=https://gkgckwnnecaeyugpyrnt.supabase.co
export STRIPE_ACCOUNT_ID=acct_1NDbyyCddXlFSjNG
export STRIPE_PRODUCT_ID=prod_VouWQuaL2WfMks
export STRIPE_PRICE_ID=price_1UnGhNCddXlFSjNGJACh9nj0
node --use-env-proxy sandbox.mjs --read-sandbox
```

Use only a trusted environment proxy if configured. No profile files are sent. Exit 0 means checked legacy predicates passed, 1 means mismatch or blocked access, 2 means missing opt-in or wrong scope. Compare printed versions with the receipt. More than 100 webhook destinations requires manual pagination. Blob comparisons use Git object identity, not attestation of executing code. No deployment or signing secret export.

|Scope|Expected and observed|
|---|---|
|Source inspection|PASS mapped target and pinned donor including deployment differences. Saving/Python foundation 49f37f38c02ef2da5e3b2225260f7d6c01c9ab5c preserved.|
|Offline fixtures|PASS 25/25 including negative cases. Simulated live only.|
|Existing sandbox|Initial Stripe authentication FAIL 401. After credential update PASS HTTP 200 test balance, matching catalog, SQL, legacy endpoint and source checks. Supabase reads PASS.|
|Production requirements against donor|FAIL by inspection. Test-only SQL, signing and client checks, incomplete events and browser-driven mail. No configuration-only switching yet.|
|Secret correspondence and effective privileges|BLOCKED by read-only scope. No signing/decryption, webhook delivery, mail delivery, session creation or write permission trials.|
|Runtime, live, saving attempts, package|NOT_RUN by design. No extension ZIP, deployment, purchase, refund or distribution authorized. Actual live project and settings unknown.|

Canonical artifacts are this repository directory and its checksum manifest. For an offline copy from the root use `git archive --format=zip -o /tmp/redown-campaign-I.zip HEAD campaign-1` and verify extracted files as above. No external hosting required. Rollback on this branch after review with `git revert HANDOFF_SHA` using the published single commit. No operational rollback needed. Prior source is the base above. No follow-on work without explicit owner approval.
