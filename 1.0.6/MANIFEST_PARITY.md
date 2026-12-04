# Customer Manifest parity

A Menu Manifest and a Screenshot Manifest are independently exportable.
The existing Menu import policies preserve their historical add and partial
activation semantics. Choose **Restore saved menu and preferences** for a
confirmed replacement. The preview remains separate from durable CURRENT.
Missing cloud destinations are stored with their exact intended identity and
require provider authorization and readiness before serving as save actions.

| Persisted preference | Portable fields and readback |
| --- | --- |
| Simple, Narrow and Depth | Exact provider, account, connection, bucket, prefix, row order, stable presentation ID for replace-all, labels, hidden, Quick, Narrow-level visibility and labels, Depth visibility and maximum depth. Legacy exports without a presentation ID remain supported. |
| Explicit routing | Menu mode flags, provider visibility, placement, global Default, explicit Local routing and Basic per-account General Cloud/ReDown Folder preference. The per-account choices travel as references and do not grant provider permissions. |
| Appearance | CURRENT color mode, theme ID, Onyx finish, Nostalgia style, palette, cursor and visual feedback. The restore journey verifies changing the Onyx finish and color mode and then re-exporting. |
| Explorer and Shelf | View, divider and toolbar layout, navigation placement and tab order, attention preference, Favorites, loading/reveal look and speed. |
| Screenshot rules | Destination references, default and automatic markers, first-connection provenance, order, names, active state, website rules, logical shortcut association, deduplication, diagnostics and explicitly set active card limit. Legacy files without a card limit honor the receiving limit. |
| Shortcuts | Extension-managed Explorer chord overrides. Chrome/OS-reserved chords are rejected by the existing validator. The user's assignments in Chrome's extension shortcuts page are browser-managed. |
| History and Queue | Range, timezone, previews, card layout, metadata visibility, URL expansion, whether uploads are shown, automatic cleanup selection, History cap and Queue retention. Confirmation discloses that tighter retention can remove records. On a new profile, timed deletion begins when imported. |
| Local workflow and recovery | Upload receipt policy, download receipt preference, local backup cadence, Simple/Narrow backup switches and backup location preference. External filesystem access must be granted by its owner. |

The existing authorization owner still decides whether a saved remote route
can run. Restoring a Manifest does not establish provider readiness or produce a
save receipt. The Menu Manifest excludes credentials, setup capabilities and
approval records, actual filesystem handles, provider inventories and historical
History/Queue/Downloads records. Screenshot retry images and runtime rule IDs,
receipts, browser-managed shortcuts, live search state and diagnostic sessions
are also excluded. Setup metadata is governed by the actual provider binding.
A separate external-folder grant is required for account- or bucket-scoped
backup and Save Whole Cloud jobs.

## Unverified or incomplete parity

- Custom Gallery and History loading-media bytes and media selection remain
  in their separate local media store. The current 2 MiB Menu Manifest
  bound is smaller than either permitted custom asset. The loading/reveal
  presentation preferences round-trip, and custom media does not. This is
  an open parity gap.
- Account- or bucket-scoped backup jobs, private backup roots and Save Whole
  Cloud schedules have separate filesystem and provider authority. The
  lifecycle definitions cannot be recreated from the Menu Manifest in this
  build. Owner review remains open for these fields.
- Browser or platform shortcuts outside the Shelf chord owner require manual
  assignment. The screenshot Manifest restores the logical association to an
  existing command. It does not change Chrome's physical key binding.
- Explorer's optional delete confirmation, export-format preferences, divider
  cycling and file-list column presentation are outside the current portable
  allowlist. The canonical Explorer view and layout fields do round-trip. No
  round-trip evidence exists in this build for the remaining preferences.
- Settings dependent on diagnostics sessions, pending drafts, derived
  caches and browser per-tab state are excluded by design.

A single failed preference read yields a portable Menu Manifest with an
omissions report rather than disabling destination export. Invalid files fail
before writes. The CURRENT commit is atomic. Remaining local preference
owners can fail independently during a valid import. The result reports a
partial preference restore and the exact committed request can be retried
against the same CURRENT revision. Fixture and installed proof appear in
[qualification](QUALIFICATION.md). No parity deferral has been owner-approved.
