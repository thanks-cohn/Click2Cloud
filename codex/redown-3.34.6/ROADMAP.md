# ReDown roadmap — 3.34.6

Read [READ_FIRST_FAILURE_ANALYSIS.md](READ_FIRST_FAILURE_ANALYSIS.md) first, then [CODEX_REQUEST.md](CODEX_REQUEST.md).

**Chord + Click. Done.** Hold a configured key, click an image, save the actual image to cloud. Two genuinely working selectable default bindings; any practical keys, preferably single held keys near the bottom of the keyboard. No competing local downloads, tab opening or unnecessary intervention; no arbitrary image exclusions or new permission requests. The product outcome is binding, the keys and engineering method are delegated. Choose the two defaults by actual successful publication, lowest observed browser/site/OS/existing-command collision footprint, then ergonomic preference; never disable existing commands or reduce image support to avoid a collision.

1. **Foundation 3.34.4:** exact evidence/research tip 26ea2daa3124e3097b038f7b8ec090f1c806f261 and production runtime 9a7755305fe7b718d89eff92732512ad0d200a61. Preserve working functionality and fallback.
2. **3.34.5:** rejected candidate preserved separately; no inheritance whatsoever. The .5-based 3.34.6-key-click-repair branch is superseded and must never be used.
3. **3.34.6:** independent implementation on .4 only. Select and prove two defaults, new Key + Click tab and actual existing cloud saving engine; independently verify both choices on linked and unlinked images and ordinary accessible image contexts across all four providers. Preserve existing native and screenshot operations. After a functional checkpoint, implement modular Image Appearance on the .4-derived runtime, PS2 Era default in History and Image Gallery, other lightweight selectable presets. No .5 code, test, asset, documentation or design reuse. Separate engineering, installed-browser fixture and owner Windows/live-provider acceptance.
4. **Deferred:** General cloud versus ReDown folder distinction, owner determines later sequencing.
5. **Local Downloads / Downloads tab:** separately approved future project, no-account local saves and native-evidence record requirements as inherited.
6. **Onyx:** later aesthetic CSS/API integration only.
7. **Private Alpha:** after required qualification and owner acceptance.

Permanent principles: customer outcomes determine acceptance; engineering choices must not silently narrow product scope. Actual limitations must be demonstrated and reported, never converted into a passing requirement. Maximize practical authorized API access and programmable customer journeys with independent outcome oracles. Every Codex run requires detailed diff-reconciled documentation: affected files, functions, APIs, processes, dependencies, rationale, before/after, preservation, tests and evidence, risks, rollback, failed experiments and remaining gaps. Preserve prior evidence. Functionality first; smallest sufficient changes.
