# Campaign XII.1 — ReDown Standalone Completion and Visual Fidelity

Repository: `thanks-cohn/Click2Cloud`
Execution branch: `redown-mini-xii-1-polish`
Exact incoming foundation: `ffbcf6145ebba66939a105621f535b8e31853115` (ReDown 0.1.7, Campaign XII)
Intended permanent baseline tag: `redown-mini-foundation-v1` (verify if present; do not move or overwrite tags).

Read AGENTS.md and laboratory/CODEX_CAMPAIGN_XII_GOOGLE_ONLY.md, the Campaign XII README, qualification evidence and Windows pilot before executing. This work order is a targeted successor, not another reconstruction. Preserve Regular ReDown and the existing redown-mini-google-only branch. Work only on the new branch. Do not merge or publish automatically.

**Repair, not reinvent. Simple operations must not fail. Knowledge must compound, not redundant data. Minimal machinery, not minimal personality.**

## 1. Preserve the permanent extensible foundation

The current standalone product is a valuable clean foundation on which subsequent providers, OAuth implementations, features, APIs and extensions can be built. Preserve its independence, transparency, minimal necessary machinery, and cumulative knowledge. Do not sacrifice these qualities to add functionality. Preserve the exact incoming commit and all historical evidence. Do not claim arbitrary future additions are already supported or qualified. Public product name is ReDown; Mini is an engineering designation.

Limit this release to Google Drive and Local. No Dropbox, OneDrive, Cloudflare or unrelated feature expansion. Preserve the existing three tabs, Manifest functionality, independent Local operations, truthful save outcomes, permanent instruments and architecture. All presentation changes must remain separable from operational logic.

## 2. OAuth activation, replaceable configuration and standalone completion

The earlier prohibition against investigating or legitimately reusing Regular ReDown's Google OAuth configuration is superseded for this campaign. Inspect the existing working implementation and determine whether its Google Cloud project, OAuth client configuration and extension identity can legitimately be reused. Prefer the existing project and proven mechanisms where compatible. Do not blindly copy a client ID bound to an incompatible extension ID. Do not cause identity collisions or overwrite an existing installation. If an independent extension ID requires a distinct Chrome Extension OAuth client, provide exact owner steps and values.

Implement a documented, deterministic, replaceable OAuth build configuration with one authoritative source. No scattered identifiers, new backend, new project or dependencies without demonstrated necessity. No secrets, tokens or private credentials in source, manifests for portable settings, diagnostics or logs. A public OAuth client ID is configuration, not a client secret. Keep absent/invalid configuration fail-closed and actionable; Local never depends on Google login or remote readiness.

Retain only the Google Drive OAuth scope https://www.googleapis.com/auth/drive.file and justify any browser permission changes. Preserve actor and authorization epoch fences, deliberate consent, token lifecycle, logout, revocation, exact parent and destination verification, duplicate prevention and read-only reconciliation for uncertain writes. No silent fallback or fabricated successes.

Complete Local General Downloads, Local ReDown Folder, Google General Cloud and Google ReDown Folder; native right-click and both screenshot shortcuts; explicit multi-destination screenshot delivery; accurate History; existing Menu and Screenshot Manifest import, preview, Apply, export and Undo; Providers/History/Settings and Debug Mode.

Do not modify live Google Cloud registrations, submit OAuth verification, deploy, publish, or access real accounts without specific owner authorization. Where credentials/console actions or live consent are required, provide exact owner steps and finish all safe locally executable work. Preserve the unregistered build option for future OAuth changes.

## 3. P0 — Screenshot Manifest functional regression

Owner reports that Screenshot Manifest does not appear to work in installed 0.1.7. This is a suspected defect; exact failing step and root cause are not yet established. Do not infer success from parser tests or assume that shortcut assignment is the only cause.

Reproduce the actual complete journey in a disposable installed Chrome profile where possible: import valid v1 and v2 fixtures, preview exact targets, Apply with acknowledgment, verify active configuration and native bindings, trigger each assigned screenshot shortcut, and check exactly one intended output per selected, ready destination. Include Local before login/after logout, Google where authorized, mixed partial outputs, disabled and unsupported targets, duplicate canonical destinations, correct relative paths, one capture, correct bytes and History. Restart Chrome, repeat and verify export/reimport and Undo. Independently inspect and hash synthetic files rather than asserting physical proof from Chrome metadata. Preserve any reproduced regression as a permanent test. Do not silently alter owner settings, relocate files or replay uncertain operations.

## 4. P0 visual defect — Hover expansion destabilizes the entire interface

Owner's installed Chrome screenshots show a compact side panel with the Google Drive and Local cards collapsed, and a second state with Google Drive expanded by hover. The expanded state introduces a vertical scrollbar at the right of the whole application. The available horizontal geometry visibly contracts: outer frame, header, navigation buttons and provider cards narrow; the footer falls below the viewport. The user also reports unwanted scroll behavior. The screenshots establish a layout shift and overflow difference, not the exact CSS root cause.

Investigate actual overflow ownership, scrollbar gutter, root sizing, flex/min-height constraints, intrinsic height transitions, scroll anchoring and pointer-induced reflow. Do not just hide all scrolling or clip legitimate content. Maintain stable horizontal geometry before, during and after expand/collapse; anchor header, navigation and compact footer while necessary vertical scrolling belongs to the content region. Hover alone must not initiate unwanted automatic scrolling. Preserve ordinary wheel, keyboard and touch scrolling. Reserve a stable scrollbar gutter or other justified approach without unnecessary width loss or visual clutter.

Test the actual narrow side-panel geometry as depicted (approximately 365 CSS-pixel-wide browser panel in the provided 1280x768 screenshots; exact CSS viewport must be measured, not assumed), plus narrower/wider and short/tall viewports. Measure bounding boxes, scroll offsets and overflow state at intermediate frames, repeated hover transitions and rapid enter/leave. Test focus, manual disclosure, touch, reduced motion and movement of the pointer across adjacent cards. Avoid oscillating hover targets, snapping, flicker, double animation, horizontal overflow and header/footer jumps. Demonstrate stable behavior in actual installed Chrome if available, otherwise record the blocker and provide the exact owner pilot.

## 5. Restore original artwork and refine cards

The current Google Drive card uses a generic G instead of the actual Drive logo. The upper-left header and toolbar icon use a generic green download illustration instead of the owner's original ReDown PNG artwork. The collapsed Local cat artwork is not a complaint; preserve it unless a specifically approved replacement exists.

Inspect the preserved original asset directory at extension/icons/ in the exact incoming commit, including google-drive.png, google-drive-disconnected.png, google-hello.webp, redown-16.png, redown-32.png, redown-48.png, redown-128.png, redown-console-r.png, welcome-home-cluddy.png, welcome-mascot.png and success-cloud-mascot.png. Inspect their actual imagery and prior usage, as well as the approved Ani-Lab reference pinned by Campaign XII (6d159c41aea1fa7e154ed94212ad34a0f4ddc901). Select the appropriate authentic assets rather than making generic substitutes or requiring the owner to upload duplicates. The exact desired header and teaser PNGs have not been individually confirmed by the owner; show a visual comparison, identify chosen filenames and rationale, and flag ambiguity. Do not claim rights clearance without evidence. Copy only the needed approved assets into Mini's packaged tree; update asset inventory/build receipt and test dimensions, transparency, resolution and packaging.

Keep the existing visual direction: compact, playful premium retro/neobrutalist shelf, restrained paper colors, strong ink outlines, layered shadows, clear provider identity. Do not redesign the application wholesale. The expanded destination rows currently look basic and the animation feels abrupt. Refine them with intentional hierarchy, thoughtful spacing, compact cohesive controls, state clarity, subtle coordinated opacity/content reveal and smooth interruptible intrinsic-height expansion/collapse. Preserve accessible names, keyboard operation, focus, touch disclosure and reduced motion. No excessive animation or new animation dependencies. Match approved source reference behavior where appropriate.

The bottom Google Cloud / Future concept / Coming soon teaser is visually bland. Refine it into an attractive intentional teaser using appropriate original artwork, tasteful depth, typography, visual personality and subtle animation where appropriate. Do not make it appear operational or imply currently available functionality. Keep the teaser compact and avoid layout shifts or unnecessary persistent scrolling. Do not implement the teased provider.

## 6. Exact footer replacement

Remove the literal footer text "Independent app for Google Drive and Local" and "Experimental 0.1.7". Replace with **Tinker & Co.** aligned bottom left and **Alpha X.X.X** aligned bottom right (for example, Alpha 0.1.8). Derive version from the actual installed extension manifest, not a second hardcoded version registry. Stable horizontal positions across all tabs and card animations; elegant understated typography. Tinker & Co. is the intended brand, not a claim of registered legal entity status.

## 7. Actual qualification and regression preservation

Keep the existing Campaign XII tests, qualification partitions and evidence. Run and expand appropriate deterministic, installed-browser, native, accessibility and visual tests. Test actual Chrome and real Google login/upload only when separately authorized and available. Fresh installation/update identity, Google consent and intended scopes, logout/expiry/revoke, actor/account change, folder creation/reuse, both native targets and screenshots, correct bytes/names/parents, duplicate prevention, interrupted writes, browser restart/dormancy, Local independence, no credential leakage and no false green. Preserve negative evidence and explicit unknowns. Do not call a controlled transport test a live provider test. Do not claim physical verification from metadata alone.

The owner's current evidence is two installed screenshots and a report that Screenshot Manifest may not work; neither a reproduction trace nor a physical file hash was supplied. Capture actual before/after evidence and permanent reproducible regressions. Do not invent causes or test passes.

## 8. Transparency and publication preparation

Preserve all applicable XII canonical knowledge and permanent instruments. Record changed mechanism, inputs/authority, configuration replacement, extension identity, state transitions, conditions/ELSE, error boundaries, effects, dependencies, tests, evidence, unresolved questions and external assumptions. Update existing canonical records rather than duplicating documentation. Continue measured knowledge work with honest coverage, not inflated percentages. Debug Mode remains off by default, limited, documented and incapable of bypassing authorization. Preserve typed API and offline instruments, reproducible packaging and hashes.

Prepare accurate Google OAuth brand verification information: ReDown, official artwork, developer@tinker.services where eligible and verified, actual homepage/privacy policy/authorized domains, only drive.file, truthful data-use disclosures. Inspect official current Google requirements. Distinguish Google OAuth brand verification from Chrome Web Store ZIP review. Existing Google Cloud project status and actual compatible client remain unverified. No approval guarantees or submissions. Assess artwork rights and store-readiness separately.

## 9. Deliverables

- Independent build, unpacked extension and ZIP; advance to 0.1.8 if available and consistent with version ledger.
- Replaceable OAuth configuration and compatible client or exact owner console steps.
- Repaired Screenshot Manifest behavior where reproduced, with permanent regression and precise remaining blockers.
- Stable hover expansion and refined cards, authentic artwork, improved teaser, exact footer.
- Actual visual evidence or explicit installed-browser blocker; include measured layout and animation checks.
- Accurate test/evidence report distinguishing controlled and live qualification, updated canonical documentation and reusable instruments, artifact hashes and exact version/identity.
- Exact owner Windows CMD commands using && between dependent steps; build from the repo root with node redown-mini\build.mjs and py -3 -B redown-mini\package.py as appropriate. Verify installed path and version. No unnecessary npm dependencies.
- Google OAuth and Chrome Web Store submission-readiness checklist; no automatic submission.

Priority: protect the foundation, repair real Screenshot Manifest behavior and layout defects, activate legitimate OAuth configuration, then polish presentation and complete qualification. Work within the stated scope. Clean commits; do not automatically push implementation changes, merge, rewrite history, move tags or modify Regular ReDown.

The foundation is permanent; everything built upon it is evolutionary.
