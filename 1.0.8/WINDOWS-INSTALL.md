# Windows installation for the ReDown 1.0.8 candidate

Use a disposable Windows Chrome profile for the first run. The candidate package has product version `1.0.8`, Chrome extension version `3.35.8`, and extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. The candidate's exact commit and source digest are in the delivered `BUILD-IDENTITY.txt` and in `click2cloud\src\build-info.mjs`. Loading the same extension ID into an existing profile can use that profile's saved ReDown data.

## Use the candidate archive

Download the candidate ZIP to Downloads, open Command Prompt, and run the following. Substitute the downloaded filename if your browser renamed it.

```bat
cd /d "%USERPROFILE%\Downloads"
certutil -hashfile "ReDown-1.0.8-candidate.zip" SHA256
mkdir "%LOCALAPPDATA%\ReDown-1.0.8-QA"
tar.exe -xf "ReDown-1.0.8-candidate.zip" -C "%LOCALAPPDATA%\ReDown-1.0.8-QA"
type "%LOCALAPPDATA%\ReDown-1.0.8-QA\BUILD-IDENTITY.txt"
start "" "chrome.exe" --user-data-dir="%LOCALAPPDATA%\ReDown-1.0.8-Chrome-QA" chrome://extensions
```

On `chrome://extensions`, switch on **Developer mode**, click **Load unpacked**, and choose `%LOCALAPPDATA%\ReDown-1.0.8-QA\click2cloud`. That directory contains `manifest.json`. Verify the version and ID above. Check physical shortcut assignments at `chrome://extensions/shortcuts` if Chrome did not assign Alt+Q or Ctrl+Shift+Y. Keep the directory in place while the unpacked extension is loaded.

## Build from the source bundle

Use Git for Windows and Node.js 22 or later. Clone the baseline repository, fetch the reviewed range from the extracted bundle, and check the SHA against the packaged identity.

```bat
cd /d "%USERPROFILE%\Downloads"
git clone --branch 1.0.8 https://github.com/thanks-cohn/Click2Cloud.git ReDown-source-108
cd ReDown-source-108
git bundle verify "%LOCALAPPDATA%\ReDown-1.0.8-QA\ReDown-1.0.8.bundle"
git fetch "%LOCALAPPDATA%\ReDown-1.0.8-QA\ReDown-1.0.8.bundle" refs/heads/1.0.8
git switch --detach FETCH_HEAD
git rev-parse HEAD
npm ci
npm run build:extension
npm run check:api-docs
npm test
```

For this build, use **Load unpacked** with `%USERPROFILE%\Downloads\ReDown-source-108\dist\click2cloud`.

## Owner qualification on Windows

1. In the new profile, open a normal HTTPS page and exercise both configured shortcuts and the native image right-click Local action. Verify actual PNG and image bytes in Downloads. Observe Settings without saving a preference. Restart Chrome and repeat.
2. In the same untouched profile, Connect with a dedicated QA cloud account. Distinguish the Connected badge from a verified destination. Check the saved representative, then compare the captured file and independently read the destination, parent and bytes. Use a separate disposable profile to verify that a deliberate **Save Local as default** keeps Local after connecting.
3. Change the committed default, keep a matching advanced rule, and verify exact requested/effective outputs. Export a Manifest and retry equivalent, stale and canceled imports. Retrieve the same historical object after a default change and exact-account reconnect.
4. With authorized disposable accounts, exercise closed Shelf, actual worker termination, browser closure, and minutes/hours/days between captures. Include temporary auth failure, revoked grant, held Cloudflare setup, and mixed success with Storage Full. Compare receipts with provider objects before attempting another upload. Use a disposable disk/profile for physical low-disk testing.
