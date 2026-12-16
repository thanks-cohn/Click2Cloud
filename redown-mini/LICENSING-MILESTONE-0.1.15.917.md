# ReDown 0.1.15.917 — working sandbox customer journey checkpoint

Recorded 2026-12-16 Central time. Preserve this checkpoint before further licensing or RData work.

- Precaution branch: `milestone/licensing-lab-0.1.15.917-working`
- Pinned source commit: `0a8ca003c1c50a3bf94db7c37ff561ad50eaae04`
- Runtime implementation commit: `342281b2eb0953e93d81824e182c306bee4758d5`
- Active development branch: `rdata-and-refining`
- Manifest version: 0.1.15.917. Owner tested the build from the branch; no local build receipt was supplied to independently prove installed source identity.
- The earlier 0.1.15.910 milestone remains separate and untouched.

## Owner physical evidence
History screenshots in the owner chat show successful right-click and screenshot delivery on December 16, 2026, around 1:47–1:52 PM CST.

| Destination | Right-click | Screenshot | Evidence |
| --- | --- | --- | --- |
| Local Downloads/ReDown | PASS | PASS | Browser completion |
| Google Drive root | PASS | PASS | Provider checksum |
| Google Drive folder | PASS | PASS | Provider checksum |
| Dropbox root | PASS | PASS | Provider checksum |
| Dropbox folder | PASS | PASS | Provider checksum |
| OneDrive root | PASS | PASS | SHA-256 readback |
| OneDrive folder | PASS | PASS | SHA-256 readback |

Final Dropbox root right-click completed at 1:52:44 PM. Screenshot with no destination correctly rejected. Owner reported a fresh sandbox purchase after uninstall/reinstall, license email received, and Premium still active after closing/reopening Chrome. These are owner-observed results, not independently queried provider or payment records. No manual approval or database mutation was requested or performed in recording this checkpoint.

## Not production qualified
18 mocked lifecycle cases passed during implementation. Real WebCrypto test source is present, but execution has not been independently established in the available tool results; rerun with Node 22. See [lifecycle handoff](LICENSING-LIFECYCLE-917.md). Physical 24h refresh, 72h expiration, refund/dispute, canceled/interrupted/expired checkout and invalid-license scenarios remain to be qualified. RData remains untouched. No claim of live payment readiness.

## Preservation rule
Do not develop on the precaution branch or force-move its ref. Continue on the active development branch. The precaution branch preserves source, not external Stripe/Supabase configuration or customer data. Actual GitHub branch protection and tag creation are not established by this note. Preserve existing provider behavior, checkout, email, installation identity and artwork while qualifying licensing edge cases.
