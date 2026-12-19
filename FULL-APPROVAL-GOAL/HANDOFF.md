# ReDown 0.1.18.37 · actual Store ZIP manifest
```json
{
  "manifest_version": 3,
  "name": "ReDown",
  "description": "Save selected files and visible-tab screenshots to Local, Google Drive, Dropbox or OneDrive.",
  "version": "0.1.18.37",
  "minimum_chrome_version": "116",
  "incognito": "not_allowed",
  "icons": {
    "16": "icons/extension-16.png",
    "32": "icons/extension-32.png",
    "48": "icons/extension-48.png",
    "128": "icons/extension-128.png"
  },
  "action": {
    "default_title": "Open ReDown",
    "default_icon": {
      "16": "icons/toolbar-16.png",
      "32": "icons/toolbar-32.png",
      "48": "icons/toolbar-48.png",
      "128": "icons/toolbar-128.png"
    }
  },
  "side_panel": {
    "default_path": "shelf.html"
  },
  "background": {
    "service_worker": "worker.mjs",
    "type": "module"
  },
  "permissions": [
    "activeTab",
    "alarms",
    "webRequest",
    "scripting",
    "contextMenus",
    "downloads",
    "sidePanel",
    "storage",
    "identity"
  ],
  "host_permissions": [
    "https://*/*",
    "http://*/*",
    "https://www.googleapis.com/*",
    "https://api.dropboxapi.com/*",
    "https://content.dropboxapi.com/*",
    "https://login.microsoftonline.com/*",
    "https://graph.microsoft.com/*",
    "https://*.1drv.com/*",
    "https://*.sharepoint.com/*",
    "https://*.onedrive.com/*",
    "https://*.sharepoint-df.com/*",
    "https://*.my.microsoftpersonalcontent.com/*"
  ],
  "commands": {
    "screenshot.capture.alt-q": {
      "description": "Save screenshot using binding 1",
      "suggested_key": {
        "default": "Alt+Q"
      }
    },
    "screenshot.capture.ctrl-shift-y": {
      "description": "Save screenshot using binding 2",
      "suggested_key": {
        "default": "Ctrl+Shift+Y",
        "mac": "MacCtrl+Shift+Y"
      }
    },
    "open.settings": {
      "description": "Toggle ReDown Settings",
      "suggested_key": {
        "default": "Ctrl+Shift+8",
        "mac": "MacCtrl+Shift+8"
      }
    }
  },
  "key": "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAu2FOFIYSlNnsFqHpF2AfbFseeW3kTQjN/swVY1iEOgCphfSmW1riR7heWs9zkPM912k+hnVtECOp0B2ppbqZP9PBHHAYdHf/VQ3CSndq561O0M3LeVc/S6OIU03g92TWTs5EncYbgCshNNhJlxkAcxxYXBPGraQt6Y6JxDoSQMW9oYxSC2+1ROSvnjuqD9B+UcIi91h0n4qzgzbmriaGMbaSOBxZrq6Q3PjdIIypNJHk9vjnRoZ1qFmv9M5B8gtQxXCwy1EO6MXsaCmboBh0NB5Wq8en1cIZyhTu8WmTU7HP60wWfNSwhvOQCT650orihJCZWTuyVRCLXhBB+L1kdQIDAQAB",
  "oauth2": {
    "client_id": "763628402500-nnvp04squ9dfpbsvp64egvgkhddlb0ff.apps.googleusercontent.com",
    "scopes": [
      "https://www.googleapis.com/auth/drive.file"
    ]
  }
}
```

**BLOCKED for submission · 19 December 2026 UTC.** ID ajppphdiamdobknpamcheohmdbdbeoal. Version is the only manifest difference from Alpha. No new permissions, scopes, client, key, shortcut or host changes. Suggested Alt+Q, Ctrl+Shift+Y and Ctrl+Shift+8 are subject to Chrome and OS assignment. [Policy and risk decisions](AUDIT.md) · [Listing, permissions and reviewer guide](review/STORE.md) · [Privacy draft](review/PRIVACY.md) · [Owner gates and rollback](OWNER.md).

[Runtime-only ZIP](../official-release/ReDown-0.1.18.37-store.zip) · [Portable source and install guide](../official-release/README.md) · [Receipt](build-receipt.json) · [Checksum](SHA256SUMS). 25,884,249 bytes, 89 members. SHA-256 **bf784fea5e1737a8e6f4cb4d70119430093c232397099846da9c78e57d1384ac**. No separate installation ZIP required. Extract the ZIP or use official-release/extension. Load the folder containing manifest.json in a disposable profile.

## Baseline and implementation

Clean branch start 9f77563725a45cffde323377b093e626253c13db, six ahead of main 30769556837b7f1fd131fff4e248763889f98381, zero behind. Original submission c90515077822401414556aef0f2db59503c7e10c. Only root AGENTS.md tracked, no nested conflicts. Alpha tag object 6e0c1a271058b5ac1aa9f53aad67ef62958855a4 peeled to ancestor 4db427cd6967016029cf5bb42509eefcf5ce7ab8. Recorded runtime 4619de814455c0f83d06ced1e84e277337b0c0a9. No Mini differences at work start. Alpha rebuilt in detached worktree from peeled commit. Source and built manifest matched. ZIP 25,881,282 bytes SHA-256 ed2d8456a61d02361ddf59dedc60a5f1bfefc8562d580a27ac184a9846f675f5 matches recorded hash and size. Separately delivered original unavailable. Historical receipt has null Git provenance. Campaign I/III and IV evidence and owner-reported recovery are historical. No .37 tag found, Store version unverified.

|Order|Commit and purpose|Acceptance|
|---|---|---|
|§4|d9daaa59 keeps the existing Settings title and QA page, groups support controls under hidden by default container, opens same shelf via explicit diagnostics URL checked by worker. Uses existing getAll assignment order and refreshes on focus.|Packaged mock UI passes. Installed focus, OS shortcuts and visual review pending.|
|§5, §7|a47b833c selects existing JSON_V1 on write, journals outstanding Free proofs and increments version. No change to ledger, cloud adapters, recovery dates or licensing.|Regression reproduced before repair. Controlled cases pass. Live conditional writes and sustained installed testing pending.|
|§5, §6|42f52b11c94b446944cede9ba19548e25a5efbca is the clean build commit with eviction and mixed-client tests. 11c9e056 adds activation during submitted write and UI checks and changes campaign-3 generated test navigation to the existing QA page.|No historical assertion discarded. Alpha commerce failed waiting for removed #premium summary. Same payment and assignment assertions pass with corrected navigation.|
|§7|6b3f8fb5 packages portable source, runtime, ZIP and reviewer drafts. Source tree 1331886f53557e84957d81f4fb7f14bdf798bfd7 identical to build commit.|Independent rebuild PASS. Installed qualification BLOCKED.|

The strict codec rejects extra keys. The usage and recovery notice therefore lives in the [privacy and support draft](review/PRIVACY.md). New conditional writes use the numeric ledger, schema version 1 and UTC timestamps. Legacy story decoding and validation are unchanged. A legacy client can write the story again. Repeated fixture migrations preserved pending and confirmed IDs, enrollment and available balances. Existing conflicts and ambiguous records still fail closed. No signed integrity, cross-install atomic creation, reconstruction of lost data or resistance to valid rollback/client tampering is promised.

Reproducer before repair — admit a Free Dropbox screenshot, activate during publish, complete, perform 105 paid outputs, recreate the controller and resume Free. The bounded journal lost the only proof and confirmed IDs were empty. The terminal write now includes a separate outstanding map of reserved IDs and outcomes in the same storage.local call. No file contents or completed history are retained there after acknowledgement. Free replay consumes only matching pending IDs in current or earlier periods. Acknowledgement follows local commit and compares the saved outcome. The map is bounded by unacknowledged work, without an independent numeric cap or age-based eviction. Persistent storage failure remains a recovery risk. Paid and Local outputs do not create or replay these proofs. Already submitted writes can complete after activation. Subsequent provider work is fenced by access checks. No new sync for verified Premium. No server or entitlement changes.

## Reproduction and evidence

Linux, Node v24.22.1, npm 11.9.0, Python 3.12.14, Chromium 155.0.8059.79, playwright-core 1.57.0, fake-indexeddb 6.2.5, PGlite 0.3.14. Run npm ci --ignore-scripts at root and in campaign-3. Fetch donor rdata-and-refining at 9f42ca2d for the historical inspector. The production build requires only Node and Python.

```sh
node redown-mini/build.mjs
python3 redown-mini/package.py
node CAMPAIGN-IV/inspect.mjs redown-mini/dist/unpacked
node CAMPAIGN-IV/browser.mjs
node FULL-APPROVAL-GOAL/ui.mjs redown-mini/dist/unpacked
bash campaign-3/tests.sh
node --test redown-mini/tests/*.mjs campaign-3/*.test.mjs laboratory/agent-native/campaign13/*.test.mjs campaign-1/verify.test.mjs
(cd laboratory/agent-native/campaign13 && python -B -m unittest discover)
npm test
```

|Gate|Alpha → candidate|Result|
|---|---|---|
|Build, package, inspector|Alpha matched historical digest. Two clean candidate builds, identical receipts, member hashes, ZIP bytes and manifest, 11 donor assets verified.|PASS exit 0|
|Combined Node|143 → 146 passed, no skips. Eight Drive repair tests included.|PASS exit 0|
|Root legacy|1,119 → 1,119 passed, no skips. Separate product.|PASS exit 0|
|Commerce|13/14 exit 1 → 14/14 exit 0, no skips. Ephemeral roots and simulated checkout, webhook, inbox service and database.|PASS isolated only|
|Python discovery|Both direct runs 93 cases, 29 failures and 2 errors, exit 1. Historical plan14 and default receipt pin .32. Separate copies of laboratory/agent-native with matching redown-mini/src, root build-receipt.json, locked fake-indexeddb and only plan14.BUILD aligned to each build gave 92/93 each. test_limits line 256 expected RECONCILIATION_REQUIRED for unknown outcome and got None. Resource warnings on subprocess handles.|FAIL exit 1 both. Preserve instrumentation and investigate separately.|
|Overlay and UI|Alpha 185 frames, candidate 191 frames, zero movement. Four viewports, activation centering, additional 312/500/640 widths including CSS zoom 125%, remap, fallback, unassigned and hidden focus checks. Identical candidate and independent UI geometry.|PASS mocked exit 0. Real Chrome zoom, key invocation and installed surfaces BLOCKED.|
|Mail|bash campaign-3/stage.sh and node campaign-3/preview-mail.mjs generated local preview. Deno 2.5.6 check --no-lock --node-modules-dir=none supabase/functions/redown-v2/index.ts in campaign-3 passed with DENO_TLS_CA_STORE=system after default trust failed.|PASS exit 0 local only. No deployment.|
|Standalone|Copied only official-release outside checkout, npm ci --ignore-scripts, npm audit, npm test (37/37), built twice and ran python3 verify.py. Repeated with git archive HEAD:official-release. No parent or Git dependency. Both independent ZIPs matched, diff -qr clean.|PASS exit 0 for portability.|
|Installation|Playwright launched /usr/bin/chromium with fresh persistent profile and --load-extension pointing at master then independent unpacked directory. Navigation to extension shelf failed net::ERR_BLOCKED_BY_CLIENT on both. Managed ExtensionInstallBlocklist contains wildcard.|BLOCKED. No installed screenshots, real-account or provider claims.|

[Counts](evidence/totals.txt) · [Lab](evidence/lab.txt) · [Independent build](evidence/independent.txt) · [Overlay](evidence/overlay.txt) · [UI](evidence/ui.txt) · [Fixture renders only](review/fixtures). No hosted CI result inferred. Workflow files identical to main. Only test.yml runs on general push. Legacy package and release workflows target main/manual, Windows lab targets a different branch. No workflow dispatch, release, merge or submission.
