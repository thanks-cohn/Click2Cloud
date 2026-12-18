# Real-user simulation

[ReDown research manual](README.md) · [Screenshots and downloads](06-SCREENSHOTS-AND-DOWNLOADS.md)

Use these controls to test how an authorized application responds to uneven human input. They change the waits between individual interactions. They do not model attention, guarantee a requests-per-minute rate or replay a person's exact actions.

| Pattern | Add to an image group | What to watch |
|---|---|---|
| Fast | `--min-delay 0.1 --max-delay 0.4` | A target can move even in a short wait. |
| Slow | `--min-delay 2 --max-delay 4` | Allow extra time for each menu level. |
| Consistent | `--min-delay 0.8 --max-delay 0.8` | Every requested wait is 800ms. |
| Distracted | `--min-delay 1 --max-delay 8` | Longer pauses can consume a group budget. |
| Irregular | `--min-delay 0 --max-delay 3.75` | Short and long pauses can occur consecutively. |
| No intentional action wait | `--min-delay 0 --max-delay 0` | Events still appear and replace any action delay. |

## Mix patterns and reproduce a trial

```text
python research.py run --global --local --url https://redown-research-lab.pages.dev/ --min-delay 0.2 --max-delay 1 --seed 42 --next --right-click --next --screenshot --max-delay 5 --preview
```

Check 0.2–1 seconds on the first lane and 0.2–5 on the second. Both inherit seed 42 and request two results. Preview normalizes values without sleeping or predicting samples. Once ready, run without preview. Record the plan, page state and ordered action names. Repeat only if another set of writes is desired.

Each lane starts a fresh uniform timing generator derived from its seed, even on a reused page. Default seed **13** also controls a separate discovery generator. With the same bounds, seed and sequence of interactions, compare `sampledSeconds` event by event. Same-seed lanes can repeat the same initial draws. A retry, a different menu depth or a new page can change which action receives the next draw. Loading, scheduling and user input change elapsed time.

## Which waits change

- Without either bound, the original desktop action delay applies (default zero). With both, the sampled wait replaces `--action-delay`. A single bound works only if its partner is inherited. Use a zero pair to override inherited waits.
- Samples precede navigation attempts, filter clicks, discovery and target positioning scrolls, continuation scrolling and activation, right-click, menu hover and selection, viewport movement and screenshot shortcuts. An unsuccessful search for a continuation control need not draw a delay.
- Startup delay, retry backoff, post-scroll waits, readiness, menu stabilization, screenshot settling, polling and proof checks remain separate. There is no random sleep for each poll, during cleanup or between the committed attempt and its gesture.
- Both group and total budgets include pacing during work. A deadline can shorten a wait. Hold F8 or use launcher Stop to interrupt. A changed hit target may be rejected after waiting.

Read `plan.lanes[i]` beside `lanes[i].pacing` in report.json. For each `action` compare requested `sampledSeconds` against `elapsedSeconds` and inspect `interrupted` if present. Attempt duration can already include these waits. Do not add them again. An observed wait says nothing about successful delivery.
