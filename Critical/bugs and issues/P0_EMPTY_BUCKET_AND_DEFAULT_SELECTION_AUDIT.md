# P0 onboarding verification — empty R2 accounts and default bucket selection

**Status: OPEN — owner question; actual behavior not yet established.** November 29, 2026.
Related to [extra Save activation regression](P0_DEFAULT_SAVE_ACTIVATION_REGRESSION.md). Compare candidate `8c3fd4d` with owner-tagged baseline `9119f6a`.

## Owner observation

The owner sees the UI apparently suggesting the first bucket alphabetically. It is unclear whether that bucket was pre-existing, created during onboarding, merely displayed as a suggestion, or actually persisted as the effective default. The owner asks what happens when the account contains zero buckets. Do not infer successful creation or default activation from the visible selection.

## Required investigation

Trace actual account discovery, R2 readiness, complete bucket inventory (including pagination/error handling), create request and acknowledgement, chosen destination, durable default assignment, Worker preparation, native ACK and first verified save. Record before/after inventory and the exact selection reason. Distinguish fresh Chrome profile with an established account from a genuinely empty authorized R2 account. Do not delete existing buckets to manufacture an empty account.

## Expected behavior and acceptance matrix

- R2 enabled, authorized, confirmed zero buckets: automatically create the private lowercase `redown` bucket, verify it exists, establish its root as the durable effective default, prepare/reuse infrastructure and complete the ordinary first save without redundant Save activation. Verify independent readback.
- Existing private `redown`: investigate reuse under existing selection policy and avoid duplicate creation.
- One or multiple existing buckets, including a bucket sorting before `redown`, and public/ambiguous choices: establish whether the displayed suggestion is an actual committed default. Respect existing explicit preferences and required selection for ambiguous/public buckets. Alphabetical display ordering alone must not silently determine the destination.
- R2 unavailable, genuine missing permissions, failed/partial inventory or create uncertainty: distinguish these from a confirmed empty inventory; preserve current valid state, reconcile uncertain creation and provide the genuine required action without false readiness.
- Repeat across restart, interrupted initialization and welcome prompt X/Skip/Start Saving/no interaction. No duplicate bucket creation, no extra confirmation for an already authorized unambiguous default, no overwrite of existing explicit preferences, no false success.

Use the existing onboarding, provider and readiness owners and existing test infrastructure. Record fixture vs installed Chrome vs live-provider evidence separately. This is an investigation/acceptance addition to the current targeted default regression; do not implement unrelated changes or bypass genuine authorization. Reference [three-phase contract](../../docs/THREE_PHASE_RELIABILITY_CONTRACT.md).
