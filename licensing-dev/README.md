# Tinker & Co. Licensing — isolated executable starter
Owner-authorized preparation Q37, 2026-12-15. Not deployed, not integrated into Mini, not a functioning billing service. No infrastructure or provider account changed. Current owner decisions, WORK-ORDER and appearance qualification still govern integration.

## Start here
- policy.mjs: pure functions for provider/action pool selection, output group reservation, outcome settlement, conservative pool union, UTC anniversary, entitlement routing and authoritative payment-state decisions.
- policy.test.mjs: 10 deterministic checks; serialized requests are not a concurrency test. JSON round trip is not a durable storage test.
- router.mjs: seven logical routes and injected verifier/handler ports; default-disabled checkout and non-test environment; missing adapters fail closed. No network listener, real identity verification, signature implementation, database or payment client.
- router.test.mjs: six deterministic boundary checks, no real authorization or webhook evidence.
- Run from repo root: `node --test licensing-dev/*.test.mjs` (Node 18+).
- Source decisions: laboratory/agent-native/freemium-attempt-1/licensing-foundation/owner-decisions.json and implementation-contract.md. Read CODEX-RUNWAY.md for actual Mini seams, DB schema map, endpoint proposal and required transparency.

## Decision trace
| Function | Input authority | Result | Next implementation |
|---|---|---|---|
| poolOf / reserveGroups | validated immutable output plan, current free ledger | typed per-output decision + new state; original unchanged | transaction/lock, durable reservations before remote side effects |
| settle | authenticated existing operation journal evidence | confirmed once / released once / retained ambiguous | durable event ordering and recovery across restart/period/replicas |
| mergeCompletePool | already validated same-enrollment same-period complete records | conservative minimum + union | record validation, reset source, ownership, legacy/pending recovery |
| anniversaryUtc | verified anchor, nonnegative month index | UTC clamped date | clock reconciliation, one-time renewal/refund transition |
| entitlementDecision | independently verified entitlement state | Local, premium bypass, free accounting or hold | lease crypto/identity and Local independent fast path |
| paymentTransition | authoritative verified payment state, cumulative refunds classified by caller | partial refund review without changing license; full refund/lost dispute revoke; open dispute suspend | verified Stripe retrieval, transactional state monotonicity/idempotency, refund anchor and review flags |
| createRouter | trusted server-only verifier/handler adapters | typed disabled/denied/unsettled or adapter response | deployable Edge Functions, strict body schemas, route-specific proof, transaction layer, logging and rate controls |

All pure policy functions are deliberately unaware of I/O. They do not establish authenticity or durability. A local output decision must never depend on successful remote ledger validation in the integrated path; route Local separately before accounting (starter reserveGroups operates on a validated free ledger only). Do not use this module directly as a shipping security boundary. Do not trust arbitrary claims or unverified payment inputs. Do not expose secrets, raw provider responses or signed URLs.

## Remaining implementation — no false completion
1. Qualify appearance before any integrated runtime changes.
2. Add real persistence and transaction adapter against private licensing_dev schema with reviewed grants/RLS, atomic license-row locks, nonce and lease signing coordination; no database access change has been made by this starter.
3. Configure separate Google licensing OAuth, test Stripe catalog/tax and checkout, actual signature and payment reconciliation, installation proofs and signed lease verification.
4. Implement full RData validation, reset selection, owned metadata adapters, period rollover and cross-installation reconciliation; design durable reservation/settlement atomicity, not merely serialized pure calls.
5. Integrate into existing operations and shelf only after standalone qualification and authorization. Trace decisions with safe correlation fields, state transitions, source anchors and targeted failure/recovery tests.
6. Execute acceptance register and existing installed regression tests, evidence and handoff. No production launch.

## Preparation evidence
Read back the four committed JS files on GitHub and executed their test callbacks in an isolated JavaScript engine after removing ES module import/export wrappers and replacing node:test with a small callback runner: 10 policy + 6 routing assertions passed, including final Q29. No real DB, concurrent storage, browser, Stripe, cryptography or Supabase endpoint test was performed. Node CLI test command is supplied for Codex, but not executed against the downloaded files because the local container could not resolve GitHub's raw host. The acceptance register remains unqualified.
