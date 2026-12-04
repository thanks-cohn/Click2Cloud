# Customer Journey Laboratory implementation 0.1

Owner authorized beginning the framework on December 3. This is the first executable, isolated slice of the existing protocol, not a product merge. The documentation-only statements in the original README describe its historical seed. This implementation runs on the laboratory branch and points to a separate, clean product checkout at d2968ccfb8313d77df7d2915e13d4a11f26f1aef (1.0.5 / 3.35.5). Never build the old laboratory branch as Alpha 1.

## Run
Python 3.10+ standard library, Git, Node 22+, and separately prepared product checkout (npm ci and npm run build:extension). From the laboratory directory:

```
python -m unittest discover -s . -p test_runner.py
python runner.py --product PATH_TO_PINNED_PRODUCT --campaign campaigns/alpha1-fixtures.json --out PATH_TO_NEW_EVIDENCE_DIRECTORY
```

Use a new output directory outside the product tree. The three initial allowlisted cases wrap existing product tests: screenshot routing, basic provider History, and storage-full. No arbitrary command strings, live provider authorization, production account mutation, or automatic repair. Run only with synthetic fixture data; existing fixture internals are product-owned. Environment variables carrying provider credentials are not inherited; this is not an OS sandbox. Logs stay local and should be reviewed before sharing.

## Meaning of results
Fixture PASS means an existing test command exited successfully, not independent live proof or broad product acceptance. FAIL means the fixture command returned nonzero, not necessarily a product defect. Timeout and interruption are inconclusive; preflight and spawn failures are blocked. Preflight verifies tracked working-tree cleanliness, revision and generated build metadata, but is not full package byte attestation. Output includes campaign snapshot, revision, environment, runner/manifest/log hashes and per-case results. The seed is recorded, not injected into legacy scripts. Timeouts are bounded per case; process cleanup is best effort, not a hard sandbox or disk quota. No owner physical or live provider acceptance is claimed. There is no campaign scheduler.

## Next gate
Review the existing production action catalog, add typed journey/fixture schemas, implement independent file and cloud API read-back adapters with explicit authorization, fixture isolation, secrets redaction, duplicate detection, and minimization. Add verified browser/native interaction adapters only after capability mapping. Reuse the existing Python Laboratory and product qualification scripts where appropriate. Do not move expected assertions to match failures.
