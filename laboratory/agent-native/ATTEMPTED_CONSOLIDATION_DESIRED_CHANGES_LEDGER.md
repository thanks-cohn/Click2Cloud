# NO CONSTRAINTS

**OWNER'S PRIMARY RULE — NO ARBITRARY LIMITS, RESTRICTIONS, OR PREEMPTIVE SAFEGUARDS.**

Build the generic, flag-driven Python tool **to work first**. Do **not** impose artificial caps on images, screenshots, scrolling, websites, frames, attempts, groups, duration, discovery, or operation counts. Do not invent limits to pre-solve hypothetical problems. The **only limits accepted at this stage are unavoidable realities of actual hardware, website behavior, and execution functionality**. Report those realities accurately rather than disguising them as product rules.

The operator decides what to do through explicit flags. An operator-requested count or duration is **their chosen workload, not a system-imposed ceiling**. Where no limit is requested, do not silently add one. Follow actual progress and real site exhaustion. If a future constraint proves necessary, **first demonstrate a successful implementation**, then show concrete evidence of the problem and propose the smallest necessary change for separate owner approval. Never quietly introduce constraints into the design.

**The flags govern BOTH workload and system interaction.** Independent Python operation is the default when no integration mode is requested; it is **not an unconditional prohibition** on future, expressly flagged interaction. No cross-system action may happen implicitly. The owner chooses any interaction mode through explicit flags and its precisely defined contract. **The extension source remains unchanged in this project.** Do not use architectural preferences to invent operational caps.

---

# Attempted Consolidation — Desired Changes Ledger

**Created:** 2026-12-17 (America/Chicago, CST)  
**Target branch:** `attempted-consolidation-2026-12-17-0518-CST-LATEST`  
**Exact implementation base:** `439cdd2819ba1a4f8e7b2999e3617ef59b171535` (`golden-calf-instrument-repair`)  
**Status:** **AUDIT + DESIRED CHANGES ONLY. NO FEATURE IMPLEMENTATIONS OR LIVE QUALIFICATION ARE CLAIMED.**  
**Owner's direction:** We develop and verify this ourselves. Do **not** write Codex requests, transplant later architectures, or change the extension. This file is a living change ledger, not an instruction to automatically implement everything.

## 0. Goal — a small, excellent, generic Python research instrument

**Give Python a normal website URL and flags; it performs precisely the requested actions.**

Examples of the intended outcomes:
- Visit any supported ordinary webpage, make **one screenshot**, without finding or selecting an image.
- Visit a webpage, **scroll and screenshot** each viewport until the requested count or actual exhaustion.
- Visit a Google Images results URL (e.g. results containing EmmaDoku images), **find the first 20 distinct eligible images in visible result order**, and physically right-click each one to the user's previously enabled Local ReDown menu destination.
- Do exactly the same thing on Wikimedia Commons, Unsplash, or other sites **without adding hardcoded site recipes**.
- Combine actions through flags if requested, without confusing their counts or requiring screenshot mode to discover photos first.

The **flags are the control plane**; the URL is input data. The core execution logic remains site-agnostic, deterministic, independently timestamped, and simple. Useful features from later branches may be studied as behavior, **not merged as code or architecture**.

Website and browser behavior may present real obstacles. **Do not preemptively forbid, skip, or cap sites based on hypothetical obstacles.** Attempt the requested generic workflow, observe what actually works, and truthfully report any real blocker.

## 1. FLAG-GOVERNED system interaction — owner chooses the mode

1. **No ReDown extension source changes in this consolidation**: no edits to its source, manifest, assets or packaged builds. This is about implementing Python, not rewriting ReDown.
2. **Default behavior when no interaction flag is supplied:** Python performs ordinary browser/desktop actions and owns its own evidence. ReDown performs its own saves and recording. Neither manages the other's internals by default.
3. **Explicit flags can govern a different interaction mode.** Such a mode is not forbidden in principle: the owner must select it and its exact allowed reads/actions must first be specified. No hidden coupling, automatic recorder ownership, or implied permission to change extension settings.
4. **No cross-system access in the initial generic test path:** do not call recorder APIs, read operation journals, inspect privileged status or internal History, or manage extension recording *unless and until* a separately defined, expressly selected flag authorizes that particular behavior. Merely adding a vague integration switch is not sufficient authorization.
5. **Human-equivalent gestures remain valid in every applicable mode:** navigate, scroll, point, right-click, choose a visually confirmed native menu leaf, and press `Alt+Q` when requested. These normal gestures do not constitute privileged extension access.
6. **Default destinations are owner-configured** and selected through visible native menus. Any future destination-management feature would need its own explicit flag and defined behavior; do not introduce it as an incidental dependency.
7. **Default evidence:** Python and ReDown independently timestamp their activity; later offline timestamp correlation may be added as its own defined operation. If the owner later selects a precisely specified observation/integration mode, only that flag's authorized data flow may occur. Timestamps alone never prove delivery.
8. A future overarching observer is **not part of the initial implementation**. Design it separately if requested, with specifically authorized actions and optional flags.
9. **Minimal changes only:** preserve working PID/foreground checks, OpenCV proposals, visible-image selection, OS hit checks, popup coordinate repair, and exact native menu-leaf verification. Do not recreate a research framework.
10. Never silently repeat a committed but uncertain save merely because delivery evidence is unavailable. Report that uncertainty.

## 2. Proposed flag contract (not yet implemented)

Flags below are **desired CLI semantics**, not a statement about current CLI support.

| Proposed flag | Desired meaning | Notes |
| --- | --- | --- |
| `--url URL` | Navigate to an HTTP(S) page | Repeatable URLs may be allowed later; one URL is the initial target. |
| `--screenshot` | Perform one visible-viewport screenshot operation | No image selection. Existing ReDown screenshot action is the **physical `Alt+Q` shortcut**; optionally record an independent Python diagnostic screenshot with a *separate* flag. |
| `--scroll-screenshot` | Repeatedly scroll and screenshot the current viewport | Capture the first viewport, then each new viewport as requested. No photograph prerequisite. |
| `--right-click` | Discover distinct visible images and physically invoke the native Save-to-ReDown destination menu | Must verify actual image hit and menu leaf before clicking. |
| `--count N` | Requested number of operations per selected action | In combined mode, default count applies to **each** selected action; not a total divided between them. |
| `--screenshot-count N` | Override screenshot count only | Especially useful in combined modes. |
| `--image-count N` | Override distinct-image save count only | E.g. 20 saves, with a single initial screenshot. |
| `--destination local` | Select already-enabled destination provider/menu target | Menu targeting based on user-visible item; optional `--route` for a uniquely identified preconfigured destination. |
| `--order sequential` | Process eligible images in their observed result order | Default for “first 20.” Visual order means page-position order, not necessarily source-page editorial/relevance rank. |
| `--order random` | Randomize image candidate order | Use `--seed` for reproducibility. |
| `--seed N` | Set deterministic random seed | Does not guarantee dynamic websites return identical content. |
| `--scroll-distance 0.8` | Scroll 80% of visible viewport per step | Could alternatively support pixel distance; avoid hidden page-specific movement. |
| `--scroll-delay SECONDS` | Brief settle allowance after scroll or continuation | Prefer detecting content stability over fixed sleeps where feasible. |
| `--max-duration SECONDS` | User-selected whole-run duration, only if explicitly supplied | **No hidden default deadline**; no system-imposed duration cap. |
| `--max-attempts N` | User-selected attempt count, only if explicitly supplied | **No hidden attempt limit**. Continue the requested discovery work while productive, reporting actual results. |
| `--preview` | Validate options, show planned action counts and destinations, **send no input gestures** | Must not mutate extension settings. |
| `--diagnostic-screenshot` | Save Python's own viewport evidence | Distinct from the physical ReDown `Alt+Q` screenshot action. |
| `--extension-interaction MODE` | **Proposed future, explicitly selected interaction mode** | Default `none` for the initial test; any other mode must have an individually defined permission/behavior contract before implementation. **Not a blanket authorization or a currently supported flag.** |

**NO CONSTRAINTS policy:** **FLAGS control counts, duration and optional system interaction.** Support any valid owner-requested count, including `--count unlimited`, with **no artificial product maximum, hidden deadline, hardcoded scan/scroll budget, site-count restriction, or arbitrary retry cutoff**. A run concludes when its requested goal is met, the site has genuinely run out of reachable content, or a **real, observed** technical limitation prevents execution. Existing physical hardware, website availability, and actual execution limits may be reported; do not invent rules to simulate them.

**Flag combination rules:**
- `--screenshot` alone: one screenshot unless overridden with a screenshot count.
- `--scroll-screenshot --count 20`: 20 viewport captures at distinct page positions if available. Stops early with explicit shortfall if genuinely exhausted.
- `--right-click --count 20 --order sequential`: seek 20 distinct eligible images; do not substitute random content or count unrelated thumbnails without reporting.
- `--screenshot --right-click --image-count 20`: one screenshot plus 20 image-save attempts.
- `--scroll-screenshot --right-click --count 20`: each action requests 20 operations; counts and results tracked separately.
- Do not presume an action succeeded because an input gesture was issued. Distinguish **planned**, **attempted**, **physically dispatched**, **independently verified**, **failed**, **blocked**, and **uncertain**.

### Illustrative commands — proposed, not executable yet

```bash
run --url "https://example.com" --screenshot
run --url "https://example.com" --scroll-screenshot --count 20
run --url "https://example.com" --right-click --count 20 --destination local --order sequential
run --url "https://example.com" --screenshot --right-click --image-count 20 --destination local
run --url "https://example.com" --scroll-screenshot --right-click --count 20 --destination local
run --url "https://example.com" --right-click --count 20 --destination local --preview
```

## 3. The small, deterministic discovery loop

For image saves, define one candidate loop:

1. Open the supplied URL in the exact verified browser/profile, document actual URL, viewport, navigation status and start timestamp.
2. Scan currently displayed, loaded, genuinely clickable images. Retain source URL and DOM frame information privately, deduplicate candidates, and order them by **visual page order** when sequential.
3. Select an eligible image not previously committed; ensure it is actually visible and unobstructed at a safe physical pixel point. Revalidate page, document and image before input.
4. Right-click through the OS (not an injected extension call), follow only verified, enabled native menu items to the requested previously configured destination. Log start/end timestamps, point, selected destination and gesture outcome in **Python-owned** evidence.
5. If no eligible new image remains, **scroll** a meaningful amount (document or correct nested scroll container), allow lazy-loaded images to appear, and rescan.
6. If scrolling cannot advance and new content does not appear, inspect **verified continuation controls**: e.g. “Load more,” “Show more,” “More results,” “Next,” pagination, accessible equivalents. Use button/link role, location and expected content-change behavior; never indiscriminately click arbitrary page controls, advertisements, shopping actions, login prompts or destructive elements.
7. Activate one safe continuation control, verify navigation/content advancement, rescan, and keep a record of visited pagination states to prevent loops.
8. Continue while new images, scrolling, navigation, or other real progress remains available; there is **no preset scan/scroll/click/time ceiling**. If the webpage genuinely offers no further content, **report exhausted**, how many were attempted/verified, and why.
9. If a target is rejected **before** a save gesture commits, choose another eligible target. If a save gesture commits but delivery cannot be checked independently, **do not retry it automatically**; preserve it as uncertain.
10. In the default independent mode, do not tie the discovery loop to extension recorder state, internal History or operation IDs. Any later explicitly flagged interaction must be separately specified and must not silently become a prerequisite of basic discovery.

A screenshot mode never needs steps 2–4: navigate, verify current visible tab, physically press the configured screenshot shortcut (or take a separately requested Python diagnostic capture), and log what Python observed. Scroll-screenshot repeats this on meaningful new viewport positions.

### What “first 20 images” actually means

Encounter-order **eligible image elements** in the visible search-results region as determined by general page layout, not a guarantee of the first 20 original-resolution assets or the search engine's private relevance ranking. Image search pages may supply previews/thumbnails and may reflow or use lazy loading. Python must preserve provenance and explicitly label when it saved or targeted a thumbnail. Generic extraction cannot guarantee that all results belong to EmmaDoku merely because the query mentions EmmaDoku.

## 4. Current baseline — confirmed read-only audit findings

Source: commit `439cdd28`, mostly `laboratory/agent-native/campaign13/`.

**Existing assets to preserve:**
- `chrome_images.py`: CDP-based URL navigation; multi-frame HTML `img.currentSrc` scanning; OpenCV visual proposals; multiple visible hit-point fractions; basic scrolling; per-provider independent image choice; physical native menu use.
- `desktop.py`: verified browser PID/native foreground activation; physical mouse and keyboard boundary checks.
- `windows14.py`: OS accessibility hit checks and native menu selection; the underlying screenshot path targets the visible tab rather than a particular photo.
- `campaigns.py`: `--url`, `--right-click`, `--screenshot`, `--count`, `--sequential`, `--format` and existing planning infrastructure.

**Critical gaps in the baseline:**
- `chrome_images.py:act()` calls `locate(target, True)` **before both** right-click and screenshot actions, unnecessarily requiring an image for screenshot campaigns. The screenshot gesture itself is `Alt+Q` and does not need a photo target.
- Python calls ReDown's privileged `status`, `destinations.set`, `menu.reconcile`, `debug.set`, `operations.list` and `operations.reconcile`.
- Python calls the extension recorder `start/status/stop`, loads `recorder.mjs` events, and requires recorder-matched evidence for certain “verified” results.
- Destination settings are changed/restored by Python; under the new contract, **owners preconfigure them** and Python must not mutate them.
- Local file proof currently requires filename, hash and other details acquired from **extension operation outputs**. Independent Python-only Local verification must establish its own before/after file evidence, byte size and hash without trusting extension internals.
- Basic scroll loop does not systematically look for general “load more”/pagination controls or robust nested scroll behavior.
- Default discovery can shuffle image candidates; “first 20” requires deterministic visual order.
- The baseline intentionally filters images via `document.images` / `IMG` / `currentSrc`. CSS backgrounds, canvas, video poster, shadow DOM and inaccessible/cross-origin frames can be missed; report support scope rather than asserting universal coverage.

**Artificial ceilings observed in baseline (all incompatible with NO CONSTRAINTS; remove from the new generic path):**
- Per-lane count `1..100`.
- `SCAN` limits `128` images per frame scan.
- At most `24` frames per scan.
- `discovery_budget` capped at `120`.
- At most `10,000` planned operations, `1,000` lanes, `257` groups.

**Do not preserve or replace these caps with new arbitrary maxima.** The user can request their own counts and limits via flags. Detect real progress/exhaustion and report actual hardware, website or execution errors. First prove the working engine; review any proposed operational constraint only afterward and only with observed evidence.

### Where the coupling originated

Earliest identified commit introducing this version of `chrome_images.py`:  
[`b42a07e2504204685b17f40f78563e5028f88a4d`](https://github.com/thanks-cohn/Click2Cloud/commit/b42a07e2504204685b17f40f78563e5028f88a4d) (2026-12-16). It predates `source-acquisition-parity` and both Golden Calf checkpoints. **It is incorrect to blame the subsequent two failed Codex branches for inventing all coupling.**

**Known useful milestones:**
- [`source-acquisition-parity`](https://github.com/thanks-cohn/Click2Cloud/tree/source-acquisition-parity) · `0a4eee97` — first documented successful native right-click saving milestone; 8/8 Local verified in its packaged campaign, 146 JS and 93 Python tests.
- [`milestone/great-golden-calf-candidate`](https://github.com/thanks-cohn/Click2Cloud/tree/milestone/great-golden-calf-candidate) · `204b9aef` — native-popup coordinate correction.
- [`golden-calf-instrument-repair`](https://github.com/thanks-cohn/Click2Cloud/tree/golden-calf-instrument-repair) · `439cdd28` — PID/focus, OpenCV and physical hit/menu reliability improvements. **Implementation baseline**.

## 5. Later Codex branches — read-only references; do not inherit their frameworks

| Reference branch | Commit | Valuable *behavior* to inspect | What to reject |
| --- | --- | --- | --- |
| [`codex/golden-calf-instrument`](https://github.com/thanks-cohn/Click2Cloud/tree/codex/golden-calf-instrument) | `7c8c3fdd` (+25 beyond repair) | Viewport screenshot selection; broader discovery and scrolling, including nested containers; useful diagnostics and per-site controls. | Recorder variant/API coupling, cross-system operation journals, expanded framework, uncontrolled scope. |
| [`codex/golden-calf-owner-history-repair`](https://github.com/thanks-cohn/Click2Cloud/tree/codex/golden-calf-owner-history-repair) | `1a08c52d` (+15 additional) | Lessons from Simple-Start's separation of recorder ownership and its failure/identity guards. | Simple-Start's extension operations/History introspection; ordinary modes' recorder coupling; carrying all 40 changes forward. |

**Why marked architectural failures:** Both introduced or retained *implicit* Python knowledge of internal ReDown state or recorder coupling, rather than making the relationship an explicitly chosen, precisely defined flag-controlled mode. This is **not** a claim that all tests or subfeatures failed or that future owner-authorized integration is prohibited. The later branches have valuable experiments but are NOT parent branches for this consolidation.

## 6. Evidence and result accounting

Python must own an append-only or durable action ledger with, at minimum:
- Run ID, input URL (redacted in shareable reports as needed), action and requested configuration.
- UTC wall-clock timestamp with offset plus monotonic elapsed time for each meaningful step.
- Browser profile/window identity; page identity/URL; viewport and scroll position.
- Candidate reference, visual order, page/frame and visible-target eligibility checks.
- Physical pointer coordinates, native menu label selected, click/shortcut dispatch result.
- The distinction between **no gesture**, **pre-gesture rejection**, **gesture dispatched**, **Local file independently verified**, **blocked**, **uncertain** and **true failure**.
- New Local-file filesystem observations from before and after gesture, canonical directory checks, symlink avoidance, file stability/size/hash when possible.
- Screenshot evidence provenance (a Python diagnostic image is **not** an extension delivery receipt).
- No secret tokens or raw credential leakage; keep private detailed runs separate from shareable summaries.

For cloud destinations, a physical gesture is **not** proof of upload; until a separately authorized independent external check is available, classify cloud delivery as **unverified**. Preserve the evidence, don't invent success.

## 7. Functional proof milestones (not workload ceilings)

**Phase A — pure audit:** Confirm existing interfaces and exact blockers. No functional changes.

**Phase B — one screenshot:** One arbitrary HTTP(S) URL, visible browser window, physical `Alt+Q` or requested Python diagnostic capture, **zero image selection**, independent Python timestamps. Prove that the absence of `IMG` nodes does not block a screenshot.

**Phase C — one physical Local save in default independent mode:** One ordinary visible image; use existing Golden Calf PID/window/point/menu safety; preconfigured Local menu target; independently observe a new stable Local file. Prove that this mode requires no extension recorder or operation-journal calls.

**Phase D — first 20:** One provided search/gallery URL; sequential distinct image discovery, scroll, load more and paginate as needed. **20 is merely an example requested workload, never a maximum.** Record requested, dispatched, verified and shortfall counts separately.

**Phase E — varied sites:** Run the *same* flags and logic against at least two additional permitted/free image sites. Note thumbnail differences, lazy loading, inaccessible media and exhausted pages; no site-specific branches.

**Phase F — combined flags:** Screenshot + right-click and scroll-screenshot + right-click; independent counts, stop conditions and evidence. No action may require prerequisites belonging only to another action.

On each phase: preserve original `439cdd28` physical clicking regression coverage, run tests that exist, and halt feature expansion on serious regressions. Do not weaken browser ownership or physical hit verification just to pass.

## 8. Minimal-scope implementation rules — no operational limits

- No code changes are authorized by this ledger alone.
- No Codex requests or agents. No extension source/artifact changes.
- No copying entire `discovery.py`, `recording.py`, recorder subsystem, campaign framework or History verification system from the later branches.
- Make the **smallest source change justified by a reproduced blocker**; avoid speculative helpers, flags or additional abstractions.
- Do not execute gestures on untrusted pages without explicit operator invocation; preview must remain input-free.
- Log and preserve failures; never silently skip target identity checks, invent “verified” results or blindly repeat an uncertain save.
- Finish each selected feature and prove it works. **Do not interpret a test milestone as an arbitrary cap on future workloads or future development.** Any additional operational constraint requires a demonstrated need after successful implementation and separate owner approval.

## 9. Running change ledger (append evidence, do not rewrite history)

| Date (CST) | Kind | Change or finding | Status | Evidence |
| --- | --- | --- | --- | --- |
| 2026-12-17 | Branch baseline | Created `attempted-consolidation-2026-12-17-0518-CST-LATEST` from `439cdd28`. | Completed | Branch base ancestry |
| 2026-12-17 | Read-only audit | Screenshot workflow unnecessarily calls image `locate()`; browser shortcut itself targets viewport. | Confirmed source finding; not repaired | `chrome_images.py`, `windows14.py` |
| 2026-12-17 | Read-only audit | Python controls extension recorder, config and operation journals; the coupling predates repair. | Confirmed source finding; not repaired | `chrome_images.py`, `b42a07e2` |
| 2026-12-17 | Desired interface | Generic URL + flags; screenshots, scroll-screenshots, native image saves, deterministic ordering, continuation and **NO CONSTRAINTS**. | **Desired; not implemented** | Top-level rule, Sections 2–3 |
| 2026-12-17 | Architecture | **FLAGS determine system interaction**: default independence, explicitly flagged and precisely specified optional interaction later. No implicit cross-system control. | **Desired; not implemented** | Sections 1–2 |
| 2026-12-17 | Documentation | Created this desired changes ledger only. | Completed | This file |
| 2026-12-17 | Owner correction | **NO CONSTRAINTS** is the highest-priority requirement. No invented caps, deadlines, scroll/scan/retry maxima or preemptive restrictions. Prove functionality first; seek approval for a constraint only after showing real evidence. | **Documented; not yet implemented** | Top of this ledger |
| 2026-12-17 | Owner clarification | **Interaction between Python and ReDown is determined by explicitly selected FLAGS**, not an absolute ban. Default remains independent; future integration must be deliberately selected and precisely defined. Workload counts/durations are owner flags, never hidden product limits. | **Documented; not implemented** | Top-level rule; Sections 1–2 |
| TBD | Implementation | Source changes, live field tests and qualifications. | **Not started** | Append exact commits/test results when performed |

**Immediate next action when authorized:** choose one observed failing screenshot or Local gesture and fix *only its narrow Python-side prerequisite*, then verify before proceeding. This file does not authorize starting implementation automatically.
