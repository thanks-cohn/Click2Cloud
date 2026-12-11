# ReDown 0.1.8 owner pilot for Windows Chrome

Use Chrome Developer Mode and the 0.1.8 unpacked package on the owner’s authorized installation. The owner manages removal of Regular ReDown before loading this candidate. Both builds intentionally have the extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. No manual OAuth edits, preloaded grants or imported user Manifests are needed for ordinary saving.

## Build in Windows CMD

Install Git, Node.js 22 or newer and Python 3. In a checkout of the delivered candidate commit run the following from the repository root. The companion build-source ZIP may also be extracted and built directly if Git is unavailable. A Git build receipt includes the commit and tree. The source ZIP receipt has a null Git field.

```cmd
node --version && py -3 --version && node redown-mini\build.mjs && py -3 -B redown-mini\package.py && certutil -hashfile redown-mini\dist\redown-mini-0.1.8-unpacked.zip SHA256
```

Compare the ZIP and member hashes with the delivery receipt. Load `redown-mini\dist\unpacked` or the extracted unpacked ZIP through **Chrome → Extensions → Developer Mode → Load unpacked**. Verify ReDown 0.1.8 and the extension ID above. Confirm the bindings shown in Settings. The suggested shortcuts are **Alt+Q** and **Ctrl+Shift+Y**. Use **Assign shortcuts** if Chrome left either unassigned or another extension uses it.

## First-run Local and native proof

In a second CMD window start the fixed-byte loopback fixture. Keep it running and open the URL printed by the command.

```cmd
py -3 -B laboratory\agent-native\campaign12\jpeg-fixture.py
```

1. With the Shelf closed and Google disconnected, right-click the short JPEG and choose **Save to Local · ReDown Folder**. Use each shortcut once on the fixture page. History should show one output per gesture in `Downloads\ReDown`.
2. In Providers, enable only **General Downloads** and close the Shelf. Repeat a native save and a screenshot. Expect one output per gesture in the Downloads root. Repeat with the large JPEG and after fully quitting and restarting Chrome. Repeat the same image twice to check that separate gestures produce separate names.
3. For each JPEG, compare its byte count and SHA-256 with the fixture’s printed manifest. For screenshots, compare against the SHA-256 in the operation’s **Save evidence**. Confirm the filename extension in Explorer and its path in Chrome Downloads. A file hash is separate from app or browser metadata.

```cmd
dir "C:\path\to\downloaded-file.jpg" && certutil -hashfile "C:\path\to\downloaded-file.jpg" SHA256
```

If History is pending, record the Chrome version and operation ID. Refresh History. In Settings, enable Debug Mode and run `diagnostics {"operationId":"the-id"}`. Record the redacted observation before and after a full restart. An aligned, exact owned retained prefix with matching browser size can establish browser completion. Compare the physical SHA-256 independently. For a failure, keep the original row and record its status rather than repeating that gesture automatically.

## Live Google and four-way proof

1. In Providers click **Connect** and authorize Drive file access in Chrome using the intended account. Local remains available. Confirm Google shows Connected, both Google choices are initially off, and General Cloud is ready.
2. Enable only Google’s **General Cloud**, disable both Local choices and close the Shelf. Right-click the fixture JPEG and use both shortcuts. Repeat with only Google’s **ReDown Folder** enabled. Selection starts preparation. Wait for **Folder ready**, then close the Shelf and save. Expect each Google-only gesture to make one Drive object and leave Chrome Downloads unchanged. An existing app-marked, writable Regular folder named `redown` under My Drive can be reused. Keep any ambiguity or permission error for review.
3. Enable all four choices. Right-click once per position. Each leaf should make exactly one output. Use each screenshot shortcut. Each gesture should make two physical Local files and two Drive objects from one capture. Compare all four screenshot hashes. For each Drive file record the object ID and parent in My Drive, then download the exact object for the pilot and compare its size and SHA-256 with History. Verify the Google-only Downloads check before manually downloading the Drive readback.
4. Quit Chrome fully, reopen it, leave the Shelf closed and repeat the first Google native click and screenshot. Then log out via Providers, verify Google entries disappear while enabled Local entries still work, and confirm Google checkboxes keep their previous selections.
5. Finish with zero selected positions and then offline Local using the loopback fixture. Zero selection should make zero files. Local-only gestures work without Drive. A source that needs the Internet still requires its own connection.

## Manifest controls

Use the supplied [fixtures](fixtures). Upload each in Settings, check the preview, apply, export, change again, and Undo. Confirm the new native leaves have Chrome acknowledgment. Apply the screenshot Manifest after enabling more checkbox targets and verify its explicit routes take precedence. Undo the first Screenshot Manifest to restore checkbox-based behavior. Test both Local v2 samples and both four-position samples. For the Google screenshot sample, replace `fixture-drive-actor` with the account ID from your own default Screenshot export taken while connected with Google choices enabled. A sample ID never binds to another account. Export and share account-bound samples only with authorized people. The v1 projection uses the historical Local path `Downloads\ReDown-Mini` where applicable.

The packaged candidate, controlled transport qualification, installed Chrome, Windows disk verification and live Drive qualification have separate receipts.
