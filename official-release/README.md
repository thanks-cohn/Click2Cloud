# ReDown Mini 0.1.18.37 · BLOCKED for submission

Copy this entire directory to retain source, build tools, tests, release bytes, notices and review drafts. The single Store candidate is **ReDown-0.1.18.37-store.zip**. It contains only runtime files. Do not upload this directory. Publication, installed Chrome verification, connected services and review remain pending.

The upstream runtime is thanks-cohn/Click2Cloud at 42f52b11c94b446944cede9ba19548e25a5efbca. Additional tests come from 11c9e056fdf04a42a9a5c0a32e3ed56bec0c0157. The upstream receipt lists each runtime digest. Node 24.22.1 and Python 3.12.14 build without external packages or Git. Run from here.

```sh
node build.mjs
python3 package.py
python3 verify.py
npm ci --ignore-scripts
npm test
```

Only tests use fake-indexeddb 6.2.5. The build copies src into dist/unpacked and creates a deterministic ZIP under dist. The verifier compares it to the packaged ZIP, receipt and extension directory. Keep original checksums when reproducing a build.

In a new disposable Chrome 116+ profile open chrome://extensions, enable Developer mode and Load unpacked from extension or dist/unpacked. Verify ID ajppphdiamdobknpamcheohmdbdbeoal and version. Keep a stable path for upgrades and reload after replacing the complete runtime. Other ReDown editions may share this ID. Keep them in separate profiles. For rollback stop saves, finish outstanding Free settlement and verify replication first. Never clear the profile or cloud files to fix an error. A client predating the settlement handoff cannot replay evicted proofs. Recover with this version before testing Alpha rollback in a disposable profile.

See [review notes](review/STORE.md) for providers, shortcuts, QA and data practices. Google Chrome identity, registered provider apps, authorized cloud accounts, existing Supabase licensing services, Stripe Checkout and mail delivery remain external. Public trust roots and OAuth identifiers are included. Never add service secrets. Source changes belong upstream. Edit src/provider-messages.json or src/artwork/license/cluddy-premium.png there and rebuild, requalify and reissue receipts. Mail copy and artwork are maintained separately by the service operator. See LICENSE and the two font licenses under src/fonts.
