# ReDown public deployment milestones

Baseline: a3abf412a0853b91f2908097929db44fb12c122c (documentation-for-customers).
All boxes are open pending evidence on the release candidate. This is a checklist, not authorization to modify application behavior. No arbitrary product limits or unnecessary architectural changes. Preserve Python/ReDown independence. Mark non-applicable items with rationale.

## M1 — Release scope and consistency (public release blocker)
- [ ] Define public extension versus separately distributed research kit; supported OS, browsers, providers and features.
- [ ] Pin exact extension, kit, documentation and dependency revisions; distinguish builds with identical version labels.
- [ ] Resolve or explicitly document image/journey planner dispatch, conflicting defaults, route precedence, GUI scroll-field conflicts and F9 behavior.
- [ ] Verify all advertised CLI flags, GUI controls, shortcuts, menu choices and documentation match the shipped build.
- [ ] Verify clean installation, upgrade, rollback, uninstall and settings migration without losing user data.
- [ ] Remove development-only controls, fixtures and debug exposure from customer distribution where inappropriate, without breaking research workflows.

## M2 — Reliability and recovery (public release blocker)
- [ ] Investigate and resolve test_limits reconciliation regression; preserve uncertain writes, prevent unintended duplicates and continue independent work where safe.
- [ ] Verify success counters, history, destination links and receipts only after confirmed delivery.
- [ ] Test network loss, timeout, expired tokens, revoked permissions, provider outages, quota exhaustion, missing folders, duplicate filenames, interrupted uploads and browser restarts.
- [ ] Test concurrent operations, repeated clicks, large files, redirects, unusual filenames, unsupported sources, screenshot failures and cancellation.
- [ ] Verify recovery and cleanup preserve user settings, unresolved evidence and independent operations.
- [ ] Verify randomized pacing, deadlines, zero/fixed ranges, seeds, inheritance and interruption in real desktop runs.
- [ ] Resolve PROFILE_ENDPOINT_UNAVAILABLE in supported test environments; document genuine platform constraints.
- [ ] Run full regression suite; investigate every failure and record disposition.

## M3 — Live acceptance and compatibility (public release blocker)
- [ ] Test exact release candidate on Windows and supported Linux desktop configurations; verify X11/Wayland support separately rather than assume parity.
- [ ] Test supported Chrome versions and any other advertised browsers.
- [ ] Verify Local, Google Drive, Dropbox and OneDrive separately and in combinations, right-click and screenshot modes, and any advertised viewport modes.
- [ ] Verify onboarding, reconnect, logout, destination configuration, history, screenshots and keyboard shortcuts.
- [ ] Test clean profiles, existing profiles, multiple accounts, display scaling, multiple monitors and accessibility.
- [ ] Verify provider objects independently; record counts, duplicates, incomplete operations, timings and failures.
- [ ] Run sustained campaigns and measure resource consumption, responsiveness and recovery; use actual hardware and provider constraints, not arbitrary limits.

## M4 — Security and privacy (public release blocker)
- [ ] Audit extension permissions, host permissions, OAuth scopes, redirect URLs and provider token storage.
- [ ] Verify no credentials, secrets, private screenshots, account data or debug ports leak through packages, logs or reports.
- [ ] Review remote fetch and URL validation, untrusted filenames, path traversal, injection, cross-origin messaging and extension message authorization as applicable.
- [ ] Audit dependencies, licenses, vulnerabilities and build integrity; resolve material findings.
- [ ] Verify authentication, logout, revocation and account separation.
- [ ] Document data collection, storage, retention, deletion and sharing accurately; provide user controls where required.
- [ ] Ensure research debugging is local, explicit and isolated from ordinary extension use.
- [ ] Establish security reporting and incident response procedures.

## M5 — Packaging and distribution (public release blocker)
- [ ] Produce reproducible release artifacts with version, commit, checksums and release notes.
- [ ] Verify manifest, icons, branding, screenshots, listing copy, permission explanations and store submission requirements.
- [ ] Confirm current Google OAuth production/verification status and Dropbox/OneDrive production access and provider terms for advertised usage.
- [ ] Verify public website, privacy policy, terms, support contact and listing links.
- [ ] Confirm Chrome Web Store review and applicable developer account requirements before publication.
- [ ] Test actual packaged artifacts on clean machines, not just repository checkouts.
- [ ] Keep private profiles, test evidence, secrets and internal-only tools out of public packages.
- [ ] Prepare staged release, rollback artifact and emergency update process.

## M6 — Customer experience and support
- [ ] Have independent testers install and operate using only customer instructions.
- [ ] Verify onboarding and ordinary saves do not require Python.
- [ ] Check UI readability, accessibility, keyboard navigation, focus, loading, empty/error states and responsive layouts.
- [ ] Provide clear provider limitations, known issues, recovery instructions and support contact.
- [ ] Validate all customer documentation and examples against release artifacts; label parser-only versus live-tested examples.
- [ ] Provide opt-in diagnostic export with sensitive data redacted and clear consent.
- [ ] Establish bug intake, severity triage, response expectations and maintenance ownership.

## M7 — Commercial readiness (required before charging)
- [ ] Decide pricing, free tier, licensing and entitlement rules explicitly; no new restrictions without approval.
- [ ] If payments are used, test checkout, webhook authenticity, idempotency, entitlement synchronization, cancellation, refunds, failed payments and offline behavior.
- [ ] Keep payment credentials out of clients; ensure billing failures cannot corrupt or lose customer files.
- [ ] Verify legal entity, applicable taxes, consumer disclosures, refund policy, privacy obligations and third-party licensing with qualified advice as needed.
- [ ] Publish accurate pricing and renewal terms, support channels and customer account management.
- [ ] Estimate provider, infrastructure, support and payment costs; validate sustainable unit economics.

## M8 — Private beta to public release
- [ ] Recruit a small trusted beta cohort; supply pinned builds, known issues and feedback instructions.
- [ ] Record independent successful onboarding and verified deliveries; triage all reported defects.
- [ ] Expand beta only after material blockers are resolved and current-build evidence is satisfactory.
- [ ] Establish release acceptance criteria, monitoring, incident ownership and rollback triggers.
- [ ] Obtain explicit release approval after reviewing evidence, unresolved risks and applicable store/provider requirements.
- [ ] Publish staged release; monitor failures and customer reports; retain prior known-good build.

## Evidence register
For each completed item record date, exact commit/build, platform, test method, result, evidence location, owner and unresolved limitations. Never mark a live test passed based only on parser validation. The prior 60/60 cloud delivery milestone is historical evidence, not certification of this release. Current reported regression result is 102/103; live and Windows execution remain unverified. Review current platform and legal requirements before release.

## Release decision
Private beta: controlled use with known issues disclosed and fresh smoke tests.
Public release: applicable blocker items complete with evidence and remaining risks explicitly accepted.
Paid release: public release gates plus applicable commercial gates complete.
