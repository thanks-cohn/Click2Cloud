# ReDown 0.3.32.8 · Part A handoff

**Part A is partial.** The packages below are installable and the latest package passed the full repository suite. Use the verified production contracts below for dependent work. The [capability ledger](PART_A_CAPABILITIES.json) records which gates remain open. Part B begins at the exact runtime below after reviewing those gates.

## Installable checkpoints

| Package | Exact runtime | SHA-256 |
| --- | --- | --- |
| [A-functional](artifacts/REDOWN-0.3.32.8-A-functional-48c9053-unpacked.zip) | `48c90530f0429c90a121c8ead101bceed52aa860` | `a7f36308a3da764260bf40d564ade42835736394f6f5e868c9ca8220261297c3` |
| [A-core](artifacts/REDOWN-0.3.32.8-A-core-b1cb633-unpacked.zip) | `b1cb6332c131fffe1d97f08264dd26f0292a7a4d` | `5c0394d1962426975e73c2673806007164119696e0822aaf9d93627b7a1c8721` |
| [0.3.32.7 baseline](../../docs/evidence/cloudflare-ready-to-go-2026-11-30/REDOWN-0.3.32.7-b7d4765-unpacked.zip) | `b7d47657b22ce29fd0425d17ce403d9e69717903` | [Baseline checksums](../../docs/evidence/cloudflare-ready-to-go-2026-11-30/EVIDENCE_MANIFEST.json) |

Each archive contains a root `manifest.json` and the exact build identity in `src/build-info.mjs`. The extension ID is `ajppphdiamdobknpamcheohmdbdbeoal`. Install into a fresh Chrome test profile so the established owner profile stays available for separate upgrade testing.

Paste this one line into Windows CMD to download, verify and extract A-functional.

```cmd
curl.exe -fL "https://raw.githubusercontent.com/thanks-cohn/Click2Cloud/refs/heads/codex/2026-11-30-silent-auth-recovery/codex/2026-11-30-silent-auth-recovery/artifacts/REDOWN-0.3.32.8-A-functional-48c9053-unpacked.zip" -o "%TEMP%\REDOWN-A-functional-48c9053.zip" && powershell.exe -NoProfile -Command "$p=Join-Path $env:TEMP 'REDOWN-A-functional-48c9053.zip';if((Get-FileHash -Algorithm SHA256 $p).Hash -ne 'a7f36308a3da764260bf40d564ade42835736394f6f5e868c9ca8220261297c3'){exit 1};Expand-Archive -Path $p -DestinationPath (Join-Path $env:LOCALAPPDATA 'ReDown-A-functional-48c9053') -Force"
```

Paste this one line into Windows CMD for the A-core fallback.

```cmd
curl.exe -fL "https://raw.githubusercontent.com/thanks-cohn/Click2Cloud/refs/heads/codex/2026-11-30-silent-auth-recovery/codex/2026-11-30-silent-auth-recovery/artifacts/REDOWN-0.3.32.8-A-core-b1cb633-unpacked.zip" -o "%TEMP%\REDOWN-A-core-b1cb633.zip" && powershell.exe -NoProfile -Command "$p=Join-Path $env:TEMP 'REDOWN-A-core-b1cb633.zip';if((Get-FileHash -Algorithm SHA256 $p).Hash -ne '5c0394d1962426975e73c2673806007164119696e0822aaf9d93627b7a1c8721'){exit 1};Expand-Archive -Path $p -DestinationPath (Join-Path $env:LOCALAPPDATA 'ReDown-A-core-b1cb633') -Force"
```

Start a disposable Chrome profile with `start "" chrome.exe --user-data-dir="%LOCALAPPDATA%\ReDown-Part-A-TestProfile" chrome://extensions/`. Enable Developer mode, choose **Load unpacked**, and select the extracted folder for the desired checkpoint. Use a separately authorized QA account for live saves.

## What the authorization repair establishes

The baseline coordinator ended a native save after `AUTH_CHANGED` or `AUTH_NETWORK` before it could continue. Deterministic tests reproduced both failure classes at the production seam. Dropbox can report `AUTH_NETWORK` from the browser callback or an interrupted OAuth HTTP request. The original Windows incident's exact route remains unverified. The baseline background could also open a second full-page Shelf when Chrome denied side-panel attention.

`createCoordinator` owns the retry policy. Trusted construction accepts `maxAuthRecoveryAttempts` as an integer from 0 through 10, defaults to 3, and throws `RangeError` for invalid options. Zero allows the initial check only. An existing intent retains the original budget and ten-minute session expiry. Checks begin immediately after the observed transition, then use 500 ms and 1 s delay. Additional configured checks use 1 s. Each reservation is written before the check. The original account/root and intent ID remain bound. A late explicit login advances the authorization epoch, so the save joins recovery without opening another OAuth window. Definitive denial, account mismatch, cancellation, expiry and uncertain publication stop automatic replay. Chrome shutdown clears the session source. [Auth owner](../../src/basic/lib/auth.js) · [Coordinator](../../src/basic/lib/coordinator.js) · [Session intents](../../src/basic/lib/intent.js) · [Regression cases](../../tests/basic-silent-recovery.test.mjs)

## Part B field-to-contract map

The Screenshot channel accepts the exact trusted `extension/app.html` sender. Use `chrome.runtime.sendMessage({channel:'screenshot',method,params})` and check `state` before using `data`. The Engine channel accepts the same Shelf and separately authorized local agents through the existing gateway. Use `{channel:'engine',version:'3+1.1',method,params}`. Host-approved agents must cover prior and incoming affected account IDs. [Engine reference](../../docs/api/API-COMMAND-REFERENCE.md)

| Part B dependency | Existing production operation and contract |
| --- | --- |
| Read, edit, disable, delete | Screenshot `read` returns schema/revision/dedup/rules. `save` accepts `{ruleId?,expectedRevision?,name,websites,destinations,shortcut?,active?}`; supply the prior rule revision on edits. `toggle` accepts `{ruleId,expectedRevision?,active}`, `delete` accepts `{ruleId,expectedRevision?}`. Cancel discards the local editor draft before issuing a write. `dedup` accepts `{enabled}`. [Rules owner](../../src/screenshot/rules.mjs) |
| Website and Chrome command | `websites` is an array of `{kind:'all'}`, `{kind:'host',value}`, `{kind:'domain',value}` or retained `{kind:'url',value}`. Host is exact; domain includes its subdomains. Matching rules are additive. Omitted command preserves legacy matching on both registered commands. Screenshot `eligible-chords` returns actual Chrome assignments with `available`, `source:'chrome'` and `additive:true`. [Screenshot host](../../extension/screenshot-background.mjs) |
| Basic provider and two destinations | Screenshot `basic-destinations` returns `{provider,label,accounts,reason,modes}`. Each confirmed account is `{accountId,rootId?}`. Pass `{provider,accountId,rootId?,mode:'redown'\|'direct'}`. Google uses its account without a root key. Dropbox and OneDrive require their exact root. Mode labels are **ReDown folder** and the provider name. Existing root transfer owns direct and the immediate same-account fallback. [Basic host](../../src/basic/host.mjs) · [Adapters](../../src/basic/providers/index.js) |
| Cloudflare R2 | Use Engine `listAccounts`, `listAuthorizedBuckets({accountId})`, and `listFolders({source})`. Preserve target fields `{provider:'cloudflare',connectionId,accountId,bucketName,prefix}`. [Engine owner](../../src/api/service.mjs) |
| Existing local shortcuts | Engine `listCommands`, `getShortcutBindings`, `setShortcutBinding({commandId,chord})`, `resetShortcutBindings`. The store resolves collisions in the effective context and migrates old overrides one at a time. The current configurable local actions are Explorer actions. Unsupported desires stay dormant. Browser-managed keys are displayed from actual Chrome registration. [Shortcut owner](../../src/api/shortcuts.mjs) |
| Capture, outputs, retry | Chrome `onCommand` invokes `createScreenshotCapture.start` on the delivered tab. The plan freezes routes and dedup claims, captures one PNG, isolates each provider, and verifies each written output. Screenshot `retry({operationId})` uses only cached original bytes for unresolved eligible outputs. `reconcile` inspects published outcomes without re-capturing. [Planner](../../src/screenshot/rules.mjs) · [Capture](../../src/screenshot/capture.mjs) · [Cache](../../src/screenshot/retry-cache.mjs) |
| History and preview | Screenshot `history-output({operationId,outputId})` returns the exact bound target and provider receipt. For Basic, `history-preview` also takes `requestId` and uses the existing Basic preview reader. Dropbox read consent remains explicitly user-initiated. `history-go-to` uses the existing Basic provider website action. R2 reads stat and object bytes through its own path. [Screenshot host](../../extension/screenshot-background.mjs) |
| Basic RAW diagnostics | `{channel:'redown-basic-v1',api:1,op:'diagnostics.exportZip',input:{}}` uses the existing export and consent. `events.jsonl` and `raw.json` share one retained transaction snapshot. The 16 MiB cap applies to the complete ZIP. Summary counts each retained operation once and reports availability, retention and clear gaps. RAW data is private. [Exporter](../../src/basic/lib/zip.js) |

## Manifest schema and replay

Use the [Screenshot example](screenshot-manifest.example.json), [Complete Shortcuts example](shortcuts-manifest.example.json), and [version 1 JSON Schema](configuration-manifest.schema.json). The examples contain synthetic accounts and should be used with the replay fixtures. Both files contain the identical screenshot section. The complete kind also carries local and requested/effective browser assignments. Runtime parsing enforces 2 MiB UTF-8, 4096 aggregate rules/scopes/destinations/bindings, depth, unique stable IDs and strict account references. [Schema owner](../../src/manifest/schema.mjs)

| Method | Input and result |
| --- | --- |
| `validateConfigurationManifest` | `{json}` → `{kind,valid,ruleCount}`. Schema validation does not stage a draft. |
| `exportConfigurationManifest` | `{kind}` → `{manifest}`. Use this for readback. Kinds are `redown.screenshot-manifest` and `redown.shortcuts-manifest`. |
| `previewConfigurationManifest` | `{json,policy?:'merge'\|'replace',mapping?:[{provider,fromAccountId,fromRootId?,accountId,rootId?}]}` → `{draftId,previewToken,revisions,rules,results,registration,missing,creationPlan,decisionRequired,changes}`. Preview writes only the private draft. |
| `applyConfigurationManifest` | `{draftId,previewToken,decision?:'yes'\|'no',replaceConfirmed?}` → `{applied,changed,creations,routes,registration,revisions,replayed?}`. Default merge is by stable ID. Replace requires explicit confirmation. The complete apply writes both Chrome-local configuration keys together. |
| `discardConfigurationManifest` | `{draftId}` → `{discarded:true}`. Discard invalidates the draft and its token. |

When `decisionRequired` is true, present once **Destinations don't exist. Recreate them?** Show the exact `creationPlan` and its provider effects. Yes can create the reviewed missing bucket and prepare a private Worker/Durable Object and small readiness probe where applicable. Cloudflare may charge for those operations. No creates nothing and retains absent routes inactive while valid routes apply. Existing authorized virtual prefixes use direct R2. An unknown/denied destination has no create action. The stored preview/plan and existing Cloudflare setup receipts fence a retry after local commit failure. [Manifest owner](../../src/manifest/service.mjs) · [Cloudflare location owner](../../src/cloudflare/manifest-locations.mjs)

From the repository root in Windows CMD, with Node 22+ dependencies installed and Python 3 available, replay either example against the existing trusted Engine owner and isolated provider fixtures.

```cmd
set "PYTHONPATH=11.25.2026\live-python-lab\python" && py -3 -m redown_live_lab configuration-manifest-replay --kind screenshot --decision no
set "PYTHONPATH=11.25.2026\live-python-lab\python" && py -3 -m redown_live_lab configuration-manifest-replay --kind screenshot --decision yes
set "PYTHONPATH=11.25.2026\live-python-lab\python" && py -3 -m redown_live_lab configuration-manifest-replay --kind complete --decision no
set "PYTHONPATH=11.25.2026\live-python-lab\python" && py -3 -m redown_live_lab configuration-manifest-replay --kind complete --decision yes
```

The replay validates, previews, applies and exports. No leaves one R2 route inactive and performs zero creates. Yes prepares one reviewed fixture target. Both cases publish zero files. The native-messaging Laboratory's live R2 file-transfer grant remains distinct from configuration authority. [Actual replay receipts](evidence/manifest-decisions.json)

## Replay and acceptance

- `npm test` returned **937/937** at A-functional and **909/909** at the delivery baseline. A-core ran **926/927** with one stale source-map audit. The final source map and reliability inventory tests pass. `npm run check:api-docs` verified 83 methods. [Counts](evidence/regression-counts.json)
- `node --test tests/basic-silent-recovery.test.mjs tests/basic-core.test.mjs tests/screenshot.test.mjs tests/configuration-manifest.test.mjs tests/portable-menu-manifest.test.mjs tests/menu-manifest-workerd.test.mjs` replays deterministic authorization, capture, retention, manifest and unchanged menu portability controls.
- `npm run build:extension`, then `node scripts/test-part-a-screenshot-browser.mjs` with headed Chrome for Testing, X11 and Python Xlib verifies native command input and trusted APIs in a disposable installed profile. Set `C2C_CHROME_EXECUTABLE` to Chrome for Testing. Evidence includes a disconnected R2 account, a connected R2 PUT outage, all four providers, both Basic modes, late fallback convergence, original PNG identity, provider-specific History preview and failed-output-only OneDrive retry. [Installed Linux evidence](evidence/installed-screenshot-matrix.json)
- `C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGED=1 C2C_BURST_COUNT=10 C2C_RECONSTRUCTION_CASES=burst-google,burst-onedrive,burst-dropbox node scripts/test-boot-login-browser.mjs` exercises seed 271127 with 27 byte-verified saves, three expected source denials, restart and zero additional prompts. [Seed evidence](evidence/basic-seed-271127.json)
- A-core passed an installed Linux virgin Cloudflare case with native right-click and Shelf destroyed during initialization. Local Workerd verified media transfer and denied incomplete bodies in its applicable cases. The expanded playback runner passed all fourteen examples in History and Explorer after its version check was corrected to await the existing background initialization receipt on 0.3.32.8. [Virgin receipt](evidence/a-core-native-virgin.json) · [Media transport](evidence/a-core-media-transport.json) · [Playback regression](evidence/media-playback-regression.json)

Keep physical Windows native and authorized live-provider acceptance open. The deterministic tests demonstrate how the coordinator handles the authorization failures. An owner Windows test with one initial native Save and actual Dropbox authorization is still required to identify the original incident path and confirm live Google Drive and OneDrive controls. For periodic diagnostics, run an authorized small save for each provider, verify History and provider presence, then export **Other Cloud Provider Diagnostics** from Settings, review privately, and compare terminal outcome and elapsed stages for the original operation. Cloudflare create/readback from both installed manifest kinds, Windows native configuration replay, and the customer-facing editor remain separate gates.

See the [contextual capture follow-up](CONTEXTUAL_CAPTURE.md) for the Chrome investigation and configuration path.
