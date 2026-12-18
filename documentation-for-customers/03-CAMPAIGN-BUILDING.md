# Building campaigns

[ReDown research manual](README.md) · [Working commands](04-WORKING-COMMANDS.md)

## Predict the work before you run

1. Pick **image** for a web URL, randomized waits or scrolling. Pick **journey** for repeated photo passes, isolated originals or thumbnails, or a saved journey plan. Inspect `schema` or `profile` in the preview.
2. In an image group, write URLs in visit order. Each distinct URL expands into one lane per selected provider in Google, Dropbox, OneDrive, Local order. Within a lane all right-click slots run before screenshots. A slot represents a requested result. Several rejected sources may be tried for one slot.
3. Multiply URLs × providers × actions × count and add across groups. The default image plan has 3 × 3 × 2 × 2 = 36 slots. Viewport captures are extra, even when planned is zero. The planner allows up to 1000 lanes and 10000 ordinary slots. Preview does not check authorization, candidate supply or disk.
4. Use one `--route` per group to pin a folder. To save to two folders on one provider, repeat the URL across groups. Unavailable providers can be skipped. A failed destination does not authorize fallback.

## Build a reusable set of defaults

```text
python research.py run --global --url https://redown-research-lab.pages.dev/ --right-click --count 2 --next --route general --next --route redown --screenshot --count 1 --preview
```

Expect two Local native saves, then one Local screenshot. The URL survives both merges. The local screenshot replaces the inherited action set. Check `group`, `route`, `actions`, `count` and `planned` on each lane.

- Begin with `--global` immediately after run. Follow its nonempty block with `--next` and at least one option per local block. A single global block with no separator is itself the work. Without global, each block starts from built-ins.
- Local values replace matching keys. Lists replace entire lists. Each bound inherits separately. Switches have no negative form, so keep one-way options local if later groups must turn them off. An inherited route still constrains providers. A local route implies its own provider.
- Multiple URL and provider/action switches are legal. Avoid repeating scalar options or mixing singular and switch selectors on the same axis within one block. No blank groups. Preview, export, total budget, continuous and exhaustive are invocation-wide.
- For repeated image work use explicit groups. `--continuous` can keep discovery position across neighboring identical URL strings. Remove it to start a new page each time. Reopening can repeat sources. A matching seed alone does not guarantee identical images.
- `--max-seconds` bounds a group, including its later lanes. The first startup delay precedes that group's clock. Later group delays consume group time. The total clock includes initial attachment. The earlier deadline wins. These are ceilings on new work, so a small count can finish early. Settlement, calls in flight and cleanup can finish late.

## Repeat a photo workload

```text
python research.py plan --provider local --route general --action original --count 3 --campaigns 2
```

Expect FOCUS with three originals per pass and two passes. For a timed rotation omit campaigns and set `--max-seconds`. With both limits the first reached stops new work. A simple count removes the implicit two-hour rotation. A timed journey excludes pauses from active time. Leave time for cleanup and review. Check `cases[].steps`, `prerequisite`, `files`, `estimateScope` and `durationBudget`. A timed estimate can cover only one pass. File estimates use 32 MiB per possible file.

Focused photo runs intersect provider, route, kind and action. J03 requires Local, J04 Google, J05 cannot be isolated. Some explicit conflicts fail while incompatible profile members may be omitted. All + All follows the workload's own settings and can include multi-destination screenshots. For a single destination use a provider filter and one matching route. Do not assume a route alone isolates every screenshot.
