# Tinker & Co. Licensing — verified development foundation
2026-12-15. Repo thanks-cohn/Click2Cloud; branch freemium-attempt-1; parent 3d7773c699bbbff77d0e6f164d5048a34ce9cde0. Protected original Mini 0.1.15 / kit 0.1.18 baseline 5d151d7538807af87b007eb356cdeb8ea98da818. Existing WORK-ORDER.md remains authoritative for appearance and phase sequencing. This is an additive owner-approved foundation, not a Codex submission or production launch.

## Mandatory reading order
1. Root AGENTS.md and ../WORK-ORDER.md; appearance only, qualify and checkpoint before any freemium integration.
2. AGENTS.md, owner-decisions.json, implementation-contract.md.
3. specs/RData-Rev04.txt and specs/Licensing-Rev02.txt: full extracted text of the two approved source documents (layout/formatting flattened); source hashes listed in specs/SOURCE-SHA256.txt. Original DOCX binary files remain in the owner foundation ZIP, not this commit. Erratum in implementation contract supersedes malformed table rows. Latest 72h correction and Q18 undecided supersede earlier variants.
4. db/applied/*.sql and environment-and-evidence.md; exact migration statements read back from the target migration ledger. Do NOT rerun already-applied migrations or use older schema_draft.sql. Local replay only against fresh matching development database with standard RLS event trigger; inspect migration history first.
5. tests/acceptance.md; no unexecuted runtime test is PASS.

## Scope
The isolated development project and test Stripe account are the sole authorities for implementation. No production, no actual customer payments, no paid upgrade, no Polar activation, no new Cloudflare infrastructure, no native helper or hardware fingerprint, no cookies. Existing redown.online website only; no new site required. Build the standalone licensing API before integrating into ReDown, with explicit owner authorization and qualification gates. This commit changes documentation and SQL reference only. No runtime code.

## Updated Foundation 02
Read FOUNDATION-02.md, api-contract-v1.md, delivery-seams.md, execution-gates.json, commercial-policy-v1.json and the new exact applied migrations. Use the newest evidence at the end of environment-and-evidence.md. Reference model tests are development-only. Earlier descriptions of static commercial values and absent SQL functions are historical; all current owner values remain unchanged.

- [Hosted cryptographic qualification and handoff](backend/CRYPTO-QUALIFICATION.md): 36 passed assertions against the paid sandbox fixture; runtime endpoint and persistent key work remain.

- [Latest sandbox runtime handoff](backend/SANDBOX-RUNTIME-HANDOFF.md): deployed fixture API, registered webhook and persistent signer, actual evidence and qualification gaps. Read before implementing runtime adapters.

- [Owner RData codec and product vision](RDATA-CODEC-VISION.md): mandatory architecture, migration rules, initial JSON, future alternative encodings, no separate account portal or IP locking.

## Owner refinement — licensing diagnostics (2026-12-16)
Read `LICENSING-DIAGNOSTICS-REQUIREMENTS.md` before implementing licensing. Independent descriptive payment/entitlement diagnostics and redacted export are mandatory; preserve existing save diagnostics. Experimental branch is evidence only, not a donor. No new execution authorization.
