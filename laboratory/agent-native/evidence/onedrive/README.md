# OneDrive release candidate · Mini 0.1.15 and Research Kit 0.1.18

**Microsoft sign-in opened in Chrome. Consent, token redemption and a real OneDrive write still need an account test.** Physical input drove 12 Chrome menu saves and four Alt+Q saves against a controlled Microsoft service. All 16 receipts matched the observed bytes. No independent live verification is claimed.

[Technical walkthrough](KNOWLEDGE.md) · [Physical evidence](runs/physical.json) · [Checksums](SHA256SUMS) · [Evidence checksums](EVIDENCE-SHA256SUMS) · [Build receipt](build-receipt.json) · [Package manifest](manifest.json)

| Immutable package | Bytes | SHA-256 |
|---|---:|---|
| [Mini 0.1.15 unpacked](https://github.com/thanks-cohn/Click2Cloud/raw/e3ff69508d06730814439012451ef5a37a3e45b2/laboratory/agent-native/evidence/onedrive/redown-mini-0.1.15-unpacked.zip) | 346877 | `e82f930c9a3e85c9329ab52650425ae1dc22185152bdcd6fe62de2ea0594fabd` |
| [Python Research Kit 0.1.18](https://github.com/thanks-cohn/Click2Cloud/raw/e3ff69508d06730814439012451ef5a37a3e45b2/laboratory/agent-native/evidence/onedrive/redown-mini-0.1.18-research-kit.zip) | 583223 | `403bdf3ad5d4b00dca6b0bae7170d893ab07939d1ba6dc4b1ac4118b7d947b5d` |

Starting revision `1d81d091c18bef5ef43e3160844e318ffc617430` on `onedrive-extraction`. [Mini runtime](https://github.com/thanks-cohn/Click2Cloud/tree/c8deecd0d7e3daa0b6c13407012b473a39e98737/redown-mini/src) and [kit source](https://github.com/thanks-cohn/Click2Cloud/tree/04924ee8f3b609fd49de5a8745e807a26018045f/laboratory/agent-native/campaign13) are pinned separately. Base V4 remains at `fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4`. GitHub returned both ZIPs and SHA256SUMS byte-for-byte at package commit `e3ff69508d06730814439012451ef5a37a3e45b2`.

## Install and check the account

1. Finish pending operations. Stop the previous kit. Close Chrome and privately back up its complete profile, the unpacked extension and the existing private research directory, including recovery markers. Compare each ZIP to the table using `certutil -hashfile redown-mini-0.1.15-unpacked.zip SHA256` and the same command with the kit filename.
2. Extract Mini into a staging folder. For an upgrade, replace the unpacked files at the **same path** with this exact set, preserving the original folder location. In the same Chrome profile use **Reload** at `chrome://extensions` and review any new Microsoft host permissions. For first installation choose Developer mode → Load unpacked → folder containing manifest.json. Verify **0.1.15** and ID `ajppphdiamdobknpamcheohmdbdbeoal`. Keep the existing extension installed. Pin ReDown and confirm Alt+Q under `chrome://extensions/shortcuts`.
3. Open **Providers → OneDrive → Connect**. Use Microsoft's own prompt, choose the intended account and review delegated file read/write, basic profile and offline access. Confirm the displayed account and ready drive root. Stop on a mismatch. Log out before switching accounts. The [real prompt](runs/signin.png) and [host log](runs/live.log) are the extent of live authorization evidence. The [Connected screenshot](runs/providers.png) uses a test identity.
4. If authorization fails, record only the displayed error code and stage. The Entra application administrator should check the existing public client `a8e034a8-6462-4022-b3f3-a79ffb6b1b84`, permitted account audience including personal accounts if intended, tenant consent and delegated Graph `Files.ReadWrite`, `User.Read` and `offline_access`. The common v2 code flow uses PKCE S256 and exactly `https://ajppphdiamdobknpamcheohmdbdbeoal.chromiumapp.org/onedrive`. Verify the redirect is registered for browser-origin SPA redemption. Chrome supplied an extension Origin in the controlled exchange. A native-only redirect may fail with AADSTS9002326. Verify the platform on 9002327 as well. No Entra administration or signed-in Microsoft account was available to verify or change these settings. Keep client secrets, callback contents, tokens and session links private.

## First live saves

- Under **Settings → Right Click + → OneDrive** enable **General Cloud** and **ReDown Folder**. On [Bungle](https://redown-research-lab.pages.dev/) open a photo's original resource. Right-click the image and use ReDown → OneDrive → General Cloud. Repeat for ReDown Folder. Repeat both on the catalog thumbnail itself. Chrome can flatten a menu with only one choice. The displayed image determines the bytes.
- In **Screenshots** record the existing selection. With saved choices active, select just OneDrive General Cloud, focus the page and press **Alt+Q** once. Wait for settlement. Repeat with only ReDown Folder selected. An active imported screenshot rule takes priority. Preserve that rule or deliberately pause it before changing defaults. Restore the two settings groups separately.
- Open **History → Save evidence**. Check six unique receipts against actual files in the same account, three at root and three under `/redown`. Compare observed names, folder, byte lengths and SHA-256 of separate OneDrive downloads, for example `certutil -hashfile "downloaded-file.jpg" SHA256`. Compare the two native variants with their matching catalog resources. Avoid sharing private evidence. Keep uncertain work and use History → Refresh before considering any further save. A lost reply may hide a successful upload.
- Reopen Chrome and check readiness after restart and after access-token expiry. If reauthorization is required, confirm the original account. A SPA grant can require fresh consent or interaction after 24 hours. Log out removes Mini's credentials. Review grants separately at Microsoft if revocation is needed.

## Run the matching instrument

Extract the kit separately. Use Python 3.10+ with Tk, venv and pip. The launchers check the package and install missing imports. Keep an English-language Chrome profile on the primary display. Open the Shelf first or pin ReDown, leave Alt+Q assigned and give the operator the unlocked desktop. The kit uses the clipboard, keyboard and mouse. On Linux use X11, XTEST, AT-SPI2 and xclip or xsel. The kit README covers platform setup.

For retained history set `REDOWN_LAB` to the original absolute private directory before launch and confirm the Reports path. For a new installation the default is the kit's private folder. Use `launch.cmd` or `sh launch.sh`. Choose **Already Connected**, **Research rotation**, **Navigate automatically**, the Cloudflare research site, **OneDrive**, **Images 1**, **Passes 1** and clear **Active seconds**. Leave Google witness off. Choose **Right-click only** (4), **Screenshots only** (2) or **All** (6) and press **Start**. Originals only and Thumbnails only each produce two actions. These counts assume both destinations are usable.

Run these separately in Windows CMD from the extracted kit. Use `sh launch.sh` in place of `call launch.cmd` on Linux. Each run creates real files when connected.

```bat
call launch.cmd run --provider onedrive --action right-click --count 1 --campaigns 1
call launch.cmd run --provider onedrive --action screenshot --count 1 --campaigns 1
call launch.cmd run --provider onedrive --action all --count 1 --campaigns 1
```

Hold **F8** to stop or press **F9** to pause or resume. Let pending operations settle and confirm both groups were restored. Preserve any unresolved restore marker. Use the same kit to review and recover it. Keep targeted exports private. The instrument leaves complete OneDrive receipts at **REVIEW_PENDING** for external review.

## What ran

The conservative testing window from 04:33:15 UTC to 04:58:00 UTC on 2026-12-15 covers 24 minutes 45 seconds, including intervening development and documentation. Browser runs ended before the window closed. This uses one shared 40-minute allowance. Publication checks are separate. Chrome for Testing 159.0.8154.59 ran on an isolated Linux X11 desktop with AT-SPI2, Python 3.12.14 and Node 24.22.1.

| Packaged physical run | Navigation and scope | Attempted / intended | Receipt complete | Independently verified | Restoration |
|---|---|---:|---:|---:|---|
| [All](runs/finalall.log) | Automatic, one image, one pass | 6 / 6 | 6 | 0 | Verified |
| [Screenshots](runs/finalscreen.log) | Manual navigation, one image, one pass | 2 / 2 | 2 | 0 | Verified |
| [Right-click](runs/finalright.log) | Automatic, two images, one pass | 8 / 8 | 8 | 0 | Verified |

These are three focused cases with 16 actions. Six originals, six thumbnails and four screenshots finished. No failed, skipped, blocked or unsettled actions in these three runs. All three reports passed the kit validator. Both settings domains either stayed unchanged or returned to their baseline. The public site served the pinned release with digest `cf918c37c0312f0fe53f27fc525073f658ad824d2e0030c2e3a39a8bb489b93a`. No site changes were needed.

**How to audit the evidence.** [physical.json](runs/physical.json) selects plan timing, action totals, restoration, driver input events, History observations, matching worker journal fields and upload observations. Each output joins to a unique operation and simulated item. Check [original menu](runs/original-menu.png), [thumbnail menu](runs/thumbnail-menu.png) and [expanded History](runs/details.png). The menu images capture hover before leaf selection. The input sequence records each right button, submenu and leaf or actual Alt+Q dispatch. The catalog hash describes the displayed resource. Screenshot hashes instead describe captured pixels encoded by Chrome.

For this controlled profile only, the browser harness returned a synthetic callback with the requested state in place of the interactive flow. Playwright intercepted Microsoft token, Graph and test signed-URL requests. The in-memory service checked request headers and byte ranges, retained the actual PUT bodies and served them for readback. Python separately hashed each received body. The [browser trace](runs/browser.log) includes four earlier development writes before the final 16. Synthetic item IDs start at drive!4 for the final set. No mock is required by the installed release. The real login observation used a separate profile without these interceptions. The test cannot establish live consent, Graph acceptance or independent remote storage.

- [Upgrade log](runs/upgrade.log) and [Reload](runs/reload.png) show 0.1.14 → 0.1.15 with unchanged ID and saved configuration in a test profile. Both OneDrive destinations began disabled. A menu edit preserved Dropbox and screenshot choices. Chrome's Extensions page Reload succeeded after programmatic reload encountered a blocked page.
- [JavaScript](runs/jsfinal.log) passed 110 tests and [Python](runs/pyfinal.log) passed 82. Python reported unclosed file and X socket warnings on the graphical test stack. [Tk](runs/gui.log) checked Start dispatch with preview and [CLI](runs/plan.json) planned the combined campaign. Run `node --test *.test.mjs ../campaign12/*.test.mjs`, `python -m unittest discover -v` and `python gui-check.py` in the kit's laboratory/agent-native/campaign13 directory with test dependencies and desktop available.
- [Seven additional fixture campaigns](runs/campaigns.json) exercised 68 actions using simulated browser and provider responses, including two passes over three images for All and two passes over two images for right-click. See the paired [research](runs/controlled-research.json) and [recorder](runs/controlled-recorder.json) exports for the 36-action run. Replay, restoration and recorder comparisons passed. Fixture counts exclude the physical set.
- Early runs exposed disabled accessibility, a closed unpinned Shelf and stale control bounds while scrolling. One interrupted screenshot run left an ownership conflict. The guard preserved the marker. The baseline was manually restored and [recovery verified](runs/recover.log) before continuing. The repair allows scrolling to settle before reading the next control. Recovery success concerns settings only.

## Validate, preserve or roll back

Run `python verify.py` in this complete release directory with normal assertions enabled. It verifies both hash lists, package membership, kit indexing, embedded Mini files, controlled action coverage and the recorded comparisons. It does not contact Microsoft or rehash private upload bodies. For reproduction, build Mini at the runtime revision with `node redown-mini/build.mjs` and `python redown-mini/package.py`. At the kit revision run `python laboratory/agent-native/campaign13/package14.py NEW_DIRECTORY 04924ee8f3b609fd49de5a8745e807a26018045f` with a fresh output path.

Existing configurations without OneDrive remain usable. Extended manifests require the matching drive binding. Keep both conversion files together. Legacy OneDrive targets lacking a drive ID remain unavailable. A saved OneDrive block can persist even with all choices off. Older versions cannot safely interpret that state.

For rollback, settle work and export with the new pair first. Log out if appropriate and preserve the complete current profile, extension and private directory separately. With Chrome closed, use the matching **pre-upgrade** profile backup with the [previous 0.1.14 / 0.1.17 pair](../dropbox/README.md) at the original paths. Keep newer history and reports with their matching readers. A profile rollback reverts other profile changes too. Without a suitable backup, retain the working installation and avoid a blind downgrade. Never uninstall, clear storage or discard unresolved evidence as a recovery step.

**Remaining limits.** Windows UI Automation, actual account or tenant eligibility, real refresh and revocation, host variability, throttling, cross-provider contention and prolonged desktop runs remain unverified. The physical uploads used small single-fragment files. Multi-fragment and fault behavior have controlled tests. The 32 MiB bound, source accessibility and Microsoft policy can prevent saves. No live Local, Google or Dropbox regression campaign was performed. See the [uncertainty register](KNOWLEDGE.md#opacity-and-follow-up) for follow-up checks.
