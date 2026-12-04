# Install and qualify REDOWN 0.3.32.6 on Windows

Download the unpacked ZIP from this branch. The runtime revision is
`55df1287279cc376ae26e1408b4ab2100df3240f`. The archive opens into a
`click2cloud` folder containing `manifest.json`. [Unpacked ZIP](REDOWN-0.3.32.6-55df128-unpacked.zip) · [Build and SHA-256](package.json)

In Windows CMD, run the following. Adjust the ZIP or Chrome path if your
browser saved or installed it somewhere else.

```cmd
set "REDOWN_ZIP=%USERPROFILE%\Downloads\REDOWN-0.3.32.6-55df128-unpacked.zip"
set "REDOWN_QA=%LOCALAPPDATA%\REDOWN-QA\55df128"
certutil -hashfile "%REDOWN_ZIP%" SHA256
mkdir "%REDOWN_QA%"
tar -xf "%REDOWN_ZIP%" -C "%REDOWN_QA%"
start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --user-data-dir="%REDOWN_QA%-profile" "chrome://extensions/"
```

The ZIP SHA-256 is `e2d170a44922ea0764b9d95a9bf7fed701bc919e0ce890f02f78c475a6f8b4c3`.
Compare it before extracting. In the disposable Chrome profile, enable
**Developer mode**, then **Load unpacked** and choose
`%LOCALAPPDATA%\REDOWN-QA\55df128\click2cloud`. Confirm version **0.3.32.6**
and ID `ajppphdiamdobknpamcheohmdbdbeoal` in Details. To rebuild, use the
exact runtime revision below.

```cmd
git fetch origin refs/heads/codex/redown-03326-virgin-onboarding-and-media
git worktree add --detach "%TEMP%\redown-03326-55df128" 55df1287279cc376ae26e1408b4ab2100df3240f
cd /d "%TEMP%\redown-03326-55df128"
git rev-parse HEAD
npm ci --ignore-scripts --no-audit --no-fund
npm run build:extension
type dist\click2cloud\src\build-info.mjs
```

## Owner acceptance on the same archive

1. Use a fresh Chrome profile and an authorized Cloudflare QA account with a
   confirmed empty R2 inventory and approval for creating a private bucket and
   Worker. Open the Shelf and connect. Leave Welcome untouched. Right-click an
   eligible test file without opening menu settings or switching modes.
2. Confirm the object at the private lowercase `redown` bucket root. Download
   it directly from R2 using the authorized account. Compare the source and
   reopened file hashes and record one verified History entry and badge
   increment. Keep the source and the independent downloaded copy.

   ```cmd
   certutil -hashfile "C:\path\to\source.mp4" SHA256
   certutil -hashfile "C:\path\to\r2-reopened.mp4" SHA256
   ```

3. Repeat on separate fresh profiles for an established private account and
   each independent Simple, Narrow and Depth mode. Use the mode's ordinary
   destination configuration, then save in that same mode. Confirm that a
   pre-existing selection survives reconnect and that a public or ambiguous
   destination requires an explicit choice. Exercise denial and recovery with
   a scoped QA account.
4. In fresh profiles, connect Google Drive, Dropbox and OneDrive independently
   before Cloudflare. Start and finish authorization once, including an MFA
   wait when applicable. Save from a normal eligible native menu and compare
   the exact destination and reopened bytes. Repeat with all four connected.
5. Save the test MP4, WebM, MP3, M4V, WAV and M4A files. Play from History and
   Explorer, seek and pause, test fullscreen for video where available, and
   verify reopened bytes. Close the Shelf and use Alt+Q on a permitted test
   page. Capture a sanitized receipt with the exact build, UTC time, mode,
   operation ID, destination, expected and observed byte hash and outcome.
6. Run the owner's established-account 116-target procedure using its
   authorized test inventory. Keep the original per-target manifest and object
   counts with the receipts.

The live results and physical Windows input remain open in the handoff.
[Repository acceptance assignment](../../requests/CODEX_03326_VIRGIN_ONBOARDING_AND_MEDIA.md) · [Verification and limits](HANDOFF.md)
