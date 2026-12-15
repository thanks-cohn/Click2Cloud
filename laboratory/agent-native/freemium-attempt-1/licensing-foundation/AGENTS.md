# Codex instructions — owner decisions are binding

Read README, owner-decisions.json, implementation-contract.md and both companion full-text specifications under specs/ (original DOCX hashes recorded) before any edits. Latest explicit owner decisions win. Never treat proposal text or this scaffold as proof of implemented behavior. If a contradiction is discovered, record it, preserve the more restrictive safe behavior, and request owner resolution before enabling that feature. Do not reinterpret a product policy as an implementation convenience.

## Authorized scope
Build and test isolated development licensing infrastructure only, then produce a handoff. No live Stripe actions, actual customer payments, production project changes, public Chrome Web Store publication, paid service upgrades, Polar activation, new Cloudflare infrastructure, native app, hardware fingerprinting or cookies. Never use existing Doku-Doujins Supabase or Emmadoku live Stripe as a fallback. The owner has authorized preparation, not full integration or launch. Do not build features not required for this scope.

## Preserve ReDown
Repair, not reinvent. Do not change login behavior, provider routes, shortcut behavior, menu, notification switches, UI unrelated to licensing, or existing provider integration. Right-click after login must work. Local always unlimited; remote failures never automatically route to Local. ReDown Folder → General Cloud same-provider fallback only as already implemented/approved. Do not add Google/OneDrive/Dropbox integrations that already exist. First inventory the actual branch, delivery seams and scopes. Separate licensing from file delivery and RData.

## Required controls
- One-time entitlement; three Chrome installations; verified ownership; 24h best-effort refresh and exact 72h hard expiry; retired slots cannot be reused while a lease remains valid. No mandatory manual license key; reference ID is not a credential. No per-save network check when a valid lease is present except overdue refresh per approved design (asynchronous when possible).
- Valid premium never reads or parses RData; cleanup is metadata-only, app-owned only, fenced, independent and retryable. Free users need no licensing account or Supabase quota API.
- Do not weaken RLS, expose tables, accept unverified client claims, store payment or cloud secrets in clients, make fake payment success real, or add remote executable code. Applied development schema is owner/admin-only, not a deployed API. Add only reviewed narrowly scoped access.
- Keep research clock, test signer, test endpoints and fixtures physically out of release artifact. Never upgrade or charge without separate approval. Price remains undecided; $6.99 is a candidate only.

## Handoff, including failures
Work in explicit stages with focused commits, tests and independent review. Record repo, branch and exact commit, target project and test Stripe context, applied migrations, file inventory, API contracts, redacted configuration names (never values), security grants, test commands/results and hashes, regressions, risks, blocked gates and rollback/recovery procedure. Produce handoff even when access or tests are blocked. Never report a mock or unexecuted test as PASS. Do not integrate into ReDown until the standalone dev foundation is independently qualified and owner authorizes integration.

## Latest owner supplement
Q21–Q38 and the final Q29 clarification supersede conflicting earlier draft text. Google licensing identity, sandbox artificial test price, existing Supabase Edge Functions, minimal justified permissions and isolated executable scaffolding are approved. Partial refund retains premium and flags review; cumulative full refund or definitive dispute loss revokes and zeroes until next eligible period. Use the source-linked runway and deterministic starter in licensing-dev/. No hosted deployment or live purchase. Transparent, predictable state ownership, typed outcomes, redacted correlated diagnostics and reproducible repairs are required.
