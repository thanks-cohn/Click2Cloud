# Checkpoint 1 handoff

The candidate adds private Cloudflare R2 playback in History and File Explorer for MP4, WebM, MP3 and compatible M4V. Menu disappearance and Rename received read-only audits. Their production paths and the Basic provider save paths match the starting revision. The live acceptance gates remain open. [Checkpoint assignment](../../requests/CODEX_P0_NATIVE_MENU_STABILITY_AND_MEDIA_PLAYBACK_2026-11-29.md)

## Build and scope

| Item | Identity |
| --- | --- |
| Branch | `codex/redown-11-29-2026-unified-reliability` |
| Starting revision | `a5dbf7d64ff2b4f18fe7eeb5d1139df316105e28` |
| Reconstructed production foundation | `9119f6a22971d6ee234e166d432e6a3841742432` |
| Playback implementation | `2217752bdbc825fc4595283915e031d51064d02f` |
| Packaged playback and audit test revision | `50942028c8e71d2ba957bb8d179757c333ba767f` |
| Owner documentation reconciled | `714fb8f730a560082c437875f65a2ef8b06a14d7` and `afb71e0fdbde44a314c187ab54a411c46b192510` |
| Extension | `0.3.24`, ID `ajppphdiamdobknpamcheohmdbdbeoal` |
| Source digest | `163c6505b385f6e6c9600cb1ccab1e963b11d9696ab88f30a9af997a26f3c16c` |
| Worker digest | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` |
| API and Worker protocol | `3+1.1` and `click2cloud-remote-2` |
| Test environment | Debian Linux, Chromium 155.0.8059.79, Node 24.22.1, local Workerd and R2 |

The handoff commit adds documentation and receipts to the packaged test revision. A rebuild reports the checked-out commit in `build-info.mjs` and the same runtime source and Worker digests. The unchanged Worker digest also matches the starting revision. Production changes are limited to the Shelf wiring, its shared styling, and the saved-media resolver and player. The extension manifest and permissions, onboarding, background, native projection and dispatch, Worker, Rename owners, Basic adapters, and production API registry match the starting revision.

## API ownership and media behavior

| Operation | Existing authority and how playback uses it |
| --- | --- |
| Discover the exact saved result | History reads the durable verified receipt with the Shelf-scoped `inspectRemoteHistory` call and resolves the location with `openRemoteResult`. The existing History locator checks the receipt against the object. The media reader keeps the receipt's strong ETag and size for byte retrieval. |
| Identify a file selected in Explorer | `fileMetadata` asks the Universal File API and the authorized R2 adapter for the exact object. Playback compares the available listing identity with the metadata before reading. |
| Read and verify bytes | `readFileChunk` owns the scoped provider GET with exact key and `If-Match`. The existing `readPreviewBytes` validates contiguous ranges, strong ETag, total size and EOF. The same callable methods support the Shelf, authorized clients and programmatic regression reads. |
| Decode and display | The shared Shelf dialog uses Chromium native audio and video controls with no autoplay. It owns one player session per Shelf. Its object URL is released on close, replacement, navigation or connection change. |
| Download | The existing streaming Download and file-picker path uses the same exact identity, with the selected or resolved target captured before the pick. The browser fixture reopens and hashes the completed output in a controlled picker sink. |
| Audit menu and Rename | The existing registrar, `inspectNativeACK`, `fileAction`, provider adapters and diagnostics remain authoritative. Test-only callbacks, source boundaries and receipts observe their behavior. |

The player reads one bounded range at a time. R2 can respond with a full HTTP 200 body, in which case the existing adapter supplies forward-only read windows. The player hands Chromium a complete verified Blob for seeking across these container formats. Inline playback is capped at 64 MiB and uses no public link, transcode service or extra grant. Download is available when the exact object is identifiable. A closed or superseded Shelf session stops consuming replies. An outstanding extension message may still finish within the existing provider timeouts. [Existing API calls and scripted readback](../../api/API-COMMAND-REFERENCE.md#scripted-saved-media-readback) · [Saved media reader](../../../src/explorer/saved-media.mjs) · [Player](../../../extension/saved-media-player.mjs)

**Basic playback remains blocked.** Google Drive, OneDrive and Dropbox retain a confirmed object ID, destination, filename and size. The save adapters independently verify uploads, but the stored records carry no immutable revision or content digest for comparing later reads. An object ID and size cannot establish that a mutable object still contains the originally saved bytes. Dropbox also lacks `files.content.read` in the current grant. The Onyx image-preview reference reads from the current grant and uses separate consent for Dropbox. It does not supply the missing saved-version proof for this branch. A follow-up would need owner-approved version or digest retention and a narrowly authorized read where absent. Existing Basic saves were exercised in the provider bursts. [Basic durable receipt owner](../../../src/basic/lib/coordinator.js) · [Provider grant definitions](../../../src/basic/lib/auth.js) · [Onyx reference](https://github.com/thanks-cohn/Click2Cloud/tree/e02619b90be065b1406737e1647400e5d5a344b5)

## Native menu audit

The owner reported that the actions disappeared on subsequent native right-clicks after successive saves and returned without deliberate recovery. The contemporaneous 14 reported JPEG saves include five Drive, three OneDrive and six Dropbox. Their diagnostics contain Basic transfer stages and no simultaneous native lifecycle trace. Exact loaded revision in both profiles, context, timing, first divergence and recovery trigger are unknown.

The registrar remains the only Chrome registration owner. Activation/startup, login/disconnect and a click that needs reconciliation feed its existing scheduler. Basic success updates its durable history, notification and badge. That success path does not write the Chrome menu. The current callback tests distinguish a desired generation, registration ACKs and native callback errors from an installed menu appearance. Fault tests exercise lost create ACKs, rejected updates/removals and restart with stale state. They do not establish which mechanism caused the owner incident. [Background lifecycle](../../../extension/background.mjs) · [Registrar](../../../src/chrome/registrar.mjs) · [Lifecycle tests](../../../tests/native-menu-lifecycle.test.mjs)

Baseline and candidate both ran the same five 10-click profiles, with each provider isolated and a mixed Narrow case. The candidate also ran 25 mixed Depth and 50 mixed Simple callbacks. The candidate produced 118 independently verified objects and seven expected source denials across 125 callbacks. Both observed zero extra prompts, zero duplicate publication and stable fixture registration across the supported serial and two-at-a-time phases. The tests close the Shelf, use zero contextual websites, mix image, link and video contexts, inspect held and failed transfers, and restart the browser process with a fixture Chrome menu store. The mixed cases also inspect the independently available Basic rows after Cloudflare disconnect. Basic destinations use their current provider roots. Cloudflare uses root and nested destinations as applicable. The receipts retain synthetic case inputs, hashes and callback/epoch observations. An initial five-start experiment exceeded the existing Basic limit of two active saves and timed out waiting for records for unadmitted clicks. The permanent suite exercises the supported concurrency limit. [Seeded burst receipts](burst-receipts.json)

**Assessment.** The owner disappearance was not reproduced. Confidence is high for the tested fixture behavior and low for any attribution to the owner incident. For a future repair, capture an actual subsequent eligible menu disappearance alongside the current worker epoch, desired generation, callback/ACK state and Chrome error. If one row failed, inspect only that row and its ancestors through the existing reconciliation owner. If ACK is current while the OS menu omits the row, prioritize the installed Chrome trace and context. Premature reconciliation changes can discard healthy rows or interfere with an admitted click.

## Rename audit

The packaged browser fixture opened Explorer on an authorized nested R2 PNG, removed its exact ready Worker plan in the disposable fixture, and reproduced **“This bucket has no ready file connection. Review this bucket in Remotes.”** while the connection reported `CONNECTED`. It observed `WORKER_SETUP_REQUIRED` with zero Worker HTTP requests. The old object retained its version and SHA-256 and no new object was created. The focused API fixture also reproduced this code for a pending plan, protocol mismatch, and incorrect account, bucket or cross-bucket binding.

Ordinary Rename uses the file's actual parent prefix. It reaches the signed files transport and rejects at the local ready-plan check inside `cap()`, before Worker capabilities or `/files`. A scope mismatch, missing signing key, incompatible digest or missing file capability has separate codes. Existing tests cover compatible older Workers, reconnect/restart, a changed unrelated default, collisions, lost acknowledgements and incorrect receipts. The owner screenshot alone cannot establish why its local plan was rejected. It does not establish the previously repaired bucket-wide versus prefix-scoped defect. Confidence is high in the reproduced boundary and unknown for the exact owner plan state. A future repair should correlate the exact rejected plan and approval record first, then reuse the current scoped readiness and recovery path only for that confirmed cause. Automatically preparing a new Worker could use the wrong binding or exceed the existing approval. [Files transport](../../../src/cloudflare/transport.mjs) · [Rename fixture](../../../tests/rename-regression.test.mjs) · [Packaged browser receipt](playback-and-rename.json)

## Verification

| Evidence layer | Outcome |
| --- | --- |
| Full repository and focused | Starting revision 797/797. Candidate 804/804 full and 712/712 focused. The combined media, Rename and native lifecycle run passed 19/19. Right2Cloud passed 49/49. |
| Build and API reference | Packaged successfully with the identity above. The validator checked 78 existing methods and three shortcut commands. |
| Packaged browser, production background, real browser IndexedDB, Workerd and R2 fixtures | 14/14 fresh and recovery onboarding scenarios. The three playback modes delivered four verified playable files each. All 12 matched independent size and SHA-256 and decoded in both History and Explorer. Video produced presented frames, elapsed playback, pause and seek. MP3 produced an advancing player and a nonzero decoded Web Audio signal. H.264 fullscreen succeeded where exercised. |
| Playback controls and failures | Verified full HTTP 200 fallback, incomplete 206 rejection, replaced object rejection, corrupt media, deferred WAV, permission denial, provider 503, Chromium offline mode, session expiry, image and text previews, repeated open/close, revoked object URLs, and simultaneous ordinary save. Download used a fixture file-picker sink and the output was reopened and hashed. |
| Comparative save replay | Existing replay exercised 12 standard positive saves and three controls at each of `9119f6a`, `a5dbf7d`, `f276e19` and the candidate working tree. All complete files reopened with matching SHA-256. The incomplete HTTP 206 control published a partial object only at `f276e19`. |
| Installed Chrome and physical Windows interaction | **NOT TESTED.** Managed Chromium rejected unpacked extension loading in the installed Rename and product harnesses. The native X11 harness also lacked a display. Fixture callbacks and actual browser decoding are separate evidence. |
| Live provider acceptance | **NOT TESTED.** No live cloud writes. Basic exact-version playback, the owner's specific MP4, the owner Rename/menu incidents, and the established-account 116-target campaign remain open. The 116-target/148-object historical observation is separate inventory evidence. |

The broad product browser suite did not pass. At the starting revision it observed onboarding bucket/Worker fixture calls that its quiet-login assertion disallowed. On the candidate one run reached the later saved-tree-after-disconnect check and timed out. The broad image-gallery run passed nine checks on each revision and failed the same Immersive listener-count assertion on both. The dedicated onboarding and media fixtures retain their own evidence scope. [Suite outcomes](suite-results.json) · [Onboarding receipts](onboarding-receipts.json) · [Playback and Rename receipts](playback-and-rename.json)

### Python Laboratory

Both original pinned checkouts were rerun on Linux with seed `271127` and the original oracle. Each finished 100/100 in structured output, with 91 verified saves, nine correct denials, a 34/34/32 Simple/Narrow/Depth split and Cases 52, 65 and 83 passing. The original `6d37b52` reproduced Case 65's false console failure and eight listener warnings. Corrected `74a7e75` produced 100 matching console verdicts and zero listener warnings. The separately reported owner Windows result and hosted Windows results retain the scopes recorded at their pins.

The candidate cannot run the paired 100-case oracle directly. It lacks `scripts/verify-python-lab.mjs` and the pinned native-message bridge and upload service. The harness also imports readiness helpers absent from the candidate's callable source exports. Running the pinned Python entry against this checkout returned `RIGHT_CLICK_FIXTURE_REPOSITORY_REQUIRED`. Keep the original oracle and its scenarios intact. The existing reconstruction replay and the new bounded cases in its companion Chromium/Workerd fixture exercise the relevant production interfaces without transplanting the later readiness architecture or inventing a new production API. [Pinned commands and historical scopes](../python-lab-reference/README.md) · [Reference and replay receipts](reference-receipts.json)

## Repeatable tests

Build with `npm ci --ignore-scripts --no-audit --no-fund` and `npm run build:extension`. For the fast test and the packaged media and Rename experiments, run from the repository root. Set `C2C_CHROME_EXECUTABLE` if Chromium is installed outside `/usr/bin/chromium`.

```sh
node --test tests/saved-media.test.mjs tests/rename-regression.test.mjs tests/native-menu-lifecycle.test.mjs

C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGED=1 \
C2C_RECONSTRUCTION_CASES=playback-simple,playback-nested,playback-depth,rename-audit \
C2C_BOOT_EVIDENCE=/tmp/redown-media-audit \
node scripts/test-boot-login-browser.mjs

C2C_BOOT_WORKFLOW=1 C2C_BOOT_PACKAGED=1 C2C_BURST_SEED=271127 C2C_BURST_COUNT=10 \
C2C_RECONSTRUCTION_CASES=burst-google,burst-onedrive,burst-dropbox,burst-cloudflare,burst-mixed-nested \
C2C_BOOT_EVIDENCE=/tmp/redown-burst-10 \
node scripts/test-boot-login-browser.mjs
```

For extended/replay runs, use `C2C_BURST_COUNT=25` with `burst-mixed-depth`, or `C2C_BURST_COUNT=50` with `burst-mixed-simple`, and give each run its own evidence directory. Use the same seed, count, scenario name and packaged revision to replay a burst. For a paired baseline run, `C2C_BOOT_PACKAGE_ROOT` can point the same test script at another checkout's built package. Omit `C2C_RECONSTRUCTION_CASES` for the original 14 onboarding cases. Existing transfer replay and full gates remain separately callable.

```sh
node scripts/replay-reconstruction-media.mjs
node scripts/replay-reconstruction-media.mjs 9119f6a a5dbf7d f276e19
npm test
npm run test:focused
node --test right2cloud-module/tests/*.test.mjs
npm run check:api-docs
```

## Windows installation and owner checks

Use a new disposable directory and a Chrome profile approved for unpacked extensions. From the Click2Cloud clone in Windows CMD, stop on a failed command.

```cmd
git fetch origin codex/redown-11-29-2026-unified-reliability
git worktree add --detach "%TEMP%\redown-unified-qa" FETCH_HEAD
cd /d "%TEMP%\redown-unified-qa"
git rev-parse HEAD
npm ci --ignore-scripts --no-audit --no-fund
npm run build:extension
type dist\click2cloud\src\build-info.mjs
```

Open `chrome://extensions` in the test profile and choose **Load unpacked** for `%TEMP%\redown-unified-qa\dist\click2cloud`. In a test profile already pointing to that directory, rebuild and use **Reload**. Record the loaded path, ID, version and source digest. Establish the exact loaded build in each affected profile before comparing behavior.

1. **Native menu.** In an authorized test profile with zero enabled contextual sites, close the Shelf and run 10 saves for each provider separately, then 25 or 50 interleaved with at most two Basic jobs in flight. Alternate eligible HTTPS image, link and video contexts. Include a prepared Cloudflare root in Simple and nested locations in Narrow and Depth. After each save, open a new eligible native menu. Record losses and recovery before changing configuration, reopening the Shelf or refreshing. Repeat after browser restart and a supported service-worker stop/wake. Compare exact file keys and independent bytes. Capture Chrome build, safe labels, timestamps, ACK/generation and any callback issue code for a disappearance.
2. **Rename.** In an authorized disposable nested folder, use Explorer → Rename → Save on a PNG. Record the exact message, scoped Worker state and issue code using the existing diagnostics. Reopen the old and proposed new keys independently before repeating an uncertain result. Compare with a prepared control location, after restart and with the unrelated right-click default changed. Use disposable objects for all writes.
3. **Playback.** Serve the synthetic [media fixtures](../../../tests/fixtures/saved-media/README.md) from an approved HTTPS source. Copy `pattern.mp4` as `pattern.m4v` for the compatible case. Save to an authorized private test bucket in each mode. From History and Explorer, confirm initial pause, decoded frames or audible MP3, play/pause, seek, volume and fullscreen where supported. Download each saved object, independently reopen it, and compare its size and `certutil -hashfile FILE SHA256` with the [manifest](../../../tests/fixtures/saved-media/manifest.json). Keep the original failed MP4 as a separate test with its own source response and readback.
4. **Virgin profile.** Use only an authorized test account and disposable destination within the agreed budget. Confirm the initial `redown` default, then exercise X, Skip and Start Saving in independent fresh profiles where applicable. Verify the first native save before and after restart and record the exact destination and hash. Keep private URLs, account identities, source data and diagnostic archives outside Git.

For the packaged browser fixture on Windows, set `C2C_CHROME_EXECUTABLE` to the Chrome executable, use CMD `set "NAME=value"` for the same fixture variables, and run `node scripts\test-boot-login-browser.mjs`. The resulting JSON is automated fixture evidence even when the executable is Google Chrome on Windows.
