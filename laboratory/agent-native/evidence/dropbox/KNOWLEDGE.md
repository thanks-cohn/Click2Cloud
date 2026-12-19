# Dropbox in ReDown Mini 0.1.14

## Where the behavior came from

Mini starts at 854944c1e8e4e850f939bc90cabf9ea3ac5f87ed. The protected base-v4 tag peels to fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4. Both manifest public keys compare equal. Keep the unpacked ID ajppphdiamdobknpamcheohmdbdbeoal. A different ID changes the callback, even with the right Dropbox app key.

| Base V4 source | Mini destination and decision |
|---|---|
| src/basic/config.js CONFIG and lib/auth.js pkce, exchange, oauthToken, probe | redown-mini/src/dropbox.mjs uses the existing public client and S256 offline grant. Scope and home checks survive. Mini has its own trusted storage, disconnect generation and UI state. No implicit import of another installation's credentials. |
| src/basic/providers/index.js dropboxHash, dropboxConflict, findDropboxFolder, createDropboxFolder, dropbox, proveDropbox, reconcileDropbox | dropbox-upload.mjs keeps byte-only uploads, home-relative folder lookup and ID-bound commit. Mini owns operation names, admission and durable stage changes. |
| src/basic/host.mjs createBasicHost, lib/coordinator.js and lib/destinations.js | worker.mjs, operations.mjs and destinations.mjs already own the Chrome listeners, planning and recovery. Running a second coordinator or menu registrar would duplicate ownership. |
| Base tests/basic-auth.test.mjs and tests/basic-providers.test.mjs | Reference behaviors include coalesced grants, missing scopes, root changes, chunk offsets and uncertain completion. Exercise against Mini's worker and journal. |

Only api.dropboxapi.com and content.dropboxapi.com need new host grants. The existing identity permission opens www.dropbox.com through Chrome. There is no page injection into sign-in, client secret, content read, preview, delete or independent witness grant. A Dropbox connector session cannot issue the extension's PKCE callback.

## Connect to a usable root

1. The Providers button in shelf.html and shelf.mjs sends a confirmed dropbox.connect through the existing v1 request channel. worker.mjs checks the sender URL and ID. api.mjs invokes the worker-owned provider. An open Shelf is unnecessary after dispatch. Only the Chrome authorization window needs to stay open.
2. dropbox.mjs pkce uses chrome.identity.getRedirectURL('dropbox'), a random verifier and state, S256, code response, offline access and three scopes. The public client h0mbahfonf0zkul expects https://ajppphdiamdobknpamcheohmdbdbeoal.chromiumapp.org/dropbox exactly. The callback must have the same origin and path, one matching state and one code. The login deadline is ten minutes. The token POST is form-encoded. No authorization codes or bearer values go in the journal.
3. exchange checks access, expiry, refresh and scopes. probe compares the token account where present to users/get_current_account, requires a numeric root_info.home_namespace_id and probes files/list_folder at the home root with limit one. It discards the listing. Only then does the UI show the account and Connected. The display label stays local. A team space can differ from home. All file operations explicitly anchor in home.
4. chrome.storage.local is restricted to TRUSTED_CONTEXTS before accessing redown-mini.dropbox.connection.v1. It contains sensitive bearer and refresh material, expiry, scopes, account, home, label and an opaque connection epoch. Protect the browser profile. Credential writes are serialized and read back. Disconnect clears local credentials and invalidates in-flight tickets. It does not revoke the app at Dropbox or erase files. Revoke there separately if desired.
5. On worker wake, restore reads the grant. Before upload or reconciliation, verify coalesces account checks. Expiry within 60 seconds or a probe 401 triggers one refresh. A rotated refresh token is persisted before the next probe. Account or home drift blocks delivery. Sign in with the original account, or deliberately forget the old session before switching. Old pending receipts can only reconcile in the original account and home. Manifests with bound identities do not follow an account switch.

## A native click and its receipt

Settings and Screenshots use separate choices in redown-mini.config.v1. Absent Dropbox choices are disabled. destinations.set edits the menu through preview and commit, or advances only the screenshot choice revision. providerPositions supplies stable keys dropbox-root and dropbox-folder, corresponding to general-cloud and redown-folder in screenshot manifests. A single leaf is flat. With multiple leaves, ReDown groups each provider with two leaves under its name. browser.mjs createMenu waits for Chrome acknowledgements and records revision, provider, position and epoch. Null topology means the whole projection has not been acknowledged.

worker.mjs onClicked rechecks the menu generation, restores the provider when cold, resolves the acknowledged ID and invokes acquireSelected. contract.mjs nativeSource prefers srcUrl over linkUrl. A linked thumbnail saves the displayed asset. Open the full image first to save the original. The frame and document must survive the fetch. Chrome page access, CORS, expiring URLs, HTTP status, MIME checks and the 32 MiB transfer budget still apply. No provider gets the source page URL from this adapter.

operations.mjs gives each output a unique ID and sanitized basename and computes ordinary SHA-256. Native admission is 12 pending Dropbox requests with two acquisition slots. The two remote publication slots are shared with Drive. The journal keeps 100 entries, protects unresolved rows, and verifies mutations by readback. The root parent ID is the home namespace. Folder lookup requires a writable folder at /redown. Only path/not_found permits create_folder_v2 without autorename. Preparation is coalesced, reads back the path and rechecks the ID before uploading relative to that ID. A new folder created to repair deletion can be used immediately. A replaced existing folder fails the old bound click. No fallback to home or Local.

| Stage in redown-mini.operations.v1 | Meaning and recovery |
|---|---|
| preparing / prepared | No confirmed commit attempt. Interrupted pre-submit work fails without replay. |
| submitted | Dropbox block checksum and authority persisted before finish. A lost response permits only a metadata lookup by intended name under the same parent. |
| acknowledged | Receipt ID, name and revision saved. Recovery must match them. An ambiguous autorename without a receipt can remain pending. |
| uncertain | Use History → Refresh. No second upload. Inspect actual files if the metadata remains missing or contradictory. |
| complete | A file at the expected path matched identity, revision, name, size and Dropbox content hash. This is provider checksum evidence, not an independent download. |

Upload sessions start empty. append_v2 sends full 4 MiB chunks, leaving the last chunk for one add-only, autorenaming finish. Dropbox content_hash is SHA-256 of concatenated binary SHA-256 digests of each 4 MiB block. Even small files have a different hash than the source SHA-256. Compare the two fields to their own algorithms. Metadata is fetched independently after finish. Read-only adapter requests retry 429/5xx up to three attempts with Retry-After bounded to two seconds. Longer delays surface a rate limit. OAuth and probe fetches use 20 seconds, file requests 25 seconds per attempt. A typed refusal differs from a lost response. Debug reports contain event codes and identifiers. Keep private History, exports and profiles out of publication.

Alt+Q captures once using the existing visible-document guard and pacing. Each selected output uses the same dispatch and proof flow. Imported rules supersede saved screenshot choices until paused. portable.mjs preserves the optional menu dropbox block during conversion and recombination. Explicit Dropbox screenshot targets require matching accountId, rootId and location. Unbound default choices are omitted from exports with a warning. An unavailable requested output cannot count as a success for a different actor.

## Kit 0.1.17 field notes

campaign13/plan14.py adds Dropbox to the existing launcher selector and CLI. Research rotation with a provider or action filter generates FOCUS. routes.py keys are the exact projected menu IDs, distinct from Drive. The UI reader uses heading, label and subtitle. windows14.py reads the Settings binding and native topology before dispatch. Use a pinned toolbar button or an already open Shelf for discovery. A supported assigned chord can then toggle it. Keep Alt+Q for binding 1. Linux and Windows share this controller.

acquire.py records settings ownership separately for menu and screenshots. An isolated right-click run can temporarily check missing authorized choices and must restore them. It preserves unrelated leaves and expects the whole visible menu, including nesting. Full rotation can include six routes. Old plans retain the old route scope and receipts. Use the old kit for an exact historical environment. Do not replay an unsettled action. Keep restore.json and review pending files in the provider.

The History group carries output ID, destination, filename, bytes and source digest. The Dropbox detail adds object ID, parent, revision, Dropbox hash and path. Match these to the actual Dropbox file. daily14.py exports coverage and portable redacted observations. Only targeted private exports include Dropbox identifiers and paths. A matching recorder event remains corroboration. REVIEW_PENDING remains the proper kit result without an independent provider witness.
