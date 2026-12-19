# ReDown 1.0.9 on Windows

Use Git for Windows, Node.js 22 or later and an authorized Chrome profile that permits unpacked extensions. The candidate is ReDown **1.0.9 Alpha 1**, Chrome **3.35.9**, extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. A disposable profile isolates saved data from your regular Chrome profile.

In Windows Command Prompt:

```bat
cd /d "%USERPROFILE%\Downloads"
git -c core.autocrlf=false clone --no-tags --branch codex/redown-1.0.9-traceability-and-lab-crosswalk https://github.com/thanks-cohn/Click2Cloud.git ReDown-source-109
cd ReDown-source-109
git rev-parse HEAD
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run build:extension
type dist\click2cloud\src\build-info.mjs
start "" chrome.exe --user-data-dir="%LOCALAPPDATA%\ReDown-1.0.9-Chrome-QA" chrome://extensions
```

Compare the source SHA to the handoff. If the branch has advanced, run `git switch --detach SHA_FROM_HANDOFF` before building. In Chrome, turn on **Developer mode**, click **Load unpacked**, and select the clone's `dist\click2cloud` directory. Confirm the extension version and ID. Leave the directory in place while the unpacked extension is loaded. For a ZIP built with the [existing archive script](../codex/redown-3.34.4/package/build-zip.py), use `certutil -hashfile YOUR_ARCHIVE.zip SHA256` and compare the matching package checksum before extraction.

For the remaining N07 check, start on an ordinary supported website and verify a Local save's bytes and receipt. Save Master and Success ON and Debug OFF in Settings. Verify both Classic R and Cloud Celebration in the open and closed Shelf cases. After an unpacked reload, compare a pre-existing tab, that tab after manual refresh, and a newly opened tab. An ordinary packaged update is a separate lifecycle check when an authorized package is available. See [notification evidence and limitations](NOTIFICATIONS.md).
