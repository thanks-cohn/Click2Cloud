# ReDown — future implementation backlog

## Future notification — That's A LOT!

Status: founder-approved concept, deferred implementation. Do not implement as part of the current reliability assignment.

### Presentation
- Exact headline: **That's A LOT!**
- Use the drooling, wide-eyed paper-cut Cluddy mascot (no hands), positioned on the left. Keep the existing mascot aesthetic, bold headline, white standard-theme background and signature neon-blue outline. Respect existing appearance and reduced-motion preferences.
- Display the total successfully saved payload size directly below the headline (e.g. `2.48 GB`). Use the existing byte formatter if appropriate, with consistent units; do not display a guessed total.
- Artwork reference: the founder-approved drooling Cluddy concept from the December 4 conversation. Asset integration is deferred; this document does not add an image file.

### Trigger contract
Trigger on either (logical OR):
1. One unusually large file has been successfully saved.
2. A completed multi-file upload/save batch has a sufficiently large aggregate number of successfully saved bytes, even if no individual file is large.

The byte thresholds (single-file and aggregate) remain undecided. Do not hardcode an arbitrary threshold as a founder decision. A file count alone does not qualify this notification. If both conditions apply to the same completed batch, show the special notification only once. For known batches, evaluate on confirmed batch completion; for standalone saves, evaluate on confirmed single-file completion. Do not infer batches solely from arbitrary timing windows; inspect existing operation/batch identity and lifecycle before implementation. If a reliable batch boundary is unavailable, document the limitation instead of inventing a second queue owner.

### Reliability and acceptance
- Reuse existing structured terminal success and notification owners. Count confirmed saved payload bytes once per eligible completed operation; exclude failed, canceled, uncertain, retry and duplicate callback bytes. Do not count attempted network traffic, retransmissions or estimates as completed saves.
- Do not present a fully successful batch celebration for a partial or uncertain batch. Preserve existing meaningful failure and partial-result feedback.
- Follow the branded override and rollback contract in `NEXT-CODEX-RELIABILITY.md`: one customer-facing success presentation for the same event when branded delivery succeeds, ordinary feedback remains available as fallback, diagnostics preserved, preferences honored. Do not suppress independent actionable events.
- Preserve existing normal Success animation for ordinary saves. No changes to authentication, destination resolution, queue, storage, or save semantics merely to implement this presentation.
- Test single-file boundary, aggregate boundary across smaller files, both conditions, below-threshold cases, unknown sizes, retries, duplicate callbacks, concurrent batches, partial failure, canceled/uncertain saves, Shelf closed, disabled notifications, branded delivery failure, and independent rollback.

This is a documentation-only proposal, not a runtime change or authorization to ship.
