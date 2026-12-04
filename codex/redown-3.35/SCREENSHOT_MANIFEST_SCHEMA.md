# Screenshot Manifest v1

[Engine API reference](../../docs/api/API-COMMAND-REFERENCE.md#screenshot-manifest) · [Format schema](SCREENSHOT_MANIFEST_V1.schema.json) · [Tested JSON files](manifests/) · [SHA-256](manifests.sha256.json)

A Screenshot Manifest is UTF-8 JSON, up to 2 MiB. It represents the screenshot settings for one Chrome profile. The format version is independent of the extension version and engine API version. Unknown fields and unsupported versions are rejected. The screenshot configuration owner validates website values, provider targets and command IDs and canonicalizes duplicate website/destination entries within a rule.

| Field | Type and meaning |
| --- | --- |
| `schemaVersion` | Required integer literal `1`. |
| `rules` | Required array in evaluation and display order. An empty array removes prior rules. |
| `dedup` | Optional Boolean, default `true`. Applies to matching destinations across rules. Same-account Basic General Cloud and ReDown Folder convergence retains its existing independent physical dedup contract. |
| `diagnosticsEnabled` | Optional Boolean, default `true`. Controls screenshot diagnostics for future work. |
| `defaultHandled` | Optional Boolean, default `false`. Preserves the saved setup/dismissal state. With absent `defaultTarget`, `true` pauses the implicit Automatic default. |
| `defaultTarget` | Optional destination or literal `null`. Absence preserves the implicit behavior described above. Explicit `null` restores Automatic. An object records a deliberate selection. Matching rules and inactive-rule suppression use the existing precedence. |
| `automaticRule` | Optional zero-based index of the saved generated Automatic rule. Its saved active flag applies and its eligible destination resolves at capture time. Omit to mark all rules deliberate. |

Each rule requires a nonblank string `name`, Boolean `active`, array `websites` and nonempty array `destinations`. An empty website list or `{"kind":"all"}` matches all supported websites. `domain` matches the normalized host and its subdomains. `host` matches the exact host. `url` matches a normalized, full HTTP(S) URL. The latter three kinds require a string `value`. Optional `shortcut` is `screenshot.capture.alt-q`, `screenshot.capture.ctrl-shift-y`, or `null`. Missing or null means either screenshot command. Chrome owns the actual key assignments.

| Destination | Fields |
| --- | --- |
| Local | `{"provider":"local"}`. Chrome uses its existing download configuration. |
| Basic | `provider` is `google`, `dropbox` or `onedrive`. `accountId` is the existing logical account. `rootId` is required for OneDrive, optional for legacy Dropbox and unavailable for Google Drive. Optional `location` is `general-cloud` or `redown-folder`. Omission preserves the legacy account-default intent. Basic IDs use the existing 1–1024 character validation. |
| Cloudflare R2 | `provider:"cloudflare"`, `accountId` and `bucketName` are required. Optional `prefix` defaults to the bucket root. A folder prefix uses the canonical slash-normalized representation. Runtime connection identifiers are derived from the existing account identity. |

Files contain logical account identifiers, directory names and exact website filters. Keep customer exports private as appropriate. ReDown excludes runtime rule IDs/revisions, authentication, credentials, captured bytes, file locations, and operation records. When an account differs across machines, import retains the saved intent. Reconnect the matching account or use the existing destination editor to select the authorized replacement. A connected unrelated provider cannot stand in for a saved account. Import makes no network authorization, folder creation, capture or upload requests.

## Registered operations

All three methods use engine API `3+1.1` via the trusted Shelf or host-granted gateway. Each returns `data.revision` and `data.ruleCount`. The export also returns `data.json`, including one terminal newline. The revision is live metadata outside the document.

- `exportScreenshotManifest({})` reads the current configuration. A separately granted agent needs full-configuration access and scope for every exported account.
- `validateScreenshotManifest({json})` checks the input without changes and returns the current revision and incoming rule count. Agent validation scopes the file's account references.
- `applyScreenshotManifest({json,expectedRevision,confirmed:true})` imports the identical validated bytes as one replacement. A separately granted agent requires full configuration, all prior and incoming account scopes, and a matching host-owned one-operation approval. The apply is serialized with the existing screenshot edits. An equivalent import at the current revision preserves rule IDs and the revision. A changed import receives a new revision and new rule identities.

Invalid input, cancellation, missing approval and revision conflicts leave settings untouched. `INVALID_REQUEST` means the engine envelope or parameters failed the registry schema. `SCREENSHOT_MANIFEST_INVALID`, `SCREENSHOT_MANIFEST_VERSION_UNSUPPORTED` and `SCREENSHOT_MANIFEST_TOO_LARGE` identify document issues. `SCREENSHOT_CONFIGURATION_CHANGED` requires revalidation and confirmation against the new revision. `SCREENSHOT_RULES_UNAVAILABLE` indicates local configuration access needs recovery. `PERMISSION_DENIED` and `CONFIRMATION_REQUIRED` enforce the existing host policy. Export of a configuration above the format size limit fails explicitly. After a lost reply, export current state and compare portable settings before requesting another approval.

The replacement applies to future screenshot planning. Previously admitted operations, Chrome shortcut assignments, provider grants, menus and existing Downloads, History and Queue records remain independently owned.
