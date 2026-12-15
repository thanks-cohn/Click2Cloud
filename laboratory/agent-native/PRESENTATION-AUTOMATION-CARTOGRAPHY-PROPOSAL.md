# Proposal — Universal Presentation & Automation Cartography
**Status:** owner-review proposal; read-only research campaign proposed, not authorization to modify runtime.  
**Base:** `onedrive-extraction` at `5d151d7538807af87b007eb356cdeb8ea98da818` (Mini 0.1.15 / Research Kit 0.1.18).  
**Protected donor:** Base V4 `fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4`.  
**Prior result:** [OneDrive release and evidence](evidence/onedrive/README.md), [technical knowledge](evidence/onedrive/KNOWLEDGE.md). Preserve both unchanged.

## 1. Owner intent

The owner wants to know and ultimately control **everything the customer sees**, without gambling with working Local, Google Drive, Dropbox and OneDrive functionality. Determine the normal face first; identify everything that appears, disappears, changes, overlays or interrupts it; distinguish those changes from notifications. Link every presentation fact to what the automation actually needs to see, recognize, interact with and verify.

This is cartography, not a redesign, notification rewrite, new skin, History image implementation or provider extraction. Repair, not reinvent. The eventual aesthetic system must be independently adjustable without forcing functional changes or silently breaking physical automation.

## 2. Preserve the actual baseline

- The published release is Mini 0.1.15 / Kit 0.1.18; runtime and kit source pins are recorded in the release README. Preserve the published ZIPs, checksums, evidence, extension ID `ajppphdiamdobknpamcheohmdbdbeoal`, browser profile, settings and receipts.
- The published controlled physical run documents 16 complete receipts (6 All, 2 Screenshots, 8 Right-click), with no independent live Microsoft verification. The owner subsequently reported successful live OneDrive right-click and All runs (4/4 and 6/6 receipts respectively, restoration verified in the All run); treat those as owner-reported evidence pending ingestion and independent review, not as a new audited release or certification. Do not replace or overstate the prior result.
- The release notes identify Windows UI Automation, display scale, real expiry/revocation, cross-provider contention, and longer runs as unverified. Preserve these limitations.
- Read root AGENTS.md and the completed OneDrive work order as historical baseline context. The root work order remains unchanged on this proposal branch. A future execution request must explicitly activate this proposal rather than inadvertently rerun the old OneDrive campaign.

## 3. Classification: Fixed, Additive, Notifications

Classification is by role and lifecycle, not CSS implementation or whether a DOM node happens to exist in markup.

**F — Fixed / normal face:** ordinary structure and essential control/data slots. A provider card consists of provider identity (name/logo), connection state and primary Connect/Log out action. State and button label may change within that same fixed slot; a state change does not itself constitute an additive element. Local has availability, not a fictitious authentication requirement. Navigation, ordinary controls, destination choices, History filenames and essential record data remain part of their respective normal faces. Fixed layout and dynamic values must be separately described.

**A — Additive / conditional presentation:** anything introduced, revealed, expanded, substituted or temporarily modifying a normal surface as a consequence of a condition. Examples: inline provider guidance/errors, extra recovery controls, progress indicators, manifest preview panels, warning text, disabled/unavailable states that change visible treatment, overlays or disclosures, debug detail panels, and empty/loading/error variants. Record whether it consumes space, changes hitboxes or obstructs other controls. A simple state change inside a fixed slot remains F with a state variant; classify new or structurally changed presentation separately. Distinguish user-opened disclosures from unsolicited additions. Do not automatically move all A elements into notifications.

**N — Notifications / event communication:** messages emitted because an event occurred, with independent presentation/lifetime. Record Shelf notice, toolbar badge/title, browser or page overlays where they exist, and all other channels separately. A notification may occupy layout space in the current implementation; record that fact rather than assuming an overlay. Split audience into:
- N.C: consumer-facing, expressive, marketable, potentially Cluddy, celebratory, animated, helpful. Consumer warnings/errors still communicate true state and useful actions; do not hide failures or substitute celebration for evidence.
- N.D: developer/debug, ordinary precise language, codes, provider, operation/output correlation and technical evidence. Diagnostic recording remains available independently of whether a debug popup is visible.
One event can yield both classes. Audience is an orthogonal property of F and A as well; do not force persistent debug data into notification delivery.

Cross-cutting: identify informational copy, visual assets, status colors, animations, accessible-only labels, tooltips, native Chrome menu/consent, OS dialogs and externally controlled surfaces. Mark owner-controlled vs browser/provider-controlled. Distinguish functional labels, legal/security/consent disclosures, user decisions and raw data from discretionary copy. No removal of necessary recovery, confirmation, privacy information or persistent error access.

## 4. Source reconnaissance and coverage

Start at the pinned commit, then confirm actual imports and rendering paths. Initial source leads (not an exhaustive inventory):
- [shelf.html](../../redown-mini/src/shelf.html), [shelf.css](../../redown-mini/src/shelf.css): structural face, initial text, hidden slots, styling tokens, sizes and states.
- [shelf.mjs](../../redown-mini/src/shelf.mjs): renderProviders, renderManifests, renderActivity, renderLoading, error map, selection status, shortcuts, capacity, debug disclosures and event handlers. Existing IDs include drive-card/drive-state/connect; dropbox-card/dropbox-state/dropbox-connect; onedrive-card/onedrive-state/onedrive-connect.
- [notifications.mjs](../../redown-mini/src/notifications.mjs): 45 explicit first-match rules and terminal suppression row; message, severity, lifetime, stale-event/duplicate handling; verify actual counts and all event producers. Shelf error map has 72 explicit entries as initially counted; validate rather than assume all reachable.
- [worker.mjs](../../redown-mini/src/worker.mjs): badge, title and notification event emission. Inspect runtime messages, failure paths, delivery surfaces and event timing.
- [rate-ui.mjs](../../redown-mini/src/rate-ui.mjs), [policy.mjs](../../redown-mini/src/policy.mjs): rate settings, validation, explanatory feedback, quotas.
- [reports.mjs](../../redown-mini/src/reports.mjs), [observation-ui.mjs](../../redown-mini/src/observation-ui.mjs), [observation.html](../../redown-mini/src/observation.html), [disclosures.mjs](../../redown-mini/src/disclosures.mjs): debug face, confirmation prompts, reports and console.
- [menu-preferences.mjs](../../redown-mini/src/menu-preferences.mjs): portable notification/visual flags and styles. Recognition in a schema is not proof of runtime implementation. Trace active, inactive, preserved and legacy settings distinctly.
- Follow browser.mjs, api.mjs, destinations.mjs, navigation.mjs, contract.mjs, provider and recorder paths, manifest, generated build/package membership and tests to identify indirect text, native menu names, Chrome-owned surfaces and unhandled messages. Include unrecognized raw error fallback, conditional CSS content, title/aria labels and native dialogs. Exclude private data values from public examples, but document their template and semantics.

Build a complete source-to-surface inventory, not a hand-selected list of successful states. Deduplicate equivalent messages while retaining all producers, consumers and trigger differences. Identify orphaned strings, impossible/unknown branches and places where reachability cannot yet be proven.

## 5. Presentation registry (research artifact, not runtime API)

Create a machine-readable versioned JSON registry, its JSON Schema, and a human-readable catalog generated or checked against it. Each entry has:
- stable proposed presentation ID, existing identifiers/selectors, source file + line/range + pinned revision, build/surface, owner/control boundary, class F/A/N, audience, subtype, parent/slot and related event IDs;
- exact text/template, parameters (redacted examples), visuals/icon, semantic role, accessible name and state variants;
- initial visibility, trigger predicate, producer, consumer, priority, precedence, appearance/disappearance conditions, duration, dismissibility, suppression/replacement and recurrence rules;
- position/layout region, normal/alternate bounds or measurement strategy, effect on parent layout, focus/tab order, click hit area, overlap/occlusion, motion and reduced-motion behavior;
- interaction/action, eligibility, expected outcome, existing recovery path and persistent access for unresolved conditions;
- dependency on functional APIs, read/write boundary and whether presentation can fail independently;
- machine observation contract (section 6), test/evidence refs, coverage status, limitations, allowed aesthetic edits vs invariants.

Use explicit values for not applicable, not observed, externally controlled and unknown. No invented identifiers described as implemented. Preserve exact current text internally; proposed replacement copy and relocation decisions are separate, clearly labeled fields. Do not normalize away distinct states. Map per-surface normal face snapshots and state-transition deltas (what is fixed, what is added, changed, hidden, moved or replaced); build a state matrix covering provider connection, folder readiness, pending/complete/partial/failed/uncertain saves, manifests, loading and debug modes. Document the ordinary face in each tab, not just Providers.

Create a separate design-decision queue: preserve, simplify, relocate, redesign, or leave pending owner review. The owner's desired provider face is name, connection state and primary button, with optional logo. Treat extra prose as relocation candidates; keep recovery actions reachable. Do not implement these decisions in this campaign.

## 6. Automation contract — equal priority

Crosswalk each presentation entry to the matching instrument at `laboratory/agent-native/campaign13/` (Kit 0.1.18). Inspect actual references in windows14.py, linux14.py, desktop.py, vision.py, acquire.py, daily14.py, journeys.py, routes.py, research.py, witness.py, plan14.py, render14.py, checks.py, related tests and package sources; follow imports instead of assuming a file's role. Record the exact selectors, accessible labels, roles, text anchors, image anchors, keyboard sequences, positional assumptions, wait predicates and receipt parsing that the instrument relies on. Include settings restoration markers, refresh/reconciliation and report export flows. Check any research-site dependency separately; site content is not extension UI.

For each element/state record:
- Does the machine need to observe, interact, wait, ignore, or independently verify it? What is the precise existing dependency? Which journey/action uses it?
- Stable semantic ID, accessible role/name/value/state; DOM locator where authorized; physical image/visual anchor and expected region; fresh geometry after layout changes, minimum usable target size, keyboard/focus path, and reliable alternatives where available.
- Expected before/after state and completion predicate; separate UI feedback, receipt correlation and independent provider/storage proof.
- Timing, visibility, animation, polling/timeout, offscreen/clipping, focus theft and stale bounds risks; test side-panel widths, scaling, scroll, debug open/closed, transient notices, keyboard navigation and reduced motion where evidence permits.
- Cosmetic freedom (palette/font/outline/shadow/animation subject to geometry/readability) vs stable machine contract. If current physical vision depends on colors, text or pixels, mark those as compatibility-sensitive until a verified replacement exists. Never assume DOM IDs alone solve desktop automation.
- Exact compatibility or failure evidence, observed vs inferred, machine-visible vs customer-visible, and fallback behavior. A missing machine witness is not a reason to change the production interface in this research campaign.

Produce a reverse dependency map from each journey/instrument predicate back to presentation IDs. Mark every unmapped physical dependency and every actionable surface without an automation contract. Identify future stable semantic observation interfaces as proposals, not implemented endpoints. No injection into customer pages, bypass of Chrome/provider consent, or substitution of direct API execution for physical input when the journey requires physical input. A green badge or Cluddy smile is never independent proof of a saved object. Correlate with existing History operation/output IDs and actual verification evidence; preserve REVIEW_PENDING for receipts awaiting external review.

## 7. Research method, boundaries and evidence

1. Verify base revision and protected artifact hashes; inventory all relevant source/build surfaces. Pin source references and label any unavailable input.
2. Static extraction (HTML, styles, JS literals/templates, conditional render and notification producers, schema, native and external surface maps); crosswalk source and instrument dependencies. Record gaps, don't guess.
3. Where feasible and separately authorized, inspect baseline UI in a dedicated test profile and read-only/static fixtures; exercise conditional display in controlled fixtures without changing real accounts, production files or the owner's working profile. Distinguish static, simulated, physical desktop, and real provider evidence. No new live saves, consent, or destructive fault injection merely to produce a screenshot. If live actions would be necessary, record deferred checks; do not claim them.
4. Record fixed-face snapshots and additive/notification transitions, redacting private account details and credentials. Compare source and observed visibility; document disagreements. For any timed tests honor the owner's single aggregate 40-minute allowance if explicitly activated for the campaign; no fresh independent budgets. Stop and publish partial truthful coverage if blocked. No mandatory live regression gates for a documentation-only campaign.
5. Publish registry, schema, readable catalog, source/automation crosswalk, state matrix, evidence index, risk/opacity register and prioritized design-decision queue. Provide reproducible audit instructions, counts and denominators (identified / classified / source-linked / automation-mapped / observed / unresolved). Verify output consistency and remote publication. Record source hashes/unchanged diff.

Allowed modifications in a future authorized cartography campaign: proposal, documentation, registry/schema, standalone research-only extraction/validation scripts and evidence in a dedicated research directory. No extension source or packaged runtime, provider/OAuth, Worker, API behavior, menus, routing, settings, notification runtime, History storage, permissions, research instrument runtime, existing artifacts/evidence, production site or Base V4 changes. No reformatting protected files. Do not deploy, merge, release a new runtime version, modify AGENTS.md as a side effect or overwrite any package. Preserve secrets, account identifiers and signed URLs. Do not require site redeployment or an external witness to finish the static map.

## 8. Acceptance and future work

A credible result identifies all known ordinary faces, conditional changes and notification channels with trigger/lifecycle/appearance and corresponding automation dependencies; it explicitly enumerates unresolved branches and coverage limits. It shows how each provider's card could be simplified later without removing any recovery function or compromising physical recognition. It verifies that the implementation and packaged baseline remain unchanged, not that a redesign works.

Later, separate owner-approved campaigns may (a) centralize the presentation registry/notification text with strict compatibility and rollback, (b) implement small isolated aesthetic edits or skins, (c) develop an optional appearance API, and (d) separately research the Base V4 live image read path for visual History. None of these are this campaign. The proposal is independent of any decision to proceed with History images.

**Owner principle:** complete knowledge and control of what the customer sees; complete machine observability of what automation needs; no interference with working functionality. Artistic freedom must be built on explicit, measured invariants, not on a promise that appearance cannot break automation.
