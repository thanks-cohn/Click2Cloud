# Critical bugs and issues

This directory records owner-reported critical defects and release-blocking regressions. Preserve exact build identities, observed behavior, causal hypotheses, reproduction evidence, repair scope and acceptance results. A report is not proof of root cause or resolution.

| Priority | Status | Issue |
| --- | --- | --- |
| P0 | OPEN — intermittent; investigation first | [Default destination requires an extra Save click](P0_DEFAULT_SAVE_ACTIVATION_REGRESSION.md) |
| P0 | OPEN — verification question | [Empty R2 accounts and default selection](P0_EMPTY_BUCKET_AND_DEFAULT_SELECTION_AUDIT.md) |

The current branch is dedicated to comprehensive P0 investigation before roadmap advancement, including storage and RAM pressure. Preserve the owner's later successful save with the welcome popup open. Production repairs require demonstrated evidence and explicit owner approval. The known-good baseline and Checkpoint 1 candidate remain preserved. Follow the existing engineering vision and reuse production contracts; do not introduce competing mechanisms.
