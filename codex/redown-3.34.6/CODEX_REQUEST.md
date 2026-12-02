# ReDown 3.34.6 — Fresh Key + Click from 3.34.4

Read [READ_FIRST_FAILURE_ANALYSIS.md](READ_FIRST_FAILURE_ANALYSIS.md) before implementation. Owner direction, December 2, 2026.

## 1. Binding end goal

**Chord + Click. Done.**

Hold the configured key combination, click an image, save that image to the cloud. New input. New tab. Existing engine. The customer should not need to understand HTML, links, website structure or provider internals.

Deliver TWO distinct, practical, genuinely working selectable default bindings. Codex chooses the combinations independently: Alt + Click and Ctrl + Shift + Click are neither mandatory nor prohibited. Select whichever pair actually works best across ordinary websites and the existing cloud providers. One is preselected in the new-binding editor, the other is a readily selectable alternative. Both must have equivalent functionality. Do not activate an unconfigured binding.

The goal is maximum practical compatibility: any ordinary accessible image, in any configured website context, through any of the four existing providers. Linked and unlinked images, buttons, cards, galleries, accessibility-role containers, draggable, responsive and dynamically loaded images must not be disqualified by their markup. Save the actual clicked image, never the surrounding hyperlink destination, HTML document or screenshot substitute. No competing local download, new tab, unwanted navigation or competing site action from the recognized saving gesture. One click means one logical save; repeated distinct clicks while holding the keys mean distinct saves. No routine second click, forced Shelf opening, manual file transfer, needless confirmation or additional permission request. Existing authorization and recovery apply. Ordinary nonmatching clicks and typing retain normal behavior.

## 2. Absolute foundation requirement

Work ONLY on thanks-cohn/Click2Cloud branch codex/redown-3.34.6, created from 3.34.4 evidence/research tip 26ea2daa3124e3097b038f7b8ec090f1c806f261, inheriting production runtime 9a7755305fe7b718d89eff92732512ad0d200a61. Verify ancestry and actual production tree. Target version 3.34.6; preserve extension ID and existing profile compatibility.

NO inheritance from 3.34.5 or the superseded codex/redown-3.34.6-key-click-repair branch. No merge, rebase, cherry-pick, copying, transplantation or reuse of their code, tests, UI, assets, configuration, documentation or architectural design. Do not consult those branches as engineering references. Independently implement using only .4 and the present owner requirements. The original .5 candidate is preserved separately. The independently authored failure analysis in THIS directory is an account of rejected outcomes, not a source of implementation. 

Read .4's [shortcut research](../redown-3.34.4/research/SHORTCUTS_ARCHITECTURE_AUDIT.md), [research index](../redown-3.34.4/research/RESEARCH_INDEX.md), probes/results, [audit](../redown-3.34.4/AUDIT.md), [roadmap](../redown-3.34.4/ROADMAP.md), [historical intended implementation](../../11.25.2026/MY_INTENDED_IMPLEMENTATION.md), [shortcut specification](../../11.25.2026/SHORTCUTS_TAB_SPECIFICATION.md) and current API reference. Present assignment supersedes conflicting historical provisions. Reuse actual .4 production machinery and test ecosystem.

## 3. No self-imposed product restrictions

Product outcomes are binding; technical approaches are delegated. Do not introduce arbitrary exclusions, approval steps, permission prompts, artificial limitations or additional customer work in the name of safety, convenience or avoiding engineering difficulty. Use existing .4 permissions and legitimate authorization; no additional permission requests or scope expansion for this assignment. Preserve actual browser and provider authority boundaries without inventing stricter product policies. If a real boundary prevents a required outcome using existing permissions, investigate and demonstrate it; mark the requirement unmet, not accepted. Do not bypass consent or claim inaccessible resources can be saved.

Ordinary browsing preservation applies to NONMATCHING interactions, not a positively recognized configured image-save gesture. No passive observer that leaves competing browser actions intact as a substitute for correct gesture ownership. No unlinked-only mode, blanket ancestor blacklist, arbitrary load/focus/timing condition or broad exclusion of ordinary accessible images simply to get tests passing. Do not redefine success, reduce the required image matrix, present workarounds as completion or change the product vision without explicit owner direction. Report genuine technical blockers with reproducible evidence. Functionality first.

## 4. Choose two working defaults and build the input

Independently use .4's actual installed-browser probes, XTest/CDP or existing equivalent to evaluate practical candidates. Test browser/OS delivery, site conflicts, existing Chrome/ReDown shortcuts, exact key combinations, held-key chords where appropriate, layouts and ergonomics. Select two independently working choices, not two keys that merely generate events. Keep the existing four Chrome commands, current custom/unassigned values and focused shortcuts. No broad keyboard capture or unrelated shortcut settings redesign.

Create the smallest reliable input adapter. Determine actual clicked image/source independently of link href; support responsive currentSrc, dynamic images and ordinary accessible containers. Investigate accessible frames, shadow DOM, image maps and lazy sources. Aim for widest compatibility within existing .4 source capabilities; investigate specialized SVG, CSS backgrounds, blob/data and other contexts rather than arbitrarily dismissing them or inventing an additional transfer engine. No false universal guarantee for protected/inaccessible browser contexts.

Synchronously take ownership of a recognized configured image-saving gesture and prevent the competing default/browser action before asynchronous saving. Investigate supported event handling and representative website event handlers; verify actual outcome, not just event flags. Preserve normal clicks, editing and browsing outside the matched action. Use the legitimate existing browser APIs and input provenance; no fabricated native events. Freeze the selected source, binding and target as appropriate; avoid unnecessary rejection when a customer switches tabs, navigates, closes Shelf or the worker starts slowly. Preserve genuine authorization, revocation, target identity, duplicate prevention and uncertain-publication reconciliation. No unnecessary arbitrary expiration/focus restrictions. Use existing feedback/diagnostics and tracking so failures are truthful and actionable, not silently discarded.

## 5. Dedicated configuration tab and existing engine

Official tab name: Key + Click. Existing Screenshots tab is the visual and functional reference. Reuse actual .4 controls, provider/account/destination selectors, validators, API-backed settings and appropriate persistence. Choose gesture, existing authorized target and website scope, Save. Add/edit/enable/disable/remove; Cancel leaves existing configuration unchanged. Preserve host/subdomain semantics, same gesture on disjoint sites, exact-host precedence and no silent displacement. Keep supported reasonable configurable choices; do not hardcode an arbitrary candidate pool. Two qualified defaults are mandatory; more choices are optional. Preserve existing navigation and independent Screenshots configuration.

Extend .4 authoritative shortcut registry minimally and compatibly. Preserve V1 keyboard overrides, actual Chrome commands, unrelated settings, stable binding IDs and original admitted targets. Audit writes/reset/migration/rollback. Use appropriate distinct validators for keyboard vs pointer input; one authoritative owner. Maximize practical authorized API access. No new permission prompts, broad access request, separate shortcut manager or competing registry. Live edits propagate to already-open instrumented tabs without ordinary refresh. Surface actual readiness; if a pre-install page genuinely needs a one-time refresh with existing capabilities, document and indicate this instead of silently claiming readiness or forcibly reloading.

Route the selected image through .4's existing Google Drive, Dropbox, OneDrive and Cloudflare R2 machinery. Reuse existing source acquisition, Basic byte-only policy, R2 Worker, authorization, recovery/continuation, transfer, Queue, verified publication, receipt, History and allowance. No new upload engine, auth engine, screenshot substitute or fabricated native menu event. Preserve original authorized account and destination through recoverable interruptions, no second click where existing continuation supports it, no cross-account/provider fallback or replay of uncertain writes. Actual consent, logout and cancellation remain authoritative. Shared changes require demonstrated necessity and regression verification.

## 6. Independent programmable customer acceptance

Set the expected outcomes before implementation. Reuse .4's actual installed extension, real UI, existing laboratory, APIs, fixture providers and input tooling. Direct API/model tests do not qualify actual browser gesture delivery. Test EACH of the two chosen default bindings through ALL FOUR provider fixtures, with actual browser input:
- Linked and unlinked images, including a link to a distinct HTML document and to a different image. Verify actual displayed image, not link destination.
- Ordinary images in cards/galleries/buttons/role/draggable containers, dynamic and responsive images; test additional accessible contexts investigated.
- Browser downloads, tab/window creation, navigation, focus and competing website handlers (capture/target/bubble, canceled and uncanceled side effects). Verify no unintended competing action AND correct cloud save in the same case.
- Repeated deliberate clicks, normal click controls, unrelated key combinations, synthetic input negative controls, disabled/unconfigured sites, edit/cancel/disable/re-enable, two open tabs changing settings, worker restart, immediate navigation/tab change, auth recovery, provider failure, logout/revocation, same-profile upgrade/rollback, independent right-click and screenshot operations.

Use independent expected source bytes/digest, actual account/target and object count, Queue/receipt/History/allowance, browser download count, new tab/navigation and site-side observable action. Preventing a download without saving is a failure; uploading while also opening a tab is a failure. Never count ordinary linked-image rejection as success. Use cheap seeded cases where useful, targeted installed-browser experiments and reproducible single-case/extended commands. Preserve truthful expected/actual evidence and negative controls. Do not substitute test count for functionality.

## 7. Image Appearance — secondary, independently implemented from .4

After independently buildable Key + Click functionality has been established, implement the separately requested modular Image Appearance feature from .4's existing aesthetic host and Settings patterns. No .5 code, assets or design import. Settings > Aesthetic > Image Appearance, shared reusable preset catalog and validated local preference, PS2 Era default in History AND Image Gallery. Approximately 400 ms subtle fade, scale .97 to 1, restrained brightness 1.2 to 1, smooth deceleration. Also lightweight selectable Soft Fade, Gentle Rise, Soft Zoom and Instant. Preserve existing themes, loading, bytes, cache, media, interactions and layouts. Ready-only animation, cached images visible, fail-open, reduced motion, no repeated animation of unchanged visible images, bounded concurrency and no additional fetching/processing. Separate checkpoint and visual/persistence tests; no unrelated aesthetic work. Do not let this secondary feature displace the Key + Click objective.

## 8. Checkpoints, regression and handoff

A: Verify exact .4 foundation, baseline evidence (939 reported tests), actual existing APIs and protected workflows. Independently research candidate bindings and define acceptance oracles.
B: First establish positive vertical slice on actual linked/unlinked images, both selected choices, verified cloud bytes and zero competing browser actions. Extend all four provider and ordinary accessible image coverage, settings, lifecycle and recovery. Produce independently buildable Key + Click checkpoint before aesthetic work.
C: Independently add Image Appearance on .4-derived runtime; separate buildable checkpoint.
D: Integrated engineering, installed-browser and existing regression qualification, exact package and handoff. Protect native Simple/Narrow/Depth, both screenshots, all four providers, onboarding, toolbar/Shelf, authorization/cancel/reconnect/logout, storage/recovery, History/Queue, media, file operations, themes and shortcuts. No unrelated refactors. Physical Windows/real websites/live authorized provider owner acceptance remains distinct from fixture evidence.

45-minute execution limit; begin handoff at minute 35, push by minute 45. If required behavior is blocked or untested, report FAIL/BLOCKED/NOT RUN and last safe buildable checkpoint, not completion. Time pressure does not authorize weaker requirements. Do not proceed to optional polish while primary functionality remains broken.

Deferred: General cloud versus ReDown folder redesign (new selectors/default/folder preparation/fallback for that project), Local Downloads/Downloads tab, Onyx, LongShot, Save Page as PDF, accounting/subscription redesign and distribution.

## 9. Permanent documentation

Deliver in codex/redown-3.34.6/: this assignment and failure analysis unchanged, ROADMAP.md, KEY_CLICK_IMPLEMENTATION.md, CHANGE_LEDGER.md, CUSTOMER_JOURNEY_TESTS.md, AUDIT.md, DELIVERABLES.md, exact replay scripts/results, runtime commit, package ZIP/SHA256 and complete package inventory, API reference updates as necessary. Provide one copy-pasteable Windows CMD build command pointing to exact runtime and opening unpacked folder.

For every run reconcile detailed ledger to actual Git diff and package manifest: every added/modified/deleted/renamed file, affected functions/modules/APIs, UI, schemas/settings, processes and dependent callers; before/after, why necessary, actual effects, what was preserved, tests/evidence, risks, rollback/migration, rejected/reverted experiments and known limitations. Explicitly document event ownership, source, permissions/auth, storage, Queue/History, routing and usage changes. Keep historical evidence intact. Include requirement-to-evidence matrix with independent observed results, environment, exact runtime, reproduction and owner gates. Verify no .5 ancestry or imported components. No hidden scope change.

**Chord + Click. Done. That is the product.**
