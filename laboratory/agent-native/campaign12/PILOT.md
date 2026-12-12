# ReDown 0.1.9 · Windows Chrome pilot

[Install the ZIP or build](../../../redown-mini/README.md) · [Receipt](../evidence/campaign-xii/0.1.9/build-receipt.json) · [Previous 0.1.8 pilot](https://github.com/thanks-cohn/Click2Cloud/blob/2b2c68f830744deb29dcb05aea732f42fd12c772/laboratory/agent-native/campaign12/PILOT.md)

From the delivered checkout, run these commands in Windows CMD. The second command serves two known JPEGs on a temporary loopback address. Leave it running during the pilot.

```cmd
node redown-mini\build.mjs && py -3 -B redown-mini\package.py && certutil -hashfile redown-mini\dist\redown-mini-0.1.9-unpacked.zip SHA256
py -3 -B laboratory\agent-native\campaign12\jpeg-fixture.py
```

The ZIP SHA-256 is `1c4f7c4b80bc75976fc765182303989abe59280e9a7bda2fb8dd84f3aabc9b65`. Load `redown-mini\dist\unpacked` or the extracted ZIP folder directly containing `manifest.json`. Check version 0.1.9 and ID `ajppphdiamdobknpamcheohmdbdbeoal` in `chrome://extensions`. Use a profile separate from Regular. Keep an existing Mini profile intact for a migration test.

## Three checks

1. Open the printed address in the intended signed-in Chrome profile. In **Providers**, select **Connect**, accept Chrome’s Drive prompt and check for **Connected**. No OAuth changes are needed. If permissions were previously granted Chrome may skip the prompt.
2. In **Settings → Right Click +**, select only General Cloud. In **Screenshots**, select only Google Drive → ReDown Folder. Pause any imported screenshot rules with **Use saved choices**. Close the Shelf. Right-click the small JPEG and save to General Cloud. Press **Alt+Q** on the fixture tab or use the binding shown in Screenshots. Look for one JPEG directly in My Drive and one PNG under `redown`. Check both receipts in History. Compare the JPEG source SHA-256 with the fixture output.
3. Swap the two Drive choices between the tabs. Restart Chrome, revisit the fixture and repeat. Expect one JPEG under the managed folder and one PNG in My Drive. For Local verification, select both Local screenshot targets, turn off Drive for screenshots and press the shortcut once. Expect the same bytes in Downloads and Downloads/ReDown. Clear all screenshot choices and reload. The shortcut should produce no file.

Use only test material and an account authorized for these writes. End the fixture with **Ctrl+C**. Keep or remove the test files as appropriate.

## If anything fails

- **Providers** distinguishes Chrome sign-in, cancelled consent, client rejection, missing scope and the Drive account lookup. If `GOOGLE_ABOUT_NOT_FOUND` appears, the failure is at Drive About. There is no root metadata request in this version.
- **Connected** plus a folder error leaves General Cloud usable. Retry preparation in Providers. Check for moved folders, lost write access, duplicate marked folders or storage quota. A same-named folder alone cannot establish ownership.
- **History → Refresh** checks outstanding results. An uncertain upload might already exist. Inspect Drive before saving again. A missing shortcut can be assigned from Screenshots. For source failures, repeat with a direct fixture JPEG.
- For a report, include Chrome version, extension version and ID, action, selected locations, the exact error code, and the History outcome. Omit tokens, private URLs, account identifiers and original files. No profile reset is necessary.
