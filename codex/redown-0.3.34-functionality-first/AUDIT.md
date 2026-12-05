# ReDown 3.34.1 qualification audit

**Legacy candidate with installed Linux fixture qualification.** Physical Windows and live provider acceptance remain open.

| Build identity | Value |
| --- | --- |
| Runtime commit | `f8e0e6cbdabd4962eaa53645662dd7844fe34df9` |
| Extension ID | `ajppphdiamdobknpamcheohmdbdbeoal` |
| Installed version and display version | `3.34.1` |
| Runtime source SHA-256 | `13204ecce7bac251dc665214e018174ee17b5dcc9ecda4e6abbd73cc19286c7c` |
| Worker SHA-256, base64url | `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI` |
| Package SHA-256 | `cbfce4ff37bcf036735000b49acf226a559acb6a829f92c813aacdbbadc4b492` |
| Package | 811,579 bytes, 244 files. [Unpacked extension ZIP](package/redown-3.34.1-f8e0e6c.zip) · [SHA-256 file](package/redown-3.34.1-f8e0e6c.zip.sha256) |

## Windows CMD installation

With Git and Node.js 22+ installed, run in a parent folder where `Click2Cloud-3.34.1` is available as a new directory.

```cmd
git clone --single-branch --branch "codex/redown-0.3.34-functionality-first" https://github.com/thanks-cohn/Click2Cloud.git Click2Cloud-3.34.1 && cd Click2Cloud-3.34.1 && git checkout --detach f8e0e6cbdabd4962eaa53645662dd7844fe34df9 && npm ci && npm run build:extension
```

In `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Use `Click2Cloud-3.34.1\dist\click2cloud`. If using the ZIP, choose the extracted directory that directly contains `manifest.json`.

For an in-place upgrade, retain the profile and extension identity. Replace the files in the already loaded unpacked directory with the qualified build. Use **Reload** on the existing card and check the displayed version. Chrome can retain old manifest or service-worker metadata when replacing unpacked files. The same-path reload synchronized them in the installed fixture. Keep the previous unpacked files and your existing authorized profile recovery material before upgrading. A downgrade uses the same storage schema. Direct downgrade of a migrated owner profile is **NOT_TESTED**. Replacing application files does not reverse confirmed cloud writes.

## Qualification

Installed tests used Chrome for Testing 143.0.7499.4 on Linux X11, actual native menu selections and shortcuts, isolated Chrome profiles, and provider fixtures at the HTTPS or Chrome identity boundary. R2 native save tests used signed local Workerd/R2 with exact byte readback. Evidence contains fixture identifiers and synthetic source and object hashes.

| Gate | Result |
| --- | --- |
| A, F · Known Google tab regression | **PASS.** Exact 0.3.32.9 hit the failed Shelf fallback and created one full extension tab. The candidate opened zero on the matched recoverable click and two denied clicks. Manual navigation worked. [Evidence](evidence/google-native.json) |
| A, F · Original Google save after recoverable consent response | **PASS, fixture.** Chrome identity returned a typed authorization error on the original path. A later passive request supplied the fixture grant, which Drive verified against the intended account. The original click published exactly once with exact bytes and one verified History row. The two denied outcomes published nothing. [Evidence](evidence/google-native.json) |
| F · Underlying owner Google error and unmodified live consent to verified save | **NOT_TESTED.** The fixture reproduces the navigation defect and one recoverable response sequence. The exact original live Chrome error and post-consent cause remain unknown. |
| B · Provider default and order | **PASS.** All five login orders, empty and populated R2, private and public managed/custom redown, and unavailable domain inspection. Each first native image produced one verified root object. Candidate fixtures made zero domain calls. Both Cloudflare screenshot shortcuts wrote exact PNG bytes using the provider's root and existing screenshot prefix. Ordinary routing remained absent during those native tests. [Native evidence](evidence/native-r2.json) · [Screenshot evidence](evidence/screenshots.json) |
| B · Ordinary routing and explicit destinations | **PASS at source and transaction boundaries.** Ordinary make/clear preserves the provider selection. Exact Simple, Narrow and Depth targets saved in installed fixtures. The existing product-wide routing UI supports Cloudflare targets. Basic provider placement, native selection and screenshot assignment were tested through their existing controls. **NOT_TESTED** for consecutive installed native and screenshot saves after changing and clearing a separate explicit Cloudflare routing default in the same profile. [Native evidence](evidence/native-r2.json) · [Engineering](evidence/engineering.json) |
| C · First accepted save and background continuation | **PASS.** Shelf closed with Welcome untouched. The native action was selectable during held Worker deployment, and its original operation ID later produced one verified object with the correct target and bytes. Cold restart and a lost readiness probe reply recovered the original intent without another publication or probe write. [Evidence](evidence/native-r2.json) |
| C · Native ACK and setup feedback | **PASS** for actual native generation ACK and readiness feedback. The notification rejection fixture observed Getting ready during the Worker hold and Ready to save only after Worker verification and matching native ACK. The original save still verified. The registrar fixture separately exercised per-route ACK fault and recovery. [Evidence](evidence/native-r2.json) **NOT_TESTED** for a separately held Chrome ACK on the earliest installed provider action and physical dismissal of the operating-system notification. |
| D · Authorization and page ownership | **PASS at the tested boundaries.** Actual installed Basic login controls, native saves, screenshots and retained grants were exercised. The Google case drove the real token, attention and continuation paths with synthetic Chrome responses, including denial. Cloudflare fixture OAuth continued after closing Shelf. **NOT_TESTED** for genuine live consent windows, denied Shelf fallback on every provider, and expiry or account mismatch against live grants. [Google evidence](evidence/google-native.json) · [Basic evidence](evidence/screenshots.json) · [Cloudflare evidence](evidence/native-r2.json) |
| E · Installed upgrade and recovery | **PASS.** Exact 0.3.32.9 produced a stopped public redown veto and no native save route. The same profile upgraded and completed verified first save without new provider login, bucket creation or domain reads. Exact Base V2 Basic profiles retained saved sessions, screenshot receipts and previews. Clear-only journal recovery, deliberate deletion and ambiguous markers passed focused controls. **NOT_TESTED** for migration of the owner's Chrome profile, or an exact old pending Google operation still within the original browser session. [R2 evidence](evidence/native-r2.json) · [Basic upgrade evidence](evidence/basic-v2-upgrade.json) · [Engineering](evidence/engineering.json) |
| Compatible existing Workers | **PASS, local Workerd.** Both archived reference builds supplied the retained deployment and readiness state. The candidate's native save and metadata read used the same Worker identity and digest with zero extra bucket creates, deploys or probe writes. **NOT_TESTED** against live deployed Workers. [Evidence](evidence/native-r2.json) |
| Local transfers, Explorer, Queue and History | **PASS, fixtures.** Exact screenshot readback, partial output, read-only receipt check and retry, exact Explorer navigation, previews and download/archive. The browser File and IndexedDB controls completed 32 local uploads after closing the initiating UI and a three-file ZIP download after a transient failure. [Screenshot Queue](evidence/screenshot-queue.json) · [Local upload](evidence/local-upload.json) · [Local download](evidence/local-download.json) |
| Engineering regression and install | **PASS.** 927/927 candidate, 925/925 exact 0.3.32.9 and 921/921 exact Base V2. Build guard, identical key and identity, version displayed in Chrome, and every ZIP member compared with a clean runtime rebuild. [Engineering](evidence/engineering.json) · [Installed upgrade](evidence/basic-v2-upgrade.json) |

## Fault segmentation

| Fault held | Verified surviving behavior and recovery | Result |
| --- | --- | --- |
| Cloudflare absent entirely | All three Basic providers wrote exact ordinary native image bytes and both screenshot PNGs with verified History and supported previews. No Cloudflare requests in these profiles. | **PASS, installed** |
| Live Cloudflare status held with an existing default, already-configured Cloudflare native route and a refresh in progress | Google native save produced exact bytes and verified History. Both Google screenshots independently matched captured bytes before the provider hold was released. The refresh then completed. | **PASS, installed** |
| Cloudflare R2 PUT held, then rejected | Native Google save and both healthy screenshot outputs verified while the fault was active. Final mixed receipt retained two confirmations and one blocked output. Reconciliation and authorized retry completed the affected output. | **PASS, installed** |
| Cold browser restart during continued Cloudflare R2 outage | Saved Dropbox screenshot preference remained active. Native Dropbox image and Dropbox screenshot produced matching bytes before restoring R2. | **PASS, installed** |
| Cloudflare screenshot preview unavailable and a Basic preview rejected | Independent Basic preview and Immersive View remained usable. Verified metadata remained available. | **PASS, installed** |
| Interactive Basic authorization held, each provider in turn | The other two providers used the original two active transfer slots and finished before release in the production coordinator control. | **PASS, focused fixture** |
| Worker prep held, interrupted, or reply lost | Original Cloudflare publication and exact readback completed after bounded recovery. Focused shared-menu fixtures hold Cloudflare discovery while local registration and Basic dispatch continue. | **PASS at those boundaries** |
| Installed denial or upload faults for every Basic provider, and revoked Cloudflare on every supported UI path | Installed fixture coverage includes the individual working controls, Google denial, held Cloudflare status and R2, and a narrower set of mixed outputs. | **NOT_TESTED** for the remaining combinations and for verified healthy saves during an actual Cloudflare reconnection transition. |

[All-provider screenshots](evidence/screenshots.json) · [Held Cloudflare refresh](evidence/held-cloudflare-refresh.json) · [Native R2 matrix](evidence/native-r2.json) · [Change ledger](CHANGE_LEDGER.md) · [Default reference audit](DEFAULT_REFERENCE_AUDIT.md)

## Legacy maintenance

- Preserve account and session fences, exact provider-object receipts and the CURRENT generation requirements. The provider's own default remains in its existing account list. Ordinary routing, explicit screenshot rules and real provider authorization retain their own scopes.
- Stop reason metadata is additive to the existing Chrome setup wake. One active wake slot remains, so overlapping multi-account Cloudflare setup is unqualified. Retained provider-local setup checkpoints still govern recovery. Missing or ambiguous old removal evidence retains the prior choice.
- Compatible old Workers keep their deployed identity and signing binding. Use the existing authorized repair only after a concrete compatibility or readiness failure. Interrupted or uncertain publications reconcile read-only with the original operation ID.
- Keep screenshots, preview/notification failure, diagnostic recording and Queue metadata separate from the actual publication. Existing preview limits and account binding still apply. Browser-wide storage or native API failures can still block their genuinely shared dependents.
- The one-year service objective remains dependent on future browser and provider behavior. Deliver the candidate for owner acceptance. There was no public release, tag, or deployment.

## Reproduce

Use the build command above and run `npm test`. For Linux installed fixtures use a disposable X11 display, Python Xlib, ImageMagick, Tesseract, and Chrome for Testing 143.0.7499.4 via `C2C_CHROME_EXECUTABLE`. Use one native-input test per display.

- `scripts/test-screenshot-basic-installed.mjs` runs all-provider screenshots. Set `C2C_GOOGLE_NATIVE_REGRESSION_BASE` to the exact 0.3.32.9 unpacked directory for the targeted Google comparison. Set `C2C_SCREENSHOT_UPGRADE_BASE` to an exact reference package for retained Basic profiles. Use `C2C_HELD_CLOUDFLARE_REFRESH=1` for the held refresh.
- `scripts/test-right-click-readiness-browser.mjs` with `REDOWN_NATIVE_INPUT=1` runs Simple, Narrow and Depth by default. Add `REDOWN_RIGHT_CLICK_MODE=virgin REDOWN_FIRST_IMAGE=1` for first-click qualification. Set `REDOWN_BASIC_FIRST` to the desired sequence and `REDOWN_R2_INVENTORY` to `empty`, `private`, `populated`, `public`, `public-custom` or `domain-unavailable`. The baseline package and candidate supply `C2C_RIGHT_CLICK_PACKAGE_ROOT` and `C2C_RIGHT_CLICK_UPGRADE_ROOT` for upgrade controls. Add `REDOWN_VIRGIN_RESTART=1 REDOWN_VIRGIN_LOST_PROBE=1` for recovery. Add `REDOWN_SETUP_NOTICE_CHECK=1` for the nonblocking notification check.
- `C2C_SCREENSHOT_QUEUE_ONLY=1 node scripts/test-screenshot-browser.mjs` runs the installed partial receipt, recovery, download and preview flow. The local browser checks use `scripts/verify-durable-local-upload.mjs` and `scripts/verify-durable-local-download.mjs`.
