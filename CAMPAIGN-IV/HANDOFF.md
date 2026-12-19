# Campaign IV handoff — 0.1.18.32

Branch `rdata-plus-final-polish` starts at `516d9db3`, with application rollback point `5c3cac62`. This candidate is for controlled qualification. No deployment, live purchase, secret change, migration or store publication. No public release tag pending live gates.

## Current implementation

- The authoritative owner update excludes Dropbox from replica reads and writes. No permission change. Both Dropbox categories remain in the six-pool internal ledger and in authorized Google Drive and OneDrive copies. Dropbox-only users can lose their allowance history on uninstall or loss of local storage.
- `redown-mini/src/rdata/` adapts the canonical ledger, JSON and redown-journey-v1 story from `9f42ca2d` and strict IndexedDB transactions from `f257b1d7`. Internal database `redown-rdata-v1`, object store `accounting`, key `ledger`. The operations journal retains delivery evidence. Admission runs after capture, before publication, per provider and action. Local dispatch is independent. Verified results settle once. Unknowns hold reservations. Old pending periods remain local. UTC anniversary renewal uses provider Date and elapsed monotonic time. A wall clock jump alone cannot renew.
- Free profiles use provisional allowances while discovering. The existing standard folders may contain one app-owned `redown/rdata.json` each. Drive uses drive.file and a private app property. Graph checks creator application and parent. No root or hidden files. Google appDataFolder would require separate drive.appdata approval. Sync reconciles earliest anchor, current-period minima and distinct confirmed IDs. It checks conditional writes and readback. Known removed copies stay removed. Maintenance runs on wake, connection changes, admissions, outcomes and a 15-minute alarm.
- Verified cached Premium bypasses Free transactions. In-flight evidence remains in the journal for a legitimate return. The existing claim flow can sign a terminal or open-dispute decision for an existing license. The corresponding Edge change requires separate deployment approval. A terminal decision zeros the known period at the signed check time. Precise historical refund/loss date and absent anchor remain unresolved. Keep production service unchanged until qualified.
- Shelf table and styling derive from `e80254e2`. Both purchase buttons use the shared checkout lock and existing signed quote, attempt and recovery mechanism. New production orders check the approved $6.99 price. Activation stays on the original route. Only Local changes card color.

## Owner email files

Edit [message.json](../campaign-3/email-assets/message.json) as plain text and replace [mascot.png](../campaign-3/email-assets/mascot.png) in place. The shipped replacement is the existing Cluddy Premium artwork. No original email PNG was identified. Fixed key, activation instructions and sandbox notice remain readable without images. Invalid configuration uses defaults. Invalid or oversized images are omitted.

From the repository root with Node, Python and Pillow installed, run
```sh
bash campaign-3/stage.sh
node campaign-3/preview-mail.mjs > /tmp/redown-preview.html
node --test campaign-3/license-mail.test.mjs
cd campaign-3
deno check --no-lock --node-modules-dir=none supabase/functions/redown-v2/index.ts
```
Open the local preview. Stage embeds the assets in the generated mail module. Repository edits do not change live mail. With separate owner approval, deploy the staged redown-v2 function to the existing sandbox first. Verify a closed-browser purchase, recipient, CID rendering, text, retry and activation before requesting production approval. Keep sender, credentials, webhook bindings, database and order records intact.

## Qualification and remaining gates

The offline commerce suite passed 14/14 with isolated services, simulated Stripe, slots, signed leases, revocation and recovery. The existing sandbox purge assertion was scoped to sandbox while checking retention in simulated production. Staged Edge type check passed. Chromium 156 with simulated Chrome APIs showed stationary surrounding controls across four sizes, both palettes and reduced motion. Installed unpacked extension loading was blocked by administrator policy. Signed live quote DNS lookup failed. No successful live provider, real sandbox checkout, inbox, existing customer, backup or physical Windows proof is claimed.

Python instrumentation now uses the candidate receipt and manifest version. 92/93 passed. `test_campaigns.Lanes.test_limits` also failed independently on untouched `516d9db3` with missing RECONCILIATION_REQUIRED. The prior 0.1.17 receipt remains preserved.

Before release verify actual provider metadata, Drive conditional support and OneDrive creator attribution, rejected writes, same-name conflicts, concurrent clients, disconnect and disposable uninstall/reinstall. Test two native saves and two screenshots per provider, receipts and History, Local during failure, both sandbox purchase controls, cross-window recovery, three slots, existing live license and read-only price. Check Premium activation during blocked Free work. Cross-device overshoot, unreplicated loss, journal eviction before deferred settlement, mixed-anchor mapping and old-period remote recovery remain risks. No global lock or tamper resistance is claimed.

## Rebuild and rollback

Run `node redown-mini/build.mjs`, `python3 redown-mini/package.py`, `node CAMPAIGN-IV/inspect.mjs redown-mini/dist/unpacked`, `node CAMPAIGN-IV/browser.mjs`, `bash campaign-3/tests.sh` and `node --test redown-mini/tests/*.mjs campaign-3/*.test.mjs laboratory/agent-native/campaign13/*.test.mjs`. Run `python -B -m unittest discover` inside laboratory/agent-native/campaign13. Extract the ZIP to a new directory and load its manifest directory in an authorized disposable Chrome profile. For rollback rebuild the extension from 5c3cac62 in a separate worktree or use the previous accepted artifact. Preserve profile data, replicas and paid records. Never reset the shared branch or roll back billing data.

## Packaged checkpoint

[Installation ZIP](release/redown-mini-0.1.18.32-unpacked.zip) · [build receipt](release/build-receipt.json) · [SHA-256 inventory](release/SHA256SUMS)

Runtime commit `6eaafaa63b8980aa0489ba4fc2d31aad8f320f97`, archive commit `2d782da8b0038635c0a363c343eea83267c4af86`. ZIP size 25,875,586 bytes. SHA-256 `cc3d5bd0d17e1d4abac764f22b5becca3a7f1928045feddaa620406d3d46b42a`. Repackaging produced identical bytes. Extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. Manifest permissions, CSP and OAuth checked against the campaign base, with 11 matching donor artwork files.

Final candidate checks included 131/131 Node tests (the command above plus campaign-1/verify.test.mjs), mocked native and screenshot smoke, and the Python result above. Chromium sampled 43, 45, 48 and 47 frames at 312×380, 390×840, 720×1040 and 330×420 respectively. Zero surrounding position changes, no clipped table or horizontal overflow. The last case used reduced motion. Outside dismissal, pop-out and activation at 300×260 and 900×740 passed with simulated APIs. Run the browser script from the repository root. This is offline candidate evidence only.
