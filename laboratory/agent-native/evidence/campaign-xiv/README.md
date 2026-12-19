# Campaign XIV publication · December 12, 2026

**Research candidate, partial qualification.** [Download the Windows kit](redown-mini-0.1.11-research-kit.zip) · [Verify hashes](SHA256SUMS) · [Start with the operator guide](../../campaign13/README.md) · [Read the audit](../../campaign13/AUDIT.md).

| Identity | Value |
|---|---|
| Branch | codex/campaign-xiv-autonomous-acquisition-request |
| Starting commit | fda9e7f0d65cf47fbc7250d0df891a790166eeeb |
| Kit runtime | 77bc911a1a13a6b5a1859653b4d6e08977ac41e1 |
| Parent implementation | de3287594bbec1a1ce926be37a5cbc0d01086b7a |
| Site source | 3175e4142a7769fef17d4e58fbdebb2c469d565c |
| Research kit | 0.1.11, 455,003 bytes, 157 ZIP entries |
| Kit SHA-256 | `f7100d5b2bc6f2494fe9d40fd36f3ceb486156554e471b9673707be80daabae5` |
| Unchanged Mini extension | 0.1.10, ajppphdiamdobknpamcheohmdbdbeoal |
| [Parent extension ZIP](../campaign-xiii/redown-mini-0.1.10-unpacked.zip) | `1449d5a5451af41e23ae6b8b4521cc6fb286e8b679398ef00b07c50c4fbf7230` |

The final branch tip adds evidence to the runtime. To reproduce, check out the exact kit runtime in a separate clean worktree and run `python laboratory/agent-native/campaign13/package14.py` from its root. The ZIP records that revision and member hashes. Two builds matched byte for byte. Verify the ZIP before extraction. The launchers check member hashes. Use a new writable directory. Do not replace an existing profile or overwrite earlier evidence.

## Audit correction

This build supersedes the first XIV candidate at 26da06a5. Use the new ZIP for fresh tests. The first candidate could reject valid Drive root receipts by comparing a requested alias to an observed parent ID. The correction uses the resolved parent from the matching provider verification event and exact output index. It also adds an offline J24 comparison and separates observed dates from completed daily baselines. Smoke admission checks the package and target. See findings F11–F12 in the audit.

## Evidence and interpretation

* [Build receipt](build.json) and [verification record](verification.json) cover the clean Linux installation, pip check, Tk setup and launcher, planned cases, flags, validation, sanitized export and offline merge. Windows x64 CPython 3.14 wheels were retrieved for the compiled dependencies and comtypes. Windows and CMD execution remain untested.
* [Packaged Python tests](python.log) passed 39/39. [Repository Node tests](node.log) passed 52/52. The extracted controlled suite passed 51/51 portable tests and 1,744 generated routing and policy cases. The additional repository test needs Git history and build tooling. Counts overlap and should not be added together.
* [Controlled Shelf](shelf.json) covers text/checkbox interaction for all four destination choices, rate warning and four recorder exports. [Rendering control](render.json) covers catalog, expanded, arrow and Escape checks at three device scales using pinned CSS and synthetic pixels. The [site comparison](site-comparison.json) records the expected hashes, local differences, 36 search vectors and 2,080 offline adjacency checks. No live-site or upload verdict follows.
* [Sanitized blocked example](blocked-example.json) shows an intentional no-setup run. It planned 42 journeys, attempted zero, blocked admission and left 41 unstarted. It does not represent a completed day. Coverage identifies 12 physical paths including gated J05, 22 cases requiring separate operator or experiment work and 8 controlled paths. The new acquisition case A14 is separate. See [coverage](../../campaign13/coverage.tsv), [section map](../../campaign13/requirements14.json) and [open findings](../../campaign13/AUDIT.md).
* Deployment, Windows, actual Local and Drive events, cross-origin acquisition, separate witness authorization, semantic review and all soak days remain open. No provider or store release. No change to Regular, Mini runtime sources, prior evidence or site repository. No owner profile or grants were used.
