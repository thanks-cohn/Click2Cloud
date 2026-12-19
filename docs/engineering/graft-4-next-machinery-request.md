# Draft machinery repair request for owner review

Status **proposal**. Source `987fe3d4c228443814f7a1f2206c15a64f14d1fe`, Campaign I.2, ReDown 1.0.14 Alpha 1. The active authority remains the pinned I.2 work order. Each proposed repair needs its own owner-approved source pin and qualification envelope. Rankings describe machinery impact. Real-world likelihood remains unknown. [I.2 evidence](graft-4-campaign-i2.md) · [Base v4 caution register](base-v4-divergence.md#caution-register)

## 10/10 · B02 Manifest Apply and Undo integrity

The exact Base v4 and completed Campaign I fixtures reproduced the same failure boundary. `createManifestService` writes `menuManifestState.undo` before `commitProduct`. The first Apply receipt remains stored after a second Apply fails. The second preimage displaces the first in the private store. The new after-revision or receipt cannot authorize Undo. The previous preimage is no longer addressable. The earliest source anchor identified is `a3a67275`, which introduced the portable-menu owner containing this sequence. The earliest controlled reproduction in this campaign is Base v4. [Manifest owner](../../src/manifest/service.mjs#L139) · [CURRENT owner](../../src/persistence/current-store.mjs#L210) · [B02 evidence](../../laboratory/agent-native/evidence/graft-4-i2/undo.json)

```mermaid
flowchart LR
  A[Apply 1 approved] --> B[Private preimage 1]
  B --> C[CURRENT revision and receipt 1 commit]
  C --> D[Apply 2 approved]
  D --> E[Private preimage 2 replaces 1]
  E --> F[Commit 2 fails before CURRENT]
  F --> G[Receipt 1 and configuration survive]
  G --> H[Undo sees preimage 2 and blocks]
```

A separate tentative slot gated by the exact durable receipt, fingerprint and after-revision preserved both previous Undo on precommit failure and newest Undo on lost reply. The mock retained the original conservative release gate for the failed draft. The old design already recovered the newest preimage after a lost response with durable commit. The comparison experiment passed these controlled cases and 23 existing tests and was restored. It does not cover the first-ever Apply with a lost request followed by UI querying `undoAvailable`, preference serialization, durable cancellation, rollback to a reader that does not know the tentative slot, or competing hosts. The experimental draft query still reads the committed slot directly, so a staged-only preimage warrants explicit discoverability testing. [Experiment, research only](../../laboratory/agent-native/evidence/graft-4-i2/manifest-staging-experiment.diff)

Consider an invariant-preserving staging and promotion within the current owners first. An alternative is a single CURRENT transaction carrying a private preimage and receipt atomically, which requires more storage review and migration scope. Another option is to retain the existing fence until dedicated browser and storage crash cases can distinguish submitted from proven unsubmitted attempts. A catch-and-restore of the old preimage alone can erase the newest preimage after lost reply. Treat that case as a counterexample.

Acceptance requires independent faults before/after private write, before/after CURRENT commit, failed final private write, native ACK lost or pending, preference partial, same-key replay and conflict, prior successful Undo, and concurrent unrelated save/configuration change. Check exact revision, fingerprint, actor, destination and receipt. Test existing stored shapes before proposing a migration. Rollback must preserve the last committed preimage for older readers, or fence the candidate artifact and its dedicated profile. A Git rollback cannot reverse provider effects.

## 10/10 · B01 Cloudflare root readiness

`prepareCloudflareSave` special-cases an exact account root. `pendingInitialization` reads the account pointer and accepts only an unfinished matching initialization record. The saved product pending list is independent. Mocked stale flags or pointer gaps enter reuse-only admission; an absent follow-up pointer yields `NO_PENDING_SETUP`. The fallback to ordinary readiness requires the latest product flag to be clear and an existing default. A sibling uses `ensureSaveReady` directly. The function is byte-identical from Base v4 through the retained candidate. [Root dispatch](../../extension/background.mjs#L645) · [Onboarding pointer](../../src/cloudflare/onboarding.mjs#L153) · [Exact-function trace](../../laboratory/agent-native/evidence/graft-4-i2/root.json)

```mermaid
flowchart LR
  A[Exact current target and session] --> B{Root target}
  B -- Sibling --> C[Ordinary readiness]
  B -- Root --> D[Setup pointer and saved pending flag]
  D --> E[Reuse-only admission or scoped resume]
  E --> F[Pending / blocked / completed]
  C --> G[Continuity preflight]
  F --> G
  G --> H[Submitted operation, then independent receipt]
```

The historical diagnostic bypass reached ordinary readiness for a stale root, but also changed genuine incomplete setup and unfinished pointer handling. Those divergences rule out a blanket bypass. An independently supported future remedy could reconcile a provably obsolete pending marker while preserving the exact approval ledger, live caller authorization and read-only proof. This narrower change is untested. Keeping the current safe fence until installed state is observed is an available alternative.

Acquire redacted exact route, account/session and persisted pointer/plan/digest evidence before a behavioral repair. Separate genuine first setup, same-account reauth, canceled/preflight retry and submitted uncertain. Record resolved target and setup record identity, retry `lastCode`, wall time, worker/provision counters and independent readback. A matched alternating 20-write root/sibling cohort after restart and import needs exact owner approval and a disposable prefix. Preserve no automatic Local fallback, no unintended provisioning and no duplicate write on a lost reply. Worker/interface changes are outside this proposal.

## 9/10 · B03 and B04 Manifest plan, release and access

`releaseDraft` uses prior-draft authority, creation settlement, durable receipt and pending preferences. In the existing same-host async queue the named replacement race admitted one actor only. A revoked approval stopped the next exact action in a controlled two-target plan. `replaceDraftId` remains optional. Current held plans expose exact approved resume even when new inspection looks complete. Preserve the resume route until a real side-effect-free rejection can be distinguished from uncertain provider effects. [Service](../../src/manifest/service.mjs#L19) · [API contracts](../api/API-COMMAND-REFERENCE.md#portable-menu-manifests) · [Controlled races](../../laboratory/agent-native/evidence/graft-4-i2/undo.json)

A narrow release rule could rely on authoritative non-submission evidence. It is untested and requires a decision about user-visible release. Establish compatibility with old/no-name draft shapes, stale preview tokens, both pin and authorization scopes, cancellation, known partial/unknown completion, cost/scoped consent and same-actor replay. A cross-host race needs two independently authorized Shelf senders with a common durable owner. Avoid coupling this to B02's schema or to provisioning upgrades. Preserve ambiguous drafts across rollback.

## 8/10 · B05 CURRENT, native acknowledgement and recovery

Write CURRENT state and read its receipt first. The canonical registrar separately acknowledges; the desired generation is not proof of the applied generation or the next save. The Campaign I HTTP Manifest fixture committed revision 1 and remained ACK-pending. The native-ack assertion timed out in the fixture. No installed outcome was independently observed. [Registrar](../../src/chrome/registrar.mjs) · [Original browser evidence](../../laboratory/agent-native/evidence/graft-4/browser-adapted.json)

Run exact archive-native seeds and preserve strict structural assertions. The direct-read timing gate recovered when it used the archived writer. The upgrade gate then exposed a current normalized `defaultAccounts` field, with the mode configurations unchanged. Determine and verify semantic upgrade compatibility independently of the strict JSON shape comparison. Mixed-host historical restoration returned an unavailable preview, then `INVALID_REQUEST` before commit. It does not reproduce the proposed postcommit failure. The independent Base v4 and Campaign I to I.2 fixture upgrades preserved exact CURRENT, saved revision, generation 42 and durable retry receipt across clean browser restart. Reproduce the older restore history separately with matched historical store/host inputs, then meaningfully inject a lost response or native ACK after a verified durable commit. [Recovery detail](../../laboratory/agent-native/evidence/graft-4-i2/recovery.json)

Acceptance requires real allowed Chromium native menu registration and Window fixture coverage for Simple/Narrow/Depth, same-profile process restart and eviction, cold boot, exact menu generation, exact save identity and separately read bytes or provider receipt. Keep current store schema and actual owner profile protected. A minimal candidate should preserve durable pending evidence and reconcile using original identity. Leave recovery untouched when preservation and rollback cannot be qualified.

## 7/10 · B06–B07 notification lifecycle and optional startup

Keep a pending/terminal result's lifecycle and display separate. Existing Shelf `status`, `quietFeedback` and `saveNoticeKey` link diagnostic projection and admission but the Debug status is always a distinct last-status lane. The controlled capture path used original fixture bytes and did not hold admission when optional result callbacks were unavailable, throwing or delayed. This is a counterexample to a current screenshot-slot leak in that port, not proof about all notification surfaces. [Shelf status](../../extension/app.mjs#L154) · [Result callback](../../src/screenshot/capture.mjs#L50) · [Independent readback](../../laboratory/agent-native/evidence/graft-4-i2/notification.json)

Before proposing deduplication, observe Debug on/off, notification settings, exact operation keys, two distinct concurrent equal-text saves, errors/uncertain outcomes, closed/open Shelf, cancellation, navigation and receipt access. An isolated layout repair may suffice for a demonstrated duplicate with exact presenter identity. Keep provider Hello, ambient Cluddy and welcome independent. Do not bind result completion to animation or use a claim before a replacement can paint.

The ambient controller already subscribes to saved preferences and cancels active sequences on hidden/reduced-motion changes. Its asynchronous load can miss the first cue. The prior provisional conjunction of card pulse and notification master needs an owner decision before behavior changes. Measure input-to-paint, frame timing, layout/opacity costs, observer/listener growth and teardown under viewport/zoom changes and combined cues. Test disabled/malformed art, rejected load, stale navigation and missing surface. Keep the current quarantine and non-awaited import when evidence for an intervention is absent. [Optional controller](../../extension/replace-remotes.mjs) · [Placement probe](../../laboratory/agent-native/evidence/graft-4-i2/placement.json)

## 6–7/10 · B08–B09 packaging and cross-system qualification

Hold the current separation of optional core degradation, independent aesthetic rejection and mandatory failures. A malformed optional asset degraded the candidate and failed the aesthetic check. Restored bytes passed. Campaign I similarly qualified missing CSS/module and corrupt mandatory Depth CSS. Browser decode, installation policy, physical Windows and live roles remain distinct. [Optional-fault receipt](../../laboratory/agent-native/evidence/graft-4-i2/package-fault.json) · [Campaign I fault matrix](../../laboratory/agent-native/evidence/graft-4/package-faults.json)

Before any gate change, ask the owner for an approved installed Chrome test environment, a Windows host and the required release evidence policy. Requalify on the exact artifact. Keep CI workflows, package identity, optional assets, API and protected Worker bytes independently auditable. The stale settings selectors, genuine Next image assertion, provider preparation, camera and gallery paths need original-equivalent cases. The qualification matrix records package, installed and provider gates independently.

## Proposed sequencing and owner decisions

1. Authorize narrow B02 and B01 investigations or repairs separately. Choose the test environments and whether to permit a matched live cohort. Do not combine journal changes with Worker setup or a version update.
2. Rebuild and replay the CURRENT/ACK, Manifest authorization, old client and exact destination matrices after each change. Choose whether demonstrably unsubmitted plans may be released. Keep uncertainty on the conservative path until the owner decides.
3. Qualify shared presentation and Cluddy on the proven state/receipt contract. Confirm preference policy and release-art requirements separately.
4. Preserve prior artifacts and complete version-scoped issue, documentation and evidence validation. Escalate actual profile/live permissions separately if needed. No executable repair authority is conferred by this draft.
