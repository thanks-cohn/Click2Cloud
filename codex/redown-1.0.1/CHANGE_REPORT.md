# ReDown 1.0.1 engineering qualification

This candidate is for owner testing. Branch `1.0.1` started clean at `7de342e03a85cfb13780e2685999cc20903b517a`. The prior qualification is `4408b3caab1f19a7cb7d3f1712ff0140a0aa5e3b`, and its packaged runtime is `fea0bc7e3821b66cfcf197bd90853d422213f94c`. The pinned runtime and rebuilt starting tree both reported public `1.0.0` and Chrome `3.35.1`. The source history on this branch, matching remote tags and the repository’s GitHub release list showed no collision.

| Build field | Value |
| --- | --- |
| Tested runtime revision | `a0f4f26d9882e67c217521df2f076d78a03dc4a9` |
| Package | `ReDown-1.0.1-Chrome-3.35.2.zip` |
| ZIP SHA-256 | `06f5c7e76d629092bbac86e456b572b318e03455663470817b8bd7ce7b7b9bdb` |
| Public version / Chrome update counter | `1.0.1` / `3.35.2` |
| Release stage | `Alpha 1` |
| Extension ID | `ajppphdiamdobknpamcheohmdbdbeoal` |
| Source digest | `c56242d01007ff8c5ba7edf1ae2614d92faad4a37385c175bc18d14579fecc9d` |
| Worker digest | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` |

Google Drive readback verified the private ZIP’s size and SHA-256 against the local archive. The full evidence archive is in `work/redown-1.0.1/ReDown-1.0.1-qualification-evidence.zip` in the Cloud workspace. [Candidate ZIP](https://drive.google.com/file/d/1uzBEPIW1Qqt7l35Ns240K25gEZM12pdN/view?usp=drivesdk)

The checkout builds with `npm ci && npm run build:extension` under Node 22 or newer. The extension root is `dist/click2cloud`. The ZIP contains a loadable extension directory with `manifest.json` at its root. Build metadata is inside `src/build-info.mjs` in the ZIP. Chrome permissions, host permissions, the OAuth identity, shortcut bindings and Worker build digest match the baseline. No release or stable tag was created.

## Checkpoints

| Runtime commit | Scope | Gate |
| --- | --- | --- |
| `770e3f24` | Remotes action dock, four default top tabs and Queue DOM order | Header matrix, Onyx package fixture, focused queue, navigation and readiness controls |
| `6fcb4009` | Preserved Cloudy sources, staged loading, Worker projection, reveal, Settings preview and speed | Canvas and browser lifecycle, preference defaults, actual setup/read regressions and archive |
| `51b6df2a` | Storage Full from structured provider or Local evidence | Dropbox 409 discrimination, provider mappings, Local Chrome interruption and existing Success artwork |
| `a283384c` | Exact-file Basic History downloads, GO TO parity and original image-card action animation | Three provider adapters, staged byte comparison, cancellation, tamper and account mismatch, browser action handlers |
| `a0f4f26d` | Media visibility, neon audio seek, mixed ordering, versioning and final package | Packaged browser media and settings checks, full regression, API reference and build integrity |

Each checkpoint built independently on `1.0.1`. The checkpoint archive hashes, focused commands, machine-readable results and changed-file inventory are in [qualification.json](qualification.json).

## Implementation and scope

- Remotes uses the existing logout action on each connected card. Onyx reserves the Logout, Refresh and Browse footprint and keeps Browse’s original outline, expansion and refresh delay. Logout lettering reveals below its stationary glyph on direct hover or focus and is icon-only through 345 px. Cloudflare retains its separate connection controls and the setup authorization disclosure. Queue DOM and keyboard order match the left Clear All and right Cancel All arrangement.
- Navigation uses the existing preference record. Unset and old default-equivalent Alpha records select Files, Providers, Queue and History. Screenshots, Downloads and Settings live in More until explicitly moved. Queue yields at the narrowest tested width to retain History. Distinguishable saved navigation layouts remain selectable.
- Gallery and History keep separate loader selections and existing local media assets. Onyx defaults to Borderless Monochrome when unset and offers LCD Gray, LCD Green and Black Console. Basic and Cloudflare image disclosure preferences remain separate. The production copies use the vendored art, palettes and stepped choreography. A single presentation scheduler controls canvas stages and frames, while Black Console uses the source CSS motion. Constructed shadow stylesheets let the scene render under the restrictive browser fixture policy. Preview reads, decoding, zoom, navigation and download remain independent of visual work.
- Simplified Cloudy starts the mascot, propeller and dots around 150 ms. Full Cloudy adds the still landscape at 350 ms and full motion at 600 ms. The toggle defaults off. The preparation exception displays immediate full Monochrome in the small floating surface during actual authorized setup. It is a read-only projection of the live operation and yields to live notification or Shelf error feedback. The background retains existing wait, failure and readiness behavior. The Settings replay uses a bundled sample and the same presentation code. Fade lasts 320 ms and Retro Battle Reveal lasts 400 ms at 1×. The range runs from 0.25× to 2× in 0.05× steps with speed per animated style. Reduced motion and Instant reveal immediately.
- Storage Full uses the original dark-room, neon-blue scene. Google `storageQuotaExceeded`, Dropbox `path/insufficient_space`, Graph 507 with its storage reason, and Chrome’s Local `FILE_NO_SPACE` qualify. A provider-authenticated Cloudflare result can raise the notice when it carries an explicit storage code. The existing R2 Worker may return generic write uncertainty after a storage exception, and such a record stays uncertain with its regular verification guidance. Cloudflare’s published R2 error list does not establish that a generic write failure or rate limit represents exhausted storage. The implementation leaves the existing Worker code deployed by the package unchanged. [Cloudflare R2 error codes](https://developers.cloudflare.com/r2/api/error-codes/)
- History retrieves Google Drive, OneDrive and Dropbox through their existing authenticated content endpoints. Eligibility requires a confirmed object identity and durable proof of the saved bytes. Located Basic saves carry a retained original SHA-256, and verified screenshot outputs carry independently retained checksums. Legacy or unlocated records that lack this proof show GO TO through the same `providers.goTo` operation as Remotes. Current-account, drive or namespace authorization is checked before reading and during transfer. Dropbox checks object ID and the saved revision where available, and offers the existing read-scope reconnect flow on an explicit action. The stream is hashed into a disk-backed staging file. The file is offered to Chrome after verification and completion is checked. Cloudflare retains its exact-object GO TO and its existing delivery path.
- Eligible Basic image or screenshot disclosures wire the original Media Singularity with real Download and GO TO buttons. Additional actions, control wrapping, disabled actions and reduced motion fall back through the original eligibility logic. MP3 playback for the three Basic providers uses the same verified file retrieval under the existing media size limit. Cloudflare retains video and audio playback, adds mixed Explorer navigation and a stable 16:9 video surface, and stops, aborts and releases obsolete media as the active viewport changes. Immersive audio uses actual playback time for its neon fill and seek. Active downloads have their own lifecycle.

## Visual source and measurement

The vendored V1–V4 snapshots, approval guides and prior qualification reports retain the exact starting-commit bytes. The production source map, digests and adaptations are in the JSON. The approved Success, Welcome and Local artwork inventory passed all nine SHA-256 assertions in source and package. Storage Full’s scene retains its artwork, timing and typography. Media Singularity’s implementation is byte-identical. [Visual reference guide](visual-reference/README.md)

| Scene | Canvas fills | RAF callbacks | Renderer task ms | Renderer script ms |
| --- | ---: | ---: | ---: | ---: |
| v2-archive | 5690 | 60 | 30 | 9 |
| v3-archive | 2034 | 0 | 14 | 5 |
| v4-simple | 1088 | 0 | 8 | 2 |
| v4-full | 1630 | 0 | 8 | 2 |
| math | 0 | 60 | 102 | 10 |

The measurements are from isolated Chromium renderer-task counters and canvas instrumentation. They compare the same nominal one-second interval on the Cloud Linux runner. They do not measure Windows battery use, decoder memory, GPU work or field crash rates.

## Evidence and remaining acceptance

The baseline passed 980 of 982 repository checks. The candidate passed 987 of 989, with the same two historical failures and no new failures. The exact final targeted run passed 68 checks. The general focused suite passed 798 of 800 with the same two historical failures. The API reference check covered 81 methods and three shortcuts, and the package archive and protected artwork checks passed.

Packaged browser evidence covers 14 header cases, 17 Onyx workflow gates, all four Cloudy appearances in both surfaces and both detail modes, and decoded image transitions. Chrome/provider fixtures confirmed the original Remotes GO TO route, Basic staged downloads, WAV/WebM and MP3 playback, active-viewport cleanup, and mixed Explorer navigation from WebM through MP4, image and WAV.

The two historical source-evidence assertions remain open. The same starting and candidate checks fail for the reliability invariant inventory and the right-click workings source inventory. Both original assertions and the earlier Alpha reports are intact. The older broad product/aesthetic browser scripts stop at their previously recorded bootstrap assertions. The packaged Onyx, focused Settings and notice fixtures ran separately and identify the Chromium version and fixture dependencies.

The browser receipts use packaged HTML, CSS and modules, isolated storage and controlled provider/Chrome responses. The managed Chromium policy denied the dedicated unpacked Shelf gate. The headed installed Screenshot Manifest runner also requires a display on the Cloud runner. The results establish fixture behavior, including real media decoding and byte comparison, with physical Chrome/Windows and live provider outcomes reserved for owner acceptance.

### Owner Windows acceptance

1. Copy the ZIP into a disposable Windows test folder and confirm the expected SHA-256. Extract it into a new directory.

   ```cmd
   certutil -hashfile ReDown-1.0.1-Chrome-3.35.2.zip SHA256
   powershell -NoProfile -Command "Expand-Archive -LiteralPath '.\ReDown-1.0.1-Chrome-3.35.2.zip' -DestinationPath '.\ReDown-1.0.1'"
   ```

2. Open `chrome://extensions` in a new test Chrome profile, enable Developer mode and use **Load unpacked** on the directory containing `manifest.json`. Confirm the ID above and verify `1.0.1` in Settings. Run a separate update test by loading the pinned Alpha 1 into a disposable profile, setting explicit preferences, assigning destinations, then reloading the unpacked extension from the candidate files with the same extension ID and profile. Check the existing settings, menu assignments, approvals and History entries.
3. Verify real right-click saves for Local, Google Drive, OneDrive, Dropbox and Cloudflare, including the first Cloudflare save after closing the Shelf without dismissing Welcome. Check genuine Worker progress on a supported active webpage and in the Shelf, waiting-status behavior, failure/ready states and Success, Welcome and Storage Full artwork. Test an unsupported page and use an authorized storage-full test account or safe Local fixture if available.
4. Test both screenshot shortcuts and Screenshot Manifest export, validation and confirmed import. Verify each provider with its own test account and retain observable receipts for actual saves and downloaded bytes. Try a changed, missing or revoked object, cancel a large download, and verify that dismissing playback leaves an independent download running.
5. In narrow and wide Shelf widths, check Logout/Refresh/Browse, keyboard and touch navigation, older customized tabs and queue actions. Compare the four loader appearances, both detail modes and both reveal styles, including reduced motion. Navigate video to video to image to audio, scroll active media out of view, close and return. Confirm audio stops and only starts again from an explicit play action.

Physical Windows acceptance and any release decision remain with the owner.
