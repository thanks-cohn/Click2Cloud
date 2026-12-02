# ReDown 3.34.9 change ledger

## A · Native Basic destinations and Google Connect

| Path | Change and preserved contract |
| --- | --- |
| `src/core/menu-spec.mjs`, `src/core/action-resolver.mjs` | Replace each connected Basic location submenu with one top-level account-bound action. The action identity includes provider, account and root. The resolver still recognizes an acknowledged legacy location action. Custom configured targets and Cloudflare Simple/Narrow/Depth stay on their existing routes. |
| `src/basic/host.mjs`, `src/basic/lib/destinations.js`, `src/basic/lib/api.js` | Read the account-scoped ordinary preference once at click admission and pass the explicit location to the existing save coordinator. Pending inputs and their retries keep their captured intent. Settings read/write validates the exact stored provider/account/root without waiting for folder preparation. The new preference defaults to ReDown Folder. Explicit screenshot and API targets use the same existing location semantics independently. Settings writes leave native registration and screenshot configuration untouched. |
| `extension/app.mjs`, `extension/basic-provider-cards.mjs` | Add one choice for each connected Basic account inside Right-Click Menu settings. Keep the existing Connect controls and bound the Google service-response indication to 120 seconds. |
| `src/basic/lib/auth.js` | Separate Google `getAuthToken` from the PKCE popup marker. An explicit repeat retires the current application waiter and gives Chrome a brief opportunity to deliver the old result. An overdue Chrome request cannot permanently block another explicit attempt. App cancellation and stale callbacks cannot commit a grant. Refresh checks current state, and can explain native consent still in flight. Google window/tab discovery has no supported ownership signal, so there is no guessed close action. OneDrive/Dropbox keep their existing PKCE flow and scope. |
| `tests/basic-auth.test.mjs`, `tests/basic-destinations.test.mjs` | Exercise cancellation/reconnect, orphaned prior-worker marker, timeout, Refresh, late acknowledgments, exact account fencing and preference separation. |
| `scripts/test-screenshot-basic-installed.mjs` | Adapt the installed full destination rehearsal to click the flat provider action after selecting its actual Settings preference. Retain handling of historical nested rows for baseline comparisons. |

### Additive Basic API operations

The existing trusted same-extension channel `redown-basic-v1` scopes both calls to the Shelf and internal API. `settings.getMenuDestination` takes `{provider}` and returns `{provider, accountId, rootId?, location}` for the current account, or `null`. `settings.setMenuDestination` takes the complete binding and one of `general-cloud` or `redown-folder`, and returns durable readback. A stale account/root fails with `AUTH_ACCOUNT_CHANGED`. An operation on the native menu loads that preference before entering the ordinary save coordinator. `providers.getDestinations`, `saves.start`, and the separate screenshot configuration keep their existing explicit semantics.
