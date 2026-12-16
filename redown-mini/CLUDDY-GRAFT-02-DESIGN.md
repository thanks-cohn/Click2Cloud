# Graft 02 — Cluddy Edition final-design candidate

Base frozen graft: f257b1d714c4875d925cc7a22bcaf91fe7f8b609. Visual donor only, not a licensing or RData build. Default Cluddy, day, Finger Paint title, Schoolbell provider descriptions already defined in appearance-init.js. Preserve user selection once set. New heading All Your Locations, footer Tinker & Co., Settings before Screenshots, matching day/night mascots and approved connected copy. No authority, delivery, provider login, accounting or Stripe changes. Do not wholesale merge shelf.mjs/appearance.mjs or donor manifest into the working runtime. Import the narrow presentation assets/styles/markup, bind actual existing checkout/redeem actions, remove mock note handlers. Actual counters derive from trusted RData available counts (including pending reservations), no fake 10/10 on unknown. Unknown renders —/10, no green success. Expand/minimize and close for current shelf opening; next shelf opening restores access. Free panel on Providers only, under Local in former Google Cloud position; default compact, expanded drawer three rows and two columns. White surface with black text in both palettes. Premium verified hides free panel entirely. Never let UI control saves or RData reads. Existing license controls remain accessible using real routes, no duplicate checkout buttons. Owner still reviewing provider messages. 

## Provider subtitle inventory (original frozen graft)
| State | Google Drive | Dropbox | OneDrive |
|---|---|---|---|
| Disconnected | Connect to save files to Google Drive. | Connect with your Dropbox account. | Connect with your OneDrive account. |
| Connecting without error | Same disconnected subtitle | Same disconnected subtitle | Same disconnected subtitle |
| Preparing folder | Preparing the Drive folder… | {account label} · Preparing /redown… | {account label} · Preparing /redown… |
| Folder ready | My Drive/redown is ready. (only selected folder) | {account label} · Home and /redown ready. | {account label} · Drive root and /redown ready. |
| Connected, otherwise | Choose Drive in Screenshots or Settings. | {account label} · Home ready. Choose Dropbox in Settings or Screenshots. | {account label} · Drive root ready. Choose OneDrive in Settings or Screenshots. |
| Error | explain(error) + error code; special HTTP 401 suffix | account label if connected + explain(error) + error code | account label if connected + explain(error) + error code |

Local: Files go to your Chrome downloads directory. Status line separate: Connected / Connecting / Not connected; Local Available. Graft02 changes only previously approved ready wording; all other copy remains for review. All dynamic explain() messages remain in frozen source shelf.mjs; keep errors and retry actions semantically intact. No real balance or payment capability in donor. 
