# ReDown public review preparation

**Draft for owner review. Registration and submissions remain pending.** ReDown is an independent extension for saving a user-selected browser item or visible-tab screenshot to Local and, after separate setup, Google Drive.

## Data flow and draft disclosure

When you choose a save, ReDown requests the item from the current authorized browser context or captures the authorized visible tab. Local saves send the requested bytes and relative filename to the browser's Downloads API. That transfer does not need a Google account. Chrome controls the actual download location and any required browser prompt.

In a future registered build, selecting Google Connect invokes Chrome's consent flow. The only requested Drive scope is `https://www.googleapis.com/auth/drive.file`, which permits limited per-file access. If you select a Drive destination, ReDown sends the selected bytes, filename and the minimum metadata needed to place and verify that specific object. It checks scoped account identity, destination, object metadata, and file checksum or reads the object back to verify its bytes. It maintains a bounded local operation ledger, stores provider identifiers for the saved actor and exact managed folder, and uses Chrome's authorization cache. The extension does not write tokens, source payloads or resumable session URLs to its own persistent storage. Logging out clears the local connection and requests Chrome token-cache removal. Closing a connection does not delete previously saved files.

Manifests carry your chosen routing settings and can include provider account identifiers and website rules. They remain on your device unless you export and share them. Debug Mode makes limited diagnostic commands visible. Diagnostic command output excludes bearer tokens, raw source URLs and private file names. Operation History in the extension displays local basenames for your own review and is limited to recent entries.

## Qualification checklist

- Confirm the independent extension ID, exact Chrome OAuth configuration and browser-owned consent screen. Use the name **ReDown** consistently. Use separate test and release client registrations. Record the exact extension package and client setup in the review dossier.
- Verify the current scope classification, data access, Limited Use disclosure and verification requirements with Google. Determine OAuth review separately from Chrome Web Store review. Review official policy links in the [XII report](README.md#drive-grant-and-independent-review).
- Verify the exact shipped artwork, attribution, provider marks, publication rights and independent branding. The Ani-Lab prototype assets remain pending review. [Asset ledger](README.md#shelf-and-artwork)
- Separate consent and destination enablement. Verify explicit rejection, expiry, account change, logout, managed folder creation and publication readback against actual provider effects when authorized.
- Use the exact build in the review demo. Show the virgin Local save with the Shelf closed, both Manifest workflows, Local and permitted Drive routes, provider logout, the no-registered-client state, and then Debug Mode off, on and off. Demonstrate the limited commands and the absence of privilege change. Keep the Google Cloud teaser visibly future-only.
- Confirm exact packaged permissions and the no-remote-code boundary. Existing browser permissions cover selected-frame/visible-tab acquisition, native menus, browser Downloads, the Shelf and local preferences. `identity` enables browser-owned consent. `https://www.googleapis.com/*` allows only the adapter's fixed Google API origin. Within that origin the adapter builds scoped Drive endpoints and checks resumable session origin and path.
