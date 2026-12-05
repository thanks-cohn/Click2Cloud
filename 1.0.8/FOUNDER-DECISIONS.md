# ReDown 1.0.8 — Founder decision register

Authority: the approved [A Day in the Life](../1.0.7/VISION.md), supplemented by the founder's answers to the 18-question workshop and subsequent explicit confirmation. This document governs the next repair, superseding conflicting historical policies only where the decisions below explicitly do so. It is a transcription and reconciliation of approved behavior, not proof that the baseline implements it.

## Approved decisions

| ID | Governing behavior |
| --- | --- |
| FD-01 | A genuine virgin installation must save screenshots to Local immediately where the supported browser permits it, without requiring cloud login. Reuse the existing independent Local path; verify that no remote prerequisite remains. Ordinary Local usage, even 100 screenshots, does not end virgin eligibility. |
| FD-02 | A first qualifying verified and ready cloud destination may automatically become the default once, solely during untouched virgin onboarding. A deliberate successful screenshot configuration commit (including explicit Local) or confirmed Screenshot Manifest import (including identical or empty intent) closes eligibility. Merely opening Settings, usage, elapsed time, browser restarts and canceled/failed edits do not. |
| FD-03 | First accepted qualifying verified connection wins deterministically. Serialize acceptance in the canonical writer; distinguish verified account from destination readiness. Document ties and test them. |
| FD-04 | If the first provider cannot establish its ReDown Folder or complete destination verification, another verified and ready provider may establish the initial default while still virgin. A slow/unavailable pending reservation cannot block this indefinitely; a late proof cannot replace a committed winner. This intentionally supersedes the earlier first-reservation-retention policy. |
| FD-05 | Top default selector Save updates the representative only, preserving independently configured advanced rules. |
| FD-06 | An ambiguous multi-target representative requires an explicit advanced-card edit. No guessing or added UI complexity. |
| FD-07 | All active applicable rules participate; deduplicate equivalent targets. Identify the existing configurable dedup toggle and clarify logical versus physical coalescing; do not silently change an established setting's semantics or legacy root equivalence. |
| FD-08 | Preserve exact configured intent after temporary authorization failure and permit bounded passive recovery on subsequent attempts, with explicit logout, identity, scope, revocation, cancellation and uncertain-commit protections intact. |
| FD-09 | Documented same-account/root General Cloud fallback is allowed for unavailable ReDown Folder; not for uncertain publication, auth failure, or identity mismatch. Record the actual destination. |
| FD-10 | Remote failure never silently substitutes Local or another provider. A separately applicable Local target remains independent. |
| FD-11 | Reject conflicting stale Settings edits and refresh current configuration. Avoid needless conflicts for unrelated edits. |
| FD-12 | Repeated imports with identical effective normalized intent preserve revisions and rule IDs. Resolve inherited compatibility defaults before comparing. First deliberate import can change local onboarding provenance even if portable data is identical. |
| FD-13 | Preserve meaningful authored ordering. Normalize only proven irrelevant differences. |
| FD-14 | Preserve exact unavailable imported targets and mark readiness truthfully. No substitute accounts/providers. |
| FD-15 | Established customers suffering data loss must be able to deliberately start over and upload a valid Manifest without undue friction. Do not mistake spontaneous loss for virgin installation or reconstruct lost intent solely from surviving connections. Preserve existing 1.0.6 recovery. Investigate existing appdata and rdata.txt for the founder's contemplated freemium persistence; exact records, entitlement, reset provenance, scope and backup authority are not yet specified. |
| FD-16 | Open: founder asked for elaboration on post-onboarding automatic election. Proposed interpretation is no independent replacement of an established default; FD-10 already forbids silent redirection of a failed operation. Maintain the established explicit-routing policy; do not add any new post-onboarding election pending approval. |
| FD-17 | Provider-specific setup or failures must not block unrelated legitimate Local or cloud operations. |
| FD-18 | Historical receipts retain original verified account, destination and object identity; current defaults only govern future admissions. |

## Explicit founder confirmation: usage is not configuration

> Someone could save 100 screenshots locally before connecting their first cloud and still qualify for the automatic first-cloud transition, provided they have not deliberately configured screenshots or imported a Manifest.

The founder explicitly confirmed this sentence. Implicit initial Local and deliberately selected Local have the same local delivery behavior but distinct provenance. Verify this distinction across restart, worker replacement, repeated captures and recovery. A completed initial cloud establishment ends eligibility for that onboarding cycle. Whether a deliberate destructive reset starts a new virgin cycle remains an open decision under FD-15; no automatic reset is authorized.

## Unresolved decisions

Do not invent the remainder of the founder's unfinished instruction about appdata and rdata.txt. Inspect whether these mechanisms exist and what they actually do. No new scopes, remote stores, data collection, entitlements, or destructive reset semantics authorized. Report any remaining dedup-toggle/legacy-root semantic conflict, simultaneous acceptance ordering details or other genuinely missing product decisions. Proceed with independent bounded repairs that do not depend on those unknowns.

The code serves the vision. The vision does not serve the code.
