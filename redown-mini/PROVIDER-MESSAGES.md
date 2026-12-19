# Customize ReDown provider messages

Edit [src/provider-messages.json](src/provider-messages.json). Change only the quoted message values; keep provider names and condition keys unchanged. Rebuild from the repository root with `node redown-mini/build.mjs`, then reload the unpacked extension in Chrome. The build already recursively copies runtime JSON and the original fonts and art; it includes this file without a new build flag.

| Condition | When it is shown |
| --- | --- |
| disconnected | Provider is not connected (including an unregistered profile). |
| connecting | Provider status is connecting. |
| connected | Account is connected; no higher-priority condition applies. |
| folderPending | Connected and managed-folder preparation is underway. |
| folderReady | Connected and folder is ready; for Google Drive, the folder must also be selected. |
| expired | The existing connection/folder problem is the provider's TOKEN_EXPIRED code. |
| error | Another existing connection problem or a selected-folder problem exists. |
| ready | Local is available, as before. |

The cloud keys are `google`, `dropbox`, and `onedrive`; Local uses `local.ready`. Errors take precedence over connecting, connected, and folder states. Unselected folder errors remain ignored as before. Save success/pending/failure notifications and history are deliberately not repurposed as provider status messages: that would add new runtime behavior. Card text is rendered as plain text, never HTML. Empty, missing, invalid or malformed entries fall back to short built-in wording without disrupting the shelf.

The original technical card details (including Google HTTP 401 and stage) remain visible in **Settings → Debug mode** when you return to Providers. Existing history, notifications, reports, diagnostics and console commands are unchanged.

Original artwork, logos, Finger Paint and Schoolbell fonts (with their original licenses) come from `freemium-attempt-1-graft-02` at `e80254e275ca8cb997e5f46609b7f1663be7c514`. The Sun/Moon toggle is a shelf-only day/night preference; it does not alter licensing, provider settings or save behavior.
