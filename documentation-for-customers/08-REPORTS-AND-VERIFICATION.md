# Reports and verification

[ReDown research manual](README.md) · [Troubleshooting](09-TROUBLESHOOTING.md)

## Read an image result in order

The terminal prints JSON to stdout and progress or errors to stderr. Note the run ID. Open `REDOWN_LAB/image-runs/RUN/` (replace RUN with that ID).

| Artifact | How to use it |
|---|---|
| `summary.md` | Start with verified versus planned, attempts, open reasons, restoration and viewport section. |
| `report.json` | Final image-report/1. Inspect plan, run identity, site, observed Chrome and installed build when reached, provider state, grouped totals, lanes, slots, attempts and cleanup. |
| `attempts.jsonl` | Append-only snapshots. Keep the last revision per attempt ID for final counts. Earlier entries show what was committed before input. |
| `partial.json` | Most recent checkpoint. After a crash it can precede the actual write. |
| `recorder.private.json` | Validated Mini session when available. Check recorder gaps, reason and completeness. |
| `image-runs/latest.json` in the lab | Pointer used by `campaigns export latest`. This reads and checks existing files, without rebuilding missing artifacts. Compare returned run ID with your intended run. |

1. Inspect `blocker`, `cleanupError` and `restoration` first. A report may exist after startup failed. Check `lanes[i].blocker` and any slot reasons too.
2. Compare `totals.planned`, `attemptedSlots` and `verified`. Planned counts requested image actions. Attempted counts physical tries. For example, two slots with one rejected source, one successful replacement and one other success can give three attempts and two verified slots. `completion` is verified / planned or null when there are no ordinary slots.
3. Compare `rightClickFirst` with `rightClickAll`. Acquisition and delivery rates use first attempts and all attempts respectively. Source bytes can be acquired even if delivery fails. `failedAttempts`, `rejectedSources` and `replacements` explain retries. `receiptComplete` measures journal completion. `independent` counts independent observations.
4. Follow slot attempt IDs. An entry marked unknown can already have written a file. Blocked, skipped, untested and failed slots all leave the plan incomplete. Check `unattempted` and `uncertain` separately. Exhaustive totals add discovered, pending, verified, excluded, unresolved, repeated sources and duplicate deliveries.
5. Inspect `totals.viewport` separately for successful, failed, unresolved and interrupted captures. Check stop condition and coverage. Even a successful count can leave gaps. For timing use the ordered pacing evidence in chapter 5 and `durationMs` per attempt.

### Verify the actual output

Compare the actual page and displayed source with your intention. Requested, host, frame, displayed and final URLs can differ after redirects. Redacted or unavailable values limit attribution. Join gesture, operation and output IDs when available. Check route, byte count, SHA-256 and proof. On the pinned photo catalog a right-click can also be checked against inventory.

Local image proof checks expected location, basename, file existence, symlink and containment checks, byte size and digest. A screenshot must be a valid PNG and dimensions are recorded. Open it to check visual content. For cloud images the runner requires a completed single matching output with object identity and checksum or provider content readback. `verified` at this tier can coexist with `independent: false`. Confirm the account, exact parent, object, size and provider-specific checksum in the service. A name or time alone cannot distinguish two attempts.

## Read a journey result

Use `reports` or Choose Run and open `REDOWN_LAB/reports/RUN/`. Preserve directory names and adjacent files. `start.json` records admission, `plan.json` the workload, `actions.jsonl` driver events, `files.jsonl` observations and `checkpoint.json` recovery state when present. The final `report.json` contains cases and counts. For photo runs check actions, outputs, campaigns, active versus wall seconds, overrun, resource use, settlement and restoration. Earlier workflows may have fewer files.

| Verdict | Decision |
|---|---|
| PASS | Read the assertion and proof scope. A settings check cannot certify delivery. |
| FAIL | Preserve evidence and investigate the specific mismatch. |
| BLOCKED, SKIPPED, NOT_RUN | Check prerequisite, readiness, limits and whether the case was attempted. |
| REVIEW_PENDING | Verify cloud output independently. Ordinary external review alone needs no restore command. |
| PARTIAL | Inspect available evidence and finalization errors. Avoid treating incomplete coverage as success. |

Validate the original with `validate` before moving it. Use `export` for current photo runs. Supply the actual report **inside its original RUN folder**. Replace the short report.json examples in chapter 4 with that path. Choose an unused output name on a filesystem supporting hard links. A start or partial file can provide an explicitly unvalidated export once the worker finishes. No recorded start means no reconstruction. Targeted exports can expose account-related identifiers, filenames, provider paths, revisions and hashes. Review even reduced exports before sharing.

### Corroborate and compare

- For journey recording, open Mini Settings → Debug Mode → Recording Sessions before starting work. Start the approved session, then stop and export JSON from Session Reports. Keep the panel open while saving. The image runner attempts its own heavy recording and restores Debug Mode if it changed it. Leave space for one session. Defaults include four hours, eight retained sessions, reduced detail after 16000 events and a 20000-event limit. Export before forgetting ended sessions.
- `session` checks recorder JSON. `reconcile` requires the completed matching build and writes a reconcile JSON beside the report. Exact receipt links carry more weight than nearby timestamps. MATCHED does not promote a verdict. Older `attach` requires actions and files streams, accepts JSONL too and can use separate Drive observations.
- `compare` uses case IDs, plan/OS equality and duration. Repeated IDs collapse to the last case. `sanitize` writes a summary. `merge` accepts sanitized summaries, deduplicates identical machine/run pairs and rejects conflicts. The merge allowlist lacks FOCUS, so focused summaries can yield UNKNOWN_CASE.
- `blind` and `score` require passing originals and the corresponding available inventory. Supply observations as a JSON array with one object per id, optional observer and fields such as expected_visible_objects, verified_counts, colors, scene_characteristics, spatial_relationships and object_annotations. Use values shaped like the reference. Missing observations stay NOT_RUN. These commands prepare comparisons without running an image detector.
- Treat URLs, console content, session exports, grants and logs as private. URL redaction is partial. Do not paste signed URLs into commands.

## Process status

The CLI returns **1** for a nonzero FAIL count, **3** for BLOCKED, NOT_RUN, REVIEW_PENDING, PARTIAL counts or a top-level blocker (including image INCOMPLETE), **2** for caught exceptions and **0** otherwise. Inspect JSON even on zero. A skipped case, an unavailable inspection, a recorder gap or a coverage warning may need attention. Read the exit status immediately in your shell using `$?` on Linux or `%ERRORLEVEL%` in CMD.
