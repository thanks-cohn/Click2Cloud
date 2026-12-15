# AS-IS decisions and dependency crosswalk

Mini src at bda696562e678a5099308e6f0a7c40011d8c5b06. IF fields all match (array means any listed value), THEN first row wins, ELSE advance. Last row suppresses. All explicit matches default on in a loaded Shelf, no closed box. Worker rows additionally drive protected toolbar in both contexts. Closed off denotes proposed opt-in pop-out only. See JSON for exact multiline inline templates, class and reasons.

|Order / ID|Condition|Output|Severity / ms|Origin|Class|
|---|---|---|---|---|---|
|1 busy|{"type": "admission", "code": ["SAVE_QUEUE_FULL", "JOURNAL_CAPACITY"]}|Save queue full. Wait for pending saves and try again.|warning 6500|notifications.mjs:10 worker.mjs:71-78|admitted|
|2 rate|{"type": "admission", "code": "USER_RATE_LIMIT"}|Action limit reached. Check Concurrency in Settings.|warning 6500|notifications.mjs:11 worker.mjs:71-78|automation|
|3 declined|{"type": "admission"}|Could not record the save. Check extension storage and History.|error 8000|notifications.mjs:12 worker.mjs:71-78|uncertain|
|4 empty|{"type": "save", "code": "SCREENSHOT_DESTINATION_DISABLED"}|Choose a destination in Screenshots first.|warning 6500|notifications.mjs:13 operations.mjs:113-143 → worker.mjs:53-57|admitted|
|5 no-rule|{"type": "save", "code": "SCREENSHOT_NO_MATCHING_RULES"}|No screenshot rule matches this page and shortcut.|info 4000|notifications.mjs:14 operations.mjs:113-143 → worker.mjs:53-57|admitted|
|6 pacing|{"type": "save", "code": "SCREENSHOT_CAPTURE_BUSY"}|Capture busy. Try the shortcut again in a moment.|warning 6500|notifications.mjs:15 operations.mjs:113-143 → worker.mjs:53-57|admitted|
|7 uncertain|{"type": "save", "state": "uncertain"}|Save unconfirmed. Check History before retrying.|warning 6500|notifications.mjs:16 operations.mjs:113-143 → worker.mjs:53-57|automation|
|8 pending|{"type": "save", "state": "pending"}|Saving… Check History for the result.|info 4000|notifications.mjs:17 operations.mjs:113-143 → worker.mjs:53-57|admitted|
|9 partial|{"type": "save", "state": "partial"}|Only some destinations saved. Check History.|warning 6500|notifications.mjs:18 operations.mjs:113-143 → worker.mjs:53-57|admitted|
|10 captured|{"type": "save", "kind": "screenshot", "state": "complete"}|Screenshot saved.|success 3000|notifications.mjs:19 operations.mjs:113-143 → worker.mjs:53-57|automation|
|11 saved|{"type": "save", "kind": "native", "state": "complete"}|File saved.|success 3000|notifications.mjs:20 operations.mjs:113-143 → worker.mjs:53-57|automation|
|12 capture-failed|{"type": "save", "kind": "screenshot", "state": ["failed", "rejected"]}|Screenshot failed. See History for details.|error 8000|notifications.mjs:21 operations.mjs:113-143 → worker.mjs:53-57|automation|
|13 save-failed|{"type": "save", "kind": "native", "state": ["failed", "rejected"]}|File not saved. Check History for details.|error 8000|notifications.mjs:22 operations.mjs:113-143 → worker.mjs:53-57|automation|
|14 dropbox-folder-warning|{"type": "dropbox.connect", "folderError": true}|Dropbox connected. Review folder status in Providers.|warning 6500|notifications.mjs:23 shelf.mjs:451-474|admitted|
|15 onedrive-folder-warning|{"type": "onedrive.connect", "folderError": true}|OneDrive connected. Review folder status in Providers.|warning 6500|notifications.mjs:24 shelf.mjs:451-474|admitted|
|16 dropbox-connect|{"type": "dropbox.connect"}|Dropbox connected.|success 3000|notifications.mjs:25 shelf.mjs:451-474|admitted|
|17 onedrive-connect|{"type": "onedrive.connect"}|OneDrive connected.|success 3000|notifications.mjs:26 shelf.mjs:451-474|admitted|
|18 dropbox-disconnect|{"type": "dropbox.disconnect"}|Dropbox session removed.|info 4000|notifications.mjs:27 shelf.mjs:451-474|admitted|
|19 onedrive-disconnect|{"type": "onedrive.disconnect"}|OneDrive session removed.|info 4000|notifications.mjs:28 shelf.mjs:451-474|admitted|
|20 dropbox-folder|{"type": "dropbox.folder"}|Dropbox folder ready.|success 3000|notifications.mjs:29 shelf.mjs:451-474|admitted|
|21 onedrive-folder|{"type": "onedrive.folder"}|OneDrive folder ready.|success 3000|notifications.mjs:30 shelf.mjs:451-474|admitted|
|22 dropbox-error|{"type": "error", "action": "dropbox.connect"}|Dropbox sign-in incomplete. See Providers.|warning 6500|notifications.mjs:31 shelf.mjs:334,468,509|admitted|
|23 onedrive-error|{"type": "error", "action": "onedrive.connect"}|OneDrive sign-in incomplete. See Providers.|warning 6500|notifications.mjs:32 shelf.mjs:334,468,509|admitted|
|24 login-folder|{"type": "google.connect", "folderError": true}|Drive connected. Retry folder setup in Providers.|warning 6500|notifications.mjs:33 shelf.mjs:451-474|admitted|
|25 folder-failed|{"folderError": true}|Cloud folder unavailable. Retry in Providers.|warning 6500|notifications.mjs:34 shelf.mjs:367-467|uncertain|
|26 menu-pending|{"menuReady": false}|Setting saved. Refresh History to retry the Chrome menu.|warning 6500|notifications.mjs:35 shelf.mjs:367-467|uncertain|
|27 login|{"type": "google.connect"}|Google Drive connected.|success 3000|notifications.mjs:36 shelf.mjs:451-474|automation|
|28 logout|{"type": "google.disconnect"}|Google Drive disconnected.|info 4000|notifications.mjs:37 shelf.mjs:451-474|admitted|
|29 folder|{"type": "google.folder"}|Drive folder ready.|success 3000|notifications.mjs:38 shelf.mjs:451-474|admitted|
|30 choice|{"type": "destinations.set"}|Destination updated.|success 3000|notifications.mjs:39 shelf.mjs:426-446|automation|
|31 routing|{"type": "screenshot.rules"}|Screenshot routing updated.|success 3000|notifications.mjs:40 shelf.mjs:426-446|admitted|
|32 debug|{"type": "debug.set"}|Debug preference saved.|success 3000|notifications.mjs:41 shelf.mjs:426-446|admitted|
|33 preview|{"type": "manifest.preview"}|Preview loaded. Review it before applying.|info 4000|notifications.mjs:42 shelf.mjs:357-389|admitted|
|34 unchanged|{"type": "manifest.apply", "unchanged": true}|Manifest already active.|info 4000|notifications.mjs:43 shelf.mjs:357-389|uncertain|
|35 applied|{"type": "manifest.apply"}|Manifest applied.|success 3000|notifications.mjs:44 shelf.mjs:357-389|automation|
|36 undo|{"type": "manifest.undo"}|Previous configuration restored.|success 3000|notifications.mjs:45 shelf.mjs:357-389|admitted|
|37 discard|{"type": "manifest.discard"}|Preview discarded.|info 4000|notifications.mjs:46 shelf.mjs:357-389|admitted|
|38 omitted|{"type": "manifest.export", "omitted": true}|Export omits unbound cloud choices. Connect and export again to include them.|warning 6500|notifications.mjs:47 shelf.mjs:357-389|uncertain|
|39 export|{"type": "manifest.export"}|Manifest download requested.|info 4000|notifications.mjs:48 shelf.mjs:357-389|admitted|
|40 sign-in-failed|{"type": "error", "action": "google.connect"}|Could not connect. Check the Drive status in Providers.|error 8000|notifications.mjs:49 shelf.mjs:334,468,509|admitted|
|41 folder-retry|{"type": "error", "action": "google.folder"}|Folder setup failed. See Providers for details.|error 8000|notifications.mjs:50 shelf.mjs:334,468,509|admitted|
|42 stale|{"type": "error", "code": ["CONFIG_REVISION_CHANGED", "PREVIEW_UNAVAILABLE"]}|Settings changed or the preview expired. Load the file again.|warning 6500|notifications.mjs:51 shelf.mjs:334,468,509|uncertain|
|43 draft|{"type": "error", "code": "PREVIEW_ALREADY_STAGED"}|Apply or discard the pending preview first.|warning 6500|notifications.mjs:52 shelf.mjs:334,468,509|uncertain|
|44 invalid|{"type": "error", "action": "manifest.preview"}|Cannot preview this file. Check its JSON and manifest format.|error 8000|notifications.mjs:53 shelf.mjs:334,468,509|uncertain|
|45 error|{"type": "error"}|Could not finish this action. Try again.|error 8000|notifications.mjs:54 shelf.mjs:334,468,509|uncertain|
|46 None|{}|None|None 0|notifications.mjs:55 decide:58-62|suppression|
| code.CONFIG_REVISION_CHANGED|"explain / History if code = CONFIG_REVISION_CHANGED else raw code · 138,209,255,266"|Inline errors · Configuration changed. Upload or preview the file again.| |shelf.mjs:26 |protected|
| code.PREVIEW_UNAVAILABLE|"explain / History if code = PREVIEW_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · The preview expired or was replaced. Upload or preview it again.| |shelf.mjs:27 |protected|
| code.PREVIEW_ALREADY_STAGED|"explain / History if code = PREVIEW_ALREADY_STAGED else raw code · 138,209,255,266"|Inline errors · Apply or discard the existing preview in Settings first.| |shelf.mjs:28 |protected|
| code.MANIFEST_SIZE|"explain / History if code = MANIFEST_SIZE else raw code · 138,209,255,266"|Inline errors · Choose a JSON document no larger than 2 MiB.| |shelf.mjs:29 |protected|
| code.MANIFEST_INVALID|"explain / History if code = MANIFEST_INVALID else raw code · 138,209,255,266"|Inline errors · Check the selected Manifest format and field.| |shelf.mjs:30 |protected|
| code.MANIFEST_ACTIVATION_UNAVAILABLE|"explain / History if code = MANIFEST_ACTIVATION_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · The staged Manifest contains an unavailable capability.| |shelf.mjs:31 |protected|
| code.DROPBOX_LOGIN_TIMEOUT|"explain / History if code = DROPBOX_LOGIN_TIMEOUT else raw code · 138,209,255,266"|Inline errors · Sign-in timed out. Close the old sign-in window before retrying.| |shelf.mjs:32 |protected|
| code.DROPBOX_CALLBACK_INVALID|"explain / History if code = DROPBOX_CALLBACK_INVALID else raw code · 138,209,255,266"|Inline errors · Invalid Dropbox response. Close other sign-in windows and reconnect.| |shelf.mjs:33 |protected|
| code.DROPBOX_TOKEN_REJECTED|"explain / History if code = DROPBOX_TOKEN_REJECTED else raw code · 138,209,255,266"|Inline errors · Dropbox did not grant offline access. Review app access and reconnect.| |shelf.mjs:34 |protected|
| code.DROPBOX_CANCELLED|"explain / History if code = DROPBOX_CANCELLED else raw code · 138,209,255,266"|Inline errors · Sign-in cancelled. Connect again when ready.| |shelf.mjs:35 |protected|
| code.DROPBOX_RECONNECT|"explain / History if code = DROPBOX_RECONNECT else raw code · 138,209,255,266"|Inline errors · Connect the original Dropbox account again.| |shelf.mjs:36 |protected|
| code.DROPBOX_SCOPE_REQUIRED|"explain / History if code = DROPBOX_SCOPE_REQUIRED else raw code · 138,209,255,266"|Inline errors · Enable account, file metadata and write permissions for the Dropbox app and reconnect.| |shelf.mjs:37 |protected|
| code.DROPBOX_WINDOW_FAILED|"explain / History if code = DROPBOX_WINDOW_FAILED else raw code · 138,209,255,266"|Inline errors · Chrome could not complete sign-in. Check the network and registered Dropbox redirect.| |shelf.mjs:38 |protected|
| code.DROPBOX_CONFIG_REQUIRED|"explain / History if code = DROPBOX_CONFIG_REQUIRED else raw code · 138,209,255,266"|Inline errors · Check the Dropbox app registration and extension ID.| |shelf.mjs:39 |protected|
| code.DROPBOX_AUTH_CHANGED|"explain / History if code = DROPBOX_AUTH_CHANGED else raw code · 138,209,255,266"|Inline errors · Account or home changed. Reconnect the original account or forget the old session first.| |shelf.mjs:40 |protected|
| code.DROPBOX_NETWORK|"explain / History if code = DROPBOX_NETWORK else raw code · 138,209,255,266"|Inline errors · Dropbox is unreachable. Check the connection.| |shelf.mjs:41 |protected|
| code.DROPBOX_ROOT_UNAVAILABLE|"explain / History if code = DROPBOX_ROOT_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · Cannot verify Dropbox home. Check metadata permission.| |shelf.mjs:42 |protected|
| code.DROPBOX_STORAGE_FULL|"explain / History if code = DROPBOX_STORAGE_FULL else raw code · 138,209,255,266"|Inline errors · Dropbox is full. Free space before a new save.| |shelf.mjs:43 |protected|
| code.ONEDRIVE_LOGIN_TIMEOUT|"explain / History if code = ONEDRIVE_LOGIN_TIMEOUT else raw code · 138,209,255,266"|Inline errors · Sign-in timed out. Close the old sign-in window before retrying.| |shelf.mjs:44 |protected|
| code.ONEDRIVE_CALLBACK_INVALID|"explain / History if code = ONEDRIVE_CALLBACK_INVALID else raw code · 138,209,255,266"|Inline errors · Invalid OneDrive response. Close other sign-in windows and reconnect.| |shelf.mjs:45 |protected|
| code.ONEDRIVE_TOKEN_REJECTED|"explain / History if code = ONEDRIVE_TOKEN_REJECTED else raw code · 138,209,255,266"|Inline errors · OneDrive did not grant offline access. Review app access and reconnect.| |shelf.mjs:46 |protected|
| code.ONEDRIVE_CANCELLED|"explain / History if code = ONEDRIVE_CANCELLED else raw code · 138,209,255,266"|Inline errors · Sign-in cancelled. Connect again when ready.| |shelf.mjs:47 |protected|
| code.ONEDRIVE_RECONNECT|"explain / History if code = ONEDRIVE_RECONNECT else raw code · 138,209,255,266"|Inline errors · Connect the original OneDrive account again.| |shelf.mjs:48 |protected|
| code.ONEDRIVE_SCOPE_REQUIRED|"explain / History if code = ONEDRIVE_SCOPE_REQUIRED else raw code · 138,209,255,266"|Inline errors · Allow Files.ReadWrite and User.Read at Microsoft and reconnect.| |shelf.mjs:49 |protected|
| code.ONEDRIVE_WINDOW_FAILED|"explain / History if code = ONEDRIVE_WINDOW_FAILED else raw code · 138,209,255,266"|Inline errors · Chrome could not complete sign-in. Check the network and registered OneDrive redirect.| |shelf.mjs:50 |protected|
| code.ONEDRIVE_CONFIG_REQUIRED|"explain / History if code = ONEDRIVE_CONFIG_REQUIRED else raw code · 138,209,255,266"|Inline errors · Check the Microsoft public client, redirect platform and https://ajppphdiamdobknpamcheohmdbdbeoal.chromiumapp.org/onedrive| |shelf.mjs:51 |protected|
| code.ONEDRIVE_AUTH_CHANGED|"explain / History if code = ONEDRIVE_AUTH_CHANGED else raw code · 138,209,255,266"|Inline errors · Account, drive or root changed. Reconnect the original account or forget the old session first.| |shelf.mjs:52 |protected|
| code.ONEDRIVE_TOKEN_EXPIRED|"explain / History if code = ONEDRIVE_TOKEN_EXPIRED else raw code · 138,209,255,266"|Inline errors · OneDrive rejected the session. Reconnect the same account.| |shelf.mjs:53 |protected|
| code.ONEDRIVE_ENDPOINT_INVALID|"explain / History if code = ONEDRIVE_ENDPOINT_INVALID else raw code · 138,209,255,266"|Inline errors · Microsoft returned an unsupported transfer address. Check the file in OneDrive.| |shelf.mjs:54 |protected|
| code.ONEDRIVE_PROOF_UNCERTAIN|"explain / History if code = ONEDRIVE_PROOF_UNCERTAIN else raw code · 138,209,255,266"|Inline errors · OneDrive metadata changed or is incomplete. Check the file and refresh History.| |shelf.mjs:55 |protected|
| code.ONEDRIVE_RECEIPT_UNCERTAIN|"explain / History if code = ONEDRIVE_RECEIPT_UNCERTAIN else raw code · 138,209,255,266"|Inline errors · The final receipt is incomplete. Check OneDrive and refresh History before saving again.| |shelf.mjs:56 |protected|
| code.ONEDRIVE_BYTES_MISMATCH|"explain / History if code = ONEDRIVE_BYTES_MISMATCH else raw code · 138,209,255,266"|Inline errors · The OneDrive bytes differ. Inspect the saved file and refresh History.| |shelf.mjs:57 |protected|
| code.ONEDRIVE_READBACK_UNAVAILABLE|"explain / History if code = ONEDRIVE_READBACK_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · Could not read the saved bytes. Check OneDrive and refresh History.| |shelf.mjs:58 |protected|
| code.ONEDRIVE_SESSION_EXPIRED|"explain / History if code = ONEDRIVE_SESSION_EXPIRED else raw code · 138,209,255,266"|Inline errors · Upload session expired. Inspect OneDrive and refresh History.| |shelf.mjs:59 |protected|
| code.ONEDRIVE_RANGE_UNCERTAIN|"explain / History if code = ONEDRIVE_RANGE_UNCERTAIN else raw code · 138,209,255,266"|Inline errors · OneDrive did not acknowledge the expected upload range.| |shelf.mjs:60 |protected|
| code.ONEDRIVE_DESTINATION_UNAVAILABLE|"explain / History if code = ONEDRIVE_DESTINATION_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · Check the connected OneDrive account and selected destination.| |shelf.mjs:61 |protected|
| code.ONEDRIVE_STORAGE_FAILED|"explain / History if code = ONEDRIVE_STORAGE_FAILED else raw code · 138,209,255,266"|Inline errors · Chrome could not confirm local session storage. Check the profile and reconnect.| |shelf.mjs:62 |protected|
| code.PROVIDER_PERMISSION|"explain / History if code = PROVIDER_PERMISSION else raw code · 138,209,255,266"|Inline errors · Check the selected account and its permission to access this location.| |shelf.mjs:63 |protected|
| code.ONEDRIVE_NETWORK|"explain / History if code = ONEDRIVE_NETWORK else raw code · 138,209,255,266"|Inline errors · OneDrive is unreachable. Check the connection.| |shelf.mjs:64 |protected|
| code.ONEDRIVE_ROOT_UNAVAILABLE|"explain / History if code = ONEDRIVE_ROOT_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · Cannot verify your OneDrive root. Check file permissions.| |shelf.mjs:65 |protected|
| code.ONEDRIVE_STORAGE_FULL|"explain / History if code = ONEDRIVE_STORAGE_FULL else raw code · 138,209,255,266"|Inline errors · OneDrive is full. Free space before a new save.| |shelf.mjs:66 |protected|
| code.PROVIDER_RATE_LIMIT|"explain / History if code = PROVIDER_RATE_LIMIT else raw code · 138,209,255,266"|Inline errors · The provider is throttling requests. Wait and review History.| |shelf.mjs:67 |protected|
| code.REDOWN_FOLDER_UNVERIFIED|"explain / History if code = REDOWN_FOLDER_UNVERIFIED else raw code · 138,209,255,266"|Inline errors · Check that /redown is a writable folder in the selected account.| |shelf.mjs:68 |protected|
| code.GOOGLE_ABOUT_NOT_FOUND|"explain / History if code = GOOGLE_ABOUT_NOT_FOUND else raw code · 138,209,255,266"|Inline errors · Drive account lookup returned 404. Check the signed-in Chrome profile and Drive availability.| |shelf.mjs:69 |protected|
| code.GOOGLE_OBJECT_NOT_FOUND|"explain / History if code = GOOGLE_OBJECT_NOT_FOUND else raw code · 138,209,255,266"|Inline errors · Drive could not find the requested file or folder. Check History and retry folder setup.| |shelf.mjs:70 |protected|
| code.GOOGLE_ACTOR_UNVERIFIED|"explain / History if code = GOOGLE_ACTOR_UNVERIFIED else raw code · 138,209,255,266"|Inline errors · Drive did not identify the account. Check Chrome sign-in and reconnect.| |shelf.mjs:71 |protected|
| code.GOOGLE_REGISTRATION_REQUIRED|"explain / History if code = GOOGLE_REGISTRATION_REQUIRED else raw code · 138,209,255,266"|Inline errors · This experimental build has no registered Google Drive client.| |shelf.mjs:72 |protected|
| code.GOOGLE_CHROME_SIGN_IN|"explain / History if code = GOOGLE_CHROME_SIGN_IN else raw code · 138,209,255,266"|Inline errors · Sign in to the intended Chrome profile, then select Connect.| |shelf.mjs:73 |protected|
| code.GOOGLE_CLIENT_REJECTED|"explain / History if code = GOOGLE_CLIENT_REJECTED else raw code · 138,209,255,266"|Inline errors · Chrome rejected the OAuth client. Check the installed ReDown extension ID.| |shelf.mjs:74 |protected|
| code.GOOGLE_CONSENT_CANCELLED|"explain / History if code = GOOGLE_CONSENT_CANCELLED else raw code · 138,209,255,266"|Inline errors · Google sign-in was cancelled. Select Connect to try again.| |shelf.mjs:75 |protected|
| code.GOOGLE_AUTH_REQUIRED|"explain / History if code = GOOGLE_AUTH_REQUIRED else raw code · 138,209,255,266"|Inline errors · Reconnect Google Drive to continue.| |shelf.mjs:76 |protected|
| code.GOOGLE_AUTH_CHANGED|"explain / History if code = GOOGLE_AUTH_CHANGED else raw code · 138,209,255,266"|Inline errors · The Google account changed. Connect the intended account again.| |shelf.mjs:77 |protected|
| code.GOOGLE_AUTH_TIMEOUT|"explain / History if code = GOOGLE_AUTH_TIMEOUT else raw code · 138,209,255,266"|Inline errors · Google sign-in timed out. Complete Chrome sign-in and retry.| |shelf.mjs:78 |protected|
| code.GOOGLE_ACCESS_DENIED|"explain / History if code = GOOGLE_ACCESS_DENIED else raw code · 138,209,255,266"|Inline errors · Google denied access to this file or folder. Check its permissions.| |shelf.mjs:79 |protected|
| code.GOOGLE_TOKEN_EXPIRED|"explain / History if code = GOOGLE_TOKEN_EXPIRED else raw code · 138,209,255,266"|Inline errors · The Google sign-in expired. Reconnect and retry a new save.| |shelf.mjs:80 |protected|
| code.GOOGLE_SCOPE_REQUIRED|"explain / History if code = GOOGLE_SCOPE_REQUIRED else raw code · 138,209,255,266"|Inline errors · Allow Google Drive file access in Chrome to connect.| |shelf.mjs:81 |protected|
| code.GOOGLE_QUEUE_FULL|"explain / History if code = GOOGLE_QUEUE_FULL else raw code · 138,209,255,266"|Inline errors · Drive is still processing earlier screenshots. Retry the Drive save after they finish.| |shelf.mjs:82 |protected|
| code.GOOGLE_QUOTA|"explain / History if code = GOOGLE_QUOTA else raw code · 138,209,255,266"|Inline errors · Google Drive reached a storage or request limit. Check storage or try again later.| |shelf.mjs:83 |protected|
| code.GOOGLE_NETWORK|"explain / History if code = GOOGLE_NETWORK else raw code · 138,209,255,266"|Inline errors · Google Drive could not be reached. Check the connection and retry.| |shelf.mjs:84 |protected|
| code.GOOGLE_PROVIDER_UNAVAILABLE|"explain / History if code = GOOGLE_PROVIDER_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · Google Drive is temporarily unavailable. Try again later.| |shelf.mjs:85 |protected|
| code.GOOGLE_FOLDER_UNVERIFIED|"explain / History if code = GOOGLE_FOLDER_UNVERIFIED else raw code · 138,209,255,266"|Inline errors · ReDown could not verify its managed Drive folder. Check that it is in My Drive and writable.| |shelf.mjs:86 |protected|
| code.GOOGLE_FOLDER_AMBIGUOUS|"explain / History if code = GOOGLE_FOLDER_AMBIGUOUS else raw code · 138,209,255,266"|Inline errors · Multiple eligible folders or incomplete results. Review managed folders before retrying.| |shelf.mjs:87 |protected|
| code.GOOGLE_DESTINATION_UNAVAILABLE|"explain / History if code = GOOGLE_DESTINATION_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · The selected Google Drive destination is unavailable. Check Providers.| |shelf.mjs:88 |protected|
| code.SCREENSHOT_DESTINATION_DISABLED|"explain / History if code = SCREENSHOT_DESTINATION_DISABLED else raw code · 138,209,255,266"|Inline errors · Choose a destination in Screenshots.| |shelf.mjs:89 |protected|
| code.SCREENSHOT_CAPTURE_BUSY|"explain / History if code = SCREENSHOT_CAPTURE_BUSY else raw code · 138,209,255,266"|Inline errors · Use the shortcut again once the current capture finishes.| |shelf.mjs:90 |protected|
| code.SCREENSHOT_DOCUMENT_CHANGED|"explain / History if code = SCREENSHOT_DOCUMENT_CHANGED else raw code · 138,209,255,266"|Inline errors · The active page changed before capture. Use the shortcut again on the intended page.| |shelf.mjs:91 |protected|
| code.SAVE_QUEUE_FULL|"explain / History if code = SAVE_QUEUE_FULL else raw code · 138,209,255,266"|Inline errors · The save queue is full. Retry after pending saves finish.| |shelf.mjs:92 |protected|
| code.DOWNLOAD_DISK_FULL|"explain / History if code = DOWNLOAD_DISK_FULL else raw code · 138,209,255,266"|Inline errors · The download stopped because the destination disk is full.| |shelf.mjs:93 |protected|
| code.DOWNLOAD_CANCELLED|"explain / History if code = DOWNLOAD_CANCELLED else raw code · 138,209,255,266"|Inline errors · The download was cancelled in Chrome.| |shelf.mjs:94 |protected|
| code.SOURCE_UNSUPPORTED|"explain / History if code = SOURCE_UNSUPPORTED else raw code · 138,209,255,266"|Inline errors · Choose an HTTP or HTTPS file in the current frame.| |shelf.mjs:95 |protected|
| code.DOWNLOAD_URL_UNAVAILABLE|"explain / History if code = DOWNLOAD_URL_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · Chrome did not expose source evidence. Check the saved file in Chrome Downloads.| |shelf.mjs:96 |protected|
| code.DOWNLOAD_ITEM_UNAVAILABLE|"explain / History if code = DOWNLOAD_ITEM_UNAVAILABLE else raw code · 138,209,255,266"|Inline errors · Chrome did not return the download item. Check Chrome Downloads.| |shelf.mjs:97 |protected|
| inline.loading|"busy or pending, reduced motion"|Inline state · function renderLoading() {   const loading = $('loading');   const pending = Object.values(state?.capacity?.pending ?? {}).some(Boolean) &#124;&#124; | |shelf.mjs:109-125 |protected|
| inline.request|"error, raw fallback + field"|Inline state ·   const response = await chrome.runtime.sendMessage(console ? { surface: 'console', request: message } : message);   if (!response?.ok &#124;&#124; re| |shelf.mjs:130-139 |protected|
| inline.manifest|"menu or screenshot witness"|Inline state ·     const { revision, preview, undo, activeRules } = state.config[kind];     const assigned = state.assignments.map(item => item.shortcut).f| |shelf.mjs:144-155 |protected|
| inline.draft|"preview exists"|Inline state ·     if (preview) {       const expired = preview.expires < Date.now();       const description = expired ? 'Preview expired. Choose the file| |shelf.mjs:158-168 |protected|
| inline.history|"page and operation"|Inline state ·   $('history-pages').hidden = pages === 1;   $('history-prev').disabled = historyPage === 1;   $('history-next').disabled = historyPage === | |shelf.mjs:180-197 |protected|
| inline.receipt|"per output and proof"|Inline state ·       const line = document.createElement('div');       line.dataset.outputId = output.id;       const evidence = {         'browser-source-| |shelf.mjs:199-236 |protected|
| inline.cloud|"Dropbox / OneDrive"|Inline state ·   for (const [provider,label] of [['dropbox','Dropbox'],['onedrive','OneDrive']]) {     const home = provider === 'onedrive' ? 'Drive root' | |shelf.mjs:244-258 |protected|
| inline.drive|"Google"|Inline state ·   const connected = state.google.state === 'connected';   $('drive-card').classList.toggle('disconnected', !connected);   $('drive-state').c| |shelf.mjs:260-274 |protected|
| inline.selection|"manifest and destination state"|Inline state ·   const { providerDefaults, hasManifest, activeRules } = state.config.screenshot;   $('toggle-rules').hidden = !hasManifest;   $('toggle-rul| |shelf.mjs:275-291 |protected|
| inline.assignment|"shortcut, capacity and version"|Inline state ·   $('version').textContent = state.version;   renderManifests();   renderActivity();   renderProviders();   renderLoading();   $('debug-mode| |shelf.mjs:309-324 |protected|
| inline.file|"file selection"|Inline state ·     const file = input.files[0];     input.value = '';     if (!file) return;     $(kind + '-selected').textContent = file.name;| |shelf.mjs:356-359 |protected|
| inline.command|"debug enabled and command response"|Inline state ·  $('command-form').addEventListener('submit', event => {   event.preventDefault();   void perform(async () => {     const target = $('comman| |shelf.mjs:402-418 |protected|
| reports.mjs.27|"on enclosing handler / state update"|Diagnostics ·       $('settings-key').textContent = 'Settings · ' + key;| |reports.mjs:27 |protected|
| reports.mjs.37|"on enclosing handler / state update"|Diagnostics ·     $('record-error').textContent = /^[A-Z_]+$/.test(e.message) ? e.message : 'RECORDING_UNAVAILABLE';| |reports.mjs:37 |protected|
| reports.mjs.42|"on enclosing handler / state update"|Diagnostics ·       $('record-counts').textContent = '';| |reports.mjs:42 |protected|
| reports.mjs.47|"on enclosing handler / state update"|Diagnostics ·     $('record-counts').textContent = [       new Date(s.startedAt).toISOString(),       Math.floor((now - s.startedAt) / 1000) +         ' s| |reports.mjs:47 |protected|
| reports.mjs.70|"on enclosing handler / state update"|Diagnostics ·     $('record-state').textContent = value.failure       ? 'Incomplete/Error'       : (s?.state ?? 'Ready to record') + (s?.gaps ? ' · gaps' | |reports.mjs:70 |protected|
| reports.mjs.116|"on enclosing handler / state update"|Diagnostics ·     $('record-error').textContent = '';| |reports.mjs:116 |protected|
| reports.mjs.154|"on enclosing handler / state update"|Diagnostics ·         $('record-error').textContent =           (stream ? 'Saved' : 'Export requested') + ' · ' + new Date().toISOString();| |reports.mjs:154 |protected|
| reports.mjs.204|"on enclosing handler / state update"|Diagnostics ·       windowButton.textContent = labels[state] + ' Console';| |reports.mjs:204 |protected|
| reports.mjs.206|"on enclosing handler / state update"|Diagnostics ·       if (action !== 'state') $('console-error').textContent = '';| |reports.mjs:206 |protected|
| reports.mjs.209|"on enclosing handler / state update"|Diagnostics ·       $('console-error').textContent = 'Console unavailable · ' + error.message;| |reports.mjs:209 |protected|
| rate-ui.mjs.47|"on enclosing handler / state update"|Settings ·         note.textContent = text;| |rate-ui.mjs:47 |protected|
| rate-ui.mjs.50|"on enclosing handler / state update"|Settings ·         note.textContent = 'Enter positive whole actions and a positive finite time.';| |rate-ui.mjs:50 |protected|
| rate-ui.mjs.64|"on enclosing handler / state update"|Settings ·         status.textContent = ' Saved';| |rate-ui.mjs:64 |protected|
| rate-ui.mjs.66|"on enclosing handler / state update"|Settings ·         status.textContent = ' Storage unavailable';| |rate-ui.mjs:66 |protected|
| rate-ui.mjs.70|"on enclosing handler / state update"|Settings ·       status.textContent = '';| |rate-ui.mjs:70 |protected|
| rate-ui.mjs.80|"on enclosing handler / state update"|Settings ·       status.textContent = ' Storage unavailable';| |rate-ui.mjs:80 |protected|
| observation-ui.mjs.35|"on enclosing handler / state update"|Diagnostics ·     button.textContent = s.mode;| |observation-ui.mjs:35 |protected|
| observation-ui.mjs.37|"on enclosing handler / state update"|Diagnostics ·     button.title = s.sessionId;| |observation-ui.mjs:37 |protected|
| observation-ui.mjs.38|"on enclosing handler / state update"|Diagnostics ·     status.textContent = [       s.storageError,       s.gaps ? s.gaps + ' gaps' : '',       s.evicted ? s.evicted + ' evicted' : '',     ] | |observation-ui.mjs:38 |protected|
| observation-ui.mjs.55|"on enclosing handler / state update"|Diagnostics ·         row.textContent = [           e.utc,           '#' + e.sequence,           e.producer,           e.phase,           e.provider,     | |observation-ui.mjs:55 |protected|
| observation-ui.mjs.80|"on enclosing handler / state update"|Diagnostics ·     status.textContent = 'Evidence unavailable · check storage';| |observation-ui.mjs:80 |protected|
| disclosures.mjs.9|"on enclosing handler / state update"|Settings ·     button.textContent = (expanded ? 'Collapse' : 'Expand') + ' All (Development)';| |disclosures.mjs:9 |protected|
| worker.mjs.54|"on enclosing handler / state update"|Diagnostics ·     emit('worker','notification',{kind:event.type,state:event.state,code:event.code,operationId:event.operationId});| |worker.mjs:54 |protected|
| worker.mjs.75|"on enclosing handler / state update"|Diagnostics ·       console.warn('ReDown', code);| |worker.mjs:75 |protected|
| worker.mjs.76|"on enclosing handler / state update"|Diagnostics ·       if (code==='USER_RATE_LIMIT') emit('worker','rejection',{code});| |worker.mjs:76 |protected|
| worker.mjs.138|"on enclosing handler / state update"|Diagnostics ·     emit('worker','input',{kind:'screenshot',stage:command});| |worker.mjs:138 |protected|
| worker.mjs.145|"on enclosing handler / state update"|Diagnostics ·     emit('worker','ticket',{state:ticket?'granted':'rejected',remainingMs:Math.max(0,nextCapture-Date.now())});| |worker.mjs:145 |protected|
| worker.mjs.148|"on enclosing handler / state update"|Diagnostics ·     const releaseCapture = () => { if (ticket && captureTicket === ticket) { captureTicket = undefined; emit('worker','ticket',{state:'relea| |worker.mjs:148 |protected|
| worker.mjs.154|"on enclosing handler / state update"|Diagnostics ·       emit('worker','snapshot',{revision:state.screenshot.revision,outputs:targets.length});| |worker.mjs:154 |protected|
| worker.mjs.170|"on enclosing handler / state update"|Diagnostics ·           (phase,data)=>emit('browser',phase,{...data,operationId}));| |worker.mjs:170 |protected|
| worker.mjs.192|"on enclosing handler / state update"|Diagnostics ·     emit('worker','input',{kind:'native',provider:lane,revision:Number(match[1])});| |worker.mjs:192 |protected|
| worker.mjs.254|"on enclosing handler / state update"|Diagnostics ·         if (action==='render') { emit('shelf','render',{stage:options.stage}); return; }| |worker.mjs:254 |protected|
| worker.mjs.273|"on enclosing handler / state update"|Diagnostics ·         if (/\.(set&#124;apply&#124;undo)$/.test(request?.operation)) emit('shelf','settings',{stage:request.operation,state:'confirmed'});| |worker.mjs:273 |protected|
| recorder.mjs.437|"on enclosing handler / state update"|Diagnostics ·   function emit(producer, phase, data = {}) {     try {       if (!factory &#124;&#124; (loaded && !view && !active())) return;| |recorder.mjs:437 |protected|
| operations.mjs.130|"on enclosing handler / state update"|Diagnostics ·     emit('operations','journal',{operationId:id,state,revision:result.revision,outputs:result.outputs.length});| |operations.mjs:130 |protected|
| operations.mjs.133|"on enclosing handler / state update"|Diagnostics ·       emit('operations','output',{operationId:id,outputId:o.id,provider:o.provider??'local',destination:o.position??'legacy',         filena| |operations.mjs:133 |protected|
| operations.mjs.140|"on enclosing handler / state update"|Diagnostics ·         emit('operations','terminal',{operationId:id,state,code:result.code,startedAt:result.started});| |operations.mjs:140 |protected|
| operations.mjs.210|"on enclosing handler / state update"|Diagnostics ·     emit('browser','api',{provider:'local',api:'downloads.search',operationId:row.id,outputId:output.id,       state:candidates?'returned':'| |operations.mjs:210 |protected|
| operations.mjs.264|"on enclosing handler / state update"|Diagnostics ·     emit('operations','dispatch',{provider:'local',operationId:row.id,outputId:output.id});| |operations.mjs:264 |protected|
| operations.mjs.274|"on enclosing handler / state update"|Diagnostics ·     emit('browser','api',{provider:'local',api:'downloads.download',operationId:row.id,outputId:output.id,       state:Number.isSafeInteger(| |operations.mjs:274 |protected|
| operations.mjs.305|"on enclosing handler / state update"|Diagnostics ·       emit('operations','dispatch',{provider:output.provider,operationId:row.id,outputId:output.id});| |operations.mjs:305 |protected|
| operations.mjs.322|"on enclosing handler / state update"|Diagnostics ·     emit('operations','attempt',{operationId,kind,lane,revision,pending:counts[lane]});| |operations.mjs:322 |protected|
| operations.mjs.325|"on enclosing handler / state update"|Diagnostics ·       emit('operations','rejection',{operationId,code:'SAVE_QUEUE_FULL'});| |operations.mjs:325 |protected|
| operations.mjs.358|"on enclosing handler / state update"|Diagnostics ·       emit('operations','admitted',{operationId,lane,pending:counts[lane],highWater:metrics.highWater});| |operations.mjs:358 |protected|
| operations.mjs.366|"on enclosing handler / state update"|Diagnostics ·           emit('operations','queue',{operationId,lane,startedAt:started,pending:counts[lane]});| |operations.mjs:366 |protected|
| operations.mjs.369|"on enclosing handler / state update"|Diagnostics ·           emit('operations','source',{operationId,startedAt:acquiring,revision:payload.revision,outputs:payload.claims.length});| |operations.mjs:369 |protected|
| operations.mjs.374|"on enclosing handler / state update"|Diagnostics ·           emit('operations','queue',{operationId,decodedBytes,bytes:heldBytes});| |operations.mjs:374 |protected|
| operations.mjs.452|"on enclosing handler / state update"|Diagnostics ·       emit('operations','rejection',{operationId,code:codeOf(error,'JOURNAL_UNAVAILABLE')});| |operations.mjs:452 |protected|
| operations.mjs.469|"on enclosing handler / state update"|Diagnostics ·     emit('operations','reconcile',{state:'begin',kind:includeCloud?'all':'local'});| |operations.mjs:469 |protected|
| operations.mjs.476|"on enclosing handler / state update"|Diagnostics ·     })().finally(() => { reconciling = null; emit('operations','reconcile',{state:'end',kind:'local'}); });| |operations.mjs:476 |protected|
| operations.mjs.485|"on enclosing handler / state update"|Diagnostics ·     })().finally(() => { remoteReconciliation = null; emit('operations','reconcile',{state:'end',kind:'cloud'}); });| |operations.mjs:485 |protected|
| markup.15|"when parent visible"|Inline labels · ReDown  LOCAL + DRIVE + DROPBOX + ONEDRIVE| |shelf.html:15 |protected|
| markup.23|"when parent visible"|Inline labels · Loading  .| |shelf.html:23 |protected|
| markup.29|"when parent visible"|Inline labels · Your save locations| |shelf.html:29 |protected|
| markup.33|"when parent visible"|Inline labels · Google Drive  Not connected| |shelf.html:33 |protected|
| markup.42|"when parent visible"|Inline labels · Dropbox  Not connected| |shelf.html:42 |protected|
| markup.52|"when parent visible"|Inline labels · OneDrive  Not connected| |shelf.html:52 |protected|
| markup.62|"when parent visible"|Inline labels · Local  Available| |shelf.html:62 |protected|
| markup.64|"when parent visible"|Inline labels · Files go to your Chrome downloads directory.| |shelf.html:64 |protected|
| markup.68|"when parent visible"|Inline labels · Google Cloud  Future concept   Coming soon| |shelf.html:68 |protected|
| markup.74|"when parent visible"|Inline labels · No recorded saves.| |shelf.html:74 |protected|
| markup.77|"when parent visible"|Inline labels · Prev    Next| |shelf.html:77 |protected|
| markup.84|"when parent visible"|Inline labels · Use a shortcut to send one capture to every checked location.| |shelf.html:84 |protected|
| markup.88|"when parent visible"|Inline labels · General Downloads Downloads| |shelf.html:88 |protected|
| markup.89|"when parent visible"|Inline labels · ReDown Folder Downloads/ReDown| |shelf.html:89 |protected|
| markup.92|"when parent visible"|Inline labels · General Cloud My Drive| |shelf.html:92 |protected|
| markup.93|"when parent visible"|Inline labels · ReDown Folder My Drive/redown| |shelf.html:93 |protected|
| markup.96|"when parent visible"|Inline labels · General Cloud Dropbox| |shelf.html:96 |protected|
| markup.97|"when parent visible"|Inline labels · ReDown Folder Dropbox/redown| |shelf.html:97 |protected|
| markup.100|"when parent visible"|Inline labels · General Cloud OneDrive| |shelf.html:100 |protected|
| markup.101|"when parent visible"|Inline labels · ReDown Folder OneDrive/redown| |shelf.html:101 |protected|
| markup.111|"when parent visible"|Inline labels · Screenshot Manifest| |shelf.html:111 |protected|
| markup.112|"when parent visible"|Inline labels · Upload Manifest  JSON| |shelf.html:112 |protected|
| markup.113|"when parent visible"|Inline labels · Checking| |shelf.html:113 |protected|
| markup.128|"when parent visible"|Inline labels · Settings .| |shelf.html:128 |protected|
| markup.133|"when parent visible"|Inline labels · Choose what appears when you right-click an image, link, audio or video.| |shelf.html:133 |protected|
| markup.136|"when parent visible"|Inline labels · General Downloads Downloads| |shelf.html:136 |protected|
| markup.137|"when parent visible"|Inline labels · ReDown Folder Downloads/ReDown| |shelf.html:137 |protected|
| markup.140|"when parent visible"|Inline labels · General Cloud My Drive| |shelf.html:140 |protected|
| markup.141|"when parent visible"|Inline labels · ReDown Folder My Drive/redown| |shelf.html:141 |protected|
| markup.144|"when parent visible"|Inline labels · General Cloud Dropbox| |shelf.html:144 |protected|
| markup.145|"when parent visible"|Inline labels · ReDown Folder Dropbox/redown| |shelf.html:145 |protected|
| markup.148|"when parent visible"|Inline labels · General Cloud OneDrive| |shelf.html:148 |protected|
| markup.149|"when parent visible"|Inline labels · ReDown Folder OneDrive/redown| |shelf.html:149 |protected|
| markup.154|"when parent visible"|Inline labels · Right-Click Manifest| |shelf.html:154 |protected|
| markup.155|"when parent visible"|Inline labels · Upload Manifest  JSON| |shelf.html:155 |protected|
| markup.156|"when parent visible"|Inline labels · Checking| |shelf.html:156 |protected|
| markup.170|"when parent visible"|Inline labels · Chrome Shortcuts| |shelf.html:170 |protected|
| markup.174|"when parent visible"|Inline labels · Concurrency  Fixed windows begin at first use and reset on worker restart. Pending work continues.| |shelf.html:174 |protected|
| markup.176|"when parent visible"|Inline labels · ›_  Debug Mode| |shelf.html:176 |protected|
| markup.183|"when parent visible"|Inline labels · Attempts, file outcomes and API results.| |shelf.html:183 |protected|
| markup.185|"when parent visible"|Inline labels · Includes decisions and queue measurements. Uses more memory and disk.| |shelf.html:185 |protected|
| markup.189|"when parent visible"|Inline labels · Blank duration uses 4 hours. Profile-wide, private file identifiers. Up to 8 reports and 20,000 events each. Detail limited after 16,000.| |shelf.html:189 |protected|
| markup.191|"when parent visible"|Inline labels · Ready to record| |shelf.html:191 |protected|
| markup.200|"when parent visible"|Inline labels · Advanced Commands — limited access| |shelf.html:200 |protected|
| markup.201|"when parent visible"|Inline labels · These tools support ReDown’s saving, configuration and diagnostics. Only documented commands are accepted.| |shelf.html:201 |protected|
| markup.202|"when parent visible"|Inline labels · No arbitrary code, shell commands, unrestricted network requests or access to OAuth tokens. Commands cannot bypass user consent, permissions| |shelf.html:202 |protected|
| markup.203|"when parent visible"|Inline labels · Google Drive access is limited to files authorized for ReDown. Debug Mode does not grant additional permissions.| |shelf.html:203 |protected|
| markup.220|"when parent visible"|Inline labels · Independent app for Local, Google Drive, Dropbox and OneDrive  Experimental| |shelf.html:220 |protected|
| portable.cardPulse|"validation / default comparison only"|Portable · const visualFlags = ['cardPulse', 'projectile', 'rapidClicks', 'toolbar', 'notifications', 'notificationMaster',| |menu-preferences.mjs:28 |schema|
| portable.projectile|"validation / default comparison only"|Portable · const visualFlags = ['cardPulse', 'projectile', 'rapidClicks', 'toolbar', 'notifications', 'notificationMaster',| |menu-preferences.mjs:28 |schema|
| portable.rapidClicks|"validation / default comparison only"|Portable · const visualFlags = ['cardPulse', 'projectile', 'rapidClicks', 'toolbar', 'notifications', 'notificationMaster',| |menu-preferences.mjs:28 |schema|
| portable.toolbar|"validation / default comparison only"|Portable · const visualFlags = ['cardPulse', 'projectile', 'rapidClicks', 'toolbar', 'notifications', 'notificationMaster',| |menu-preferences.mjs:28 |schema|
| portable.notifications|"validation / default comparison only"|Portable · const visualFlags = ['cardPulse', 'projectile', 'rapidClicks', 'toolbar', 'notifications', 'notificationMaster',| |menu-preferences.mjs:28 |schema|
| portable.notificationMaster|"validation / default comparison only"|Portable · const visualFlags = ['cardPulse', 'projectile', 'rapidClicks', 'toolbar', 'notifications', 'notificationMaster',| |menu-preferences.mjs:28 |schema|
| portable.welcome|"validation / default comparison only"|Portable · 'welcome', 'firstCloud', 'screenshotCaptured', 'storageFull', 'authorizeToSave', 'stillOpen', 'connectionLost',| |menu-preferences.mjs:29 |schema|
| portable.firstCloud|"validation / default comparison only"|Portable · 'welcome', 'firstCloud', 'screenshotCaptured', 'storageFull', 'authorizeToSave', 'stillOpen', 'connectionLost',| |menu-preferences.mjs:29 |schema|
| portable.screenshotCaptured|"validation / default comparison only"|Portable · 'welcome', 'firstCloud', 'screenshotCaptured', 'storageFull', 'authorizeToSave', 'stillOpen', 'connectionLost',| |menu-preferences.mjs:29 |schema|
| portable.storageFull|"validation / default comparison only"|Portable · 'welcome', 'firstCloud', 'screenshotCaptured', 'storageFull', 'authorizeToSave', 'stillOpen', 'connectionLost',| |menu-preferences.mjs:29 |schema|
| portable.authorizeToSave|"validation / default comparison only"|Portable · 'welcome', 'firstCloud', 'screenshotCaptured', 'storageFull', 'authorizeToSave', 'stillOpen', 'connectionLost',| |menu-preferences.mjs:29 |schema|
| portable.stillOpen|"validation / default comparison only"|Portable · 'welcome', 'firstCloud', 'screenshotCaptured', 'storageFull', 'authorizeToSave', 'stillOpen', 'connectionLost',| |menu-preferences.mjs:29 |schema|
| portable.connectionLost|"validation / default comparison only"|Portable · 'welcome', 'firstCloud', 'screenshotCaptured', 'storageFull', 'authorizeToSave', 'stillOpen', 'connectionLost',| |menu-preferences.mjs:29 |schema|
| portable.welcomeHome|"validation / default comparison only"|Portable · 'welcomeHome', 'debugPopups', 'notificationsWhileOpen', 'notificationHover'];| |menu-preferences.mjs:30 |schema|
| portable.debugPopups|"validation / default comparison only"|Portable · 'welcomeHome', 'debugPopups', 'notificationsWhileOpen', 'notificationHover'];| |menu-preferences.mjs:30 |schema|
| portable.notificationsWhileOpen|"validation / default comparison only"|Portable · 'welcomeHome', 'debugPopups', 'notificationsWhileOpen', 'notificationHover'];| |menu-preferences.mjs:30 |schema|
| portable.notificationHover|"validation / default comparison only"|Portable · 'welcomeHome', 'debugPopups', 'notificationsWhileOpen', 'notificationHover'];| |menu-preferences.mjs:30 |schema|
| portable.debugPopupChoice|"validation / default comparison only"|Portable · debugPopupChoice: oneOf(true, false, 'default'), notificationStyle: oneOf('classic', 'cloud'),| |menu-preferences.mjs:32 |schema|
| portable.notificationStyle|"validation / default comparison only"|Portable · debugPopupChoice: oneOf(true, false, 'default'), notificationStyle: oneOf('classic', 'cloud'),| |menu-preferences.mjs:32 |schema|
| portable.notificationPosition|"validation / default comparison only"|Portable · notificationPosition: oneOf('center', 'bottom-right'), notificationSize: oneOf('small', 'standard', 'large'),| |menu-preferences.mjs:33 |schema|
| portable.notificationSize|"validation / default comparison only"|Portable · notificationPosition: oneOf('center', 'bottom-right'), notificationSize: oneOf('small', 'standard', 'large'),| |menu-preferences.mjs:33 |schema|
| portable.speed|"validation / default comparison only"|Portable · speed: oneOf('slow', 'normal', 'fast'), colors: oneOf('random', 'theme')| |menu-preferences.mjs:34 |schema|
| portable.colors|"validation / default comparison only"|Portable · speed: oneOf('slow', 'normal', 'fast'), colors: oneOf('random', 'theme')| |menu-preferences.mjs:34 |schema|
| v4.verified-save|"donor only"|Base V4 · &#124; `verified-save` &#124; Independently verified Basic or R2 result, confirmed screenshot output, durable Local download or verified Local Upload | |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:17 |historical|
| v4.storage-full|"donor only"|Base V4 · &#124; `storage-full` &#124; Classified quota on Basic/R2/screenshot or local Chrome download, already recorded independently. Master and Storage Full| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:18 |historical|
| v4.welcome|"donor only"|Base V4 · &#124; `welcome` &#124; Install-only pending one-shot. Master and Welcome. &#124; Shelf Welcome artwork. Dismissal/withdrawal clears only presentation stat| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:19 |historical|
| v4.true-remote-welcome|"donor only"|Base V4 · &#124; `true-remote-welcome` &#124; Trusted Cloudflare first-use/initial-destination events in Remotes, with account/session and optional window ident| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:20 |historical|
| v4.first-cloud|"donor only"|Base V4 · &#124; `first-cloud` &#124; Armed one-shot on first independently verified eligible cloud, never Local. Master and Your First Cloud. &#124; Shelf feedback | |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:21 |historical|
| v4.screenshot-captured|"donor only"|Base V4 · &#124; `screenshot-captured` &#124; Structured confirmed-capture progress with current operation ID. Master and Screenshot Captured. Local transitiona| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:22 |historical|
| v4.authorize-to-save|"donor only"|Base V4 · &#124; `authorize-to-save`, `still-open` &#124; Existing provider authorization result or exact owned previous sign-in window condition. Master plus r| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:23 |historical|
| v4.still-open|"donor only"|Base V4 · &#124; `authorize-to-save`, `still-open` &#124; Existing provider authorization result or exact owned previous sign-in window condition. Master plus r| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:23 |historical|
| v4.connection-lost|"donor only"|Base V4 · &#124; `connection-lost` &#124; Exact Explorer connection-loss text and exact screenshot R2-unavailable condition. Master and Oh, Cloud! &#124; Standard or| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:24 |historical|
| v4.welcome-home|"donor only"|Base V4 · &#124; `welcome-home` &#124; Verified reconnect of the current Cloudflare login intent. Master and Welcome Home. &#124; Shelf footer for 10 s, selected exi| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:25 |historical|
| v4.configuration-saved|"donor only"|Base V4 · &#124; `configuration-saved` &#124; Exact existing configuration/native-menu success acknowledgement. Master and Success. &#124; Plain legacy Shelf footer,| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:26 |historical|
| v4.shelf-diagnostic|"donor only"|Base V4 · &#124; `shelf-diagnostic` &#124; Generic actionable status/error/progress, capture failure without branded classification, Basic fallback details, Exp| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:27 |historical|
| v4.preparing-worker|"donor only"|Base V4 · &#124; `preparing-worker` &#124; Retained scoped projection of live setup, Master and Debug. No production `begin` caller was found in the active tree| |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:28 |historical|
| v4.initialization-paused|"donor only"|Base V4 · &#124; `initialization-paused` &#124; Terminal background Cloudflare setup stop after retry decision is committed. Master and Debug. &#124; Fixed existing | |laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:29 |historical|
| v4.provider-hello|"ready + connected + authorized + READY"|Base V4 · Good to Go!| |extension/provider-hello-notification.mjs:1-9 |historical|
| consent|"authorization or permission prompt"|External · Chrome / provider owned| |manifest.json:18-37 |external|
| kit.restore|"unresolved marker or cleanup failure"|Research Kit · RESTORE_PENDING| |campaign13/acquire.py:2032-2071 |protected|
