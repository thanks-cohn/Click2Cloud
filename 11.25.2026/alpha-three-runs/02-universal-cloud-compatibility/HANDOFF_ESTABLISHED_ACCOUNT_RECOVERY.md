# Established Cloudflare save recovery

- **Runtime checkpoint** `c89d97d93df3692dbe59201ff4f55f556d33a2b9`
- **Working branch** `codex/redown-11-28-2026-virgin-account-onboarding`

The owner observed ordinary right-click failures while screenshot saving continued. Disabling Google Drive, Dropbox and OneDrive refreshed Chrome's menu and immediately restored ordinary saving on the earlier foundation. The owner's report establishes the recovery sequence. The original callback outcomes, generation and operation code were unavailable, so the exact live trigger remains unknown. Two reproduced defects can account for the differing save paths. [Machine-readable evidence](ESTABLISHED_ACCOUNT_RECOVERY_EVIDENCE.json)

## What the provider visibility change repaired in the Laboratory

A disconnected Dropbox row was configured to fail its Chrome registration callback while all four providers remained enabled. Chrome accepted the Cloudflare item and the other providers. The registrar recorded `NATIVE_APPLY_INCOMPLETE`, withheld the entire generation's ACK, and blocked Cloudflare with `NATIVE_GENERATION_UNACKNOWLEDGED`. The production screenshot adapter still wrote and read back both test PNGs at the same R2 prefix.

Changing provider visibility runs `commitConfigChange`, updates CURRENT and compiles and applies a new menu. In the controlled callback experiment, removing the three Basic rows advanced the generation from 1 to 2 and allowed a full ACK. Cloudflare's item ID, action ID, target, presentation and binding remained the same. The gate was the breadth of the ACK, rather than stale Cloudflare item identity or a new Worker. Multi-provider composition inserts independent peer rows. Their presence does not alter the canonical Cloudflare action in this experiment.

Startup already recompiles from CURRENT and checks Chrome again. Login and click-time reconciliation use the same registrar. Before the repair, repeating the same multi-provider registration could hit the same independent failure and continue withholding all Cloudflare actions. The repair allows the exact enabled Cloudflare item to use its current per-item ACK when its full ancestor chain acknowledged and the only failures are top-level independent provider actions. The global generation stays partial. CURRENT, immutable action, target and fresh session checks still run for the transfer, including after asynchronous preparation. A failed Cloudflare row, failed ancestor, unknown obsolete-row failure, unsaved registration or changed generation still prevents that path.

The historical whole-generation acknowledgment rule is visible at `60ed41b` and precedes the onboarding changes. The injected callback class reproduces the visibility recovery. The owner supplied no raw Chrome callback evidence to identify which row or error produced the live symptoms. [Historical registrar change](https://github.com/thanks-cohn/Click2Cloud/commit/60ed41b)

## Screenshot and ordinary save use different contracts

| Boundary | Screenshot | Native right-click |
| --- | --- | --- |
| Gesture and target | Browser command captures active-tab PNG and resolves exact screenshot rule outputs. | The Chrome registrar delivers a row bound to the acknowledged item, action and CURRENT destination. Simple, Narrow and Depth use the same engine. |
| Account and renewal | The existing OAuth owner checks the selected account and refreshes the token. Direct R2 object PUT and GET require bucket-item scopes. | The same OAuth owner checks the exact connection and live selected-bucket access. The private Worker additionally receives an expiring target-bound grant. |
| Transfer and binding | The production screenshot host uses `createDirectScreenshotUpload`. It issues a conditional R2 Object API PUT and reads the bytes back for SHA-256. | ReDown selects the retained per-bucket Worker, checks the signed protocol and exact binding, and verifies the saved object. The Worker fetches the original eligible public HTTPS URL. |
| Preparation and caches | No native menu ACK, Worker deployment record or Worker readiness proof participates. The existing screenshot retry cache owns the captured PNG. | The canonical Worker status and CURRENT setup ledger own readiness, with a short-lived session and target cache. The per-click dispatcher still verifies authority and exact route. |

A second fixture kept the owned Worker and exact binding healthy, made the local write proof stale, removed the destination setup approval and supplied current R2 grants without Workers management grants. The production screenshot adapter verified both PNGs. Native saving failed with `SETUP_APPROVAL_REQUIRED` at all three tested references. The friendly message in the live report was a generic mapping for multiple setup-related strings and cannot identify the actual raw code.

The proof and management checks were coupled in `cc8a252`. `907bc32` wired that recovery into the original native save. The separate screenshot adapter dates to `334670e`. The observed Laboratory defect therefore predates `f276e19`, `4991629` and the autonomous-onboarding work. The live onset after any specific update remains unverified. [Proof and approval gate](https://github.com/thanks-cohn/Click2Cloud/commit/cc8a252) · [Native recovery integration](https://github.com/thanks-cohn/Click2Cloud/commit/907bc32) · [Direct screenshot implementation](https://github.com/thanks-cohn/Click2Cloud/commit/334670e)

The native path now refreshes write proof on the authenticated compatible retained Worker through the existing exact-target probe and readback. This checks current R2 authority and freezes the retained deployment identity. It adds no setup approval, Worker management or bucket mutation. Actual deployment and repair still follow the existing consent and management checks. A transient capability failure during an established click can retry a bounded read-only window before any publication. The Shelf presents the specific connection failure when available.

## Qualification

- The stale-proof fixture reproduced the failure at `f276e19`, `4991629` and `f794120`. The candidate verified the original native operation independently alongside direct screenshot outcomes for Simple, Narrow and Depth, with one setup deployment per profile.
- A packaged Chrome replay with all four providers enabled and an injected Dropbox registration failure verified Cloudflare at the exact R2 key with full-generation status still partial. The reference failed before native submission. A separate production compiler/registrar/engine callback replay proved that hiding the Basic rows repaired the reference without changing Cloudflare item or action identity.
- The capability interruption replay expired the short-lived cache, observed four failed connection attempts and recovered without a redeploy. The packaged runs also exercised same-profile Chrome restart, an unpacked runtime replacement in the same profile, a new fixture OAuth session and actual refresh with reduced Workers grants.
- The focused JavaScript suite passed 73/73 and the build and API documentation checks passed. The prior handoff retains the two seeded 100-case campaigns and physical Linux evidence for its runtime. This addendum has its own qualified runs.

The discharge of the live gate requires an authorized owner run with every provider enabled, the exact established destination, ordinary native input, independent bytes and a screenshot to that same target. Capture sanitized native item/failed callback state and operation reason if saving remains unavailable. Windows physical input, a managed store update, a long single-profile alternating screenshot/Simple/Narrow/Depth campaign and the full seeded campaigns on this addendum remain open. Tests used local Workerd and R2 only. [Previous autonomous onboarding handoff](HANDOFF_AUTONOMOUS_ONBOARDING_RECOVERY.md)

## Windows CMD replay

Start in the worktree built using the [onboarding installation commands](HANDOFF_AUTONOMOUS_ONBOARDING_RECOVERY.md#windows-cmd-reproduction). Use the same pinned Chrome for Testing and OpenSSL on PATH. These fixtures require no Cloudflare credentials.

```cmd
set "REDOWN_VIRGIN_ONBOARDING="
set "REDOWN_VIRGIN_CASE="
set "REDOWN_RIGHT_CLICK_MODE="
set "REDOWN_ESTABLISHED_RECOVERY=stale-proof"
node scripts\test-right-click-readiness-browser.mjs >"lab-local\established-stale-proof.json"
set "REDOWN_RIGHT_CLICK_MODE=simple"
for %S in (provider-visibility capability-outage restart oauth-refresh) do (set "REDOWN_ESTABLISHED_RECOVERY=%S" & node scripts\test-right-click-readiness-browser.mjs >"lab-local\established-%S.json")
set "REDOWN_ESTABLISHED_RECOVERY="
set "REDOWN_VISIBILITY_EVIDENCE=1"
node --test --test-name-pattern="unrelated disconnected provider" tests\engine.test.mjs
set "REDOWN_VISIBILITY_EVIDENCE="
```

For a before/after browser control, copy this branch's `scripts\test-right-click-readiness-browser.mjs` to the disposable `4991629` worktree before running these commands against its packaged runtime. Expect nonzero status for the stale-proof and provider-visibility cases. The screenshot checks and the named raw native failure should still be present in the JSON.
