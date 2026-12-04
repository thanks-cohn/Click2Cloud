# ReDown 3.35 change ledger

[Foundation and expected outcomes](S0_FOUNDATION.md) · [Handoff](HANDOFF.md)

## S1 · Automatic Local and rendered native menu

| Owner | Change and proof |
| --- | --- |
| `src/screenshot/connections.mjs` | Resolve Automatic from the ordered, successfully discovered metadata. Select Local when that list has no eligible remote. Preserve Basic Folder-first and the same-account effective location, and keep the existing Cloudflare default lookup. A rejected metadata or Cloudflare default lookup remains a failure. |
| `src/screenshot/capture.mjs`, `src/screenshot/rules.mjs` | Resolve actual applicable rules and the explicit default before checking availability. A permitted ordinary unbound plan becomes one Local claim. An explicit one-off retains its own binding requirement. Generated Automatic rules follow the current suggestion while retaining their saved provenance, and matching and deliberate suppression retain precedence. Local uses the existing Chrome path and skips remote retry-byte storage. |
| `extension/screenshot-background.mjs`, `extension/screenshot-page.mjs` | Preserve the existing simple suggestion response, with optional detail for the live Shelf status. The refresh ticket fences stale responses. The same resolver controls suggestion and capture, and the optional rule editor continues to save only on a deliberate action. |
| `src/core/menu-spec.mjs`, `src/chrome/registrar.mjs` | Reserve the bounded Local section after retained providers, Quick and flat contributors. Generate a real native divider only in overlapping resource contexts. Chrome appends newly created account rows, so a journaled repair re-appends the divider and stable Local action when a sibling enters after them or the section needs recovery. A healthy plan retains the two rows and other rows preserve the existing reconciliation behavior. |
| `src/glaciaring/catalog.mjs`, `11.2026/workings/right-click-workings.json` | Add the source-owned divider reason and refresh current source hashes. Historical digests remain covered by inherited tests. |
| `tests/`, `scripts/test-screenshot-basic-installed.mjs` | Add discriminating routing, generated provenance, discovery failure, binding, menu recovery and context checks and update prior expectations for the changed behavior. The installed driver observes rendered order and divider pixels, presses both genuine shortcuts, and checks completed Downloads and delivered bytes. |

The first focused test run found two inherited assertions for the former logged-out rejection and five total rows. The broader first run found six outdated native projection or metadata expectations. The first installed trial rendered the expected divider, which the initial pixel test missed because Chrome draws a tinted line. The second trial confirmed six rendered states and exposed a fixture expectation to account for the saved first-connected chronology when reconnecting in a different order. The source behavior and corrected evidence are validated at the S1 checkpoint.

## S2 · Portable Screenshot Manifest core

- `src/screenshot/rules.mjs` owns the bounded portable codec and full replacement in the existing serialized write queue. It validates and normalizes the same rule, destination and condition types used by capture. Explicit null, absence, active flags and generated provenance survive. Equality is semantic and keeps existing rule identities for an identical apply.
- `src/api/service.mjs` exposes the three additive methods through engine API 3+1.1. `extension/background.mjs` supplies the same screenshot settings owner used by the Shelf and capture. `src/api/permissions.mjs` applies the existing full-configuration and scoped agent policies. Replacement checks prior and incoming account scopes and one-operation approval while the settings revision is held.
- `src/api/service.d.ts`, the canonical API checker and command reference, current workings metadata, and the release format documentation describe the new contracts. The existing build generates the packaged registry.
- The nine hashed files, production API tests and installed Chrome replay exercise exact portable inputs without provider authorization for restoration. The setup uses retained placeholders and deliberate account mapping through existing destination controls.
