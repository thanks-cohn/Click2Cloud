# ReDown Mini — Frozen milestones and preservation contract for Codex

**Owner:** Tinker & Co.  
**Recorded:** 2026-12-16 (Central time)  
**Applies to:** Click2Cloud repository, ReDown Mini licensing and future RData work  
**Active development branch:** `rdata-and-refining`  
**Status:** Two intentionally frozen sandbox checkpoints; neither is a production release.

## 1. Read this first

These branches are precautionary recovery points, not development targets, alternative products, or invitations to reimplement working systems. Their purpose is to protect hard-earned physical customer-journey successes from later experiments. The owner prioritizes repair over reinvention and requires ordinary save operations to remain reliable.

The current baseline for additional licensing work is .917. The earlier .910 is a separate, known-good historical reference for the original licensing foundation. Do not roll back to .910 merely because it is older, nor blindly transplant it into the newer baseline.

| Checkpoint | Frozen branch | Pinned commit | Role |
|---|---|---|---|
| 0.1.15.910 | [milestone/licensing-lab-0.1.15.910-working](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/licensing-lab-0.1.15.910-working) | `63c83d3617a047ccf023b43f0d528db0d943a4f8` | Original working licensing/customer journey |
| 0.1.15.917 | [milestone/licensing-lab-0.1.15.917-working](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/licensing-lab-0.1.15.917-working) | `0a8ca003c1c50a3bf94db7c37ff561ad50eaae04` | Refined licensing, direct checkout and physically requalified save paths |

Both branches were verified against GitHub on 2026-12-16. .917 descends from .910: 21 commits ahead, zero behind. The active branch contains subsequent documentation commits only as of the starting point of this document (`69a91efb611f50ba86ff3804210d0b5782e63fd8`). Do not treat that statement as a guarantee about later development.

The term *frozen* is an owner instruction, not an enforced GitHub setting: both branches were reported unprotected by GitHub. Actual tag creation has not been verified. Full pinned commit SHAs are the authoritative recovery references.

## 2. Milestone A — 0.1.15.910: original working licensing foundation

**Why frozen:** The first established end-to-end sandbox purchase and redemption journey with no operator approval dependency, working license email delivery, persistent Premium, and cloud delivery across Drive, Dropbox and OneDrive. This is the fallback for isolating regressions introduced by subsequent checkout, UI, or renewal refinements.

**Provenance:** Frozen branch commit `63c83d3617a047ccf023b43f0d528db0d943a4f8`; runtime source `71425b374ee4dbfc57c2416c289bd2ce6a79f29d`. Original research branch `test-extension-edit-expreiment` (spelling intentional). Evidence archive `162ce443410afb4b01790e4546b35c9113afe687`.

| Quality to preserve | Evidence and limitations |
|---|---|
| Unpaid Local right-click and screenshots work; unpaid remote saves denied | Owner test; LAB_PREMIUM_REQUIRED visible. |
| $6.99 one-time sandbox checkout and automatic activation | Owner test plus documented read-only DB confirmation of paid purchase, active license and signed authorization. |
| License email uses the actual paid checkout recipient | Fixed recipient restriction removed; owner inbox evidence and documented read-only DB confirmation of two accepted mail attempts, one per license. |
| Independent license redemption | Three distinct active installations verified by documented read-only DB inspection; fourth rejection owner-reported, not independently captured. |
| Premium survives restart and reload | Owner-reported; uninstall/reinstall may create a new identity and consume a slot. |
| Physical cloud saves | Drive/Dropbox root and folder right-click evidence with provider checksums; OneDrive root right-click with SHA-256 readback; OneDrive folder initially pending, later owner reported working. Six cloud screenshot destinations and both Local screenshot destinations observed complete. |

The original qualification JSON spans mixed .909/.910 activity (17 PASS, 34 NOT_TESTED, 5 N/A); it is not a complete .910 report. Preserve provenance rather than retroactively altering its counts. Multi-provider combinations were not independently qualified.

Primary evidence: [original milestone report](https://github.com/thanks-cohn/Click2Cloud/blob/63c83d3617a047ccf023b43f0d528db0d943a4f8/redown-mini/LICENSING-MILESTONE-0.1.15.910.md), including links to the original JSON and provenance note.

## 3. Milestone B — 0.1.15.917: refined working licensing foundation

**Why frozen:** The newer licensing changes were followed by a fresh physical sandbox purchase, email receipt, restart persistence and all fourteen tested delivery destinations/actions passing. Preserve the direct checkout, license presentation, renewal hardening and the working provider transports before any further licensing experiments or RData integration.

**Provenance:** Frozen branch commit `0a8ca003c1c50a3bf94db7c37ff561ad50eaae04`; runtime implementation commit `342281b2eb0953e93d81824e182c306bee4758d5`; manifest .917. Owner built from the active branch but did not provide a build receipt independently tying the installed bytes to the pinned source commit.

### New/refined behavior relative to .910

- Unlock Premium opens Stripe Checkout directly, without the intermediate purchase-controller tab in the normal path. Background polling resumes pending purchase/mail work within its existing bounded policy.
- License management page and Cluddy artwork, masked key display, recovery UI, checkout return guidance and email presentation are refined; preserve appearance and behavior.
- Existing signed authorization is automatically checked for renewal. Refresh due at 24 hours, hard expiry at 72 hours; the customer's one-time ownership does not expire with the cached authorization.
- Renewal uses the existing recovery proof and payment-state recheck, not a new purchase. A definitive denial is persisted; temporary network errors never extend the lease.
- Renewal rechecks authorization after failed requests crossing expiry. Checkout/renewal writes share a lock and stale snapshots cannot overwrite a more recent activation.
- Existing provider implementations were not modified by the .917 lifecycle hardening. Do not reinterpret this as a requirement to redesign the save paths.

### Physical qualification: owner History screenshots, 2026-12-16 ~13:47–13:52 CST

| Destination | Right-click | Screenshot | Observed verification |
|---|---|---|---|
| Local Downloads/ReDown | PASS | PASS | Browser completion |
| Google Drive root | PASS | PASS | Provider checksum |
| Google Drive folder | PASS | PASS | Provider checksum |
| Dropbox root | PASS | PASS | Provider checksum |
| Dropbox folder | PASS | PASS | Provider checksum |
| OneDrive root | PASS | PASS | SHA-256 readback |
| OneDrive folder | PASS | PASS | SHA-256 readback |

Final Dropbox root right-click completed at 13:52:44 CST. Screenshot without a selected destination correctly rejected. These are fourteen individual destination/action checks, not exhaustive coverage of all combinations, file sizes, routing rules, or operating systems. No independent provider API query or receipt archive was supplied for this run.

Owner additionally reported fresh sandbox purchase after an accidental uninstall, successful automatic Premium activation, receipt of license email, and Premium continuing to work after closing/reopening Chrome. Do not claim that the accidental uninstall proved recovery with an existing key: the owner made a new sandbox purchase instead.

18 mocked lifecycle scenarios passed in an isolated JavaScript runtime. Real WebCrypto test source is included but its execution is not independently established in available evidence; rerun Node 22 tests. Do not mislabel mocks as live payment tests.

Primary evidence: [physical milestone report](https://github.com/thanks-cohn/Click2Cloud/blob/69a91efb611f50ba86ff3804210d0b5782e63fd8/redown-mini/LICENSING-MILESTONE-0.1.15.917.md), [lifecycle handoff](https://github.com/thanks-cohn/Click2Cloud/blob/0a8ca003c1c50a3bf94db7c37ff561ad50eaae04/redown-mini/LICENSING-LIFECYCLE-917.md).

## 4. Untouchables — mandatory preservation rules

1. Never commit, merge, rebase, reset, force-push, delete, rename, or repoint either frozen branch. Do not create changes there even if they are documentation-only. Do not move existing tags. Work only on the active branch or an explicitly authorized experimental descendant.
2. Verify baseline SHA and current branch before editing. Compare changed files against .917 and explain every change outside the requested scope. Never assume a historical branch is the current product.
3. Preserve successful Local/Drive/Dropbox/OneDrive right-click and screenshot delivery, root versus folder routing, provider authorization, menu availability immediately after login, and verified receipt semantics. A licensing or notification change must not block or reroute otherwise authorized saves. No silent remote-to-Local fallback. Do not modify provider adapters merely to add accounting or licensing.
4. Preserve autonomous customer journey: direct checkout, verified payment, automatic activation, real checkout-recipient email, independent recovery, persistent installation identity, existing three-slot sandbox policy, and signed authorization. No operator approvals, hard-coded eligible licenses, recipient allowlists, installation preapproval, payment bypass, or email-dependent redemption. Do not introduce a replacement system without explicit owner direction.
5. Preserve the $6.99 sandbox one-time purchase policy, 24-hour refresh / 72-hour cache expiry, proof-bound signatures, replay/rate protections, and existing trust boundaries. Do not confuse ownership with a subscription or cached authorization. Do not introduce live sales, change Stripe/Supabase configuration, alter customer records, or expose keys while documenting or qualifying the checkpoints.
6. Preserve Cluddy assets, license page styling, email design, extension identity, manifest permissions and provider behavior unless the owner explicitly requests changes. Do not restore historical artwork from .910 over .917.
7. Do not manufacture a PASS by manually editing license, purchase, payment, installation-slot or lease records. Isolated test fixtures and explicit test clocks are acceptable only when clearly separated from real customer evidence. Keep test results and production claims distinct.
8. No RData implementation is part of these frozen checkpoints. Do not conflate the sandbox's unpaid remote denial with the planned freemium allowance. Do not add new infrastructure or RData behavior as part of mere licensing qualification.

## 5. Remaining licensing gates before RData

The owner has chosen a minimal launch scope. Existing Support/Terms, Stripe dashboard, Supabase dashboard and email recovery machinery are sufficient for the currently agreed scope; no bespoke administrative dashboards, refund portal, installation replacement system or independent mail infrastructure are requested.

| Gate | Current state |
|---|---|
| 24h automatic renewal and restoration after reconnect | Implemented and mocked; physical/isolated integration qualification outstanding. |
| 72h hard expiry, offline behavior and no unauthorized extension | Implemented and mocked; real signed boundary test execution and integration qualification outstanding. Clock rollback/tampering unqualified. |
| Refund/chargeback rejection | Existing Stripe recheck at authorization renewal; no immediate push revocation. Live sandbox refund and dispute qualification outstanding. Checkout webhook handles completed sessions only. |
| Canceled/unpaid checkout | Mocked non-activation; physical/integration qualification outstanding. |
| Interrupted payment and restart/resume | Mocked; fresh paid journey and normal restart passed; interruption-specific and expired-session retry still outstanding. |
| Invalid license, wrong installation, fourth slot | Mocked candidate rejection and .910 owner-reported fourth-slot rejection; .917 dedicated negative tests outstanding. |

Use disposable sandbox purchases for destructive payment tests, not the owner's working installation/license. Do not require the owner to repeat tests already evidenced unless a subsequent change could affect the tested behavior. Do not declare live production readiness or automatic RData authorization merely because the normal journey passed.

## 6. Verification and recovery workflow

Use read-only inspection first. A detached worktree is preferable to switching or resetting the owner's active working directory.

```sh
git fetch origin
git rev-parse origin/milestone/licensing-lab-0.1.15.910-working
git rev-parse origin/milestone/licensing-lab-0.1.15.917-working
git merge-base --is-ancestor 63c83d3617a047ccf023b43f0d528db0d943a4f8 0a8ca003c1c50a3bf94db7c37ff561ad50eaae04
git diff --stat 63c83d3617a047ccf023b43f0d528db0d943a4f8 0a8ca003c1c50a3bf94db7c37ff561ad50eaae04
git worktree add --detach ../redown-917-reference 0a8ca003c1c50a3bf94db7c37ff561ad50eaae04
```

Inside the separate reference worktree, with Node 22 and Python 3:

```sh
node --test redown-mini/tests/licensing-*.test.mjs
node redown-mini/build.mjs
python3 -B redown-mini/package.py
```

The build produces `redown-mini/dist/unpacked` and a build receipt. Keep source SHA, version, receipt, test output and physical evidence together. For the older checkpoint use its pinned SHA and existing build instructions; the .917 licensing tests are not necessarily available there.

A source checkpoint is not a backup of deployed functions, database records, Stripe configuration, provider credentials or browser IndexedDB. A rollback involving external state requires separate compatibility assessment and explicit authorization. Never uninstall the owner's working Chrome extension just to inspect or rebuild a reference.

## 7. Codex handoff

Before implementation, state which checkpoint is the reference, current active SHA, exact requested scope, expected affected files, and regression plan. Use .917 for present behavior and .910 for historical isolation. After implementation, record the new commit, version, build receipt, tests actually executed, tests not executed, blockers, and whether any external state was touched. Publish a usable handoff; do not silently omit failed or untested cases.

**Preserve both frozen branches. Continue development from the active branch. Repair the remaining licensing gaps without reinventing the system.**
