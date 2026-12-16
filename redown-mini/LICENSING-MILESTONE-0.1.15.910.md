# ReDown Licensing Lab 0.1.15.910 — working customer journey milestone

**Recorded:** 2026-12-16 (Central time). **Status:** working sandbox prototype; not a production-qualified release.

## Immutable references
- Research branch: `test-extension-edit-expreiment` (spelling intentional).
- Tested runtime source: `71425b374ee4dbfc57c2416c289bd2ce6a79f29d` (manifest 0.1.15.910).
- Prior evidence archive commit: `162ce443410afb4b01790e4546b35c9113afe687`.
- Owner report: [d44b1376 JSON](qualification-reports/0.1.15.909/redown-licensing-0.1.15.909-2026-12-16T16-59-42-588Z-d44b1376.json). The report covers mixed .909/.910 activity, not a complete .910 run; see its separate provenance note.
- Qualification form: https://thanks-cohn.github.io/ez-forms/

## What worked
- Owner tested unpaid Local right-click and screenshot success and visible cloud-save denial with LAB_PREMIUM_REQUIRED.
- Sandbox $6.99 checkout returned to redown.online and activated Premium automatically. Read-only database inspection confirmed paid purchase, active license and signed authorization.
- .910 removed the fixed mail recipient restriction. License email uses the server-retrieved paid Stripe checkout recipient. Owner supplied inbox evidence of two distinct license messages; read-only database inspection confirmed both paid sandbox licenses and accepted mail, one attempt per license. The newest was a fresh .910 purchase.
- Independent redemption: newest license had exactly three distinct active installation identities, slots 1–3, confirmed by read-only database inspection. Fourth rejection reported PASS by owner in the JSON; no independently captured rejection trace.
- Owner reported computer restart and extension reload preserve Premium. Uninstall/reinstall can produce a new installation key and consume another slot; do not confuse this with a reload.
- Physical paid cloud delivery: owner supplied History screenshots on 2026-12-16 around 11:01–11:02 CST. Drive and Dropbox root/folder right-click completed with provider checksum; OneDrive root right-click completed with SHA-256 readback, folder right-click was initially pending. All six cloud screenshot destinations completed, Drive/Dropbox with provider checksums and OneDrive with SHA-256 readback. Both Local screenshot destinations completed. Owner subsequently reported all providers and remaining checks worked. No separate independent provider API receipt archive or specific multi-provider screenshot evidence supplied in this milestone.

## Owner's controlling rule
No manual or LLM approvals, preapproved installation fingerprints, hard-coded eligible licenses, per-license approval windows, recipient allowlists, or email-state-dependent redemption. Customers must exercise the real workflow without operator changes. Keep payment verification, proof-bound installation identity, three-slot policy, signed lease verification, replay/rate protections and normal provider authorization. No invented operator-dependent restrictions. Do not manufacture a PASS by editing purchase, license or slot records.

## Future work (not qualified)
- Automatic lease refresh (refresh due at 24 hours; hard cache expiry at 72 hours), interruption/restart and expiry tests.
- Customer-managed installation slot lifecycle; avoid permanent lockout from legitimate reinstall. Detailed replacement/release policy remains to be specified and qualified.
- Durable server-side email outbox independent of purchaser tab; actual mail delivery and duplicate/retry failure paths; existing client resumes pending workflow when reopened.
- Refund/dispute lifecycle, invalid/tampered proof and concurrency tests, broader CI regression failures, independent provider evidence and multi-provider qualification.
- RData monthly free allowances and production integration are not implemented/qualified by this milestone. Live payments remain disabled.
- Earlier report had 17 PASS, 34 NOT_TESTED, 5 N/A; later provider results are recorded here as additional evidence, not silently edited into the original JSON. Obtain updated versioned .910 form report for formal qualification.
- Do not publish screenshots containing actual license codes, private account information or credentials. This file contains no keys.

## Handoff
Preserve this runtime as a reference and do not overwrite it while experimenting. Read this note before continuing licensing work in a new session or requesting Codex implementation. The original freemium branch is separate; evaluate the reference, do not blindly transplant the research code. No runtime, RData, Stripe or Supabase changes were made to record this milestone.
