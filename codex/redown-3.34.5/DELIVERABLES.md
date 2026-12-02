# ReDown 3.34.5 package and handoff

Build `09e6dcda1c2da660d3600f2e78fd7dd9c012fa40` is the combined Key + Click and Image Appearance candidate. The independently buildable Key + Click milestone is `ded89926cb1a1f8f53792da83479a44fa565b163`.

- [Installable ZIP](package/redown-3.34.5-09e6dcd.zip) · [SHA-256](package/redown-3.34.5-09e6dcd.zip.sha256) · [Complete package inventory](package/manifest.json) · [Changed-file inventory](evidence/DIFF_MANIFEST.tsv)
- [Assignment](CODEX_REQUEST.md) · [Roadmap](ROADMAP.md) · [Key + Click implementation](KEY_CLICK_IMPLEMENTATION.md)
- [Qualification and exact evidence](AUDIT.md) · [Customer journeys](CUSTOMER_JOURNEY_TESTS.md) · [Change ledger](CHANGE_LEDGER.md) · [API reference](../../docs/api/API-COMMAND-REFERENCE.md)

## Owner build and install

Use Node.js 22 or newer and Git. Run this single line from a fresh Windows CMD working directory.

```cmd
git clone --single-branch --branch codex/redown-3.34.5-key-click https://github.com/thanks-cohn/Click2Cloud.git ReDown-3.34.5 && cd ReDown-3.34.5 && git checkout --detach 09e6dcda1c2da660d3600f2e78fd7dd9c012fa40 && npm ci && npm run build:extension
```

Verify the archive with `certutil -hashfile redown-3.34.5-09e6dcd.zip SHA256`. Extract it or use the build's `dist\click2cloud` directory. In a disposable Chrome profile, open `chrome://extensions`, enable Developer mode, select **Load unpacked**, and point it at the directory containing `manifest.json`. Verify version `3.34.5` and ID `ajppphdiamdobknpamcheohmdbdbeoal`.

For an upgrade or rollback, keep Chrome closed while replacing only the contents of the same unpacked extension path. Open Chrome, click **Reload** on the existing extension card, and check ID and version. Preserve the profile and the former package. If a webpage was open before installation or extension reload, refresh that webpage once so Chrome can install the content script. Normal binding edits in instrumented pages use live synchronization.

From the repository tip, rebuild the exact ZIP in a distinct checkout with the existing deterministic packer.

```sh
git worktree add --detach work/redown-3345-exact 09e6dcda1c2da660d3600f2e78fd7dd9c012fa40
(cd work/redown-3345-exact && npm ci && npm run build:extension)
python codex/redown-3.34.4/package/build-zip.py work/redown-3345-exact/dist/click2cloud work/redown-3.34.5-09e6dcd.zip
sha256sum work/redown-3.34.5-09e6dcd.zip
```

## Owner acceptance

1. In a disposable Windows profile, check free disk space and open ReDown from the actual toolbar. Connect the approved test accounts using the ordinary remotes UI. Use disposable cloud destinations for writes. Keep the original profile separate.
2. In Key + Click, add the default Alt + Click for one exact website and destination. Leave the Shelf closed. Verify that an eligible image produces one original object, then repeat with Ctrl + Shift + Click. Check the actual account, bucket/root/namespace and checksum at each provider. Compare the operation in Queue and History. Verify native right-click and both screenshot shortcuts independently.
3. Keep two pages open, change the destination, and check that both use the new location after synchronization. Disable the binding and check zero further writes. Exercise a linked image, editable content, a site with modifier-specific handlers, and any custom/cleared Chrome shortcut assignments.
4. In Settings → Aesthetic, change Image Appearance and open an original image in History and Image Gallery. Check PS2 Era on a fresh profile, persisted choice, reduced motion, keyboard navigation, zoom, and both light and dark modes.
5. Record the exact runtime, profile/platform, layout, observed issue or receipt and provider readback. Omit live credentials and private source URLs from shared evidence. Inspect the provider before retrying a save with an uncertain result.

## Image Appearance module

Settings owns one versioned Chrome-local preference, `aestheticImageAppearanceV1`. The existing local aesthetic host provides `listImageAppearances`, `getImageAppearance`, `applyImageAppearance` and `revealImage`. The preference is Shelf-local and has no new public or save API.

PS2 Era reveals over 400 ms with opacity, scale from 0.97 and subtle brightness from 1.2. Soft Fade is 200 ms. Gentle Rise uses a 5 px shift over 250 ms, Soft Zoom scales from 0.96 over 250 ms, and Instant applies no animation. All start after existing decode/load readiness, use normal final image style and apply reduced-motion settings. Failed or unavailable effects leave the image visible normally. Existing progress art owns loading.

To add a preset, add one stable ID, accessible name, duration and supported keyframes in `src/aesthetic/image-appearance.mjs`. Keep the existing output dimensions, neutral endpoint and reduced-motion behavior. The Settings options derive from the catalog. Verify both rendered views with the existing appearance fixture and add the expected preset to its independent oracle. [Before and after](AUDIT.md#observed-gates)
