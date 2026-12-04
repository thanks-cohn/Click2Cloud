# ReDown 1.0.7 — Persistent authorization and destination intent

Status: owner requirements / investigation proposal, not implementation or qualification.
Date: December 4, 2026.

## Pinned starting point
Use the reverted visual graft `938fcaf2e20713efffd5b5851957f34ff86938a1` (graft/1.0.6-welcome-paper), including Experiment 12, both owner-uploaded mascot assets and the original blue Cloud Celebration renderer. Experiment 13 (green Success) was withdrawn by the owner after a reported runtime crash and remains isolated on `ani-lab` at `cbbdfcfea525de8fcc21c09211066c28608db776`. Preserve Welcome and restored Cloud Celebration; do not alter Classic R, Storage Full, notification delivery or settings. Actual visual acceptance on Windows remains open. Runtime/product version remains 1.0.6 until Codex implementation and release qualification. Historical functional baseline: `26f73e4e22df0e5ab973439629ac0ff40f831f02`. Compare older releases that demonstrably maintained login before selecting repairs; do not transplant old code wholesale.

## Owner field observations
- Google cancellation followed by another successful consent reproduces remote unavailable.
- Explicit logout/reconnect allowed one successful save; subsequent saves failed with Google Drive remote unavailable. Earlier receipt: SCREENSHOT_DESTINATION_UNAVAILABLE, authorization stage, no capture recorded. Latest exact receipt and timing not yet captured.
- Owner reports other clouds lose login more often than older versions. Provider-specific causes are unproven.
- Owner wants first/default cloud retained across sign-out/reconnect rather than a permanent reset to Local.

## Requirements
1. Persist verified provider authorization across worker suspension, browser restart and ordinary idle periods for as long as provider grants permit; renew silently through existing mechanisms when safe. Explicit sign-out, revocation, scope loss and account change must remain respected. No promise of indefinite authorization, bypass of consent or storage of secrets in manifest/logs.
2. Separate live availability from durable destination intent. Initial untouched Local may become the first successfully verified cloud once; later explicit selections or imports prevail. Preserve exact default provider/account/root/location and rules across temporary failure and intentional logout. Reconnecting the same verified identity reactivates it without manual settings. Different account must not inherit old destinations without deliberate reassignment. Explicit Local stays Local. Local is always available when deliberately selected. Never silently reroute an admitted remote save to Local or another account; retain same-account ReDown Folder → General Cloud fallback and uncertain-commit fences.
3. Preserve 1.0.6 emergency Local-only recovery as an explicit independent operation. Missing configuration cannot justify fabricating lost preferences. Restore from validated manifest where available. Audit screenshot defaults separately from global/right-click preferences.

## Source-review leads (hypotheses, not established causes)
- src/basic/lib/auth.js:408–460 uses Chrome getAuthToken for Google, one passive retry after 401. 575–611 / 750–760 / 794–802 distinguish a five-second recent verified login grant from ordinary passive token retrieval. Five seconds is continuation lifetime, not provider token lifetime. Test the transition; do not blindly extend it.
- src/screenshot/connections.mjs:36–65 excludes cached unavailable connections; src/screenshot/capture.mjs:199–216 may reject before capture and another authorization attempt. Investigate sticky classification of recoverable failures.
- status() checks auth epoch before publishing; screenshotAuthorization() post-await updates screenshotReason without an equivalent explicit guard. Investigate late stale results after cancellation or reconnect.
- src/screenshot/rules.mjs:224–257 already persists default rules and first-connection provenance. Basic logout retains identity metadata, drops credentials. Audit where apparent Local reset originates: persisted configuration vs UI selection vs explicit recovery. Reuse existing stores and writers.
- Dropbox/OneDrive refresh grants and rotation persistence and Cloudflare renewal/session fencing already exist. Audit each provider independently for refresh errors, race conditions, storage and incorrect status classification. Do not rewrite auth without evidence.

## Qualification / Codex implementation gate
Reproduce baseline and known older working versions with the same fixtures; use independently verified bytes and account/destination identity rather than UI labels as the oracle. Compare cancelled consent → successful reconnect → saves immediately, after 6 seconds, after 31 seconds, after idle/worker restart and browser restart; include no-cancellation control. Test stale async replies, transient network/passive-token failure then success, real revocation, concurrent rotation, explicit logout during upload, repeated reconnect, same/different identity and all four providers independently and together. Verify default rule revision and identity persist, explicit Local and imports remain authoritative, no unauthorized or misdirected writes, recovery independence, right-click and screenshot routes, menu stability and uncertain-commit safeguards. Include actual Windows Chrome and live-provider acceptance separately from fixture evidence. Record sanitized error codes, stage, auth epoch/generation, elapsed time, rule revision and result; never record tokens or raw personal IDs. Require focused and full regression evidence and ledger of rejected alternatives. Repair rather than reinvent; no unrelated aesthetic change.

No runtime work has been performed for 1.0.7 by this document.
