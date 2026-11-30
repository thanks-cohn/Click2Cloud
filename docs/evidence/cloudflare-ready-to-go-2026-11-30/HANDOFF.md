# Handoff and Windows acceptance

Runtime commit `b7d47657b22ce29fd0425d17ce403d9e69717903`. Package `REDOWN-0.3.32.7-b7d4765-unpacked.zip`, 807,945 bytes. SHA-256 is `a961d04d797d362db5170aafbb795e95bab64569dc4411bade18a047b7deec86`. Extension ID is `ajppphdiamdobknpamcheohmdbdbeoal`. The archive contains the `click2cloud` folder and its root `manifest.json`. The manifest version and version_name are both 0.3.32.7. API `3+1.1` and Worker protocol `click2cloud-remote-2` are unchanged. Source SHA-256 is `5c8c8ed1ce46d999f3619419939394e7a215869be67213835b4ac550e0a3229e`. Worker code digest is `ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI`.

## Windows CMD

Download the ZIP from [the release dossier](README.md) into a new folder on a drive with free space. The example uses D:. Set this to the actual QA folder if needed. Allow at least 10 MB for the archive and extraction, with additional space for Chrome's separate profile and cache.

```bat
cd /d D:\ReDown-QA\03327
dir /-c
certutil -hashfile REDOWN-0.3.32.7-b7d4765-unpacked.zip SHA256
tar -tf REDOWN-0.3.32.7-b7d4765-unpacked.zip | findstr /i "manifest.json build-info.mjs"
tar -xf REDOWN-0.3.32.7-b7d4765-unpacked.zip
findstr /i "version" click2cloud\manifest.json
type click2cloud\src\build-info.mjs
```

Compare the printed SHA-256, commit and extension version with the values above before loading. For a fresh test, open `chrome://extensions` in a disposable Chrome profile, turn on Developer mode, choose Load unpacked and select the extracted `click2cloud` folder. Confirm version 0.3.32.7 and the extension ID in that Chrome profile.

For an existing unpacked QA installation, use the same currently loaded directory and Chrome profile. Close Chrome before copying the new unpacked files over that directory. Preserve the previous ZIP and use an ordinary copy of the new files, without mirroring or deleting existing files. Reopen Chrome and reload the existing extension entry. Verify the version, extension ID, provider connections, exact default, destinations, preferences, and History/Queue. No profile removal, fresh consent for unrelated providers or test-time destination reassignment is needed. Keep the fresh control and the in-place control in separate profiles.

| Gate | Status |
| --- | --- |
| Implementation | Qualified under controlled acceptance |
| Exact installable package | Verified |
| Owner physical Windows and authorized live providers | Open |

The archive uses the pinned runtime; the surrounding evidence is in the subsequent commit on the repair branch.

## Remaining owner acceptance

1. Use an isolated, authorized Cloudflare QA account with active R2 and no preexisting ReDown setup. A clean Chrome profile connected to an already prepared account exercises returning setup rather than a virgin cloud.
2. From the Shelf, complete authorization. Close the Shelf while Welcome is visible without interacting with it. On a page with an eligible public HTTPS file, choose the actual native ReDown Save. Keep the original click as the only save submission.
3. Observe one verified History result and independently read the matching file in the exact private `redown` root. Compare filename, bytes and SHA-256. If setup or publication stalls, record the receipt code, stage, operation ID, version and Chrome/Windows build with credentials and private URLs removed.
4. Repeat with the existing QA profile updated in place, including any previously failed Cloudflare profile and authorized Basic providers. Reopen the Shelf after the save only to inspect results.

No live provisioning or launch was performed. If a submitted write is uncertain, inspect the existing operation and destination before another save. If an account needs genuine provider authorization, use that account's normal flow.

## Rebuilding this exact runtime

Use a clean checkout of the pinned runtime and Node 22 or later. Run `npm ci` then `npm run build:extension`. On Linux the archived layout is produced from `dist` with `zip -X -qr REDOWN-0.3.32.7-b7d4765-unpacked.zip click2cloud`. Rebuilding with different file timestamps can change the ZIP bytes. The saved archive is the exact tested delivery. For source or ZIP provenance use [EVIDENCE_MANIFEST.json](EVIDENCE_MANIFEST.json).
