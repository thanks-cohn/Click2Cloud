# RData E3 — isolated replica contract checkpoint
2026-12-16. Base f217bd186a80bf5ad6423d5c849141015be560c1. Owner policy RDATA-OWNER-PLACEMENT-AND-STORY.md applies. No runtime, provider permission, cloud records, Stripe or deployed backend changed. Research modules outside src.

## Implemented
replica-coordinator.mjs is a bounded, four-slot coordinator for inspection, confirmed-absence enrollment, conservative reconciliation and verified replication. Adapter contract: metadata(binding) returns owned exact id/revision, absent, unowned, conflict or unavailable; read(binding,metadata) must verify exact identity/version; put(binding,expected,bytes) must use atomic create-if-absent or conditional replacement; remove(binding,metadata) must conditionally remove only a verified owned item. Ownership is trusted provider/app metadata, never derived from a filename or a story. Actual adapters must distinguish unavailable/permission denied from proven absence. No token or raw account ID in persisted record. Local first, readback exact bytes, no blind retry on lost ACK. Partial write remains evidence. Same-enrollment/same-period canonical merge from E1. Single-instance serial queue is NOT global distributed locking.

Free inspection/sync/enroll require an authoritative mode, generation and expected account bindings before and after awaited I/O. Premium cleanup calls metadata and conditional remove only; no content reads or ledger writes. Missing/unowned/conflict is protected. Premium cleanup failure cannot be used to deny paid saves. An in-flight request may finish after an external authority change; real integration needs shared transition fence and settlement of in-flight writes before claiming cleanup complete. No automatic cross-device cancellation. Memory adapter ownership and CAS are fixture semantics, not proof of real provider capability.

Conservative research policy: if any expected slot unavailable or invalid, return HOLD_RECOVERY and surviving valid merged evidence, no fresh credits or writes. Owner's surviving-evidence allowance remains a coordinator sufficiency decision for runtime; do not treat this hold as final policy. No enrollment from local-only confirmed absence for remote saves. Known disconnected/reconnected accounts, mixed periods/anchors, historical reservations, prior archive, and authority generation persistence remain open. No admission or runtime settlement here. Do not automatically resume a reservation as a new upload.

## Evidence
14 grouped cases actually executed in isolated JS with injected ASCII fixture adapter:
- Confirmed absence enrolls once in all four approved slots
- Local-only absence does not enroll a remote allowance
- Reinstallation recovers surviving cloud record and syncs local
- Concurrent evidence merges distinct save IDs and lowest count
- Inaccessible expected slot holds but preserves surviving evidence
- Unrelated same-name file and duplicate metadata protected
- Unknown/malformed content and incompatible enrollments held without rewrite
- Lost acknowledgement is recovered by readback, never blind retry
- Conditional conflict holds after partial write; next sync recovers
- Account switch during read aborts before any write
- Premium transition during free scan prevents later free writes
- Premium metadata-only cleanup protects unowned items and lost deletion ACK
- Premium deletion conflict is held without touching replacement
- Single coordinator serializes simultaneous enrollment requests
Native Node/UTF-8, actual provider CAS/ownership and cross-device races remain unqualified. Run node --test redown-mini/research/rdata/*.test.mjs. The user approved folder-only placement; Google drive.appdata no longer required. Dropbox files.content.read and actual ownership/conditional-write/delete capabilities need explicit consent and physical tests. OneDrive and Drive actual conditional operation semantics must be verified, especially delete-by-revision; when unsupported, leave cleanup pending, never substitute unsafe overwrite/delete. No scope changes or tests against owner files. Licensing Gate D integration remains open.

Next: resolve multi-output counting, evidence sufficiency, old-period archive and direct-paid refund transition. Build research admission/settlement contract against this adapter model, then hand Codex the exact runtime integration seams and physical test gates. Do not claim E3 actual cloud integration is complete.
