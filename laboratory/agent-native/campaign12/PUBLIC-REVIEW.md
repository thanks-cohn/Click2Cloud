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

## XII.1 registration and review

### Register an independent Chrome client

1. In the existing Google Cloud project, use **Google Auth Platform → Clients** (older navigation uses **APIs & Services → Credentials**). Compare Regular's Chrome OAuth client with its actual Application ID from the Console. Regular's installed key derives `ajppphdiamdobknpamcheohmdbdbeoal`. A Chrome Extension client is tied to its Application ID. The installed Regular grant offers no independent Mini grant. Confirm the existing project owns the compatible client or create a new **Chrome Extension** client in that same project after owner authorization. [Chrome OAuth client documentation source](https://github.com/GoogleChrome/developer.chrome.com/blob/51dd7dd5d510ed85d86f5a91cb8fde50b62351c7/site/en/docs/extensions/mv3/tut_oauth/index.md)
2. For a stable identity that can also become a Store release, use a separate owner-controlled Chrome Web Store item and obtain its Application ID and DER Base64 public key from the item's Package view after an authorized draft upload. Match the manifest key to that exact item. A key or item from Regular cannot supply independent identity. For a disposable test-only identity, an owner-generated RSA public key is sufficient for the local build, with separate test client and identity. Never place a private signing key or OAuth client secret in this project. [Chrome manifest key](https://developer.chrome.com/docs/extensions/reference/manifest/key)
3. Enable Drive API for the designated project. Under **Clients → Create Client → Chrome Extension**, enter the label `ReDown Standalone` (or `ReDown Standalone Test`) and paste the independent 32-letter Application ID. Choose a separate registered test item/client for consent testing. In **Data Access** request only `https://www.googleapis.com/auth/drive.file`. For test access, set the audience appropriately and add only approved test users. Confirm the current scope classification before submission. [Drive scope requirements](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
4. Save the following exact shape in an owner-controlled file outside the repo. Replace both placeholders and the public key. The app derives production behavior from the generated manifest alone.

   ```json
   {
     "schemaVersion": 1,
     "clientId": "<Google Chrome Extension OAuth client ID>",
     "extensionId": "<independent Chrome Application ID>",
     "publicKey": "<Base64 DER SPKI public key>"
   }
   ```

5. Build with the [registered Windows commands](PILOT.md#xii1-pilot). Check the installed ID, manifest version and exact scope with the generated receipt before any permitted consent test. A replacement client invalidates prior local Google readiness and cached tokens. Previously unsettled results remain scoped to their old authority. If bringing over Local preferences from the other identity, export and explicitly apply the two Manifests in the new identity. Unsettled receipts and any provider grants belong to their original profile.

### OAuth branding gate

- Configure **Branding** as ReDown, with an approved logo and support address `developer@tinker.services` only after the project verifies it is eligible. Use a real, public home and privacy policy and verify ownership of the corresponding domains. Their URLs and ownership evidence are still pending.
- Check Google OAuth verification for the selected audience, requested scopes, project, branding and terms. Use the actual tested consent surface and draft data flow above in the current verification materials. Declare the per-file scope and purpose, saved receipt metadata, handling of exports, Chrome-owned token cache, clearing of local state, and provider revocation routes. A logout removes the local saved grant and asks Chrome to clear its token cache. Revocation of the underlying Google grant is a separate account action.
- Chrome's published OAuth and review source was available from its pinned official repository. Direct fetch of live Google Cloud identity, Google API and trademark policy pages was denied by the environment's network policy. Confirm current Google Cloud requirements in the actual owner Console. [OAuth policies](https://developers.google.com/identity/protocols/oauth2/policies) · [Google API user data policy](https://developers.google.com/terms/api-services-user-data-policy) · [Google Auth Platform branding](https://support.google.com/cloud/answer/13461325)

### Chrome Web Store gate

- Review the ZIP for the exact matched item and release package. Verify least privilege, bundled code and the actual controlled debug commands. Maintain the user-facing privacy policy, data-use disclosures, contact, authentic rights-cleared artwork, tested listing screenshots and accurate Google Drive and Google Cloud descriptions.
- Attach the exact upload hash to review notes, run the approved installed and physical fixture, and make real Google tests a separate account authorization. The project, client binding, authorized domains, privacy policy, rights and installed evidence are still open. [Chrome Web Store review source](https://github.com/GoogleChrome/developer.chrome.com/blob/51dd7dd5d510ed85d86f5a91cb8fde50b62351c7/site/en/docs/webstore/review-process/index.md) · [Manifest V3 policy source](https://github.com/GoogleChrome/developer.chrome.com/blob/51dd7dd5d510ed85d86f5a91cb8fde50b62351c7/site/en/docs/webstore/program-policies/mv3-requirements/index.md)
