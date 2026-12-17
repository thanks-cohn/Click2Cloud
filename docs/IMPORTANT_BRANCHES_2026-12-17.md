# Click2Cloud — Important Branch Registry and Differentiation
**Recorded:** 2026-12-17  
**Repository:** https://github.com/thanks-cohn/Click2Cloud  
**Scope:** Owner-selected recent milestones and support branches. This is a **historical comparison / preservation map**, not a claim that these branches can be merged without integration work or that all features are production-qualified.

## FIRST VERIFIED RIGHT-CLICK SAVING MILESTONE — owner priority

**Branch:** [`source-acquisition-parity`](https://github.com/thanks-cohn/Click2Cloud/tree/source-acquisition-parity)  
**Commit:** [`0a4eee978e377f18e9df90781ce19c835fab7c07`](https://github.com/thanks-cohn/Click2Cloud/commit/0a4eee978e377f18e9df90781ce19c835fab7c07)  
**Installable builds:** ReDown Mini **0.1.17** and Python Research Kit **0.1.20**.  
**Owner's historical designation:** This is the **first demonstrated successful right-click saving fix** in the current milestone sequence, not merely a byte-fetch experiment or a precursor to later Golden Calf automation fixes.

This release documented the end-to-end Chrome workflow: select a displayed image, use the **native right-click → ReDown → destination** menu, and verify the Local output and Shelf History. It also corrected **cross-origin source acquisition without page CORS**, redirected image delivery, long-running saves even after the source tab closes, and original MP4 byte integrity. The source-byte and native-save result is the milestone; later Python clicking instrument changes must be described separately, not credited with first fixing right-click saves.

| Recorded acceptance | Result |
| --- | --- |
| Packaged physical Local campaign | **8/8 verified outputs, 9 attempts** |
| JavaScript / Python tests | **146/146 and 93/93 passed** |
| Cross-origin native saving; redirected image saving | **Passed** |
| Concurrent 32-second saves after originating tab closed | **Passed** |
| MP4 original-byte integrity | **Passed** |
| Three-provider cloud campaign | **36 slots skipped** (cloud accounts disconnected) |

In its controlled comparison, Mini matched Base v4 on a direct PNG and saved a redirected WebP that the tested Base failed to deliver. **Qualification limits:** that comparison does not establish all-around superiority over Base v4; cloud parity, inaccessible external sites and Windows physical acceptance remained unverified.

**Owner handoff:**
- [Installable Mini 0.1.17 ZIP](https://github.com/thanks-cohn/Click2Cloud/raw/source-acquisition-parity/laboratory/agent-native/evidence/source-acquisition-parity/redown-mini-0.1.17-unpacked.zip)
- [Research Kit 0.1.20 ZIP](https://github.com/thanks-cohn/Click2Cloud/raw/source-acquisition-parity/laboratory/agent-native/evidence/source-acquisition-parity/redown-mini-0.1.20-research-kit.zip)
- [Evidence and SHA256 checksums](https://github.com/thanks-cohn/Click2Cloud/tree/source-acquisition-parity/laboratory/agent-native/evidence/source-acquisition-parity)
- [Installation and owner commands, including `run --all`](https://github.com/thanks-cohn/Click2Cloud/blob/source-acquisition-parity/laboratory/agent-native/campaign13/PARITY.md)

**Do not confuse:** `golden-calf-instrument-repair` builds on this foundation with browser focus, OpenCV target proposals, X11 physical-hit checks and context-menu coordinate corrections; `codex/golden-calf-instrument` subsequently expands the testing/recording instrument. Neither replaces the original `source-acquisition-parity` achievement or its distinct evidence.

---

## 0. Shared foundation — nearest common ancestor of the four primary branches

**Commit:** [`5d151d7538807af87b007eb356cdeb8ea98da818`](https://github.com/thanks-cohn/Click2Cloud/commit/5d151d7538807af87b007eb356cdeb8ea98da818)  
**Reference branches:** `mini-017-release` and `onedrive-extraction` reached this commit. It preserves the native-input, upload, and restoration evidence checkpoint. All four primary branch heads descend from this exact commit.

**Important graph nuances:**
- `source-acquisition-parity` is an ancestor of `golden-calf-instrument-repair`. Golden Calf repair is **17 commits ahead, zero behind** relative to source acquisition.
- Aesthetics and licensing have a later shared ancestor, `33abae9128962cade40ff81512641b016852f874`, and then diverge.
- The four branches are **not interchangeable release variants**, and the common ancestor is **not** an automatically safe merge destination.

## 1. Owner-selected primary branches — ordered intentionally

### 1. Source acquisition and verified Local saving
**Branch:** [`source-acquisition-parity`](https://github.com/thanks-cohn/Click2Cloud/tree/source-acquisition-parity)  
**Pinned head:** `0a4eee978e377f18e9df90781ce19c835fab7c07`  
**Artifacts:** Mini **0.1.17**, Python Research Kit **0.1.20**.  
**Unique value:** Fetching original source bytes even when the website's own JavaScript cannot fetch an image, and handling cross-origin/redirect image acquisition. This is a **source-acquisition** improvement, distinct from driving the native menu or verifying remote provider delivery.

**Evidence:** [Source acquisition handoff](https://github.com/thanks-cohn/Click2Cloud/blob/source-acquisition-parity/laboratory/agent-native/evidence/source-acquisition-parity/README.md). The published Linux Chrome tests verified 8/8 Local outputs after 9 attempts, including image and screenshot cases; 146 Node and 93 Python tests passed. In a controlled comparison, Base did not complete a redirected WebP save whereas Mini saved the bytes; tested PNG outputs were identical. Delayed concurrent reads and MP4 fixture output were also checked.

**Limits:** All **36 cloud slots skipped** because Mini cloud connections were disconnected; no conclusion about real Google Drive, Dropbox, or OneDrive delivery. Do not generalize the one recorded Base comparison to every source, browser, or Base v4 release.

### 2. Golden Calf — targeted, pre-large-instrumentation repair
**Branch:** [`golden-calf-instrument-repair`](https://github.com/thanks-cohn/Click2Cloud/tree/golden-calf-instrument-repair)  
**Pinned head:** `439cdd2819ba1a4f8e7b2999e3617ef59b171535`  
**Unique value:** Extends the source-acquisition line with **native menu correctness**, **verified image-coordinate handling**, **independent image selection by provider by default** (exact pairing opt-in with `REDOWN_PAIR_IMAGES=1`), and two checksum-checking hotfix installers that back up the kit. The branch is **seven commits beyond** the protected Great Golden Calf milestone, affecting five files.

**Direct predecessor:** [`milestone/great-golden-calf-candidate`](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/great-golden-calf-candidate) at `204b9aef2d07b7b4dd1b7f48f1d9a209349975a9`. That milestone was **one commit beyond `99b9bc7a`**, changing 27 lines in `chrome_images.py` to preserve verified image coordinates before a native popup and avoid remapping image coordinates from popup accessibility geometry. The repair branch inherits this and changes the random-selection key by campaign/provider/route, preserving optional paired targets.

**Recorded owner field results in the Codex request** include 1/1 independently checked Local save and 16/18 cloud slots recorded as verified (16 attempts); later 9 receipt-complete outcomes had **REPORT_LIMIT**, meaning recorder proof was unavailable—**do not infer those saves failed or succeeded from the receipts alone**. Those owner observations are not independent live-provider object readback.

**The crucial missing Codex-directed clicking work — 17 commits after Source Acquisition (`0a4eee97`):**

| Commit | Specific improvement | Why it matters |
| --- | --- | --- |
| [`9c098309`](https://github.com/thanks-cohn/Click2Cloud/commit/9c09830920) and [`4b19347c`](https://github.com/thanks-cohn/Click2Cloud/commit/4b19347c7e) | Match physical foreground/activation to the browser PID already verified through CDP rather than relying on Chrome branding or window class. | Reduces false `NOT_CHROME` and wrong-window focus decisions; still fail-closed on identity disagreement. |
| [`da056422`](https://github.com/thanks-cohn/Click2Cloud/commit/da0564227d) | OpenCV image proposals, a grid of visible eligible image points, and diagnostic counters. | Helps the instrument discover image targets and choose actual clickable points rather than assuming a central pixel will work. |
| [`e8aa2769`](https://github.com/thanks-cohn/Click2Cloud/commit/e8aa276984) | Validate physical hits through X11 window ancestry instead of a client-origin probe. | Avoids false physical-hit rejection when the accessibility hierarchy/window coordinates disagree. |
| [`204b9aef`](https://github.com/thanks-cohn/Click2Cloud/commit/204b9aef2d) | Preserve verified pre-popup image point and independently authorize the final context-menu leaf. | Prevents a native popup from remapping the underlying image's screen coordinates. |
| [`2fc3a9ec`](https://github.com/thanks-cohn/Click2Cloud/commit/2fc3a9ecee) | Independent image selection per provider; `REDOWN_PAIR_IMAGES=1` for explicit paired comparisons. | Avoids forcing an image from one provider's pass onto another provider's changing feed. |

These were deliberate, targeted **Python-driven native click/selection fixes**. They are different from the extension's **source-acquisition byte-fetch enhancements**, and different from the **later large Codex recorder/History expansion**. The commit sequence also added separately pinned, hash-verifying, rollback-capable installers: `56c3c1cd` (PID), `09e7e17b` (vision), `99b9bc7a` (X11), `2f30bf0a` (menu), and `ed653f01` (independent targets). The subsequent commits `f1ecc064`, `c335fde0`, `0465653d` and `439cdd28` expanded **Codex instructions** rather than delivering the later recorder implementation.

**Evidence and qualification boundary:** The owner work order preserves 1/1 Local physical verification and 16/18 cloud-slot recorded success (16 attempts); after independent selection, recorder exhaustion caused nine receipt-only uncertainties. These reported observations are not an all-provider object-readback benchmark or proof of universal clicking superiority. The later Codex branch inherits these fixes, but its additional instrumentation work is a separate stage.

**Critical boundary:** This is the **selected rollback/development reference before the later large Codex recorder expansion**. The branch includes detailed **instructions requesting an uncapped recorder**, but **does not itself implement the later uncapped recorder**. The research recorder and History ownership changes belong to later branches. Do not conflate them.

### 3. Aesthetics — Cluddy and allowance UI
**Branch:** [`freemium-attempt-1-graft-02`](https://github.com/thanks-cohn/Click2Cloud/tree/freemium-attempt-1-graft-02)  
**Pinned head:** `e80254e275ca8cb997e5f46609b7f1663be7c514`  
**Unique value:** **Cluddy visual graft 02**: final header and allowance-drawer candidate, separate presentation/reference assets, icon mapping, theme and provider-logo artwork. The repo contains `laboratory/agent-native/cluddy-edition-reference/` and `freemium-attempt-1/icon-lab/` design references. This branch also inherits earlier freemium groundwork; it is **not** proof that licensing backend deployment or Stripe production payments work.

**Relationship:** Its direct parent is `freemium-attempt-1-graft-01` at `f257b1d714c4875d925cc7a22bcaf91fe7f8b609`. The final commit explicitly describes the Cluddy header / allowance drawer visual graft.

**Limits:** Aesthetic presentation is separate from correctness of provider saves, licensing authorization, payment processing, and actual installed-browser visual acceptance.

### 4. Supabase / Stripe licensing backend and commercial scaffold
**Branch:** [`milestone/licensing-lab-0.1.15.917-working`](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/licensing-lab-0.1.15.917-working)  
**Pinned head:** `0a8ca003c1c50a3bf94db7c37ff561ad50eaae04`  
**Unique value:** A **real implemented sandbox licensing foundation**, beyond the earlier design-only scaffold. The branch contains Supabase applied SQL migrations and internal policy/lease/payment/refund/dispute primitives; `licensing-v1` and `stripe-licensing-webhook-v1` Edge Function code; signed-lease qualification and customer API/webhook/sandbox evidence under `laboratory/agent-native/freemium-attempt-1/licensing-foundation/`.

**Predecessor/checkpoint:** `milestone/licensing-lab-0.1.15.910-working` is an earlier customer-journey sandbox checkpoint. The direct parent of the .917 head is `342281b2eb0953e93d81824e182c306bee4758d5` (not necessarily the .910 branch head). See `backend/SANDBOX-RUNTIME-HANDOFF.md`, `backend/WEBHOOK-QUALIFICATION-PASS.md` and the evidence JSONs in the licensing folder.

**Limits:** Reported sandbox qualification and code do not certify production Stripe checkout, production webhook routing, live charge/refund lifecycle, operational security, or customer release readiness. Treat tests as scope-specific.

## 2. Supporting branches — purpose, uniqueness, relationship, disposition

| Branch | Distinct contribution | Relation to primary branches / caution |
| --- | --- | --- |
| [`milestone/great-golden-calf-candidate`](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/great-golden-calf-candidate) — `204b9aef` | Minimal **native menu/image coordinate** fix (pre-popup anchor; authorize final native leaf). | Protected predecessor of `golden-calf-instrument-repair`; keep as rollback. |
| [`codex/golden-calf-instrument`](https://github.com/thanks-cohn/Click2Cloud/tree/codex/golden-calf-instrument) — `7c8c3fdd` | Full scale-up of Python/extension recording, campaign discovery, streamed paging and large qualification evidence; published **original Mini 0.1.17 + Kit 0.1.21** and **research-recorder Mini 0.1.18 + Kit 0.1.22**. | **25 commits ahead** of `golden-calf-instrument-repair`, not the owner-selected pre-expansion candidate. Physical Local and recorder stress testing documented; clouds disconnected/blocked in Codex environment. |
| [`codex/golden-calf-owner-history-repair`](https://github.com/thanks-cohn/Click2Cloud/tree/codex/golden-calf-owner-history-repair) — verified at `1a08c52d` when inspected | Refines History rendering, fail-closed output identity, recorder-session ownership and optional Simple-Start History verification. | **15 commits beyond** `codex/golden-calf-instrument`; later large-expansion descendant. Latest source hotfix not in previously qualified 0.1.22 distribution; requires a fresh kit and physical qualification. |
| [`milestone/licensing-lab-0.1.15.910-working`](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/licensing-lab-0.1.15.910-working) — `63c83d36` | Earlier working licensing sandbox customer journey and qualification handoff. | Retain as commercial rollback/checkpoint; less advanced than .917. |
| [`licensing-912-rollback`](https://github.com/thanks-cohn/Click2Cloud/tree/licensing-912-rollback) — `38525bd9` | Removed sandbox/payment captions below shelf licensing controls. | UI rollback; not a replacement for Stripe/Supabase backend. |
| [`freemium-attempt-1-graft-01`](https://github.com/thanks-cohn/Click2Cloud/tree/freemium-attempt-1-graft-01) — `f257b1d7` | Licensing/freemium specifications, early Supabase migrations, proprietary source-license commit. | Direct parent of aesthetics graft 02; not equivalent to the implemented .917 backend. |
| [`graft-2-mini`](https://github.com/thanks-cohn/Click2Cloud/tree/graft-2-mini) — `cb05db42` | Isolated graft diff audit and controlled logic verification. | Supporting evidence/experiment, not a main product integration branch. |

## 3. Golden Calf verified lineage — do not confuse these checkpoints

```text
source-acquisition-parity                      0a4eee97
  └─ [intermediate commits]
     └─ great-golden-calf-candidate            204b9aef  (popup/menu image-location fix)
        └─ golden-calf-instrument-repair       439cdd28  (+7 commits; independent images + installers + request)
           └─ codex/golden-calf-instrument     7c8c3fdd  (+25 more; large recorder/kit development)
              └─ codex/golden-calf-owner-history-repair
                                                (15 more; History/output integrity)
```

These relationships were verified with GitHub compare/merge-base results: zero commits behind at each displayed ancestry step. **The preferred Golden Calf primary is `golden-calf-instrument-repair`, not either `codex/` descendant.**

## 4. Feature ownership / integration boundaries

| Feature or evidence | Primary owner | Caveat |
| --- | --- | --- |
| Cross-origin website bytes, redirects, original Local file hashes | Source acquisition | Not a cloud-success guarantee |
| CDP-bound browser PID, OpenCV clickable-point proposals, X11 native-hit ancestry, popup-coordinate preservation and provider image independence | Golden Calf repair | Targeted click fixes and owner field evidence; recorder limits still exist in earlier Mini |
| Uncapped research recording, paging, high-volume qualification | **Later supporting Codex branch**, not selected primary | Do not silently graft it back; qualify independently |
| Cluddy, shelf header, allowance drawer, theme design references | Aesthetics graft 02 | Visual reference ≠ deployment/authorization |
| Supabase SQL, Stripe webhook, lease rules, refund/dispute backend | Licensing .917 | Sandbox tested; production unqualified |
| Original Golden Calf minimal rollback point | Great Golden Calf candidate | Preserve fixed commit |
| Licensing rollback points | .910 and licensing-912-rollback | Different purposes |

## 5. Preservation and merge rules

1. **Protect all four selected branch heads and the common ancestor.** Retain the intermediate Golden Calf and licensing checkpoints.
2. Never merge a whole branch only because a feature appears in it. Identify **exact file/commit ownership** and audit conflicts, auth, data migrations, regression tests, extension manifest and build artifacts.
3. Validate **source acquisition → physical native click → exact destination → independently verified bytes/object → History/recorder evidence** as separate proof stages. A receipt does not establish delivered bytes.
4. Keep Python research control and extension recording **logically independent** unless the owner expressly chooses integration. Timestamp and operation ID correlation may cross-check them; one recorder should not own, start, stop or silently mutate the other.
5. Keep Stripe/Supabase state and secrets out of research fixtures. Qualify sandbox and live commerce separately; never infer production readiness from sandbox tests.
6. The branch map records **owner selection**, not an automatic claim that all features on every branch are bug-free.

## 6. Evidence and reproducibility

- [Source acquisition qualification](https://github.com/thanks-cohn/Click2Cloud/blob/source-acquisition-parity/laboratory/agent-native/evidence/source-acquisition-parity/README.md)
- [Golden Calf repair owner instructions and hotfix chronology](https://github.com/thanks-cohn/Click2Cloud/blob/golden-calf-instrument-repair/laboratory/agent-native/CODEX-GOLDEN-CALF-INSTRUMENT.md)
- [Golden Calf post-expansion qualification, for comparison only](https://github.com/thanks-cohn/Click2Cloud/blob/codex/golden-calf-instrument/laboratory/agent-native/evidence/golden-calf/README.md)
- [Licensing .917 backend and verification](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/licensing-lab-0.1.15.917-working/laboratory/agent-native/freemium-attempt-1/licensing-foundation)
- [Aesthetic assets and reference](https://github.com/thanks-cohn/Click2Cloud/tree/freemium-attempt-1-graft-02/laboratory/agent-native/cluddy-edition-reference)

**Maintenance:** Whenever a checkpoint is promoted, record its head SHA, parent/merge base, tested scope, known limitations, rollback branch and specific features carried forward. This document is historical and should not be interpreted as moving any branch pointer.
