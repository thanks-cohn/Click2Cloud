# ReDown — P0: Autonomous Virgin Account Onboarding
## November 28, 2026 — The Road to One Billion

**Working branch:** `codex/redown-11-28-2026-virgin-account-onboarding`
**Parent branch:** `codex/redown-11-27-2026-part-2-3-continuation`
**Reference checkpoint:** `f276e1996c3c66a13d9b89fd1543e7381289131e`

## 1. Governing vision

Extraordinary reliability through extraordinary simplicity.

ReDown is intended for ordinary customers, not Cloudflare engineers. The customer should never need to understand Workers, Durable Objects, OAuth scopes, bucket bindings, readiness probes, deployment acknowledgments or internal authorization ledgers.

The desired experience is **Install ReDown → Connect Cloudflare → Save.**

If the customer has not activated R2, direct them through the necessary Cloudflare subscription process. Once they return with an activated subscription and sufficient authorization, ReDown should perform all remaining preparation automatically.

Investigate whether our existing restrictions are actual Cloudflare requirements or unnecessarily restrictive decisions introduced by our own software. Do not simply add another confirmation dialog to resolve the immediate failure.

## 2. Evidence and working reference

Preserve the successful established-account qualification:

- 100/100 seeded Windows Laboratory scenarios at the accepted reference checkpoint `6d37b52a47ff4eee6aeb347c5025cd35503a3b1c`.
- Four real Cloudflare test buckets; 52 physical destinations.
- Simple: 12/12 destination coverage.
- Narrow: 52/52 destination coverage.
- Depth: 52/52 destination coverage.
- 148 independently observed cloud objects with zero mismatches between recorded destination metadata and actual R2 locations.

These results establish a working reference for established-account behavior. They do not establish complete virgin-account onboarding, absence of failed attempts or independent source-byte integrity. The original four-bucket manifest and owner receipts are external reference evidence; preserve them and mark any unavailable evidence as such.

The subsequent owner test used a genuinely new Cloudflare account, an activated R2 subscription, zero existing buckets and a fresh Chrome profile.

Observed failures included R2_STATUS_UNKNOWN, SETUP_APPROVAL_REQUIRED, Connected status despite unavailable File Explorer, no automatically established usable destination and first right-click saves not confirmed. The prior diagnostic review reported 2 R2_STATUS_UNKNOWN and 12 SETUP_APPROVAL_REQUIRED attempts, with zero verified Cloudflare saves; corroborate from the original archive if available.

Investigate the original RAW diagnostic archive privately if accessible. Do not commit credentials, tokens, account identifiers or unsanitized diagnostic material to GitHub. If unavailable, document the gap, reproduce the symptoms from production paths and request a sanitized owner handoff only where necessary.

Read the existing acceptance record, handoff, execution index and master roadmap before changes. Do not regress the prior checkpoint.

## 3. Feasibility investigation — mandatory before implementation

Determine conclusively whether Cloudflare permits ReDown to establish all necessary infrastructure after one authorized connection.

Audit actual production OAuth configuration, granted scopes, token refresh behavior, account selection and current Cloudflare API contracts.

Investigate:
- Can ReDown reliably identify an activated R2 subscription?
- Can it distinguish an empty authorized account from a forbidden or unavailable account?
- Can it create its initial private R2 bucket automatically?
- Can it establish a Workers subdomain programmatically if one does not already exist?
- Can it deploy necessary Worker and Durable Object infrastructure?
- Can it configure correct R2 bindings and private credentials?
- Can it verify readiness and register the native right-click menu?
- Which operations genuinely require further customer interaction?
- Which existing prompts are merely consequences of internal ReDown policy?

For each operation, document actual API endpoint, required authorization, current implementation, observed behavior and smallest necessary customer interaction.

Classify every prerequisite as fully automatable, automatable following existing connection authorization, requiring additional external authorization or subscription activation, or technically unavailable. Distinguish documented capabilities from actual OAuth grants and live evidence. Do not confuse internal approval state with a Cloudflare-imposed requirement.

## 4. Eliminate redundant internal approval gates

Investigate the complete origin of SETUP_APPROVAL_REQUIRED. Trace its generation from OAuth completion through account classification, initial destination selection, setup authority, Worker preparation, native registration and first-save dispatch.

Determine whether ReDown already possesses sufficient authorization when it generates this error. Where authorization already exists, remove redundant internal confirmation requirements and consolidate the setup lifecycle.

The initial Connect action should clearly disclose that ReDown prepares necessary private cloud infrastructure and that provider usage charges may apply. Once the customer knowingly authorizes that connection, do not repeatedly request approval for ordinary setup operations within its authorized scope.

Never manufacture provider permissions, silently enable public access or treat dismissing a welcome message as consent to an undisclosed charge.

The goal is one informed authorization, followed by autonomous execution.

## 5. Canonical autonomous onboarding lifecycle

Use existing authoritative onboarding, provisioning, readiness and native registration mechanisms. Do not introduce a competing onboarding engine.

Conceptual lifecycle:
1. Authentication completed.
2. Account identity established.
3. R2 capability established.
4. Existing destinations discovered.
5. Initial destination selected or created.
6. Required infrastructure prepared.
7. Exact storage binding verified.
8. Default destination established.
9. Native menu registered.
10. First save accepted and verified.

These are logical responsibilities, not a prescription to create ten separate subsystems.

An empty authorized account is a normal first-time customer scenario, never an exceptional failure merely because it contains no buckets. Reuse the existing default-destination policy where appropriate. On an empty account, automatically establish a deterministic private ReDown destination after authorization. Never overwrite unrelated customer infrastructure. Preparation begins automatically once sufficient authorization exists.

## 6. Customer-facing welcome experience

After successful connection, present a lightweight, aesthetically polished welcome message.

**Welcome to ReDown!**

We're excited to share our little world with you.

Feel free to explore the possibilities of remote saving. Simply right-click, save, and you're done!

Provide Thanks!, Skip and X dismissal. All three dismiss the welcome interface without interrupting already authorized preparation. Do not make the welcome screen an infrastructure control panel.

If preparation is unfinished, show subtle, truthful progress. If a genuine external prerequisite remains, explain only that prerequisite and provide one direct recovery action. Technical details belong in optional diagnostics. Returning customers should not repeatedly encounter the welcome screen.

## 7. First-click reliability during initialization

The customer may right-click immediately after logging in, before preparation has finished. The first authorized save should not fail merely because ordinary initialization is still running.

Integrate the first save with the existing readiness mechanism. Where exact target and authorization are established:
- Preserve original operation identity, selected source and destination.
- Join existing preparation instead of duplicating it.
- Continue automatically when readiness is verified.
- Avoid requiring a second click.
- Prevent duplicate publication.
- Report success only after verification.

If authorization is genuinely missing, clearly explain the necessary action. Do not retain or publish data beyond authorized boundaries. The Shelf must not need to remain open.

## 8. Eliminate contradictory connection states

Investigate why the current interface simultaneously reports Connected, Reconnect to browse and R2_STATUS_UNKNOWN.

Authentication and operational readiness are related but distinct. Maintain one authoritative capability state that all consumers interpret consistently. Remotes, File Explorer, native right-click menu, Queue, History, API and CLI must not independently invent incompatible interpretations of the same provider state.

Use understandable customer-facing states: Connecting, Preparing your cloud, Ready, Activate R2, Reconnect. Internal technical classifications belong in diagnostics. Unknown status must trigger bounded diagnosis and appropriate recovery, not indefinite generic failure.

## 9. Permanent Virgin Account Laboratory

Extend the existing Laboratory rather than creating an independent testing framework.

Create a reproducible scenario family beginning with zero buckets, Workers, prepared bindings, local configuration, cached authorization, readiness records, History and Queue records, and a fresh browser profile.

Exercise the complete production onboarding journey, not merely isolated Worker initialization.

Include:
- Activated R2 with no buckets.
- R2 not yet activated; R2 activation after initial connection.
- No Workers subdomain.
- Existing unrelated customer infrastructure; existing compatible ReDown infrastructure.
- Missing permissions; expired authorization; multiple accessible accounts.
- Delayed provider initialization; temporary control-plane failure.
- Lost bucket creation acknowledgment; lost Worker deployment acknowledgment.
- Browser restart and Shelf closure during onboarding.
- Immediate right-click during preparation.
- Repeated concurrent first-save requests.
- Successful reconnect after genuine authorization failure.
- Second installation using previously established infrastructure.

Exercise Simple, Narrow and Depth through their actual production equivalents. Preserve seeded determinism, independent verification and machine-readable receipts.

Run an appropriately sized seeded qualification campaign, aiming for 100 scenarios where the session permits. Do not fabricate evidence to satisfy the target.

## 10. Manifest simplicity and developer control

Customer import: **Upload → Apply → Done.**
Customer export: **Export → Save → Done.**

Automatically resolve unambiguous account mappings and prepare authorized missing infrastructure. One informed Apply action discloses resource creation where needed. Preserve existing configurations by default and explain unavailable Apply actions. Export portable manifests through an ordinary Save dialog.

Keep advanced account mapping, dry runs, creation policies, partial activation, replacement policies, preference restoration, recovery, verbose diagnostics and machine-readable receipts available through documented API parameters and CLI flags. Include CLI help and test GUI/API/CLI behavioral parity, import/export round trips, existing and missing destinations, nested paths, public/private buckets and interrupted imports.

The GUI, API and CLI must share the same canonical implementation. Do not remove sophisticated capabilities merely to simplify the GUI.

General architectural principle: **Simple customer interfaces, comprehensive programmatic control.**

## 11. Diagnostics and evidence

Make the complete onboarding lifecycle observable through existing diagnostics.

Record sanitized provider HTTP statuses and error codes, account capability decisions, empty-account classification, authorization and approval transitions, resource discovery and creation outcomes, Worker preparation and reuse, native menu registration acknowledgments, original operation identities, recovery attempts, verified publication outcomes and timing across each major phase.

Investigate why the earlier SECURE diagnostic recording contained unknown epoch coverage and insufficiently specific blocked reason codes. Error classifications should remain useful in SECURE exports without revealing credentials, signed URLs or private customer data.

## 12. Acceptance requirements

The ordinary successful path must satisfy all of the following:
- Fresh installation, newly activated R2 account and no existing ReDown infrastructure.
- Normal authorized connection.
- Automatic initial destination preparation.
- Welcome screen dismissal without additional setup gates.
- First right-click save without opening the Shelf.
- Exact destination verification and independent byte readback.
- Browser restart and successful subsequent saving.

Record the number of customer interventions required. Target zero additional setup interventions after successful connection and any required Cloudflare subscription activation.

Perform simulated and installed-browser qualification within the session. Provide exact owner-run handoff for real virgin-account acceptance where live access is unavailable. Do not describe simulation as live-provider proof. Do not mutate live accounts without scoped authorization; preserve the owner's virgin-account test environment for owner acceptance.

Preserve the existing 2B.1 working reference and reconcile applicable outstanding CI failures before advancing, including the six outstanding browser checks and confirmed missing Queue Retry control at its appropriate recovery checkpoint. Do not weaken assertions to make CI pass.

## 13. Engineering autonomy

Use the established working implementation and governing vision to resolve ordinary engineering decisions autonomously. Do not repeatedly request owner decisions for minor implementation details.

Investigate, reproduce, repair, regress and document. Prefer the smallest coherent repair to the existing architecture. Do not introduce unnecessary frameworks, duplicate state machines or parallel authorization systems.

If an actual provider limitation prevents the desired experience, establish it with concrete evidence and design the simplest legitimate alternative.

## 14. Execution contract

Maximum session duration: 45 minutes. Begin handoff preparation by minute 35. By minute 45, commit and push verified progress, evidence, remaining blockers and reproducible Windows CMD instructions **to the working branch named above**. Verify the remote head after pushing. Do not modify or merge the parent branch or default branch.

Prioritize virgin-account onboarding over cosmetic refinement. Complete manifest simplification where feasible without compromising primary repair. Do not prematurely advance to Part 2B.2. If time expires or authorization/evidence is missing, report incomplete gates truthfully and push a reproducible handoff rather than claim acceptance.

Final objective: a complete stranger installs ReDown, connects their activated cloud account and successfully saves a file without needing to understand the machinery underneath.

**Install. Connect. Save.**
